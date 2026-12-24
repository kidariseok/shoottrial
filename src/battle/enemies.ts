import type { Scene, GameObjects } from 'phaser'
import { ABILITY, AIM, AIR, COMMANDER, COVER, PIN, POST, ROCKET, SAPPER, SUPPRESS, V2_FX, type Mods, ART, SPECIALTIES, BATTLE, BATTLE_AUDIO, BOSS, DOG, ENEMIES, FX, GRID, HIDE, LAYOUT, LOB, UI, type EnemyType, type CardKey } from '../data'
import { playAt, stopSfx } from '../audio'
import { AUDIO } from '../data-audio'
import { isAir, isHeavy, laneWalk, rearAllies, behindSandbag, blastThrough, commanded, commandHaste, engageRange, sapperArrived, sapperGoal, type Pos, rocketShare, aimStarts, coverFor, dist, hugsCover, suppressHit, suppressTick, type Suppression, enemyAttackStep, enemyAttackDamage, enemyDirectDamage, dotTick, motionPhase, artKey, engageTarget, inBlast, mineDamage, mineTriggered, pickDogLane, pushMult, waveHp, type LogEvent, type SpawnEvent } from '../rules'
import type { Wind } from '../stages'
import { debug } from '../debug'
import { addSprite, setupMotion, moveMotion, leanMotion, hitSprite, playAct, anticipateMotion } from './art'
import type { Board, Unit } from './board'
import { comboText, dmgText, floatText, explosion, hitFlash, hitStop, laneFlash, shake, muzzle, snipeLine } from './fx'
import { damageAlly, type Ally } from './units'
import { absorb, blastCovers, rubble, sandbags, type Covers } from './cover'
import { bullet, rocket, scorch, suppressMark } from './fx-v2'
import { droneStep, foeArt, frontPlate, hideStep, reveal, shellFx, wade } from './foes'

// 적 한 마리의 전투 상태. y는 칸 단위 중심 위치(0 = 적 진입 구역 맨 위)
export type Enemy = {
  type: EnemyType
  col: number
  y: number
  hp: number
  maxHp: number
  wave: number
  target: Ally['unit'] | null
  ready: number // 교전 중 공격 준비 누적 초. 첫 조준은 interval-firstShot에서 시작, 이동/밀림 시 초기화
  stun: number // 남은 기절 초
  poison: number // 남은 중독 초(화상과 독립)
  burn: number // 남은 화상 초
  vuln: number // 남은 취약 초(받는 피해 x COMBAT.vulnMult)
  pushedAt: number // 마지막으로 밀린 전투 시각(초). 안 밀렸으면 -Infinity. 지뢰 연계 판정용
  knockLeft: number // 남은 밀려남 칸(02-05가 채운다)
  knocked: boolean // 제설병에게 이미 밀렸다. 적마다 1회만 밀린다(제설병 단독 열 교착 방지, 03-06)
  dogMoved: boolean
  shocked: boolean
  supp: Suppression // v2 §3 제압
  aim: { col: number; y: number; mark: GameObjects.Ellipse | GameObjects.Line; ring: GameObjects.Ellipse; held: number } | null // v2 §3 조준 예고(떨어질 자리는 예고할 때 정해진다). 거치·폭약 설치도 여기 싣는다
  lane: number | null // 기관총조가 거치를 마치고 쏘는 열
  plant: number // 폭파조가 폭약을 설치한 누적 초
  planted: boolean // 폭약을 이미 썼다(한 번뿐)
  hidden: boolean // 숨은 침투조: 드러날 때까지 아군이 겨누지 못한다
  held: number // 이번 출현에서 멈춰 쏜 누적 초(rules.pressRange)
  killer?: Unit // 마지막 한 발을 쏜 병사
  gone: boolean // 저지선·방어선으로 제거됨(처치로 세지 않는다)
  view: GameObjects.Container
  bar: GameObjects.Graphics
}

// 날아가는 로켓. 떨어질 자리는 고정이고, 게임 dt로 잰 left가 0이 되면 터진다
// coverDmg가 있으면 폭파조의 폭약이다: 반지름 안 피해가 고르고, 엄폐물 피해는 배율 없이 이 값이다
export type Rocket = { col: number; y: number; left: number; dmg: number; radius: number; coverDmg?: number; over?: boolean; shown?: Shown }
// over: 위에서 떨어져 모래주머니가 막아 주지 못한다. shown: 날아가는 그림. 신궁이 공중에서 떨어뜨릴 자리를 여기서 읽고 stop으로 지운다
export type Shown = { x: number; y: number; sec: number; peak?: number; stop: () => void }

