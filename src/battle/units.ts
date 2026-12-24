import { BlendModes, type Scene, type GameObjects } from 'phaser'
import { COMMAND, COVER, CRIT_MULT, DOWN, ENGINEER, MG, PIN, V2_FX, type Mods, ABILITY, BATTLE_AUDIO, COMBAT, CARDS, CARD_KEYS, ELITE, isElite, FX, RANK_VISUAL, SPECIALTIES, LAYOUT, NEW_CARDS, UI, type CardKey, type SoldierKey } from '../data'
import { playAt } from '../audio'
import { gunMult, topMult, isAir, activeBranches, behindSandbag, branchInterval, engineerReach, engineerRebuildSec, engineerRepair, engineerTarget, mgDamage, suppressAmount, coverFor, focusTarget, hunterTarget, downSec, orderMods, medicTreatment, medicReviveHp, medicUses, medicProtection, medicDamageMult, mortarRadius, mortarDelay, mortarShotOffsets, mortarTarget, mortarHits, antitankDamage, antitankStun, signalIntervalMult, attackRange, rifleDamage, sniperWidth, blowerTaunt, blowerVuln, cookHealing, allyDamageTaken, allyY, artKey, blowerCone, blowerRange, chemDamageMult, cookReach, dist, gasHits, interval, knockback, onRay, pickTarget, sniperDamage, stats, synergyTier, withinReach, type Chem, type Power } from '../rules'
import type { Wind } from '../stages'
import type { Board, Unit } from './board'
import { anticipateMotion, plateOf, downMotion, hitSprite, playAct, restoreMotion } from './art'
import { hurtEnemy, suppress, type Enemy, type Rocket } from './enemies'
import { tickElite, type EliteCtx } from './elites'
import { clank } from './vehicles'
import { deflect } from './foes'
import { absorb, blastCovers, rebuildCover, repairCover, rubble, sandbags, type Cover, type Covers } from './cover'
import { bullet, critText, lob, missile, scorch } from './fx-v2'
import { explosion, medicChannel, mortarWarning, reviveFlash, burst, dmgText, flame, healText, hitFlash, muzzle, shake, snipeLine, windWave } from './fx'

// 배치 카드의 전투 상태. Unit 객체가 키라 이동·교환은 상태가 따라간다
export type Combat = { hp: number; maxHp: number; alive: boolean; stun: number; cd: number; reviveUsed: number; protection: number; protectionMult: number; revived: boolean; downs: number; downLeft: number; hold: number; pinned: number }
// downs: 이번 웨이브에 쓰러진 횟수, downLeft: 스스로 돌아오기까지 남은 초, hold: 전원 엄폐로 사격을 멈춘 남은 초, pinned: 기관총조에 사격이 늦춰진 남은 초
// alive는 combat.alive의 사본(rules.engageTarget이 alive 필드를 읽는다). collectAllies가 매번 채운다
// taunt: 제설병은 살아 있는 동안 늘 도발 중이다(GDD §5.2)
export type Ally = { unit: Unit; combat: Combat; col: number; row: number; alive: boolean; y: number; taunt: boolean; tauntReach: number; view: GameObjects.Container }

// 이 판의 힘. 판을 시작할 때와 웨이브가 바뀔 때 BattleScene이 정한다. 전투와 정보창이 같은 값을 읽는다
let levels: (card: CardKey) => number = () => 1
let wave = 1
export function setPower(level: (card: CardKey) => number, at: number): void {
  levels = level
  wave = at
}
export const powerOf = (card: CardKey): Power => ({ level: levels(card), wave })
export const statsOf = (u: Unit) => stats(u.card, u.rank, u.spec, levels(u.card), wave)

const states = new WeakMap<Unit, Combat>()
const alliesByScene = new WeakMap<Scene, Ally[]>()
type Channel = { source: Unit; target: Unit; left: number; protect: number; protectionMult: number; hp: number; wave: number | undefined; mark: GameObjects.Line }
type Shell = { source: Unit; wave: number | undefined; launchLeft: number; col: number; y: number; left: number; radius: number; atk: number; vuln: number; mark: GameObjects.Ellipse }
// 날아가는 현궁. 표적을 따라가고, 닿기 전에 표적이 사라지면 빈 땅에 터진다
type Missile = { from: Ally; target: Enemy; wave: number | undefined; left: number; damage: number }
type Fuse = { left: number; go: () => void } // 정예가 던지거나 쏜 것이 닿는 순간
const actions = new WeakMap<Scene, { channels: Channel[]; shells: Shell[]; missiles: Missile[]; fuses: Fuse[] }>()

