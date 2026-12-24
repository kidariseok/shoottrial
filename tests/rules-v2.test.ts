import { describe, it, expect } from 'vitest'
import { AIM, COMMAND, COMBAT, COVER, DOWN, ENEMIES, ENEMY_COMBAT, LAYOUT, ORDERS, ORDER_WAVES, SUPPRESS, type EnemyType } from '../src/data'
import { RUBBLE } from '../src/stages'
import { createRng } from '../src/debug'
import { coachId, aimStarts, blastThrough, coverFor, downSec, enemyAttackStep, focusTarget, gainCommand, grenadeCost, grenadeDamage, hugsCover, orderMods, mgteamRange, engageRange, pressRange, rollOrders, splitCover, suppressHit, suppressTick } from '../src/rules'

const none = orderMods([])

describe('v2 엄폐', () => {
  const bag = { col: 2, y: 4, hp: 100 }
  it('정면에서 쏜 직사는 바로 뒤의 엄폐물이 막는다', () => {
    expect(coverFor([bag], { col: 2, y: 1 }, { col: 2, y: 4.5 }, COVER.allyReach)).toBe(bag)
    expect(coverFor([bag], { col: 1, y: 1 }, { col: 2, y: 4.5 }, COVER.allyReach)).toBe(bag)
  })
  it('측면 사격·다른 열·부서진 엄폐물·먼 엄폐물·표적 뒤의 엄폐물은 막지 못한다', () => {
    const to = { col: 2, y: 4.5 }
    expect(coverFor([bag], { col: 0, y: 3.5 }, to, COVER.allyReach)).toBeNull()
    expect(coverFor([{ ...bag, col: 1 }], { col: 2, y: 1 }, to, COVER.allyReach)).toBeNull()
    expect(coverFor([{ ...bag, hp: 0 }], { col: 2, y: 1 }, to, COVER.allyReach)).toBeNull()
    expect(coverFor([bag], { col: 2, y: 1 }, { col: 2, y: 6.5 }, COVER.allyReach)).toBeNull()
    expect(coverFor([{ ...bag, y: 5 }], { col: 2, y: 1 }, to, COVER.allyReach)).toBeNull()
  })
  it('여러 개면 표적에 가장 가까운 것이 막는다', () => {
    const near = { col: 2, y: 5, hp: 50 }
    expect(coverFor([bag, near], { col: 2, y: 1 }, { col: 2, y: 5.5 }, COVER.allyReach)).toBe(near)
  })
  it('피해를 나누되 합은 그대로고, 남은 HP보다 많이 막지 않는다', () => {
    const s = splitCover(40, 100)
    expect(s.cover).toBeCloseTo(40 * COVER.block)
    expect(s.cover + s.through).toBeCloseTo(40)
    expect(splitCover(40, 5)).toEqual({ cover: 5, through: 35 })
  })
  it('폭발은 앞에 모래주머니가 서 있을 때만 덜 받는다', () => {
    expect(blastThrough([bag], { col: 2, y: 4.5 })).toBeCloseTo(1 - COVER.blastBlock)
    expect(blastThrough([bag], { col: 3, y: 4.5 })).toBe(1)
    expect(blastThrough([{ ...bag, hp: 0 }], { col: 2, y: 4.5 })).toBe(1)
  })
  it('보병은 앞의 잔해에 먼저 붙고, 닿았거나 부서졌거나 돌격병이면 붙지 않는다', () => {
    const r = [{ col: 0, y: 2.4, hp: 100 }]
    expect(hugsCover('infantry', { col: 0, y: 1 }, r)).toBe(true)
    expect(hugsCover('infantry', { col: 0, y: 2.4 - COVER.hugGap }, r)).toBe(false)
    expect(hugsCover('infantry', { col: 1, y: 1 }, r)).toBe(false)
    expect(hugsCover('infantry', { col: 0, y: 1 }, [{ col: 0, y: 2.4, hp: 0 }])).toBe(false)
    expect(hugsCover('assault', { col: 0, y: 1 }, r)).toBe(false)
  })
  it('처음 놓는 모래주머니와 잔해는 판 안에 있다', () => {
    for (const [c, r] of COVER.start) expect(c >= 0 && c < LAYOUT.cols && r >= 0 && r < LAYOUT.deployRows).toBe(true)
    for (const [c, y] of RUBBLE) expect(c >= 0 && c < LAYOUT.cols && y > 0 && y < 4).toBe(true)
  })
})

