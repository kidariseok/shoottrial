// T-140 결과 화면의 이유와 다음 목표
import { describe, expect, it } from 'vitest'
import { CARD_KEYS, UNLOCK, type CardKey } from '../src/data'
import { betterText, clock, lossText, nextGoal, notWonWith, goalLabel, recordText, waveAdvice, worstWave } from '../src/goals'
import { defaultSave, parseSave, recordWin, type Save } from '../src/save'
import { WAVES } from '../src/stages'

const lost = (wave: number, col: number) => ({ e: 'line_lost', wave, col })

it('걸린 시간을 분과 초로 적는다', () => {
  expect([0, 59, 60, 372].map(clock)).toEqual(['0초', '59초', '1분 0초', '6분 12초'])
})

describe('지난 판과 견주기', () => {
  const run = (wave: number, events: ReturnType<typeof lost>[] = [], result: 'win' | 'lose' | 'quit' = 'lose') => ({ result, wave, events })
  it('더 멀리 갔거나, 같은 웨이브를 저지선을 덜 잃고 맞았을 때만 말한다', () => {
    expect(betterText(run(3), run(5))).toBe('지난 판보다 2웨이브 더 버텼습니다.')
    expect(betterText(run(5, [lost(2, 0), lost(3, 0), lost(5, 1)]), run(5, [lost(4, 0), lost(5, 1), lost(5, 2)]))).toBe('지난 판보다 저지선을 1개 덜 잃고 5웨이브를 맞았습니다.')
  })
  it('그대로거나 못했거나, 견줄 판이 없거나, 진 판이 아니면 말하지 않는다', () => {
    expect(betterText(run(5), run(5))).toBeNull()
    expect(betterText(run(5), run(3))).toBeNull()
    expect(betterText(run(5), run(5, [lost(4, 0)]))).toBeNull()
    expect(betterText(run(5, [lost(5, 0), lost(5, 1)]), run(5, [lost(5, 0)]))).toBeNull() // 마지막 웨이브에서 잃은 수는 견주지 않는다
    expect(betterText(undefined, run(5))).toBeNull()
    expect(betterText(run(3), run(5, [], 'quit'))).toBeNull()
    expect(betterText(run(10, [lost(2, 0)], 'win'), run(10))).toBeNull()
  })
})

