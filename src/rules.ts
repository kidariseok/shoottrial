// 순수 계산. phaser·DOM·debug를 import하지 않는다(vitest가 node에서 돌린다). 수치는 data.ts에서만 읽는다.
import { ENEMY_GUIDE, SCOUT, COACH, TRAINING,
  ABILITY,
  ART,
  BATTLE,
  BRANCHES,
  BRANCH_FX,
  BRANCH_MIN,
  FX,
  type Branch,
  CARDS,
  CARD_KEYS,
  ELITE,
  isElite,
  COMBAT,
  ECONOMY,
  ENEMIES,
  ENEMY_COMBAT,
  GAS,
  GRID,
  LAYOUT,
  LOG,
  MINES,
  NEW_CARDS,
  SUPPORT,
  RANKS,
  SYNERGY,
  SPECIALTIES,
  SPECIALTY_RULES,
  type Specialty,
  SYN_FX,
  UNLOCK,
  UI,
  type CardKey,
  type SoldierKey,
  type EnemyType,
  AIM,
  COMMAND,
  COMMANDER,
  COVER,
  DOWN,
  ENGINEER,
  MG,
  MOD_KEYS,
  ORDERS,
  PIN,
  ROCKET,
  SAPPER,
  SUPPRESS,
  type Mods,
  ENEMY_KEYS, AIR, HEAVY, HIDE, POST, TANK,
} from './data'
import { levelMult } from './career'
import { FRONT_UNLOCKS } from './data-career'
import { BLIZZARD, STAGE1, WAVES, type Leg, type StageDef, type WaveDef, type Wind } from './stages'

export type Unit = { card: CardKey; rank: number; spec?: Specialty; copies?: number } // copies: 겹친 장수. 없으면 그 계급이 되는 데 드는 장수로 본다
export type Cell = { x: number; y: number; free: boolean }
export type Outcome = 'move' | 'merge' | 'swap'

// 계급을 1..max로 고정한다
const clampRank = (rank: number) => Math.min(RANKS.max, Math.max(1, rank))

// 겹친 장수(V2-DESIGN §6.6). 계급은 장수로만 정해진다
export const copiesOf = (u: Unit): number => u.copies ?? RANKS.copies[clampRank(u.rank) - 1] ?? 1
export const rankOf = (copies: number): number => clampRank(RANKS.copies.filter((n) => copies >= n).length)
// 다음 계급까지 남은 장수. 병장이면 0
export const copiesLeft = (u: Unit): number => (u.rank >= RANKS.max ? 0 : Math.max(0, (RANKS.copies[u.rank] ?? 0) - copiesOf(u)))
// 겹친 뒤 다음 계급까지를 알리는 말. 끌어다 놓을 때, 겹친 순간, 카드 정보가 함께 쓴다
export function stackText(copies: number): string {
  const rank = rankOf(copies)
  return rank >= RANKS.max ? UI.text.stackDone : `${RANKS.names[rank]}까지 ${(RANKS.copies[rank] ?? 0) - copies}장`
}

// 같은 보직이면 계급이 달라도 겹치고 장수를 더한다. 병장은 겹치지 않는다(null)
export function merge(a: Unit, b: Unit): { copies: number; rank: number } | null {
  if (a.card !== b.card || a.rank >= RANKS.max || b.rank >= RANKS.max) return null
  const copies = copiesOf(a) + copiesOf(b)
  return { copies, rank: rankOf(copies) }
}

// 그 판의 병과 레벨과 지금 웨이브. 레벨은 판을 시작할 때 정해져 바뀌지 않는다
export type Power = { level: number; wave: number }
export const BASE_POWER: Power = { level: 1, wave: 1 }
// 이등병 수치 x 1.5^(계급-1) x 병과 레벨. 진급하지 않는 정예는 대신 웨이브마다 세진다. 반올림하지 않는다. 레벨은 여기서만 곱한다
export function stats(card: CardKey, rank: number, spec?: Specialty, level = 1, wave = 1): { hp: number; atk: number } {
  const m = RANKS.mult ** (clampRank(rank) - 1) * levelMult(level) * (isElite(card) ? 1 + ELITE.perWave * (wave - 1) : 1)
  return { hp: CARDS[card].hp * m * (card === 'blower' && spec === 'A' ? SPECIALTIES.blower.A.hp : 1), atk: CARDS[card].atk * m }
}

// 켜진 시너지 단계 수
export function synergyTier(card: CardKey, count: number): number {
  return isElite(card) ? 0 : SYNERGY[card].filter((n) => count >= n).length
}

// 배치 구역 인원 수(계급 무관)로 보직별 시너지 집계. 1명 이상인 보직만
export function synergies(boardCards: CardKey[]): { card: CardKey; count: number; on: boolean }[] {
  return CARD_KEYS.map((card) => ({ card, count: boardCards.filter((c) => c === card).length }))
    .filter((s) => s.count > 0)
    .map((s) => ({ ...s, on: synergyTier(s.card, s.count) > 0 }))
}

// 준비 단계 수입
export function income({ supply, flag, early }: { supply: number; flag: boolean; early: boolean }): number {
  const interest = Math.min(ECONOMY.interestMax, Math.floor(supply / ECONOMY.interestStep))
  return ECONOMY.baseIncome + interest + (flag ? ECONOMY.flagBonus : 0) + (early ? ECONOMY.earlyBonus : 0)
}

export function waveHp(baseHp: number, wave: number): number {
  return baseHp * (1 + ECONOMY.waveHpGrowth * (wave - 1))
}

// rand를 칸 순서대로 한 번씩 부른다(시드 재현)
export function rollShop(unlocked: CardKey[], rand: () => number): CardKey[] {
  if (unlocked.length === 0) return []
  return Array.from({ length: ECONOMY.shopSize }, () => unlocked[Math.floor(rand() * unlocked.length)] as CardKey)
}

export function sellValue(u: Unit): number {
  return CARDS[u.card].cost * copiesOf(u)
}

// 놓은 점에서 가장 가까운 빈 칸의 인덱스. 거리가 같으면 앞 인덱스
export function nearestEmpty(cells: Cell[], x: number, y: number): number | null {
  let best: number | null = null
  let bestD = Infinity
  cells.forEach((c, i) => {
    const d = (c.x - x) ** 2 + (c.y - y) ** 2
    if (c.free && d < bestD) {
      best = i
      bestD = d
    }
  })
  return best
}

export function dropOutcome(dragged: Unit, target: Unit | null): Outcome {
  if (!target) return 'move'
  return merge(dragged, target) !== null ? 'merge' : 'swap'
}

export type SpawnEvent = { t: number; col: number; type: EnemyType }

// 정찰 보고: 줄마다 그 줄로 나오는 적의 수와 그중 가장 위험한 종류(SCOUT.danger). 없으면 null. 군견이 나중에 옮기는 줄은 세지 않는다
export function scoutLanes(plan: readonly SpawnEvent[]): { type: EnemyType | null; n: number }[] {
  return Array.from({ length: LAYOUT.cols }, (_, col) => {
    const here = plan.filter((e) => e.col === col).map((e) => e.type)
    return { type: SCOUT.danger.find((k) => here.includes(k)) ?? null, n: here.length }
  })
}

// 웨이브 출현 계획. wave는 1부터. rand 호출 순서(섞기 -> 항목별 열)가 곧 시드 재현성이다
export function spawnPlan(wave: number, rand: () => number, defcon1: boolean, waves = WAVES): SpawnEvent[] {
  const def = waves[wave - 1]
  if (!def) return []
  // (1) 단발 목록: 보병, 군견, 강화 군견, RPG병 순으로 이어 붙인다
  const singles: EnemyType[] = [
    ...Array<EnemyType>(def.infantry).fill('infantry'),
    ...Array<EnemyType>(def.dog).fill('dog'),
    ...Array<EnemyType>(def.dogPlus).fill('dogPlus'),
    ...Array<EnemyType>(def.rpg).fill('rpg'),
    ...Array<EnemyType>(def.assault).fill('assault'),
    ...Array<EnemyType>(def.shield).fill('shield'),
    ...Array<EnemyType>(def.marksman).fill('marksman'),
    ...Array<EnemyType>(def.mgteam).fill('mgteam'),
    ...Array<EnemyType>(def.sapper).fill('sapper'),
    ...Array<EnemyType>(def.commander).fill('commander'),
    ...Array<EnemyType>(def.drone).fill('drone'),
    ...Array<EnemyType>(def.infiltrator).fill('infiltrator'),
    ...Array<EnemyType>(def.mortarteam).fill('mortarteam'), // T-145 적은 늘 뒤에 붙인다: 없는 웨이브는 뽑는 순서가 그대로다
  ]
  // (2) Fisher-Yates로 섞는다
  for (let i = singles.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = singles[i] as EnemyType
    singles[i] = singles[j] as EnemyType
    singles[j] = tmp
  }
  // (3) 종대·보스를 단발 사이에 끼운다(같은 자리에서는 종대가 먼저)
  const n = singles.length
  const slot = (total: number, k: number) => Math.floor((n * k) / (total + 1))
  const items: { type: EnemyType; convoy: boolean }[] = []
  for (let i = 0; i <= n; i++) {
    for (let k = 1; k <= def.convoys; k++) if (slot(def.convoys, k) === i) items.push({ type: 'infantry', convoy: true })
    for (const type of HEAVY) for (let k = 1; k <= def[type]; k++) if (slot(def[type], k) === i) items.push({ type, convoy: false })
    if (i < n) items.push({ type: singles[i] as EnemyType, convoy: false })
  }
  // (4) 항목마다 열을 한 번 뽑고(종대는 전체가 한 열), (5) 시각을 gap 간격으로 놓는다
  const gap = STAGE1.spawnGap * (defcon1 ? BATTLE.defcon1SpawnGap : 1)
  const out: SpawnEvent[] = []
  let t = 0
  for (const it of items) {
    const col = Math.floor(rand() * LAYOUT.cols)
    if (it.convoy) {
      for (let m = 0; m < STAGE1.convoySize; m++) out.push({ t: t + m * STAGE1.convoyGap, col, type: it.type })
      t += (STAGE1.convoySize - 1) * STAGE1.convoyGap + gap
    } else {
      out.push({ t, col, type: it.type })
      t += gap
    }
  }
  // 적 초소는 난수를 쓰지 않고 맨 앞에 붙인다: 웨이브가 시작될 때 이미 서 있다
  return def.post > 0 ? [{ t: 0, col: POST.col, type: 'post' }, ...out] : out
}

// ---- T-147 나아가는 싸움 ----

