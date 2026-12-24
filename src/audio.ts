// docs/TECH.md §6 오디오 (음소거 OR 규칙, 백그라운드·광고 정지 및 복귀 재개)
// 모든 소리는 미리 풀어서 Web Audio로 낸다. iOS는 HTMLMediaElement.volume을 바꿀 수 없다(근거: T-135 진행 기록)
import { AUDIO, BGM, SFX, type AmbKey, type BgmKey, type LoopKey, type SfxDef, type SfxKey } from './data-audio'
import { LAYOUT } from './data'
import { onPause, onResume } from './platform'

export type { AmbKey, BgmKey, SfxKey }
export type MuteReason = 'hidden' | 'ad'

export interface AudioState {
  bgm: boolean
  sfx: boolean
  hidden: boolean
  ad: boolean
  bgmMuted: boolean
  sfxMuted: boolean
  loopOn: boolean
  loopPlaying: boolean
  activeSfx: number
}

export const SFX_KEYS = Object.keys(SFX) as SfxKey[]

const LOOP_FREQ_HZ = 440
const LOOP_GAIN = 0.12

// 배경음 전역 활성화 여부(settings.bgm 토글과 별개)
let bgmEnabled = true
let userBgm = true
let userSfx = true
let flagHidden = false
let flagAd = false
let loopOn = false
let audioInitialized = false

let ctx: AudioContext | null = null
let loopOsc: OscillatorNode | null = null
let loopGain: GainNode | null = null

const changeListeners = new Set<() => void>()

function notifyChange(): void {
  for (const cb of changeListeners) cb()
}

export function setBgmEnabled(on: boolean): void {
  bgmEnabled = on
  syncAudio()
}

export function isBgmMuted(): boolean {
  return !bgmEnabled || !userBgm || flagHidden || flagAd
}

export function isSfxMuted(): boolean {
  return !userSfx || flagHidden || flagAd
}

export function getAudioState(): AudioState {
  const bgmMuted = isBgmMuted()
  return {
    bgm: userBgm,
    sfx: userSfx,
    hidden: flagHidden,
    ad: flagAd,
    bgmMuted,
    sfxMuted: isSfxMuted(),
    loopOn,
    loopPlaying: loopOn && !bgmMuted,
    activeSfx: voices.size,
  }
}

export function onAudioChange(cb: () => void): () => void {
  changeListeners.add(cb)
  return () => changeListeners.delete(cb)
}

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (Ctor) {
      ctx = new Ctor()
      output(ctx) // 압축기를 첫 소리와 함께 만들면 그 첫 타격이 작아진다. 미리 켜 둔다
    }
  }
  return ctx
}

function ramp(param: AudioParam, to: number, ms: number, now: number): void {
  const from = param.value
  param.cancelScheduledValues(0)
  param.setValueAtTime(from, now)
  param.linearRampToValueAtTime(to, now + ms / 1000)
}

// 모든 소리가 지나는 마지막 단. 여러 소리가 겹쳐도 1.0을 넘어 찢어지지 않게 누른다
let master: AudioNode | null = null

function output(ac: AudioContext): AudioNode {
  if (master) return master
  const { threshold, ratio, knee, attack, release, trim } = AUDIO.limiter
  const comp = ac.createDynamicsCompressor()
  comp.threshold.value = threshold
  comp.ratio.value = ratio
  comp.knee.value = knee
  comp.attack.value = attack
  comp.release.value = release
  const level = ac.createGain()
  level.gain.value = trim
  comp.connect(level).connect(ac.destination)
  return (master = comp)
}

// ── 배경음·환경음: 통째로 풀어 샘플 단위로 반복한다 ──
// 90초 스테레오에 35MB쯤 쓴다. 자리마다 지금 곡만 들고 있고, 바꾸는 동안(다음 곡을 푸는 시간 + 300ms)만 둘이다

interface Loop {
  key: LoopKey
  out: GainNode
  vol: number
  buffer: AudioBuffer | null
  from: number // 반복 구간(초)
  to: number
  src: AudioBufferSourceNode | null // 소리가 나는 동안만 있다
  at: number // 멈춘 위치(초). 나는 동안은 시작한 위치
  since: number // 시작한 때(ctx.currentTime)
  fresh: boolean // 아직 한 번도 나지 않았다
  ready: Promise<void>
}
interface Slot {
  key: LoopKey | null // 마지막으로 부른 곡
  cur: Loop | null // 지금 나는 곡
  next: Loop | null // 푸는 중인 곡. 다 풀리면 cur와 바꾼다
  leaving: { loop: Loop; timer: ReturnType<typeof setTimeout> } | null
}

