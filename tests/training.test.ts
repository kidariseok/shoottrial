// V2-DESIGN §6.7 훈련 한 판: 단계의 순서와 넘어가는 조건
import { describe, expect, it } from 'vitest'
import { AIM, CARDS, RANKS, TRAINING } from '../src/data'
import { nextTraining, trainingAt, trainingDone, trainingText, type TrainingId, type TrainingState } from '../src/rules'

const S: TrainingState = { phase: 'prep', bought: 0, bench: 0, rank: 1, did: false }
const at = (id: TrainingId) => TRAINING.steps.findIndex((s) => s.id === id)
const id = (i: number) => TRAINING.steps[i]?.id

describe('훈련 단계', () => {
  it('사기 → 놓기 → 한 장 더 → 겹치기 → 투입 순서로 하나씩 넘어간다', () => {
    expect(id(nextTraining(0, S))).toBe('buy')
    expect(id(nextTraining(0, { ...S, bought: 1, bench: 1 }))).toBe('place')
    expect(id(nextTraining(at('place'), { ...S, bought: 1 }))).toBe('again')
    expect(id(nextTraining(at('again'), { ...S, bought: 2, bench: 1 }))).toBe('merge')
    expect(id(nextTraining(at('merge'), { ...S, bought: 2, rank: 2 }))).toBe('go')
    expect(id(nextTraining(at('go'), { ...S, bought: 2, rank: 2, phase: 'fight' }))).toBe('counter')
  })

  it('산 병사를 신병 위에 바로 겹쳐도 한 장 더 사서 겹치는 단계는 지나치지 않는다', () => {
    const early = { ...S, bought: 1, rank: 2 }
    expect(id(nextTraining(at('place'), early))).toBe('again')
    expect(id(nextTraining(at('again'), { ...early, bought: 2, bench: 1 }))).toBe('merge')
  })

  it('겹치지 않고 빈칸에 놓으면 일병이 될 때까지 기다린다', () => {
    expect(id(nextTraining(at('merge'), { ...S, bought: 2 }))).toBe('merge')
  })

  it('전투 단계는 시킨 일을 해야 넘어가고, 한 일은 다음 단계로 이어지지 않는다', () => {
    const f: TrainingState = { ...S, phase: 'fight', bought: 2, rank: 2 }
    const fight = TRAINING.steps.slice(at('counter')).map((s) => s.id)
    expect(fight).toEqual(['counter', 'cover', 'grenade', 'support', 'line', 'down'])
    for (const k of fight) {
      expect(trainingDone(k, f)).toBe(false)
      expect(nextTraining(at(k), { ...f, did: true })).toBe(at(k) + 1)
    }
    expect(nextTraining(TRAINING.steps.length, f)).toBe(TRAINING.steps.length)
  })

  it('설계 표의 1~10번을 바로 열 수 있고, 없는 번호는 처음부터다', () => {
    expect([...new Set(TRAINING.steps.map((s) => s.no))]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(id(trainingAt(5))).toBe('counter')
    expect(id(trainingAt(3))).toBe('again')
    expect(trainingAt(undefined)).toBe(0)
    expect(trainingAt(99)).toBe(0)
  })

  it('조준을 기다리는 단계에는 조준하는 적이 그만큼 나온다', () => {
    for (const s of TRAINING.steps) if ('aims' in s) expect(s.foes.filter(([type]) => AIM[type]).length).toBeGreaterThanOrEqual(s.aims)
  })

  it('정해 준 보급으로 소총수 두 장을 살 수 있고 상점에 두 장이 있다', () => {
    expect(TRAINING.supply).toBeGreaterThanOrEqual(CARDS.rifle.cost * 2)
    expect(TRAINING.offers.filter((c) => c === 'rifle').length).toBeGreaterThanOrEqual(2)
  })

  it('말풍선은 겹친 장수를 data에서 읽고, 고르는 중과 본 뒤에 바뀐다', () => {
    const merge = trainingText(at('merge'), false, false)
    for (const k of [1, 2, 3]) expect(merge).toContain(`${RANKS.copies[k]}장\u00a0${RANKS.names[k]}`)
    expect(merge).not.toContain('이등병')
    expect(trainingText(at('grenade'), true, false)).not.toBe(trainingText(at('grenade'), false, false))
    expect(trainingText(at('line'), false, true)).toContain('다섯 칸')
    for (let i = 0; i < TRAINING.steps.length; i++) expect(trainingText(i, false, false).length).toBeGreaterThan(5)
  })
})
