import { BlendModes, GameObjects, Geom, Textures, type Scene, type Types } from 'phaser'
import { ART, FX, NEW_CARD_FX, LAYOUT, UI } from '../data'
import { autoStart, bulletMs, flashGate, FX2, stepAuto, type Auto } from '../data-fx'
import { gunTip, playFx } from './art'
import { extraAllowed, scaledCount, textAllowed } from './budget'

// 도형·트윈·파티클만 쓰는 공통 연출. 피·시체 표현은 쓰지 않는다
// 여기는 바탕(텍스처·재사용·상한·자동 감소)과 기존 연출, v2 연출은 fx-v2.ts

// ---- 얼마나 화려하게 낼지 ----
// ?fx=low 는 저사양, ?fx=high 는 전체로 고정한다. 둘 다 자동 조절보다 우선한다
// 기본은 전체 연출(폰 기본 저사양은 2026-10-30 아이폰 전장 검은 화면 때문에 뺐다)
const HIGH = 'high'
const fxParam = new URLSearchParams(location.search).get('fx')
const pinned = fxParam === FX.lowValue || fxParam === HIGH
let low = fxParam === FX.lowValue
let auto: Auto = autoStart()
// 저사양 모드: ?fx=low 이거나, 전투 중 프레임 속도가 오래 낮으면 BattleScene이 켠다(세션 동안 유지). 켜지면 파티클 절반, 데미지 숫자 생략
export const setLowFx = (on: boolean): void => {
  if (!pinned) low = on
}
export const isLowFx = (): boolean => low
// 지금 낼 수 있는 양(0~1). 저사양 배율과 자동 단계 중 작은 쪽
export const amount = (): number => Math.min(low ? FX.lowScale : 1, FX2.auto.scale[auto.level] ?? 1)
// 넓은 가산 빛을 낼 여유가 있는가(폰에서 가장 비싸다)
export const rich = (): boolean => !low && auto.level < FX2.auto.scale.length - 1
// 설정 화면의 "데미지 숫자" 토글(save.settings.dmgNumbers). BattleScene이 저장을 읽은 뒤 넣는다
const opts = { dmgNumbers: true }
export const setFxOptions = (o: { dmgNumbers: boolean }): void => {
  opts.dmgNumbers = o.dmgNumbers
}
export const dmgNumbersOn = (): boolean => opts.dmgNumbers
// 떠 있는 숫자·글자 수. 트윈이 끝나기 전에 씬이 멈추면 어긋나므로 resetStop에서 0으로 되돌린다
let liveTexts = 0
let pooledTexts = 0 // 숨겨 둔 글자 전체 수

// ---- 텍스처 한 장 ----
// 부드러운 빛·연기·탄·로켓·그을음을 캔버스 한 장에 그려 두고 프레임으로 나눠 쓴다
// 그림 안의 비율 숫자는 모양 자체라 데이터로 빼지 않는다
type Frame = keyof typeof FX2.sheet.frames
type Pen = CanvasRenderingContext2D
const INK = '#1b1d26' // 외곽선(ART §2)