// 이 웨이브를 싸우는 땅. 나아가지 않는 전선은 null
export const legOf = (stage: Pick<StageDef, 'legs'>, wave: number): Leg | null => stage.legs?.filter((l) => l.from <= wave).at(-1) ?? null
// 이 웨이브를 준비하러 새 땅으로 나아가는가(첫 땅에는 이미 서 있다)
export const marchTo = (stage: Pick<StageDef, 'legs'>, wave: number): Leg | null => (wave > 1 ? stage.legs?.find((l) => l.from === wave) ?? null : null)
export const rubbleOf = (stage: Pick<StageDef, 'legs' | 'rubble'>, wave: number): Leg['rubble'] => legOf(stage, wave)?.rubble ?? stage.rubble
// 지금 땅에 아직 부수지 않은 초소가 서 있는가(그 땅의 마지막 웨이브에 싸운다)
export function postAhead(stage: Pick<StageDef, 'legs' | 'waves'>, wave: number): boolean {
  const end = stage.legs?.find((l) => l.from > wave)?.from ?? (stage.legs ? stage.waves.length + 1 : wave + 1)
  return stage.waves.slice(wave - 1, end - 1).some((w) => w.post > 0)
}
// 전원 돌격: 나올 적이 다 나왔고 초소만 남았으면 그 초소
export function chargeAt<T extends { type: EnemyType; hp: number; gone: boolean }>(enemies: readonly T[], allOut: boolean): T | null {
  const live = enemies.filter((e) => e.hp > 0 && !e.gone)
  return allOut && live.length > 0 && live.every((e) => e.type === 'post') ? live[0]! : null
}
// 총공세의 다음 파도: at초부터 나온다
export const surgePlan = (def: WaveDef, rand: () => number, at: number): SpawnEvent[] => spawnPlan(1, rand, true, [def]).map((ev) => ({ ...ev, t: ev.t + at }))

// board.ts(phaser)를 import할 수 없어 여기서 정의한다. board.ts의 Zone과 같은 모양이다
export type FlowPhase = 'prep' | 'fight' | 'settle'
export type ZoneName = 'deploy' | 'bench' | 'sell'

// 데프콘 1은 웨이브 defcon1From부터(GDD §4.1)
export function defconOf(wave: number): 1 | 2 {
  return wave >= BATTLE.defcon1From ? 1 : 2
}

// 드래그 시작 허용: 준비는 모두, 전투는 대기석만, 정산은 없음
export function canDrag(phase: FlowPhase, from: ZoneName): boolean {
  return phase === 'prep' || (phase === 'fight' && from === 'bench')
}

// 놓기 허용: 전투 중에는 대기석 -> 배치 구역의 빈 칸 투입(move)과 합성(merge)만
export function dropAllowed(phase: FlowPhase, from: ZoneName, to: ZoneName, outcome: Outcome): boolean {
  if (phase === 'prep') return true
  return phase === 'fight' && from === 'bench' && to === 'deploy' && outcome !== 'swap'
}

// 배치 행 중심 y(칸 단위)
export function allyY(row: number): number {
  return GRID.deployTop + row + 0.5
}

// ---- 7단계: 전투 2.0 (사거리 안 모든 방향) ----

// 칸 좌표. col은 열, y는 칸 단위 중심(아군은 allyY(row), 적은 e.y)
export type Pos = { col: number; y: number }
type Foe = Pos & { hp: number; gone?: boolean }
type Friend = Pos & { alive: boolean; taunt?: boolean; tauntReach?: number }

// GDD §5.1. 유닛 중심 사이 거리(칸)
export function dist(a: Pos, b: Pos): number {
  return Math.hypot(a.col - b.col, a.y - b.y)
}

// 같은 거리인가(부동소수 오차 허용)
const sameDist = (a: number, b: number) => Math.abs(a - b) <= COMBAT.tieEps

// GDD §5.1. 사거리 안 살아 있는 적 중 가장 가까운 적. 같은 거리면 y가 큰(아래쪽) 적. 없으면 null
export function pickTarget<T extends Foe>(from: Pos, enemies: T[], range: number): T | null {
  let best: T | null = null
  let bd = Infinity
  for (const e of enemies) {
    if (e.hp <= 0 || e.gone) continue
    const d = dist(from, e)
    if (d > range) continue
    if (!best || d < bd - COMBAT.tieEps || (sameDist(d, bd) && e.y > best.y)) {
      best = e
      bd = d
    }
  }
  return best
}

// GDD §5.1. origin에서 target으로 가는 반직선 위(수직 거리 <= width), target 이상으로 먼 점인가. target 자신도 포함
export function onRay(origin: Pos, target: Pos, p: Pos, width: number): boolean {
  const dx = target.col - origin.col
  const dy = target.y - origin.y
  const len = Math.hypot(dx, dy)
  if (len === 0) return dist(origin, p) <= width
  const px = p.col - origin.col
  const py = p.y - origin.y
  const along = (px * dx + py * dy) / len // 사선 방향 투영 거리
  const side = Math.abs(px * dy - py * dx) / len // 사선과의 수직 거리
  return along >= len - COMBAT.tieEps && side <= width + COMBAT.tieEps
}

// GDD §5.1·§5.2. 적이 때릴 아군. reach 안 산 아군 중 도발이 있으면 도발끼리, 가장 가까운 것(같으면 위쪽, 왼쪽 열). 없으면 null
export function engageTarget<T extends Friend>(enemy: Pos, allies: T[], reach: number = COMBAT.meleeReach): T | null {
  const near = allies.filter((a) => a.alive && dist(enemy, a) <= reach + COMBAT.tieEps)
  const taunting = allies.filter((a) => a.alive && a.taunt && dist(enemy, a) <= (a.tauntReach ?? reach) + COMBAT.tieEps)
  const pool = taunting.length > 0 ? taunting : near
  let best: T | null = null
  let bd = Infinity
  for (const a of pool) {
    const d = dist(enemy, a)
    if (!best || d < bd - COMBAT.tieEps || (sameDist(d, bd) && (a.y < best.y || (a.y === best.y && a.col < best.col)))) {
      best = a
      bd = d
    }
  }
  return best
}

// 첫 교전에는 짧게 조준하고, 연속 공격은 정상 간격을 지킨다. 대상이 바뀌면 다시 조준한다.
export function enemyAttackStep(type: EnemyType, ready: number, dt: number, acquiring: boolean): { ready: number; fire: boolean } {
  const def = ENEMIES[type]
  const next = (acquiring ? def.interval - def.firstShot : ready) + dt
  const fire = next >= def.interval - COMBAT.tieEps
  return { ready: fire ? Math.max(0, next - def.interval) : next, fire }
}

export function enemyAttackDamage(type: EnemyType, wave: number): number {
  return ENEMIES[type].dmg * (1 + ENEMY_COMBAT.damageGrowth * Math.max(0, wave - 1))
}

export function armoredEnemy(type: EnemyType): boolean {
  return isHeavy(type) || type === 'dogPlus' || ENEMIES[type].armor < 1
}

// 방패는 직접 피격만 줄인다. 독/화상은 기존 지속 피해로 우회한다.
export function enemyDirectDamage(type: EnemyType, base: number, vuln: number): number {
  return damageTaken(base, vuln) * ENEMIES[type].armor
}

// 로켓이 떨어진 곳에서 d칸 떨어진 아군이 받는 비율
export function rocketShare(d: number, radius: number): number {
  return d > radius + COMBAT.tieEps ? 0 : d < ROCKET.coreRadius ? 1 : ROCKET.edgeMult
}

// GDD §5.2. 제설병 부채꼴: 자기 열과 양옆 열, 앞쪽(y가 작은) range칸 안의 산 적 전부
export function blowerCone<T extends Foe>(ally: Pos, enemies: T[], range: number): T[] {
  return enemies.filter((e) => e.hp > 0 && !e.gone && Math.abs(e.col - ally.col) <= 1 && inRange(ally.y, e.y, range))
}

// GDD §5.2. 적이 받는 피해 = 기본 x 다른 곱(화학병 버프 등) x (취약 중이면 vulnMult)
export function damageTaken(base: number, vuln: number, buff = 1): number {
  return base * buff * (vuln > 0 ? COMBAT.vulnMult : 1)
}

// GDD §5.2. 아군이 받는 피해: 제설병은 x blowerArmor
export function allyDamageTaken(dmg: number, card: CardKey, spec?: Specialty, hygieneMult = 1, protectionMult = 1): number {
  return dmg * (card === 'blower' ? (spec === 'A' ? SPECIALTIES.blower.A.armor : COMBAT.blowerArmor) : 1) * hygieneMult * protectionMult
}

// GDD §5.2. 밀린(pushedAt) 뒤 minePushSec 안에 터진 지뢰의 피해 배율. 밀린 적이 아니면 -Infinity를 넣는다
export function pushMult(pushedAt: number, now: number): number {
  return now - pushedAt <= COMBAT.minePushSec + COMBAT.tieEps ? COMBAT.minePushMult : 1
}

// GDD §5.2. 취사병 회복 순서: HP 비율이 낮은 순, 같으면 도발 중인 제설병 먼저. 새 배열
export function healOrder<T extends { hp: number; maxHp: number; taunt?: boolean }>(allies: T[]): T[] {
  return [...allies].sort((p, q) => p.hp / p.maxHp - q.hp / q.maxHp || Number(!!q.taunt) - Number(!!p.taunt))
}

// 적이 아군과 같거나 위에 있고 거리가 사거리 이내
export function inRange(allyY: number, enemyY: number, range: number): boolean {
  return enemyY <= allyY && allyY - enemyY <= range
}

// 열·행 차이 중 큰 쪽이 범위 이내(인접 8칸 = 1)
export function withinReach(dc: number, dr: number, reach: number): boolean {
  return Math.max(Math.abs(dc), Math.abs(dr)) <= reach
}

// GDD §5.2·§5.3·§5.4·§4.1·§5.6. 공격 간격 = 기본 x (소총수만 병장·시너지) x 데프콘 1 x (가스 위면 slow). 곱으로 겹친다
export function interval(card: CardKey, rank: number, synergyCount: number, defcon1: boolean, gassed = false, spec?: Specialty, signalMult = 1): number {
  let v = CARDS[card].interval
  if (card === 'rifle') {
    if (rank >= ABILITY.sergeant) v *= ABILITY.sergeantRifleInterval
    v *= SYN_FX.rifleInterval[synergyTier(card, synergyCount)] ?? 1
  }
  if (card === 'rifle' && spec) v *= SPECIALTIES.rifle[spec].interval
  if (card === 'blower' && spec === 'B') v *= SPECIALTIES.blower.B.interval
  if (card === 'mortar') v *= SYN_FX.mortarInterval[synergyTier(card, synergyCount)] ?? 1
  if (card === 'antitank' && spec === 'B') v *= SPECIALTIES.antitank.B.interval
  if (card === 'mg' && spec === 'B') v *= SPECIALTIES.mg.B.interval
  if (defcon1) v *= BATTLE.defcon1AllyInterval
  v *= signalMult
  return gassed ? v * GAS.slow : v
}

// GDD §5.3·§5.4. atk = stats().atk. k는 관통 순서(0부터). 상병 이상은 감소 없음, 시너지 단계로 배율
export function sniperDamage(atk: number, k: number, rank: number, tier = 0, spec?: Specialty): number {
  const fall = rank >= ABILITY.corporal ? 1 : Math.max(0, 1 - (spec === 'B' ? SPECIALTIES.sniper.B.falloff : ABILITY.sniperFalloff) * k)
  return atk * fall * (SYN_FX.sniperDamage[tier] ?? 1) * (spec === 'A' && k === 0 ? SPECIALTIES.sniper.A.damage : 1)
}