export type Ctx = { scene: Scene; board: Board; enemies: Enemy[]; allies: Ally[]; dogRand: () => number; covers: Covers; rockets: Rocket[]; mods: Mods; wind: Wind; lanes: readonly number[] }

// 몸통 변. 체력바 위치도 이 값에서 나온다
const bodySize = (type: EnemyType) => ENEMIES[type].size * LAYOUT.cell

function drawBar(e: Enemy): void {
  const w = bodySize(e.type)
  const ratio = Math.max(0, e.hp / e.maxHp)
  e.bar.clear().setVisible(e.hp < e.maxHp)
  e.bar.fillStyle(UI.bar.bg).fillRect(-w / 2, -w / 2 - UI.enemyBar.gap - UI.enemyBar.h, w, UI.enemyBar.h)
  e.bar.fillStyle(ratio <= UI.bar.lowRatio ? UI.bar.low : UI.bar.ok).fillRect(-w / 2, -w / 2 - UI.enemyBar.gap - UI.enemyBar.h, w * ratio, UI.enemyBar.h)
}

// ponytail: 풀 없이 생성·파괴한다(적 최대 ~60), 프레임 저하가 보이면 Phaser Group maxSize로
export function spawnEnemy(scene: Scene, board: Board, ev: SpawnEvent, wave: number): Enemy {
  const hp = waveHp(ENEMIES[ev.type].hp, wave)
  const size = bodySize(ev.type)
  const pos = board.toScreen(ev.col, 0)
  const bar = scene.add.graphics()
  const view = scene.add.container(pos.x, pos.y).setDepth(UI.fx.enemyDepth).setAlpha(0)
  const { key, tint, turret } = foeArt(scene, ev.type)
  if (ev.type === 'post') {
    // 프레임이 움직임이 아니라 상태(온전·부서짐)라서 동작 그림으로 재생하지 않는다
    const s = scene.add.sprite(0, 0, key!, 0)
    view.add(s).setAlpha(1).setPosition(pos.x, board.toScreen(ev.col, POST.y).y).setData('sprite', s)
  } else if (key) {
    // 그림이 있는 종류만 스프라이트. 보스는 몸체 위에 포탑(회전 없음)
    const s = addSprite(scene, view, key, !isHeavy(ev.type))
    if (isAir(ev.type)) s.y -= AIR.lift // 그림자는 땅에 남는다
    if (turret) view.add(scene.add.image(0, 0, turret).setTint(tint ?? ART.hitTint))
    if (ev.type === 'tank') view.add(frontPlate(scene))
    if (tint !== undefined) {
      s.setTint(tint)
      view.setData('tint', tint) // 피격 틴트가 끝나면 이 색으로 돌아간다
    }
  } else {
    const body = scene.add.rectangle(0, 0, size, size, ENEMIES[ev.type].color)
    if (ev.type === 'dogPlus') body.setStrokeStyle(UI.enemyStroke, UI.colors.dogPlusStroke) // 강화 군견: 흰 테두리
    // 그림이 없는 적은 이름 앞 두 글자로 구분한다
    const label = scene.add.text(0, 0, ENEMIES[ev.type].name.slice(0, 2), { fontFamily: UI.text.fontFamily, fontSize: `${UI.card.namePx}px`, color: UI.text.color }).setOrigin(0.5)
    view.add(scene.add.container(0, 0, [body, label]))
  }
  view.setData('base', ev.type === 'post' ? '' : key ?? '')
  const serial = (scene.data.get('motionSerial') as number | undefined) ?? 0
  scene.data.set('motionSerial', serial + 1)
  setupMotion(view, ev.type === 'post' ? '' : key ?? '', motionPhase(debug.seed, serial), 1)
  moveMotion(view, ENEMIES[ev.type].speed, true)
  // 취약 표식: 체력바 위 붉은 아래 화살표(코드 도형). 취약 시간 동안 깜빡인다
  const { w, h, color, gap } = FX.vuln
  const mark = scene.add
    .triangle(0, -size / 2 - UI.enemyBar.gap - UI.enemyBar.h - gap - h / 2, 0, 0, w, 0, w / 2, h, color)
    .setVisible(false)
  view.add(mark)
  view.setData('vulnMark', mark)
  // 제압 표식: 머리 위 푸른 막대. 멈춰 있는 동안 보인다
  const supp = scene.add.rectangle(0, -size / 2 - V2_FX.suppressed.gap, V2_FX.suppressed.w * 2, V2_FX.suppressed.w / 3, V2_FX.suppressed.color).setVisible(false)
  view.add(supp)
  view.setData('suppMark', supp)
  // 지휘관의 범위와, 그 안에서 빨라진 적의 표식(발밑 보라색 화살표)
  const cmd = V2_FX.command
  if (ev.type === 'commander') {
    const r = COMMANDER.radius * LAYOUT.cell * 2
    view.addAt(scene.add.ellipse(0, 0, r, r, cmd.color, cmd.fill).setStrokeStyle(cmd.lineW, cmd.color, cmd.line), 0)
  }
  const haste = scene.add.triangle(0, size / 2 + cmd.dy, 0, 0, cmd.markW, 0, cmd.markW / 2, cmd.markH, cmd.color).setVisible(false)
  view.add(haste)
  view.setData('hasteMark', haste)
  view.add(bar)
  if (isAir(ev.type)) for (const o of [bar, mark, supp]) o.y -= AIR.lift
  scene.tweens.add({ targets: view, alpha: ev.type === 'infiltrator' ? HIDE.alpha : 1, duration: UI.fx.spawnFadeMs })
  return { type: ev.type, col: ev.col, y: ev.type === 'post' ? POST.y : 0, hp, maxHp: hp, wave, target: null, ready: 0, stun: 0, burn: 0, poison: 0, vuln: 0, pushedAt: -Infinity, knockLeft: 0, knocked: false, dogMoved: false, shocked: false, supp: { gauge: 0, left: 0, immune: 0 }, aim: null, lane: null, plant: 0, planted: false, hidden: ev.type === 'infiltrator', held: 0, gone: false, view, bar }
}