function radial(c: Pen, x: number, y: number, r: number, stops: [number, number][], rgb = '255,255,255'): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  for (const [at, a] of stops) g.addColorStop(at, `rgba(${rgb},${a})`)
  c.fillStyle = g
  c.fillRect(x - r, y - r, r * 2, r * 2)
}
function poly(c: Pen, pts: [number, number][], fill: string | CanvasGradient, stroke?: string): void {
  c.beginPath()
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
  c.closePath()
  c.fillStyle = fill
  c.fill()
  if (!stroke) return
  c.strokeStyle = stroke
  c.lineWidth = 2
  c.stroke()
}
// 불규칙한 검은 얼룩(타원) + 밝은 재 테두리 + 바깥으로 튄 자국. 무채색이라 피로 보이지 않는다
function paintScorch(c: Pen, w: number, h: number, seed: number): void {
  const n = (i: number) => Math.abs(Math.sin(i * 12.9898 + seed) * 43758.5453) % 1
  c.translate(w / 2, h / 2)
  c.scale(1, h / w)
  const R = w / 2
  for (let i = 0; i < 16; i++) {
    const a = i * 0.393 + n(i) * 0.3
    const d = R * (0.5 + n(i + 40) * 0.12)
    radial(c, Math.cos(a) * d, Math.sin(a) * d, R * (0.2 + n(i + 80) * 0.16), [[0, 0.22], [1, 0]], '104,98,88')
  }
  for (let i = 0; i < 14; i++) {
    const a = i * 0.449 + n(i + 7) * 0.5
    const len = R * (0.62 + n(i + 21) * 0.34)
    const t = 0.06 + n(i + 33) * 0.05
    poly(c, [[Math.cos(a - t) * R * 0.3, Math.sin(a - t) * R * 0.3], [Math.cos(a) * len, Math.sin(a) * len], [Math.cos(a + t) * R * 0.3, Math.sin(a + t) * R * 0.3]], 'rgba(12,12,14,0.7)')
  }
  for (let i = 0; i < 12; i++) {
    const a = i * 0.524 + n(i + 3)
    const d = R * (0.12 + 0.4 * n(i + 60))
    radial(c, Math.cos(a) * d, Math.sin(a) * d, R * (0.2 + n(i + 11) * 0.2), [[0, 0.34], [0.6, 0.2], [1, 0]], '14,13,14')
  }
  radial(c, 0, 0, R * 0.4, [[0, 0.5], [0.5, 0.3], [1, 0]], '6,6,8')
  // 둘레로 튄 검댕 알갱이
  for (let i = 0; i < 22; i++) {
    const a = i * 0.286 + n(i + 5)
    const d = R * (0.5 + n(i + 71) * 0.44)
    const s = 2 + n(i + 90) * 4
    c.fillStyle = 'rgba(16,15,15,0.6)'
    c.fillRect(Math.cos(a) * d - s / 2, Math.sin(a) * d - s / 2, s, s)
  }
}
const PAINT: Record<Frame, (c: Pen, w: number, h: number) => void> = {
  glow: (c, w) => radial(c, w / 2, w / 2, w / 2, [[0, 0.95], [0.22, 0.62], [0.55, 0.2], [1, 0]]),
  dot: (c, w) => {
    c.fillStyle = '#fff'
    c.beginPath()
    c.arc(w / 2, w / 2, w / 2 - 0.5, 0, Math.PI * 2)
    c.fill()
  },
  square: (c, w, h) => poly(c, [[0, 0], [w, 0], [w, h], [0, h]], '#fff'),
  plus: (c, w) => {
    const t = FX.tex.plusThick
    c.fillStyle = '#fff'
    c.fillRect(0, (w - t) / 2, w, t)
    c.fillRect((w - t) / 2, 0, t, w)
  },
  px: (c, w, h) => poly(c, [[-2, -2], [w + 2, -2], [w + 2, h + 2], [-2, h + 2]], '#fff'), // 늘려 쓰므로 가장자리까지 칠한다
  flake: (c, w) => radial(c, w / 2, w / 2, w / 2, [[0, 1], [0.45, 0.8], [1, 0]]),
  ring: (c, w) => radial(c, w / 2, w / 2, w / 2, [[0, 0], [0.7, 0], [0.86, 1], [0.92, 0.85], [1, 0]]),
  puff: (c, w) => {
    for (let i = 0; i < 9; i++) radial(c, w / 2 + Math.cos(i * 2.4) * w * 0.021 * i, w / 2 + Math.sin(i * 2.4) * w * 0.021 * i, w * 0.27, [[0, 0.34], [0.6, 0.24], [1, 0]])
  },
  star: (c, w) => {
    const m = w / 2
    const g = c.createRadialGradient(m, m, 0, m, m, m)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    for (const [long, thin, turn] of [[m, 5, 0], [m, 5, Math.PI / 2], [m * 0.6, 4, Math.PI / 4], [m * 0.6, 4, -Math.PI / 4]] as const) {
      c.save()
      c.translate(m, m)
      c.rotate(turn)
      c.translate(-m, -m)
      poly(c, [[m - long, m], [m, m - thin], [m + long, m], [m, m + thin]], g)
      c.restore()
    }
    radial(c, m, m, m * 0.34, [[0, 1], [0.4, 0.6], [1, 0]])
  },
  chunk: (c, w, h) => {
    poly(c, [[2, h * 0.4], [w * 0.35, 1], [w - 3, 3], [w - 1, h * 0.65], [w * 0.6, h - 1], [3, h - 3]], '#fff')
    poly(c, [[3, h * 0.62], [w - 1, h * 0.6], [w * 0.6, h - 1], [3, h - 3]], '#a8a8a8')
  },
  grenade: (c, w, h) => {
    poly(c, [[w * 0.36, 1], [w * 0.68, 1], [w * 0.74, h * 0.3], [w * 0.36, h * 0.3]], '#8b8f86', INK)
    c.beginPath()
    c.ellipse(w / 2, h * 0.6, w * 0.38, h * 0.34, 0, 0, Math.PI * 2)
    c.fillStyle = '#5c6e45'
    c.fill()
    c.strokeStyle = INK
    c.lineWidth = 2
    c.stroke()
    c.fillStyle = '#93a874'
    c.fillRect(w * 0.32, h * 0.44, 4, 4)
  },
  shell: (c, w, h) => {
    poly(c, [[2, h - 2], [w * 0.3, h * 0.7], [w * 0.7, h * 0.7], [w - 2, h - 2]], '#6b7078', INK)
    poly(c, [[w / 2, 1], [w * 0.82, h * 0.3], [w * 0.72, h * 0.78], [w * 0.28, h * 0.78], [w * 0.18, h * 0.3]], '#7d8a63', INK)
    c.fillStyle = '#e0b95a'
    c.fillRect(w * 0.24, h * 0.36, w * 0.52, 3)
  },
  rocket: (c, w, h) => {
    const m = h / 2
    poly(c, [[1, 2], [12, m - 3], [12, m + 3], [1, h - 2]], '#59614c', INK)
    poly(c, [[8, m - 3], [w * 0.55, m - 3], [w * 0.55, m + 3], [8, m + 3]], '#8a8f7a', INK)
    poly(c, [[w * 0.5, m - 4], [w * 0.66, 2], [w - 2, m], [w * 0.66, h - 2], [w * 0.5, m + 4]], '#6e7d52', INK)
    c.fillStyle = '#e0b95a'
    c.fillRect(w * 0.62, m - 6, 3, 12)
  },
  drop: (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, 'rgba(255,255,255,0)')
    g.addColorStop(1, 'rgba(255,255,255,0.95)')
    c.fillStyle = g
    c.fillRect(1, 0, w - 2, h)
  },
  shadow: (c, w, h) => {
    c.scale(1, h / w)
    radial(c, w / 2, w / 2, w / 2, [[0, 0.95], [0.5, 0.75], [1, 0]], '0,0,0')
  },
  chevron: (c, w, h) => {
    const m = w / 2
    poly(c, [[3, 4], [m, h * 0.55], [w - 3, 4], [w - 3, h * 0.42], [m, h - 3], [3, h * 0.42]], '#fff', INK)
  },
  scorchA: (c, w, h) => paintScorch(c, w, h, 1.7),
  scorchB: (c, w, h) => paintScorch(c, w, h, 5.3),
  reticle: (c, w) => {
    const m = w / 2
    c.strokeStyle = '#fff'
    c.lineWidth = 5
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2
      c.beginPath()
      c.arc(m, m, m * 0.72, a + 0.28, a + Math.PI / 2 - 0.28)
      c.stroke()
      c.beginPath()
      c.moveTo(m + Math.cos(a) * m * 0.46, m + Math.sin(a) * m * 0.46)
      c.lineTo(m + Math.cos(a) * (m - 3), m + Math.sin(a) * (m - 3))
      c.stroke()
    }
  },
  // 머리가 오른쪽인 빛줄기: 옅은 바깥 + 진한 심지
  streak: (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0)
    g.addColorStop(0, 'rgba(255,255,255,0)')
    g.addColorStop(0.7, 'rgba(255,255,255,0.6)')
    g.addColorStop(1, 'rgba(255,255,255,1)')
    poly(c, [[0, h / 2], [w - 8, 0], [w - 1, h / 2], [w - 8, h]], g)
    poly(c, [[w * 0.25, h / 2], [w - 8, h * 0.28], [w - 1, h / 2], [w - 8, h * 0.72]], g)
  },
  // 5번 되풀이되는 빗금. 옆으로 이어 붙여도 끊기지 않는다
  hazard: (c, w, h) => {
    const step = w / 5
    c.beginPath()
    c.rect(0, 0, w, h)
    c.clip()
    for (let i = -1; i < 6; i++) poly(c, [[i * step, h], [i * step + step / 2, h], [i * step + step / 2 + h, 0], [i * step + h, 0]], '#fff')
  },
}

