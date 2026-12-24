import { describe, it, expect } from 'vitest'
import { GRID, LAYOUT, SUPPORT } from '../src/data'
import { colAt, supportHit, supportHits, supportRefill, parsePlayLog, summarizeLog, type LogEvent, type PlayRun } from '../src/rules'

const run = (events: LogEvent[]): PlayRun => ({ t: 0, result: 'win', wave: 10, sec: 600, events })
const fire = (col: number): LogEvent => ({ e: 'fire_support', wave: 3, col, kills: 1 })

describe('V2-DESIGN §6.6 K9 포격', () => {
  it('웨이브마다 1회 차고 2회까지만 모인다', () => {
    expect([0, 1, 2].map(supportRefill)).toEqual([1, 2, 2])
  })
  it('장갑에는 2배, 나머지는 그대로다', () => {
    expect([supportHit(100, 'boss'), supportHit(100, 'shield'), supportHit(100, 'infantry')]).toEqual([200, 200, 100])
  })
  it('떨어진 자리에서 radius칸 안의 같은 열만 맞는다', () => {
    const at = (col: number, y: number, hp = 1) => ({ col, y, hp })
    const all = [at(2, 3.5), at(2, 3.5 + SUPPORT.radius), at(2, 3.5 + SUPPORT.radius + 0.1), at(1, 3.5), at(2, 3.5, 0)]
    expect(supportHits(2, 3.5, all)).toEqual(all.slice(0, 2))
  })
  it('포탄 3발이 진입 구역부터 저지선까지 빈틈없이 덮고, 2배속에서도 번쩍임이 1초 3번 이하다', () => {
    expect(SUPPORT.at).toHaveLength(3)
    for (let y = 0; y < GRID.lineY; y += 0.5) expect(SUPPORT.at.some((a) => Math.abs(a - y) <= SUPPORT.radius + 1e-9), `y=${y}`).toBe(true)
    expect(2 / SUPPORT.gap).toBeLessThanOrEqual(3)
  })
})

describe('colAt: x -> 열', () => {
  const { marginX, cell, cols } = LAYOUT
  it('각 열 중앙은 0~4', () => {
    for (let c = 0; c < cols; c++) expect(colAt(marginX + (c + 0.5) * cell)).toBe(c)
  })
  it('왼쪽 여백 안은 -1', () => {
    expect(colAt(0)).toBe(-1)
    expect(colAt(marginX - 1)).toBe(-1)
  })
  it('오른쪽 끝 너머는 -1', () => {
    expect(colAt(marginX + cols * cell)).toBe(-1)
    expect(colAt(LAYOUT.width)).toBe(-1)
  })
  it('경계값: 열 경계 x는 오른쪽 열, 판 왼쪽 끝은 0열', () => {
    expect(colAt(marginX)).toBe(0)
    expect(colAt(marginX + cell)).toBe(1)
    expect(colAt(marginX + cell - 0.001)).toBe(0)
    expect(colAt(marginX + cols * cell - 0.001)).toBe(cols - 1)
  })
})

describe('summarizeLog.supportAvg', () => {
  it('fire_support 0개·3개 판 2개는 평균 1.5', () => {
    const s = summarizeLog([run([{ e: 'run_start', run: 1 }]), run([fire(0), fire(1), fire(2)])])
    expect(s.supportAvg).toBe(1.5)
  })
  it('판 0개는 0', () => {
    expect(summarizeLog([]).supportAvg).toBe(0)
  })
})

describe('parsePlayLog는 fire_support 이벤트를 깨지 않는다', () => {
  it('저장했다 읽어도 같다', () => {
    const runs = [run([{ e: 'run_start', run: 1 }, fire(1)])]
    expect(parsePlayLog(JSON.stringify(runs))).toEqual(runs)
  })
})
