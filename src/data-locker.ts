// 내 관물대(docs/V2-DESIGN.md §6.9): 자리·물건의 단일 출처와 그 계산. 그림은 ui/locker.ts. 능력치에는 영향이 없다
import { frontsDone, hasMedal, meritOf } from './career'
import { FRONTS, MEDALS, MEDAL_KEYS, type MedalId } from './data-career'
import type { Save } from './save'
import { storyCount } from './talk'

// 관물대는 폭을 360으로 두고 그린다. x·w·h는 그 단위, y는 관물대 높이에 대한 비율(가운데 점)이다. 화면이 길면 세로 간격만 늘어난다
export type SlotKind = 'medal' | 'item' | 'photo'
export const SLOTS = {
  shelf1: { kind: 'item', name: '위 선반 왼쪽', x: 143, y: 0.13, w: 62, h: 62 },
  shelf2: { kind: 'item', name: '위 선반 오른쪽', x: 217, y: 0.13, w: 62, h: 62 },
  photo: { kind: 'photo', name: '왼쪽 문', x: 47, y: 0.47, w: 70, h: 84 },
  rack1: { kind: 'medal', name: '훈장 걸이 왼쪽', x: 127, y: 0.715, w: 48, h: 60 },
  rack2: { kind: 'medal', name: '훈장 걸이 가운데', x: 180, y: 0.715, w: 48, h: 60 },
  rack3: { kind: 'medal', name: '훈장 걸이 오른쪽', x: 233, y: 0.715, w: 48, h: 60 },
  door1: { kind: 'medal', name: '오른쪽 문 첫째', x: 313, y: 0.2, w: 60, h: 75 },
  door2: { kind: 'medal', name: '오른쪽 문 둘째', x: 313, y: 0.38, w: 60, h: 75 },
  door3: { kind: 'medal', name: '오른쪽 문 셋째', x: 313, y: 0.56, w: 60, h: 75 },
  door4: { kind: 'medal', name: '오른쪽 문 넷째', x: 313, y: 0.74, w: 60, h: 75 },
  floor1: { kind: 'item', name: '아래 칸 왼쪽', x: 124, y: 0.885, w: 50, h: 50 },
  floor2: { kind: 'item', name: '아래 칸 오른쪽', x: 236, y: 0.885, w: 50, h: 50 },
} as const satisfies Record<string, { kind: SlotKind; name: string; x: number; y: number; w: number; h: number }>
export type SlotId = keyof typeof SLOTS
export const SLOT_KEYS = Object.keys(SLOTS) as SlotId[]

// start: 처음부터, front: 그 전선을 끝내면, medal: 그 훈장을 받으면, stories: 박취사의 이야기, merit: PX에서 유공으로
type Get = 'start' | { front: number } | { medal: MedalId } | { stories: number } | { merit: number }
type Item = { name: string; about: string; kind: 'item' | 'photo'; get: Get }
const ITEM_TABLE = {
  canteen: { name: '수통', about: '첫날 받은 수통. 벌써 찌그러졌다.', kind: 'item', get: 'start' },
  torch: { name: '손전등', about: '불침번의 단짝.', kind: 'item', get: 'start' },
  letters: { name: '편지 묶음', about: '집에서 온 편지. 읽을 때마다 짧다.', kind: 'item', get: 'start' },
  mug: { name: '머그잔', about: '이름을 써 두지 않으면 사라진다.', kind: 'item', get: 'start' },
  home: { name: '가족 사진', about: '입대하던 날 아침에 찍었다.', kind: 'photo', get: 'start' },
  sign: { name: '위병소 팻말', about: '끝까지 서 있던 팻말.', kind: 'item', get: { front: 0 } },
  globe: { name: '눈마루 스노볼', about: '흔들면 그날의 눈이 내린다.', kind: 'item', get: { front: 1 } },
  compass: { name: '안개천 나침반', about: '안개 속에서도 북쪽을 가리켰다.', kind: 'item', get: { front: 2 } },
  wire: { name: '철책 조각', about: '넘어선 자리에서 한 조각 잘라 왔다.', kind: 'item', get: { front: 3 } },
  news: { name: '종전 신문', about: '1면에 모두의 이름이 있다.', kind: 'photo', get: { front: 4 } },
  apc: { name: '장갑차 모형', about: '큰 것을 잡은 사람만 갖는다.', kind: 'item', get: { medal: 'armor' } },
  ladle: { name: '박취사의 국자', about: '"빌려주는 거다. 잃어버리지 마라."', kind: 'item', get: { stories: 10 } },
  kitchen: { name: '취사반 사진', about: '박취사가 웃고 있는 유일한 사진.', kind: 'photo', get: { medal: 'mess' } },
  snack: { name: '초코과자 상자', about: '행군 날에는 돈보다 귀하다.', kind: 'item', get: { merit: 10 } },
  bear: { name: '곰 인형', about: '아무도 안 웃었다. 부러워했다.', kind: 'item', get: { merit: 15 } },
  plant: { name: '작은 화분', about: '물은 이상병이 몰래 준다.', kind: 'item', get: { merit: 20 } },
  puppy: { name: '강아지 사진', about: '부대 앞에 살던 녀석.', kind: 'photo', get: { merit: 20 } },
  radio: { name: '라디오', about: '밤 열 시, 신청곡이 나온다.', kind: 'item', get: { merit: 30 } },
  tag: { name: '금빛 군번줄', about: '번쩍인다. 쓸모는 그게 전부다.', kind: 'item', get: { merit: 40 } },
} as const satisfies Record<string, Item>
export type ItemId = keyof typeof ITEM_TABLE
export const ITEMS: Record<ItemId, Item> = ITEM_TABLE
export const ITEM_KEYS = Object.keys(ITEMS) as ItemId[]
export const isItem = (id: string): id is ItemId => id in ITEMS
export const isMedal = (id: string): id is MedalId => id in MEDALS