const bgm: Slot = { key: null, cur: null, next: null, leaving: null }
const amb: Slot = { key: null, cur: null, next: null, leaving: null }
let duckGain: GainNode | null = null

// m4a 머리(moov)에 적힌 앞 빈 구간과 진짜 길이(초). AAC는 앞에 빈 구간(보통 1024샘플)이 붙고,
// 이것을 빼고 푸는지는 브라우저가 정한다. 크롬은 뺀다(T-135 진행 기록)
export function aacRange(data: ArrayBuffer): { skip: number; length: number } | null {
  const v = new DataView(data)
  const four = (s: string): number => [...s].reduce((n, c) => n * 256 + c.charCodeAt(0), 0)
  let start = 0
  while (start + 8 <= v.byteLength && v.getUint32(start + 4) !== four('moov')) {
    const size = v.getUint32(start)
    if (size < 8) return null
    start += size
  }
  if (start + 8 > v.byteLength) return null
  const end = Math.min(v.byteLength, start + v.getUint32(start)) - 24
  // 상자 이름 바로 뒤(버전 칸)의 위치
  const body = (type: string): number => {
    for (let i = start + 8; i < end; i++) if (v.getUint32(i) === four(type)) return i + 4
    return -1
  }
  const mdhd = body('mdhd')
  const elst = body('elst')
  // 버전 0(32비트 칸)만 읽는다. 우리 파일은 모두 이 꼴이다
  if (mdhd < 0 || elst < 0 || v.getUint8(mdhd) !== 0 || v.getUint8(elst) !== 0) return null
  const rate = v.getUint32(mdhd + 12)
  const skip = v.getInt32(elst + 12)
  if (rate === 0 || skip < 0) return null
  return { skip: skip / rate, length: (v.getUint32(mdhd + 16) - skip) / rate }
}

// 아이폰 앱(Capacitor)은 소리 파일에만 HTTP 상태를 붙이지 않는다. 다 받아도 status 0, ok false다. 없는 파일이면 fetch가 실패한다
const arrived = (res: Response): boolean => res.ok || res.status === 0

async function loadLoop(slot: Slot, loop: Loop, ac: AudioContext): Promise<void> {
  try {
    const res = await fetch(`/assets/${loop.key}.m4a`)
    if (!arrived(res)) throw new Error(String(res.status))
    const data = await res.arrayBuffer()
    if (slot.next !== loop) return
    const range = aacRange(data) // 풀면 data가 비므로 먼저 읽는다
    const buffer = await ac.decodeAudioData(data)
    if (slot.next !== loop) return // 푸는 동안 곡이 바뀌었다
    if (range) {
      const kept = buffer.duration - range.length > range.skip / 2 // 빈 구간을 빼지 않고 풀었다
      loop.from = kept ? range.skip : 0
      loop.to = Math.min(buffer.duration, loop.from + range.length)
    } else loop.to = buffer.duration
    loop.at = loop.from
    loop.buffer = buffer
    leave(slot)
    slot.cur = loop
    slot.next = null
    syncSlot(slot)
  } catch {
    // 파일이 없거나 풀지 못하면 앞 곡만 멈추고 조용히 넘어간다
    if (slot.next !== loop) return
    dropNext(slot)
    leave(slot)
  }
}

function startLoop(loop: Loop, ac: AudioContext): void {
  const src = ac.createBufferSource()
  src.buffer = loop.buffer
  src.loop = true
  src.loopStart = loop.from
  src.loopEnd = loop.to
  src.connect(loop.out)
  src.start(0, loop.at)
  loop.src = src
  loop.since = ac.currentTime
  if (!loop.fresh) return
  loop.fresh = false
  loop.out.gain.value = 0
  ramp(loop.out.gain, loop.vol, AUDIO.bgmFadeMs, ac.currentTime)
}

