import { existsSync, readdirSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AUDIO, BGM, SFX } from '../src/data-audio'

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

class FakeSource extends FakeNode {
  buffer: { file: string } | null = null
  playbackRate = new FakeParam()
  onended: (() => void) | null = null
  stoppedAt: number | null = null
  start() {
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
  createMediaElementSource(el: FakeAudio) { return (el.node = new FakeNode()) }
  decodeAudioData(file: string) {
    return broken.has(file) ? Promise.reject(new Error('풀 수 없음')) : Promise.resolve({ file })
  }
}

class FakeAudio extends EventTarget {
  loop = false
  preload = ''
  duration = 10
  paused = true
  played = 0
  node!: FakeNode
  private at = 0
  private since = 0
  constructor(public src: string) {
    super()
    made.push(this)
  }
  get currentTime() { return this.paused ? this.at : this.at + sec() - this.since }
  set currentTime(v: number) { this.at = v; this.since = sec() }
  play() {
    this.played += 1
    if (playBlocked) return Promise.reject(new Error('재생 거절'))
    if (this.paused) { this.since = sec(); this.paused = false }
    return Promise.resolve()
  }
  pause() { this.at = this.currentTime; this.paused = true }
  removeAttribute() {}
  load() {}
  /** 스피커로 나가는 크기(교대용 × 곡 페이드 × 폭발 때 낮추기) */
  get level() {
    if (this.paused) return 0
    const deck = this.node.to as FakeNode
    const out = deck.to as FakeNode
    return deck.gain.value * out.gain.value * ((out.to as FakeNode | null)?.gain.value ?? 0)
  }
}

let audio: typeof import('../src/audio')
let made: FakeAudio[]
let sources: FakeSource[]
let context: FakeContext
let missing: Set<string>
let broken: Set<string>
let playBlocked: boolean
let resumeBlocked: boolean
let listeners: Record<string, () => void>

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)
const touch = () => { listeners.pointerdown!(); listeners.pointerup!() }
const song = (key: string) => made.filter((el) => el.src === `/assets/${key}.m4a`)
const level = (key: string) => song(key).reduce((sum, el) => sum + el.level, 0)
const playing = (key: string) => song(key).some((el) => !el.paused)
const alive = () => sources.filter((s) => s.stoppedAt === null)

async function boot(): Promise<void> {
  vi.resetModules()
  audio = await import('../src/audio')
  audio.initAudio({ bgm: true, sfx: true })
  await audio.loadSfx()
}

