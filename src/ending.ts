// 전쟁이 끝나는 날(T-148): 언제 보여 줄지, 증서에 적을 사실, 마지막 말을 고른다. 화면·저장 없이 계산만 한다
import { elitesOf, frontsDone, hasMedal, heldOf } from './career'
import { CARD_KEYS, ROOKIE, type CardKey } from './data'
import { CAREER, CAREER_RANKS, ELITES, FRONTS, MEDAL_KEYS, type EliteId, type MedalId } from './data-career'
import type { Talker } from './data-talk'
import { notWonWith } from './goals'
import type { PlayRun } from './rules'
import type { Save } from './save'

export const warOver = (s: Save): boolean => frontsDone(s) === FRONTS.length
export const endingDue = (s: Save): boolean => warOver(s) && !s.discharged

// 이긴 판에서 함께한 병과, 많이 함께한 순. 소총수는 이 사람 자신이라 뺀다
// ponytail: 남아 있는 판 기록(최근 50판)에서만 센다. 저장에 병과마다 이긴 수가 생기면 그것을 쓴다
export function matesOf(runs: readonly PlayRun[]): CardKey[] {
  const won = runs.filter((r) => r.result === 'win').map((r) => r.events.flatMap((e) => (e.e === 'card_buy' ? [e.card] : [])))
  const score = (c: CardKey): number => won.reduce((n, cards) => n + (cards.includes(c) ? 1000 : 0) + cards.filter((x) => x === c).length, 0)
  return CARD_KEYS.filter((c) => c !== ROOKIE.card && score(c) > 0).sort((a, b) => score(b) - score(a))
}

export type Discharge = {
  rank: string
  days: number
  waves: number
  runs: number
  wins: number | null // 저장에 없으면 null
  medals: MedalId[]
  elites: EliteId[]
  mate: CardKey | null
  day: number | null // 전역 날짜. 처음 볼 때는 오늘, 다시 볼 때는 전쟁을 끝낸 판의 날짜. 기록이 없으면 null
}
export function dischargeOf(s: Save, runs: readonly PlayRun[], now: number): Discharge {
  return {
    rank: CAREER_RANKS[FRONTS.length]!.name,
    days: CAREER.days,
    waves: heldOf(s).reduce((a, b) => a + b, 0),
    runs: s.runs,
    wins: s.wins ?? null,
    medals: MEDAL_KEYS.filter((id) => hasMedal(s, id)),
    elites: elitesOf(s),
    mate: matesOf(runs)[0] ?? null,
    day: s.discharged ? (runs.find((r) => r.front === FRONTS.length - 1 && r.result === 'win')?.t ?? null) : now,
  }
}

// 마지막 말. 위에서부터 처음 맞는 것을 한다. 마지막 줄은 누구에게나 맞는다
const losses = (s: Save): number => Math.max(0, s.runs - (s.wins ?? 0))
const stubborn = (s: Save): boolean => s.wins !== undefined && losses(s) >= 10 && losses(s) > s.wins
const FAREWELLS: Record<Talker, readonly { when?: (s: Save) => boolean; text: string }[]> = {
  park: [
    { when: (s) => hasMedal(s, 'mess'), text: '내 얘기를 다 들어 준 사람은 너뿐이다. 국밥은 평생 반값… 아니다. 넌 공짜다.' },
    { when: stubborn, text: '그렇게 깨지고도 밥은 꼭 먹고 다시 나가더라. 그래서 이긴 거다.' },
    { when: (s) => elitesOf(s).length === ELITES.length, text: '정예 다섯을 다 데려온 사람한테 내가 무슨 말을 하겠냐. 밥이나 먹고 가라.' },
    { when: (s) => s.runs > 0 && s.runs <= 10, text: '밥 몇 번 먹였다고 벌써 전역이냐. 빠르다, 너.' },
    { text: '전역 축하한다. 마지막 밥은 꾹꾹 눌러 담았다. 다 먹고 가라.' },
  ],
  lee: [
    { when: (s) => hasMedal(s, 'intact'), text: '저지선 하나 안 내준 날, 나는 봤다. 철벽은 너였다.' },
    { when: (s) => hasMedal(s, 'all'), text: '열두 병과가 모두 네 등을 보고 싸웠다. 나도 그랬다.' },
    { when: stubborn, text: '졌던 자리에 다시 서는 걸 봤다. 그게 제일 어려운 사격이다.' },
    { when: (s) => hasMedal(s, 'counter'), text: '네가 끊은 조준, 내가 다 셌다. 눈이 좋다. 인정한다.' },
    { text: '가라. 뒤돌아보지 말고. …사진은 보내라.' },
  ],
}
export const farewell = (s: Save, who: Talker): string => FAREWELLS[who].find((l) => !l.when || l.when(s))!.text

// 전역한 뒤에도 남은 일 한 줄
export function leftText(s: Save): string {
  const elites = ELITES.length - elitesOf(s).length
  const medals = MEDAL_KEYS.filter((id) => !hasMedal(s, id)).length
  const cards = notWonWith(s).length
  const left = [elites && `정예 ${elites}종`, medals && `훈장 ${medals}개`, cards && `함께 이겨 볼 병과 ${cards}종`].filter(Boolean)
  return left.length ? `아직 남은 것: ${left.join(' · ')}` : '모두 이뤘습니다. 다른 편성으로 다시 이겨 보세요.'
}
