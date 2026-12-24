import { beforeEach, describe, expect, it, vi } from 'vitest'

// 느린 저장소: 쓰기마다 걸리는 시간을 따로 정한다. 먼저 부른 쓰기가 나중에 끝나는 상황을 만든다
const store = vi.hoisted(() => ({ value: null as string | null, delays: [] as number[], fail: false }))
vi.mock('../src/platform', () => ({
  prefsGet: async () => {
    const seen = store.value
    await new Promise((r) => setTimeout(r, 5))
    return seen
  },
  prefsSet: async (_key: string, value: string) => {
    await new Promise((r) => setTimeout(r, store.delays.shift() ?? 1))
    if (store.fail) {
      store.fail = false
      throw new Error('저장 실패')
    }
    store.value = value
  },
}))
import { defaultSave, load, patchSave, recordWin, save } from '../src/save'

const base = { ...defaultSave(), firstRun: false }
const win = (s: typeof base) => recordWin(s, 3, ['rifle'])

describe('저장은 한 줄로 선다', () => {
  beforeEach(() => {
    store.value = JSON.stringify(base)
    store.delays = []
  })

  it('먼저 부른 쓰기가 느려도 마지막 값이 남는다', async () => {
    store.delays = [30, 1]
    await Promise.all([save({ ...base, bestWave: 3 }), save({ ...base, bestWave: 7 })])
    expect((await load()).bestWave).toBe(7)
  })

  it('patchSave와 save를 어느 순서로 겹쳐 불러도 둘 다 남는다', async () => {
    store.delays = [30, 20, 1]
    void save({ ...base, bestWave: 10 })
    void patchSave(win)
    void save({ ...base, bestWave: 10, name: '박일병' })
    expect(await load()).toMatchObject({ bestWave: 10, name: '박일병', wins: 1, bestLines: 3, wonWith: ['rifle'] })
  })

  it('부른 뒤에 고친 값은 섞이지 않고, 끝난 patchSave는 다시 얹지 않는다', async () => {
    const mine = { ...base, bestWave: 4 }
    const done = save(mine)
    mine.bestWave = 9
    await done
    expect((await load()).bestWave).toBe(4)
    const after = await patchSave(win)
    await save(after)
    expect((await load()).wins).toBe(1)
  })

  it('쓰기 하나가 실패해도 다음 쓰기는 이어진다', async () => {
    store.fail = true
    const bad = save({ ...base, bestWave: 2 })
    const good = save({ ...base, bestWave: 5 })
    await expect(bad).rejects.toThrow()
    await good
    expect((await load()).bestWave).toBe(5)
  })
})
