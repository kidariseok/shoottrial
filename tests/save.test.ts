import { describe, expect, it, vi } from 'vitest'
import { prefsSet } from '../src/platform'
import { defaultSave, load, parseSave, SAVE_KEY, save, type Save } from '../src/save'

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
