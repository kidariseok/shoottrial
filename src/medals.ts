// 훈장 판정(docs/V2-DESIGN.md §6.9). 판이 끝난 순간의 사실만 보고 새로 받을 훈장을 고른다. 화면·저장 없이 계산만 한다
import { frontDone, hasMedal, heldOf } from './career'
import { CARD_KEYS, LAYOUT, RANKS, type CardKey } from './data'
import { FRONTS, MEDAL_KEYS, MEDAL_RULE, type MedalId } from './data-career'
import type { LogEvent } from './rules'
import type { Save } from './save'

// 전투가 판 끝에 넘긴다(BattleScene.finish)
export type RunFacts = {
  front: number // FRONTS 순서
  win: boolean
  held: number // 막아 낸 웨이브
  lines: number // 남은 저지선
  squad: readonly CardKey[]
  fellBefore: boolean // 이 판 전에 이 전선에서 진 적이 있다
  counters: number // 조준을 끊은 횟수
  armor: number // 부순 장갑차
  events: readonly LogEvent[] // 병장 진급(merge rank 4), K9 한 번의 처치 수(fire_support)는 여기서 센다
}

type Check = Partial<Record<MedalId, boolean>>
const pick = (s: Save, got: Check): MedalId[] => MEDAL_KEYS.filter((id) => got[id] && !hasMedal(s, id))
const wonAll = (s: Save): boolean => CARD_KEYS.every((c) => s.wonWith?.includes(c))

// s: 이 판의 기록(held·wins·wonWith)을 이미 더한 저장. 이미 받은 훈장은 빼고 MEDALS 순서로 돌려준다
// how에 "이긴다·지킨다"가 있으면 이긴 판에서만, "한 판에서 …"는 지거나 중단해도 받는다
export function medalsEarned(s: Save, run: RunFacts): MedalId[] {
  const { win, events } = run
  return pick(s, {
    ...(win ? { [FRONTS[run.front]!.id]: true } : {}), // 전선 훈장의 id는 전선의 id와 같다
    first: run.held >= MEDAL_RULE.firstWave,
    intact: win && run.lines >= LAYOUT.cols,
    comeback: win && run.fellBefore,
    counter: run.counters >= MEDAL_RULE.counters,
    veteran: events.filter((e) => e.e === 'merge' && e.rank >= RANKS.max).length >= MEDAL_RULE.veterans,
    armor: run.armor >= MEDAL_RULE.armor,
    gunner: events.some((e) => e.e === 'fire_support' && e.kills >= MEDAL_RULE.gunnerKills),
    all: win && wonAll(s),
  })
}

// 저장만 보고 이미 받았어야 할 훈장. 훈장이 생기기 전의 기록을 인정할 때 생활관이 부른다. 이미 받은 훈장은 뺀다
export const medalsOwed = (s: Save): MedalId[] =>
  pick(s, {
    ...Object.fromEntries(FRONTS.map((f, i) => [f.id, frontDone(s, i)])),
    first: heldOf(s).some((h) => h >= MEDAL_RULE.firstWave),
    intact: (s.bestLines ?? 0) >= LAYOUT.cols,
    all: wonAll(s),
  })
