import { describe, expect, it } from 'vitest'
import { CARDS, CARD_KEYS, ENEMY_GUIDE, ENEMY_KEYS } from '../src/data'
import { guideTip } from '../src/rules'

describe('처음 만나는 적의 대응', () => {
  it('어떤 편성에서도 모든 적에게 할 수 있는 대응이 하나는 나온다', () => {
    for (const k of ENEMY_KEYS) {
      for (const squad of [[], ...CARD_KEYS.map((c) => [c]), [...CARD_KEYS]]) expect(guideTip(k, squad).length, `${k} ${squad}`).toBeGreaterThan(5)
      expect(ENEMY_GUIDE.text[k].tips.at(-1)!.card).toBeUndefined()
    }
  })
  it('편성에 없는 병과를 말하지 않는다', () => {
    const said = (text: string) => CARD_KEYS.filter((c) => text.includes(CARDS[c].name))
    for (const k of ENEMY_KEYS) for (const t of ENEMY_GUIDE.text[k].tips) expect(said(t.text), t.text).toEqual(t.card && t.card !== 'miner' ? [t.card] : [])
  })
  it('앞에 적은 병과가 있으면 그 대응을, 없으면 다음 것을 고른다', () => {
    expect(guideTip('assault', ['miner', 'mg'])).toContain('기관총사수')
    expect(guideTip('assault', ['rifle', 'miner'])).toContain('지뢰')
    expect(guideTip('assault', ['rifle'])).toContain('수류탄')
  })
})