// GDD §5.3·§5.4·§5.6. 밀어내기 칸 수 = (병장이면 큰 값) x 적 배율 x 시너지 배율
export function knockback(enemy: EnemyType, rank: number, blowerCount: number, spec?: Specialty): number {
  const base = rank >= ABILITY.sergeant ? ABILITY.knockSergeant : ABILITY.knockBase
  return base * (spec === 'B' ? SPECIALTIES.blower.B.knock : 1) * ENEMIES[enemy].knock * (SYN_FX.blowerKnock[synergyTier('blower', blowerCount)] ?? 1)
}

// GDD §5.4. 제설병 사거리(칸) = 기본 + 시너지 가산
export function blowerRange(blowerCount: number): number {
  return CARDS.blower.range + (SYN_FX.blowerRange[synergyTier('blower', blowerCount)] ?? 0)
}

// GDD §5.3·§5.4. 취사병 회복 범위. 시너지면 배치 구역 전원(Infinity)
export function cookReach(rank: number, cookCount: number): number {
  if (synergyTier('cook', cookCount) >= 1) return Infinity
  return rank >= ABILITY.sergeant ? ABILITY.cookReachSergeant : CARDS.cook.range
}

// GDD §5.3·§5.4·§5.5. 지뢰 토큰 합 = Σ(계급 수 + 병장 보너스) + 시너지 보너스(전체에 한 번)
export type MineToken = { anti: boolean; stun: boolean }
export function mineTokenPlan(miners: { rank: number; spec?: Specialty }[]): MineToken[] {
  const tokens = miners.flatMap((m) => Array.from({ length: (MINES.tokensByRank[clampRank(m.rank) - 1] ?? 0) + (m.rank >= ABILITY.sergeant ? MINES.sergeantBonus : 0) + (m.spec === 'A' ? SPECIALTIES.miner.A.tokens : 0) }, () => ({ anti: m.rank >= ABILITY.corporal, stun: m.spec === 'B' })))
  if (synergyTier('miner', miners.length) >= 1) for (let i = 0; i < MINES.synergyBonus; i++) tokens.push({ anti: false, stun: false })
  return tokens
}
export function mineTokens(miners: { rank: number; spec?: Specialty }[]): number {
  return mineTokenPlan(miners).length
}

// 기존 호출 호환용 집계. 실제 지뢰 속성은 mineTokenPlan의 생산자 스냅샷을 쓴다.
export function hasAntiTank(miners: { rank: number }[]): boolean {
  return miners.some((m) => m.rank >= ABILITY.corporal)
}

// GDD §5.6. 군견 열 변경: 양옆 열 중 아군이 적은 열. 같을 때만 rand를 정확히 한 번 부른다(시드 재현)
// 후보가 하나뿐이거나 아군 수가 다르면 rand를 부르지 않는다. 후보가 없으면 자기 열
export function pickDogLane(col: number, alliesPerCol: number[], rand: () => number): number {
  const cands = [col - 1, col + 1].filter((c) => c >= 0 && c < alliesPerCol.length)
  const [a, b] = cands
  if (a === undefined) return col
  if (b === undefined) return a
  const na = alliesPerCol[a] as number
  const nb = alliesPerCol[b] as number
  if (na !== nb) return na < nb ? a : b
  return rand() < 0.5 ? a : b
}

// GDD §5.5. 적 중심이 지뢰 칸 윗변에 닿으면 터진다(mineRow는 지뢰 구역 안 행)
export function mineTriggered(enemyY: number, mineRow: number): boolean {
  return enemyY >= GRID.mineTop + mineRow
}

// GDD §5.5. 폭발 범위 = 그 칸 + 위아래 blast칸(같은 열)
export function inBlast(enemyY: number, mineRow: number): boolean {
  const top = GRID.mineTop + mineRow
  return enemyY >= top - MINES.blast && enemyY < top + 1 + MINES.blast
}

// GDD §5.5. 폭발 피해. 대전차는 장갑에 bossMult배. 터지는 웨이브의 적 HP와 같은 비율로 오른다
export function mineDamage(enemy: EnemyType, anti: boolean, wave = 1): number {
  return waveHp(MINES.damage, wave) * (anti && armoredEnemy(enemy) ? MINES.bossMult : 1)
}

// ---- 4단계: 화학전 ----

export type GasDrop = { t: number; col: number; row: number } // col·row는 2x2 왼쪽 위 칸(배치 구역 기준)
export type Chem = { col: number; row: number; rank: number; spec?: Specialty } // 살아 있는 화학병만 넣는다(쓰러진 화학병 = 입력에서 빠짐)

// 배치 구역 크기의 가스 남은 시간 표(행 x 열). 0이면 가스 없음
export function emptyGas(): number[][] {
  return Array.from({ length: LAYOUT.deployRows }, () => Array<number>(LAYOUT.cols).fill(0))
}

// GDD §5.6. 화학탄 일정. 마지막 출현 시각 T의 GAS.at 지점(횟수가 많으면 순환)에 떨어진다
// rand는 화학탄마다 col -> row 순으로 정확히 두 번 부른다. extra는 ?gas=1 디버그용 추가 횟수
export function gasPlan(wave: number, plan: SpawnEvent[], rand: () => number, extra = 0, waves = WAVES): GasDrop[] {
  const def = waves[wave - 1]
  if (!def) return []
  const last = plan.reduce((m, e) => Math.max(m, e.t), 0)
  return Array.from({ length: def.gas + extra }, (_, i) => ({
    t: last * (GAS.at[i % GAS.at.length] as number),
    col: Math.floor(rand() * (LAYOUT.cols - GAS.size + 1)),
    row: Math.floor(rand() * (LAYOUT.deployRows - GAS.size + 1)),
  })).sort((a, b) => a.t - b.t)
}

// 눈보라(전선 2): 부는 웨이브면 걸음·사격 배율, 아니면 1
const CALM: Wind = { walk: 1, fire: 1 }
export const windOf = (st: StageDef, wave: number): Wind => (st.blizzard.includes(wave) ? BLIZZARD : CALM)
// 준비 단계의 예보: 이번 웨이브면 now, 다음 웨이브면 next(K9 포격을 아껴 둘 수 있게)
export const blizzardSoon = (st: StageDef, wave: number): 'now' | 'next' | null =>
  st.blizzard.includes(wave) ? 'now' : st.blizzard.includes(wave + 1) ? 'next' : null

// GDD §5.3. 화학병 범위(칸): 상병 이상은 넓다
export function chemReach(rank: number, spec?: Specialty): number {
  return (GAS.reach[rank >= ABILITY.corporal ? 1 : 0] as number) + (spec === 'A' ? SPECIALTIES.chem.A.reach : 0)
}

// 어느 화학병이든 범위 안(자기 칸 포함)이면 가스 면역
export function inChemReach(chems: Chem[], col: number, row: number): boolean {
  return chems.some((c) => withinReach(col - c.col, row - c.row, chemReach(c.rank, c.spec)))
}

// 가스 피해·감속을 받는 칸인가: 가스가 있고 면역이 아니다
export function gasHits(cells: number[][], chems: Chem[], col: number, row: number): boolean {
  return (cells[row]?.[col] ?? 0) > 0 && !inChemReach(chems, col, row)
}

// GDD §5.4. 화학탄이 떨어진 결과. 겹치면 더하지 않고 life로 갱신, 시너지 2명이면 범위 안 칸은 즉시 제독(cleared)
export function gasCellsAfterDrop(
  cells: number[][],
  drop: { col: number; row: number },
  chems: Chem[],
  synergyOn: boolean,
): { cells: number[][]; cleared: number } {
  const out = cells.map((r) => [...r])
  let cleared = 0
  for (let r = drop.row; r < drop.row + GAS.size; r++) {
    for (let c = drop.col; c < drop.col + GAS.size; c++) {
      const row = out[r]
      if (!row || row[c] === undefined) continue
      if (synergyOn && inChemReach(chems, c, r)) { row[c] = 0; cleared++ }
      else row[c] = GAS.life
    }
  }
  return { cells: out, cleared }
}

// 화학병 한 명의 주기 제독. 범위 안 칸을 0으로, n은 지운 가스 칸 수
export function cleanseCells(cells: number[][], chem: Chem): { cells: number[][]; n: number } {
  let n = 0
  const out = cells.map((row, r) =>
    row.map((v, c) => {
      if (!withinReach(c - chem.col, r - chem.row, chemReach(chem.rank, chem.spec))) return v
      if (v > 0) n++
      return 0
    }),
  )
  return { cells: out, n }
}

// GDD §5.3. 병장 화학병 인접(GAS.reach[0], 자기 제외) 아군의 직접 공격 피해 배율. 병장이 여럿이어도 한 번만
export function chemDamageMult(chems: Chem[], col: number, row: number): number {
  const near = chems.some(
    (c) => c.rank >= ABILITY.sergeant && !(c.col === col && c.row === row) && withinReach(col - c.col, row - c.row, GAS.reach[0] as number),
  )
  return near ? GAS.sgtBuff : 1
}

// ---- 3단계: 구매 판정·해금 ----

export type Spot = { zone: 'bench' | 'deploy'; i: number }
export type Placed = Spot & { unit: Unit }
export type BuyOutcome = { kind: 'poor' } | { kind: 'bench' } | { kind: 'merge'; at: Spot } | { kind: 'full' }

// 이 카드를 한 장 사서 겹칠 칸. 바로 진급하는 칸, 많이 겹친 칸, 배치된 칸 순이고 같으면 앞 번호다
export function stackSpot(card: CardKey, units: Placed[]): Placed | null {
  const up = (p: Placed) => Number(copiesLeft(p.unit) === 1)
  return units.filter((p) => p.unit.card === card && p.unit.rank < RANKS.max)
    .sort((p, q) => up(q) - up(p) || copiesOf(q.unit) - copiesOf(p.unit) || Number(q.zone === 'deploy') - Number(p.zone === 'deploy') || p.i - q.i)[0] ?? null
}
// 한 장 사면 오르는 계급. 진급하지 않으면 null(상점 카드의 표시)
export function buyPromotes(card: CardKey, units: Placed[]): number | null {
  const spot = stackSpot(card, units)
  return spot && copiesLeft(spot.unit) === 1 ? spot.unit.rank + 1 : null
}

// 구매 판정. 대기석이 비었으면 거기 놓고, 가득 찼으면 같은 보직에 겹친다. 입력은 바꾸지 않는다
export function buyOutcome(card: CardKey, supply: number, benchOpen: boolean, units: Placed[]): BuyOutcome {
  if (supply < CARDS[card].cost) return { kind: 'poor' }
  if (benchOpen) return { kind: 'bench' }
  const spot = stackSpot(card, units)
  return spot ? { kind: 'merge', at: { zone: spot.zone, i: spot.i } } : { kind: 'full' }
}

// 이 전선에서 다음에 열릴 카드. 앞 전선에서 못 연 것이 먼저다
export function nextUnlock(unlocked: readonly CardKey[], front = 0): CardKey | null {
  return FRONT_UNLOCKS.slice(0, front + 1).flat().find((c) => !unlocked.includes(c)) ?? null
}