function actionsOf(scene: Scene) {
  let pending = actions.get(scene)
  if (!pending) {
    pending = { channels: [], shells: [], missiles: [], fuses: [] }
    actions.set(scene, pending)
    scene.events.once('shutdown', () => {
      clearAlliedActions(scene)
      actions.delete(scene)
      alliesByScene.delete(scene)
    })
  }
  return pending
}

// 정산·포기·씬 종료는 예약과 예고를 함께 버린다. 이미 발사한 탄은 발사자 사망에는 남는다.
export function clearAlliedActions(scene: Scene): void {
  const pending = actions.get(scene)
  if (!pending) return
  for (const action of [...pending.channels, ...pending.shells]) action.mark.destroy()
  pending.channels.length = 0
  pending.shells.length = 0
  pending.missiles.length = 0
  pending.fuses.length = 0
}

function combatOf(unit: Unit): Combat {
  let c = states.get(unit)
  if (!c) {
    // ponytail: 전투 중 합성하면 새 카드는 전체 HP로 시작
    const hp = statsOf(unit).hp
    c = { hp, maxHp: hp, alive: true, stun: 0, cd: 0, reviveUsed: 0, protection: 0, protectionMult: 1, revived: false, downs: 0, downLeft: 0, hold: 0, pinned: 0 }
    states.set(unit, c)
  }
  return c
}

export function collectAllies(board: Board): Ally[] {
  const allies = board.deployed().map((d) => {
    const combat = combatOf(d.unit)
    return { unit: d.unit, combat, col: d.col, row: d.row, alive: combat.alive, y: allyY(d.row), taunt: d.unit.card === 'blower' || d.unit.card === 'ugv', tauntReach: d.unit.card === 'ugv' ? ELITE.ugv.taunt : blowerTaunt(d.unit.spec), view: d.view }
  })
  const scene = allies[0]?.view.scene
  if (scene) alliesByScene.set(scene, allies)
  return allies
}

// 체력바: 카드 뷰마다 Graphics 하나를 재사용한다. 다친 카드만 보인다
function drawBar(ally: Ally): void {
  const { w, h, bg, ok, low, lowRatio } = UI.bar
  const y = UI.bar.y - ((ally.view.getData('lift') as number | undefined) ?? 0)
  let bar = ally.view.getData('bar') as GameObjects.Graphics | undefined
  if (!bar) {
    bar = ally.view.scene.add.graphics()
    plateOf(ally.view).add(bar)
    ally.view.setData('bar', bar)
  }
  const { hp, maxHp } = ally.combat
  bar.clear().setVisible(hp < maxHp)
  const ratio = hp / maxHp
  bar.fillStyle(bg).fillRect(-w / 2, y, w, h)
  bar.fillStyle(ratio <= lowRatio ? low : ok).fillRect(-w / 2, y, w * ratio, h)
}

// 이번 판의 작전 카드 효과. BattleScene이 씬 데이터에 넣는다
const modsOf = (scene: Scene): Mods => (scene.data.get('mods') as Mods | undefined) ?? orderMods([])

// 부상 카운트다운 숫자. 일어나면 지운다
function drawDown(ally: Ally): void {
  let label = ally.view.getData('downText') as GameObjects.Text | undefined
  if (ally.combat.alive) {
    label?.destroy()
    ally.view.setData('downText', undefined)
    return
  }
  const { text, unit, color, background, padding, fontPx, dy } = V2_FX.down
  const str = `${text} ${Math.ceil(ally.combat.downLeft)}${unit}`
  if (!label) {
    label = ally.view.scene.add.text(0, dy, str, { fontFamily: UI.text.fontFamily, fontSize: `${fontPx}px`, color, backgroundColor: background, padding }).setOrigin(0.5)
    plateOf(ally.view).add(label)
    ally.view.setData('downText', label)
  } else if (label.text !== str) label.setText(str)
}

// 사격이 늦춰진 동안 카드에 뜨는 글자. 한 번 만들고 켜고 끈다
function drawPinned(ally: Ally): void {
  const on = ally.combat.alive && ally.combat.pinned > 0
  let label = ally.view.getData('pinText') as GameObjects.Text | undefined
  if (!label) {
    if (!on) return
    const { text, color, fontPx, dy } = V2_FX.pinned
    label = ally.view.scene.add.text(0, dy, text, { fontFamily: UI.text.fontFamily, fontSize: `${fontPx}px`, color, backgroundColor: RANK_VISUAL.bubble.background }).setOrigin(0.5)
    plateOf(ally.view).add(label)
    ally.view.setData('pinText', label)
  }
  label.setVisible(on)
}

