// docs/TECH.md §6 오디오 (음소거 OR 규칙, 백그라운드·광고 정지 및 복귀 재개)
// 모든 소리는 Web Audio를 거친다. iOS는 HTMLMediaElement.volume을 바꿀 수 없어 배경음도 GainNode로 조절한다(근거: T-135 진행 기록)
import { AUDIO, BGM, SFX, type BgmKey, type SfxDef, type SfxKey } from './data-audio'
import { onPause, onResume } from './platform'

export type { BgmKey, SfxKey }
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
export const BGM_KEYS = Object.keys(BGM) as BgmKey[]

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
    if (Ctor) ctx = new Ctor()
  }
  return ctx
}

function ramp(param: AudioParam, to: number, ms: number, now: number): void {
  const from = param.value
  param.cancelScheduledValues(0)
  param.setValueAtTime(from, now)
  param.linearRampToValueAtTime(to, now + ms / 1000)
}

// ── 배경음: 같은 파일을 여는 재생기 둘을 번갈아 써서 반복 지점의 틈을 덮는다 ──
// 통째로 풀면 90초 스테레오 곡이 30MB쯤이라 흘려 재생한다

interface Deck {
  el: HTMLAudioElement
  gain: GainNode
}
interface Song {
  out: GainNode
  vol: number
  decks: [Deck, Deck] // [0]이 지금 들리는 쪽
  timer: ReturnType<typeof setTimeout> | undefined
  stopOld: ReturnType<typeof setTimeout> | undefined
}

let bgmKey: BgmKey | null = null
let song: Song | null = null
let duckGain: GainNode | null = null
const leaving = new Map<Song, ReturnType<typeof setTimeout>>()

function makeSong(key: BgmKey, ac: AudioContext): Song {
  if (!duckGain) {
    duckGain = ac.createGain()
    duckGain.connect(ac.destination)
  }
  const out = ac.createGain()
  out.connect(duckGain)
  const deck = (level: number): Deck => {
    const el = new Audio(`/assets/${key}.m4a`)
    el.preload = 'auto'
    el.loop = true // 바꿔치기가 늦거나 막혀도 음악은 끊기지 않는다
    const gain = ac.createGain()
    gain.gain.value = level
    ac.createMediaElementSource(el).connect(gain)
    gain.connect(out)
    return { el, gain }
  }
  const s: Song = { out, vol: BGM[key].vol, decks: [deck(1), deck(0)], timer: undefined, stopOld: undefined }
  for (const { el } of s.decks) {
    for (const type of ['loadedmetadata', 'seeked']) el.addEventListener(type, () => {
      if (s.decks[0].el === el) armLoop(s)
    })
  }
  return s
}

// 반복 예약을 지우고 지금 들리는 재생기 하나만 남긴다
function settleLoop(s: Song): void {
  clearTimeout(s.timer)
  clearTimeout(s.stopOld)
  s.timer = s.stopOld = undefined
  const [cur, next] = s.decks
  next.el.pause()
  cur.gain.gain.cancelScheduledValues(0)
  next.gain.gain.cancelScheduledValues(0)
  cur.gain.gain.value = 1
  next.gain.gain.value = 0
}

function haltSong(s: Song): void {
  settleLoop(s)
  s.decks[0].el.pause()
}

function armLoop(s: Song): void {
  clearTimeout(s.timer)
  s.timer = undefined
  const { el } = s.decks[0]
  if (s !== song || el.paused || !Number.isFinite(el.duration)) return
  const wait = (el.duration - el.currentTime) * 1000 - AUDIO.loopOverlapMs
  s.timer = setTimeout(() => {
    // 긴 타이머는 재생 위치와 어긋날 수 있어 가까이 와서 한 번 더 잰다
    const left = (el.duration - el.currentTime) * 1000 - AUDIO.loopOverlapMs
    if (left > 20) armLoop(s)
    else swapDecks(s)
  }, Math.max(0, wait))
}

