// 전역까지의 성장(docs/V2-DESIGN.md §6.9). 전선·남은 날·계급·훈장·유공의 단일 출처. 계산은 career.ts
import type { CardKey } from './data'

// 전선마다 웨이브 10개: 처음 막아 낸 웨이브마다 dayPerWave, 전선을 끝내면 dayPerFront. 전선 5개를 끝내면 꼭 0일이 된다
export const CAREER = {
  days: 1000,
  waves: 10,
  dayPerWave: 10,
  dayPerFront: 100,
  meritNew: 10, // 처음 막아 낸 웨이브 하나의 유공
  meritAgain: 1, // 이미 막아 본 웨이브를 다시 막았을 때
}

// 순서가 곧 진격로다. 모두 가상 지명이다. ready: 전투가 만들어진 전선(없으면 지도에만 보인다)
export const FRONTS = [
  { id: 'gate', name: '위병소', order: '위병소를 사수하라', about: '밤을 틈타 넘어온 적을 부대 정문에서 막는다.', ready: true },
  { id: 'hill', name: '눈마루 고지', order: '고지를 지켜라', about: '눈 덮인 능선. 눈보라가 불면 모두 느려진다.', ready: true },
  { id: 'bridge', name: '안개천 교량', order: '다리를 넘겨주지 마라', about: '비 내리는 강가. 하나뿐인 다리를 지킨다.', ready: false },
  { id: 'fence', name: '철책 돌파', order: '이제 우리가 나아간다', about: '빼앗긴 초소를 하나씩 되찾으며 북으로 나아간다.', ready: false },
  { id: 'buffer', name: '완충지대', order: '전쟁을 끝내라', about: '마지막 총공세. 여기서 이기면 전쟁이 끝난다.', ready: false },
] as const satisfies readonly { id: string; name: string; order: string; about: string; ready: boolean }[]
export type FrontId = (typeof FRONTS)[number]['id']

// 끝낸 전선 수(0~5)마다의 계급과 호칭
export const CAREER_RANKS = [
  { name: '이등병', title: '위병소의 신병' },
  { name: '일병', title: '위병소를 지킨 일병' },
  { name: '상병', title: '눈마루를 지킨 상병' },
  { name: '병장', title: '안개천을 지킨 병장' },
  { name: '병장', title: '철책을 넘은 분대장' },
  { name: '예비역 병장', title: '전쟁을 끝낸 전역자' },
] as const

// 훈장. how는 받는 법(받기 전에도 보인다), title은 달 수 있는 호칭, front가 있으면 그 전선을 끝내면 받는다
export const MEDALS = {
  gate: { name: '위병소 방어장', how: '위병소를 끝까지 지킨다', title: '위병소의 방패', front: 'gate' },
  hill: { name: '눈마루 방어장', how: '눈마루 고지를 끝까지 지킨다', title: '눈마루의 파수꾼', front: 'hill' },
  bridge: { name: '안개천 방어장', how: '안개천 교량을 끝까지 지킨다', title: '다리의 주인', front: 'bridge' },
  fence: { name: '철책 돌파장', how: '철책을 넘는다', title: '선봉', front: 'fence' },
  buffer: { name: '종전 기념장', how: '전쟁을 끝낸다', title: '마지막 전선', front: 'buffer' },
  first: { name: '첫 교전장', how: '한 판에서 5웨이브를 막아 낸다', title: '첫 교전' },
  intact: { name: '철벽장', how: '저지선을 하나도 잃지 않고 이긴다', title: '철벽' },
  comeback: { name: '재기장', how: '졌던 전선에서 이긴다', title: '다시 일어선' },
  counter: { name: '저지장', how: '한 판에서 조준을 20번 끊는다', title: '매의 눈' },
  veteran: { name: '육성장', how: '한 판에서 병장 3명을 키운다', title: '호랑이 분대장' },
  armor: { name: '대전차 유공장', how: '한 판에서 장갑차 3대를 부순다', title: '장갑차 사냥꾼' },
  gunner: { name: '포병 협동장', how: '포병대 지원 한 번으로 5명을 막는다', title: '포병의 친구' },
  all: { name: '전 병과 통솔장', how: '병과 12종 모두와 함께 이긴다', title: '만능 지휘' },
  mess: { name: '짬밥장', how: '박취사의 이야기를 20가지 듣는다', title: '취사반 단골' },
} as const satisfies Record<string, { name: string; how: string; title: string; front?: FrontId }>
export type MedalId = keyof typeof MEDALS
export const MEDAL_KEYS = Object.keys(MEDALS) as MedalId[]
export const MEDAL_RULE = { firstWave: 5, counters: 20, veterans: 3, armor: 3, gunnerKills: 5, stories: 20 }

// 정예 병과: 전선마다 하나. 그 전선을 저지선 lines개 이상 남기고 이겨야만 얻는다(광고·유공으로는 못 얻는다). 실력의 상징이다
// lines는 숙련 봇도 네 판에 한 판쯤만 해내는 값이다(T-141 측정: 위병소 6종 5개 25%, 눈마루 6종 3개 22%)
// ready: 싸울 수 있는 병과로 만들어졌다. 아니면 증명만 적어 두고, 만들어지는 대로 쓸 수 있다
export const ELITES = [
  { id: 'commando', name: '특임대원', lines: 5, lure: '섬광탄으로 적의 조준을 한꺼번에 끊는다', ready: false },
  { id: 'shingung', name: '신궁 사수', lines: 3, lure: '날아오는 것은 무엇이든 쏘아 떨어뜨린다', ready: false },
  { id: 'k9', name: 'K9 자주포반', lines: 3, lure: '한 줄을 통째로 뒤흔드는 포격을 스스로 쏜다', ready: false },
  { id: 'ugv', name: '무인전투차', lines: 3, lure: '맨 앞에서 버티며 쉬지 않고 쏜다', ready: false },
  { id: 'heli', name: '항공 관제관', lines: 3, lure: '공격헬기를 불러 전장을 가로지른다', ready: false },
] as const satisfies readonly { id: string; name: string; lines: number; lure: string; ready: boolean }[]
export type EliteId = (typeof ELITES)[number]['id']

// 병과 레벨(유공으로 올린다). 레벨 1이 지금 수치다. cost[i]는 i+1 → i+2 레벨의 값
export const LEVELS = { max: 5, perLevel: 0.05, cost: [20, 40, 70, 110] as readonly number[] }

// 병과가 열리는 전선. 그 전선의 5웨이브에 닿을 때마다 순서대로 하나씩 열린다. 앞 전선의 것이 모두 열려야 다음으로 간다
export const FRONT_UNLOCKS: readonly (readonly CardKey[])[] = [
  ['mortar', 'antitank', 'engineer'],
  ['chem', 'signal', 'mg'],
  ['miner', 'medic', 'cook'],
  [],
  [],
]