describe('왜 졌는지', () => {
  it('저지선을 가장 많이 잃은 웨이브를 고르고, 같으면 나중 웨이브다', () => {
    expect(worstWave([lost(3, 0), lost(4, 1), lost(4, 1), lost(4, 2), lost(6, 4)], 6)).toMatchObject({ wave: 4, lost: 3, cols: [{ col: 1, n: 2 }, { col: 2, n: 1 }], end: { wave: 6, lost: 1 }, revived: false })
    expect(worstWave([lost(3, 0), lost(6, 4)], 6)).toMatchObject({ wave: 6, lost: 1 })
  })

  it('여러 열과 부활이 섞여도 열별 횟수의 합이 그 웨이브의 손실과 같고, 한 열에 다 떠넘기지 않는다', () => {
    const run = [lost(7, 0), lost(8, 2), ...[3, 3, 0, 1, 3, 4].map((c) => lost(9, c))]
    const l = worstWave(run, 9)!
    expect(l.cols.reduce((n, c) => n + c.n, 0)).toBe(l.lost)
    expect(l).toMatchObject({ lost: 6, total: 8, revived: true })
    expect(lossText(l)).toBe('9웨이브에서 저지선 6개를 잃었습니다. 4번째 열이 3번으로 가장 많이 뚫렸습니다. 이 판에서 잃은 저지선은 부활 포함 8개입니다.')
  })

  it('한 웨이브에서 다 잃고 부활까지 한 판은 수를 한 번만 적는다', () => {
    // 9웨이브에서 실제로 진 판의 기록
    expect(lossText(worstWave([0, 4, 2, 4, 2, 3, 0, 1].map((c) => lost(9, c)), 9)!)).toBe('9웨이브에서 저지선 8개를 잃었습니다(부활 포함). 1·3·5번째 열이 2번씩 가장 많이 뚫렸습니다.')
  })

  it('진 웨이브가 다르면 함께 적는다', () => {
    expect(lossText(worstWave([lost(6, 0), lost(6, 0), lost(6, 1), lost(7, 2), lost(7, 3)], 7)!)).toBe('6웨이브에서 저지선을 가장 많이(3개) 잃었습니다. 1번째 열이 2번으로 가장 많이 뚫렸습니다. 그 뒤 7웨이브에서 2개를 더 잃고 졌습니다.')
  })

  it('뚫린 열이 하나거나 고르면 그대로 적는다', () => {
    const say = (...cols: number[]) => lossText(worstWave(cols.map((c) => lost(5, c)), 5)!)
    expect(say(0)).toBe('5웨이브에서 저지선 1개를 잃었습니다. 1번째 열이 뚫렸습니다.')
    expect(say(1, 1, 1)).toContain('모두 2번째 열이 뚫렸습니다.')
    expect(say(3, 0)).toContain('1·4번째 열이 1번씩 뚫렸습니다.')
    expect(say(3, 0, 3, 0, 2)).toContain('1·4번째 열이 2번씩 가장 많이 뚫렸습니다.')
  })

  it('사건이 없거나 값이 깨졌으면 없던 것으로 본다', () => {
    expect(worstWave([], 3)).toBeNull()
    expect(worstWave([{ e: 'wave_clear', wave: 3 }, { e: 'line_lost' }, { e: 'line_lost', wave: '3', col: 1 }], 3)).toBeNull()
    expect(worstWave([{ ...lost(3, 1), type: '없는 적' }], 3)!.by).toEqual([])
  })

  it('뚫은 적을 알면 그 적의 대응을, 모르면 그 웨이브에 나온 적이라고 적는다', () => {
    const l = worstWave([{ ...lost(6, 1), type: 'dog' }, { ...lost(6, 1), type: 'shield' }, { ...lost(6, 2), type: 'dog' }], 6)!
    expect(l.by).toEqual(['dog', 'shield'])
    expect(waveAdvice(6, CARD_KEYS, CARD_KEYS, l.by)).toBe('저지선을 뚫은 군견은 제설병이 잘 잡습니다. 맨 앞줄에 세우세요.')
    expect(waveAdvice(6, CARD_KEYS, CARD_KEYS)).toMatch(/^6웨이브에 나온 /)
  })

  it('해금하지 않은 병과는 어느 웨이브에서도 권하지 않는다', () => {
    const names: Partial<Record<CardKey, string>> = { mg: '기관총사수', antitank: '대전차병', cook: '취사병', engineer: '공병' }
    WAVES.forEach((_, i) => {
      const text = waveAdvice(i + 1, UNLOCK.base, UNLOCK.base)
      expect(text).toBeTruthy()
      for (const n of Object.values(names)) expect(text).not.toContain(n)
    })
  })

  it('처음 나온 적을 먼저 보고, 병과가 없으면 할 수 있는 다른 대응을 고른다', () => {
    expect(waveAdvice(2, UNLOCK.base, UNLOCK.base)).toBe('2웨이브에 나온 군견은 제설병이 잘 잡습니다. 맨 앞줄에 세우세요.')
    expect(waveAdvice(5, UNLOCK.base, UNLOCK.base)).toBe('5웨이브에 나온 기관총조가 조준하면 바로 누르세요. 공격이 끊깁니다.')
    expect(waveAdvice(5, CARD_KEYS, CARD_KEYS)).toBe('5웨이브에 나온 장갑차는 대전차병이 잘 잡습니다. 모래주머니 바로 뒤에 세우세요.')
    expect(waveAdvice(5, CARD_KEYS, ['rifle'])).toContain('생활관에서 출전 준비를 눌러 편성에 넣어 보세요')
    expect(waveAdvice(99, CARD_KEYS, CARD_KEYS)).toBeNull()
  })

  it('최고 기록은 넘겼을 때만 말한다', () => {
    expect(recordText(7, 8)).toBe('최고 기록 7웨이브 → 8웨이브')
    expect([recordText(8, 8), recordText(8, 5), recordText(0, 3)]).toEqual([null, null, null])
  })
})

