import type { Scene } from 'phaser'
import { BATTLE_AUDIO, CARDS, ELITE, UI } from '../data'
import { ELITE_FX } from '../data-fx'
import { playAt } from '../audio'
import { artKey, dist, flashSpot, focusTarget } from '../rules'
import { bodyCard, playAct } from './art'
import type { Board, Unit } from './board'
import { dropAim, type Enemy } from './enemies'
import { bullet, flashbang, lob } from './fx-v2'
import { muzzle } from './fx'
import type { Ally } from './units'

// 정예 병과의 싸우는 법(docs/V2-DESIGN.md §6.9). 부상·기절·엄폐·공격 간격(iv)은 units.ts가 보통 병사와 똑같이 처리한 뒤에 부른다
type Shoot = (a: Ally, e: Enemy, base: number, o: { crit?: boolean; small?: boolean; block?: boolean }) => void
export type EliteCtx = {
  scene: Scene
  board: Board
  enemies: Enemy[]
  focus: Enemy | null
  shoot: Shoot
  later: (sec: number, go: () => void) => void // 게임 시간으로 sec초 뒤. 웨이브가 끝나면 버린다
}

// 공격 간격과 따로 도는 재주의 남은 초. 쓸 곳이 없으면 0에서 기다린다
const rest = new WeakMap<Unit, number>()
function skill(u: Unit, every: number, dt: number, use: () => boolean): void {
  const left = Math.max(0, (rest.get(u) ?? 0) - dt)
  rest.set(u, left <= 0 && use() ? every : left)
}

export function tickElite(ctx: EliteCtx, a: Ally, iv: number, atk: number, dt: number): void {
  if (a.unit.card === 'commando') {
    skill(a.unit, ELITE.commando.flash, dt, () => throwFlash(ctx, a))
    rifle(ctx, a, iv, atk, ELITE.commando.burst)
  }
}

// 소총 사격: 한 번에 shots발
function rifle(ctx: EliteCtx, a: Ally, iv: number, atk: number, shots: number): void {
  const { card, rank } = a.unit
  if (a.combat.cd > 0) return
  const target = focusTarget(a, ctx.enemies, CARDS[card].range, ctx.focus)
  if (!target) return
  const [x, y] = [a.view.x, a.view.y - UI.fx.muzzleDy]
  playAt(BATTLE_AUDIO.elite.commando, a.col)
  muzzle(ctx.scene, x, y, rank)
  playAct(a.view, artKey('ally', bodyCard(card), 'attack'), iv)
  for (let i = 0; i < shots && target.hp > 0; i++) {
    ctx.shoot(a, target, atk, { crit: true, small: true, block: true })
    bullet(ctx.scene, x, y, target.view.x, target.view.y, { side: 'ally', kind: 'rifle', delaySec: i * ELITE_FX.burstGap, rank })
  }
  a.combat.cd = iv
}

// 섬광탄: 조준을 모두 끊고 잠깐 멈춘다(보스는 조준만). 플레이어가 끊은 것이 아니므로 저지 횟수와 지휘력에는 넣지 않는다
function throwFlash(ctx: EliteCtx, a: Ally): boolean {
  const at = flashSpot(a, ctx.enemies.map((e) => ({ col: e.col, y: e.y, hp: e.hp, gone: e.gone, aiming: !!e.aim })))
  if (!at) return false
  const { radius, stun, flight } = ELITE.commando
  const p = ctx.board.toScreen(at.col, at.y)
  lob(ctx.scene, a.view.x, a.view.y - UI.fx.muzzleDy, p.x, p.y, flight, 'grenade')
  ctx.later(flight, () => {
    playAt(BATTLE_AUDIO.elite.flash, at.col)
    flashbang(ctx.scene, p.x, p.y)
    for (const e of ctx.enemies) {
      if (e.hp <= 0 || e.gone || dist(at, e) > radius) continue
      if (e.aim) e.ready = 0
      dropAim(e)
      if (e.type !== 'boss') e.stun = Math.max(e.stun, stun)
    }
  })
  return true
}
