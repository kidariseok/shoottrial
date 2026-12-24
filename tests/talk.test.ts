import { describe, expect, it } from 'vitest'
import { frontsDone, daysLeft } from '../src/career'
import { ELITES, FRONTS, MEDAL_RULE } from '../src/data-career'
import { TALK, TALKERS } from '../src/data-talk'
import type { PlayRun } from '../src/rules'
import { defaultSave, type Save } from '../src/save'
import { fits, hearLine, isNews, pickTalk, storyCount, type Ctx } from '../src/talk'

const NOW = 1_000_000_000
const run = (result: PlayRun['result'], ago = 1000): PlayRun => ({ t: NOW - ago, result, wave: 3, sec: 60, events: [] })
const ctx = (s: Partial<Save> = {}, runs: PlayRun[] = [], said: string[] = []): Ctx => ({ save: { ...defaultSave(), ...s }, runs, said, now: NOW })
const of = (who: 'park' | 'lee') => TALK.filter((l) => l.who === who)
const first = () => 0

describe('대사 목록', () => {
  it('박취사 45줄, 이상병 35줄 이상이고 id와 글이 겹치지 않는다', () => {
    expect(of('park').length).toBeGreaterThanOrEqual(45)
    expect(of('lee').length).toBeGreaterThanOrEqual(35)
    expect(new Set(TALK.map((l) => l.id)).size).toBe(TALK.length)
    expect(new Set(TALK.map((l) => l.text)).size).toBe(TALK.length)
  })
  it('한 줄은 짧고, 전에 있던 여섯 줄이 남아 있다', () => {
    for (const l of TALK) expect(l.text.length, l.text).toBeLessThanOrEqual(56)
    for (const old of ['저격은 관통이다', '사거리 안이면', '적이 가까워지면', '밥 먹고 해야지', '제설병 뒤에 취사병', '짬밥 안 되는 소리']) expect(TALK.some((l) => l.text.startsWith(old)), old).toBe(true)
  })
  it('처음 온 신병도 조건 없는 이야기만으로 짬밥장을 받을 수 있다', () => {
    expect(of('park').filter((l) => !l.when).length).toBeGreaterThanOrEqual(MEDAL_RULE.stories)
  })
  it('모든 줄이 언젠가는 나온다', () => {
    const worlds = [0, 1, 2, 3, 4, 5].flatMap((n) => [0, 4].map((extra) => {
      const held = [0, 1, 2, 3, 4].map((i) => (i < n ? 10 : i === n ? extra : 0))
      const s: Partial<Save> = { held, bestWave: 10, runs: 50, unlocked: ['rifle', 'mg', 'antitank', 'cook', 'engineer', 'chem', 'medic', 'signal', 'miner', 'mortar'], elites: ELITES.map((e) => e.id), medals: { gate: 1, first: 1, intact: 1, comeback: 1, counter: 1, armor: 1 } }
      return [ctx(s, [run('win')]), ctx(s, [run('lose'), run('lose'), run('lose')])]
    })).flat()
    // 전투가 아직 없는 전선의 이야기는 그 전선이 열리면 나온다
    for (const l of TALK.filter((x) => FRONTS[x.when?.front ?? 0]!.ready)) expect(worlds.some((w) => fits(l, w)), l.id).toBe(true)
  })
})

describe('정예를 알아보는 말(T-146)', () => {
  it('정예마다 두 사람이 두 가지씩 알아보고, 증명하지 않은 정예의 말은 하지 않는다', () => {
    for (const who of ['park', 'lee'] as const) for (const e of ELITES) expect(of(who).filter((l) => l.when?.elite === e.id).length, `${who} ${e.id}`).toBe(2)
    const c = ctx({ elites: ['commando'] })
    const now = TALK.filter((l) => typeof l.when?.elite === 'string' && fits(l, c))
    expect(new Set(now.map((l) => l.when?.elite))).toEqual(new Set(['commando']))
  })
})

describe('고르는 순서', () => {
  it('방금 이겼으면 이긴 이야기부터, 같은 일은 한 번 들어와서 한 번만 말한다', () => {
    const a = pickTalk('park', ctx({}, [run('win')]), first)!
    expect(a.when?.win).toBe(true)
    const b = pickTalk('park', ctx({ heard: [a.id] }, [run('win')], [a.id]), first)!
    expect(isNews(b)).toBe(false)
  })
  it('이긴 이야기를 다 들은 뒤에 또 이겨도 이긴 이야기를 하고, 진급 이야기는 되풀이하지 않는다', () => {
    const heard = TALK.map((l) => l.id)
    expect(pickTalk('park', ctx({ heard }, [run('win')]), first)!.when?.win).toBe(true)
    expect(pickTalk('lee', ctx({ heard }, [run('lose')]), first)!.when?.lose).toBe(true)
    expect(isNews(pickTalk('park', ctx({ heard, held: [10] }), first)!)).toBe(false)
  })
  it('오래된 판은 방금 있었던 일이 아니다', () => {
    expect(isNews(pickTalk('park', ctx({}, [run('win', 86_400_000)]), first)!)).toBe(false)
  })
  it('연달아 지면 진 이야기보다 먼저 위로한다', () => {
    expect(pickTalk('park', ctx({}, [run('lose'), run('lose'), run('lose')]), first)!.when?.streak).toBeDefined()
  })
  it('다른 전선·계급의 이야기는 하지 않는다', () => {
    const c = ctx()
    for (const l of TALK.filter((x) => fits(x, c))) {
      const [lo, hi] = l.when?.done ?? [0, 5]
      expect(frontsDone(c.save) >= lo && frontsDone(c.save) <= hi, l.id).toBe(true)
      const [a, b] = l.when?.days ?? [0, 1000]
      expect(daysLeft(c.save) >= a && daysLeft(c.save) <= b, l.id).toBe(true)
    }
  })
  it('못 들은 이야기를 다 할 때까지 되풀이하지 않고, 다 들은 뒤에도 바로 앞의 것은 피한다', () => {
    let save = { ...defaultSave() } as Save
    const said: string[] = []
    const n = TALK.filter((l) => l.who === 'lee' && fits(l, ctx())).length
    for (let i = 0; i < n + 30; i++) {
      const l = pickTalk('lee', { ...ctx(), save, said })!
      if (i < n) expect(save.heard ?? []).not.toContain(l.id)
      else expect(l.id).not.toBe(said.at(-1))
      save = hearLine(save, l.id)
      said.push(l.id)
    }
  })
})

describe('들은 이야기', () => {
  it('박취사의 이야기를 스무 가지 들으면 짬밥장을 받고, 이상병의 이야기는 세지 않는다', () => {
    let s = defaultSave()
    for (const l of of('lee').slice(0, 30)) s = hearLine(s, l.id)
    expect(storyCount(s, 'park')).toBe(0)
    const twenty = of('park').slice(0, MEDAL_RULE.stories)
    for (const l of twenty.slice(1)) s = hearLine(s, l.id)
    expect(s.medals?.mess).toBeUndefined()
    s = hearLine(s, twenty[0]!.id)
    expect(s.medals?.mess).toBe(1000)
  })
  it('같은 이야기를 두 번 적지 않는다', () => {
    const id = of('park')[0]!.id
    expect(hearLine(hearLine(defaultSave(), id), id).heard).toEqual([id])
  })
  it('말하는 사람마다 이름과 계급이 있다', () => {
    for (const t of Object.values(TALKERS)) expect(t.name && t.role).toBeTruthy()
  })
})
