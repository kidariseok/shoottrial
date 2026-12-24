// 다시 할 이유(T-140): 왜 졌는지와 다음 목표를 고른다. 화면·저장 없이 계산만 한다
import { CARDS, ENEMIES, ENEMY_KEYS, LAYOUT, SOLDIER_INTRO, CARD_KEYS, UNLOCK, type CardKey, type EnemyType } from './data'
import { newEnemies, nextUnlock, type PlayRun } from './rules'
import type { Save } from './save'
import { WAVES } from './stages'

// 저지선을 잃은 사건. 전투가 아직 남기지 않는 버전의 기록도 읽으므로 모양을 직접 확인한다
type AnyEvent = { e: string; wave?: unknown; col?: unknown }
export type LineLoss = { wave: number; lost: number; col: number | null } // col: 가장 많이 잃은 열. 고르게 잃었으면 null

const count = (list: number[]): [number, number][] => [...new Set(list)].map((v) => [v, list.filter((x) => x === v).length])

// 저지선을 가장 많이 잃은 웨이브. 같으면 나중 웨이브(판이 끝난 쪽)다. 사건이 없으면 null
export function worstWave(events: readonly AnyEvent[]): LineLoss | null {
  const losses = events.flatMap(({ e, wave, col }) => (e === 'line_lost' && typeof wave === 'number' && typeof col === 'number' ? [{ wave, col }] : []))
  const top = count(losses.map((l) => l.wave)).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]
  if (!top) return null
  const [wave, lost] = top
  const cols = count(losses.filter((l) => l.wave === wave).map((l) => l.col)).sort((a, b) => b[1] - a[1])
  return { wave, lost, col: cols.length === 1 || cols[0]![1] > cols[1]![1] ? cols[0]![0] : null }
}

export const lossText = (l: LineLoss): string =>
  `${l.wave}웨이브${l.col === null ? '' : ` ${l.col + 1}번째 열`}에서 저지선 ${l.lost}개를 잃었습니다.`

// 받침이 있으면 앞의 조사, 없으면 뒤의 조사
export const josa = (word: string, on: string, off: string): string => word + ((word.charCodeAt(word.length - 1) - 0xac00) % 28 > 0 ? on : off)

// 조준·거치·설치를 눌러서 끊을 수 있는 적(V2-DESIGN §3·§6.2). 병과가 없어도 할 수 있는 대응이다
const AIMING: readonly EnemyType[] = ['rpg', 'marksman', 'mgteam', 'sapper']

// 그 적을 잘 잡는 해금 병과. 병사 소개의 "잘 잡는 적"과 이름이 똑같을 때만 고른다. 소총수는 늘 있으니 맨 나중이다
function answer(enemy: EnemyType, unlocked: readonly CardKey[]): CardKey | undefined {
  const fits = CARD_KEYS.filter((c) => unlocked.includes(c) && SOLDIER_INTRO[c].good.split(', ').includes(ENEMIES[enemy].name))
  return fits.find((c) => c !== 'rifle') ?? fits[0]
}

// 그 웨이브에 처음 나온 적, 없으면 많이 나온 적부터 보고 지금 할 수 있는 대응 하나를 고른다
export function waveAdvice(wave: number, unlocked: readonly CardKey[], squad: readonly CardKey[]): string | null {
  const def = WAVES[wave - 1]
  if (!def) return null
  const fresh = newEnemies(wave)
  const byCount = ENEMY_KEYS.filter((k) => def[k] > 0 && !fresh.includes(k)).sort((a, b) => def[b] - def[a])
  for (const enemy of [...fresh, ...byCount]) {
    const name = ENEMIES[enemy].name
    const card = answer(enemy, unlocked)
    if (card) {
      const who = josa(CARDS[card].name, '이', '가')
      const todo = squad.includes(card) ? `${SOLDIER_INTRO[card].spot}에 세우세요.` : '생활관에서 출전 준비를 눌러 편성에 넣어 보세요.'
      return `${josa(name, '은', '는')} ${who} 잘 잡습니다. ${todo}`
    }
    if (AIMING.includes(enemy)) return `${josa(name, '이', '가')} 조준하면 바로 누르세요. 공격이 끊깁니다.`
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
export type Goal = { text: string; unit: string; now: number; of: number }
type Progress = Pick<Save, 'bestWave' | 'wins' | 'bestLines' | 'wonWith'>

// 해금 → 완주 → 저지선을 더 남기기 → 다른 편성. 최고 웨이브는 "도달"이라 막아 낸 웨이브는 하나 적다
export function nextGoal(s: Progress, unlocked: readonly CardKey[]): Goal {
  const next = nextUnlock(unlocked)
  if (next) return { text: `${UNLOCK.atWave}웨이브에 도달하면 ${CARDS[next].name}`, unit: '해금한 병과', now: unlocked.length, of: CARD_KEYS.length }
  const waves = WAVES.length
  if (!s.wins) return { text: `${waves}웨이브를 막아 내기`, unit: '막아 낸 웨이브', now: Math.min(waves - 1, Math.max(0, s.bestWave - 1)), of: waves }
  const left = s.bestLines ?? 0
  if (left < LAYOUT.cols) return { text: left > 0 ? `저지선 ${left}개 넘게 남기고 이기기` : '저지선을 남기고 이기기', unit: '남긴 저지선', now: left, of: LAYOUT.cols }
  const won = CARD_KEYS.filter((c) => s.wonWith?.includes(c)).length
  return { text: '다른 편성으로 이기기', unit: '함께 이긴 병과', now: won, of: CARD_KEYS.length }
}
