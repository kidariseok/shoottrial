// 출전 편성(docs/V2-DESIGN.md §6.4): 상점에 나올 카드를 고른다. 화면·저장 없이 계산만 한다
import { BRANCHES, CARD_KEYS, ROOKIE, SQUAD, type CardKey } from './data'
import { activeBranches } from './rules'

// 소총수 → 고른 순서로 담는다. SQUAD.min보다 적게 골랐으면(고른 적이 없어도) 해금한 카드로 SQUAD.size까지 채운다. 결과는 CARD_KEYS 순서
export function squadPool(unlocked: readonly CardKey[], squad: readonly string[] | undefined): CardKey[] {
  const open = CARD_KEYS.filter((k) => k === ROOKIE.card || unlocked.includes(k))
  const chosen = [...new Set<string>([ROOKIE.card, ...(squad ?? [])])].filter((k) => (open as string[]).includes(k))
  const picked = (chosen.length < SQUAD.min ? [...new Set([...chosen, ...open])] : chosen).slice(0, SQUAD.size)
  return open.filter((k) => picked.includes(k))
}

// 준비 단계의 상점 풀: 편성 + 이번 판에 해금한 카드. 해금이 9종이 되어도 편성한 카드는 밀려나지 않는다
export function shopPool(squad: readonly CardKey[], newUnlock: CardKey | null): CardKey[] {
  return CARD_KEYS.filter((k) => squad.includes(k) || k === newUnlock)
}

// "추천 편성" 단추가 담는 병과. 해금하지 않은 자리는 squadPool이 지금 규칙대로 채운다
export const RECOMMENDED: readonly CardKey[] = ['rifle', 'sniper', 'blower', 'cook', 'mortar', 'antitank', 'mg', 'engineer']

// 지금 고른 병과가 추천 편성과 같은가. 해금하지 않은 자리를 채운 것까지 견준다
export const isRecommended = (unlocked: readonly CardKey[], picked: readonly CardKey[]): boolean => {
  const want = squadPool(unlocked, RECOMMENDED)
  return want.length === picked.length && want.every((c) => picked.includes(c))
}

// 없으면 곤란한 역할, 급한 순서. 하나만 알려 준다
const NEEDS: readonly { cards: readonly CardKey[]; text: string }[] = [
  { cards: ['antitank'], text: '장갑차를 상대할 병과가 없습니다.' },
  { cards: ['cook', 'medic'], text: '아군을 치료할 병과가 없습니다.' },
  { cards: ['blower'], text: '앞에서 적을 밀어낼 병과가 없습니다.' },
  { cards: ['mg', 'antitank'], text: '방패병을 상대할 병과가 없습니다.' },
]
// 아직 하나도 해금하지 않은 역할은 말하지 않는다
export const squadGap = (squad: readonly CardKey[], unlocked: readonly CardKey[] = CARD_KEYS): string | null =>
  NEEDS.find((n) => n.cards.some((c) => unlocked.includes(c)) && !n.cards.some((c) => squad.includes(c)))?.text ?? null

// 이 편성으로 켤 수 있는 병과 연계의 이름(V2-DESIGN §6.3)
export const squadBranches = (squad: readonly CardKey[]): string[] => activeBranches(squad).map((b) => BRANCHES[b].name)
