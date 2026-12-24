import { describe, expect, it } from 'vitest'
import { COMMAND, LAYOUT, UI } from '../src/data'
import { pickFocus, squashY, unsquashY } from '../src/rules'

const foe = (col: number, y: number, aiming = false) => ({ col, y, aiming })
const pick = (at: { col: number; y: number }, foes: ReturnType<typeof foe>[]) => pickFocus(at, foes, COMMAND.focusPick)

describe('누른 자리의 적 고르기', () => {
  it('겹쳐 있으면 더 멀어도 조준 중인 적을 고른다', () => {
    expect(pick({ col: 2, y: 1 }, [foe(2, 1), foe(2, 1.5, true)])).toBe(1)
  })
  it('조준 중인 적이 여럿이면 가까운 쪽이다', () => {
    expect(pick({ col: 2, y: 1 }, [foe(2, 1.6, true), foe(2, 0.7, true), foe(2, 1)])).toBe(1)
  })
  it('누를 수 있는 거리 밖의 조준 중인 적은 고르지 않는다', () => {
    expect(pick({ col: 2, y: 1 }, [foe(2, 1 + COMMAND.focusPick + 0.01, true), foe(2, 1.5)])).toBe(1)
    expect(pick({ col: 2, y: 1 }, [foe(4, 1, true)])).toBeNull()
    expect(pick({ col: 2, y: 1 }, [])).toBeNull()
  })
  it('조준하는 적이 없으면 예전 그대로 가장 가까운 적이다(같으면 앞 번호)', () => {
    const foes = Array.from({ length: 40 }, (_, i) => foe(i % 5, ((i * 7) % 23) / 5))
    for (let k = 0; k < 200; k++) {
      const at = { col: ((k * 13) % 45) / 10, y: ((k * 17) % 50) / 10 }
      const old = foes.map((f, i) => ({ i, d: Math.hypot(f.col - at.col, f.y - at.y) })).filter((f) => f.d <= COMMAND.focusPick).sort((a, b) => a.d - b.d)[0]?.i ?? null
      expect(pick(at, foes)).toBe(old)
    }
  })
})

describe('짧은 화면의 진입로 그리기', () => {
  const lift = UI.entryLift / LAYOUT.cell, rows = LAYOUT.entryRows
  it('맨 윗줄만 내려 그리고, 앞뒤 순서와 지뢰·배치 구역은 그대로다', () => {
    expect(squashY(0, lift, rows)).toBe(lift)
    for (let y = 0; y < 8; y += 0.1) expect(squashY(y + 0.1, lift, rows)).toBeGreaterThan(squashY(y, lift, rows))
    for (const y of [2, 3.5, 7]) expect(squashY(y, lift, rows)).toBe(y)
  })
  it('긴 화면(lift 0)에서는 아무것도 옮기지 않는다', () => {
    for (const y of [-0.5, 0, 0.7, 5]) expect(squashY(y, 0, rows)).toBe(y)
    for (const y of [-0.5, 0, 0.7, 5]) expect(unsquashY(y, 0, rows)).toBeCloseTo(y)
  })
  it('누른 자리는 그려진 적의 규칙 위치로 되돌아온다', () => {
    for (let y = -0.5; y < 8; y += 0.1) expect(unsquashY(squashY(y, lift, rows), lift, rows)).toBeCloseTo(y)
  })
})
