import { describe, expect, it } from 'vitest'
import { BATTLE, ENEMY_KEYS, LAYOUT, REWARD } from '../src/data'
import { baseFallen, breachLines, newEnemies, parsePlayLog, spendLine, summarizeLog } from '../src/rules'
import { WAVES } from '../src/stages'

const used = (...cols: number[]) => Array.from({ length: LAYOUT.cols }, (_, c) => cols.includes(c))

describe('저지선(V2-DESIGN §6.6)', () => {
  it('자기 열의 저지선을 먼저 쓴다', () => {
    expect(spendLine(used(), 3)).toBe(3)
    expect(spendLine(used(0, 1), 3)).toBe(3)
  })
  it('이미 쓴 열은 가까운 열이 대신한다. 거리가 같으면 왼쪽이다', () => {
    expect(spendLine(used(2), 2)).toBe(1)
    expect(spendLine(used(1, 2), 2)).toBe(3)
    expect(spendLine(used(0, 1, 2), 0)).toBe(3)
    expect(spendLine(used(0, 1, 2, 3, 4), 0)).toBeNull()
  })
  it('쓸어내는 곳은 적이 닿은 열이고, 소진되는 것은 대신 터진 열이다', () => {
    expect(breachLines(used(2), [2])).toEqual([{ col: 2, line: 1 }])
  })
  it('한 열에 여럿이 닿아도 하나만 쓴다', () => {
    expect(breachLines(used(), [4, 4, 4])).toEqual([{ col: 4, line: 4 }])
    expect(breachLines(used(), [4, 1, 4])).toEqual([{ col: 4, line: 4 }, { col: 1, line: 1 }])
  })
  it('다섯 번째에 끝난다. 남은 것보다 많이 닿아도 더 쓰지 않는다', () => {
    const now = used()
    for (const n of [1, 2, 3, 4, 5]) {
      for (const h of breachLines(now, [2])) now[h.line] = true
      expect(baseFallen(now)).toBe(n === 5)
    }
    expect(breachLines(used(0, 1, 2, 3), [0, 1, 2])).toEqual([{ col: 0, line: 4 }])
  })
  it('부활하면 가운데 세 열이 돌아온다. 위병소 HP는 없다', () => {
    expect(REWARD.reviveLines).toEqual([1, 2, 3])
    expect(BATTLE).not.toHaveProperty('baseHp')
  })
  it('위병소 HP가 적힌 예전 기록도 그대로 읽고 집계한다', () => {
    const run = (ev: object) => ({ t: 1, result: 'lose', wave: 3, sec: 60, events: [{ e: 'run_start', run: 1 }, ev] })
    const runs = parsePlayLog(JSON.stringify([run({ e: 'wave_clear', wave: 1, base_hp: 17, supply: 5 }), run({ e: 'wave_clear', wave: 1, lines: 4, supply: 5 })]))
    expect(runs).toHaveLength(2)
    expect(summarizeLog(runs).avgWave).toBe(3)
  })
})

describe('처음 만나는 적(V2-DESIGN §6.6)', () => {
  it('웨이브 표에서 처음 나오는 웨이브에 한 번씩만 안내한다', () => {
    expect(newEnemies(1)).toEqual(['infantry'])
    expect(newEnemies(5)).toEqual(['boss', 'mgteam'])
    expect(newEnemies(5, ['boss'])).toEqual(['mgteam'])
    expect(newEnemies(10)).toEqual([])
    // T-145의 적은 위병소에 나오지 않는다
    expect(WAVES.flatMap((_, i) => newEnemies(i + 1)).sort()).toEqual([...ENEMY_KEYS].slice(0, 11).sort())
  })
  it('저지선 손실 기록이 있는 판과 없는 옛 판을 함께 읽는다', () => {
    const old = { t: 1, result: 'lose', wave: 3, sec: 90, events: [{ e: 'run_start', run: 1 }] }
    const now = { ...old, t: 2, events: [...old.events, { e: 'line_lost', wave: 3, col: 0 }] }
    const runs = parsePlayLog(JSON.stringify([old, now]))
    expect(runs).toEqual([old, now])
    expect(summarizeLog(runs)).toMatchObject({ runs: 2, avgWave: 3, buys: 0 })
  })
})
