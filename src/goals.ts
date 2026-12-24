// 다시 할 이유(T-140): 왜 졌는지와 다음 목표를 고른다. 화면·저장 없이 계산만 한다
import { AIM, AIM_TIP, CARDS, ENEMIES, ENEMY_KEYS, LAYOUT, SOLDIER_INTRO, CARD_KEYS, UNLOCK, type CardKey, type EnemyType } from './data'
import { daysLeft, elitesOf, frontDone, frontOf, frontOpen, frontsDone, heldOf, proofText, type Gain } from './career'
import { CAREER, ELITES, FRONTS, type EliteId, type MedalId } from './data-career'
import { newEnemies, nextUnlock, type PlayRun } from './rules'
import type { Save } from './save'
import { stageOf, WAVES } from './stages'

// 저지선을 잃은 사건. 전투가 아직 남기지 않는 버전의 기록도 읽으므로 모양을 직접 확인한다
type AnyEvent = { e: string; wave?: unknown; col?: unknown; type?: unknown }
export type LineLoss = {
  wave: number // 가장 많이 잃은 웨이브. 같으면 나중 웨이브
  lost: number // 그 웨이브에서 잃은 수
  cols: { col: number; n: number }[] // 그 웨이브에서 열마다 뚫린 횟수, 많은 순. 합은 lost와 같다
  by: EnemyType[] // 그 웨이브에서 뚫은 적, 많은 순. 기록에 없으면 비어 있다
  end: { wave: number; lost: number } // 진 웨이브와 거기서 잃은 수
  total: number // 판 전체에서 잃은 수
  revived: boolean // 저지선은 열마다 하나라, 그보다 많이 잃었으면 부활한 판이다
}

const count = <T>(list: readonly T[]): [T, number][] => [...new Set(list)].map((v) => [v, list.filter((x) => x === v).length])
const isEnemy = (t: unknown): t is EnemyType => (ENEMY_KEYS as readonly unknown[]).includes(t)

// endWave: 판이 끝난 웨이브. 사건이 없으면 null
export function worstWave(events: readonly AnyEvent[], endWave: number): LineLoss | null {
  const losses = events.flatMap(({ e, wave, col, type }) => (e === 'line_lost' && typeof wave === 'number' && typeof col === 'number' ? [{ wave, col, type }] : []))
  const top = count(losses.map((l) => l.wave)).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]
  if (!top) return null
  const [wave, lost] = top
  const here = losses.filter((l) => l.wave === wave)
  return {
    wave,
    lost,
    cols: count(here.map((l) => l.col)).sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([col, n]) => ({ col, n })),
    by: count(here.map((l) => l.type).filter(isEnemy)).sort((a, b) => b[1] - a[1]).map(([t]) => t),
    end: { wave: endWave, lost: losses.filter((l) => l.wave === endWave).length },
    total: losses.length,
    revived: losses.length > LAYOUT.cols,
  }
}

// 웨이브에서 잃은 수와 열마다 뚫린 횟수를 나눠 적는다
export function lossText({ wave, lost, cols, end, total, revived }: LineLoss): string {
  const n = cols[0]!.n
  const most = cols.filter((c) => c.n === n)
  const names = `${most.map((c) => c.col + 1).join('·')}번째 열`
  const where = cols.length === 1 ? `${lost > 1 ? '모두 ' : ''}${names}이 뚫렸습니다.` : `${names}이 ${n}번${most.length > 1 ? '씩' : '으로'} ${most.length < cols.length ? '가장 많이 ' : ''}뚫렸습니다.`
  const out = [end.wave === wave ? `${wave}웨이브에서 저지선 ${lost}개를 잃었습니다${revived && total === lost ? '(부활 포함)' : ''}.` : `${wave}웨이브에서 저지선을 가장 많이(${lost}개) 잃었습니다.`, where]
  if (end.wave !== wave) out.push(end.lost > 0 ? `그 뒤 ${end.wave}웨이브에서 ${end.lost}개를 더 잃고 졌습니다.` : `판은 ${end.wave}웨이브에서 끝났습니다.`)
  if (revived && total > lost) out.push(`이 판에서 잃은 저지선은 부활 포함 ${total}개입니다.`)
  return out.join(' ')
}

// 받침이 있으면 앞의 조사, 없으면 뒤의 조사
export const josa = (word: string, on: string, off: string): string => word + ((word.charCodeAt(word.length - 1) - 0xac00) % 28 > 0 ? on : off)

// 조준·거치를 눌러서 끊을 수 있는 적(V2-DESIGN §3·§6.2). 병과가 없어도 할 수 있는 대응이다. 폭파조는 조준하지 않는다
const AIMING = Object.keys(AIM) as EnemyType[]