// 작은 캔버스에 그린 뒤 네모로 키우고 투명도를 몇 단계로 끊는다(도트 느낌)
function chunky(paint: (c: Pen, w: number, h: number) => void, w: number, h: number, step: number): HTMLCanvasElement {
  const small = document.createElement('canvas')
  small.width = w / step
  small.height = h / step
  const c = small.getContext('2d')
  if (!c) return small
  c.scale(1 / step, 1 / step)
  paint(c, w, h)
  const img = c.getImageData(0, 0, small.width, small.height)
  const unit = 255 / FX2.sheet.chunkyLevels
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = Math.round((img.data[i] ?? 0) / unit) * unit
  c.putImageData(img, 0, 0)
  return small
}

function bakeSheet(scene: Scene): void {
  const { key, w, h, frames } = FX2.sheet
  if (scene.textures.exists(key)) return
  const tex = scene.textures.createCanvas(key, w, h)
  if (!tex) return
  const c = tex.getContext()
  for (const name of Object.keys(frames) as Frame[]) {
    const [x, y, fw, fh] = frames[name]
    c.save()
    c.translate(x, y)
    const step = (FX2.sheet.chunky as Partial<Record<Frame, number>>)[name]
    if (step) {
      c.imageSmoothingEnabled = false
      c.drawImage(chunky(PAINT[name], fw, fh, step), 0, 0, fw, fh)
    } else PAINT[name](c, fw, fh)
    c.restore()
    tex.add(name, 0, x, y, fw, fh)
  }
  tex.refresh()
  tex.setFilter(Textures.FilterMode.LINEAR) // 게임 전체는 최근접이지만 빛·연기는 크게 늘리므로 부드럽게
}

// ---- 무대: 씬마다 하나 ----
// 이미터·재사용 묶음·그을음·날씨를 들고 있다. 씬이 끝나면 화면 오브젝트는 Phaser가 지우고, 여기서는 붙잡은 것을 놓는다
const KIND = { ...FX.kinds, ...FX2.kinds }
export type Kind = keyof typeof KIND
type Emitter = GameObjects.Particles.ParticleEmitter
type Pool = 'shots' | 'big'
type Stage = {
  emitters: Map<Kind, Emitter> // 처음 쓸 때 만든다
  shots: GameObjects.Group
  big: GameObjects.Group
  ground: GameObjects.Layer // 판 바닥 위, 카드 아래
  marks: GameObjects.Image[] // 그을음. 앞이 가장 오래된 것
  titles: Map<string, GameObjects.Text> // 큰 글자. 자리마다 하나를 다시 쓴다
  flashes: Map<string, number[]> // 넓은 번쩍임(wide)·총구 빛(muzzle)과, 계급으로 커진 빛의 자리별 시각
  focused: { x: number; y: number; at: number } | null // 마지막 집중 사격 자리와 시각. 같은 순간의 제압이 저지인지 가린다
  said: number // 제압 글자를 마지막으로 띄운 시각
  weather: { kind: string; emitter: Emitter; lifeMs: number; veil?: GameObjects.TileSprite } | null // veil: 눈보라의 바람 줄기
  born: number // 첫 프레임 시각(ms)
  since: number // 프레임을 세기 시작한 시각(ms)
  frames: number
}
const stages = new WeakMap<Scene, Stage>()

export function stageOf(scene: Scene): Stage {
  const have = stages.get(scene)
  if (have) return have
  bakeSheet(scene)
  const group = (maxSize: number) => scene.add.group({ classType: GameObjects.Image, maxSize })
  const ground = scene.add.layer()
  // 배경·판·카드가 모두 깊이 0이라 목록 순서로 끼워 넣는다. 첫 컨테이너가 판 바닥이다(board.ts)
  scene.children.moveTo(ground, scene.children.list.findIndex((o) => o.type === 'Container') + 1)
  const st: Stage = { emitters: new Map(), shots: group(FX2.max.shots), big: group(FX2.max.big), ground, marks: [], titles: new Map(), flashes: new Map(), focused: null, said: -Infinity, weather: null, born: -1, since: 0, frames: 0 }
  stages.set(scene, st)
  const tick = (time: number) => tickStage(scene, st, time)
  scene.events.on('preupdate', tick)
  scene.events.once('shutdown', () => {
    scene.events.off('preupdate', tick)
    stages.delete(scene)
  })
  return st
}