export function ownsItem(s: Save, id: ItemId): boolean {
  const g = ITEMS[id].get
  if (g === 'start') return true
  if ('front' in g) return frontsDone(s) > g.front
  if ('medal' in g) return hasMedal(s, g.medal)
  if ('stories' in g) return storyCount(s, 'park') >= g.stories
  return !!s.owned?.includes(id)
}

export function howToGet(id: ItemId): string {
  const g = ITEMS[id].get
  if (g === 'start') return '처음부터 가지고 있습니다'
  if ('front' in g) return `${FRONTS[g.front]!.name} 전선을 끝내면 얻습니다`
  if ('medal' in g) return `${MEDALS[g.medal].name}을 받으면 얻습니다`
  if ('stories' in g) return `박취사의 이야기를 ${g.stories}가지 들으면 얻습니다`
  return `PX에서 유공 ${g.merit}으로 삽니다`
}

export const priceOf = (id: ItemId): number | null => {
  const g = ITEMS[id].get
  return g !== 'start' && 'merit' in g ? g.merit : null
}
export function buyItem(s: Save, id: ItemId): Save {
  const price = priceOf(id)
  if (price === null || ownsItem(s, id) || meritOf(s) < price) return s
  return { ...s, merit: meritOf(s) - price, owned: [...(s.owned ?? []), id] }
}

const canHold = (s: Save, slot: SlotId, id: string): boolean =>
  SLOTS[slot].kind === 'medal' ? isMedal(id) && hasMedal(s, id) : isItem(id) && ITEMS[id].kind === SLOTS[slot].kind && ownsItem(s, id)

// 한 번도 꾸미지 않은 관물대
const FIRST: Partial<Record<SlotId, string>> = { shelf1: 'canteen', photo: 'home', floor1: 'torch' }
// 모르는 자리, 가지지 않은 것은 놓이지 않은 것으로 본다
export function lockerOf(s: Save): Partial<Record<SlotId, string>> {
  const raw: Partial<Record<string, string>> = s.locker ?? FIRST
  return Object.fromEntries(SLOT_KEYS.flatMap((k) => { const id = raw[k]; return id && canHold(s, k, id) ? [[k, id]] : [] }))
}
// id가 null이면 뺀다. 다른 자리에 있던 것은 옮겨 온다
export function place(s: Save, slot: SlotId, id: string | null): Save {
  if (id !== null && !canHold(s, slot, id)) return s
  const rest = Object.entries(lockerOf(s)).filter(([k, v]) => k !== slot && v !== id)
  return { ...s, locker: Object.fromEntries(id === null ? rest : [...rest, [slot, id]]) }
}

// 관물대에서 아직 눌러 보지 않은 훈장. 본 것은 heard에 'medal:'을 붙여 적는다(이야기 id와 겹치지 않는다)
const seenKey = (id: MedalId): string => `medal:${id}`
export const freshMedals = (s: Save): MedalId[] => MEDAL_KEYS.filter((id) => hasMedal(s, id) && !s.heard?.includes(seenKey(id)))
export const markMedals = (s: Save, ids: readonly MedalId[]): Save => ({ ...s, heard: [...new Set([...(s.heard ?? []), ...ids.map(seenKey)])] })