// 저장 문자열 -> 해금 목록. 깨져 있으면 기본만. 결과는 항상 CARD_KEYS 순서
export function parseUnlocked(raw: string | null): CardKey[] {
  let saved: unknown = []
  try {
    saved = JSON.parse(raw ?? '[]')
  } catch {
    // 깨진 저장값은 기본 해금으로
  }
  const list = Array.isArray(saved) ? saved : []
  return CARD_KEYS.filter((c) => UNLOCK.base.includes(c) || list.includes(c))
}

// save.unlocked + 예전 d2_unlocked(처음 한 번 옮길 값) -> 해금 목록. 기본 포함, 모르는 id는 버리고 CARD_KEYS 순서
export function mergeUnlocked(saveList: readonly string[], legacyRaw: string | null): CardKey[] {
  const legacy = parseUnlocked(legacyRaw)
  return CARD_KEYS.filter((c) => legacy.includes(c) || saveList.includes(c))
}

// 판이 끝난 뒤의 최고 웨이브·판 수
export function afterRun(prev: { bestWave: number; runs: number }, wave: number): { bestWave: number; runs: number } {
  return { bestWave: Math.max(prev.bestWave, wave), runs: prev.runs + 1 }
}

// ---- 5단계: K9 포격 ----

// x(월드·논리 좌표) -> 열 0~4. 판 밖(왼쪽 여백·오른쪽 끝 너머)은 -1. 열 경계 x는 오른쪽 열
export function colAt(x: number): number {
  const c = Math.floor((x - LAYOUT.marginX) / LAYOUT.cell)
  return c >= 0 && c < LAYOUT.cols ? c : -1
}

// 짧은 화면에서는 위쪽 정보 막대가 진입로를 가린다. 진입로(rows칸)만 아래로 눌러 그린다: y 0에서 lift칸, rows부터는 0. 규칙의 y는 그대로다
export const squashY = (y: number, lift: number, rows: number): number => y + lift * Math.max(0, 1 - Math.max(0, y) / rows)
// squashY의 반대: 누른 자리를 규칙의 y로 되돌린다
export const unsquashY = (y: number, lift: number, rows: number): number => y >= rows ? y : y <= lift ? y - lift : ((y - lift) * rows) / (rows - lift)

// 누른 자리에서 집중 사격할 적의 번호. reach칸 안에 조준 중인 적이 있으면 그중 가까운 적, 없으면 가장 가까운 적. 거리가 같으면 앞 번호
export function pickFocus(at: Pos, foes: readonly (Pos & { aiming: boolean })[], reach: number): number | null {
  return foes.map((f, i) => ({ i, aiming: f.aiming, d: dist(at, f) })).filter((f) => f.d <= reach).sort((a, b) => Number(b.aiming) - Number(a.aiming) || a.d - b.d)[0]?.i ?? null
}

// ---- 저지선(docs/V2-DESIGN.md §6.6) ----

// 적이 col 열의 방어선에 닿았을 때 쓰는 저지선의 열. 자기 열이 이미 쓰였으면 가장 가까운 열(거리가 같으면 왼쪽)이 대신한다. 남은 것이 없으면 null
export function spendLine(used: readonly boolean[], col: number): number | null {
  return used.map((_, c) => c).filter((c) => !used[c]).sort((a, b) => Math.abs(a - col) - Math.abs(b - col) || a - b)[0] ?? null
}
// 한 틱에 방어선에 닿은 적들의 열 -> 터지는 저지선. 한 열에 여럿이 닿아도 하나만 쓴다. col은 쓸어내는 열, line은 쓴 저지선의 열
export function breachLines(used: readonly boolean[], cols: readonly number[]): { col: number; line: number }[] {
  const now = [...used]
  return [...new Set(cols)].flatMap((col) => {
    const line = spendLine(now, col)
    if (line === null) return []
    now[line] = true
    return [{ col, line }]
  })
}
// 저지선을 모두 썼으면 그 순간 함락이다
export const baseFallen = (used: readonly boolean[]): boolean => used.every(Boolean)

// ---- 3단계: 판 기록 ----

export type RunResult = 'win' | 'lose' | 'quit'
export type LogEvent =
  | { e: 'run_start'; run: number }
  | { e: 'wave_clear'; wave: number; lines?: number; base_hp?: number; supply: number } // lines: 남은 저지선. base_hp는 저지선 규칙 전의 기록에만 있다
  | { e: 'line_lost'; wave: number; col: number; type?: EnemyType } // type: 뚫은 적. 저지선 하나를 잃음. col은 적이 뚫은 열(0부터). T-139 전의 기록에는 없다
  | { e: 'run_end'; result: RunResult; wave: number; sec: number }
  | { e: 'card_buy'; card: CardKey; rank: number }
  | { e: 'merge'; card: CardKey; rank: number }
  | { e: 'elite'; card: CardKey; wave: number } // 정예를 부름
  | { e: 'unlock'; card: CardKey; via: 'wave5' | 'ad' }
  | { e: 'gas_drop'; wave: number; col: number; row: number }
  | { e: 'gas_clear'; n: number }
  | { e: 'fire_support'; wave: number; col: number; kills: number }
  | { e: 'combo_mine'; wave: number } // 밀린 적이 지뢰에 맞음(적 1마리당 1건)
  | { e: 'order'; wave: number; id: string } // v2 작전 카드 선택
  | { e: 'command'; wave: number; kind: 'focus' | 'cover' | 'grenade' | 'build' } // v2 전술 명령 사용
  | { e: 'vuln_kill'; wave: number; n: number } // 그 웨이브에 취약 상태로 죽은 적 수
export type PlayRun = { t: number; result: RunResult; wave: number; sec: number; events: LogEvent[]; front?: number } // front: 싸운 전선(없으면 위병소)
export type LogSummary = {
  runs: number
  winRate: number
  avgSec: number
  avgWave: number
  supportAvg: number // 판당 평균 K9 포격 횟수
  buys: number
  cards: { card: CardKey; buys: number; rate: number; low: boolean }[] // CARD_KEYS 순서, 구매 0인 카드도 포함
  recent: PlayRun[] // 최신이 앞, 최대 LOG.recent판
}

// runs는 오래된 판이 앞. 평균은 반올림하지 않는다(표시 단계에서 포맷)
export function summarizeLog(runs: PlayRun[]): LogSummary {
  const n = runs.length
  const avg = (f: (r: PlayRun) => number) => (n === 0 ? 0 : runs.reduce((a, r) => a + f(r), 0) / n)
  const counts = new Map<CardKey, number>()
  for (const r of runs) for (const ev of r.events) if (ev.e === 'card_buy') counts.set(ev.card, (counts.get(ev.card) ?? 0) + 1)
  const buys = [...counts.values()].reduce((a, c) => a + c, 0)
  return {
    runs: n,
    winRate: avg((r) => (r.result === 'win' ? 1 : 0)),
    avgSec: avg((r) => r.sec),
    avgWave: avg((r) => r.wave),
    supportAvg: avg((r) => r.events.filter((ev) => ev.e === 'fire_support').length),
    buys,
    cards: CARD_KEYS.map((card) => {
      const b = counts.get(card) ?? 0
      const rate = buys === 0 ? 0 : b / buys
      return { card, buys: b, rate, low: buys > 0 && rate < LOG.lowRate }
    }),
    recent: runs.slice(-LOG.recent).reverse(),
  }
}

// 새 배열을 돌려준다. 최근 LOG.maxRuns판만 남긴다
export function pushRun(runs: PlayRun[], run: PlayRun): PlayRun[] {
  return [...runs, run].slice(-LOG.maxRuns)
}

const isNum = (v: unknown) => typeof v === 'number' && Number.isFinite(v)
const isRun = (v: any): v is PlayRun =>
  !!v && ['win', 'lose', 'quit'].includes(v.result) && isNum(v.wave) && isNum(v.sec) && isNum(v.t) && Array.isArray(v.events)

// 저장 문자열 -> 판 기록. 깨진 항목은 버리고 나머지는 살린다. throw하지 않는다
export function parsePlayLog(raw: string | null): PlayRun[] {
  let saved: unknown = []
  try {
    saved = JSON.parse(raw ?? '[]')
  } catch {
    // 깨진 저장값은 빈 기록으로
  }
  return (Array.isArray(saved) ? saved.filter(isRun) : []).slice(-LOG.maxRuns)
}

// 다음 판 번호. 마지막 판의 run_start + 1, 없으면 판 수 + 1
export function nextRun(runs: PlayRun[]): number {
  const start = runs.at(-1)?.events.find((ev) => ev.e === 'run_start')
  return start?.e === 'run_start' ? start.run + 1 : runs.length + 1
}

// 그림 이미지 너비 / 계약 프레임 너비. 배수가 아니거나 0 이하면 0
export function frameCount(imgW: number, contractW: number): number {
  return imgW > 0 && contractW > 0 && imgW % contractW === 0 ? imgW / contractW : 0
}

// 그림 키 이름. 적은 state가 'move'(걷기·달리기) 또는 'act'(공격·물기·발사), 아군은 idle·attack, 보스는 hull·turret
export function artKey(kind: 'ally' | 'enemy' | 'boss', who: string, state: string): string {
  if (kind === 'enemy') {
    const e = ART.enemy[who as keyof typeof ART.enemy]
    return `enemy_${e.id}_${state === 'act' ? e.act : state === 'move' ? e.move : state}`
  }
  return `${kind}_${who}_${state}`
}

// 이 웨이브에 처음 나오는 적. 이미 안내한 적(seen)은 뺀다
export function newEnemies(wave: number, seen: readonly string[] = [], waves = WAVES): EnemyType[] {
  return ENEMY_KEYS.filter((k) => waves.findIndex((w) => w[k] > 0) === wave - 1 && !seen.includes(k))
}

// 처음 만나는 적에게 이번 판 편성으로 할 수 있는 첫 번째 대응
export const guideTip = (enemy: EnemyType, squad: readonly CardKey[]): string =>
  ENEMY_GUIDE.text[enemy].tips.find((t) => !t.card || squad.includes(t.card))?.text ?? ''

// 첫 판 안내에서 지금 띄울 말풍선. 할 일이 없으면 null
export type CoachId = keyof typeof UI.text.coach
export function coachId(s: { phase: FlowPhase; wave: number; bench: number; deployed: number; aims: number; countered: boolean }): CoachId | null {
  if (s.phase === 'prep') {
    if (s.wave === 2) return 'build'
    if (s.wave > 1) return null
    if (s.bench > 0) return 'place'
    return s.deployed > 1 ? 'go' : 'buy' // 신병 1명은 처음부터 서 있다
  }
  if (s.phase !== 'fight' || s.aims === 0) return null
  if (!s.countered) return 'counter'
  return s.aims >= COACH.crowd ? 'cover' : null
}

// ---- 훈련 한 판(V2-DESIGN §6.7). 단계는 data.TRAINING.steps의 순서 그대로다 ----
export type TrainingId = (typeof TRAINING.steps)[number]['id']
// bought: 산 장수, bench: 대기석 인원, rank: 가장 높은 계급, did: 이 단계에서 시킨 일을 했다(전투 단계)
export type TrainingState = { phase: FlowPhase; bought: number; bench: number; rank: number; did: boolean }

export function trainingDone(id: TrainingId, s: TrainingState): boolean {
  switch (id) {
    case 'buy': return s.bought >= 1
    case 'place': return s.bench === 0
    case 'again': return s.bought >= 2
    case 'merge': return s.bench === 0 && s.rank >= 2 // 특기를 고르는 동안에는 전투가 멈춰 있어 여기까지 오지 않는다
    case 'go': return s.phase === 'fight'
    default: return s.did
  }
}