beforeEach(async () => {
  made = []
  sources = []
  missing = new Set()
  broken = new Set()
  playBlocked = resumeBlocked = false
  listeners = {}
  vi.useFakeTimers()
  vi.stubGlobal('Audio', FakeAudio)
  vi.stubGlobal('fetch', (url: string) => {
    const file = url.replace('/assets/', '').replace('.m4a', '')
    return Promise.resolve({ ok: !missing.has(file), arrayBuffer: () => Promise.resolve(file) })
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

describe('playBgm', () => {
  it('서서히 커지고, 같은 키는 다시 시작하지 않는다', async () => {
    audio.playBgm('bgm_lobby')
    await wait(150)
    expect(level('bgm_lobby')).toBeCloseTo(BGM.bgm_lobby.vol / 2)
    audio.playBgm('bgm_lobby')
    expect(made).toHaveLength(2)
    expect(made[0]!.played).toBe(1)
    await wait(150)
    expect(level('bgm_lobby')).toBeCloseTo(BGM.bgm_lobby.vol)
  })

  it('다른 키는 이전 곡을 페이드 후 멈춘다', async () => {
    audio.playBgm('bgm_lobby')
    await wait(300)
    audio.playBgm('bgm_defcon2')
    await wait(150)
    expect(level('bgm_lobby')).toBeCloseTo(BGM.bgm_lobby.vol / 2)
    expect(level('bgm_defcon2')).toBeCloseTo(BGM.bgm_defcon2.vol / 2)
    await wait(150)
    expect(playing('bgm_lobby')).toBe(false)
    expect(level('bgm_defcon2')).toBeCloseTo(BGM.bgm_defcon2.vol)
  })

  it('null 이면 페이드 후 정지하고 다시 복귀하지 않는다', async () => {
    audio.playBgm('bgm_lobby')
    await wait(300)
    audio.playBgm(null)
    await wait(300)
    audio.mute('ad')
    audio.unmute('ad')
    touch()
    expect(playing('bgm_lobby')).toBe(false)
    expect(made[0]!.played).toBe(1)
  })

  it.each(mutes)('%s 때 페이드 중인 이전 곡과 현재 곡을 즉시 멈추고, 풀리면 현재 곡만 잇는다', async (reason) => {
    audio.playBgm('bgm_lobby')
    await wait(120)
    audio.playBgm('bgm_defcon2')
    await wait(60)
    const at = song('bgm_defcon2')[0]!.currentTime
    muteBy(reason)
    expect(made.every((el) => el.paused)).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
    await wait(1000)
    unmuteBy(reason)
    expect(playing('bgm_lobby')).toBe(false)
    expect(level('bgm_defcon2')).toBeCloseTo(BGM.bgm_defcon2.vol)
    expect(song('bgm_defcon2')[0]!.currentTime).toBeCloseTo(at) // 처음부터가 아니라 멈춘 곳부터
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
    expect(playing('bgm_lobby')).toBe(false)
    expect(context.state).toBe('suspended')
    audio.unmute(last)
    expect(playing('bgm_lobby')).toBe(true)
    expect(context.state).toBe('running')
  })

  it('빠른 곡 전환은 마지막 곡만 남긴다', async () => {
    audio.playBgm('bgm_lobby')
    await wait(60)
    audio.playBgm('bgm_defcon2')
    await wait(60)
    audio.playBgm('bgm_defcon1')
    expect(playing('bgm_lobby')).toBe(false)
    await wait(300)
    expect(playing('bgm_defcon2')).toBe(false)
    expect(level('bgm_defcon1')).toBeCloseTo(BGM.bgm_defcon1.vol)
  })

  it('음소거 중 곡을 바꾸면 마지막 곡만 복귀한다', async () => {
    audio.playBgm('bgm_lobby')
    await wait(0)
    audio.mute('ad')
    audio.playBgm('bgm_defcon2')
    audio.playBgm('bgm_defcon1')
    expect(made.every((el) => el.paused)).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
    audio.unmute('ad')
    expect(['bgm_lobby', 'bgm_defcon2', 'bgm_defcon1'].map(playing)).toEqual([false, false, true])
    expect(song('bgm_defcon2')[0]!.played).toBe(0)
  })

  it('자동재생 거절 후 첫 터치에서 재시도하고, 재생 중이면 다시 부르지 않는다', async () => {
    playBlocked = true
    audio.playBgm('bgm_lobby')
    await wait(0)
    expect(playing('bgm_lobby')).toBe(false)
    playBlocked = false
    touch()
    expect(playing('bgm_lobby')).toBe(true)
    const played = made[0]!.played
    touch()
    expect(made[0]!.played).toBe(played)
  })

  it('null 전환 뒤 페이드 중인 곡도 즉시 음소거한다', async () => {
    audio.playBgm('bgm_lobby')
    await wait(300)
    audio.playBgm(null)
    audio.mute('hidden')
    expect(playing('bgm_lobby')).toBe(false)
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
    expect(playing('bgm_lobby')).toBe(false)
    expect(audio.playSfx('sfx_boom')).toBe(false)
  })
})

describe('배경음 반복 지점', () => {
  it('끝나기 전에 두 번째 재생기로 넘기고 소리가 비지 않는다', async () => {
    audio.playBgm('bgm_lobby')
    await wait(9000)
    for (let round = 0; round < 3; round++) {
      for (let ms = 0; ms < 9750; ms += 10) {
        await wait(10)
        expect(level('bgm_lobby')).toBeGreaterThan(BGM.bgm_lobby.vol * 0.95)
      }
    }
    const [a, b] = song('bgm_lobby')
    expect([a!.played, b!.played]).toEqual([2, 2])
    expect(song('bgm_lobby').filter((el) => !el.paused)).toHaveLength(1)
  })

  it('넘기는 도중 음소거해도 하나만 이어지고 다음 반복도 된다', async () => {
    audio.playBgm('bgm_lobby')
    await wait(9800)
    expect(song('bgm_lobby').every((el) => !el.paused)).toBe(true)
    audio.mute('hidden')
    expect(vi.getTimerCount()).toBe(0)
    audio.unmute('hidden')
    await wait(0)
    expect(song('bgm_lobby').filter((el) => !el.paused)).toHaveLength(1)
    expect(level('bgm_lobby')).toBeCloseTo(BGM.bgm_lobby.vol)
    await wait(10000)
    expect(level('bgm_lobby')).toBeGreaterThan(BGM.bgm_lobby.vol * 0.95)
  })

  it('두 번째 재생기가 막혀도 첫 재생기가 혼자 돈다', async () => {
    audio.playBgm('bgm_lobby')
    await wait(300)
    playBlocked = true
    await wait(12000)
    expect(made[0]!.loop).toBe(true)
    expect(level('bgm_lobby')).toBeCloseTo(BGM.bgm_lobby.vol)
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
    audio.playSfx('sfx_boom')
    await wait(100)
    expect(level('bgm_lobby')).toBeCloseTo(full * AUDIO.duck.to)
    await wait(1000)
    expect(level('bgm_lobby')).toBeCloseTo(full)
  })

  it('게임 시드 난수를 쓰지 않는다', async () => {
    const { rand, createRng } = await import('../src/debug')
    audio.playSfx('sfx_rifle')
    audio.playSfx('sfx_boom')
    expect(rand()).toBe(createRng(0)())
  })
})