// 제거 판정은 호출한 쪽이 hp <= 0으로 거른다
// 취약 중이면 피해가 커진다(damageTaken). 숫자도 늘어난 값을 보여 준다
// by: 쏜 병사. 지뢰·K9·수류탄·지속 피해처럼 병사가 직접 쏘지 않은 것은 비워 둔다
export function hurtEnemy(scene: Scene, e: Enemy, base: number, by?: Unit): void {
  if (base > 0 && e.hp > 0 && !e.gone) playAt(BATTLE_AUDIO.hit, e.col)
  if (e.hidden && base > 0) reveal(scene, e) // 폭발은 숨은 적도 맞히고 드러낸다
  const dmg = enemyDirectDamage(e.type, base, e.vuln)
  if (by && e.hp > 0 && e.hp <= dmg) e.killer = by
  e.hp -= dmg
  if (e.type !== 'post' && !hitSprite(e.view)) hitFlash(scene, e.view.x, e.view.y, bodySize(e.type), bodySize(e.type))
  dmgText(scene, e.view.x, e.view.y, dmg)
  drawBar(e)
}

// 예고를 취소한다(끊기·이동·제거). 예고 소리도 함께 끊는다
export function dropAim(e: Enemy): void {
  if (e.aim) stopSfx(e)
  e.aim?.mark.destroy()
  e.aim?.ring.destroy()
  e.aim = null
}

// 직사 명중이 제압을 쌓는다. 가득 차면 멈추고 예고도 끊긴다
export function suppress(scene: Scene, e: Enemy, amount: number, by?: CardKey): void {
  if (e.hp <= 0 || e.gone) return
  const r = suppressHit(e.supp, e.type, amount, by)
  e.supp = r.state
  if (r.triggered) {
    dropAim(e)
    suppressMark(scene, e.view.x, e.view.y)
  }
}

// 저지: 조준 예고 중인 적의 사격을 그 자리에서 끊고 멈춰 세운다. 제압 면역 시간이어도 통한다
export function counter(scene: Scene, e: Enemy): boolean {
  if (!e.aim || e.hp <= 0 || e.gone) return false
  dropAim(e)
  e.ready = 0
  e.supp = { gauge: 0, left: SUPPRESS.sec, immune: 0 }
  suppressMark(scene, e.view.x, e.view.y)
  playAt(BATTLE_AUDIO.counter, e.col)
  return true
}

