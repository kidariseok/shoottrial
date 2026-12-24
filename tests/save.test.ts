import { describe, expect, it, vi } from 'vitest'
import { prefsSet } from '../src/platform'
import { defaultSave, leaveTraining, load, offersTraining, parseSave, SAVE_KEY, save, type Save, fillWins } from '../src/save'

describe('save.ts (TECH §5)', () => {
  it('저장된 값이 없으면 기본값을 반환한다', async () => {
    await prefsSet(SAVE_KEY, '')
    const loaded = await load()
    expect(loaded).toEqual(defaultSave())
  })

  it('깨진 JSON이면 save_corrupt 로그를 남기고 기본값을 반환한다', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await prefsSet(SAVE_KEY, '{broken_json: true')
    const loaded = await load()
    expect(loaded).toEqual(defaultSave())
    expect(warnSpy).toHaveBeenCalledWith('save_corrupt')
    warnSpy.mockRestore()
  })

  it('스키마가 손상된 JSON이면 기본값을 반환한다', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await prefsSet(SAVE_KEY, JSON.stringify({ v: 1, name: 123 }))
    const loaded = await load()
    expect(loaded).toEqual(defaultSave())
    expect(warnSpy).toHaveBeenCalledWith('save_corrupt')
    warnSpy.mockRestore()
  })

  it('저장 후 다시 불러오면 같은 값을 반환한다', async () => {
    const custom: Save = {
      v: 1,
      name: '박일병',
      unlocked: ['rifle', 'blower', 'sniper', 'cook'],
      bestWave: 7,
      runs: 12,
      firstRun: false,
      settings: {
        bgm: false,
        sfx: true,
        haptic: false,
        dmgNumbers: true,
      },
    }
    await save(custom)
    const reloaded = await load()
    expect(reloaded).toEqual(custom)
  })

  it('편성이 없는 예전 저장은 그대로 읽힌다', () => {
    const { squad: _none, ...old } = { ...defaultSave(), squad: undefined, name: '박일병', bestWave: 7, runs: 12, firstRun: false }
    const loaded = parseSave(JSON.stringify(old))
    expect(loaded).toEqual(old)
    expect('squad' in loaded).toBe(false)
  })

  it('안내한 적은 저장하고, 틀리면 그 값만 버린다', () => {
    const custom: Save = { ...defaultSave(), seen: ['dog'] }
    expect(parseSave(JSON.stringify(custom))).toEqual(custom)
    expect(parseSave(JSON.stringify({ ...custom, seen: [1] }))).toEqual(defaultSave())
  })

  it('이미 플레이한 폰의 저장은 새 필드가 없어도 하나도 잃지 않고, 훈련을 한 번 권한다', () => {
    const phone = {
      v: 1, name: '시험병', bestWave: 7, runs: 1, firstRun: false,
      unlocked: ['rifle', 'sniper', 'blower', 'cook', 'miner', 'chem', 'medic', 'mortar', 'antitank', 'signal', 'mg', 'engineer'],
      squad: ['rifle', 'sniper', 'blower', 'cook', 'miner', 'chem', 'medic', 'mg'],
      settings: { bgm: true, sfx: true, haptic: true, dmgNumbers: true },
    }
    const loaded = parseSave(JSON.stringify(phone))
    expect(loaded).toEqual(phone)
    expect(offersTraining(loaded)).toBe(true)
    for (const training of ['offered', 'skipped', 'done'] as const) {
      const next = parseSave(JSON.stringify({ ...loaded, training }))
      expect(next).toEqual({ ...phone, training })
      expect(offersTraining(next)).toBe(false)
    }
  })

  it('이름 화면을 아직 지나지 않은 새 저장에는 훈련을 권하지 않는다', () => {
    expect(offersTraining(defaultSave())).toBe(false)
  })

  it('훈련에서 나오면 훈련 기록만 바뀌고, 배운 사람은 다시 하다 나가도 배운 것으로 남는다', () => {
    const s = { ...defaultSave(), firstRun: false, bestWave: 7 }
    expect(leaveTraining(s, false)).toEqual({ ...s, training: 'skipped' })
    expect(leaveTraining(s, true)).toEqual({ ...s, training: 'done' })
    expect(leaveTraining({ ...s, training: 'done' }, false).training).toBe('done')
  })

  it('훈련·소개 기록은 저장하고, 틀리면 그 값만 버린다', () => {
    const custom: Save = { ...defaultSave(), met: ['rifle'], training: 'done' }
    expect(parseSave(JSON.stringify(custom))).toEqual(custom)
    expect(parseSave(JSON.stringify({ ...custom, met: 'rifle', training: 'x' }))).toEqual(defaultSave())
  })

  it('편성은 저장하고 다시 불러와도 같다', async () => {
    const custom: Save = { ...defaultSave(), squad: ['rifle', 'signal'] }
    await save(custom)
    expect(await load()).toEqual(custom)
  })

  it('편성 형식이 틀리면 편성만 버리고 나머지 저장은 지킨다', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const old = { ...defaultSave(), name: '박일병', bestWave: 7 }
    for (const squad of ['x', [1], null, {}]) expect(parseSave(JSON.stringify({ ...old, squad }))).toEqual(old)
    expect(warnSpy).not.toHaveBeenCalled()
    warnSpy.mockRestore()
  })
})

describe('승리 수가 없던 옛 저장', () => {
  const old = { ...defaultSave(), bestWave: 10 }
  const win = { t: 1, result: 'win' as const, wave: 10, sec: 500, events: [{ e: 'card_buy' as const, card: 'mg' as const, rank: 1 }, { e: 'wave_clear' as const, wave: 9, lines: 5, supply: 0 }, { e: 'wave_clear' as const, wave: 10, lines: 3, supply: 0 }] }
  const lose = { t: 2, result: 'lose' as const, wave: 6, sec: 300, events: [] }
  it('남아 있는 판 기록의 승리를 채운다', () => {
    expect(fillWins(old, [win, lose, { ...win, t: 3 }])).toMatchObject({ wins: 2, bestLines: 3, wonWith: ['mg'], bestWave: 10 })
  })
  it('이긴 기록이 없거나 이미 세고 있으면 그대로 둔다', () => {
    expect(fillWins(old, [lose])).toBe(old)
    const counted = { ...old, wins: 1 }
    expect(fillWins(counted, [win])).toBe(counted)
  })
})
