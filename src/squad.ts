// 출전 편성(docs/V2-DESIGN.md §6.4): 상점에 나올 카드를 고른다. 화면·저장 없이 계산만 한다
import { CARD_KEYS, ROOKIE, SQUAD, type CardKey } from './data'

// 소총수 → 고른 순서 → 모자라면 해금한 카드 순으로 채운다. 해금이 SQUAD.size 이하면 전부다. 결과는 CARD_KEYS 순서
export function squadPool(unlocked: readonly CardKey[], squad: readonly string[] | undefined): CardKey[] {
  const open = CARD_KEYS.filter((k) => k === ROOKIE.card || unlocked.includes(k))
  const order = new Set<string>([ROOKIE.card, ...(squad ?? []), ...open])
  const picked = [...order].filter((k) => (open as string[]).includes(k)).slice(0, SQUAD.size)
  return open.filter((k) => picked.includes(k))
}

// 준비 단계의 상점 풀: 편성 + 이번 판에 해금한 카드. 해금이 9종이 되어도 편성한 카드는 밀려나지 않는다
export function shopPool(squad: readonly CardKey[], newUnlock: CardKey | null): CardKey[] {
  return CARD_KEYS.filter((k) => squad.includes(k) || k === newUnlock)
}