// 예고 표시: 터질 것(로켓·폭약)은 자리의 원, 총은 조준선. 눌러야 할 적에게는 붉은 고리를 두른다
export function startAim(ctx: Ctx, e: Enemy, at: Pos, radius: number): void {
  const { aim } = V2_FX
  const p = ctx.board.toScreen(at.col, at.y)
  const r = radius * LAYOUT.cell * 2
  const mark = r > 0
    ? ctx.scene.add.ellipse(p.x, p.y, r, r, aim.color, aim.fill).setStrokeStyle(aim.lineW, aim.color, aim.line)
    : ctx.scene.add.line(0, 0, e.view.x, e.view.y, p.x, p.y, aim.color, aim.line).setOrigin(0, 0).setLineWidth(aim.sniperW)
  const ring = ctx.scene.add.ellipse(0, isAir(e.type) ? -AIR.lift : 0, aim.ringR * 2, aim.ringR * 2).setStrokeStyle(aim.lineW, aim.color)
  e.view.add(ring)
  e.aim = { col: at.col, y: at.y, mark: mark.setDepth(UI.fx.fxDepth), ring, held: e.held }
}

// 쏠 때가 가까울수록(near 0→1) 진해지고 고리가 조여 든다
export function tightenAim(e: Enemy, near: number): void {
  const { alphaFrom, alphaTo, ringFrom } = V2_FX.aim
  e.aim?.mark.setAlpha(alphaFrom + (alphaTo - alphaFrom) * near)
  e.aim?.ring.setScale(ringFrom + (1 - ringFrom) * near)
}

// 폭파조: 자기 열의 모래주머니로 달려가 폭약을 설치한다. 할 일이 있으면 true(그동안 쏘지 않는다)
// 끊기거나 모래주머니가 먼저 부서지면 처음부터 다시 한다. 터뜨려야 "한 번"을 쓴 것이다
function sap(ctx: Ctx, e: Enemy, dt: number): boolean {
  const goal = e.type === 'sapper' && !e.planted ? sapperGoal(sandbags(ctx.covers), e) : null
  if (!goal) {
    if (e.type === 'sapper') dropAim(e) // 설치하던 모래주머니가 먼저 부서졌다
    return false
  }
  e.ready = 0
  e.target = null
  if (!sapperArrived(goal, e)) {
    dropAim(e)
    moveMotion(e.view, ENEMIES[e.type].speed, true)
    e.y = Math.min(goal.y - SAPPER.gap, e.y + ENEMIES[e.type].speed * wireMult(ctx, e) * dt)
    return true
  }
  if (!e.aim) {
    e.plant = 0
    startAim(ctx, e, goal, SAPPER.radius)
    playAt(BATTLE_AUDIO.charge, e.col, e)
  }
  e.plant += dt
  tightenAim(e, Math.min(1, e.plant / SAPPER.sec))
  if (e.plant < SAPPER.sec) return true
  e.planted = true
  dropAim(e)
  const grow = enemyAttackDamage(e.type, e.wave) / ENEMIES[e.type].dmg // 폭발도 다른 적의 공격처럼 웨이브마다 세진다
  ctx.rockets.push({ col: goal.col, y: goal.y, left: 0, dmg: SAPPER.dmg * grow, radius: SAPPER.radius, coverDmg: SAPPER.coverDmg })
  e.knockLeft = SAPPER.backOff // 물러선다(자폭이 아니다)
  return true
}

// 철조망: 지뢰 구역에서 느려진다
const wireMult = (ctx: Ctx, e: Enemy): number => (ctx.mods.wire > 0 && e.y >= GRID.mineTop && e.y < GRID.deployTop ? 1 - ctx.mods.wire : 1)

// 지휘관이 쓰러지면 그 범위의 적이 잠시 멈춘다
export function commanderDown(scene: Scene, enemies: Enemy[], dead: Enemy): void {
  for (const o of enemies) if (o.hp > 0 && !o.gone && commanded(o, dead)) o.stun = Math.max(o.stun, COMMANDER.stunSec)
  const { text, textColor } = V2_FX.command
  floatText(scene, dead.view.x, dead.view.y, text, textColor, UI.fx.fxDepth, UI.fx.popupRise, UI.fx.popupMs)
}

