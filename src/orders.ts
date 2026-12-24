// 작전 카드가 지금 편성에 얼마나 듣는지 한 줄로 적는다(T-140). 화면 없이 계산만 한다
import { COMMAND, COVER, ECONOMY, ORDERS, RANKS, SUPPRESS, type Branch, type CardKey, type Mods, type Specialty } from './data'
import { gainCommand, grenadeCost, grenadeDamage, mineTokens } from './rules'

export type OrderUnit = { card: CardKey; rank: number; spec?: Specialty; backRow: boolean; covered: boolean } // covered: 모래주머니 바로 뒤
export type OrderState = { units: readonly OrderUnit[]; mods: Mods; wave: number; support: number; sandbags: number; branches: readonly Branch[] }

// 아래 세 목록은 전투(units.ts tickAllies, 정예는 elites.ts)가 배율을 곱하는 병과다. tests/orders.test.ts가 전투 코드와 견준다
export const SMALL_ARMS: readonly CardKey[] = ['rifle', 'mg', 'miner', 'chem', 'commando', 'shingung', 'ugv', 'heli'] // 철갑탄
export const CRIT_CARDS: readonly CardKey[] = [...SMALL_ARMS, 'sniper'] // 급소 사격
export const AIMED: readonly CardKey[] = [...CRIT_CARDS, 'antitank'] // 맨 뒷줄 보너스. 포탄·바람은 빠진다
export const NO_INTERVAL: readonly CardKey[] = ['medic', 'signal'] // 공격 간격이 없어 빨라지지 않는다

const num = (v: number): string => String(Math.round(v * 10) / 10)

// 병사 수로 셀 수 있는 카드: 이 카드를 받는 병사인가
const TAKES: Record<string, (u: OrderUnit) => boolean> = {
  ap: (u) => SMALL_ARMS.includes(u.card),
  doctrine: (u) => (SUPPRESS.perHit[u.card] ?? 0) > 0,
  rapid: (u) => !NO_INTERVAL.includes(u.card),
  crit: (u) => CRIT_CARDS.includes(u.card),
  tower: (u) => u.backRow && AIMED.includes(u.card),
  trench: (u) => u.covered && !NO_INTERVAL.includes(u.card),
  plates: () => true,
  kit: () => true,
  promote: (u) => u.rank < RANKS.max,
}

export function orderNow(id: string, s: OrderState): string | null {
  const got = ORDERS[id]?.mods
  if (!got) return null
  const after = { ...s.mods }
  for (const k of Object.keys(got) as (keyof Mods)[]) after[k] += got[k] ?? 0
  const takes = TAKES[id]
  if (takes) {
    const n = s.units.filter(takes).length
    if (n === 0) return '지금은 적용되는 병사가 없습니다'
    return id === 'promote' ? `지금 ${n}명 중 1명이 진급` : `지금 ${n}명에게 적용`
  }
  const miners = s.units.filter((u) => u.card === 'miner')
  switch (id) {
    case 'he': {
      const mortars = s.units.filter((u) => u.card === 'mortar').length
      return `지금 박격포병 ${mortars}명 · 수류탄 피해 ${Math.round(grenadeDamage(s.wave, s.mods))} → ${Math.round(grenadeDamage(s.wave, after))}`
    }
    case 'fortify': return `모래주머니 ${s.sandbags}개의 HP ${num(COVER.allyHp * (1 + s.mods.coverHp))} → ${num(COVER.allyHp * (1 + after.coverHp))}`
    case 'wire': return `지뢰 구역의 적 속도 ${num((1 - s.mods.wire) * 100)}% → ${num((1 - after.wire) * 100)}%`
    case 'liaison': return `남은 포병대 지원 ${s.support}회 → ${s.support + (got.support ?? 0)}회`
    case 'grenades': return `수류탄 지휘력 ${grenadeCost(s.mods)} → ${grenadeCost(after)}`
    case 'minefield': return `준비 때 받는 지뢰 ${mineTokens(miners) + s.mods.mines}개 → ${mineTokens(miners) + after.mines}개`
    case 'convoy': return `웨이브 기본 보급 ${ECONOMY.baseIncome + s.mods.income} → ${ECONOMY.baseIncome + after.income}`
    case 'hq': return `지휘력 10초에 ${num(regen(s.mods, s.branches))} → ${num(regen(after, s.branches))}`
    default: return null
  }
}

const regen = (mods: Mods, branches: readonly Branch[]): number => Math.min(COMMAND.max, gainCommand(0, 10, 0, mods, branches))
