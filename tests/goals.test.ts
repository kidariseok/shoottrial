// T-140 결과 화면의 이유와 다음 목표
import { describe, expect, it } from 'vitest'
import { CARD_KEYS, UNLOCK, type CardKey } from '../src/data'
import { lossText, recordText, waveAdvice, worstWave } from '../src/goals'
import { WAVES } from '../src/stages'

const lost = (wave: number, col: number) => ({ e: 'line_lost', wave, col })

describe('왜 졌는지', () => {
  it('저지선을 가장 많이 잃은 웨이브를 고르고, 같으면 나중 웨이브다', () => {
    expect(worstWave([lost(3, 0), lost(4, 1), lost(4, 1), lost(4, 2), lost(6, 4)])).toEqual({ wave: 4, lost: 3, col: 1 })
    expect(worstWave([lost(3, 0), lost(6, 4)])).toEqual({ wave: 6, lost: 1, col: 4 })
  })

  it('여러 열에서 고르게 잃었으면 열을 말하지 않는다', () => {
    const l = worstWave([lost(5, 0), lost(5, 3)])!
    expect(l.col).toBeNull()
    expect(lossText(l)).toBe('5웨이브에서 저지선 2개를 잃었습니다.')
    expect(lossText({ wave: 4, lost: 3, col: 1 })).toBe('4웨이브 2번째 열에서 저지선 3개를 잃었습니다.')
  })

  it('사건이 없거나 값이 깨졌으면 없던 것으로 본다', () => {
    expect(worstWave([])).toBeNull()
    expect(worstWave([{ e: 'wave_clear', wave: 3 }, { e: 'line_lost' }, { e: 'line_lost', wave: '3', col: 1 }])).toBeNull()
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
    expect(waveAdvice(2, UNLOCK.base, UNLOCK.base)).toBe('군견은 제설병이 잘 잡습니다. 맨 앞줄에 세우세요.')
    expect(waveAdvice(5, UNLOCK.base, UNLOCK.base)).toBe('기관총조가 조준하면 바로 누르세요. 공격이 끊깁니다.')
    expect(waveAdvice(5, CARD_KEYS, CARD_KEYS)).toBe('장갑차는 대전차병이 잘 잡습니다. 모래주머니 바로 뒤에 세우세요.')
    expect(waveAdvice(5, CARD_KEYS, ['rifle'])).toContain('출전 편성에 넣어 보세요')
    expect(waveAdvice(99, CARD_KEYS, CARD_KEYS)).toBeNull()
  })

  it('최고 기록은 넘겼을 때만 말한다', () => {
    expect(recordText(7, 8)).toBe('최고 기록 7웨이브 → 8웨이브')
    expect([recordText(8, 8), recordText(8, 5), recordText(0, 3)]).toEqual([null, null, null])
  })
})