// 매 프레임: 파티클이 트윈처럼 배속·일시정지를 따르게 하고, 프레임 속도에 맞춰 연출 단계를 조절한다
function tickStage(scene: Scene, st: Stage, time: number): void {
  const rate = scene.tweens.paused ? 0 : scene.tweens.timeScale
  for (const e of st.emitters.values()) e.timeScale = rate
  if (st.weather) {
    const max = Math.ceil(FX2.max.weather * amount())
    st.weather.emitter.timeScale = rate
    st.weather.emitter.maxAliveParticles = max
    st.weather.emitter.frequency = st.weather.lifeMs / max
  }
  // Phaser의 actualFps는 1초에 25%씩만 따라와 늦다. 직접 센다
  if (st.born < 0) st.born = st.since = time
  st.frames++
  const span = time - st.since
  if (span < FX2.auto.windowMs) return
  // 화면을 껐다 켠 긴 공백은 느린 프레임이 아니므로 버린다
  if (!pinned && span < FX2.auto.windowMs * 2 && time - st.born > FX2.auto.graceSec * UI.fx.msPerSec) auto = stepAuto(auto, (st.frames * UI.fx.msPerSec) / span, span / UI.fx.msPerSec)
  st.since = time
  st.frames = 0
}

// 재사용 그림 하나를 꺼낸다. 상한이면 null(그 연출만 건너뛴다). 다 쓰면 free
export function sprite(scene: Scene, pool: Pool, frame: Frame, x: number, y: number, depth: number = FX2.depth.over): GameObjects.Image | null {
  const g = stageOf(scene)[pool]
  if (g.getTotalUsed() >= Math.ceil(FX2.max[pool] * amount())) return null
  const o = g.get(x, y, FX2.sheet.key, frame) as GameObjects.Image | null
  if (!o) return null
  return o.setActive(true).setVisible(true).setFrame(frame).setOrigin(0.5).setScale(1).setRotation(0).setAlpha(1).setTint(FX.tex.color).setBlendMode(BlendModes.NORMAL).setScrollFactor(1).setDepth(depth)
}
export function free(scene: Scene, o: GameObjects.Image): void {
  const st = stageOf(scene)
  st.shots.killAndHide(o)
  st.big.killAndHide(o)
}

// 커지며 사라지는 그림 하나(빛·고리·별). from·to는 지름 px, flat은 세로 눌림(땅에 깔리는 고리)
export type Pulse = { from: number; to: number; ms: number; alpha: number; color: number; delay?: number; flat?: number; turn?: number; solid?: boolean; depth?: number; fixed?: boolean }
export function pulse(scene: Scene, pool: Pool, frame: Frame, x: number, y: number, p: Pulse): void {
  const o = sprite(scene, pool, frame, x, y, p.depth)
  if (!o) return
  const px = FX2.sheet.frames[frame][2]
  const flat = p.flat ?? 1
  o.setTint(p.color).setAlpha(p.alpha).setScale(p.from / px, (p.from / px) * flat).setRotation(p.turn ?? 0).setVisible(!p.delay)
  if (!p.solid) o.setBlendMode(BlendModes.ADD)
  if (p.fixed) o.setScrollFactor(0)
  scene.tweens.add({ targets: o, scaleX: p.to / px, scaleY: (p.to / px) * flat, alpha: 0, delay: p.delay ?? 0, duration: p.ms, ease: 'Quad.easeOut', onStart: () => o.setVisible(true), onComplete: () => free(scene, o) })
}

// 넓은 번쩍임을 지금 내도 되는가: 1초에 3번까지(광과민 대비). 실제 시간으로 잰다
export function flashOk(scene: Scene, kind = 'wide', max?: number): boolean {
  const st = stageOf(scene)
  const next = flashGate(st.flashes.get(kind) ?? [], scene.game.loop.time, max)
  if (next) st.flashes.set(kind, next)
  return next !== null
}
// 같은 칸에서 되풀이되는 빛은 한 자리의 깜빡임으로 센다
const spot = (name: string, x: number, y: number) => `${name}${Math.round(x / LAYOUT.cell)},${Math.round(y / LAYOUT.cell)}`

// 계급 덧붙임을 낼 여유가 있는가. 없으면 덧붙임만 빠지고 기본 연출은 그대로 나온다
export function extraOk(scene: Scene): boolean {
  if (!rich()) return false
  const st = stageOf(scene)
  const pools = (['shots', 'big'] as const).every((k) => extraAllowed(st[k].getTotalUsed(), FX2.max[k] * amount(), FX2.extraShare[k]))
  return pools && extraAllowed(aliveParticles(scene), FX.maxParticles * amount(), FX2.extraShare.particles)
}
// 계급표에서 한 칸. 범위를 벗어난 계급은 가장 가까운 칸
const byRank = <T>(table: readonly T[], rank: number): T => table[Math.min(table.length, Math.max(1, rank)) - 1] as T

// ---- 파티클 ----
// 종류마다 이미터 하나를 만들어 두고 explode로 재사용한다(Phaser가 풀링한다)
function emitterOf(scene: Scene, kind: Kind): Emitter {
  const { emitters } = stageOf(scene)
  let e = emitters.get(kind)
  if (!e) {
    const k = KIND[kind]
    const zone = 'zone' in k ? { emitZone: { type: 'random', source: new Geom.Circle(0, 0, k.zone) } as unknown as Types.GameObjects.Particles.EmitZoneData } : {}
    e = scene.add
      .particles(0, 0, FX2.sheet.key, { ...(k.cfg as unknown as Types.GameObjects.Particles.ParticleEmitterConfig), ...zone, frame: k.tex, emitting: false })
      .setDepth(k.over ? FX.depthOver : FX.depthUnder)
    emitters.set(kind, e)
  }
  return e
}

// 지금 살아 있는 파티클 수(상한 계산, 헤드리스 측정). 날씨는 자기 상한이 따로 있다
export function aliveParticles(scene: Scene): number {
  let sum = 0
  for (const e of stageOf(scene).emitters.values()) sum += e.getAliveParticleCount()
  return sum
}

// 파티클 한 묶음. n을 안 주면 종류별 기본 개수. 상한을 넘으면 남은 자리만큼만 낸다
export function burst(scene: Scene, kind: Kind, x: number, y: number, n: number = KIND[kind].n): void {
  const max = low ? FX.lowMaxParticles : FX.maxParticles * amount()
  const count = Math.min(Math.round(n * amount()), Math.floor(max - aliveParticles(scene)))
  if (count > 0) emitterOf(scene, kind).explode(count, x, y)
}