describe('v2 조준 예고와 압박', () => {
  it('예고가 있는 적은 어떤 사격도 예고 시간을 다 채우고 쏜다', () => {
    for (const type of ['rpg', 'marksman'] as const) {
      expect(ENEMIES[type].firstShot).toBeGreaterThanOrEqual(AIM[type]!)
      const first = enemyAttackStep(type, 0, 0, true).ready
      let ready = first
      let aimed = 0
      for (let i = 0; i < 100; i++) {
        const step = enemyAttackStep(type, ready, 0.1, false)
        ready = step.ready
        if (step.fire) break
        if (aimStarts(type, ready)) aimed += 0.1
      }
      expect(aimed).toBeGreaterThanOrEqual(AIM[type]! - 0.21)
    }
    expect(aimStarts('infantry', 99)).toBe(false)
  })
  it('오래 멈춰 쏜 적은 사거리가 줄지만 근접 거리 아래로는 줄지 않는다', () => {
    expect(pressRange('rpg', 0)).toBe(ENEMIES.rpg.range)
    expect(pressRange('rpg', ENEMY_COMBAT.pressAfter)).toBe(ENEMIES.rpg.range)
    expect(pressRange('rpg', ENEMY_COMBAT.pressAfter + 4)).toBeCloseTo(ENEMIES.rpg.range - 4 * ENEMY_COMBAT.pressRate)
    // 조준을 시작한 순간의 사거리를 끝까지 지키고, 쏘고 나면 그동안 밀린 만큼 한꺼번에 줄어든다
    for (const t of ['rpg', 'marksman'] as const) {
      const from = ENEMY_COMBAT.pressAfter + 1
      const at = engageRange(t, from, false)
      const shot = from + AIM[t]!
      expect(engageRange(t, from + 0.02, false)).toBeLessThan(at) // 조준 전에는 계속 줄어든다
      expect([engageRange(t, from + 0.02, false, from), engageRange(t, shot, false, from)]).toEqual([at, at])
      expect(engageRange(t, shot, false)).toBeCloseTo(at - AIM[t]! * ENEMY_COMBAT.pressRate)
    }
    expect(engageRange('mgteam', 12, true, 0)).toBe(mgteamRange(12, true)) // 기관총조는 자기 규칙을 쓴다
    for (const t of Object.keys(ENEMIES) as EnemyType[]) expect(pressRange(t, 9999)).toBe(ENEMIES[t].speed === 0 ? ENEMIES[t].range : Math.min(ENEMIES[t].range, COMBAT.meleeReach)) // 초소는 다가올 수 없다
  })
})

describe('v2 제압', () => {
  const zero = { gauge: 0, left: 0, immune: 0 }
  it('가득 차면 멈추고, 멈춘 동안과 직후에는 쌓이지 않는다', () => {
    const half = suppressHit(zero, 'infantry', SUPPRESS.max / 2)
    expect(half.triggered).toBe(false)
    const full = suppressHit(half.state, 'infantry', SUPPRESS.max / 2)
    expect(full).toEqual({ state: { gauge: 0, left: SUPPRESS.sec, immune: 0 }, triggered: true })
    expect(suppressHit(full.state, 'infantry', 999).triggered).toBe(false)
    const after = suppressTick(full.state, SUPPRESS.sec)
    expect(after).toEqual({ gauge: 0, left: 0, immune: SUPPRESS.immuneSec })
    expect(suppressHit(after, 'infantry', 999).triggered).toBe(false)
    expect(suppressHit(suppressTick(after, SUPPRESS.immuneSec), 'infantry', 999).triggered).toBe(true)
  })
  it('시간이 지나면 줄고 0 아래로 가지 않으며, 장갑차는 면역이다', () => {
    expect(suppressTick({ ...zero, gauge: 50 }, 1).gauge).toBe(50 - SUPPRESS.decay)
    expect(suppressTick({ ...zero, gauge: 1 }, 10).gauge).toBe(0)
    expect(suppressHit(zero, 'boss', 999)).toEqual({ state: zero, triggered: false })
  })
})

describe('v2 집중 사격', () => {
  const foe = (col: number, y: number, hp = 10) => ({ col, y, hp, gone: false })
  it('사거리 안의 표적을 먼저 고르고, 코앞에 다른 적이 있으면 양보한다', () => {
    const me = { col: 2, y: 5 }
    const far = foe(2, 1), mid = foe(2, 2.5), close = foe(2, 5 - COMMAND.focusYield)
    expect(focusTarget(me, [far, mid], 5, far)).toBe(far)
    expect(focusTarget(me, [far, mid, close], 5, far)).toBe(close)
    expect(focusTarget(me, [far, mid], 3, far)).toBe(mid)
    expect(focusTarget(me, [far, mid], 5, null)).toBe(mid)
    expect(focusTarget(me, [foe(2, 1, 0), mid], 5, foe(2, 1, 0))).toBe(mid)
  })
})