// 다시 일어난다(의무병 처치·스스로 복귀 공용)
function stand(scene: Scene, ally: Ally, hp: number): void {
  const c = ally.combat
  c.hp = Math.min(c.maxHp, hp)
  c.alive = true
  ally.alive = true
  c.stun = 0
  c.cd = 0
  c.revived = true
  restoreMotion(ally.view)
  ally.view.setAlpha(1)
  drawBar(ally)
  drawDown(ally)
  reviveFlash(scene, ally.view.x, ally.view.y, LAYOUT.cell - UI.card.inset * 2, LAYOUT.cell - UI.card.inset * 2)
  healText(scene, ally.view.x, ally.view.y, c.hp)
}

// 전원 엄폐: 잠시 사격을 멈추고 피해를 크게 줄인다. 의무병 보호와 같은 자리를 쓴다
export function hunker(allies: Ally[]): void {
  for (const a of allies) {
    if (!a.combat.alive) continue
    a.combat.hold = COMMAND.coverHold
    a.combat.protection = Math.max(a.combat.protection, COMMAND.coverSec)
    a.combat.protectionMult = COMMAND.coverMult
  }
}

// 도발 고리: 제설병 카드 발밑 금색 가산 고리가 천천히 맥동한다. 전투 중에만 있고 endWave가 지운다
function ensureRing(ally: Ally): void {
  if (ally.view.getData('ring')) return
  const { y, w, h, lineW, color, alpha, scale, ms } = FX.taunt
  const ring = ally.view.scene.add.ellipse(0, y, w, h).setStrokeStyle(lineW, color, alpha).setBlendMode(BlendModes.ADD)
  ally.view.add(ring)
  ally.view.setData('ring', ring)
  ally.view.scene.tweens.add({ targets: ring, scale, alpha: 0, duration: ms, yoyo: true, repeat: -1 })
}

// 살아 있는 화학병만(쓰러진 화학병은 면역·제독·버프에서 빠진다)
export function chemsOf(allies: Ally[]): Chem[] {
  return allies.filter((a) => a.unit.card === 'chem' && a.combat.alive).map((a) => ({ col: a.col, row: a.row, rank: a.unit.rank, spec: a.unit.spec }))
}

// 쓰러졌으면 true. quiet이면 번쩍임·숫자를 건너뛴다(매 틱 가스 피해용)
export function damageAlly(scene: Scene, ally: Ally, base: number, quiet = false): boolean {
  const c = ally.combat
  if (!c.alive) return false
  const medics = (alliesByScene.get(scene) ?? []).filter((a) => a.unit !== ally.unit && a.unit.card === 'medic').map((a) => ({ col: a.col, row: a.row, rank: a.unit.rank, spec: a.unit.spec, alive: a.combat.alive }))
  const dmg = allyDamageTaken(base, ally.unit.card, ally.unit.spec, medicDamageMult(medics, ally.col, ally.row), c.protection > 0 ? c.protectionMult : 1)
  c.hp -= dmg
  if (!quiet) {
    if (dmg > 0) playAt(BATTLE_AUDIO.hit, ally.col)
    if (!hitSprite(ally.view)) hitFlash(scene, ally.view.x, ally.view.y, LAYOUT.cell - UI.card.inset * 2, LAYOUT.cell - UI.card.inset * 2)
    dmgText(scene, ally.view.x, ally.view.y, dmg)
    clank(ally.view, ally.unit.card, c.hp > 0)
  }
  if (c.hp <= 0) {
    playAt(BATTLE_AUDIO.down, ally.col)
    c.hp = 0
    c.alive = false
    ally.alive = false
    const pending = actions.get(scene)
    if (pending) pending.channels = pending.channels.filter((channel) => {
      if (channel.source !== ally.unit) return true
      channel.mark.destroy()
      return false
    })
    if (!downMotion(ally.view, true)) ally.view.setAlpha(UI.fx.fallenAlpha)
    c.downs += 1
    c.downLeft = downSec(c.downs, ally.unit.card !== 'ugv' && medics.some((m) => m.alive && withinReach(m.col - ally.col, m.row - ally.row, CARDS.medic.range)), modsOf(scene), branchesOf(alliesByScene.get(scene) ?? []))
    drawDown(ally)
  }
  drawBar(ally)
  return !c.alive
}

