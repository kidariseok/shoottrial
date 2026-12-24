import type { Scene, GameObjects } from 'phaser'
import { playAt } from '../audio'
import { BATTLE_AUDIO, COVER, GRID, LAYOUT, UI, V2_FX, type Mods } from '../data'
import { dist, splitCover, type Pos } from '../rules'
import type { CoverLook } from '../data-fx'
import type { Board } from './board'
import { hasArt } from './art'
import { coverBreak, coverHit } from './fx-v2'

// 엄폐물 하나. y는 칸 단위. row는 모래주머니가 놓인 배치 행(잔해는 -1). work는 공병이 다시 세우려고 들인 초
export type Cover = { kind: 'sandbag' | 'rubble'; col: number; row: number; y: number; hp: number; maxHp: number; work: number; view: GameObjects.Container; bar: GameObjects.Graphics }
// 모래주머니는 카드 뒤에, 잔해는 적 앞에 그린다. guard: 모래주머니가 받는 피해 배율(공병 병과 연계)
export type Covers = { scene: Scene; board: Board; back: GameObjects.Container; front: GameObjects.Container; list: Cover[]; guard: number; look: CoverLook }

export function createCovers(scene: Scene, board: Board, look: CoverLook = null): Covers {
  return { scene, board, back: scene.add.container(), front: scene.add.container().setDepth(UI.fx.enemyDepth + 0.5), list: [], guard: 1, look }
}

// 엄폐물 위에 쌓인 눈(눈마루). 부서지면 흘러내려 줄어든다
function drawCap(c: Cover, frame: number): void {
  const cap = c.view.getData('cap') as GameObjects.Graphics | undefined
  if (!cap) return
  const { snow, shade } = c.view.getData('look') as NonNullable<CoverLook>
  cap.clear()
  const px = 2 // 그림과 같은 도트 굵기
  for (const [color, dy] of [[shade, px], [snow, 0]] as const)
    for (const [x, y, w, h] of V2_FX.snowCap[c.kind][frame]!)
      for (let k = 0; k < h; k += px) {
        const half = Math.round(((w / 2) * Math.sqrt(1 - (1 - (k + px) / h) ** 2)) / px) * px // 위는 둥글고 아래는 평평한 눈더미
        cap.fillStyle(color).fillRect(x + w / 2 - half, y + k + dy, half * 2, px)
      }
}

// 온전·반파·파괴 세 모습. 그림이 없으면 도형으로 그린다
function draw(c: Cover): void {
  const ratio = c.hp / c.maxHp
  const frame = c.hp <= 0 ? 2 : ratio > 0.5 ? 0 : 1
  const sprite = c.view.getData('sprite') as GameObjects.Sprite | undefined
  drawCap(c, frame)
  if (sprite) sprite.setFrame(frame)
  else {
    const g = c.view.getData('shape') as GameObjects.Graphics
    const s = V2_FX[c.kind]
    const h = s.h * (1 - frame * 0.35)
    g.clear().fillStyle(s.color).lineStyle(UI.stroke, s.edge)
    const n = 4
    for (let i = 0; i < n; i++) {
      if (frame > 0 && i % 2 === frame % 2) continue
      g.fillRoundedRect(-s.w / 2 + (i * s.w) / n, s.h / 2 - h, s.w / n - 2, h, 6).strokeRoundedRect(-s.w / 2 + (i * s.w) / n, s.h / 2 - h, s.w / n - 2, h, 6)
    }
  }
  const building = c.hp <= 0 && c.work > 0
  c.view.setAlpha(building ? V2_FX.rebuild.alpha : c.hp <= 0 ? UI.fx.fallenAlpha : 1)
  const { w, h, gap } = V2_FX.bar
  c.bar.clear().setVisible(c.hp > 0 && c.hp < c.maxHp)
  c.bar.fillStyle(UI.bar.bg).fillRect(-w / 2, gap, w, h).fillStyle(ratio <= UI.bar.lowRatio ? UI.bar.low : UI.bar.ok).fillRect(-w / 2, gap, w * Math.max(0, ratio), h)
}

// 공병의 수리. 실제로 고친 양을 돌려준다
export function repairCover(c: Cover, amount: number): number {
  const fixed = Math.min(c.maxHp - c.hp, amount)
  c.hp += fixed
  draw(c)
  return fixed
}

// 공병이 부서진 것을 다시 세운다. need초를 채우면 최대 HP의 ratio로 서고 true. 하던 일은 공병이 쓰러져도 남는다
export function rebuildCover(c: Cover, dt: number, need: number, ratio: number): boolean {
  c.work += dt
  const done = c.work >= need
  if (done) {
    c.work = 0
    c.hp = c.maxHp * ratio
  }
  draw(c)
  if (done) return true
  const { w, h, gap } = V2_FX.bar
  c.bar.setVisible(true).fillStyle(UI.bar.bg).fillRect(-w / 2, gap, w, h).fillStyle(V2_FX.rebuild.color).fillRect(-w / 2, gap, (w * c.work) / need, h)
  return false
}

