import { describe, expect, it } from 'vitest'
import { CARD_KEYS } from '../src/data'
import { ELITES, MEDAL_KEYS, type MedalId } from '../src/data-career'
import { dischargeOf, endingDue, farewell, leftText, matesOf } from '../src/ending'
import type { PlayRun } from '../src/rules'
import { defaultSave, type Save } from '../src/save'

const over: Save = { ...defaultSave(), firstRun: false, held: [10, 10, 10, 10, 10], runs: 30, wins: 20 }
const medals = (...ids: MedalId[]): Partial<Save> => ({ medals: Object.fromEntries(ids.map((id) => [id, 0])) })
const run = (result: PlayRun['result'], cards: string[], more: Partial<PlayRun> = {}): PlayRun =>
  ({ t: 1, result, wave: 10, sec: 60, events: cards.map((card) => ({ e: 'card_buy', card, rank: 1 })), ...more }) as PlayRun

describe('보여 줄 때', () => {
  it('다섯 전선을 끝냈고 아직 전역하지 않았을 때만', () => {
    expect(endingDue(over)).toBe(true)
    expect(endingDue({ ...over, discharged: 1 })).toBe(false)
    expect(endingDue({ ...over, held: [10, 10, 10, 10, 9] })).toBe(false)
    expect(endingDue({ ...over, held: [10, 10, 9, 10, 10] })).toBe(false)
    expect(endingDue(defaultSave())).toBe(false)
  })
})

describe('함께한 병사', () => {
  it('이긴 판 수로 세고, 같으면 데려온 수로 가른다. 소총수(본인)와 진 판은 빼고 센다', () => {
    const runs = [run('win', ['rifle', 'rifle', 'mg', 'cook', 'cook']), run('win', ['mg', 'cook']), run('win', ['medic', 'medic', 'medic', 'medic']), run('lose', ['signal', 'signal'])]
    expect(matesOf(runs)).toEqual(['cook', 'mg', 'medic'])
    expect(matesOf([])).toEqual([])
  })
})

describe('증서에 적을 사실', () => {
  it('저장에 있는 값만 적는다', () => {
    const d = dischargeOf({ ...over, ...medals('buffer', 'gate'), elites: ['k9'] }, [run('win', ['mg'])], 777)
    expect(d).toEqual({ rank: '예비역 병장', days: 1000, waves: 50, runs: 30, wins: 20, medals: ['gate', 'buffer'], elites: ['k9'], mate: 'mg', day: 777 })
  })
  it('없는 값은 지어내지 않는다', () => {
    const { wins: _, ...rest } = over
    expect(dischargeOf(rest, [], 777)).toMatchObject({ wins: null, mate: null, medals: [], elites: [] })
  })
  it('다시 볼 때는 전쟁을 끝낸 첫 판의 날짜를 쓰고, 기록이 없으면 날짜를 뺀다', () => {
    const seen = { ...over, discharged: 1 }
    expect(dischargeOf(seen, [run('win', [], { t: 5 }), run('win', [], { t: 6, front: 4 }), run('win', [], { t: 9, front: 4 })], 777).day).toBe(6)
    expect(dischargeOf(seen, [], 777).day).toBeNull()
  })
})

describe('마지막 말', () => {
  it('기록에 따라 둘 다 다섯 가지로 갈린다', () => {
    const park = [{ ...over, ...medals('mess') }, { ...over, runs: 60 }, { ...over, elites: ELITES.map((e) => e.id) }, { ...over, runs: 6, wins: 5 }, over]
    const lee = [{ ...over, ...medals('intact') }, { ...over, ...medals('all') }, { ...over, runs: 60 }, { ...over, ...medals('counter') }, over]
    expect(new Set(park.map((s) => farewell(s, 'park'))).size).toBe(5)
    expect(new Set(lee.map((s) => farewell(s, 'lee'))).size).toBe(5)
  })
  it('승리 수를 모르면 많이 졌다고 말하지 않는다', () => {
    const { wins: _, ...rest } = { ...over, runs: 60 }
    expect(farewell(rest, 'park')).toBe(farewell(over, 'park'))
  })
})

describe('남은 일', () => {
  it('못 얻은 것을 세고, 다 이뤘으면 다른 편성을 권한다', () => {
    expect(leftText({ ...over, elites: ['k9'], ...medals('gate'), wonWith: [...CARD_KEYS] })).toBe('아직 남은 것: 정예 4종 · 훈장 13개')
    expect(leftText({ ...over, elites: ELITES.map((e) => e.id), ...medals(...MEDAL_KEYS), wonWith: [...CARD_KEYS] })).toContain('다른 편성')
  })
})
