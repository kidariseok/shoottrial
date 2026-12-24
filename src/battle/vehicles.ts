import type { GameObjects, Scene } from 'phaser'
import { ART, ELITE, LAYOUT, UI, type CardKey } from '../data'
import { ELITE_FX } from '../data-fx'
import { turnTo } from '../rules'
import { art, hasArt } from './art'
import { burst, colBand, explosion, floatText, pulse, rich } from './fx'
import { bullet, scorch } from './fx-v2'

// 정예 차량을 코드로 그린다(T-149). 위에서 내려다본 192×192 한 장을 ally_<id>_* 자리에 구워 넣으므로 피격·쓰러짐·후퇴는 그림 파일과 똑같이 움직인다
// 진짜 그림(ally_<id>_idle)이 목록에 있으면 굽지도, 도는 포탑을 붙이지도 않는다(그림에 포탑이 함께 그려져 온다)
type Pen = CanvasRenderingContext2D
type Vehicle = keyof typeof ELITE_FX.vehicle
const C = ELITE_FX.paint
const isVehicle = (card: CardKey): card is Vehicle => card in ELITE_FX.vehicle

const box = (c: Pen, x: number, y: number, w: number, h: number, fill: string, r = 3, line = 2) => {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fillStyle = fill
  c.fill()
  if (!line) return
  c.strokeStyle = C.ink
  c.lineWidth = line
  c.stroke()
}
const shape = (c: Pen, pts: readonly (readonly [number, number])[], fill: string, line = 2) => {
  c.beginPath()
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
  c.closePath()
  c.fillStyle = fill
  c.fill()
  if (!line) return
  c.strokeStyle = C.ink
  c.lineWidth = line
  c.stroke()
}
const disc = (c: Pen, x: number, y: number, r: number, fill: string, line = 2) => {
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fillStyle = fill
  c.fill()
  if (!line) return
  c.strokeStyle = C.ink
  c.lineWidth = line
  c.stroke()
}
const bolts = (c: Pen, at: readonly (readonly [number, number])[]) => { for (const [x, y] of at) { c.fillStyle = C.dark; c.fillRect(x, y, 2, 2); c.fillStyle = C.edge; c.fillRect(x, y - 1, 2, 1) } }
// 위장 얼룩: 몸 안쪽에만 찍는 네모 조각
const camo = (c: Pen, spots: readonly (readonly [number, number, number, number])[]) => { for (const [x, y, w, h] of spots) { c.fillStyle = C.camo; c.fillRect(x, y, w, h); c.fillRect(x + 3, y + h, w - 7, 3) } }