function stopLoop(loop: Loop): void {
  if (!loop.src || !ctx) return
  const span = loop.to - loop.from
  loop.at = loop.from + ((loop.at - loop.from + ctx.currentTime - loop.since) % span)
  loop.src.stop()
  loop.src.disconnect()
  loop.src = null
  loop.out.gain.cancelScheduledValues(0)
  loop.out.gain.value = loop.vol
}

function dropLeaving(slot: Slot): void {
  if (!slot.leaving) return
  clearTimeout(slot.leaving.timer)
  stopLoop(slot.leaving.loop)
  slot.leaving.loop.out.disconnect()
  slot.leaving = null
}

function dropNext(slot: Slot): void {
  slot.next?.out.disconnect()
  slot.next = null
}

// 지금 나는 곡을 서서히 줄인다
function leave(slot: Slot): void {
  dropLeaving(slot)
  const old = slot.cur
  slot.cur = null
  if (old?.src && ctx) {
    ramp(old.out.gain, 0, AUDIO.bgmFadeMs, ctx.currentTime)
    slot.leaving = { loop: old, timer: setTimeout(() => dropLeaving(slot), AUDIO.bgmFadeMs) }
  } else old?.out.disconnect()
}

// 음소거 상태에 맞춰 멈추거나 멈춘 곳부터 잇는다
function syncSlot(slot: Slot): void {
  const loop = slot.cur
  if (isBgmMuted()) {
    dropLeaving(slot)
    if (loop) stopLoop(loop)
  } else if (loop?.buffer && !loop.src && ctx) startLoop(loop, ctx)
}

function playLoop(slot: Slot, key: LoopKey | null): void {
  if (key === slot.key) return
  slot.key = key
  dropNext(slot)
  if (key === null) return leave(slot)
  if (key === slot.cur?.key || typeof fetch === 'undefined') return // 푸는 동안 제자리로 돌아왔으면 나던 곡을 그대로 둔다
  const ac = getContext()
  if (!ac) return
  const out = ac.createGain()
  if (slot === bgm) {
    if (!duckGain) {
      duckGain = ac.createGain()
      duckGain.connect(output(ac))
    }
    out.connect(duckGain)
  } else out.connect(output(ac))
  const loop: Loop = {
    key, out, vol: BGM[key].vol, buffer: null, from: 0, to: 0, src: null, at: 0, since: 0, fresh: true,
    ready: Promise.resolve(),
  }
  slot.next = loop
  loop.ready = loadLoop(slot, loop, ac)
}

export function playBgm(key: BgmKey | null): void {
  playLoop(bgm, key)
}

// 배경음과 함께 깔리는 환경음. 음소거 규칙은 배경음과 같고, 폭발 때 낮아지지 않는다
export function playAmb(key: AmbKey | null): void {
  playLoop(amb, key)
}

// 소리 확인 화면용: 끝나기 sec초 전으로 옮겨 반복 지점을 바로 듣는다
export async function seekToLoop(slotName: 'bgm' | 'amb', sec: number): Promise<void> {
  const slot = slotName === 'bgm' ? bgm : amb
  const loop = slot.next ?? slot.cur
  await loop?.ready
  if (!loop?.buffer || slot.cur !== loop) return
  stopLoop(loop)
  loop.at = Math.max(loop.from, loop.to - sec)
  syncSlot(slot)
}

function duckBgm(ac: AudioContext): void {
  if (!duckGain) return
  const { to, downMs, holdMs, upMs } = AUDIO.duck
  const t = ac.currentTime
  const hold = t + (downMs + holdMs) / 1000
  ramp(duckGain.gain, to, downMs, t)
  duckGain.gain.setValueAtTime(to, hold)
  duckGain.gain.linearRampToValueAtTime(1, hold + upMs / 1000)
}

// 설정·백그라운드·광고 상태를 모든 소리에 적용한다
function syncAudio(): void {
  if (isSfxMuted()) for (const v of [...voices]) v.stop()
  syncSlot(bgm)
  syncSlot(amb)
  if (flagHidden || flagAd) void ctx?.suspend().catch(() => {})
  else void ctx?.resume().catch(() => {}) // 멈추는 중일 수 있어 상태를 보지 않고 부른다
  syncLoopNode()
  notifyChange()
}

