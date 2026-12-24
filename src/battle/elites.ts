import type { Scene } from 'phaser'
import { BATTLE_AUDIO, CARDS, ELITE, GRID, UI } from '../data'
import { arcHeight, ELITE_FX } from '../data-fx'
import { playAt } from '../audio'
import { artKey, busiestCol, dist, flashSpot, focusTarget, isAir, isHeavy, nextFlyer, nextRocket, strafed, strafeLane } from '../rules'
import { bodyCard, playAct, tickHit } from './art'
import type { Board, Unit } from './board'
import { dropAim, type Enemy, type Rocket } from './enemies'
import { bullet, eliteMuzzle, flashbang, intercept, lob } from './fx-v2'
import { muzzle } from './fx'
import type { Ally } from './units'
import { gunMouth, heliBoom, heliCall, heliPass, heliShot, kickGun, turnGun } from './vehicles'

// 정예 병과의 싸우는 법(docs/V2-DESIGN.md §6.9). 부상·기절·엄폐·공격 간격(iv)은 units.ts가 보통 병사와 똑같이 처리한 뒤에 부른다
type Shoot = (a: Ally, e: Enemy, base: number, o: { crit?: boolean; small?: boolean; block?: boolean; above?: boolean }) => void
export type EliteCtx = {
  scene: Scene
  board: Board
  enemies: Enemy[]
  focus: Enemy | null
  shoot: Shoot
  rockets: Rocket[] // 날아오는 로켓. 떨어뜨리면 그 자리에서 뺀다
  strike: (col: number, damage: number, by: Ally) => void // 자주포의 포격을 예약한다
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
    rifle(ctx, a, 'commando', iv, atk, ELITE.commando.burst)
  } else if (a.unit.card === 'shingung') {
    skill(a.unit, ELITE.shingung.sam, dt, () => launch(ctx, a, atk))
    rifle(ctx, a, 'shingung', iv, atk, 1)
  } else if (a.unit.card === 'heli') {
    skill(a.unit, ELITE.heli.every, dt, () => callHeli(ctx, a, atk))
    rifle(ctx, a, 'heli', iv, atk, 1)
  } else if (a.unit.card === 'ugv') {
    machineGun(ctx, a, iv, atk, dt)
  } else {
    const col = busiestCol(ctx.enemies.filter((e) => !isAir(e.type))) // 포탄은 하늘의 적에게 닿지 않는다
    turnGun(a.view, 'k9', col < 0 ? null : ctx.board.toScreen(col, 0), dt)
    if (col < 0 || a.combat.cd > 0) return
    ctx.strike(col, atk, a)
    a.combat.cd = iv
  }
}

// 소총 사격: 한 번에 shots발
function rifle(ctx: EliteCtx, a: Ally, kind: 'commando' | 'shingung' | 'heli', iv: number, atk: number, shots: number): void {
  const { card, rank } = a.unit
  if (a.combat.cd > 0) return
  const target = focusTarget(a, ctx.enemies, CARDS[card].range, ctx.focus)
  if (!target) return
  const [x, y] = [a.view.x, a.view.y - UI.fx.muzzleDy]
  playAt(BATTLE_AUDIO.elite[kind], a.col)
  muzzle(ctx.scene, x, y, rank)
  eliteMuzzle(ctx.scene, x, y, ELITE_FX.shot[kind])
  playAct(a.view, artKey('ally', bodyCard(card), 'attack'), iv)
  for (let i = 0; i < shots && target.hp > 0; i++) {
    ctx.shoot(a, target, atk, { crit: true, small: true, block: true })
    bullet(ctx.scene, x, y, target.view.x, target.view.y, { side: 'ally', kind: 'rifle', delaySec: i * ELITE_FX.burstGap, rank, color: ELITE_FX.shot[kind] })
  }
  a.combat.cd = iv
}

// 무인전투차: 표적을 따라 포탑을 돌리며 쉬지 않고 쏜다. 겨눈 적이 없으면 앞을 본다
function machineGun(ctx: EliteCtx, a: Ally, iv: number, atk: number, dt: number): void {
  const target = focusTarget(a, ctx.enemies, CARDS.ugv.range, ctx.focus)
  turnGun(a.view, 'ugv', target?.view ?? null, dt)
  if (!target || a.combat.cd > 0) return
  const { x, y } = gunMouth(a.view, 'ugv')
  playAt(BATTLE_AUDIO.elite.ugv, a.col)
  muzzle(ctx.scene, x, y)
  kickGun(a.view)
  playAct(a.view, artKey('ally', bodyCard('ugv'), 'attack'), iv)
  ctx.shoot(a, target, atk, { crit: true, small: true, block: true })
  const n = ((a.view.getData('shots') as number | undefined) ?? 0) + 1
  a.view.setData('shots', n)
  if (n % ELITE_FX.flashEvery) tickHit(target.view, 1) // 쉬지 않고 맞아도 적이 하얗게 번쩍이는 것은 2배속에서 1초 3번 이하
  bullet(ctx.scene, x, y, target.view.x, target.view.y, { side: 'ally', kind: 'mg', rank: a.unit.rank, color: ELITE_FX.shot.ugv })
  a.combat.cd = iv
}