// 로켓 착탄: 폭심은 전부, 가장자리는 일부. 모래주머니 뒤는 덜 다치지만 엄폐물이 두 배로 부서진다
export function tickRockets(ctx: Ctx, dt: number): void {
  ctx.rockets = ctx.rockets.filter((r) => {
    r.left -= dt
    if (r.left > 0) return true
    const p = ctx.board.toScreen(r.col, r.y)
    explosion(ctx.scene, p.x, p.y, 1, true, UI.fx.allyBlastAlpha)
    scorch(ctx.scene, p.x, p.y, r.radius * LAYOUT.cell)
    shake(ctx.scene, 'light')
    playAt(BATTLE_AUDIO.explosion, r.col)
    for (const a of ctx.allies) {
      const share = r.coverDmg === undefined ? rocketShare(dist(r, a), r.radius) : dist(r, a) <= r.radius ? 1 : 0
      if (a.combat.alive && share > 0) damageAlly(ctx.scene, a, r.dmg * share * (r.over ? 1 : blastThrough(sandbags(ctx.covers), a)))
    }
    blastCovers(ctx.covers, r, r.radius, r.dmg, r.coverDmg)
    return false
  })
}

// 보스 충격파: 한 보스당 한 번(교전에 들어서거나 배치 구역에 들어설 때), 같은 열 살아 있는 아군 전원 기절
function shockwave(ctx: Ctx, e: Enemy): void {
  if (e.shocked) return
  e.shocked = true
  for (const a of ctx.allies) if (a.col === e.col && a.combat.alive) a.combat.stun = Math.max(a.combat.stun, BOSS.shockStun)
  laneFlash(ctx.scene, ctx.board.toScreen(e.col, 0).x, ctx.board.toScreen(e.col, 0).y, ctx.board.worldY(LAYOUT.lineY))
  shake(ctx.scene, 'heavy')
}