function syncLoopNode(): void {
  const on = loopOn && !isBgmMuted()
  if (!on) {
    if (loopGain && ctx) loopGain.gain.setTargetAtTime(0, ctx.currentTime, 0.01)
    return
  }
  const audioCtx = getContext()
  if (!audioCtx) return
  if (audioCtx.state !== 'running') void audioCtx.resume().catch(() => {})
  if (!loopOsc || !loopGain) {
    loopGain = audioCtx.createGain()
    loopGain.gain.setValueAtTime(LOOP_GAIN, audioCtx.currentTime)
    loopGain.connect(audioCtx.destination)

    loopOsc = audioCtx.createOscillator()
    loopOsc.type = 'sine'
    loopOsc.frequency.setValueAtTime(LOOP_FREQ_HZ, audioCtx.currentTime)
    loopOsc.connect(loopGain)
    loopOsc.start()
  } else {
    loopGain.gain.setTargetAtTime(LOOP_GAIN, audioCtx.currentTime, 0.015)
  }
}

function retryOnTouch(): void {
  if (flagHidden || flagAd) return
  // iOS는 전화 등으로 'interrupted'가 되기도 한다
  if (ctx && ctx.state !== 'running') void ctx.resume().catch(() => {})
  syncSlot(bgm)
  syncSlot(amb)
}

export function initAudio(settings?: { bgm: boolean; sfx: boolean }): void {
  if (settings) {
    userBgm = settings.bgm
    userSfx = settings.sfx
  }
  if (audioInitialized) {
    syncAudio()
    return
  }
  audioInitialized = true

  onPause(() => {
    mute('hidden')
  })

  onResume(() => {
    unmute('hidden')
  })

  if (typeof window !== 'undefined') {
    // 손가락 터치는 뗄 때(pointerup) 비로소 소리 허가가 난다
    for (const type of ['pointerdown', 'pointerup']) {
      window.addEventListener(type, retryOnTouch, { passive: true })
    }
    // 버튼 클릭음: .mil-btn 이 눌리면 sfx_click
    document.addEventListener('click', (e) => {
      const t = e.target as Element | null
      if (t && typeof t.closest === 'function' && t.closest('.mil-btn')) playSfx('sfx_click')
    })
  }

  void loadSfx()
  syncAudio()
}

export function setSettings(settings: { bgm: boolean; sfx: boolean }): void {
  userBgm = settings.bgm
  userSfx = settings.sfx
  syncAudio()
}

export function mute(reason: MuteReason): void {
  if (reason === 'hidden') flagHidden = true
  if (reason === 'ad') flagAd = true
  syncAudio()
}

export function unmute(reason: MuteReason): void {
  if (reason === 'hidden') flagHidden = false
  if (reason === 'ad') flagAd = false
  syncAudio()
}

export function setLoopTone(on: boolean): void {
  loopOn = on
  syncAudio()
}

export function toggleLoopTone(): boolean {
  setLoopTone(!loopOn)
  return loopOn
}

// ── 효과음: 미리 풀어 둔 소리를 바로 낸다 ──

interface Voice {
  prio: number
  at: number // 난 때
  owner: unknown
  stop: (fadeMs?: number) => void
}

const voices = new Set<Voice>() // 먼저 난 소리가 앞이다
const buffers = new Map<SfxKey, (AudioBuffer | null)[]>() // 없거나 풀지 못한 가짓수는 null
const lastVariant = new Map<SfxKey, number>()
const lastAt = new Map<SfxKey, number>()
let sfxLoading: Promise<void> | null = null

async function loadOne(ac: AudioContext, file: string): Promise<AudioBuffer | null> {
  try {
    const res = await fetch(`/assets/${file}.m4a`)
    // 개발 서버는 없는 파일에도 200을 주므로 풀리는지까지 봐야 안다
    return arrived(res) ? await ac.decodeAudioData(await res.arrayBuffer()) : null
  } catch {
    return null
  }
}

export function loadSfx(): Promise<void> {
  const ac = getContext()
  if (!ac || typeof fetch === 'undefined') return Promise.resolve()
  sfxLoading ??= Promise.all(
    SFX_KEYS.flatMap((key) => {
      const list: (AudioBuffer | null)[] = Array.from({ length: SFX[key].n }, () => null)
      buffers.set(key, list)
      return list.map(async (_, i) => {
        list[i] = await loadOne(ac, i === 0 ? key : `${key}_${i + 1}`)
      })
    })
  ).then(() => {})
  return sfxLoading
}