// 무인전투차: 여섯 바퀴의 낮은 차체. step은 바퀴 무늬가 구른 정도, lit은 켜진 표시등
function ugvHull(c: Pen, step: number, lit: boolean): void {
  for (const y of [72, 107, 142]) for (const x of [39, 133]) {
    box(c, x, y, 20, 32, C.tire, 5)
    for (let k = 0; k < 4; k++) { c.fillStyle = C.tread; c.fillRect(x + 3, y + 3 + ((k * 8 + step * 3) % 27), 14, 3) }
  }
  shape(c, [[66, 60], [126, 60], [136, 78], [136, 166], [128, 178], [64, 178], [56, 166], [56, 78]], C.base)
  shape(c, [[66, 60], [126, 60], [136, 78], [56, 78]], C.light) // 앞 경사 장갑
  c.fillStyle = C.edge
  c.fillRect(68, 62, 56, 2)
  camo(c, [[60, 92, 17, 9], [112, 84, 20, 10], [64, 140, 14, 12], [116, 146, 16, 9]])
  box(c, 60, 82, 9, 84, C.light, 2, 1) // 옆 장갑판
  box(c, 123, 82, 9, 84, C.light, 2, 1)
  box(c, 76, 152, 40, 20, C.dark, 2) // 엔진 덮개
  for (let k = 0; k < 4; k++) { c.fillStyle = C.ink; c.fillRect(80, 156 + k * 4, 32, 2) }
  for (const x of [70, 112]) { box(c, x, 65, 10, 7, lit ? C.lamp : C.glass, 2, 1) }
  c.fillStyle = C.gold // 정예 표시: 앞 장갑의 금색 갈매기
  for (const y of [70, 75]) { c.fillRect(88, y, 8, 2); c.fillRect(96, y, 8, 2); c.fillRect(94, y - 2, 4, 2) }
  bolts(c, [[63, 86], [63, 122], [63, 160], [127, 86], [127, 122], [127, 160], [80, 148], [110, 148]])
  disc(c, 96, 122, 27, C.dark)
}
// 원격 기관총: 가운데가 도는 축. 위를 보고 있다
function ugvGun(c: Pen, x: number, y: number): void {
  box(c, x + 4, y - 58, 6, 44, C.steel, 1) // 총열 둘
  box(c, x - 10, y - 58, 6, 44, C.steel, 1)
  c.fillStyle = C.shine
  c.fillRect(x - 8, y - 56, 1, 40)
  c.fillRect(x + 6, y - 56, 1, 40)
  box(c, x - 12, y - 62, 10, 9, C.tire, 1)
  box(c, x + 2, y - 62, 10, 9, C.tire, 1)
  shape(c, [[x - 15, y - 20], [x + 15, y - 20], [x + 22, y - 6], [x + 22, y + 12], [x + 13, y + 21], [x - 13, y + 21], [x - 22, y + 12], [x - 22, y - 6]], C.base)
  shape(c, [[x - 15, y - 20], [x + 15, y - 20], [x + 19, y - 11], [x - 19, y - 11]], C.light, 1)
  box(c, x + 14, y - 6, 13, 20, C.dark, 2) // 탄통
  c.fillStyle = C.gold
  c.fillRect(x + 16, y - 3, 9, 3)
  c.fillRect(x + 16, y + 3, 9, 3)
  box(c, x - 26, y - 8, 11, 15, C.dark, 3) // 조준 눈
  disc(c, x - 20.5, y - 3, 3.5, C.lens, 1)
  disc(c, x, y + 5, 8, C.light, 2)
  disc(c, x, y + 5, 3, C.gold, 1)
}

// K9 자주포: 두 궤도 위의 긴 차체. step은 궤도가 돈 정도, lit은 켜진 표시등
function k9Hull(c: Pen, step: number, lit: boolean): void {
  for (const x of [34, 134]) {
    box(c, x, 58, 24, 126, C.tire, 5)
    for (let y = 60; y < 182; y += 7) { c.fillStyle = C.tread; c.fillRect(x + 3, Math.min(178, y + (step * 2) % 7), 18, 3) }
  }
  shape(c, [[62, 62], [130, 62], [138, 74], [138, 176], [132, 182], [60, 182], [54, 176], [54, 74]], C.base)
  shape(c, [[62, 62], [130, 62], [138, 74], [138, 84], [54, 84], [54, 74]], C.light)
  c.fillStyle = C.edge
  c.fillRect(64, 64, 64, 2)
  camo(c, [[60, 92, 16, 12], [116, 100, 18, 9], [58, 150, 14, 14]])
  for (const x of [48, 130]) for (const y of [80, 113, 146]) box(c, x, y, 14, 30, C.light, 2, 1) // 궤도 덮개
  for (const x of [62, 118]) box(c, x, 67, 12, 8, lit ? C.lamp : C.glass, 2, 1)
  box(c, 78, 68, 36, 12, C.dark, 2) // 엔진 창살
  for (let k = 0; k < 6; k++) { c.fillStyle = C.ink; c.fillRect(81 + k * 5, 70, 2, 8) }
  bolts(c, [[52, 84], [52, 118], [52, 150], [138, 84], [138, 118], [138, 150]])
}
// 큰 상자 포탑과 긴 포신. 축은 포탑 가운데, 위를 보고 있다
function k9Gun(c: Pen, x: number, y: number): void {
  box(c, x - 6, y - 122, 12, 100, C.base, 2) // 포신
  c.fillStyle = C.edge
  c.fillRect(x - 4, y - 120, 2, 94)
  c.fillStyle = C.dark
  c.fillRect(x + 2, y - 120, 3, 94)
  box(c, x - 8, y - 78, 16, 16, C.light, 2) // 배연기
  box(c, x - 11, y - 132, 22, 15, C.dark, 3) // 제퇴기
  c.fillStyle = C.ink
  for (const dy of [-128, -123]) c.fillRect(x - 11, y + dy, 22, 2)
  box(c, x - 13, y - 40, 26, 22, C.dark, 3) // 포방패
  shape(c, [[x - 26, y - 28], [x + 26, y - 28], [x + 36, y - 14], [x + 36, y + 30], [x - 36, y + 30], [x - 36, y - 14]], C.base)
  shape(c, [[x - 26, y - 28], [x + 26, y - 28], [x + 33, y - 18], [x - 33, y - 18]], C.light, 1)
  camo(c, [[x - 32, y - 8, 18, 12], [x + 8, y + 11, 20, 8]])
  box(c, x - 33, y + 30, 66, 10, C.dark, 2) // 뒤 탄약함
  for (let k = 0; k < 4; k++) { c.fillStyle = C.gold; c.fillRect(x - 27 + k * 15, y + 33, 9, 4) }
  disc(c, x + 17, y - 2, 11, C.light) // 해치
  disc(c, x + 17, y - 2, 6, C.dark, 1)
  box(c, x - 24, y + 10, 14, 10, C.dark, 2) // 조준경
  c.fillStyle = C.lens
  c.fillRect(x - 21, y + 12, 8, 3)
  c.fillStyle = C.gold // 정예 표시: 포탑의 금색 띠
  c.fillRect(x - 34, y + 23, 68, 3)
  for (const dy of [-96, -100]) c.fillRect(x - 6, y + dy, 12, 2)
  bolts(c, [[x - 32, y - 12], [x + 30, y - 12], [x - 32, y + 18], [x + 30, y + 18]])
}