function add(cs: Covers, kind: Cover['kind'], col: number, row: number, y: number, maxHp: number): Cover {
  const p = cs.board.toScreen(col, y)
  const view = cs.scene.add.container(p.x, p.y + V2_FX[kind].dy)
  const key = `cover_${kind}`
  if (hasArt(key)) {
    const s = cs.scene.add.sprite(0, V2_FX[kind].h / 2, key, 0).setOrigin(0.5, 1) // 그림은 바닥 중앙이 기준이다
    view.add(s)
    view.setData('sprite', s)
    if (cs.look) {
      s.setTint(cs.look.tint)
      const cap = cs.scene.add.graphics()
      view.add(cap)
      view.setData('cap', cap).setData('look', cs.look)
    }
  } else {
    const g = cs.scene.add.graphics()
    view.add(g)
    view.setData('shape', g)
  }
  const bar = cs.scene.add.graphics()
  view.add(bar)
  ;(kind === 'sandbag' ? cs.back : cs.front).add(view)
  const c = { kind, col, row, y, hp: maxHp, maxHp, work: 0, view, bar }
  cs.list.push(c)
  draw(c)
  return c
}

const remove = (cs: Covers, gone: (c: Cover) => boolean): void => {
  cs.list = cs.list.filter((c) => {
    if (!gone(c)) return true
    c.view.destroy()
    return false
  })
}

// 새 땅으로 나아가며 모래주머니를 두고 온다
export const leaveSandbags = (cs: Covers): void => remove(cs, (c) => c.kind === 'sandbag')

export const sandbags = (cs: Covers): Cover[] => cs.list.filter((c) => c.kind === 'sandbag')
export const rubble = (cs: Covers): Cover[] => cs.list.filter((c) => c.kind === 'rubble')
export const sandbagAt = (cs: Covers, col: number, row: number): Cover | undefined => cs.list.find((c) => c.kind === 'sandbag' && c.col === col && c.row === row && c.hp > 0)

// 배치 칸 앞에 세운다. 이미 멀쩡한 것이 있으면 false, 다친 것은 새것으로 바꾼다
export function buildSandbag(cs: Covers, col: number, row: number, mods: Mods): boolean {
  const have = sandbagAt(cs, col, row)
  if (have && have.hp >= have.maxHp) return false
  if (col < 0 || col >= LAYOUT.cols || row < 0 || row >= LAYOUT.deployRows) return false
  remove(cs, (c) => c.kind === 'sandbag' && c.col === col && c.row === row)
  add(cs, 'sandbag', col, row, GRID.deployTop + row, COVER.allyHp * (1 + mods.coverHp))
  return true
}

// 요새화를 고르면 이미 세운 것도 늘어난 만큼 튼튼해진다
export function reinforce(cs: Covers, mods: Mods): void {
  const max = COVER.allyHp * (1 + mods.coverHp)
  for (const c of sandbags(cs)) {
    c.hp += max - c.maxHp
    c.maxHp = max
    draw(c)
  }
}

export function layRubble(cs: Covers, spots: readonly (readonly [number, number])[]): void {
  remove(cs, (c) => c.kind === 'rubble')
  for (const [col, y] of spots) add(cs, 'rubble', col, -1, y, COVER.rubbleHp)
}

// 웨이브 끝: 잔해를 치우고 모래주머니를 고친다. 부서진 것도 다시 쌓는다(한 번 세우면 판 끝까지 가는 투자)
export function settleCovers(cs: Covers, mods: Mods): void {
  remove(cs, (c) => c.kind === 'rubble')
  for (const c of cs.list) {
    c.hp = Math.min(c.maxHp, c.hp + c.maxHp * (COVER.repair + mods.coverRepair))
    c.work = 0
    draw(c)
  }
}

// 전원 엄폐 명령: 서 있는 모래주머니만 보수한다
export function patchCovers(cs: Covers, ratio: number): void {
  for (const c of sandbags(cs)) {
    if (c.hp <= 0) continue
    c.hp = Math.min(c.maxHp, c.hp + c.maxHp * ratio)
    draw(c)
  }
}

export function hurtCover(cs: Covers, c: Cover, dmg: number): void {
  if (c.hp <= 0 || dmg <= 0) return
  c.hp = Math.max(0, c.hp - dmg * (c.kind === 'sandbag' ? cs.guard : 1))
  draw(c)
  ;(c.hp <= 0 ? coverBreak : coverHit)(cs.scene, c.view.x, c.view.y)
  playAt(c.hp <= 0 ? BATTLE_AUDIO.coverBreak : BATTLE_AUDIO.coverHit, c.col)
}

// 직사를 엄폐물이 나눠 받고, 뚫고 들어온 피해를 돌려준다
export function absorb(cs: Covers, c: Cover | null, dmg: number): number {
  if (!c) return dmg
  const s = splitCover(dmg, c.hp)
  hurtCover(cs, c, s.cover)
  return s.through
}

// 폭발: 반지름 안 엄폐물 전부에 큰 피해
export function blastCovers(cs: Covers, at: Pos, radius: number, dmg: number, coverDmg = dmg * COVER.blastMult): void {
  for (const c of cs.list) if (c.hp > 0 && dist(at, c) <= radius) hurtCover(cs, c, coverDmg)
}