export function hasSfx(key: SfxKey, variant: number): boolean {
  return !!buffers.get(key)?.[variant]
}

export interface SfxOpts {
  pan?: number // -1(왼쪽) ~ 1(오른쪽)
  gain?: number
  owner?: unknown // stopSfx로 끊을 때 쓰는 표
}

// 소리가 난 열(소수도 된다)의 좌우 위치. 가장자리 열도 한쪽으로 다 쏠리지 않는다
export const lanePan = (col: number): number => Math.max(-1, Math.min(1, (col / (LAYOUT.cols - 1)) * 2 - 1)) * AUDIO.panMax

export function playAt(key: SfxKey, col: number, owner?: unknown): boolean {
  return playSfx(key, { pan: lanePan(col), owner })
}

// owner가 낸 소리만 끊는다(폭약 타이머, K9 포격 낙하음)
export function stopSfx(owner: unknown): void {
  for (const v of [...voices]) if (v.owner === owner) v.stop(AUDIO.cutMs)
}

export function playSfx(key: SfxKey = 'sfx_click', opts: SfxOpts = {}): boolean {
  const now = performance.now()
  // 브리핑은 글자로 된 키를 넘긴다(lobby.ts). 표에 없으면 조용히 넘어간다
  const def: SfxDef | undefined = SFX[key]
  if (!def || now - (lastAt.get(key) ?? -Infinity) < def.gap) return false

  const ready = (buffers.get(key) ?? []).flatMap((b, i) => (b ? [i] : []))
  const fresh = ready.length > 1 ? ready.filter((i) => i !== lastVariant.get(key)) : ready
  // 게임 시드 난수(debug.ts)를 쓰면 같은 시드의 판이 달라지므로 쓰지 않는다
  const pick = fresh[Math.floor(Math.random() * fresh.length)]
  if (pick === undefined || !startVoice(key, pick, opts)) return false
  lastVariant.set(key, pick)
  lastAt.set(key, now)
  return true
}

// 가짓수를 골라 낸다. 간격과 직전 가짓수를 따지지 않는다(소리 확인 화면용)
export function startVoice(key: SfxKey, variant: number, { pan = 0, gain = 1, owner }: SfxOpts = {}): boolean {
  const def: SfxDef = SFX[key]
  const buffer = buffers.get(key)?.[variant]
  // 멈춰 있을 때 예약하면 다시 켜지는 순간 옛 소리가 한꺼번에 터지므로 버린다
  if (isSfxMuted() || !ctx || ctx.state !== 'running' || !buffer) return false

  if (voices.size >= AUDIO.maxSfx) {
    // 폭발처럼 긴 소리는 앞부분만 지키고 꼬리는 아무에게나 내준다. 알림은 끝까지 지킨다
    const old = performance.now() - AUDIO.tailMs
    const rank = (v: Voice): number => (v.prio < AUDIO.alertPrio && v.at < old ? -1 : v.prio)
    let weakest: Voice | undefined
    for (const v of voices) if (!weakest || rank(v) < rank(weakest)) weakest = v
    // 알림끼리만 차면 가장 먼저 난 것이 새 알림에 양보한다
    if (!weakest || rank(weakest) > def.prio || (rank(weakest) === def.prio && def.prio < AUDIO.alertPrio)) return false
    weakest.stop(AUDIO.cutMs)
  }

  const ac = ctx
  const src = ac.createBufferSource()
  src.buffer = buffer
  src.playbackRate.value = 1 + (Math.random() * 2 - 1) * def.pitch
  const level = ac.createGain()
  level.gain.value = def.vol * gain
  const panner = ac.createStereoPanner()
  panner.pan.value = Math.max(-1, Math.min(1, pan))
  src.connect(level).connect(panner).connect(output(ac))

  const voice: Voice = {
    prio: def.prio,
    at: performance.now(),
    owner,
    stop: (fadeMs = 0) => {
      if (!voices.delete(voice)) return
      if (fadeMs > 0) ramp(level.gain, 0, fadeMs, ac.currentTime)
      else panner.disconnect() // 음소거는 즉시
      src.stop(ac.currentTime + fadeMs / 1000)
    },
  }
  src.onended = () => {
    voices.delete(voice)
    panner.disconnect()
  }
  voices.add(voice)
  src.start()
  if (def.duck && gain >= 1) duckBgm(ac)
  return true
}