// 웨이브 시작: 살아 있는 취사병마다 자기를 뺀 인접 아군의 최대 HP를 올린다
export function startWave(allies: Ally[], mods: Mods = orderMods([])): void {
  const scene = allies[0]?.view.scene
  if (scene) clearAlliedActions(scene)
  for (const a of allies) {
    a.combat.reviveUsed = 0
    a.combat.protection = 0
    a.combat.protectionMult = 1
    a.combat.revived = false
    a.combat.downs = 0
    a.combat.hold = 0
    a.combat.pinned = 0
    a.combat.maxHp = statsOf(a.unit).hp * (1 + mods.maxHp)
    a.combat.hp = a.combat.maxHp
    drawBar(a)
  }
  for (const cook of allies) {
    if (cook.unit.card !== 'cook' || !cook.combat.alive) continue
    for (const a of allies) {
      if (a === cook || a.unit.card === 'ugv' || !withinReach(a.col - cook.col, a.row - cook.row, CARDS.cook.range)) continue
      // ponytail: 인접 취사병 중복은 효과 한 번(add가 아니라 set)
      a.combat.maxHp = statsOf(a.unit).hp * (1 + mods.maxHp) * (1 + ABILITY.cookBuff)
      a.combat.hp = a.combat.maxHp
      drawBar(a)
    }
  }
}

// 웨이브 끝: 모두 전체 HP로 일어난다(LOOP-03)
export function endWave(allies: Ally[]): void {
  const scene = allies[0]?.view.scene
  if (scene) clearAlliedActions(scene)
  for (const a of allies) {
    const c = a.combat
    c.maxHp = statsOf(a.unit).hp
    c.hp = c.maxHp
    c.alive = true
    a.alive = true
    c.stun = 0
    c.cd = 0
    c.reviveUsed = 0
    c.protection = 0
    c.protectionMult = 1
    c.revived = false
    c.downs = 0
    c.hold = 0
    c.pinned = 0
    drawPinned(a)
    drawDown(a)
    restoreMotion(a.view)
    a.view.setAlpha(1)
    const ring = a.view.getData('ring') as GameObjects.Ellipse | undefined
    if (ring) a.view.scene.tweens.killTweensOf(ring) // 맥동 트윈을 끊고 지운다
    ring?.destroy()
    a.view.setData('ring', undefined)
    drawBar(a)
  }
}

// 배치 구역 인원(쓰러졌든 아니든, 계급 무관). 시너지 기준(GDD §5.4). 정예는 세지 않는다
export function synergyCounts(allies: Ally[]): Record<SoldierKey, number> {
  const counts = Object.fromEntries(CARD_KEYS.map((k) => [k, 0])) as Record<SoldierKey, number>
  for (const { unit: { card } } of allies) if (!isElite(card)) counts[card] += 1
  return counts
}

// 켜진 병과 연계. 쓰러진 아군도 배치된 것으로 친다
export const branchesOf = (allies: Ally[]) => activeBranches(allies.map((a) => a.unit.card))