// 가산 혼합 부드러운 빛이 커지며 사라진다(총구 섬광·폭발 중심). from·to는 64px 빛의 배율
function glowFlash(scene: Scene, x: number, y: number, s: { color: number; from: number; to: number; ms: number; alpha: number }): void {
  if (!rich()) return // 가산 큰 빛은 폰에서 가장 비싸다
  const px = FX2.sheet.frames.glow[2]
  pulse(scene, 'big', 'glow', x, y, { ...s, from: s.from * px, to: s.to * px })
}

// 충격파 고리: 반지름이 커지며 사라진다
function ring(scene: Scene, x: number, y: number, s: { r: number; color: number; scale: number; ms: number; alpha: number }): void {
  if (low) return
  pulse(scene, 'big', 'ring', x, y, { from: s.r * 2, to: s.r * 2 * s.scale, ms: s.ms, alpha: s.alpha, color: s.color })
}

// ---- 히트스톱 ----
// 큰 사건 때 전투 dt를 잠깐 0으로 만든다. 실제 시간 기준이라 2배속이어도 같다
const stop = { left: 0 }
export const hitStop = (): void => {
  stop.left = FX.hitStopSec
}
export const resetStop = (): void => {
  stop.left = 0
  liveTexts = 0
  pooledTexts = 0
}
// 정지 중이면 true(남은 시간을 real초만큼 줄인다). 호출한 쪽이 dt를 0으로 쓴다
export function stopping(real: number): boolean {
  if (stop.left <= 0) return false
  stop.left -= real
  return true
}

// 진급: 계급 고리 빛 + 별 파티클 + 히트스톱
// rank: 새 계급(2~4). 계급이 오를수록 고리와 별이 늘고, 병장은 빛기둥이 선다. 멈추는 시간은 계급과 상관없이 같다
export function promoteFx(scene: Scene, x: number, y: number, rank = 2): void {
  ring(scene, x, y, FX.ring.rank)
  burst(scene, 'star', x, y)
  hitStop()
  if (rank <= 2 || low) return
  const c = rank >= FX2.vetRank ? FX2.promote.sergeant : FX2.promote.corporal
  for (const r of c.rings) pulse(scene, 'big', 'ring', x, y, r)
  burst(scene, 'star', x, y, c.stars)
  if (!rich() || !flashOk(scene)) return
  pulse(scene, 'big', 'star', x, y, c.star)
  if (!('pillar' in c)) return
  // 빛기둥: 부드러운 빛을 세로로 늘여 발밑에서 세운다. 폭이 줄며 사라진다
  const p = c.pillar
  const o = sprite(scene, 'big', 'glow', x, y + ART.footY)
  if (!o) return
  o.setOrigin(0.5, 0.75).setTint(p.color).setAlpha(p.alpha).setBlendMode(BlendModes.ADD).setDisplaySize(p.w, p.h)
  scene.tweens.add({ targets: o, scaleX: 0, alpha: 0, duration: p.ms, ease: 'Quad.easeIn', onComplete: () => free(scene, o) })
}

// 지뢰 연계 팝업: 노란 글자가 위로 떠오르며 사라진다
// 떠오르는 글자 하나(상한 안에서만). 글자 하나가 캔버스 텍스처 하나라서 만들 때 비싸다.
// 같은 글자(같은 숫자·색)는 끝난 것을 숨겨 두었다가 다시 쓴다(setText를 부르지 않으니 캔버스를 다시 그리지 않는다)
// ponytail: 글자·색 조합마다 숨겨 두는 수는 FX.textPoolPerKey개까지, 비트맵 글꼴로 바꾸면 이 풀이 필요 없다
const textPool = new WeakMap<Scene, Map<string, GameObjects.Text[]>>()
export function floatText(scene: Scene, x: number, y: number, str: string, color: string, depth: number, rise: number, ms: number, fontPx: number = UI.text.fontPx): void {
  if (!textAllowed(liveTexts, FX.maxTexts, true)) return
  liveTexts++
  const key = `${fontPx}|${color}|${str}`
  let pools = textPool.get(scene)
  if (!pools) textPool.set(scene, (pools = new Map()))
  let free = pools.get(key)
  if (!free) pools.set(key, (free = []))
  let t = free.pop()
  if (t) pooledTexts = Math.max(0, pooledTexts - 1)
  while (t && !t.scene) {
    t = free.pop() // 씬이 다시 시작되며 파괴된 것은 버린다
    if (t) pooledTexts = Math.max(0, pooledTexts - 1)
  }
  if (!t) {
    // 기본보다 큰 글자(치명타·제압)는 굵게 하고 어두운 외곽선을 둘러 배경과 떼어 놓는다
    const strong = fontPx > UI.text.fontPx ? { fontStyle: 'bold', stroke: INK, strokeThickness: FX2.text.strokeW } : {}
    t = scene.add.text(x, y, str, { fontFamily: UI.text.fontFamily, fontSize: `${fontPx}px`, color, ...strong }).setOrigin(0.5)
  }
  t.setPosition(x, y).setAlpha(1).setVisible(true).setDepth(depth)
  const back = free
  scene.tweens.add({
    targets: t,
    y: y - rise,
    alpha: 0,
    duration: ms,
    onComplete: () => {
      liveTexts = Math.max(0, liveTexts - 1)
      if (back.length < FX.textPoolPerKey && pooledTexts < FX.textPoolMax) {
        back.push(t.setVisible(false))
        pooledTexts++
      } else t.destroy()
    },
  })
}

export function comboText(scene: Scene, x: number, y: number): void {
  floatText(scene, x, y, UI.text.combo, UI.text.popupColor, UI.fx.dragDepth, UI.fx.popupRise, UI.fx.popupMs)
}