// 지금 할 단계. 이미 끝난 단계는 건너뛴다. did는 지금 단계의 것이라 다음 단계로 이어지지 않는다. 다 했으면 steps.length
export function nextTraining(i: number, s: TrainingState): number {
  const step = TRAINING.steps[i]
  if (!step || !trainingDone(step.id, s)) return Math.min(i, TRAINING.steps.length)
  return nextTraining(i + 1, { ...s, did: false })
}

// 설계 표의 단계 번호가 시작하는 자리(?step=N). 없는 번호면 처음부터
export const trainingAt = (no: number | undefined): number => Math.max(0, TRAINING.steps.findIndex((s) => s.no === no))

export function trainingText(i: number, aiming: boolean, seen: boolean): string {
  const step = TRAINING.steps[i]
  if (!step) return ''
  if (step.id === 'merge') return `같은 병사 위에 겹치세요. ${RANKS.copies.map((n, k) => `${n}장\u00a0${RANKS.names[k]}`).slice(1).join(', ')}`
  return (seen && 'after' in step ? step.after : aiming && 'aim' in step ? step.aim : step.text)
}

// 반복 재생하는 애니메이션 키(대기·걷기·달리기·가스). 나머지는 1회
export function artLoops(key: string): boolean {
  return ART.loopKeys.includes(key) || ART.loopSuffix.some((s) => key.endsWith(s))
}

// 동작 프레임을 정해진 초 안에 끝내며, 빠른 공격도 다음 쿨다운 전에 대기로 돌아간다.
export function clipFps(frames: number, seconds: number): number {
  return Math.max(1, frames) / Math.max(ART.fps.minClipSec, seconds)
}

export function walkFps(speed: number): number {
  return Math.max(ART.fps.minWalk, Math.max(0, speed) * ART.fps.walkPerSpeed)
}

export function motionEnabled(value: string | null): boolean {
  return value !== '0'
}

// 전투 난수 스트림을 소비하지 않는 시드 기반 위상. 동일 카드끼리도 숨쉬기가 어긋난다.
export function motionPhase(seed: number, index: number): number {
  const phase = (seed + ART.motion.seedSalt) * ART.motion.phaseStep + index * ART.motion.phaseStep
  return phase - Math.floor(phase)
}

// 겹친 뒤의 특기. 한쪽에만 있으면 그것을 잇는다. 둘이 다르면 undefined이고, 진급하는 순간 다시 고른다
export function mergeSpecialty(a: Unit, b: Unit): Specialty | undefined {
  return a.spec && b.spec && a.spec !== b.spec ? undefined : (a.spec ?? b.spec)
}
export function attackRange(card: CardKey, spec?: Specialty): number {
  return CARDS[card].range + (card === 'rifle' && spec ? SPECIALTIES.rifle[spec].range : card === 'mg' && spec === 'B' ? SPECIALTIES.mg.B.range : 0)
}
export function rifleDamage(atk: number, distance: number, spec?: Specialty): number {
  return atk * (spec === 'B' && distance <= SPECIALTIES.rifle.B.reach + COMBAT.tieEps ? SPECIALTIES.rifle.B.damage : 1)
}
export function sniperWidth(spec?: Specialty): number { return spec === 'B' ? SPECIALTIES.sniper.B.width : COMBAT.pierceWidth }
export function blowerTaunt(spec?: Specialty): number { return spec === 'A' ? SPECIALTIES.blower.A.taunt : COMBAT.meleeReach }
export function blowerVuln(spec?: Specialty): number { return spec === 'B' ? SPECIALTIES.blower.B.vuln : COMBAT.vulnSec }
export function cookHeal(spec?: Specialty): number { return spec === 'A' ? SPECIALTIES.cook.A.heal : ABILITY.cookHeal }
export function cookTargets(rank: number, count: number): number { return synergyTier('cook', count) > 0 ? Infinity : rank >= ABILITY.corporal ? SPECIALTY_RULES.cookTargets : 1 }
export function cookSupplyBonus(units: Unit[]): number { return units.filter((u) => u.card === 'cook' && u.spec === 'B').length * SPECIALTIES.cook.B.supply }
export function chemInterval(spec?: Specialty): number { return spec === 'A' ? SPECIALTIES.chem.A.interval : GAS.cleanse }
// 남은 지속 시간만 피해를 준다. 화상과 중독은 각각 호출해 서로 독립적으로 흐른다.
export function dotTick(remaining: number, dt: number, dps: number, vuln = 0): { remaining: number; damage: number } {
  const elapsed = Math.min(Math.max(0, remaining), Math.max(0, dt))
  const vulnerable = Math.min(elapsed, Math.max(0, vuln))
  return { remaining: Math.max(0, remaining - elapsed), damage: dps * (elapsed + vulnerable * (COMBAT.vulnMult - 1)) }
}

// 정산 호출자는 배치 유닛만 넘기고 클리어 때 한 번 가산한다(쓰러진 유닛 포함).
export const cookWaveBonus = cookSupplyBonus
// 상병·병장이 되면 달라지는 점. 소개 카드와 수치 표가 같은 문구를 쓴다. 숫자는 모두 data.ts에서 온다
export function rankPerks(card: CardKey): { corporal: string; sergeant: string } {
  const pct = (n: number) => `${Math.round(Math.abs(n) * 100)}%`
  const { medic, mortar, antitank, signal } = NEW_CARDS
  const eliteGrowth = `웨이브마다 공격력·HP +${pct(ELITE.perWave)}`
  const perks: Record<CardKey, [string, string]> = {
    rifle: [`한 번에 ${ABILITY.burstCount}발 사격`, `공격 간격 −${pct(1 - ABILITY.sergeantRifleInterval)}`],
    sniper: ['여럿을 꿰뚫어도 피해가 줄지 않음', `처음 맞은 적 ${ABILITY.sniperStun}초 기절`],
    blower: [`밀어낸 적 ${ABILITY.burnSec}초 화상 · 초당 ${ABILITY.burnDps}`, `기본 밀기 ${ABILITY.knockSergeant}칸`],
    cook: [`${SPECIALTY_RULES.cookTargets}명 동시 회복`, `회복 범위 ${ABILITY.cookReachSergeant}칸`],
    miner: [`장갑 지뢰 피해 ×${MINES.bossMult}`, `지뢰 토큰 +${MINES.sergeantBonus}`],
    chem: [`제독 기본 범위 ${GAS.reach[1]}칸`, `인접 아군 직접 공격 +${pct(GAS.sgtBuff - 1)}`],
    medic: [`소생 후 ${medic.protectionSec}초 받는 피해 −${pct(1 - medic.protectionMult)}`, `웨이브당 소생 ${medic.sergeantUses}회`],
    mortar: [`${mortar.secondShotDelay}초 뒤 같은 위치에 두 번째 발사`, `폭발 반지름 +${mortar.sergeantRadius}칸 · 낙하 지연 ${mortar.sergeantDelay}초`],
    antitank: [`명중 대상 ${antitank.stunSec}초 기절`, '현궁 · 장갑차를 어디서든 노리고 위에서 내리꽂는다'],
    signal: [`버프 범위 ${signal.corporalReach}칸`, `포병대 지원 피해 ×${signal.sergeantSupport}`],
    mg: [`맞은 적 ${MG.splashRadius}칸 안의 적도 ${pct(MG.splashShare)}만큼 제압`, `제압된 적에게 피해 +${pct(MG.sergeantDmg)}`],
    // 정예는 진급하지 않는다. 앞 칸은 스스로 하는 일, 뒤 칸은 웨이브마다의 성장
    commando: [`${ELITE.commando.flash}초마다 섬광탄 · ${ELITE.commando.radius}칸 안의 조준을 끊고 ${ELITE.commando.stun}초 정지`, eliteGrowth],
    shingung: [`${ELITE.shingung.sam}초에 한 번, 어디서든 로켓이나 드론을 격추`, eliteGrowth],
    k9: [`${CARDS.k9.interval}초마다 적이 가장 많은 열에 포탄 ${SUPPORT.at.length}발`, eliteGrowth],
    ugv: [`${ELITE.ugv.taunt}칸 안의 적을 도발 · 공병만 고칠 수 있음`, eliteGrowth],
    heli: [`${ELITE.heli.every}초마다 공격헬기가 ${ELITE.heli.half * 2}줄을 쓸고 지나감`, eliteGrowth],
    engineer: [`수리량 ×${ENGINEER.corporalRepair}`, `작업 범위 +${ENGINEER.sergeantReach}칸`],
  }
  const [corporal, sergeant] = perks[card]
  return { corporal, sergeant }
}

// 병사 소개의 칸 그림: 가운데 열 row행에 선 이등병이 닿는 칸. 줄은 진입로 맨 위부터 배치 구역 맨 아래까지다
export function reachCells(card: CardKey, row: number): { cells: boolean[][]; at: { col: number; row: number }; label: string } {
  const at = { col: Math.floor(LAYOUT.cols / 2), row: GRID.deployTop + row }
  const aura = { cook: cookReach(1, 1), medic: CARDS.medic.range, signal: signalReach(1), engineer: engineerReach(1) }[card as string]
  const min = card === 'mortar' ? NEW_CARDS.mortar.minRange : 0
  const max = attackRange(card)
  const cells = Array.from({ length: GRID.deployTop + LAYOUT.deployRows }, (_, r) => Array.from({ length: LAYOUT.cols }, (_, c) => {
    if (c === at.col && r === at.row) return false
    if (aura !== undefined) return r >= GRID.deployTop && withinReach(c - at.col, r - at.row, aura) // 아군을 돕는 병과는 배치 구역 안에서만 쓸모가 있다
    const d = Math.hypot(c - at.col, r - at.row)
    return d <= max + COMBAT.tieEps && d >= min - COMBAT.tieEps
  }))
  const whole = max >= Math.hypot(LAYOUT.cols - 1, cells.length - 1)
  return { cells, at, label: aura !== undefined ? `둘레 ${aura}칸` : min ? `${min}~${max}칸` : whole ? '판 전체' : `${max}칸` }
}

