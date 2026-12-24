// 훈장 판정(docs/V2-DESIGN.md §6.9). 판이 끝난 순간의 사실만 보고 새로 받을 훈장을 고른다. 화면·저장 없이 계산만 한다
import type { CardKey } from './data'
import type { MedalId } from './data-career'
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

// s: 이 판의 기록(held·wins·wonWith)을 이미 더한 저장. 이미 받은 훈장은 빼고 돌려준다
// T-143이 속을 채운다
export function medalsEarned(_s: Save, _run: RunFacts): MedalId[] {
  return []
}

// 저장만 보고 이미 받았어야 할 훈장. 훈장이 생기기 전의 기록을 인정할 때 생활관이 부른다. 이미 받은 훈장은 뺀다
// T-143이 속을 채운다
export function medalsOwed(_s: Save): MedalId[] {
  return []
}