function swapDecks(s: Song): void {
  s.timer = undefined
  const [cur, next] = s.decks
  next.el.currentTime = 0
  next.el.play().then(
    () => {
      if (s !== song || !ctx || cur.el.paused || next.el.paused) return
      s.decks = [next, cur]
      ramp(next.gain.gain, 1, AUDIO.loopFadeMs, ctx.currentTime)
      ramp(cur.gain.gain, 0, AUDIO.loopFadeMs, ctx.currentTime)
      clearTimeout(s.stopOld)
      s.stopOld = setTimeout(() => {
        s.stopOld = undefined
        cur.el.pause()
      }, AUDIO.loopFadeMs + 30)
      armLoop(s)
    },
    () => {
      // 두 번째 재생기가 막히면 el.loop가 처음으로 돌린다. 다음 바퀴에 다시 해 본다
      if (s !== song || cur.el.paused) return
      clearTimeout(s.timer)
      s.timer = setTimeout(() => armLoop(s), AUDIO.loopOverlapMs * 2)
    }
  )
}

function dropLeaving(): void {
  for (const [s, timer] of leaving) {
    clearTimeout(timer)
    closeSong(s)
  }
  leaving.clear()
}

function closeSong(s: Song): void {
  haltSong(s)
  s.out.disconnect()
  for (const { el } of s.decks) {
    el.removeAttribute('src') // 버퍼를 놓아 준다
    el.load()
  }
}

// 현재 배경음을 음소거 상태에 맞춰 멈추거나 잇는다
function syncBgm(): void {
  if (isBgmMuted()) {
    dropLeaving()
    if (song) {
      haltSong(song)
      song.out.gain.cancelScheduledValues(0)
      song.out.gain.value = song.vol
    }
    return
  }
  const s = song
  if (!s || !s.decks[0].el.paused) return
  // 자동재생이 막히면 조용히 넘어가고 다음 터치에서 다시 시도한다
  s.decks[0].el.play().then(() => armLoop(s), () => {})
}

export function playBgm(key: BgmKey | null): void {
  if (key === bgmKey) return
  bgmKey = key
  dropLeaving()

  const old = song
  song = null
  if (old) {
    if (isBgmMuted() || !ctx) closeSong(old)
    else {
      settleLoop(old)
      ramp(old.out.gain, 0, AUDIO.bgmFadeMs, ctx.currentTime)
      leaving.set(
        old,
        setTimeout(() => {
          leaving.delete(old)
          closeSong(old)
        }, AUDIO.bgmFadeMs)
      )
    }
  }
  if (key === null || typeof Audio === 'undefined') return
  const ac = getContext()
  if (!ac) return
  song = makeSong(key, ac)
  song.out.gain.value = isBgmMuted() ? song.vol : 0
  if (!isBgmMuted()) ramp(song.out.gain, song.vol, AUDIO.bgmFadeMs, ac.currentTime)
  syncBgm()
}

// 소리 확인 화면용: 끝나기 sec초 전으로 옮겨 반복 지점을 바로 듣는다
export function seekBgmToLoop(sec: number): void {
  const el = song?.decks[0].el
  if (el && Number.isFinite(el.duration)) el.currentTime = Math.max(0, el.duration - sec)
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
  syncBgm()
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
  syncBgm()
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
    return res.ok ? await ac.decodeAudioData(await res.arrayBuffer()) : null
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
}

export function playSfx(key: SfxKey = 'sfx_click', opts: SfxOpts = {}): boolean {
  const now = performance.now()
  // 화면 코드는 표에 없는 키를 넘길 수 있다(screens.ts의 선택 효과음)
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
export function startVoice(key: SfxKey, variant: number, { pan = 0, gain = 1 }: SfxOpts = {}): boolean {
  const def: SfxDef = SFX[key]
  const buffer = buffers.get(key)?.[variant]
  // 멈춰 있을 때 예약하면 다시 켜지는 순간 옛 소리가 한꺼번에 터지므로 버린다
  if (isSfxMuted() || !ctx || ctx.state !== 'running' || !buffer) return false

  if (voices.size >= AUDIO.maxSfx) {
    let weakest: Voice | undefined
    for (const v of voices) if (!weakest || v.prio < weakest.prio) weakest = v
    if (!weakest || weakest.prio >= def.prio) return false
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
  src.connect(level).connect(panner).connect(ac.destination)

  const voice: Voice = {
    prio: def.prio,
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
  if (def.duck) duckBgm(ac)
  return true
}