export const num = (n: number): string => Number(n.toFixed(3)).toString()
export function unitInfoRows(unit: Unit, synergyCount = 1, defcon1 = false, signalMult = 1, branches?: readonly Branch[], power = BASE_POWER): [string, string][] {
  const { card, rank, spec } = unit
  const value = stats(card, rank, spec, power.level, power.wave)
  const rows: [string, string][] = [['최대 HP', num(value.hp)], ['직접 공격', num(value.atk)], ['공격 간격', card === 'signal' ? '직접 공격 없음' : `${num(interval(card, rank, synergyCount, defcon1, false, spec, signalMult) * branchInterval(card, branches ?? []))}초`]]
  if (isElite(card)) {
    const { corporal, sergeant } = rankPerks(card)
    rows[1]![0] = card === 'k9' ? '포탄 한 발' : '직접 공격'
    rows.push(['사거리', reachCells(card, 0).label], ['스스로 하는 일', corporal], ['성장', sergeant])
    if (card === 'commando') rows.push(['한 번에', `${ELITE.commando.burst}발`])
    if (card === 'heli') rows.push(['헬기 기관포', num(value.atk * ELITE.heli.mult)])
    return rows
  }
  // 전투 정보창은 지금 켜졌는지까지, 도감·상점은 조건과 효과만 보여 준다
  const branch = branchOf(card)
  const mates = BRANCHES[branch].cards.filter((c) => c !== card).map((c) => CARDS[c].name)
  rows.push([`병과 · ${BRANCHES[branch].name}`, `${branches ? (branches.includes(branch) ? '켜짐 · ' : '꺼짐 · ') : ''}짝 ${mates.join(', ')} · ${BRANCHES[branch].effect}`])
  if (power.level > 1) rows.unshift(['병과 레벨', `Lv ${power.level} · 공격력·HP +${Math.round((levelMult(power.level) - 1) * 100)}%`])
  if (unit.copies !== undefined) rows.unshift(['겹친 장수', `${unit.copies}장 · ${stackText(unit.copies)}`])
  if (spec) rows.push(['특기', `${SPECIALTIES[card][spec].name} · ${SPECIALTIES[card][spec].description}`])
  if (card === 'cook') {
    const reach = cookReach(rank, synergyCount)
    rows.push(['회복', `${cookHeal(spec)} · ${cookTargets(rank, synergyCount) === Infinity ? '전원' : cookTargets(rank, synergyCount) + '명'}`], ['회복 범위', reach === Infinity ? '배치 구역 전원' : `${reach}칸`])
  } else if (card === 'medic') {
    rows.push(['소생 처치', `${num(medicTreatment(synergyCount, spec))}초`], ['소생 HP', `${num(medicReviveHp(UI.log.pct, spec))}%`], ['소생 횟수', `웨이브 ${medicUses(rank)}회`], ['처치 범위', `${CARDS.medic.range}칸`])
    if (spec === 'B') rows.push(['위생 보호', '인접 아군 받는 피해 −10%'])
  } else if (card === 'signal') {
    rows.push(['지휘 범위', `${signalReach(rank)}칸`], ['아군 공격 간격', `×${num(spec === 'A' ? SPECIALTIES.signal.A.intervalMult : NEW_CARDS.signal.intervalMult)}`], ['지원 보너스', spec === 'B' ? '+2회 · 판당 출처별 1회' : '+1회 · 판당 출처별 1회'])
    if (synergyTier('signal', synergyCount) > 0) rows.push(['2명 시너지', '포병대 지원 +1회 · 판당 출처별 1회'])
  } else if (card === 'mortar') {
    rows.push(['사거리', `${NEW_CARDS.mortar.minRange}~${CARDS.mortar.range}칸`], ['폭발 반지름', `${num(mortarRadius(rank, spec))}칸`], ['낙하 지연', `${mortarDelay(rank)}초`])
  } else if (card === 'antitank') {
    rows.push(['사거리', `${attackRange(card, spec)}칸`], ['장갑 배율', `×${num(antitankDamage(1, 'boss', synergyCount, spec, rank))}`])
  } else if (card === 'blower') rows.push(['사거리', `${blowerRange(synergyCount)}칸`], ['도발', `${blowerTaunt(spec)}칸`], ['취약', `${blowerVuln(spec)}초`])
  else if (card === 'engineer') rows.push(['수리', `${num(engineerRepair(rank, spec))} · 가장 상한 모래주머니`], ['다시 세우기', `${num(engineerRebuildSec(spec))}초 · HP ${num(ENGINEER.rebuildHp * UI.log.pct)}%`], ['작업 범위', `${engineerReach(rank)}칸`])
  else rows.push(['사거리', `${attackRange(card, spec)}칸`])
  if (card === 'mg') rows.push(['한 발 제압', `${num(suppressAmount(card, { spec, branches }))}${spec === 'A' ? ` · 모래주머니 뒤 ${num(suppressAmount(card, { spec, behind: true, branches }))}` : ''}`], ['방패병 제압', `절반(×${num(MG.shieldShare)}) · 다른 총은 못 묶음`])
  if (card === 'chem') rows.push(['제독·보호', `${chemReach(rank, spec)}칸`], ['제독 주기', `${chemInterval(spec)}초`])
  if (card === 'miner') rows.push(['개인 지뢰 토큰', `${mineTokenPlan([{ rank, spec }]).length}개`], ['지뢰', rank >= ABILITY.corporal ? '대전차' : '일반'])
  const perks = rankPerks(card)
  if (rank >= ABILITY.corporal) rows.push(['상병 능력', perks.corporal])
  if (rank >= ABILITY.sergeant) rows.push(['병장 능력', perks.sergeant])
  return rows
}

// 살아 있는 다친 대상만 고른다. 자기 자신·거리 필터는 호출자가 먼저 적용한다.
export function cookHealing<T extends { hp: number; maxHp: number; taunt?: boolean; alive: boolean }>(patients: T[], rank: number, count: number, spec?: Specialty): { target: T; amount: number }[] {
  return healOrder(patients.filter((p) => p.alive && p.hp > 0 && p.hp < p.maxHp)).slice(0, cookTargets(rank, count)).map((target) => ({ target, amount: Math.min(cookHeal(spec), target.maxHp - target.hp) }))
}

// 새4종의 상태는 호출자가 보관한다. 오라 입력은 배치 구역만, alive=false는 제공하지 않는다.
export type AuraUnit = { col: number; row: number; rank: number; spec?: Specialty; alive?: boolean }
const auraNear = (u: AuraUnit, col: number, row: number, reach: number) => u.alive !== false && !(u.col === col && u.row === row) && withinReach(col - u.col, row - u.row, reach)

export function medicTreatment(count = 1, spec?: Specialty): number {
  return NEW_CARDS.medic.treatmentSec - (spec === 'A' ? SPECIALTIES.medic.A.treatmentReduction : 0) - (SYN_FX.medicTreatment[synergyTier('medic', count)] ?? 0)
}
export function medicReviveHp(maxHp: number, spec?: Specialty): number {
  return maxHp * (spec === 'A' ? SPECIALTIES.medic.A.reviveRatio : NEW_CARDS.medic.reviveRatio)
}
export function medicUses(rank: number): number { return rank >= ABILITY.sergeant ? NEW_CARDS.medic.sergeantUses : NEW_CARDS.medic.uses }
export function medicProtection(rank: number): { sec: number; mult: number } {
  return rank >= ABILITY.corporal ? { sec: NEW_CARDS.medic.protectionSec, mult: NEW_CARDS.medic.protectionMult } : { sec: 0, mult: 1 }
}
export function medicDamageMult(medics: AuraUnit[], col: number, row: number): number {
  return medics.some((u) => u.spec === 'B' && auraNear(u, col, row, CARDS.medic.range)) ? SPECIALTIES.medic.B.damageMult : 1
}

export function mortarRadius(rank: number, spec?: Specialty): number {
  return NEW_CARDS.mortar.radius + (spec === 'A' ? SPECIALTIES.mortar.A.radius : 0) + (rank >= ABILITY.sergeant ? NEW_CARDS.mortar.sergeantRadius : 0)
}
export function mortarDelay(rank: number): number { return rank >= ABILITY.sergeant ? NEW_CARDS.mortar.sergeantDelay : NEW_CARDS.mortar.delay }
// 발사 시점의 동일 위치를 예약하며 두 번째 발사도 게임 dt로 기다린다.
export function mortarShotOffsets(rank: number): number[] { return rank >= ABILITY.corporal ? [0, NEW_CARDS.mortar.secondShotDelay] : [0] }
export function mortarTarget<T extends Foe>(from: Pos, enemies: T[]): T | null {
  return pickTarget(from, enemies.filter((e) => dist(from, e) >= NEW_CARDS.mortar.minRange - COMBAT.tieEps), CARDS.mortar.range)
}
export function mortarHits<T extends Foe>(point: Pos, enemies: T[], radius: number): T[] {
  return enemies.filter((e) => e.hp > 0 && !e.gone && dist(point, e) <= radius + COMBAT.tieEps)
}
export function antitankDamage(atk: number, type: EnemyType, count = 1, spec?: Specialty, rank = 1): number {
  const armor = (rank >= NEW_CARDS.antitank.missileRank ? NEW_CARDS.antitank.missileArmorMult : NEW_CARDS.antitank.armorMult) + (spec === 'A' ? SPECIALTIES.antitank.A.armorBonus : 0) + (SYN_FX.antitankArmor[synergyTier('antitank', count)] ?? 0)
  return atk * (armoredEnemy(type) ? armor : 1)
}

// 먼저 노리는 적(V2-DESIGN §6.6). 사거리 안의 집중 사격 표적이 늘 우선이고, 그다음 저격수는 지휘관, 대전차병은 장갑, 나머지는 가장 가까운 적
// 대전차병 병장(현궁)은 장갑차라면 사거리와 무관하게 노리고, 다른 장갑보다 먼저다
export function hunterTarget<T extends Foe & { type: EnemyType }>(card: 'sniper' | 'antitank', rank: number, from: Pos, enemies: T[], focus: T | null): T | null {
  const missile = card === 'antitank' && rank >= NEW_CARDS.antitank.missileRank
  const reach = enemies.filter((e) => e.hp > 0 && !e.gone && (dist(from, e) <= CARDS[card].range || (missile && isHeavy(e.type))))
  if (focus && reach.includes(focus)) return focus
  const first = (want: (e: T) => boolean) => pickTarget(from, reach.filter(want), Infinity)
  if (card === 'sniper') return first((e) => e.type === 'commander') ?? first(() => true)
  return (missile ? first((e) => isHeavy(e.type)) : null) ?? first((e) => armoredEnemy(e.type)) ?? first(() => true)
}
export function antitankStun(rank: number): number { return rank >= ABILITY.corporal ? NEW_CARDS.antitank.stunSec : 0 }
export function signalReach(rank: number): number { return rank >= ABILITY.corporal ? NEW_CARDS.signal.corporalReach : NEW_CARDS.signal.reach }
export function signalIntervalMult(signals: AuraUnit[], col: number, row: number): number {
  return signals.reduce((mult, u) => auraNear(u, col, row, signalReach(u.rank)) ? Math.min(mult, u.spec === 'A' ? SPECIALTIES.signal.A.intervalMult : NEW_CARDS.signal.intervalMult) : mult, 1)
}