// 그 적을 잘 잡는 해금 병과. 병사 소개의 "잘 잡는 적"과 이름이 똑같을 때만 고른다. 소총수는 늘 있으니 맨 나중이다
function answer(enemy: EnemyType, unlocked: readonly CardKey[]): CardKey | undefined {
  const fits = CARD_KEYS.filter((c) => unlocked.includes(c) && SOLDIER_INTRO[c].good.split(', ').includes(ENEMIES[enemy].name))
  return fits.find((c) => c !== 'rifle') ?? fits[0]
}

// 실제로 뚫은 적(by)을 알면 그 적부터, 모르면 그 웨이브에 처음 나온 적, 많이 나온 적 순으로 보고 지금 할 수 있는 대응 하나를 고른다
export function waveAdvice(wave: number, unlocked: readonly CardKey[], squad: readonly CardKey[], by: readonly EnemyType[] = [], waves = WAVES): string | null {
  const def = waves[wave - 1]
  if (!def) return null
  const fresh = newEnemies(wave, [], waves)
  const byCount = ENEMY_KEYS.filter((k) => def[k] > 0 && !fresh.includes(k)).sort((a, b) => def[b] - def[a])
  for (const enemy of [...by, ...fresh, ...byCount]) {
    // 어떤 적이 뚫었는지 모르면서 그 적 탓인 것처럼 적지 않는다
    const name = `${by.includes(enemy) ? '저지선을 뚫은' : `${wave}웨이브에 나온`} ${ENEMIES[enemy].name}`
    const card = answer(enemy, unlocked)
    if (card) {
      const who = josa(CARDS[card].name, '이', '가')
      const todo = squad.includes(card) ? `${SOLDIER_INTRO[card].spot}에 세우세요.` : '생활관에서 출전 준비를 눌러 편성에 넣어 보세요.'
      return `${josa(name, '은', '는')} ${who} 잘 잡습니다. ${todo}`
    }
    if (AIMING.includes(enemy)) return `${josa(name, '이', '가')} ${AIM_TIP}`
  }
  return null
}

// 최고 기록을 넘겼을 때만. 첫 판은 견줄 기록이 없어 말하지 않는다
export const recordText = (before: number, wave: number): string | null =>
  before > 0 && wave > before ? `최고 기록 ${before}웨이브 → ${wave}웨이브` : null

// 진 판이 바로 앞 판보다 나아졌을 때만 한 줄. 그대로거나 못했으면 말하지 않는다
// 진 판은 결국 저지선을 다 잃으므로, 같은 웨이브면 그 웨이브에 들어서기 전까지 잃은 수를 견준다
type RunLike = Pick<PlayRun, 'result' | 'wave'> & { events: readonly AnyEvent[] }
const lostBefore = (r: RunLike): number => r.events.filter((e) => e.e === 'line_lost' && typeof e.wave === 'number' && e.wave < r.wave).length
export function betterText(prev: RunLike | undefined, now: RunLike): string | null {
  if (!prev || prev.result === 'win' || now.result !== 'lose') return null
  if (now.wave > prev.wave) return `지난 판보다 ${now.wave - prev.wave}웨이브 더 버텼습니다.`
  const saved = lostBefore(prev) - lostBefore(now)
  return now.wave === prev.wave && saved > 0 ? `지난 판보다 저지선을 ${saved}개 덜 잃고 ${now.wave}웨이브를 맞았습니다.` : null
}

// 게시판의 최근 전적
export const RESULT_NAMES = { win: '승리', lose: '패배', quit: '중단' } as const
export const clock = (sec: number): string => (sec < 60 ? `${Math.round(sec)}초` : `${Math.floor(Math.round(sec) / 60)}분 ${Math.round(sec) % 60}초`)

// 다음 목표 하나. now/of는 진행 막대, unit은 막대 옆에 적는 말이다
export type Goal = { text: string; unit: string; now: number; of: number; done?: true } // done: 더 남은 목표가 없다
export const goalLabel = (g: Goal): string => (g.done ? '목표 달성' : '다음 목표')
type Progress = Pick<Save, 'bestWave' | 'wins' | 'bestLines' | 'wonWith' | 'held' | 'front' | 'elites'>

// 받침이 ㄹ이거나 없으면 "로", 아니면 "으로"
const toward = (word: string): string => {
  const last = (word.charCodeAt(word.length - 1) - 0xac00) % 28
  return word + (last === 0 || last === 8 ? '로' : '으로')
}