const PAINT: Record<Vehicle, { hull: (c: Pen, step: number, lit: boolean) => void; gun: (c: Pen, x: number, y: number) => void }> = {
  ugv: { hull: ugvHull, gun: ugvGun },
  k9: { hull: k9Hull, gun: k9Gun },
}
const SIZE = ELITE_FX.bodyMax
const gunKey = (id: string) => `code_${id}_gun`
const trackKey = (id: string) => `code_${id}_track`

function bake(scene: Scene, key: string, w: number, h: number, draw: (c: Pen) => void): void {
  if (scene.textures.exists(key)) return
  const tex = scene.textures.createCanvas(key, w, h)
  if (!tex) return
  draw(tex.getContext())
  tex.refresh()
}
const dim = (c: Pen, by: number) => { c.globalCompositeOperation = 'source-atop'; c.fillStyle = `rgba(12,14,18,${by})`; c.fillRect(0, 0, SIZE, SIZE); c.globalCompositeOperation = 'source-over' }

// 공격헬기: 위를 보고 나는 좁은 몸, 짧은 날개와 로켓통, 긴 꼬리
function heliBody(c: Pen, w: number): void {
  const x = w / 2
  shape(c, [[x - 11, 176], [x + 11, 176], [x + 5, 300], [x - 5, 300]], C.base) // 꼬리
  shape(c, [[x - 30, 292], [x + 30, 292], [x + 24, 304], [x - 24, 304]], C.light)
  box(c, x + 5, 280, 7, 34, C.dark, 3)
  shape(c, [[x - 88, 138], [x + 88, 138], [x + 84, 156], [x - 84, 156]], C.base) // 날개
  c.fillStyle = C.edge
  c.fillRect(x - 84, 140, 168, 2)
  for (const s of [-1, 1]) {
    for (const [dx, len] of [[52, 44], [76, 38]] as const) { // 로켓통과 유도탄
      box(c, x + s * dx - 9, 120, 18, len, C.dark, 5)
      for (const k of [-4, 1]) { c.fillStyle = C.ink; c.fillRect(x + s * dx + k, 123, 4, 4) }
      c.fillStyle = C.gold
      c.fillRect(x + s * dx - 8, 134, 16, 3)
    }
    box(c, x + s * 27 - 8, 118, 16, 58, C.light, 6) // 엔진
    box(c, x + s * 27 - 5, 168, 10, 12, C.ink, 3)
  }
  shape(c, [[x - 9, 34], [x + 9, 34], [x + 20, 62], [x + 24, 120], [x + 20, 184], [x - 20, 184], [x - 24, 120], [x - 20, 62]], C.base)
  camo(c, [[x - 18, 126, 15, 16], [x + 4, 156, 14, 12]])
  shape(c, [[x - 9, 58], [x + 9, 58], [x + 13, 78], [x - 13, 78]], '#2d5262') // 앞 조종석
  shape(c, [[x - 14, 83], [x + 14, 83], [x + 16, 108], [x - 16, 108]], '#2d5262')
  c.fillStyle = C.lens
  c.fillRect(x - 6, 61, 4, 14)
  c.fillRect(x - 10, 87, 5, 17)
  box(c, x - 3, 14, 6, 24, C.steel, 1) // 기관포
  disc(c, x, 40, 7, C.dark)
  c.fillStyle = C.gold // 정예 표시
  for (const y of [206, 214, 222]) c.fillRect(x - 8, y, 16, 3)
  disc(c, x, 142, 11, C.steel)
}
// 도는 날개: 날개마다 지나온 자리가 흐려져 있어 천천히 돌려도 빠르게 보인다
function heliRotor(c: Pen, w: number): void {
  const r = w / 2
  c.translate(r, r)
  c.fillStyle = 'rgba(20,24,28,0.10)'
  c.beginPath()
  c.arc(0, 0, r - 2, 0, Math.PI * 2)
  c.fill()
  for (let k = 0; k < 4; k++) {
    for (let i = 0; i < 9; i++) {
      c.fillStyle = `rgba(24,28,32,${0.2 - i * 0.02})`
      c.beginPath()
      c.moveTo(0, 0)
      c.arc(0, 0, r - 3, -0.075 * (i + 1), -0.075 * i)
      c.fill()
    }
    c.fillStyle = 'rgba(28,32,36,0.8)'
    c.fillRect(6, -4, r - 10, 8)
    c.fillStyle = 'rgba(255,214,90,0.9)'
    c.fillRect(r - 20, -4, 12, 8)
    c.rotate(Math.PI / 2)
  }
  disc(c, 0, 0, 9, C.dark)
}
const HELI = 'code_heli'