// 아군 한 틱. allies는 이번 틱에 한 번 모은 배열(ally.alive는 사본이라 combat.alive를 읽는다)
export function tickAllies(ctx: { charge?: Enemy | null; scene: Scene; board: Board; enemies: Enemy[]; allies: Ally[]; defcon1: boolean; gas: number[][]; clock: number; wave?: number; covers: Covers; focus: Enemy | null; mods: Mods; rand: () => number; wind: Wind; rockets: Rocket[]; strike: EliteCtx['strike'] }, dt: number): void {
  const { scene, allies, covers, focus, mods } = ctx
  const enemies = ctx.enemies.filter((e) => !e.hidden) // 숨은 침투조는 겨누지 못한다
  const ground = enemies.filter((e) => !isAir(e.type)) // 박격포와 대전차탄은 하늘의 적에게 닿지 않는다
  const counts = synergyCounts(allies)
  const branches = branchesOf(allies)
  const chems = chemsOf(allies)
  const signals = allies.filter((a) => a.unit.card === 'signal').map((a) => ({ col: a.col, row: a.row, rank: a.unit.rank, spec: a.unit.spec, alive: a.combat.alive }))
  const pending = actionsOf(scene)
  for (const a of allies) {
    a.combat.protection = Math.max(0, a.combat.protection - dt)
    a.combat.pinned = Math.max(0, a.combat.pinned - dt)
    drawPinned(a)
  }
  // 부상: 시간이 지나면 스스로 돌아온다. 의무병이 처치하면 더 빠르다
  for (const a of allies) {
    if (a.combat.alive) continue
    a.combat.downLeft -= dt
    if (a.combat.downLeft <= 0) stand(scene, a, a.combat.maxHp * (DOWN.hpRatio + mods.downHp))
    else drawDown(a)
  }
  // 집중 사격 표적이 사거리 안이면 먼저 고른다
  const seek = (a: Ally, range: number): Enemy | null => focusTarget(a, enemies, range, focus)
  // 직사 한 발: 작전 카드·집중 사격·치명타를 곱하고, 잔해에 막히고, 제압을 쌓는다
  const shoot = (a: Ally, e: Enemy, base: number, o: { crit?: boolean; small?: boolean; block?: boolean; above?: boolean }) => {
    const plate = o.above ? topMult(e.type) : gunMult(a.unit.card, e.type, a.col === e.col)
    let dmg = base * (1 + (o.small ? mods.smallArms : 0) + (a.row === LAYOUT.deployRows - 1 ? mods.backRow : 0)) * plate
    if (e.type === 'tank' && plate < 1) deflect(scene, e, ctx.clock)
    if (e === focus) dmg *= COMMAND.focusMult
    if (e.supp.left > 0) dmg *= 1 + mods.suppressedDmg
    const crit = !!o.crit && mods.crit > 0 && ctx.rand() < mods.crit
    if (crit) dmg *= CRIT_MULT
    if (o.block) dmg = absorb(covers, coverFor(rubble(covers), a, e, COVER.rubbleReach), dmg)
    hurtEnemy(scene, e, dmg, a.unit)
    if (crit) critText(scene, e.view.x, e.view.y, dmg)
    const { card, rank, spec } = a.unit
    const o2 = { spec, behind: behindSandbag(sandbags(covers), a), mods, branches }
    suppress(scene, e, suppressAmount(card, { ...o2, focused: e === focus }), card)
    if (card === 'mg' && rank >= ABILITY.corporal) for (const n of enemies) if (n !== e && dist(n, e) <= MG.splashRadius) suppress(scene, n, suppressAmount(card, o2) * MG.splashShare, card)
  }
  // 처치 예약은 대상 하나당 하나. 재배치·합성으로 참조가 사라지거나 거리가 벌어져도 취소한다.
  pending.channels = pending.channels.filter((channel) => {
    const source = allies.find((a) => a.unit === channel.source)
    const target = allies.find((a) => a.unit === channel.target)
    if (!source?.combat.alive || !target || target.combat.alive || channel.wave !== ctx.wave || !withinReach(source.col - target.col, source.row - target.row, CARDS.medic.range)) {
      channel.mark.destroy()
      return false
    }
    channel.mark.setTo(source.view.x, source.view.y, target.view.x, target.view.y)
    if (source.combat.stun > 0) return true
    channel.left -= dt
    if (channel.left > COMBAT.tieEps) return true
    stand(scene, target, channel.hp)
    target.combat.protection = channel.protect
    target.combat.protectionMult = channel.protectionMult
    source.combat.reviveUsed += 1
    playAt(BATTLE_AUDIO.attack.medic, target.col)
    channel.mark.destroy()
    return false
  })
  // 포탄은 고정 좌표에 떨어진다. 시간은 Scene이 준 게임 dt만 쓴다.
  pending.shells = pending.shells.filter((shell) => {
    if (shell.wave !== ctx.wave) {
      shell.mark.destroy()
      return false
    }
    if (shell.launchLeft > 0) {
      shell.launchLeft -= dt
      if (shell.launchLeft <= COMBAT.tieEps) {
        shell.launchLeft = 0
        shell.mark.setVisible(true)
        const source = allies.find((a) => a.unit === shell.source && a.combat.alive)
        if (source) {
          playAt(BATTLE_AUDIO.attack.mortar, source.col)
          lob(scene, source.view.x, source.view.y, shell.mark.x, shell.mark.y, shell.left, 'shell', source.unit.rank)
          muzzle(scene, source.view.x, source.view.y - UI.fx.muzzleDy, source.unit.rank)
          playAct(source.view, artKey('ally', 'mortar', 'attack'), mortarDelay(source.unit.rank))
        }
      }
    }
    shell.left -= dt
    if (shell.left > COMBAT.tieEps) return true
    playAt(BATTLE_AUDIO.explosion, shell.col)
    for (const e of mortarHits(shell, ctx.enemies.filter((o) => !isAir(o.type)), shell.radius)) {
      hurtEnemy(scene, e, shell.atk * (1 + mods.blast), shell.source)
      if (shell.vuln > 0) e.vuln = Math.max(e.vuln, shell.vuln)
    }
    blastCovers(covers, shell, shell.radius, shell.atk)
    explosion(scene, shell.mark.x, shell.mark.y)
    scorch(scene, shell.mark.x, shell.mark.y, shell.radius * LAYOUT.cell)
    shake(scene, 'light')
    shell.mark.destroy()
    return false
  })
  // 현궁도 게임 dt로 날아간다. 위에서 내리꽂으므로 엄폐물과 앞줄의 적에 막히지 않는다
  pending.missiles = pending.missiles.filter((m) => {
    if (m.wave !== ctx.wave) return false
    m.left -= dt
    if (m.left > COMBAT.tieEps) return true
    const { target } = m
    playAt(BATTLE_AUDIO.explosion, target.col)
    explosion(scene, target.view.x, target.view.y)
    shake(scene, 'light')
    if (target.hp > 0 && !target.gone) {
      shoot(m.from, target, m.damage, {})
      target.stun = Math.max(target.stun, antitankStun(m.from.unit.rank))
    }
    return false
  })
  pending.fuses = pending.fuses.filter((f) => {
    f.left -= dt
    if (f.left > COMBAT.tieEps) return true
    f.go()
    return false
  })
  const elite: EliteCtx = { scene, board: ctx.board, enemies, focus, shoot, rockets: ctx.rockets, strike: ctx.strike, later: (left, go) => { pending.fuses.push({ left, go }) } }
  const busy = new Set<Cover>() // 이번 틱에 공병이 다시 세우고 있는 모래주머니
  for (const a of allies) {
    const c = a.combat
    if (a.taunt && c.alive) ensureRing(a)
    if (!c.alive) continue
    if (c.stun > 0) {
      c.stun -= dt
      continue
    }
    c.cd = Math.max(0, c.cd - dt)
    const { card, rank, spec } = a.unit
    const covered = mods.coverHaste > 0 && behindSandbag(sandbags(covers), a)
    const iv = branchInterval(card, branches) * (c.pinned > 0 ? PIN.mult : 1) * (1 / (1 + mods.haste + (covered ? mods.coverHaste : 0))) * interval(card, rank, isElite(card) ? 0 : counts[card], ctx.defcon1, gasHits(ctx.gas, chems, a.col, a.row), spec, signalIntervalMult(signals, a.col, a.row)) / (CARDS[card].atk > 0 ? ctx.wind.fire : 1) // 눈보라는 치료·수리를 늦추지 않는다
    anticipateMotion(a.view, c.cd, iv)
    // 전원 엄폐 중에는 쏘는 병과만 멈춘다(치료는 계속)
    if (c.hold > 0) {
      c.hold -= dt
      if (CARDS[card].atk > 0) continue
    }
    if (isElite(card)) {
      tickElite(elite, a, iv, statsOf(a.unit).atk * chemDamageMult(chems, a.col, a.row), dt)
      continue
    }
    // 공병: 부서진 것은 쉬지 않고 다시 세우고, 상한 것은 간격마다 고친다
    const bag = card === 'engineer' ? engineerTarget(sandbags(covers), a, engineerReach(rank), busy) : null
    if (bag && bag.hp <= 0) {
      busy.add(bag)
      if (rebuildCover(bag, dt, engineerRebuildSec(spec), ENGINEER.rebuildHp)) {
        playAt(BATTLE_AUDIO.attack.engineer, bag.col)
        burst(scene, 'dustRing', bag.view.x, bag.view.y)
        healText(scene, bag.view.x, bag.view.y, bag.hp)
      }
    }
    if (c.cd > 0) continue
    const mx = a.view.x
    const my = a.view.y - UI.fx.muzzleDy
    // T-147 전원 돌격: 적 초소만 남으면 사거리가 닿지 않는 병사도 초소를 쏜다
    if (ctx.charge && CARDS[card].atk > 0 && dist(a, ctx.charge) > (card === 'blower' ? blowerRange(counts.blower) : attackRange(card, spec))) {
      playAt(BATTLE_AUDIO.attack[card as SoldierKey] ?? BATTLE_AUDIO.attack.rifle, a.col)
      playAct(a.view, artKey('ally', card, 'attack'), iv)
      muzzle(scene, mx, my, rank)
      bullet(scene, mx, my, ctx.charge.view.x, ctx.charge.view.y, { side: 'ally', kind: card === 'antitank' || card === 'mortar' ? 'heavy' : 'rifle', rank })
      shoot(a, ctx.charge, statsOf(a.unit).atk * chemDamageMult(chems, a.col, a.row), {})
      c.cd = iv
      continue
    }
    const act = () => playAct(a.view, artKey('ally', card, 'attack'), iv) // 공격하는 순간 1회 재생
    switch (a.unit.card) {
      case 'medic': {
        if (c.reviveUsed >= medicUses(rank) || pending.channels.some((channel) => channel.source === a.unit)) break
        const target = allies.filter((b) => b.unit !== a.unit && b.unit.card !== 'ugv' && !b.combat.alive && withinReach(b.col - a.col, b.row - a.row, CARDS.medic.range) && !pending.channels.some((channel) => channel.target === b.unit))
          .sort((p, q) => p.row - q.row || p.col - q.col)[0]
        if (!target) break
        const protection = medicProtection(rank)
        pending.channels.push({ source: a.unit, target: target.unit, left: medicTreatment(counts.medic, spec), hp: medicReviveHp(target.combat.maxHp, spec), protect: protection.sec, protectionMult: protection.mult, wave: ctx.wave, mark: medicChannel(scene, a.view.x, a.view.y, target.view.x, target.view.y) })
        act()
        break
      }
      case 'signal':
        break
      case 'engineer':
        if (!bag) {
          const car = allies.find((b) => b.unit.card === 'ugv' && b.combat.alive && b.combat.hp < b.combat.maxHp && withinReach(b.col - a.col, b.row - a.row, engineerReach(rank))) // 고칠 모래주머니가 없으면 무인전투차를 고친다
          if (!car) break
          car.combat.hp = Math.min(car.combat.maxHp, car.combat.hp + engineerRepair(rank, spec))
          drawBar(car)
          act()
          playAt(BATTLE_AUDIO.attack.engineer, car.col)
          burst(scene, 'spark', car.view.x, car.view.y)
          healText(scene, car.view.x, car.view.y, engineerRepair(rank, spec))
          c.cd = iv
          break
        }
        act()
        burst(scene, 'dust', bag.view.x, bag.view.y)
        c.cd = iv
        if (busy.has(bag)) break
        playAt(BATTLE_AUDIO.attack.engineer, bag.col)
        healText(scene, bag.view.x, bag.view.y, repairCover(bag, engineerRepair(rank, spec)))
        break
      case 'mortar': {
        const target = mortarTarget(a, ground)
        if (!target) break
        const point = { col: target.col, y: target.y }
        const radius = mortarRadius(rank, spec)
        const screen = ctx.board.toScreen(point.col, point.y)
        for (const offset of mortarShotOffsets(rank)) pending.shells.push({ source: a.unit, wave: ctx.wave, launchLeft: offset, ...point, left: mortarDelay(rank) + offset, radius, atk: statsOf(a.unit).atk, vuln: spec === 'B' ? SPECIALTIES.mortar.B.vulnSec : 0, mark: mortarWarning(scene, screen.x, screen.y, radius).setVisible(offset === 0) })
        playAt(BATTLE_AUDIO.attack.mortar, a.col)
        muzzle(scene, mx, my, rank)
        act()
        c.cd = iv
        break
      }
      case 'antitank': {
        const first = hunterTarget('antitank', rank, a, ground, focus)
        if (!first) break
        playAt(BATTLE_AUDIO.attack.antitank, a.col)
        const damage = antitankDamage(statsOf(a.unit).atk * chemDamageMult(chems, a.col, a.row), first.type, counts.antitank, spec, rank)
        muzzle(scene, mx, my, rank)
        if (rank >= NEW_CARDS.antitank.missileRank) {
          pending.missiles.push({ from: a, target: first, wave: ctx.wave, left: NEW_CARDS.antitank.flight, damage })
          missile(scene, mx, my, first.view.x, first.view.y, NEW_CARDS.antitank.flight)
        } else {
          shoot(a, first, damage, {}) // 대전차탄은 잔해를 뚫는다
          first.stun = Math.max(first.stun, antitankStun(rank))
          burst(scene, 'spark', first.view.x, first.view.y)
          bullet(scene, mx, my, first.view.x, first.view.y, { side: 'ally', kind: 'heavy', rank })
        }
        act()
        c.cd = iv
        break
      }
      case 'rifle':
      case 'mg':
      case 'miner':
      case 'chem': {
        const target = seek(a, attackRange(card, spec))
        if (!target) break
        playAt(BATTLE_AUDIO.attack[a.unit.card], a.col)
        const atk = statsOf(a.unit).atk * chemDamageMult(chems, a.col, a.row)
        const shots = card === 'rifle' && rank >= ABILITY.corporal ? ABILITY.burstCount : 1
        muzzle(scene, mx, my, rank)
        act()
        // ponytail: 점사 피해를 한 틱에 적용, 연출만 시차
        for (let i = 0; i < shots; i++) {
          if (target.hp <= 0) break
          shoot(a, target, card === 'rifle' ? rifleDamage(atk, dist(a, target), spec) : card === 'mg' ? mgDamage(atk, rank, target.supp.left > 0) : atk, { crit: true, small: true, block: true })
          if (card === 'chem' && spec === 'B' && target.hp > 0) target.poison = SPECIALTIES.chem.B.poisonSec
          bullet(scene, mx, my, target.view.x, target.view.y, { side: 'ally', kind: card === 'mg' ? 'mg' : 'rifle', delaySec: i * ABILITY.burstGap, rank })
        }
        c.cd = iv
        break
      }
      case 'sniper': {
        // 지휘관을 먼저, 없으면 가장 가까운 적을 향해 쏘고, 그 사선(폭 pierceWidth) 위 뒤쪽 적을 가까운 순으로 관통한다
        const first = hunterTarget('sniper', rank, a, enemies, focus)
        if (!first) break
        playAt(BATTLE_AUDIO.attack.sniper, a.col)
        const behind = enemies
          .filter((e) => e !== first && e.hp > 0 && !e.gone && onRay(a, first, e, sniperWidth(spec)))
          .sort((p, q) => dist(a, p) - dist(a, q))
        const targets = [first, ...behind]
        const tier = synergyTier('sniper', counts.sniper)
        const atk = statsOf(a.unit).atk * chemDamageMult(chems, a.col, a.row)
        targets.forEach((e, k) => {
          const dmg = sniperDamage(atk, k, rank, tier, spec)
          if (dmg <= 0) return
          shoot(a, e, dmg, { crit: true }) // 저격은 잔해에 막히지 않는다
          burst(scene, 'spark', e.view.x, e.view.y) // 관통한 적마다 불꽃
        })
        act()
        if (rank >= ABILITY.sergeant) first.stun = Math.max(first.stun, ABILITY.sniperStun)
        const last = targets[targets.length - 1] as Enemy
        snipeLine(scene, a.view.x, my, last.view.x, last.view.y, rank)
        shake(scene, 'light')
        c.cd = iv
        break
      }
      case 'blower': {
        // 부채꼴: 안의 적 전부 피해 + 취약. 아직 안 밀린 적만 민다(적마다 1회)
        const targets = blowerCone(a, enemies, blowerRange(counts.blower))
        if (targets.length === 0) break
        playAt(BATTLE_AUDIO.attack.blower, a.col)
        const atk = statsOf(a.unit).atk
        for (const e of targets) {
          if (!e.knocked) {
            e.knocked = true
            e.knockLeft += knockback(e.type, rank, counts.blower, spec)
            e.ready = 0
            e.pushedAt = ctx.clock
            burst(scene, 'dustTail', e.view.x, e.view.y) // 밀린 적 뒤로 먼지 꼬리
            // 화상은 중첩 없이 갱신(대입)
            if (rank >= ABILITY.corporal) {
              e.burn = ABILITY.burnSec
              flame(scene, e.view.x, e.view.y)
            }
          }
          hurtEnemy(scene, e, atk, a.unit) // 취약은 이 피해 뒤에 건다(첫 타는 부풀리지 않는다)
          e.vuln = Math.max(e.vuln, blowerVuln(spec))
        }
        act()
        windWave(scene, a.view.x, my, ctx.board.toScreen(a.col, 0).y, rank >= ABILITY.corporal, rank)
        c.cd = iv
        break
      }
      case 'cook': {
        const reach = cookReach(rank, counts.cook)
        let acted = false
        // HP 비율 순으로 기본 1명, 상병 2명, 취사병 시너지면 전원을 치료한다.
        const hurt = allies
          .filter((b) => b !== a && b.unit.card !== 'ugv' && b.combat.alive && b.combat.hp < b.combat.maxHp && withinReach(b.col - a.col, b.row - a.row, reach))
          .map((b) => ({ b, hp: b.combat.hp, maxHp: b.combat.maxHp, taunt: b.taunt, alive: b.combat.alive }))
        for (const { target: { b }, amount } of cookHealing(hurt, rank, counts.cook, spec)) {
          b.combat.hp = Math.min(b.combat.maxHp, b.combat.hp + amount)
          drawBar(b)
          healText(scene, b.view.x, b.view.y, amount)
          acted = true
        }
        if (acted) {
          playAt(BATTLE_AUDIO.attack.cook, a.col)
          act()
          c.cd = iv
        }
        break
      }
      default:
        break
    }
  }
}