// 해금 → 그 전선 완주 → 정예 증명 → 다음 전선 → 다른 편성. front: 싸운 전선. 생략하면 이번에 나갈 전선
export function nextGoal(s: Progress, unlocked: readonly CardKey[], front = frontOf(s)): Goal {
  const next = nextUnlock(unlocked, front)
  if (next) return { text: `${UNLOCK.atWave}웨이브에 도달하면 ${CARDS[next].name}`, unit: '해금한 병과', now: unlocked.length, of: CARD_KEYS.length }
  const waves = stageOf(front).waves.length
  if (!frontDone(s, front)) return { text: stageOf(front).legs ? `${FRONTS[front]!.name}: ${waves}웨이브까지 나아가기` : `${FRONTS[front]!.name}에서 ${waves}웨이브 막아 내기`, unit: '막아 낸 웨이브', now: heldOf(s)[front]!, of: waves }
  const elite = ELITES[front]!
  const proven = elitesOf(s)
  if (!proven.includes(elite.id)) return { text: `${proofText(elite.lines)} 이기면 ${elite.name}`, unit: '증명한 정예 병과', now: proven.length, of: ELITES.length }
  const far = frontsDone(s)
  if (far !== front && frontOpen(s, far)) return { text: `${toward(FRONTS[far]!.name)} 나아가기`, unit: '끝낸 전선', now: far, of: FRONTS.length }
  const won = CARD_KEYS.filter((c) => s.wonWith?.includes(c)).length
  const all = { unit: '함께 이긴 병과', now: won, of: CARD_KEYS.length }
  return won < all.of ? { text: '다른 편성으로 이기기', ...all } : { text: '모든 병과와 함께 이겼습니다', ...all, done: true }
}

// 그 전선에서 도달해 본 웨이브. 저장에는 막아 낸 수만 있다. 하나도 못 막았으면 견줄 기록이 없는 것으로 본다
export function reachedOf(s: Progress, front: number): number {
  const held = heldOf(s)[front]!
  return held && Math.min(CAREER.waves, held + 1)
}

// 날이 줄지 않은 까닭과 다음에 할 일. s: 이번 판을 더한 저장, held: 이번 판에 막아 낸 웨이브
export function stillText(s: Progress, front: number, held: number): string {
  if (frontDone(s, front)) {
    const far = frontsDone(s)
    const todo = far >= FRONTS.length ? '전쟁은 이미 끝났습니다.' : frontOpen(s, far) ? `${toward(FRONTS[far]!.name)} 나아가면 줄어듭니다.` : `다음 전선 ${josa(FRONTS[far]!.name, '은', '는')} 준비 중입니다.`
    return `이미 끝낸 전선이라 날이 줄지 않습니다. ${todo}`
  }
  const next = heldOf(s)[front]! + 1
  const days = CAREER.dayPerWave + (next === CAREER.waves ? CAREER.dayPerFront : 0)
  return `${held > 0 ? '이미 막아 본 웨이브라 날이 줄지 않았습니다.' : '막아 낸 웨이브가 없습니다.'} ${next}웨이브를 막으면 ${days}일이 줄어듭니다.`
}

// 결과 화면에서 한 장씩 축하할 처음 있는 일. done: 끝낸 전선 수(CAREER_RANKS의 순서)
export type Moment =
  | { kind: 'rank'; done: number }
  | { kind: 'medal'; id: MedalId }
  | { kind: 'elite'; id: EliteId }
  | { kind: 'front'; front: number; open: boolean }
export function momentsOf(after: Progress, c: { gain: Gain; medals: readonly MedalId[]; elite: EliteId | null }): Moment[] {
  const done = frontsDone(after)
  return [
    ...(c.gain.rank ? [{ kind: 'rank', done } as const] : []),
    ...c.medals.map((id) => ({ kind: 'medal', id }) as const),
    ...(c.elite ? [{ kind: 'elite', id: c.elite } as const] : []),
    ...(c.gain.rank && done < FRONTS.length ? [{ kind: 'front', front: done, open: frontOpen(after, done) } as const] : []),
  ]
}
// 이번 판 앞뒤의 남은 날
export const daySpan = (before: Progress, gain: Gain): { from: number; to: number } => ({ from: daysLeft(before), to: daysLeft(before) - gain.days })

// 결과 화면 제목에 쓰는 땅 이름. "철책 돌파 사수"가 되지 않게 한다
export const placeOf = (front: number): string => FRONTS[front]!.name.replace(' 돌파', '')

// 아직 함께 이기지 않은 병과. 첫 승리 전에는 모두 해당해 뜻이 없으므로 비운다
export const notWonWith = (s: Progress): CardKey[] => (s.wins ? CARD_KEYS.filter((c) => !s.wonWith?.includes(c)) : [])
