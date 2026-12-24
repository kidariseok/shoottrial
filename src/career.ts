// 전역까지의 성장(docs/V2-DESIGN.md §6.9): 남은 날·계급·유공·훈장을 저장에서 계산한다. 화면·저장 없이 계산만 한다
import { CAREER, CAREER_RANKS, ELITES, FRONTS, LEVELS, MEDALS, type EliteId, type MedalId } from './data-career'
import { LAYOUT, type CardKey } from './data'
import type { Save } from './save'

type Progress = Pick<Save, 'bestWave' | 'wins' | 'held'>

const clampWave = (n: number): number => Math.min(CAREER.waves, Math.max(0, Math.floor(n)))

// 전선마다 막아 낸 웨이브의 최고치. held가 없는 예전 저장은 위병소 기록에서 채운다(bestWave는 "도달"이라 하나 뺀다)
export function heldOf(s: Progress): number[] {
  const gate = s.wins ? CAREER.waves : clampWave(s.bestWave - 1)
  return FRONTS.map((_, i) => Math.max(clampWave(s.held?.[i] ?? 0), i === 0 && !s.held ? gate : 0))
}

export const frontDone = (s: Progress, i: number): boolean => heldOf(s)[i] === CAREER.waves
// 앞에서부터 이어서 끝낸 전선 수
export function frontsDone(s: Progress): number {
  const n = heldOf(s).findIndex((h) => h < CAREER.waves)
  return n < 0 ? FRONTS.length : n
}
// 갈 수 있는 전선: 앞 전선을 끝냈고 전투가 만들어져 있다
export const frontOpen = (s: Progress, i: number): boolean => !!FRONTS[i]?.ready && i <= frontsDone(s)
// 이번에 나갈 전선: 고른 곳. 고른 적이 없거나 못 가는 곳이면 갈 수 있는 가장 먼 곳
export function frontOf(s: Progress & Pick<Save, 'front'>): number {
  if (s.front !== undefined && frontOpen(s, s.front)) return s.front
  return FRONTS.reduce((far, _, i) => (frontOpen(s, i) ? i : far), 0)
}

const daysOf = (held: readonly number[]): number =>
  held.reduce((sum, h) => sum + h * CAREER.dayPerWave + (h === CAREER.waves ? CAREER.dayPerFront : 0), 0)
export const daysLeft = (s: Progress): number => CAREER.days - daysOf(heldOf(s))
export const dDay = (days: number): string => (days > 0 ? `D-${days}` : '전역')
export const servedRatio = (s: Progress): number => 1 - daysLeft(s) / CAREER.days

export const careerRank = (s: Progress): string => CAREER_RANKS[frontsDone(s)]!.name
// 이름 위에 다는 호칭. 고른 훈장의 호칭이 있으면 그것, 없으면 계급에 딸린 호칭
export const careerTitle = (s: Progress & Pick<Save, 'badge' | 'medals'>): string =>
  s.badge && s.badge in MEDALS && s.medals?.[s.badge] !== undefined ? MEDALS[s.badge as MedalId].title : CAREER_RANKS[frontsDone(s)]!.title

export type Gain = { days: number; merit: number; rank: string | null } // 줄어든 날, 얻은 유공, 진급했으면 새 계급
// 판이 끝났을 때 한 번 부른다. held: 이번 판에 막아 낸 웨이브 수
export function recordHeld(s: Save, front: number, held: number): { save: Save; gain: Gain } {
  const before = heldOf(s)
  const now = clampWave(held)
  const fresh = Math.max(0, now - before[front]!)
  const merit = fresh * CAREER.meritNew + (now - fresh) * CAREER.meritAgain
  const save: Save = { ...s, held: before.map((h, i) => (i === front ? Math.max(h, now) : h)), merit: meritOf(s) + merit }
  return { save, gain: { days: daysLeft(s) - daysLeft(save), merit, rank: frontsDone(save) > frontsDone(s) ? careerRank(save) : null } }
}

// 쓸 수 있는 유공. 유공이 생기기 전의 저장은 이미 막아 낸 웨이브만큼 받는다
export const meritOf = (s: Progress & Pick<Save, 'merit'>): number => s.merit ?? heldOf(s).reduce((a, b) => a + b, 0) * CAREER.meritNew

// 훈장은 받은 날의 남은 날수를 함께 적는다. 이미 받은 것은 그대로 둔다
export const awardMedals = (s: Save, ids: readonly MedalId[]): Save => ({
  ...s,
  medals: { ...Object.fromEntries(ids.map((id) => [id, daysLeft(s)])), ...s.medals },
})
export const hasMedal = (s: Pick<Save, 'medals'>, id: MedalId): boolean => s.medals?.[id] !== undefined

// 정예를 증명하는 법을 말로 적는다
export const proofText = (lines: number): string => (lines >= LAYOUT.cols ? '저지선을 하나도 잃지 않고' : `저지선 ${lines}개 이상 남기고`)
// 증명해서 얻은 정예 병과. 정예가 생기기 전의 저장은 위병소에서 남긴 저지선으로 계산한다
export const elitesOf = (s: Pick<Save, 'elites' | 'bestLines'>): EliteId[] =>
  ELITES.filter((e, i) => s.elites?.includes(e.id) ?? (i === 0 && (s.bestLines ?? 0) >= e.lines)).map((e) => e.id)
// 이긴 판에 한 번, bestLines를 고치기 전에 부른다. 새로 얻었으면 elite에 담는다
export function proveElite(s: Save, front: number, lines: number): { save: Save; elite: EliteId | null } {
  const e = ELITES[front]
  const had = elitesOf(s)
  const elite = e && lines >= e.lines && !had.includes(e.id) ? e.id : null
  return { save: { ...s, elites: elite ? [...had, elite] : had }, elite }
}
// 이번 판에 데려갈 정예: 고른 정예. 고른 적이 없으면 가장 나중에 얻은 정예, 데려가지 않기로 했거나 아직 만들지 않은 정예면 없다
export function eliteOf(s: Pick<Save, 'elites' | 'bestLines' | 'elite'>): EliteId | null {
  const mine = elitesOf(s).filter((id) => ELITES.some((e) => e.id === id && e.ready))
  return s.elite === undefined ? (mine.at(-1) ?? null) : (mine.find((id) => id === s.elite) ?? null)
}

export const levelOf = (s: Pick<Save, 'levels'>, card: CardKey): number => Math.min(LEVELS.max, Math.max(1, s.levels?.[card] ?? 1))
export const levelCost = (level: number): number | null => LEVELS.cost[level - 1] ?? null
// 공격력과 HP에 곱한다
export const levelMult = (level: number): number => 1 + (level - 1) * LEVELS.perLevel
// 유공을 내고 한 레벨 올린다. 모자라거나 끝까지 올렸으면 null
export function raiseLevel(s: Save, card: CardKey): Save | null {
  const level = levelOf(s, card)
  const cost = levelCost(level)
  if (cost === null || meritOf(s) < cost) return null
  return { ...s, merit: meritOf(s) - cost, levels: { ...s.levels, [card]: level + 1 } }
}
