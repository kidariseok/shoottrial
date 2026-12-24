// T-143 훈장 판정(V2-DESIGN §6.9): 한 판의 사실과 저장에서 받을 훈장을 고른다
import { describe, expect, it } from 'vitest'
import { awardMedals, recordHeld } from '../src/career'
import { CARD_KEYS, LAYOUT, RANKS } from '../src/data'
import { CAREER, FRONTS, MEDALS, MEDAL_KEYS, MEDAL_RULE } from '../src/data-career'
import { medalsEarned, medalsOwed, type RunFacts } from '../src/medals'
import type { LogEvent } from '../src/rules'
import { defaultSave, recordWin, type Save } from '../src/save'

const at = (more: Partial<Save> = {}): Save => ({ ...defaultSave(), firstRun: false, ...more })
const facts = (more: Partial<RunFacts> = {}): RunFacts => ({ front: 0, win: false, held: 0, lines: 0, squad: ['rifle', 'sniper'], fellBefore: false, counters: 0, armor: 0, events: [], ...more })
const vet = (n: number): LogEvent[] => Array.from({ length: n }, () => ({ e: 'merge', card: 'rifle', rank: RANKS.max }))
const shot = (kills: number): LogEvent => ({ e: 'fire_support', wave: 3, col: 0, kills })
// 전투가 하는 순서대로 저장에 먼저 적고 판정한다
const finish = (s: Save, f: RunFacts) => {
  const held = recordHeld(s, f.front, f.held).save
  return medalsEarned(f.win ? recordWin(held, f.lines, f.squad) : held, f)
}
const win = (more: Partial<RunFacts> = {}) => facts({ win: true, held: CAREER.waves, lines: 2, ...more })

describe('한 판에서 받는 훈장', () => {
  it('첫 승리는 전선 훈장과 첫 교전장을 준다', () => {
    expect(finish(at(), win())).toEqual(['gate', 'first'])
  })

  it('5웨이브에서 지면 막아 낸 것은 4웨이브라 첫 교전장이 없고, 6웨이브에서 지면 받는다', () => {
    expect(finish(at(), facts({ held: 4 }))).toEqual([])
    expect(finish(at(), facts({ held: MEDAL_RULE.firstWave }))).toEqual(['first'])
  })

  it('저지선을 하나도 잃지 않은 승리만 철벽장이다', () => {
    expect(finish(at(), win({ lines: LAYOUT.cols }))).toEqual(['gate', 'first', 'intact'])
    expect(finish(at(), win({ lines: LAYOUT.cols - 1 }))).not.toContain('intact')
    expect(finish(at(), facts({ held: 3, lines: LAYOUT.cols }))).toEqual([]) // 중단한 판은 저지선이 다 남아도 이긴 것이 아니다
  })

  it('졌던 전선에서 이겨야 재기장이다', () => {
    expect(finish(at(), win({ fellBefore: true }))).toContain('comeback')
    expect(finish(at(), facts({ held: 6, fellBefore: true }))).not.toContain('comeback')
  })

  it('조준 끊기·병장·장갑차·K9은 진 판과 중단한 판에서도 받고, 하나 모자라면 못 받는다', () => {
    const events = [...vet(MEDAL_RULE.veterans), shot(MEDAL_RULE.gunnerKills)]
    expect(finish(at(), facts({ held: 4, counters: MEDAL_RULE.counters, armor: MEDAL_RULE.armor, events }))).toEqual(['counter', 'veteran', 'armor', 'gunner'])
    const near = [...vet(MEDAL_RULE.veterans - 1), { e: 'merge', card: 'mg', rank: RANKS.max - 1 } as LogEvent, shot(MEDAL_RULE.gunnerKills - 1), shot(2)]
    expect(finish(at(), facts({ held: 4, counters: MEDAL_RULE.counters - 1, armor: MEDAL_RULE.armor - 1, events: near }))).toEqual([])
  })

  it('병과 12종은 이번에 데려간 병과까지 더해 이긴 판에서 채운다', () => {
    const s = at({ held: [CAREER.waves, 0, 0, 0, 0], wins: 3, wonWith: CARD_KEYS.slice(0, -1) })
    const last = [CARD_KEYS[CARD_KEYS.length - 1]!]
    expect(finish(s, win({ squad: last }))).toContain('all')
    expect(finish(s, facts({ held: 9, squad: last }))).not.toContain('all')
  })

  it('이미 받은 훈장은 다시 주지 않는다', () => {
    const s = awardMedals(at({ held: [CAREER.waves, 0, 0, 0, 0], wins: 1 }), ['gate', 'first'])
    expect(finish(s, win())).toEqual([])
    expect(finish(s, win({ lines: LAYOUT.cols }))).toEqual(['intact'])
  })

  it('전선마다 자기 훈장을 준다. 짬밥장은 전투가 주지 않는다', () => {
    FRONTS.forEach((f, front) => {
      const got = finish(at({ held: FRONTS.map((_, i) => (i < front ? CAREER.waves : 0)) }), win({ front, counters: 99, armor: 99, events: [...vet(9), shot(9)] }))
      expect(got.filter((id) => 'front' in MEDALS[id])).toEqual([f.id])
      expect(got).not.toContain('mess')
      expect(MEDAL_KEYS.filter((id) => got.includes(id))).toEqual(got) // 늘 같은 순서로 보여 준다
    })
  })
})

describe('예전 저장이 이미 받았어야 할 훈장', () => {
  it('새 저장에는 없고, 최고 웨이브는 도달이라 5웨이브 도달로는 받지 못한다', () => {
    expect(medalsOwed(at())).toEqual([])
    expect(medalsOwed(at({ bestWave: 5 }))).toEqual([])
    expect(medalsOwed(at({ bestWave: 6 }))).toEqual(['first'])
    expect(medalsOwed(at({ bestWave: 10 }))).toEqual(['first']) // 10웨이브에서 졌다
  })

  it('이긴 기록에서 전선·첫 교전·철벽·전 병과를 인정하고, 받은 것은 뺀다', () => {
    const s = recordWin(at({ bestWave: 10 }), LAYOUT.cols, CARD_KEYS)
    expect(medalsOwed(s)).toEqual(['gate', 'first', 'intact', 'all'])
    expect(medalsOwed(awardMedals(s, ['gate', 'all']))).toEqual(['first', 'intact'])
    expect(medalsOwed(recordWin(at({ bestWave: 10 }), LAYOUT.cols - 1, ['rifle']))).toEqual(['gate', 'first'])
  })

  it('다른 전선에서 5웨이브를 막은 것도 첫 교전이다', () => {
    expect(medalsOwed(at({ held: [CAREER.waves, 6, 0, 0, 0], medals: { gate: 800, first: 950 } }))).toEqual([])
    expect(medalsOwed(at({ held: [4, 5, 0, 0, 0] }))).toEqual(['first'])
  })
})