// 헬기 한 대가 방어선 뒤에서 앞으로 난다. 탄이 떨어지는 자리는 언제나 몸보다 lead만큼 앞이라 판정(elites.ts)과 같은 때에 지나간다. x는 화면 자리
// armed가 아니면 쏘지 않고 지나가기만 한다(합류할 때)
export function heliPass(scene: Scene, x: number, top: number, line: number, armed = true): void {
  const h = ELITE_FX.heli
  const { delay, sweep } = ELITE.heli
  const speed = (line - top) / sweep // 초당 px
  const at = (sec: number) => line - speed * (sec - delay) + h.lead
  const total = delay + (line + h.lead + h.over) / speed
  const shadow = scene.add.image(x, 0, HELI).setTint(0).setAlpha(h.shadow.alpha).setScale(h.scale * h.shadow.scale).setDepth(h.shadow.depth)
  const body = scene.add.image(x, 0, HELI).setScale(h.scale).setDepth(h.depth)
  const rotor = scene.add.image(x, 0, `${HELI}_rotor`).setScale(h.scale).setDepth(h.depth)
  const hub = (142 - h.h / 2) * h.scale
  const dust = h.wash.color[scene.data.get('ground') as string] ?? h.wash.color.gate!
  if (armed) {
    const band = colBand(scene, x, top, line, ELITE.heli.half * 2 * LAYOUT.cell, h.lane.color, h.lane.alpha)
    scene.tweens.add({ targets: band, alpha: 0, delay: delay * UI.fx.msPerSec, duration: h.lane.ms, onComplete: () => band.destroy() })
  }
  let blown = -1
  scene.tweens.addCounter({
    from: 0, to: total, duration: total * UI.fx.msPerSec,
    onUpdate: (t) => {
      const sec = t.getValue() ?? 0, y = at(sec), sway = Math.sin(sec * 3.1) * h.sway
      body.setPosition(x + sway, y).setRotation(sway * 0.004)
      rotor.setPosition(x + sway, y + hub).setRotation(sec * h.spin)
      shadow.setPosition(x + sway + h.shadow.dx, y + h.shadow.dy)
      const n = Math.floor(sec / h.wash.gap)
      if (n === blown || y > scene.scale.height + h.h) return
      blown = n
      const p = h.wash
      for (const s of [-1, 1]) {
        const o = { from: p.from, to: p.to, ms: p.ms, alpha: p.alpha, color: dust, solid: true, depth: h.shadow.depth, turn: n }
        pulse(scene, 'big', 'puff', x + s * (p.dx + (n % 3) * p.push / 3), y + h.shadow.dy / 2 + (n % 2) * 30, o)
      }
      if (n % 4 === 0 && rich()) pulse(scene, 'big', 'ring', x, y, { ...p.ring, color: dust, solid: true, depth: h.shadow.depth })
    },
    onComplete: () => { for (const o of [shadow, body, rotor]) o.destroy() },
  })
}

