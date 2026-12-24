import { describe, expect, it } from 'vitest'
import { awardMedals, careerRank, careerTitle, dDay, daysLeft, elitesOf, frontOf, frontOpen, frontsDone, heldOf, levelMult, levelOf, meritOf, proveElite, recordHeld } from '../src/career'
import { CARD_KEYS, UNLOCK } from '../src/data'
import { CAREER, CAREER_RANKS, ELITES, FRONTS, FRONT_UNLOCKS, LEVELS } from '../src/data-career'
import { defaultSave, parseSave, type Save } from '../src/save'

const at = (more: Partial<Save>): Save => ({ ...defaultSave(), firstRun: false, ...more })
const all = FRONTS.map(() => CAREER.waves)

describe('전역까지(V2-DESIGN §6.9)', () => {
  it('전선을 모두 끝내면 꼭 0일이고, 계급이 전선마다 있다', () => {
    expect(daysLeft(at({}))).toBe(1000)
    expect(daysLeft(at({ held: all }))).toBe(0)
    expect(dDay(0)).toBe('전역')
    expect(dDay(940)).toBe('D-940')
    expect(CAREER_RANKS).toHaveLength(FRONTS.length + 1)
    expect(LEVELS.cost).toHaveLength(LEVELS.max - 1)
  })

  it('예전 저장은 위병소 기록에서 채운다', () => {
    expect(heldOf(at({ bestWave: 7 }))).toEqual([6, 0, 0, 0, 0])
    expect(daysLeft(at({ bestWave: 7 }))).toBe(940)
    expect(meritOf(at({ bestWave: 7 }))).toBe(60)
    expect(heldOf(at({ bestWave: 10, wins: 1 }))[0]).toBe(10)
    expect(careerRank(at({ bestWave: 10, wins: 1 }))).toBe('일병')
    expect(heldOf(at({ bestWave: 10 }))[0]).toBe(9) // 10웨이브에서 진 판
  })

  it('처음 막은 웨이브만 날이 줄고, 다시 막은 웨이브는 유공만 조금 준다', () => {
    const a = recordHeld(at({ held: [4, 0, 0, 0, 0], merit: 5 }), 0, 6)
    expect(a.gain).toEqual({ days: 20, merit: 24, rank: null })
    expect(a.save.merit).toBe(29)
    const b = recordHeld(a.save, 0, 3)
    expect(b.gain).toEqual({ days: 0, merit: 3, rank: null })
    expect(b.save.held).toEqual([6, 0, 0, 0, 0])
    const c = recordHeld(b.save, 0, 10)
    expect(c.gain).toMatchObject({ days: 140, rank: '일병' })
    expect(daysLeft(c.save)).toBe(800)
  })

  it('앞 전선을 끝내야 다음 전선으로 간다. 만들지 않은 전선에는 못 간다', () => {
    const s = at({ held: [10, 0, 0, 0, 0] })
    expect(frontsDone(s)).toBe(1)
    expect(frontOpen(s, 0)).toBe(true)
    expect(frontOpen(s, 1)).toBe(FRONTS[1].ready)
    expect(frontOpen(s, 2)).toBe(false)
    expect(frontOf({ ...s, front: 0 })).toBe(0)
    expect(frontOf({ ...s, front: 4 })).toBe(FRONTS[1].ready ? 1 : 0)
  })

  it('호칭은 계급을 따르고, 받은 훈장만 달 수 있다', () => {
    expect(careerTitle(at({}))).toBe('위병소의 신병')
    expect(careerTitle(at({ badge: 'intact' }))).toBe('위병소의 신병')
    const s = awardMedals(at({ held: [10, 0, 0, 0, 0], badge: 'intact' }), ['intact', 'gate'])
    expect(careerTitle(s)).toBe('철벽')
    expect(s.medals).toEqual({ intact: 800, gate: 800 })
    expect(awardMedals({ ...s, held: all }, ['intact']).medals).toEqual(s.medals) // 처음 받은 날을 지킨다
  })

  it('정예 병과는 저지선을 충분히 남기고 이겨야 얻고, 예전 저장의 기록도 인정한다', () => {
    expect(ELITES).toHaveLength(FRONTS.length)
    expect(elitesOf(at({}))).toEqual([])
    expect(elitesOf(at({ bestLines: 4 }))).toEqual(['commando'])
    expect(proveElite(at({}), 0, 2)).toMatchObject({ elite: null, save: { elites: [] } })
    const a = proveElite(at({}), 0, 3)
    expect(a).toMatchObject({ elite: 'commando', save: { elites: ['commando'] } })
    expect(proveElite(a.save, 0, 5).elite).toBeNull()
    expect(proveElite(at({ bestLines: 4 }), 1, 5).save.elites).toEqual(['commando', 'shingung']) // 예전 기록을 잃지 않는다
    expect(elitesOf(at({ bestLines: 5, elites: [] }))).toEqual([]) // 다른 전선에서 남긴 저지선으로 위병소 정예를 주지 않는다
  })

  it('판이 끝나면 막아 낸 웨이브를 최고 웨이브보다 먼저 적어야 날이 줄어든다', () => {
    const fresh = at({ bestWave: 0 })
    expect(recordHeld(fresh, 0, 4).gain.days).toBe(40)
    expect(recordHeld({ ...fresh, bestWave: 5 }, 0, 4).gain.days).toBe(0)
  })

  it('레벨 1은 지금 수치 그대로다', () => {
    expect(levelOf(at({}), 'rifle')).toBe(1)
    expect(levelMult(1)).toBe(1)
    expect(levelOf(at({ levels: { rifle: 99 } }), 'rifle')).toBe(LEVELS.max)
  })

  it('처음 셋을 뺀 모든 병과가 전선에 한 번씩 배정돼 있다', () => {
    expect([...UNLOCK.base, ...FRONT_UNLOCKS.flat()].sort()).toEqual([...CARD_KEYS].sort())
    expect(FRONT_UNLOCKS).toHaveLength(FRONTS.length)
  })

  it('성장 기록은 저장했다가 그대로 읽고, 틀린 값은 그 칸만 버린다', () => {
    const s = at({ held: [10, 3, 0, 0, 0], front: 1, merit: 40, levels: { rifle: 2 }, medals: { gate: 800 }, badge: 'gate', elites: ['x'], owned: ['cap'], locker: { a: 'gate' }, heard: ['p1'], discharged: 0 })
    expect(parseSave(JSON.stringify(s))).toEqual(s)
    const bad = parseSave(JSON.stringify({ ...s, held: ['x'], levels: { rifle: 'a', mg: 2 }, merit: -1, locker: [] }))
    expect(bad).toMatchObject({ bestWave: s.bestWave, levels: { mg: 2 }, medals: { gate: 800 } })
    expect(bad.held).toBeUndefined()
    expect(bad.merit).toBeUndefined()
    expect(bad.locker).toBeUndefined()
  })
})