// 피격 흰 번쩍임: 알파가 내려가며 사라진다
export function hitFlash(scene: Scene, x: number, y: number, w: number, h: number): void {
  const r = scene.add.rectangle(x, y, w, h, UI.colors.hitFlash, UI.fx.hitAlpha).setDepth(UI.fx.fxDepth)
  scene.tweens.add({ targets: r, alpha: 0, duration: UI.fx.hitMs, onComplete: () => r.destroy() })
}

// 데미지 숫자: 위로 떠오르며 사라진다
export function dmgText(scene: Scene, x: number, y: number, amount: number): void {
  if (!opts.dmgNumbers || low) return
  floatText(scene, x, y, String(Math.round(amount)), UI.text.color, UI.fx.fxDepth, UI.fx.dmgRise, UI.fx.dmgMs)
}

// 적 쓰러짐: 가라앉으며 페이드 후 destroy
// 스프라이트면 ART.fallAngle만큼 기울어지며 쓰러진다
export function fall(scene: Scene, view: GameObjects.Container): void {
  const angle = view.getData('sprite') ? ART.fallAngle : view.angle
  burst(scene, 'dust', view.x, view.y)
  scene.tweens.add({ targets: view, alpha: 0, angle, y: view.y + UI.fx.fallSink, duration: UI.fx.fallMs, onComplete: () => view.destroy() })
}

// 한 열 폭의 밝은 띠가 번쩍인다(최후 저지선). x = 열 중심
export function laneFlash(scene: Scene, x: number, topY: number, bottomY: number): void {
  const r = scene.add
    .rectangle(x, (topY + bottomY) / 2, LAYOUT.cell, bottomY - topY, UI.colors.laneFlash, UI.fx.laneFlashAlpha)
    .setDepth(UI.fx.fxDepth)
  scene.tweens.add({ targets: r, alpha: 0, duration: UI.fx.laneFlashMs, onComplete: () => r.destroy() })
}

// 저지선을 잃은 순간: 뚫린 열의 방어선 칸이 한 번 빛난다. 다른 열의 저지선을 대신 썼으면 두 칸을 잇는 선이 잠깐 남는다
export function lineBreach(scene: Scene, x: number, lineX: number, y: number): void {
  const { ms, alpha, linkMs, linkH, dot } = UI.fx.lineBreach
  const color = UI.colors.lineBreach
  const fade = (o: GameObjects.Shape, duration: number) => scene.tweens.add({ targets: o.setDepth(UI.fx.fxDepth).setAlpha(alpha), alpha: 0, duration, ease: 'Quad.easeIn', onComplete: () => o.destroy() })
  fade(scene.add.rectangle(x, y, LAYOUT.cell, LAYOUT.lineH, color), ms)
  if (lineX === x) return
  fade(scene.add.rectangle((x + lineX) / 2, y, Math.abs(lineX - x), linkH, color), linkMs)
  fade(scene.add.circle(lineX, y, dot, color), linkMs)
}

export function shake(scene: Scene, kind: 'light' | 'heavy'): void {
  const { ms, intensity } = UI.shake[kind]
  scene.cameras.main.shake(ms, intensity)
}

// 총구 섬광: 번쩍이고 탄피가 튄다. 그림 이펙트가 있으면 그 위에 주변 땅을 비추는 옅은 빛을 얹는다(1초 3번까지)
// rank: 쏘는 아군의 계급. 높을수록 화염이 커지고, 상병부터 별빛이 더해진다. 너무 자주 쏘면 커지지 않고 이등병 모양으로 낸다
export function muzzle(scene: Scene, x: number, y: number, rank = 1): void {
  if (rank >= FX2.vetRank) ({ x, y } = gunTip(scene, x, y))
  const r = byRank(FX2.rankMuzzle, rank > 1 && flashOk(scene, spot('gun', x, y)) ? rank : 1)
  const px = FX2.muzzle.px * r.glow
  if (!playFx(scene, 'fx_muzzle', x, y, r.scale)) glowFlash(scene, x, y, FX.muzzle)
  else if (rich() && flashOk(scene, 'muzzle')) pulse(scene, 'shots', 'glow', x, y, { from: px, to: px, ms: FX2.muzzle.ms, alpha: FX2.muzzle.alpha, color: FX2.muzzle.color })
  burst(scene, 'casing', x, y)
  if (r.star === 0 || !extraOk(scene)) return
  pulse(scene, 'shots', 'star', x, y, { from: r.star * 0.6, to: r.star, turn: Math.random() * Math.PI, ...FX2.muzzleStar })
  burst(scene, 'spark', x, y, r.sparks)
}