// 유도탄: 가장 먼저 닿을 로켓을 공중에서 없앤다. 로켓이 없으면 날아다니는 적을 친다
// 맞는 것은 쏘는 순간 정해지고(피해가 새지 않는다), 그림은 flight초 뒤 로켓이 가 있을 자리에서 터진다
function launch(ctx: EliteCtx, a: Ally, atk: number): boolean {
  const { flight, airMult } = ELITE.shingung
  const [x, y] = [a.view.x, a.view.y - UI.fx.muzzleDy]
  const i = nextRocket(ctx.rockets)
  const flyer = i < 0 ? nextFlyer(ctx.enemies) : null
  if (i < 0 && !flyer) return false
  playAt(BATTLE_AUDIO.elite.launch, a.col)
  muzzle(ctx.scene, x, y, a.unit.rank)
  playAct(a.view, artKey('ally', bodyCard('shingung'), 'attack'), CARDS.shingung.interval)
  if (flyer) {
    intercept(ctx.scene, x, y, flyer.view.x, flyer.view.y, flight)
    ctx.later(flight, () => {
      playAt(BATTLE_AUDIO.elite.intercept, flyer.col)
      if (flyer.hp > 0 && !flyer.gone) ctx.shoot(a, flyer, atk * airMult, {})
    })
    return true
  }
  const [r] = ctx.rockets.splice(i, 1)
  const end = ctx.board.toScreen(r!.col, r!.y)
  const from = r!.shown ?? { ...end, sec: r!.left, peak: 0 }
  const sec = Math.min(flight, r!.left)
  const t = 1 - (r!.left - sec) / from.sec
  intercept(ctx.scene, x, y, from.x + (end.x - from.x) * t, from.y + (end.y - from.y) * t - arcHeight(t, 1) * (from.peak ?? 0), sec)
  ctx.later(sec, () => {
    r!.shown?.stop()
    playAt(BATTLE_AUDIO.elite.intercept, r!.col)
  })
  return true
}

// 섬광탄: 조준을 모두 끊고 잠깐 멈춘다(장갑차와 전차는 조준만). 플레이어가 끊은 것이 아니므로 저지 횟수와 지휘력에는 넣지 않는다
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
      if (!isHeavy(e.type)) e.stun = Math.max(e.stun, stun)
    }
  })
  return true
}

// 공격헬기: 부르고 delay초 뒤부터 방어선에서 맨 위로 두 열을 쓸고 지나간다. 길은 부르는 순간 정해진다
// ponytail: 헬기를 부른 뒤 관제관이 쓰러져도 헬기는 온다. 웨이브가 끝나면 남은 탄만 버린다
function callHeli(ctx: EliteCtx, a: Ally, atk: number): boolean {
  const { delay, sweep, step, mult } = ELITE.heli
  const x = strafeLane(ctx.enemies.map((e) => ({ col: e.col, y: e.y, hp: e.hp, gone: e.gone, type: e.type, aiming: !!e.aim })))
  if (x === null) return false
  const to = (y: number) => { const [l, r] = [ctx.board.toScreen(Math.floor(x), y), ctx.board.toScreen(Math.ceil(x), y)]; return { x: (l.x + r.x) / 2, y: l.y } }
  playAt(BATTLE_AUDIO.elite.call, a.col)
  playAt(BATTLE_AUDIO.elite.rotor, x)
  heliCall(ctx.scene, a.view.x, a.view.y)
  heliPass(ctx.scene, to(0).x, to(0).y, to(GRID.lineY).y)
  const done = new Set<Enemy>()
  const n = Math.floor(GRID.lineY / step)
  for (let i = 0; i <= n; i++) ctx.later(delay + (sweep * i) / n, () => {
    const y = GRID.lineY * (1 - i / n), p = to(y)
    if (i % 3 === 0) playAt(BATTLE_AUDIO.elite.cannon, x)
    if (i === 0) playAt(BATTLE_AUDIO.elite.rotor, x)
    heliShot(ctx.scene, p.x, p.y, i)
    for (const e of strafed(ctx.enemies, x, y, done)) {
      done.add(e)
      heliBoom(ctx.scene, e.view.x, e.view.y)
      ctx.shoot(a, e, atk * mult, { above: true })
    }
  })
  return true
}
