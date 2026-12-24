// 생활관 대사 고르기(docs/V2-DESIGN.md §6.9): 방금 있었던 일 → 못 들은 이야기 → 들은 이야기. 화면·저장 없이 계산만 한다
import { awardMedals, daysLeft, elitesOf, frontOf, frontsDone, hasMedal } from './career'
import { MEDAL_RULE } from './data-career'
import { TALK, type Talk, type Talker, type TalkWhen } from './data-talk'
import type { PlayRun } from './rules'
import type { Save } from './save'

// said: 이번에 생활관에 들어와서 들은 줄(순서대로)
export type Ctx = { save: Save; runs: readonly PlayRun[]; said: readonly string[]; now: number }

const FRESH_MS = 60 * 60 * 1000 // 이보다 오래된 판은 "방금"이 아니다
// 방금 있었던 일. 앞에 있을수록 먼저 말한다
const NEWS = ['promoted', 'elite', 'medal', 'card', 'streak', 'win', 'lose'] as const satisfies readonly (keyof TalkWhen)[]
const AGAIN: readonly string[] = ['streak', 'win', 'lose']
const newsOf = (l: Talk): (typeof NEWS)[number] | undefined => NEWS.find((k) => l.when?.[k] !== undefined)
export const isNews = (l: Talk): boolean => newsOf(l) !== undefined

const within = (n: number, range?: readonly [number, number]): boolean => !range || (n >= range[0] && n <= range[1])

function losses(runs: readonly PlayRun[]): number {
  const at = [...runs].reverse().findIndex((r) => r.result !== 'lose')
  return at < 0 ? runs.length : at
}

export function fits({ when: w }: Talk, { save, runs, now }: Ctx): boolean {
  if (!w) return true
  const last = runs.at(-1)
  const just = last && now - last.t < FRESH_MS ? last.result : null
  return (!w.win || just === 'win')
    && (!w.lose || just === 'lose')
    && (!w.streak || (just === 'lose' && losses(runs) >= w.streak))
    && (w.promoted === undefined || frontsDone(save) === w.promoted)
    && (!w.card || save.unlocked.includes(w.card))
    && (!w.medal || hasMedal(save, w.medal))
    && (!w.elite || (w.elite === true ? elitesOf(save).length > 0 : elitesOf(save).includes(w.elite)))
    && within(daysLeft(save), w.days)
    && within(frontsDone(save), w.done)
    && (w.front === undefined || frontOf(save) === w.front)
    && save.runs >= (w.runs ?? 0)
}

export function pickTalk(who: Talker, c: Ctx, rnd: () => number = Math.random): Talk | null {
  const lines = TALK.filter((l) => l.who === who && fits(l, c))
  const heard = new Set(c.save.heard)
  const fresh = lines.filter((l) => !heard.has(l.id) && !c.said.includes(l.id))
  const any = (list: readonly Talk[]): Talk | undefined => list[Math.floor(rnd() * list.length)]
  // 같은 일은 한 번 들어와서 한 번만 말한다
  const told = new Set(TALK.filter((l) => l.who === who && c.said.includes(l.id)).map(newsOf))
  for (const kind of NEWS) {
    if (told.has(kind)) continue
    // 승패는 판마다 새로 생기므로 다 들었으면 들은 말이라도 다시 한다. 진급·훈장 같은 일은 한 번만 말한다
    const again = AGAIN.includes(kind) ? any(lines.filter((l) => newsOf(l) === kind)) : undefined
    const news = fresh.find((l) => newsOf(l) === kind) ?? again
    if (news) return news
  }
  const mine = c.said.filter((id) => lines.some((l) => l.id === id))
  const story = fresh.filter((l) => !isNews(l))
  const again = lines.filter((l) => !isNews(l) && l.id !== mine.at(-1))
  // 지금 처지에 맞는 이야기를 아무 때나 하는 이야기보다 먼저 한다
  return any(story.filter((l) => l.when)) ?? any(story) ?? any(again) ?? null
}

export const storyCount = (s: Pick<Save, 'heard'>, who: Talker): number => TALK.filter((l) => l.who === who && s.heard?.includes(l.id)).length

// 들은 이야기를 적는다. 박취사의 이야기를 다 채우면 짬밥장을 함께 준다
export function hearLine(s: Save, id: string): Save {
  const next: Save = { ...s, heard: [...new Set([...(s.heard ?? []), id])] }
  return storyCount(next, 'park') >= MEDAL_RULE.stories ? awardMedals(next, ['mess']) : next
}