// 방어선(y >= GRID.lineY)에 닿은 적들을 돌려준다. 방어선 처리는 호출한 쪽 몫
export function tickEnemies(ctx: Ctx, dt: number): Enemy[] {
  const reached: Enemy[] = []
  const chiefs = ctx.enemies.filter((e) => e.type === 'commander' && e.hp > 0 && !e.gone)
  for (const e of ctx.enemies) {
    if (e.hp <= 0 || e.gone) continue
    const haste = commandHaste(e, chiefs)
    ;(e.view.getData('hasteMark') as GameObjects.Triangle).setVisible(haste > 1)
    const walk = haste * ctx.wind.walk * laneWalk(ctx.lanes, e) // 눈보라는 걸음과 사격을 따로 늦춘다
    const fire = haste * ctx.wind.fire
    moveMotion(e.view, ENEMIES[e.type].speed, false)
    wade(e, ctx.lanes)
    const place = () => {
      const p = ctx.board.toScreen(e.col, e.y)
      e.view.y = p.y
    }
    // 지속 피해는 기절·밀림 중에도 흐른다. 만료를 넘는 dt와 취약 만료를 나눠 계산한다.
    const burn = dotTick(e.burn, dt, ABILITY.burnDps, e.vuln)
    const poison = dotTick(e.poison, dt, SPECIALTIES.chem.B.poisonDps, e.vuln)
    e.burn = burn.remaining
    e.poison = poison.remaining
    e.hp -= burn.damage + poison.damage
    if (burn.damage + poison.damage > 0) drawBar(e)
    e.vuln = Math.max(0, e.vuln - dt)
    ;(e.view.getData('vulnMark') as GameObjects.Triangle).setVisible(e.vuln > 0 && Math.floor(e.vuln * FX.vuln.blinkHz) % 2 === 0)
    if (e.hp <= 0) continue
    e.supp = suppressTick(e.supp, dt)
    ;(e.view.getData('suppMark') as GameObjects.Rectangle).setVisible(e.supp.left > 0)
    if (e.hidden) hideStep(ctx, e)
    // 2. 밀려남(히트백): 미끄러지는 동안 걷지도 때리지도 않는다
    if (e.knockLeft > 0) {
      dropAim(e)
      const step = Math.min(e.knockLeft, BATTLE.slideSpeed * dt)
      e.y = Math.max(0, e.y - step)
      e.knockLeft -= step
      e.ready = 0
      e.lane = null
      e.target = null
      place()
      continue
    }
    // 3. 기절
    if (e.stun > 0 || e.supp.left > 0) {
      e.stun = Math.max(0, e.stun - dt)
      e.ready = 0
      e.lane = null
      e.target = null
      dropAim(e)
      place()
      continue
    }
    // 5. 군견: 배치 구역 앞에서 한 번 열 변경
    if ((e.type === 'dog' || e.type === 'dogPlus') && !e.dogMoved && e.y >= GRID.deployTop - DOG.triggerGap) {
      e.dogMoved = true
      const counts = Array<number>(LAYOUT.cols).fill(0)
      for (const a of ctx.allies) if (a.alive) counts[a.col] = (counts[a.col] ?? 0) + 1
      const oldCol = e.col
      e.col = pickDogLane(e.col, counts, ctx.dogRand)
      leanMotion(e.view, e.col - oldCol)
      ctx.scene.tweens.add({ targets: e.view, x: ctx.board.toScreen(e.col, e.y).x, duration: DOG.laneMs })
    }
    if (e.type === 'drone') {
      if (droneStep(ctx, e, dt * walk, dt * fire)) reached.push(e)
      place()
      continue
    }
    if (sap(ctx, e, dt * walk)) {
      place()
      continue
    }
    // 6. 교전 판정: 병과별 사거리 안 아군 중 도발 우선, 가까운 순. 없으면 계속 걷는다
    // v2: 잔해가 앞에 가까우면 쏘기보다 먼저 붙는다
    // 기관총조는 거치를 시작한 열만 노린다. 그 열이 비면 걷다가 다시 거치한다
    const lane = e.lane ?? (e.type === 'mgteam' ? e.aim?.col : undefined)
    const foe = hugsCover(e.type, e, rubble(ctx.covers)) || (e.type === 'mortarteam' && e.y < LOB.top) ? null : engageTarget(e, e.type === 'infiltrator' ? rearAllies(e, ctx.allies) : e.type === 'mortarteam' ? rearAllies(e, ctx.allies, LAYOUT.cols) : lane === undefined ? ctx.allies : ctx.allies.filter((a) => a.col === lane), engageRange(e.type, e.held, lane !== undefined, e.aim?.held))
    if (foe) {
      // 7. 교전 중이면 충격파(보스) 후 공격 준비
      if (e.type === 'boss') shockwave(ctx, e)
      const attack = enemyAttackStep(e.type, e.ready, dt * fire, !e.aim && e.lane === null && e.target !== foe.unit)
      e.target = foe.unit
      e.ready = attack.ready
      anticipateMotion(e.view, ENEMIES[e.type].interval - e.ready, ENEMIES[e.type].interval)
      if (!attack.fire && !e.aim && e.lane === null && aimStarts(e.type, e.ready)) startAim(ctx, e, foe, ENEMIES[e.type].splash)
      e.held += dt // 조준이 시작한 순간의 held를 적어 둔 뒤에 늘린다
      if (e.aim) {
        const sec = AIM[e.type] ?? 1
        const left = Math.max(0, ENEMIES[e.type].interval - e.ready)
        tightenAim(e, 1 - left / sec)
        // 표적이 바로 쓰러지는 등 곧 끊기는 조준은 알리지 않는다. aimHold초를 버틴 순간 한 번 낸다
        const held = sec - left
        if (held >= AUDIO.aimHold && held - dt * fire < AUDIO.aimHold) playAt(BATTLE_AUDIO.aim, e.col, e)
      }
      if (attack.fire) {
        playAt(BATTLE_AUDIO.enemy[e.type], e.col)
        const dmg = enemyAttackDamage(e.type, e.wave)
        const { x, y } = e.view
        if (ENEMIES[e.type].splash > 0) {
          // 로켓은 예고한 자리로 날아간다. 피해는 tickRockets가 준다
          const at = e.aim ?? foe
          const p = ctx.board.toScreen(at.col, at.y)
          const lobbed = e.type === 'mortarteam' // 포탄은 위에서 떨어져 모래주머니가 막아 주지 못한다
          const sec = lobbed ? LOB.flight : ROCKET.flight
          const shown = { x, y, sec, ...(lobbed ? shellFx(ctx.scene, x, y, p.x, p.y) : { stop: rocket(ctx.scene, x, y, p.x, p.y, sec) }) }
          ctx.rockets.push({ col: at.col, y: at.y, left: sec, dmg, radius: ENEMIES[e.type].splash, over: lobbed, shown })
          muzzle(ctx.scene, x, y)
        } else if (e.type === 'dog' || e.type === 'dogPlus') damageAlly(ctx.scene, foe, dmg) // 물어뜯기는 엄폐를 무시한다
        else {
          damageAlly(ctx.scene, foe, absorb(ctx.covers, coverFor(sandbags(ctx.covers), e, foe, COVER.allyReach), dmg))
          muzzle(ctx.scene, x, y)
          if (e.type === 'marksman') snipeLine(ctx.scene, x, y, foe.view.x, foe.view.y)
          else bullet(ctx.scene, x, y, foe.view.x, foe.view.y, { side: 'enemy', kind: e.type === 'boss' ? 'heavy' : e.type === 'mgteam' ? 'mg' : 'rifle' })
        }
        if (e.type === 'mgteam') {
          e.lane = foe.col
          for (const a of ctx.allies) if (a.col === foe.col && a.combat.alive && !behindSandbag(sandbags(ctx.covers), a)) a.combat.pinned = PIN.sec
        }
        dropAim(e)
        if (!isHeavy(e.type)) playAct(e.view, artKey('enemy', e.type, 'act'), ENEMIES[e.type].interval) // 때리는 순간 1회. 보스는 공격 그림이 없어 건너뛴다(없는 키로 artKey가 던지는 것을 막는다)
      }
    } else {
      e.ready = 0
      e.target = null
      e.lane = null
      dropAim(e)
      moveMotion(e.view, ENEMIES[e.type].speed * walk, true)
      e.y += ENEMIES[e.type].speed * wireMult(ctx, e) * walk * dt
    }
    // 4(뒤로 옮김). 보스: 걸어서 배치 구역에 들어선 그 틱에 충격파(밀려나거나 기절 중에는 걷지 않으므로 여기서만 판정해도 같다)
    if (e.type === 'boss' && e.y >= BOSS.shockY) shockwave(ctx, e)
    // 8. 뷰 갱신, 방어선 도달
    place()
    if (e.y >= GRID.lineY) reached.push(e)
  }
  return reached
}