describe('v2 부상과 지휘력', () => {
  it('다시 쓰러질수록 오래 걸리고, 의무병과 응급 키트가 줄인다', () => {
    expect(downSec(1, false, none)).toBe(DOWN.baseSec)
    expect(downSec(3, false, none)).toBe(DOWN.baseSec + 2 * DOWN.stepSec)
    expect(downSec(1, true, none)).toBeCloseTo(DOWN.baseSec * DOWN.medicMult)
    expect(downSec(1, false, orderMods(['kit']))).toBeLessThan(DOWN.baseSec)
  })
  it('지휘력은 시간과 처치로 차고 최대를 넘지 않는다', () => {
    expect(gainCommand(0, 2, 3, none)).toBeCloseTo(COMMAND.regen * 2 + COMMAND.perKill * 3)
    expect(gainCommand(COMMAND.max - 1, 100, 0, none)).toBe(COMMAND.max)
    expect(gainCommand(0, 1, 0, orderMods(['hq']))).toBeGreaterThan(COMMAND.regen)
  })
  it('수류탄: 작전 카드가 비용을 낮추고 피해를 올린다', () => {
    expect(grenadeCost(none)).toBe(COMMAND.grenadeCost)
    expect(grenadeCost(orderMods(['grenades']))).toBeLessThan(COMMAND.grenadeCost)
    expect(grenadeDamage(1, none)).toBe(COMMAND.grenadeDamage)
    expect(grenadeDamage(1, orderMods(['he']))).toBeGreaterThan(grenadeDamage(1, none))
    expect(grenadeDamage(5, none)).toBeGreaterThan(grenadeDamage(1, none))
  })
})

describe('v2 작전 카드', () => {
  it('효과를 더하고, 모르는 id는 무시한다', () => {
    expect(Object.values(none).every((v) => v === 0)).toBe(true)
    expect(orderMods(['없는카드'])).toEqual(none)
    expect(orderMods(['he', 'liaison'])).toMatchObject({ blast: 0.4, support: 2 })
  })
  it('같은 시드는 같은 3장, 서로 다르고 이미 고른 것은 빠진다', () => {
    const a = rollOrders([], createRng(7))
    expect(rollOrders([], createRng(7))).toEqual(a)
    expect(new Set(a).size).toBe(3)
    for (let seed = 0; seed < 50; seed++) expect(rollOrders(['ap', 'he'], createRng(seed)).some((id) => id === 'ap' || id === 'he')).toBe(false)
    const all = Object.keys(ORDERS)
    expect(rollOrders(all.slice(1), createRng(1))).toEqual([all[0]])
    expect(rollOrders(all, createRng(1))).toEqual([])
  })
  it('모든 카드에 이름·설명·0이 아닌 효과가 있고, 한 판에 고를 만큼 충분하다', () => {
    for (const o of Object.values(ORDERS)) {
      expect(o.name && o.desc && o.style).toBeTruthy()
      expect(Object.values(o.mods).some((v) => v !== 0)).toBe(true)
    }
    expect(Object.keys(ORDERS).length).toBeGreaterThanOrEqual(ORDER_WAVES.length + 2)
  })
})

describe('첫 판 안내', () => {
  const s = { phase: 'prep' as const, wave: 1, bench: 0, deployed: 1, aims: 0, countered: false }
  it('1웨이브 준비는 구매, 배치, 투입 순서로 안내한다', () => {
    expect(coachId(s)).toBe('buy')
    expect(coachId({ ...s, bench: 1 })).toBe('place')
    expect(coachId({ ...s, deployed: 2 })).toBe('go')
  })
  it('2웨이브 준비에 엄폐를, 그 뒤 준비에는 아무것도 띄우지 않는다', () => {
    expect(coachId({ ...s, wave: 2 })).toBe('build')
    expect(coachId({ ...s, wave: 3 })).toBeNull()
  })
  it('조준이 뜨면 끊기를, 끊어 본 뒤 여럿이 조준하면 전원 엄폐를 안내한다', () => {
    const f = { ...s, phase: 'fight' as const, wave: 3 }
    expect(coachId(f)).toBeNull()
    expect(coachId({ ...f, aims: 1 })).toBe('counter')
    expect(coachId({ ...f, aims: 1, countered: true })).toBeNull()
    expect(coachId({ ...f, aims: 2, countered: true })).toBe('cover')
  })
})
