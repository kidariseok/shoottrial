import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BATTLE_AUDIO, CARD_KEYS, ENEMIES, LAYOUT } from '../src/data'
import { AUDIO, BGM, SFX, type LoopKey } from '../src/data-audio'

vi.mock('../src/platform', () => ({ onPause: vi.fn(), onResume: vi.fn() }))

const sec = () => performance.now() / 1000

// 예약한 값을 가짜 시계로 계산하는 AudioParam
class FakeParam {
  points: { t: number; v: number; ramp: boolean }[] = []
  constructor(private base = 1) {}
  get value() {
    const t = sec()
    let prev = { t: 0, v: this.base }
    for (const p of this.points) {
      if (p.t > t) return p.ramp ? prev.v + ((p.v - prev.v) * (t - prev.t)) / (p.t - prev.t) : prev.v
      prev = p
    }
    return prev.v
  }
  set value(v: number) {
    this.base = v
  }
  cancelScheduledValues() {
    this.base = this.value
    this.points = []
  }
  setValueAtTime(v: number, t: number) {
    this.points.push({ t, v, ramp: false })
  }
  linearRampToValueAtTime(v: number, t: number) {
    this.points.push({ t, v, ramp: true })
  }
  setTargetAtTime(v: number) {
    this.base = v
  }
}

class FakeNode {
  gain = new FakeParam()
  pan = new FakeParam(0)
  to: unknown = null
  connect(next: unknown) {
    this.to = next
    return next
  }
  disconnect() {
    this.to = null
  }
}

interface FakeBuffer { file: string; duration: number }

class FakeSource extends FakeNode {
  buffer: FakeBuffer | null = null
  playbackRate = new FakeParam()
  onended: (() => void) | null = null
  stoppedAt: number | null = null
  loop = false
  loopStart = 0
  loopEnd = 0
  offset = 0
  out: FakeNode | null = null
  start(_when = 0, offset = 0) {
    this.offset = offset
    this.out = this.to as FakeNode
    sources.push(this)
  }
  stop(t = 0) {
    this.stoppedAt = Math.max(t, sec())
  }
  get level() { return this.to as FakeNode }
  get panner() { return this.level.to as FakeNode }
  get file() { return this.buffer!.file }
}

class FakeContext {
  state = 'running'
  destination = {}
  get currentTime() { return sec() }
  constructor() { context = this }
  suspend() { this.state = 'suspended'; return Promise.resolve() }
  resume() {
    if (!resumeBlocked) this.state = 'running'
    return Promise.resolve()
  }
  createGain() { return new FakeNode() }
  createStereoPanner() { return new FakeNode() }
  createBufferSource() { return new FakeSource() }
  createDynamicsCompressor() {
    const p = () => new FakeParam()
    return Object.assign(new FakeNode(), { threshold: p(), ratio: p(), knee: p(), attack: p(), release: p() })
  }
  async decodeAudioData(data: ArrayBuffer): Promise<FakeBuffer> {
    const file = new TextDecoder().decode(data)
    await decoding[file]
    if (broken.has(file)) throw new Error('풀 수 없음')
    return { file, duration: 10 }
  }
}

let audio: typeof import('../src/audio')
let decoding: Record<string, Promise<void>> // 푸는 데 오래 걸리는 파일
let sources: FakeSource[]
let context: FakeContext
let missing: Set<string>
let broken: Set<string>
let resumeBlocked: boolean
let listeners: Record<string, () => void>

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)
const touch = () => { listeners.pointerdown!(); listeners.pointerup!() }
const loops = (key: string) => sources.filter((s) => s.loop && s.file === key)
const playing = (key: string) => loops(key).filter((s) => s.stoppedAt === null).length
/** 마지막 단으로 들어가는 크기(곡 페이드 × 폭발 때 낮추기) */
const level = (key: string) =>
  loops(key).reduce((sum, s) => {
    if (s.stoppedAt !== null || context.state !== 'running') return sum
    const bus = s.out!.to as FakeNode
    return sum + s.out!.gain.value * ('threshold' in bus ? 1 : bus.gain.value)
  }, 0)
const alive = () => sources.filter((s) => !s.loop && s.stoppedAt === null)

async function boot(): Promise<void> {
  vi.resetModules()
  audio = await import('../src/audio')
  audio.initAudio({ bgm: true, sfx: true })
  await audio.loadSfx()
}