// 묻힌 지뢰: 같은 열 적 중심이 지뢰 칸 윗변에 닿으면 터져 그 칸과 위아래 blast칸의 같은 열 적 전부에게 피해
// 제설병에게 밀린 지 minePushSec 안인 적은 피해가 커진다(연계, combo_mine 기록). clock은 전투 시각(초)
// 사망 처리는 호출한 쪽 정리 단계가 한다
export function tickMines(ctx: { scene: Scene; board: Board; enemies: Enemy[]; clock: number; wave: number; mods: Mods; log: (ev: LogEvent) => void }): void {
  for (const m of ctx.board.mines()) {
    const live = ctx.enemies.filter((e) => e.col === m.col && e.hp > 0 && !e.gone && !isAir(e.type))
    if (!live.some((e) => mineTriggered(e.y, m.row))) continue
    playAt(BATTLE_AUDIO.mine, m.col)
    for (const e of live) {
      if (!inBlast(e.y, m.row)) continue
      const combo = pushMult(e.pushedAt, ctx.clock)
      if (combo > 1) {
        ctx.log({ e: 'combo_mine', wave: ctx.wave })
        comboText(ctx.scene, e.view.x, e.view.y - LAYOUT.cell / 2)
      }
      hurtEnemy(ctx.scene, e, mineDamage(e.type, m.anti, ctx.wave) * combo * (1 + ctx.mods.blast))
      if (m.stun) e.stun = Math.max(e.stun, SPECIALTIES.miner.B.stun)
    }
    ctx.board.detonate(m.col, m.row)
    const p = ctx.board.toScreen(m.col, GRID.mineTop + m.row + 0.5)
    explosion(ctx.scene, p.x, p.y)
    shake(ctx.scene, 'heavy')
    hitStop()
  }
}

// 트윈을 끊고 뷰를 없앤다. 두 번 불러도 안전하다
export function removeEnemy(e: Enemy): void {
  dropAim(e)
  if (!e.view.scene) return
  e.view.scene.tweens.killTweensOf(e.view)
  e.view.destroy()
}