describe('다음 목표', () => {
  const ALL = [...CARD_KEYS]
  const old: Save = { ...defaultSave(), unlocked: ALL, bestWave: 7, runs: 1, firstRun: false }

  it('갓 시작했거나 5웨이브에서 지면 다음 해금을 알려 준다', () => {
    expect(nextGoal(defaultSave(), UNLOCK.base)).toEqual({ text: '5웨이브에 도달하면 박격포병', unit: '해금한 병과', now: 3, of: 12 })
    expect(nextGoal({ ...defaultSave(), bestWave: 5 }, [...UNLOCK.base, 'mortar'])).toMatchObject({ text: '5웨이브에 도달하면 대전차병', now: 4 })
  })

  it('다 해금한 예전 저장은 완주가 목표다. 10웨이브에서 진 것은 막아 낸 것이 아니다', () => {
    expect(nextGoal(parseSave(JSON.stringify(old)), ALL)).toEqual({ text: '10웨이브를 막아 내기', unit: '막아 낸 웨이브', now: 6, of: 10 })
    expect(nextGoal({ ...old, bestWave: 10 }, ALL)).toMatchObject({ text: '10웨이브를 막아 내기', now: 9 })
  })

  it('첫 승리 뒤에는 저지선을 더 남기기, 하나도 안 잃으면 다른 편성이다', () => {
    const first = recordWin(old, 3, ['rifle', 'mg'])
    expect(nextGoal(first, ALL)).toEqual({ text: '저지선 3개 넘게 남기고 이기기', unit: '남긴 저지선', now: 3, of: 5 })
    const clean = recordWin(first, 5, ['rifle', 'cook'])
    expect(nextGoal(clean, ALL)).toEqual({ text: '다른 편성으로 이기기', unit: '함께 이긴 병과', now: 3, of: 12 })
    expect(clean).toMatchObject({ wins: 2, bestLines: 5, bestWave: 7, runs: 1 })
    expect(recordWin(clean, 1, []).bestLines).toBe(5)
  })

  it('열두 병과와 모두 이기면 다 이뤘다고 적고 같은 목표를 되풀이하지 않는다', () => {
    const near = recordWin(old, 5, CARD_KEYS.slice(0, 8))
    expect(notWonWith(near)).toEqual(CARD_KEYS.slice(8))
    expect(goalLabel(nextGoal(near, ALL))).toBe('다음 목표')
    const all = recordWin(near, 5, CARD_KEYS.slice(8))
    expect(notWonWith(all)).toEqual([])
    expect(nextGoal(all, ALL)).toEqual({ text: '모든 병과와 함께 이겼습니다', unit: '함께 이긴 병과', now: 12, of: 12, done: true })
    expect(goalLabel(nextGoal(all, ALL))).toBe('목표 달성')
    expect(notWonWith(old)).toEqual([]) // 첫 승리 전에는 표시하지 않는다
  })

  it('이긴 기록은 다시 읽어도 남고, 틀리면 그 값만 버린다', () => {
    const won = recordWin(old, 4, ['rifle'])
    expect(parseSave(JSON.stringify(won))).toEqual(won)
    expect(parseSave(JSON.stringify({ ...won, wins: 'x', bestLines: -1, wonWith: [1] }))).toEqual(old)
  })
})

describe('폭파조에게 뚫렸을 때', () => {
  it('조준하지 않는 적에게 조준을 끊으라고 하지 않는다', () => {
    expect(waveAdvice(4, ['rifle', 'blower', 'sniper'], ['rifle', 'blower', 'sniper'], ['sapper'])).not.toMatch(/폭파조[이가] 조준/)
  })
})