// 날아가는 탄 하나: 빛줄기가 늘어나며 날아가 닿은 자리에 불꽃이 튄다. 아군 금색, 적 붉은색
// 피해는 부르는 쪽이 이미 끝냈다. 자리가 없으면 맞은 자리 불꽃만 낸다
// rank: 쏘는 아군의 계급. 적은 늘 이등병 모양이다. 병장은 탄 종류마다 전용 덧붙임이 있다(여유가 있을 때만)
export function shot(scene: Scene, x0: number, y0: number, x1: number, y1: number, side: 'ally' | 'enemy', kind: 'rifle' | 'mg' | 'heavy', delaySec = 0, rank = 1, color?: number): void { // color: 정예의 탄 색
  const b = FX2.bullet
  const k = b[kind]
  const c = FX2.side[side]
  const level = side === 'ally' ? rank : 1
  if (level >= FX2.vetRank) ({ x: x0, y: y0 } = gunTip(scene, x0, y0))
  const r = byRank(FX2.rankBullet, level)
  const tint = color ?? (r.tint || c.tint)
  const vet = level >= FX2.vetRank && extraOk(scene) ? FX2.vetBullet[kind] : null
  const tx = x1 + (Math.random() * 2 - 1) * k.spread
  const ty = y1 + (Math.random() * 2 - 1) * k.spread
  const delay = delaySec * UI.fx.msPerSec
  const start = level > 1 ? FX2.startLen : undefined
  const land = () => {
    burst(scene, c.spark, tx, ty, k.sparks + r.sparks)
    if (!rich()) return
    const star = k.star * (level > 1 && flashOk(scene, spot('hit', tx, ty)) ? r.star : 1)
    pulse(scene, 'shots', 'star', tx, ty, { from: star, to: star, ms: b.starMs, alpha: b.starAlpha, color: c.glow, turn: Math.random() * Math.PI })
    if (kind === 'heavy') pulse(scene, 'shots', 'ring', tx, ty, { ...b.heavyRing, color: c.glow })
    if (vet?.ring) pulse(scene, 'shots', 'ring', tx, ty, vet.ring)
  }
  dart(scene, x0, y0, tx, ty, { len: k.len * r.len, thick: k.thick * r.thick, tint, delay, start }, land)
  if (!vet) return
  // 옆으로 조금씩 벌어지며 뒤따르는 탄. 맞은 자리 불꽃은 첫 탄이 낸다
  const d = Math.hypot(tx - x0, ty - y0) || 1
  const [nx, ny] = [-(ty - y0) / d, (tx - x0) / d]
  for (let i = 1; i <= vet.echo.n; i++) {
    const off = vet.echo.side * (i % 2 ? 1 : -1)
    dart(scene, x0 + nx * off, y0 + ny * off, tx + nx * off, ty + ny * off, { len: k.len * r.len, thick: k.thick * r.thick * vet.echo.thick, tint, delay: delay + vet.echo.gap * i, start })
  }
  if (vet.beam) beam(scene, x0, y0, tx, ty, vet.beam)
}

// 빛줄기 하나가 날아간다
function dart(scene: Scene, x0: number, y0: number, x1: number, y1: number, s: { len: number; thick: number; tint: number; delay: number; start?: number }, land?: () => void): void {
  const o = sprite(scene, 'shots', 'streak', x0, y0)
  if (!o) return land?.()
  o.setOrigin(1, 0.5).setRotation(Math.atan2(y1 - y0, x1 - x0)).setScale(s.len * (s.start ?? FX2.bullet.startLen), s.thick).setTint(s.tint).setBlendMode(BlendModes.ADD).setVisible(false)
  scene.tweens.add({
    targets: o,
    x: x1,
    y: y1,
    scaleX: s.len,
    delay: s.delay,
    duration: bulletMs(Math.hypot(x1 - x0, y1 - y0)),
    onStart: () => o.setVisible(true),
    onComplete: () => {
      free(scene, o)
      land?.()
    },
  })
}

// 두 점을 잇는 부드러운 빛줄기가 가늘어지며 사라진다
function beam(scene: Scene, x0: number, y0: number, x1: number, y1: number, s: { thick: number; alpha: number; ms: number; color: number }): void {
  const o = sprite(scene, 'shots', 'streak', x1, y1)
  if (!o) return
  o.setOrigin(1, 0.5).setRotation(Math.atan2(y1 - y0, x1 - x0)).setTint(s.color).setAlpha(s.alpha).setBlendMode(BlendModes.ADD).setDisplaySize(Math.hypot(x1 - x0, y1 - y0), s.thick)
  scene.tweens.add({ targets: o, scaleY: 0, alpha: 0, duration: s.ms, onComplete: () => free(scene, o) })
}

// 탄 궤적: 금색 빛줄기가 날아간다. delaySec 뒤 나타나 닿는 자리에 불꽃이 튄다
export function tracer(scene: Scene, x0: number, y0: number, x1: number, y1: number, delaySec: number): void {
  shot(scene, x0, y0, x1, y1, 'ally', 'rifle', delaySec)
}

// 저격 빛줄기: 금빛 굵은 바깥 선 + 흰 심지(둘 다 가산). 저격수에서 마지막 관통 대상까지(대각선 가능)
// rank: 쏘는 아군의 계급. 굵고 오래 남고, 병장은 사선을 따라 충격 고리가 터진다. 적의 저격은 rank 없이 불러 지금 그대로다
export function snipeLine(scene: Scene, x0: number, y0: number, x1: number, y1: number, rank = 1): void {
  if (rank >= FX2.vetRank) ({ x: x0, y: y0 } = gunTip(scene, x0, y0))
  const lit = rank > 1 && flashOk(scene, 'snipe')
  const r = byRank(FX2.rankSnipe, lit ? rank : 1)
  const core = scene.add.line(0, 0, x0, y0, x1, y1, UI.colors.snipe).setOrigin(0, 0).setLineWidth(UI.fx.snipeW * r.core)
  // 저사양: 굵은 바깥 가산 선은 생략
  const outer = low ? null : scene.add.line(0, 0, x0, y0, x1, y1, FX.snipe.outerColor, FX.snipe.outerAlpha).setOrigin(0, 0).setLineWidth(FX.snipe.outerW * r.outer)
  for (const l of outer ? [outer, core] : [core]) {
    l.setBlendMode(BlendModes.ADD).setDepth(UI.fx.fxDepth)
    scene.tweens.add({ targets: l, alpha: 0, duration: FX.snipe.ms * r.ms, onComplete: () => l.destroy() })
  }
  if (!lit || rank < FX2.vetRank || !extraOk(scene)) return
  const v = FX2.vetSnipe
  for (const g of v.rings) pulse(scene, 'big', 'ring', x0 + (x1 - x0) * g.at, y0 + (y1 - y0) * g.at, { ...v.ring, to: g.to, delay: g.delay })
  pulse(scene, 'big', 'ring', x1, y1, v.hit)
  pulse(scene, 'big', 'star', x1, y1, v.star)
  burst(scene, 'spark', x1, y1, v.sparks)
}