// 출처는 판 동안 유지한다. 소비한 충전과 별개여서 판매/합성/웨이브 전환으로 다시 주지 않는다.
export type SupportSource = 'deployed' | 'synergy' | 'specialty'
export function supportSources(signals: AuraUnit[]): SupportSource[] {
  const live = signals.filter((u) => u.alive !== false)
  const sources: SupportSource[] = []
  if (live.length > 0) sources.push('deployed')
  if (synergyTier('signal', live.length) > 0) sources.push('synergy')
  if (live.some((u) => u.spec === 'B')) sources.push('specialty')
  return sources
}
export function supportGrant(previousSources: readonly SupportSource[], signals: AuraUnit[]): { sources: SupportSource[]; bonus: number } {
  const sources = [...new Set([...previousSources, ...supportSources(signals)])].slice(0, NEW_CARDS.signal.maxBonus)
  return { sources, bonus: Math.max(0, sources.length - new Set(previousSources).size) }
}
// K9 포탄 한 발의 피해. 적 HP와 같은 비율로 웨이브마다 오른다
export function supportDamage(signals: AuraUnit[], wave = 1): number {
  return waveHp(SUPPORT.damage, wave) * (signals.some((u) => u.alive !== false && u.rank >= ABILITY.sergeant) ? NEW_CARDS.signal.sergeantSupport : 1)
}
export const supportHit = (damage: number, type: EnemyType): number => damage * (armoredEnemy(type) ? SUPPORT.armorMult : 1)
// 포탄이 떨어진 칸 단위 y에서 맞는 적. 그 열만 맞는다
export function supportHits<T extends Foe>(col: number, y: number, enemies: T[]): T[] {
  return enemies.filter((e) => e.col === col && e.hp > 0 && !e.gone && Math.abs(e.y - y) <= SUPPORT.radius + COMBAT.tieEps)
}
// 웨이브가 시작될 때의 기본 횟수. 남은 것에 더하되 max회를 넘지 않는다
export const supportRefill = (left: number): number => Math.min(SUPPORT.max, left + SUPPORT.perWave)

// ==== v2 전투(docs/V2-DESIGN.md §2~§5) ====

export type CoverPos = Pos & { hp: number }

// from이 쏜 직사를 to 대신 받을 엄폐물. 같은 열에서 둘 사이에 있고 to에서 reach칸 안인 것 중 to에 가장 가까운 것.
// 열 차이가 행 차이보다 크면 측면 사격이라 막지 못한다
export function coverFor<T extends CoverPos>(covers: T[], from: Pos, to: Pos, reach: number): T | null {
  if (Math.abs(from.col - to.col) > Math.abs(from.y - to.y)) return null
  let best: T | null = null
  for (const c of covers) {
    if (c.hp <= 0 || c.col !== to.col) continue
    const gap = Math.abs(c.y - to.y)
    if (gap > reach + COMBAT.tieEps || (c.y - from.y) * (c.y - to.y) > 0) continue
    if (!best || gap < Math.abs(best.y - to.y)) best = c
  }
  return best
}

// 엄폐물이 대신 받는 피해와 뚫고 들어온 피해. 엄폐물 HP보다 많이 막지 못한다
export function splitCover(dmg: number, hp: number, block: number = COVER.block): { cover: number; through: number } {
  const cover = Math.min(hp, dmg * block)
  return { cover, through: dmg - cover }
}

// 앞에 모래주머니가 서 있는 아군이 받는 폭발 피해 비율
export function blastThrough(covers: CoverPos[], at: Pos): number {
  return coverFor(covers, { col: at.col, y: at.y - COVER.allyReach - 1 }, at, COVER.allyReach) ? 1 - COVER.blastBlock : 1
}

// 잔해가 앞에 가까이 있으면 교전보다 먼저 붙는다
export function hugsCover(type: EnemyType, e: Pos, rubble: CoverPos[]): boolean {
  if (!COVER.huggers.includes(type)) return false
  return rubble.some((c) => c.hp > 0 && c.col === e.col && c.y - COVER.hugGap > e.y && c.y - e.y <= COVER.hugFrom)
}

// 조준 예고를 시작할 때인가. ready는 공격 준비 누적 초
export function aimStarts(type: EnemyType, ready: number): boolean {
  const sec = AIM[type]
  return sec !== undefined && ENEMIES[type].interval - ready <= sec + COMBAT.tieEps
}

export type Suppression = { gauge: number; left: number; immune: number }
// by: 쏜 보직. 방패병은 기관총사수가 쏠 때만 일부 쌓인다. 보스는 누구에게도 묶이지 않는다
const suppressShare = (type: EnemyType, by?: CardKey): number => (!SUPPRESS.immune.includes(type) ? 1 : type === 'shield' && by === 'mg' ? MG.shieldShare : 0)
export function suppressHit(s: Suppression, type: EnemyType, raw: number, by?: CardKey): { state: Suppression; triggered: boolean } {
  const amount = raw * suppressShare(type, by)
  if (amount <= 0 || s.left > 0 || s.immune > 0) return { state: s, triggered: false }
  const gauge = s.gauge + amount
  return gauge >= SUPPRESS.max ? { state: { gauge: 0, left: SUPPRESS.sec, immune: 0 }, triggered: true } : { state: { ...s, gauge }, triggered: false }
}
export function suppressTick(s: Suppression, dt: number): Suppression {
  if (s.left > 0) {
    const left = s.left - dt
    return left > 0 ? { ...s, left } : { gauge: 0, left: 0, immune: SUPPRESS.immuneSec }
  }
  return { gauge: Math.max(0, s.gauge - SUPPRESS.decay * dt), left: 0, immune: Math.max(0, s.immune - dt) }
}

// 부상에서 돌아오기까지 초. downs는 이번 웨이브에 쓰러진 횟수(1부터)
export function downSec(downs: number, medicNear: boolean, mods: Mods, branches: readonly Branch[] = []): number {
  return (branches.includes('support') ? BRANCH_FX.downSec : 1) * ((DOWN.baseSec + DOWN.stepSec * Math.max(0, downs - 1)) * (medicNear ? DOWN.medicMult : 1)) / (1 + mods.downSpeed)
}

export function gainCommand(now: number, sec: number, kills: number, mods: Mods, branches: readonly Branch[] = []): number {
  const regen = COMMAND.regen * sec * (branches.includes('recon') ? 1 + BRANCH_FX.command : 1) // 정찰 연계는 시간에 따른 회복만 늘린다
  return Math.min(COMMAND.max, now + (regen + COMMAND.perKill * kills) * (1 + mods.command))
}
export const grenadeCost = (mods: Mods): number => Math.round(COMMAND.grenadeCost * (1 - mods.grenadeCost))
export const grenadeDamage = (wave: number, mods: Mods): number => COMMAND.grenadeDamage * (1 + COMMAND.grenadeGrowth * (wave - 1)) * (1 + mods.blast)

// 고른 작전 카드의 효과 합
export function orderMods(ids: readonly string[]): Mods {
  const out = Object.fromEntries(MOD_KEYS.map((k) => [k, 0])) as Mods
  for (const id of ids) for (const k of MOD_KEYS) out[k] += ORDERS[id]?.mods[k] ?? 0
  return out
}
// 아직 안 고른 카드 중 서로 다른 n장. rand를 n번 부른다(시드 재현)
export function rollOrders(owned: readonly string[], rand: () => number, n = 3): string[] {
  const pool = Object.keys(ORDERS).filter((id) => !owned.includes(id))
  return Array.from({ length: Math.min(n, pool.length) }, () => pool.splice(Math.floor(rand() * pool.length), 1)[0] as string)
}

// 집중 사격 표적이 있을 때 고를 적: 표적이 사거리 안이면 표적, 단 코앞에 다른 적이 있으면 그 적이 먼저다
export function focusTarget<T extends Foe>(ally: Pos, enemies: T[], range: number, focus: T | null): T | null {
  const near = pickTarget(ally, enemies, range)
  if (!focus || focus.hp <= 0 || focus.gone || dist(ally, focus) > range) return near
  return near && dist(ally, near) <= COMMAND.focusYield ? near : focus
}

// 오래 멈춰 쏜 적의 줄어든 사거리(칸). 붙어 싸우는 거리보다 짧아지지 않는다
export function pressRange(type: EnemyType, held: number): number {
  const { range, speed } = ENEMIES[type]
  if (speed === 0) return range // 초소는 다가올 수 없으니 사거리가 줄지 않는다
  return Math.min(range, Math.max(COMBAT.meleeReach, range - Math.max(0, held - ENEMY_COMBAT.pressAfter) * ENEMY_COMBAT.pressRate))
}

// 지금 교전할 사거리. 조준 중(aimHeld: 조준을 시작한 순간의 held)에는 줄어들지 않아 스스로 표적을 놓치지 않는다.
// held는 계속 흐르므로, 쏘고 나면 그동안 밀린 만큼 걸어 나온다(압박의 빠르기는 그대로)
export function engageRange(type: EnemyType, held: number, set: boolean, aimHeld?: number): number {
  return type === 'mgteam' ? mgteamRange(held, set) : pressRange(type, aimHeld ?? held)
}

// ---- 위병소 묶음(docs/V2-DESIGN.md §6.2) ----

// 기관총조의 사거리. 줄어들기 시작한 뒤에는 조금 더 다가가서 거치하고, 거치한 자리에서 resetSec초는 버틴다
export function mgteamRange(held: number, set: boolean): number {
  return pressRange('mgteam', !set && held > ENEMY_COMBAT.pressAfter ? held + PIN.resetSec : held)
}

// 살아 있는 모래주머니 바로 뒤(COVER.allyReach칸)에 있는가. 사수·사격 방향과 무관하다
export function behindSandbag(sandbags: CoverPos[], at: Pos): boolean {
  return sandbags.some((b) => b.hp > 0 && b.col === at.col && at.y > b.y && at.y - b.y <= COVER.allyReach)
}

// 폭파조가 달려갈 모래주머니: 자기 열 앞쪽에 서 있는 것 중 가장 가까운 것
export function sapperGoal<T extends CoverPos>(sandbags: T[], e: Pos): T | null {
  return sandbags.filter((b) => b.hp > 0 && b.col === e.col && b.y > e.y).sort((p, q) => p.y - q.y)[0] ?? null
}
export const sapperArrived = (goal: Pos, e: Pos): boolean => goal.y - e.y <= SAPPER.gap + COMBAT.tieEps

// 지휘관의 범위 안인가(자기 자신과 보스는 빠진다)
export function commanded<T extends Pos & { type: EnemyType }>(e: T, commander: T): boolean {
  return e !== commander && !isHeavy(e.type) && dist(e, commander) <= COMMANDER.radius + COMBAT.tieEps
}
// 특임대원의 섬광탄이 터질 자리. 던질 거리 안의 적 가운데, 둘레에 조준하는 적이 가장 많은 곳, 같으면 적이 가장 많은 곳
// 조준하는 적이 없고 모인 적도 crowd보다 적으면 null(아껴 둔다)
export function flashSpot(from: Pos, foes: readonly (Foe & { aiming: boolean })[]): Pos | null {
  const { reach, radius, crowd } = ELITE.commando
  const live = foes.filter((f) => f.hp > 0 && !f.gone)
  return live.filter((f) => dist(from, f) <= reach).map((at) => {
    const near = live.filter((f) => dist(at, f) <= radius)
    return { col: at.col, y: at.y, aims: near.filter((f) => f.aiming).length, n: near.length }
  }).filter((s) => s.aims > 0 || s.n >= crowd).sort((p, q) => q.aims - p.aims || q.n - p.n)[0] ?? null
}
// 신궁이 먼저 떨어뜨릴 로켓의 번호(가장 먼저 닿을 것). 폭파조의 폭약(coverDmg)은 날아오는 것이 아니다. 없으면 -1
export function nextRocket(rockets: readonly { left: number; coverDmg?: number; shown?: { peak?: number } }[]): number { // 포물선(peak)으로 나는 박격포조의 포탄은 떨어뜨리지 못한다. RPG병과 적 초소의 로켓, 내리꽂는 드론은 된다
  let best = -1
  rockets.forEach((r, i) => { if (r.left > 0 && r.coverDmg === undefined && !r.shown?.peak && (best < 0 || r.left < rockets[best]!.left)) best = i })
  return best
}
// 날아다니는 적 가운데 방어선에 가장 가까운 적
export const nextFlyer = <T extends Foe & { type: EnemyType }>(foes: readonly T[]): T | null =>
  foes.filter((f) => isAir(f.type) && f.hp > 0 && !f.gone).sort((p, q) => q.y - p.y)[0] ?? null
