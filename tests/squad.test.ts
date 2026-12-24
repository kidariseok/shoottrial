import { describe, expect, it } from 'vitest'
import { CARD_KEYS, SQUAD, type CardKey } from '../src/data'
import { RECOMMENDED, shopPool, squadBranches, squadGap, squadPool, isRecommended } from '../src/squad'

const ALL = [...CARD_KEYS]
const first = ALL.slice(0, SQUAD.size)

describe('squadPool (V2-DESIGN §6.4)', () => {
  it('해금이 8종 이하면 편성과 관계없이 CARD_KEYS 순서로 전부 돌려준다', () => {
    const three: CardKey[] = ['sniper', 'blower', 'rifle']
    expect(squadPool(three, undefined)).toEqual(['rifle', 'sniper', 'blower'])
    expect(squadPool(three, ['sniper'])).toEqual(['rifle', 'sniper', 'blower'])
    expect(squadPool([...first].reverse(), ['cook'])).toEqual(first)
  })

  it('9종 이상이면 고른 8종만 CARD_KEYS 순서로 돌려준다', () => {
    const pick = ['signal', 'antitank', 'mortar', 'medic', 'chem', 'miner', 'cook', 'rifle']
    expect(squadPool(ALL, pick)).toEqual(ALL.filter((k) => pick.includes(k)))
  })

  it('소총수가 빠진 8종이면 소총수를 넣고 고른 순서대로 앞의 7종만 쓴다', () => {
    const pick = ['signal', 'antitank', 'mortar', 'medic', 'chem', 'miner', 'cook', 'blower']
    const got = squadPool(ALL, pick)
    expect(got).toHaveLength(SQUAD.size)
    expect(got).toContain('rifle')
    expect(got).not.toContain('blower')
  })

  it('모르는 id·해금하지 않은 id·중복은 버리고 모자란 만큼 CARD_KEYS 순서로 채운다', () => {
    const nine = ALL.filter((k) => k !== 'antitank')
    const got = squadPool(nine, ['signal', 'signal', 'nope', 'antitank', 'mortar'])
    expect(got).toEqual(['rifle', 'sniper', 'blower', 'cook', 'miner', 'chem', 'mortar', 'signal'])
  })

  it('넘치면 고른 순서대로 8종까지만 쓴다', () => {
    expect(squadPool(ALL, ALL)).toEqual(first)
  })

  it('편성이 없거나 비어 있으면 앞에서부터 채운다', () => {
    expect(squadPool(ALL, undefined)).toEqual(first)
    expect(squadPool(ALL, [])).toEqual(first)
  })

  it('해금 목록에 소총수가 없어도 넣고, 받은 배열은 바꾸지 않는다', () => {
    const unlocked: CardKey[] = ['sniper']
    expect(squadPool(unlocked, undefined)).toEqual(['rifle', 'sniper'])
    expect(unlocked).toEqual(['sniper'])
  })
})

describe('shopPool', () => {
  it('해금이 없으면 편성 그대로다', () => {
    expect(shopPool(first, null)).toEqual(first)
  })

  it('판 도중 9종째를 해금하면 편성 8종을 그대로 두고 새 카드를 더한다', () => {
    const got = shopPool(first, 'engineer')
    expect(got).toEqual(ALL.filter((k) => first.includes(k) || k === 'engineer'))
    expect(got).toHaveLength(SQUAD.size + 1)
  })

  it('편성에 없는 해금 카드는 넣지 않고, 순서는 CARD_KEYS를 따른다', () => {
    expect(shopPool(['mg', 'sniper', 'rifle'], 'cook')).toEqual(['rifle', 'sniper', 'cook', 'mg'])
  })
})

describe('편성 도움 (T-140)', () => {
  it('추천 편성은 8종이고, 해금하지 않은 자리는 지금 규칙대로 채운다', () => {
    expect(squadPool(ALL, RECOMMENDED)).toEqual(ALL.filter((k) => RECOMMENDED.includes(k)))
    const got = squadPool(ALL.filter((k) => k !== 'antitank'), RECOMMENDED)
    expect(got).toHaveLength(SQUAD.size)
    expect(got).toContain('miner')
    expect(got).not.toContain('antitank')
  })

  it('모자란 역할은 급한 것 하나만 말하고, 추천 편성에는 할 말이 없다', () => {
    expect(squadGap(RECOMMENDED)).toBeNull()
    expect(squadGap(['rifle'])).toContain('장갑차')
    expect(squadGap(RECOMMENDED.filter((k) => k !== 'cook'))).toContain('치료')
    expect(squadGap(RECOMMENDED.filter((k) => k !== 'blower'))).toContain('밀어낼')
  })

  it('켤 수 있는 병과 연계를 알려 준다', () => {
    expect(squadBranches(RECOMMENDED)).toEqual(['보병', '포병', '공병'])
    expect(squadBranches(['rifle', 'sniper'])).toEqual([])
  })
})

describe('추천 편성과 같은지', () => {
  it('순서와 상관없이 같은 병과면 참, 하나라도 다르면 거짓이다', () => {
    const same = [...RECOMMENDED].reverse()
    expect(isRecommended(CARD_KEYS, same)).toBe(true)
    expect(isRecommended(CARD_KEYS, same.slice(1))).toBe(false)
    expect(isRecommended(CARD_KEYS, [...same.slice(1), 'chem'])).toBe(false)
  })
})