beforeEach(async () => {
  sources = []
  missing = new Set()
  broken = new Set()
  resumeBlocked = false
  decoding = {}
  listeners = {}
  vi.useFakeTimers()
  vi.stubGlobal('fetch', (url: string) => {
    const file = url.replace('/assets/', '').replace('.m4a', '')
    return Promise.resolve({ ok: !missing.has(file), arrayBuffer: () => Promise.resolve(new TextEncoder().encode(file).buffer) })
  })
  vi.stubGlobal('window', {
    AudioContext: FakeContext,
    location: { search: '?seed=0' },
    addEventListener: (event: string, cb: () => void) => { listeners[event] = cb },
  })
  vi.stubGlobal('document', { addEventListener: vi.fn() })
  await boot()
})

afterEach(() => {
  audio.mute('hidden')
  audio.playBgm(null)
  audio.playAmb(null)
  expect(audio.getAudioState().activeSfx).toBe(0)
  expect(vi.getTimerCount()).toBe(0)
  vi.restoreAllMocks()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const mutes = ['hidden', 'ad', 'off'] as const
const muteBy = (r: (typeof mutes)[number]) => (r === 'off' ? audio.setSettings({ bgm: false, sfx: false }) : audio.mute(r))
const unmuteBy = (r: (typeof mutes)[number]) => (r === 'off' ? audio.setSettings({ bgm: true, sfx: true }) : audio.unmute(r))

describe('소리 표', () => {
  it('지금 있는 소리 파일은 모두 표에 있다', () => {
    const files = readdirSync('public/assets').filter((f) => f.endsWith('.m4a')).map((f) => f.replace('.m4a', ''))
    const known = new Set<string>(Object.keys(BGM))
    for (const [key, { n }] of Object.entries(SFX)) for (let i = 1; i <= n; i++) known.add(i === 1 ? key : `${key}_${i}`)
    expect(files.filter((f) => !known.has(f))).toEqual([])
    expect(existsSync('public/assets/sfx_rifle.m4a')).toBe(true)
  })

  it('총성은 폭발·경고보다 우선순위가 낮다', () => {
    for (const gun of ['sfx_rifle', 'sfx_mg', 'sfx_enemy_rifle', 'sfx_enemy_mg', 'sfx_hit'] as const) {
      expect(SFX[gun].prio).toBeLessThan(SFX.sfx_boom.prio)
      expect(SFX[gun].prio).toBeLessThan(SFX.sfx_aim_warn.prio)
    }
  })
})

describe('소리 연결', () => {
  const source = (dir: string): string =>
    readdirSync(dir, { withFileTypes: true })
      .map((f) => (f.isDirectory() ? source(`${dir}/${f.name}`) : ['data-audio.ts', 'soundboard.ts', 'device.ts'].includes(f.name) ? '' : readFileSync(`${dir}/${f.name}`, 'utf8')))
      .join('\n')
  const leaves = (v: unknown): string[] => (typeof v === 'string' ? [v] : v ? Object.values(v).flatMap(leaves) : [])

  it('표의 모든 소리를 게임에서 쓴다', () => {
    const code = source('src')
    // 확인용 화면(soundboard·device)은 게임으로 치지 않는다
    expect([...Object.keys(SFX), ...Object.keys(BGM)].filter((k) => !code.includes(`'${k}'`))).toEqual([])
    // 전투 표에 적기만 하고 부르지 않는 칸도 막는다
    const battle = source('src/battle')
    const slots = Object.entries(BATTLE_AUDIO).flatMap(([k, v]) => (k === 'bgm' ? Object.keys(v).filter((n) => !Number(n)).map((n) => `bgm.${n}`) : [k]))
    expect(slots.filter((k) => !new RegExp(`BATTLE_AUDIO\\.${k}\\b`).test(battle))).toEqual([])
    expect(battle).toContain('BATTLE_AUDIO.bgm[')
  })

  it('전투 소리 키는 모두 표와 파일에 있고, 모든 병과·적에 정해져 있다', () => {
    const files = new Set(readdirSync('public/assets'))
    for (const key of leaves(BATTLE_AUDIO)) {
      expect(key in SFX || key in BGM, key).toBe(true)
      const n = key in SFX ? SFX[key as keyof typeof SFX].n : 1
      for (let i = 1; i <= n; i++) expect(files.has(`${i === 1 ? key : `${key}_${i}`}.m4a`), `${key} ${i}`).toBe(true)
    }
    expect(Object.keys(BATTLE_AUDIO.attack).sort()).toEqual([...CARD_KEYS].sort())
    expect(Object.keys(BATTLE_AUDIO.enemy).sort()).toEqual(Object.keys(ENEMIES).sort())
  })

  it('배경음을 낮추는 것은 폭발뿐이고 발사음은 낮추지 않는다', () => {
    const ducks = Object.entries(SFX).filter(([, d]) => 'duck' in d).map(([k]) => k).sort()
    expect(ducks).toEqual([BATTLE_AUDIO.explosion, BATTLE_AUDIO.grenade, BATTLE_AUDIO.mine, BATTLE_AUDIO.supportBlast].sort())
    const fired = [...leaves(BATTLE_AUDIO.attack), ...leaves(BATTLE_AUDIO.enemy)]
    expect(fired.filter((k) => ducks.includes(k))).toEqual([])
  })
})

const vol = (key: LoopKey) => BGM[key].vol

describe('playBgm', () => {
  it('서서히 커지고, 같은 키는 다시 시작하지 않는다', async () => {
    audio.playBgm('bgm_lobby')
    await wait(150)
    expect(level('bgm_lobby')).toBeCloseTo(vol('bgm_lobby') / 2)
    audio.playBgm('bgm_lobby')
    await wait(150)
    expect(level('bgm_lobby')).toBeCloseTo(vol('bgm_lobby'))
    expect(loops('bgm_lobby')).toHaveLength(1)
    expect(loops('bgm_lobby')[0]).toMatchObject({ loopStart: 0, loopEnd: 10, offset: 0 })
  })

  it('다른 키는 이전 곡을 페이드 후 멈춘다', async () => {
    audio.playBgm('bgm_lobby')
    await wait(300)
    audio.playBgm('bgm_defcon2')
    await wait(150)
    expect(level('bgm_lobby')).toBeCloseTo(vol('bgm_lobby') / 2)
    expect(level('bgm_defcon2')).toBeCloseTo(vol('bgm_defcon2') / 2)
    await wait(150)
    expect(playing('bgm_lobby')).toBe(0)
    expect(level('bgm_defcon2')).toBeCloseTo(vol('bgm_defcon2'))
  })

  it('null 이면 페이드 후 정지하고 다시 복귀하지 않는다', async () => {
    audio.playBgm('bgm_lobby')
    await wait(300)
    audio.playBgm(null)
    await wait(300)
    audio.mute('ad')
    audio.unmute('ad')
    touch()
    await wait(0)
    expect(playing('bgm_lobby')).toBe(0)
    expect(loops('bgm_lobby')).toHaveLength(1)
  })

  it('푸는 동안 곡이 또 바뀌면 늦게 풀린 옛 곡은 나오지 않는다', async () => {
    let slow = () => {}
    decoding.bgm_lobby = new Promise((r) => { slow = r })
    audio.playBgm('bgm_lobby')
    await wait(50)
    audio.playBgm('bgm_defcon2')
    await wait(500)
    slow()
    await wait(500)
    expect(loops('bgm_lobby')).toHaveLength(0)
    expect(playing('bgm_defcon2')).toBe(1)
    // 갔다가 돌아와도 새로 부른 쪽 하나만 난다
    let slower = () => {}
    decoding.bgm_defcon1 = new Promise((r) => { slower = r })
    audio.playBgm('bgm_defcon1')
    await wait(10)
    audio.playBgm('bgm_defcon2')
    audio.playBgm('bgm_defcon1')
    slower()
    await wait(500)
    expect([playing('bgm_defcon1'), playing('bgm_defcon2')]).toEqual([1, 0])
    // 끈 뒤에 풀려도 나지 않는다
    let last = () => {}
    decoding.bgm_boss = new Promise((r) => { last = r })
    audio.playBgm('bgm_boss')
    await wait(10)
    audio.playBgm(null)
    last()
    await wait(500)
    expect(loops('bgm_boss')).toHaveLength(0)
  })

  it('새 곡이 풀릴 때까지 앞 곡을 그대로 내고, 풀리면 그때 바꾼다', async () => {
    let done = () => {}
    decoding.bgm_defcon2 = new Promise((r) => { done = r })
    audio.playBgm('bgm_lobby')
    await wait(400)
    audio.playBgm('bgm_defcon2')
    await wait(2000)
    expect(level('bgm_lobby')).toBeCloseTo(vol('bgm_lobby'))
    done()
    await wait(150)
    expect(level('bgm_lobby')).toBeCloseTo(vol('bgm_lobby') / 2)
    expect(level('bgm_defcon2')).toBeCloseTo(vol('bgm_defcon2') / 2)
    await wait(150)
    expect([playing('bgm_lobby'), playing('bgm_defcon2')]).toEqual([0, 1])
  })

  it('푸는 동안 다른 곡을 부르면 마지막 것만, 나던 곡을 다시 부르면 끊지 않고 남긴다', async () => {
    let done = () => {}
    decoding.bgm_defcon2 = new Promise((r) => { done = r })
    audio.playBgm('bgm_lobby')
    await wait(400)
    audio.playBgm('bgm_defcon2')
    await wait(10)
    audio.playBgm('bgm_lobby')
    done()
    await wait(500)
    expect(loops('bgm_defcon2')).toHaveLength(0)
    expect(loops('bgm_lobby')).toHaveLength(1)
    expect(level('bgm_lobby')).toBeCloseTo(vol('bgm_lobby'))
  })

  it('null은 푸는 중인 곡을 버리고 앞 곡을 바로 줄인다', async () => {
    let done = () => {}
    decoding.bgm_defcon2 = new Promise((r) => { done = r })
    audio.playBgm('bgm_lobby')
    await wait(400)
    audio.playBgm('bgm_defcon2')
    await wait(10)
    audio.playBgm(null)
    await wait(300)
    expect(playing('bgm_lobby')).toBe(0)
    done()
    await wait(500)
    expect(loops('bgm_defcon2')).toHaveLength(0)
  })

  it.each(['missing', 'broken'] as const)('새 곡이 %s이면 앞 곡을 멈춘다', async (why) => {
    ;(why === 'missing' ? missing : broken).add('bgm_boss')
    audio.playBgm('bgm_lobby')
    await wait(400)
    audio.playBgm('bgm_boss')
    await wait(400)
    expect(playing('bgm_lobby')).toBe(0)
    expect(loops('bgm_boss')).toHaveLength(0)
  })

  it('푸는 동안 음소거되면 나지 않다가, 풀리면 처음부터 난다', async () => {
    audio.playBgm('bgm_lobby')
    audio.mute('ad')
    await wait(500)
    expect(loops('bgm_lobby')).toHaveLength(0)
    audio.unmute('ad')
    expect(playing('bgm_lobby')).toBe(1)
    expect(loops('bgm_lobby')[0]!.offset).toBe(0)
  })

  it('없거나 풀지 못한 곡은 조용히 넘어가고 다음 곡은 난다', async () => {
    missing.add('bgm_prep')
    broken.add('bgm_boss')
    audio.playBgm('bgm_prep')
    await wait(10)
    audio.playBgm('bgm_boss')
    await wait(10)
    touch()
    expect(sources).toHaveLength(0)
    audio.playBgm('bgm_lobby')
    await wait(10)
    expect(playing('bgm_lobby')).toBe(1)
  })

  it.each(mutes)('%s 때 페이드 중인 이전 곡과 현재 곡을 즉시 멈추고, 풀리면 현재 곡만 멈춘 곳부터 잇는다', async (reason) => {
    audio.playBgm('bgm_lobby')
    await wait(120)
    audio.playBgm('bgm_defcon2')
    await wait(13_500) // 한 바퀴(10초)를 넘긴 뒤에도 자리를 안다
    audio.playBgm('bgm_defcon1')
    await wait(60)
    audio.playBgm('bgm_defcon2')
    await wait(60)
    muteBy(reason)
    expect(sources.every((s) => s.stoppedAt !== null)).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
    await wait(1000)
    unmuteBy(reason)
    expect(playing('bgm_defcon1')).toBe(0)
    expect(level('bgm_defcon2')).toBeCloseTo(vol('bgm_defcon2'))
    expect(loops('bgm_defcon2').at(-1)!.offset).toBeCloseTo(0.06)
  })

  it('한 바퀴를 넘긴 뒤 음소거해도 멈춘 곳부터 잇는다', async () => {
    audio.playBgm('bgm_lobby')
    await wait(13_500)
    for (const at of [3.5, 5.5]) {
      audio.mute('hidden')
      await wait(5000)
      audio.unmute('hidden')
      expect(loops('bgm_lobby').at(-1)!.offset).toBeCloseTo(at)
      await wait(2000)
    }
    expect(playing('bgm_lobby')).toBe(1)
  })

  it.each(['hidden', 'ad'] as const)('%s 먼저 해제해도 나머지 조건 해제까지 기다린다', async (first) => {
    const last = first === 'hidden' ? 'ad' : 'hidden'
    audio.playBgm('bgm_lobby')
    await wait(0)
    audio.mute('hidden')
    audio.mute('ad')
    expect(context.state).toBe('suspended')
    audio.unmute(first)
    touch()
    expect(playing('bgm_lobby')).toBe(0)
    expect(context.state).toBe('suspended')
    audio.unmute(last)
    expect(playing('bgm_lobby')).toBe(1)
    expect(context.state).toBe('running')
  })

  it('빠른 곡 전환은 마지막 곡만 남긴다', async () => {
    audio.playBgm('bgm_lobby')
    await wait(60)
    audio.playBgm('bgm_defcon2')
    await wait(60)
    audio.playBgm('bgm_defcon1')
    await wait(0) // 풀리는 순간 줄이던 첫 곡은 바로 멈추고 둘째 곡이 줄기 시작한다
    expect(playing('bgm_lobby')).toBe(0)
    await wait(300)
    expect(playing('bgm_defcon2')).toBe(0)
    expect(level('bgm_defcon1')).toBeCloseTo(vol('bgm_defcon1'))
  })

  it('음소거 중 곡을 바꾸면 마지막 곡만 복귀한다', async () => {
    audio.playBgm('bgm_lobby')
    await wait(0)
    audio.mute('ad')
    audio.playBgm('bgm_defcon2')
    audio.playBgm('bgm_defcon1')
    await wait(10)
    expect(sources.every((s) => s.stoppedAt !== null)).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
    audio.unmute('ad')
    expect(['bgm_lobby', 'bgm_defcon2', 'bgm_defcon1'].map(playing)).toEqual([0, 0, 1])
    expect(loops('bgm_defcon2')).toHaveLength(0)
  })

  it('소리 허가 전에 부른 곡은 첫 터치에서 나고, 다시 터치해도 겹치지 않는다', async () => {
    context.state = 'suspended'
    resumeBlocked = true
    audio.playBgm('bgm_lobby')
    await wait(500)
    expect(level('bgm_lobby')).toBe(0)
    resumeBlocked = false
    touch()
    touch()
    expect(level('bgm_lobby')).toBeGreaterThan(0)
    expect(loops('bgm_lobby')).toHaveLength(1)
  })

  it('null 전환 뒤 페이드 중인 곡도 즉시 음소거한다', async () => {
    audio.playBgm('bgm_lobby')
    await wait(300)
    audio.playBgm(null)
    audio.mute('hidden')
    expect(playing('bgm_lobby')).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('시스템 음소거 해제는 사용자 끄기 설정을 바꾸지 않는다', async () => {
    audio.playBgm('bgm_lobby')
    await wait(0)
    audio.setSettings({ bgm: false, sfx: false })
    audio.mute('hidden')
    audio.mute('ad')
    audio.unmute('hidden')
    audio.unmute('ad')
    touch()
    expect(playing('bgm_lobby')).toBe(0)
    expect(audio.playSfx('sfx_boom')).toBe(false)
  })
})

describe('환경음', () => {
  it('배경음과 함께 깔리고, 곡을 바꿔도 그대로이며, 음소거는 같이 따른다', async () => {
    audio.playBgm('bgm_lobby')
    audio.playAmb('amb_snow')
    await wait(400)
    expect(level('bgm_lobby')).toBeCloseTo(vol('bgm_lobby'))
    expect(level('amb_snow')).toBeCloseTo(vol('amb_snow'))
    audio.playBgm('bgm_defcon2')
    audio.playAmb('amb_snow')
    await wait(400)
    expect(loops('amb_snow')).toHaveLength(1)
    for (const reason of mutes) {
      muteBy(reason)
      expect([playing('amb_snow'), playing('bgm_defcon2')]).toEqual([0, 0])
      unmuteBy(reason)
      expect([playing('amb_snow'), playing('bgm_defcon2')]).toEqual([1, 1])
    }
    audio.playAmb(null)
    await wait(300)
    expect([playing('amb_snow'), playing('bgm_defcon2')]).toEqual([0, 1])
  })
})

describe('AAC 앞 빈 구간', () => {
  // A-135 파일(ffmpeg)과 같은 값: 48kHz, 앞 빈 구간 1024샘플, 진짜 길이 3216384샘플
  const box = (type: string, body: number[]) => {
    const v = new DataView(new ArrayBuffer(8 + body.length * 4))
    v.setUint32(0, v.byteLength)
    for (let i = 0; i < 4; i++) v.setUint8(4 + i, type.charCodeAt(i))
    body.forEach((n, i) => v.setUint32(8 + i * 4, n))
    return [...new Uint8Array(v.buffer)]
  }
  const wrap = (type: string, bytes: number[]) => {
    const head = box(type, [])
    const size = 8 + bytes.length
    return [size >>> 24, (size >>> 16) & 255, (size >>> 8) & 255, size & 255, ...head.slice(4), ...bytes]
  }
  const head = () =>
    new Uint8Array([
      ...box('ftyp', [0, 0]),
      ...box('mdat', [1, 2, 3]),
      ...wrap('moov', [...box('elst', [0, 1, 3216384, 1024, 65536]), ...box('mdhd', [0, 0, 0, 48000, 3217408, 0])]),
    ]).buffer as ArrayBuffer

  it('m4a 머리에서 앞 빈 구간과 길이를 읽고, 모르는 파일은 null이다', () => {
    const range = audio.aacRange(head())!
    expect(range.skip).toBeCloseTo(1024 / 48000, 9)
    expect(range.length).toBeCloseTo(3216384 / 48000, 9)
    expect(audio.aacRange(new ArrayBuffer(0))).toBeNull()
    expect(audio.aacRange(new TextEncoder().encode('<!doctype html><html>').buffer as ArrayBuffer)).toBeNull()
    expect(audio.aacRange(new Uint8Array(wrap('moov', box('mdhd', [0, 0, 0, 48000, 9, 0]))).buffer as ArrayBuffer)).toBeNull()
  })

  it.each([['빼고 푼', false], ['남기고 푼', true]] as const)('브라우저가 빈 구간을 %s 경우 모두 같은 소리만 반복한다', async (_, kept) => {
    const data = head()
    const { skip, length } = audio.aacRange(data)!
    vi.stubGlobal('fetch', () => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(data) }))
    context.decodeAudioData = () => Promise.resolve({ file: 'bgm_lobby', duration: length + (kept ? skip : 0) })
    audio.playBgm('bgm_lobby')
    await wait(10)
    const [src] = loops('bgm_lobby')
    expect(src!.loopStart).toBeCloseTo(kept ? skip : 0, 6)
    expect(src!.offset).toBeCloseTo(kept ? skip : 0, 6)
    expect(src!.loopEnd - src!.loopStart).toBeCloseTo(length, 6)
  })
})

describe('아이폰 앱', () => {
  // Capacitor는 소리 파일에만 HTTP 상태를 붙이지 않는다. 파일은 다 오지만 status 0, ok false다(iOS 27.2에서 잼)
  it('상태 0으로 온 소리 파일도 배경음과 효과음으로 낸다', async () => {
    vi.stubGlobal('fetch', (url: string) => Promise.resolve({
      ok: false, status: 0, arrayBuffer: () => Promise.resolve(new TextEncoder().encode(url.replace('/assets/', '').replace('.m4a', '')).buffer),
    }))
    await boot()
    expect(audio.playSfx('sfx_boom')).toBe(true)
    audio.playBgm('bgm_lobby')
    await wait(300)
    expect(level('bgm_lobby')).toBeGreaterThan(0)
  })

  it('없는 파일은 넘어간다', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Load failed')))
    await boot()
    expect(audio.playSfx('sfx_boom')).toBe(false)
    audio.playBgm('bgm_lobby')
    await wait(300)
    expect(loops('bgm_lobby')).toHaveLength(0)
  })
})

describe('playSfx', () => {
  it('좌우 위치와 크기를 적용하고, 인자 하나로도 부를 수 있다', () => {
    expect(audio.playSfx('sfx_boom')).toBe(true)
    expect(sources[0]!.panner.pan.value).toBe(0)
    expect(sources[0]!.level.gain.value).toBeCloseTo(SFX.sfx_boom.vol)
    expect(audio.playSfx('sfx_rifle', { pan: -3, gain: 0.5 })).toBe(true)
    expect(sources[1]!.panner.pan.value).toBe(-1)
    expect(sources[1]!.level.gain.value).toBeCloseTo(SFX.sfx_rifle.vol * 0.5)
    expect(audio.getAudioState().activeSfx).toBe(2)
  })

  it('가짓수는 바로 전과 다른 것을 고르고 높낮이는 폭 안에서 흔들린다', async () => {
    for (let i = 0; i < 40; i++) {
      expect(audio.playSfx('sfx_rifle')).toBe(true)
      sources.at(-1)!.onended!()
      await wait(SFX.sfx_rifle.gap)
    }
    for (let i = 1; i < sources.length; i++) expect(sources[i]!.file).not.toBe(sources[i - 1]!.file)
    expect(new Set(sources.map((s) => s.file)).size).toBe(3)
    const rates = sources.map((s) => s.playbackRate.value)
    expect(Math.max(...rates)).toBeLessThanOrEqual(1 + SFX.sfx_rifle.pitch)
    expect(Math.min(...rates)).toBeGreaterThanOrEqual(1 - SFX.sfx_rifle.pitch)
    expect(new Set(rates).size).toBeGreaterThan(10)
  })

  it('없거나 풀지 못한 파일은 조용히 넘기고 있는 가짓수만 낸다', async () => {
    missing = new Set(['sfx_rifle_2', 'sfx_mine'])
    broken = new Set(['sfx_rifle_3', 'sfx_order'])
    await boot()
    for (let i = 0; i < 5; i++) {
      expect(audio.playSfx('sfx_rifle')).toBe(true)
      await wait(SFX.sfx_rifle.gap)
    }
    expect(new Set(sources.map((s) => s.file))).toEqual(new Set(['sfx_rifle']))
    expect(audio.playSfx('sfx_mine')).toBe(false)
    expect(audio.playSfx('sfx_order')).toBe(false)
    expect(audio.playSfx('sfx_none' as never)).toBe(false)
  })

  it('같은 소리는 최소 간격 안에 다시 나지 않는다', async () => {
    expect(audio.playSfx('sfx_boom')).toBe(true)
    expect(audio.playSfx('sfx_boom')).toBe(false)
    await wait(SFX.sfx_boom.gap)
    expect(audio.playSfx('sfx_boom')).toBe(true)
  })

  it('총성 20발이 한꺼번에 나도 그 순간의 폭발음과 경고음은 빠지지 않는다', () => {
    // 최소 간격을 거치지 않는 길로 자리를 실제로 꽉 채운다
    const shots = Array.from({ length: 20 }, (_, i) => audio.startVoice('sfx_rifle', i % 3))
    expect(shots.filter(Boolean)).toHaveLength(AUDIO.maxSfx)
    expect(audio.playSfx('sfx_boom')).toBe(true)
    expect(audio.playSfx('sfx_aim_warn')).toBe(true)
    expect(audio.getAudioState().activeSfx).toBe(AUDIO.maxSfx)
    expect(alive().map((s) => s.file)).toContain('sfx_aim_warn')
    expect(alive().some((s) => s.file.startsWith('sfx_boom'))).toBe(true)
    // 가장 먼저 난 총성 둘이 자리를 내준다
    expect(sources.slice(0, 3).map((s) => s.stoppedAt !== null)).toEqual([true, true, false])
  })

  it('폭발 꼬리는 새 총성에 자리를 내주고, 알림은 끝까지 지킨다', async () => {
    for (let i = 0; i < 4; i++) audio.startVoice('sfx_boom', i % 3)
    for (let i = 0; i < 4; i++) audio.startVoice('sfx_charge', 0)
    expect(audio.playSfx('sfx_rifle')).toBe(false)
    await wait(AUDIO.tailMs + 1)
    for (let i = 0; i < 6; i++) audio.startVoice('sfx_rifle', i % 3)
    expect(alive().filter((s) => s.file === 'sfx_charge')).toHaveLength(4)
    expect(alive().filter((s) => s.file.startsWith('sfx_rifle'))).toHaveLength(4)
    expect(audio.getAudioState().activeSfx).toBe(AUDIO.maxSfx)
  })

  it('조준 경고로 꽉 차도 새 경고와 폭약 타이머가 나고, 타이머는 경고에 밀리지 않는다', () => {
    expect(audio.playSfx('sfx_charge')).toBe(true)
    for (let i = 0; i < 12; i++) expect(audio.playSfx('sfx_aim_warn')).toBe(true)
    expect(audio.getAudioState().activeSfx).toBe(AUDIO.maxSfx)
    expect(alive().map((s) => s.file)).toContain('sfx_charge')
    expect(audio.playSfx('sfx_boom')).toBe(false)
  })

  it('중요한 소리로 꽉 차 있으면 총성이 밀어내지 못한다', () => {
    for (let i = 0; i < 8; i++) expect(audio.startVoice('sfx_boom', i % 3)).toBe(true)
    expect(audio.playSfx('sfx_rifle')).toBe(false)
    expect(alive()).toHaveLength(8)
  })

  it('끝남이 겹치거나 늦게 와도 자리는 한 번만 돌려준다', () => {
    for (let i = 0; i < 8; i++) audio.startVoice('sfx_rifle', i % 3)
    sources[0]!.onended!()
    sources[0]!.onended!()
    expect(audio.getAudioState().activeSfx).toBe(7)
    audio.playSfx('sfx_buy')
    audio.playSfx('sfx_boom') // 총성 하나를 끊는다
    const cut = sources.find((s) => s.stoppedAt !== null)!
    cut.onended!()
    expect(audio.getAudioState().activeSfx).toBe(8)
  })

  it.each(mutes)('%s 때 재생 중 효과음을 즉시 끊고 복귀해도 다시 나지 않는다', (reason) => {
    audio.playSfx('sfx_click')
    audio.playSfx('sfx_boom')
    const panners = sources.map((s) => s.panner)
    muteBy(reason)
    expect(alive()).toHaveLength(0)
    expect(panners.every((p) => p.to === null)).toBe(true)
    expect(audio.getAudioState().activeSfx).toBe(0)
    expect(audio.playSfx('sfx_rifle')).toBe(false)
    unmuteBy(reason)
    expect(sources).toHaveLength(2)
    expect(audio.playSfx('sfx_rifle')).toBe(true)
    sources[0]!.onended!() // 늦게 온 끝남이 새 소리의 자리를 건드리지 않는다
    expect(audio.getAudioState().activeSfx).toBe(1)
  })

  it('첫 터치 전에는 소리를 쌓아 두지 않고, 배경음이 꺼져 있어도 터치하면 풀린다', () => {
    audio.setSettings({ bgm: false, sfx: true })
    context.state = 'interrupted'
    resumeBlocked = true
    expect(audio.playSfx('sfx_boom')).toBe(false)
    expect(sources).toHaveLength(0)
    resumeBlocked = false
    touch()
    expect(sources).toHaveLength(0)
    expect(audio.playSfx('sfx_boom')).toBe(true)
  })

  it('큰 폭발 때 배경음을 낮췄다가 되돌리고, 총성에는 그대로다', async () => {
    audio.playBgm('bgm_lobby')
    await wait(500)
    const full = level('bgm_lobby')
    audio.playSfx('sfx_rifle')
    await wait(100)
    expect(level('bgm_lobby')).toBeCloseTo(full)
    audio.playSfx('sfx_grenade', { gain: AUDIO.gasGain }) // 화학탄처럼 작게 낸 소리
    await wait(100)
    expect(level('bgm_lobby')).toBeCloseTo(full)
    audio.playSfx('sfx_boom')
    await wait(100)
    expect(level('bgm_lobby')).toBeCloseTo(full * AUDIO.duck.to)
    await wait(1000)
    expect(level('bgm_lobby')).toBeCloseTo(full)
  })

  it('열에 맞춰 좌우로 나뉘고 가장자리도 다 쏠리지 않는다', () => {
    const last = LAYOUT.cols - 1
    expect([0, last / 2, last].map(audio.lanePan)).toEqual([-AUDIO.panMax, 0, AUDIO.panMax])
    expect([-3, last + 3].map(audio.lanePan)).toEqual([-AUDIO.panMax, AUDIO.panMax])
    audio.playAt('sfx_boom', 0)
    expect(sources[0]!.panner.pan.value).toBe(-AUDIO.panMax)
  })

  it('폭약 타이머는 같은 순간에도 각자 나고, 끊긴 쪽 소리만 멈춘다', () => {
    const [a, b] = [{}, {}]
    expect(audio.playAt('sfx_charge', 0, a)).toBe(true)
    expect(audio.playAt('sfx_charge', 4, b)).toBe(true)
    audio.playAt('sfx_rifle', 2)
    audio.stopSfx(a)
    expect(sources.map((s) => s.stoppedAt !== null)).toEqual([true, false, false])
    audio.stopSfx(a)
    expect(audio.getAudioState().activeSfx).toBe(2)
  })

  it('게임 시드 난수를 쓰지 않는다', async () => {
    const { rand, createRng } = await import('../src/debug')
    audio.playSfx('sfx_rifle')
    audio.playSfx('sfx_boom')
    expect(rand()).toBe(createRng(0)())
  })
})