// K9 자주포반이 쏠 열: 적이 가장 많은 열, 같으면 가장 앞선 적이 있는 열. 적이 없으면 -1
export function busiestCol(foes: readonly Foe[]): number {
  let best = { col: -1, n: 0, y: 0 }
  for (let col = 0; col < LAYOUT.cols; col++) {
    const here = foes.filter((f) => f.col === col && f.hp > 0 && !f.gone && f.y >= 0)
    const y = Math.max(0, ...here.map((f) => f.y))
    if (here.length > best.n || (here.length > 0 && here.length === best.n && y > best.y)) best = { col, n: here.length, y }
  }
  return best.col
}
// 포탑이 한 번에 max만큼 돈다(가까운 쪽으로)
export function turnTo(now: number, want: number, max: number): number {
  const gap = Math.atan2(Math.sin(want - now), Math.cos(want - now))
  return Math.abs(gap) <= max ? want : now + Math.sign(gap) * max
}
// 헬기가 지나갈 길의 가운데(열 두 개 사이). 적이 가장 많은 두 열, 같으면 더 앞선 적이 있는 쪽. 모인 적이 적고 조준·우두머리도 없으면 null(아껴 둔다)
export function strafeLane(foes: readonly (Foe & { type: EnemyType; aiming: boolean })[]): number | null {
  const { half, crowd, aims } = ELITE.heli
  const live = foes.filter((f) => f.hp > 0 && !f.gone && f.y >= 0)
  const lanes = Array.from({ length: LAYOUT.cols - 1 }, (_, i) => {
    const near = live.filter((f) => Math.abs(f.col - i - 0.5) <= half)
    return { x: i + 0.5, n: near.length, y: Math.max(0, ...near.map((f) => f.y)), worth: near.length >= crowd || near.filter((f) => f.aiming).length >= aims || near.some((f) => isHeavy(f.type)) }
  })
  return lanes.filter((l) => l.worth).sort((p, q) => q.n - p.n || q.y - p.y)[0]?.x ?? null
}
// 탄줄기가 y를 지나는 순간 맞는 적. 한 번 지나갈 때 한 번만 맞는다(done)
export function strafed<T extends Foe>(foes: readonly T[], x: number, y: number, done: ReadonlySet<T>): T[] {
  const { half, step } = ELITE.heli
  return foes.filter((f) => !done.has(f) && f.hp > 0 && !f.gone && Math.abs(f.col - x) <= half && Math.abs(f.y - y) <= step + COMBAT.tieEps)
}
// 이동·공격 속도 배율. 지휘관이 여럿이어도 겹치지 않는다
export function commandHaste<T extends Pos & { type: EnemyType }>(e: T, commanders: T[]): number {
  return commanders.some((c) => commanded(e, c)) ? COMMANDER.haste : 1
}

// 직사 한 발이 쌓는 제압량. behind: 모래주머니 뒤, focused: 집중 사격 표적
export function suppressAmount(card: CardKey, o: { spec?: Specialty; behind?: boolean; focused?: boolean; mods?: Mods; branches?: readonly Branch[] } = {}): number {
  return (SUPPRESS.perHit[card] ?? 0)
    * (card === 'mg' && o.spec === 'A' && o.behind ? SPECIALTIES.mg.A.suppress : 1)
    * (1 + (o.mods?.suppress ?? 0))
    * (!isElite(card) && branchOf(card) === 'infantry' && o.branches?.includes('infantry') ? BRANCH_FX.suppress : 1)
    * (o.focused ? COMMAND.focusSuppress : 1)
}
// 기관총사수 병장: 멈춰 있는 적에게 더 세다
export const mgDamage = (atk: number, rank: number, suppressed: boolean): number => atk * (rank >= ABILITY.sergeant && suppressed ? 1 + MG.sergeantDmg : 1)

export const engineerRepair = (rank: number, spec?: Specialty): number => ENGINEER.repair * (rank >= ABILITY.corporal ? ENGINEER.corporalRepair : 1) * (spec === 'A' ? SPECIALTIES.engineer.A.repair : 1)
export const engineerRebuildSec = (spec?: Specialty): number => ENGINEER.rebuildSec * (spec === 'B' ? SPECIALTIES.engineer.B.rebuild : 1)
export const engineerReach = (rank: number): number => CARDS.engineer.range + (rank >= ABILITY.sergeant ? ENGINEER.sergeantReach : 0)
// 범위 안에서 가장 많이 상한 모래주머니(부서진 것이 먼저). busy는 다른 공병이 이미 다시 세우는 것
export function engineerTarget<T extends { col: number; row: number; hp: number; maxHp: number }>(sandbags: T[], at: { col: number; row: number }, reach: number, busy: ReadonlySet<T>): T | null {
  return sandbags.filter((b) => b.hp < b.maxHp && !busy.has(b) && withinReach(b.col - at.col, b.row - at.row, reach)).sort((p, q) => p.hp / p.maxHp - q.hp / q.maxHp)[0] ?? null
}

// ---- 새 적(T-145) ----

export const isAir = (type: EnemyType): boolean => ENEMIES[type].air === true
// 드론이 내리꽂을 아군: 자기 열에서 가장 먼저 만나는(위쪽) 산 아군
export function droneTarget<T extends Friend>(e: Pos, allies: T[]): T | null {
  return allies.filter((a) => a.alive && a.col === e.col).sort((p, q) => p.y - q.y)[0] ?? null
}
// 총 한 발의 배율: 드론은 소총과 기관총에 약하고, 전차는 같은 열(정면)에서 쏜 총을 튕겨 낸다
export function gunMult(card: CardKey, type: EnemyType, sameCol = false): number {
  if (isAir(type)) return AIR.guns.includes(card) ? AIR.mult : 1
  return type === 'tank' && sameCol && TANK.guns.includes(card) ? TANK.front : 1
}
// 위에서 떨어지는 정예의 포탄은 전차의 정면 장갑을 지나친다
export const topMult = (type: EnemyType): number => type === 'tank' ? ELITE.top : 1
export const isHeavy = (type: EnemyType): boolean => type === 'post' || (HEAVY as readonly EnemyType[]).includes(type)
// "전차 2대 · 장갑차 1대". 없으면 빈 글
export function heavyText(types: readonly EnemyType[]): string { // 이름과 수는 줄이 바뀌어도 붙어 다닌다(\u00a0)
  return (['tank', 'boss'] as const).map((k) => ({ k, n: types.filter((t) => t === k).length })).filter(({ n }) => n > 0).map(({ k, n }) => `${ENEMIES[k].name}\u00a0${n}대`).join(' · ')
}

// 진입로에서 열마다 다른 걸음(도하). 배치 구역과 하늘에서는 그대로다
export const laneWalk = (lanes: readonly number[], e: Pos & { type: EnemyType }): number => (e.y >= GRID.deployTop || isAir(e.type) ? 1 : lanes[e.col] ?? 1)
// 숨은 침투조를 찾아냈는가: 산 아군이 HIDE.near칸 안에 있거나, 저격수·통신병이 더 멀리서 본다
export function spotted(e: Pos, allies: readonly (Pos & { alive: boolean; card: CardKey })[]): boolean {
  return allies.some((a) => a.alive && dist(e, a) <= (HIDE.spotters[a.card] ?? HIDE.near) + COMBAT.tieEps)
}
// 가까운 열(좌우 side칸)에서 가장 뒷줄에 선 산 아군들. 침투조와 박격포조가 노린다. 앞줄은 지나친다
export function rearAllies<T extends Friend>(e: Pos, allies: T[], side: number = HIDE.side): T[] {
  const near = allies.filter((a) => a.alive && Math.abs(a.col - e.col) <= side)
  const rear = Math.max(...near.map((a) => a.y))
  return near.filter((a) => a.y === rear)
}

// ---- 병과 연계(docs/V2-DESIGN.md §6.3) ----
const BRANCH_KEYS = Object.keys(BRANCHES) as Branch[]
export const branchOf = (card: SoldierKey): Branch => BRANCH_KEYS.find((b) => (BRANCHES[b].cards as readonly CardKey[]).includes(card))!
// 배치된 보직(쓰러진 아군 포함) -> 켜진 병과
export function activeBranches(deployed: readonly CardKey[]): Branch[] {
  return BRANCH_KEYS.filter((b) => BRANCHES[b].cards.filter((c) => deployed.includes(c)).length >= BRANCH_MIN)
}
export const branchInterval = (card: CardKey, on: readonly Branch[]): number => (!isElite(card) && branchOf(card) === 'artillery' && on.includes('artillery') ? BRANCH_FX.interval : 1)

// 가장 많이 쓰러뜨린 병사. 같으면 먼저 쓰러뜨리기 시작한 쪽
export function aceOf(units: Iterable<{ name?: string; card: CardKey; kills?: number }>): { name: string; card: CardKey; kills: number } | undefined {
  const best = [...units].reduce<{ name?: string; card: CardKey; kills?: number } | null>((a, u) => ((u.kills ?? 0) > (a?.kills ?? 0) ? u : a), null)
  return best ? { name: best.name ?? CARDS[best.card].name, card: best.card, kills: best.kills ?? 0 } : undefined
}

// 웨이브를 막아 낸 뒤 배너 두 줄. bosses: 그 웨이브에 격파한 장갑차 수, tanks: 전차 수, lost: 그 웨이브에 잃은 저지선 수, supply: 정산으로 받은 보급
export const waveReport = (r: { wave: number; kills: number; lost: number; bosses: number; tanks?: number; supply: number }): string =>
  `${r.wave}웨이브 사수${r.bosses > 0 ? ` · 장갑차 ${r.bosses > 1 ? `${r.bosses}대 ` : ''}격파` : ''}${r.tanks ? ` · 전차 ${r.tanks > 1 ? `${r.tanks}대 ` : ''}격파` : ''}\n${r.kills}명 격퇴 · ${r.lost > 0 ? `저지선 ${r.lost}개 잃음` : '저지선 그대로'} · 보급 +${r.supply}`

// 전투 중 끝 알림. downs: 배치한 병사와 복귀까지 남은 초(서 있으면 0), left: 다 나온 뒤 남은 적 수(아직 나오는 중이면 0)
export function waveNotice(s: { downs: readonly { name: string; left: number }[]; left: number }): string {
  if (s.downs.length > 0 && s.downs.every((d) => d.left > 0)) {
    const first = s.downs.reduce((a, d) => (d.left < a.left ? d : a))
    return `모두 부상 · ${Math.ceil(first.left)}초 뒤 ${first.name} 복귀`
  }
  return s.left > 0 && s.left <= FX.noticeLeftMax ? `남은 적 ${s.left}명` : ''
}