// rank: 병장이면 바람 고리가 앞으로 차례로 퍼진다
// 송풍 파동: 청백색 띠가 위로 번지고, 부채꼴 눈보라가 퍼진다. burning이면(상병 화염) 주황 불티가 섞인다
export function windWave(scene: Scene, x: number, y0: number, y1: number, burning: boolean, rank = 1): void {
  if (!playFx(scene, 'fx_wind', x, (y0 + y1) / 2)) {
    const r = scene.add.rectangle(x, y0, UI.fx.windW, UI.fx.windH, UI.colors.wind, UI.fx.windAlpha).setBlendMode(BlendModes.ADD).setDepth(UI.fx.fxDepth)
    scene.tweens.add({ targets: r, y: y1, alpha: 0, duration: UI.fx.windMs, onComplete: () => r.destroy() })
  }
  burst(scene, 'snow', x, y0)
  if (burning) burst(scene, 'ember', x, y0)
  if (rank < FX2.vetRank || !extraOk(scene)) return
  const v = FX2.vetWind
  for (let i = 0; i < v.rings; i++) pulse(scene, 'big', 'ring', x, y0 + ((y1 - y0) * (i + 0.5)) / v.rings, { ...v.ring, delay: i * v.gap })
  burst(scene, 'snow', x, (y0 + y1) / 2, v.snow)
}

// 회복 숫자: 초록 "+n"이 위로 떠오르며 사라진다
export function healText(scene: Scene, x: number, y: number, amount: number): void {
  if (Math.round(amount) <= 0) return // "+0"이 쌓이던 문제(2026-10-30 아이폰 사진)
  playFx(scene, 'fx_heal', x, y) // 숫자는 그대로 둔다
  burst(scene, 'plus', x, y)
  floatText(scene, x, y, `+${Math.round(amount)}`, UI.text.healColor, UI.fx.fxDepth, UI.fx.healRise, UI.fx.healMs)
}

// 부활 번쩍임: 흰색·연두 사각형이 커지며 사라진다
export function reviveFlash(scene: Scene, x: number, y: number, w: number, h: number): void {
  const r = scene.add.rectangle(x, y, w, h, UI.colors.revive, UI.fx.reviveAlpha).setDepth(UI.fx.fxDepth)
  scene.tweens.add({ targets: r, scale: UI.fx.reviveScale, alpha: 0, duration: UI.fx.reviveMs, onComplete: () => r.destroy() })
}

// 폭발(지뢰·K9 포격·RPG): 중심 번쩍임 + 충격파 고리 + 불꽃·파편·연기. 그림 이펙트가 있으면 그 위에 얹는다. 피 표현 없음
// scale: 파티클 배율(한꺼번에 여러 곳이 터질 때 줄인다). art: 그림 폭발을 얹을지(여럿이 터질 땐 일부만)
export function explosion(scene: Scene, x: number, y: number, scale = 1, art = true, alpha = 1): void {
  // 흰 섬광이 1초에 세 번을 넘으면 그 폭발은 섬광 장면을 건너뛰고 연기와 불씨부터 보인다(광과민 대비)
  const flash = flashOk(scene)
  if (art) playFx(scene, 'fx_explosion', x, y, 1, alpha, flash ? 0 : FX2.blast.smokeFrame)
  if (flash) glowFlash(scene, x, y, FX.ring.flash)
  ring(scene, x, y, FX.ring.blast)
  if (scale < 1) {
    for (const k of ['fire', 'debris', 'smoke'] as const) burst(scene, k, x, y, scaledCount(FX.kinds[k].n, scale, false, 1))
    return
  }
  // 한 곳에서 터질 때만: 별빛, 땅을 훑는 먼지 고리, 튀어 오르는 흙과 불똥, 뭉게 연기
  const { starPx, starMs, starColor, starAlpha, dust } = FX2.blast
  if (flash && rich()) pulse(scene, 'big', 'star', x, y, { from: starPx / 2, to: starPx, ms: starMs, alpha: starAlpha, color: starColor, turn: Math.random() * Math.PI })
  if (!low) pulse(scene, 'big', 'ring', x, y, { ...dust, solid: true, flat: 0.6, depth: FX2.depth.shadow })
  for (const k of ['fire', 'dirt', 'cinder', 'dustRing', 'cloud'] as const) burst(scene, k, x, y)
}

// 열 세로 띠(K9 포격 강조·예고선). 지우려면 호출한 쪽이 destroy한다. x = 열 중심, 폭·색·알파는 호출한 쪽이 정한다
export function colBand(scene: Scene, x: number, y0: number, y1: number, w: number, color: number, alpha: number): GameObjects.Rectangle {
  return scene.add.rectangle(x, (y0 + y1) / 2, w, y1 - y0, color, alpha).setDepth(UI.fx.fxDepth)
}

// 화상 불꽃: 그림이 있을 때만 그린다(도형 대체 없음)
export function flame(scene: Scene, x: number, y: number): void {
  playFx(scene, 'fx_flame', x, y)
}

// 아군 박격포의 고정 탄착점. 게임 dt 예약이 지우므로 트윈·실시간 타이머를 쓰지 않는다.
export function mortarWarning(scene: Scene, x: number, y: number, radius: number): GameObjects.Ellipse {
  return scene.add.ellipse(x, y, radius * LAYOUT.cell * 2, radius * LAYOUT.cell * 2, NEW_CARD_FX.mortar.color, NEW_CARD_FX.mortar.fill)
    .setStrokeStyle(NEW_CARD_FX.mortar.lineW, NEW_CARD_FX.mortar.color, NEW_CARD_FX.mortar.alpha).setDepth(UI.fx.fxDepth)
}

// 소생 처치가 지속되는 동안의 연두 연결선. 취소·완료 때 호출자가 없앤다.
export function medicChannel(scene: Scene, x0: number, y0: number, x1: number, y1: number): GameObjects.Line {
  return scene.add.line(0, 0, x0, y0, x1, y1, NEW_CARD_FX.medic.color, NEW_CARD_FX.medic.alpha)
    .setOrigin(0, 0).setLineWidth(NEW_CARD_FX.medic.lineW).setBlendMode(BlendModes.ADD).setDepth(UI.fx.fxDepth)
}
