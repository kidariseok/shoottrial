import type { GameObjects, Scene } from 'phaser'
import { ART, type CardKey } from '../data'
import { ELITE_FX } from '../data-fx'
import { turnTo } from '../rules'
import { art, hasArt } from './art'
import { burst } from './fx'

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

const PAINT: Record<Vehicle, { hull: (c: Pen, step: number, lit: boolean) => void; gun: (c: Pen, x: number, y: number) => void }> = {
  ugv: { hull: ugvHull, gun: ugvGun },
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

// create에서 그림을 읽은 뒤 한 번. 없는 차량 그림만 채운다
export function bakeVehicles(scene: Scene): void {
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
  const a = (view.getData('gun') as GameObjects.Image | undefined)?.rotation ?? 0
  if (!isVehicle(card)) return { x: view.x, y: view.y }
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