// 기관포 자국 한 쌍: 기수에서 예광탄이 나와 땅에 두 줄로 찍힌다. n은 몇 번째 자국인가
export function heliShot(scene: Scene, x: number, y: number, n: number): void {
  const h = ELITE_FX.heli, g = h.gun
  const nose = y + h.lead + h.noseDy * h.scale
  pulse(scene, 'shots', 'glow', x, nose, g.flash)
  for (const s of [-1, 1]) {
    const [px, py] = [x + s * g.dx + (((n * 7) % 5) - 2) * g.jitter / 2, y + (s > 0 ? g.jitter : -g.jitter)]
    bullet(scene, x + s * 4, nose, px, py, { side: 'ally', kind: 'heavy', color: ELITE_FX.shot.heli })
    pulse(scene, 'shots', 'star', px, py, g.star)
    burst(scene, 'dirt', px, py, g.dirt)
    if ((n + (s > 0 ? 1 : 0)) % 2) scorch(scene, px, py, g.scorch)
  }
}
export const heliBoom = (scene: Scene, x: number, y: number): void => { explosion(scene, x, y, ELITE_FX.heli.gun.boom); burst(scene, 'spark', x, y) }

// 관제관이 무전으로 부르는 순간
export function heliCall(scene: Scene, x: number, y: number): void {
  const { text, color, dy, ring } = ELITE_FX.heli.call
  pulse(scene, 'big', 'ring', x, y, ring)
  pulse(scene, 'big', 'ring', x, y, { ...ring, delay: 180 })
  floatText(scene, x, y + dy, text, color, UI.fx.fxDepth, UI.fx.popupRise, UI.fx.popupMs * 1.6)
}

// create에서 그림을 읽은 뒤 한 번. 없는 차량 그림만 채운다
export function bakeVehicles(scene: Scene): void {
  const { w, h, rotor } = ELITE_FX.heli
  bake(scene, HELI, w, h, (c) => heliBody(c, w))
  bake(scene, `${HELI}_rotor`, rotor, rotor, (c) => heliRotor(c, rotor))
  for (const id of Object.keys(ELITE_FX.vehicle) as Vehicle[]) {
    if (hasArt(`ally_${id}_idle`)) continue
    const { hull, gun } = PAINT[id]
    for (const [act, n] of [['idle', 2], ['attack', 3], ['hit', 1], ['down', 1]] as const) {
      const key = `ally_${id}_${act}`
      bake(scene, key, SIZE * n, SIZE, (c) => {
        for (let i = 0; i < n; i++) {
          c.save()
          c.translate(i * SIZE, 0)
          hull(c, act === 'attack' ? i : 0, act !== 'down' && (act !== 'idle' || i === 0))
          c.restore()
        }
        if (act === 'down') dim(c, 0.5)
      })
      const tex = scene.textures.get(key)
      for (let i = 0; i < n; i++) if (!tex.has(String(i))) tex.add(i, 0, i * SIZE, 0, SIZE, SIZE)
      if (!scene.anims.exists(key)) scene.anims.create({ key, frames: Array.from({ length: n }, (_, frame) => ({ key, frame })), frameRate: act === 'idle' ? ART.fps.loop : ART.fps.once, repeat: act === 'idle' ? -1 : 0 })
      art.add(key)
    }
    bake(scene, gunKey(id), SIZE, SIZE * 2, (c) => gun(c, SIZE / 2, SIZE))
    const { track } = ELITE_FX.vehicle[id]
    bake(scene, trackKey(id), SIZE, track.h, (c) => { // 지나온 자국: 뒤로 갈수록 옅다
      for (const x of track.x) for (let y = 0; y < track.h; y += track.gap) { c.fillStyle = `rgba(20,18,14,${track.alpha * (1 - y / track.h)})`; c.fillRect(SIZE / 2 + x - track.w / 2, y, track.w, track.gap - 3) }
    })
  }
}

// 카드에 도는 포탑과 바퀴 자국을 붙인다. 코드로 그린 차량일 때만
export function dressVehicle(view: GameObjects.Container, card: CardKey, body: GameObjects.Container): void {
  if (!isVehicle(card) || !view.scene.textures.exists(gunKey(card)) || view.getData('gun')) return
  const { pivotY } = ELITE_FX.vehicle[card]
  const foot = ART.foot * SIZE
  const gun = view.scene.add.image(0, pivotY - foot, gunKey(card))
  body.add(gun)
  view.addAt(view.scene.add.image(0, ART.footY, trackKey(card)).setOrigin(0.5, 0), 0)
  view.setData('gun', gun).setData('gunY', gun.y)
}

// 포탑을 표적 쪽으로 돌리고, 밀린 포신을 되돌린다. 표적이 없으면 천천히 앞을 본다
export function turnGun(view: GameObjects.Container, card: CardKey, at: { x: number; y: number } | null, dt: number): void {
  const gun = view.getData('gun') as GameObjects.Image | undefined
  if (!gun || !isVehicle(card)) return
  const v = ELITE_FX.vehicle[card]
  const want = at ? Math.max(-v.swing, Math.min(v.swing, Math.atan2(at.x - view.x, view.y - at.y))) : 0
  gun.setRotation(turnTo(gun.rotation, want, v.turn * dt))
  const back = Math.max(0, ((view.getData('kick') as number | undefined) ?? 0) - dt / v.kickSec)
  view.setData('kick', back)
  gun.setPosition(-Math.sin(gun.rotation) * back * v.kick, (view.getData('gunY') as number) + Math.cos(gun.rotation) * back * v.kick)
}
export const kickGun = (view: GameObjects.Container): void => { view.setData('kick', 1) }

// 총구 끝의 화면 자리
export function gunMouth(view: GameObjects.Container, card: CardKey): { x: number; y: number } {
  if (!isVehicle(card)) return { x: view.x, y: view.y }
  const gun = view.getData('gun') as GameObjects.Image | undefined
  if (!gun && hasArt(`ally_${card}_idle`)) return { x: view.x + ELITE_FX.vehicle[card].tip[0], y: view.y + ELITE_FX.vehicle[card].tip[1] }
  const a = gun?.rotation ?? 0
  const { pivotY, reach } = ELITE_FX.vehicle[card]
  return { x: view.x + Math.sin(a) * reach, y: view.y + ART.footY + pivotY - ART.foot * SIZE - Math.cos(a) * reach }
}

// 차량이 맞으면 불꽃이 튄다. 멈추면 불똥과 연기가 오른다
export function clank(view: GameObjects.Container, card: CardKey, alive: boolean): void {
  if (!isVehicle(card)) return
  const { hit, wreck } = ELITE_FX.clank
  const x = view.x + (((view.getData('dents') as number | undefined) ?? 0) % 3 - 1) * hit.spread // 난수를 쓰지 않고 맞는 자리를 옮긴다
  view.setData('dents', ((view.getData('dents') as number | undefined) ?? 0) + 1)
  burst(view.scene, 'spark', x, view.y + hit.y, hit.n)
  if (alive) return
  burst(view.scene, 'cinder', view.x, view.y, wreck.cinder)
  burst(view.scene, 'cloud', view.x, view.y, wreck.cloud)
}
