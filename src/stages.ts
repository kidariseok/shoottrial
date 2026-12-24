// 스테이지 1 웨이브 표(GDD §5.7). 수치의 단일 출처이며 다른 모듈을 import하지 않는다.
// 화학탄 횟수(gas)·강화 군견(dogPlus)은 GDD §5.6

// 종대(convoys) 보병은 infantry에 더해진다(T-121: 웨이브6은 보병9+종대5). 새3종은 기존 보병 일부를 대체한다.
// T-133: 기관총조·폭파조·지휘관도 보병·돌격병을 대신한다(웨이브마다 총수는 그대로). 처음 만나는 웨이브에는 한 종류씩만 나온다
export type WaveDef = { infantry: number; assault: number; shield: number; marksman: number; dog: number; dogPlus: number; rpg: number; boss: number; convoys: number; gas: number; flag: boolean; mgteam: number; sapper: number; commander: number; drone: number; infiltrator: number; mortarteam: number; tank: number; post: number }

// 출현 간격(초), 종대 인원, 종대 안 간격(초)
export const STAGE1 = { spawnGap: 0.8, convoySize: 5, convoyGap: 0.5 }

// T-145 적은 눈마루부터 나온다. 위병소의 판은 바꾸지 않는다
const NO_NEW = { drone: 0, infiltrator: 0, mortarteam: 0, tank: 0, post: 0 }

// 인덱스 = 웨이브 번호 - 1. 깃발은 5·10 웨이브
export const WAVES: readonly WaveDef[] = [
  { infantry: 6, assault: 0, shield: 0, marksman: 0, dog: 0, dogPlus: 0, rpg: 0, boss: 0, convoys: 0, gas: 0, flag: false, mgteam: 0, sapper: 0, commander: 0, ...NO_NEW },
  { infantry: 8, assault: 0, shield: 0, marksman: 0, dog: 2, dogPlus: 0, rpg: 0, boss: 0, convoys: 0, gas: 0, flag: false, mgteam: 0, sapper: 0, commander: 0, ...NO_NEW },
  { infantry: 8, assault: 0, shield: 0, marksman: 0, dog: 0, dogPlus: 0, rpg: 2, boss: 0, convoys: 0, gas: 0, flag: false, mgteam: 0, sapper: 0, commander: 0, ...NO_NEW },
  { infantry: 6, assault: 3, shield: 0, marksman: 0, dog: 4, dogPlus: 0, rpg: 0, boss: 0, convoys: 0, gas: 0, flag: false, mgteam: 0, sapper: 1, commander: 0, ...NO_NEW },
  { infantry: 9, assault: 3, shield: 0, marksman: 0, dog: 4, dogPlus: 0, rpg: 3, boss: 1, convoys: 0, gas: 0, flag: true, mgteam: 1, sapper: 0, commander: 0, ...NO_NEW },
  { infantry: 7, assault: 3, shield: 3, marksman: 0, dog: 8, dogPlus: 0, rpg: 4, boss: 0, convoys: 1, gas: 0, flag: false, mgteam: 0, sapper: 2, commander: 1, ...NO_NEW },
  { infantry: 6, assault: 4, shield: 3, marksman: 2, dog: 8, dogPlus: 0, rpg: 5, boss: 0, convoys: 0, gas: 1, flag: false, mgteam: 1, sapper: 1, commander: 1, ...NO_NEW },
  { infantry: 5, assault: 4, shield: 4, marksman: 3, dog: 10, dogPlus: 0, rpg: 6, boss: 0, convoys: 0, gas: 0, flag: false, mgteam: 2, sapper: 2, commander: 1, ...NO_NEW },
  { infantry: 4, assault: 5, shield: 5, marksman: 4, dog: 4, dogPlus: 4, rpg: 8, boss: 0, convoys: 2, gas: 1, flag: false, mgteam: 2, sapper: 2, commander: 1, ...NO_NEW },
  { infantry: 4, assault: 4, shield: 6, marksman: 5, dog: 5, dogPlus: 5, rpg: 8, boss: 2, convoys: 0, gas: 2, flag: true, mgteam: 3, sapper: 2, commander: 2, ...NO_NEW },
]

// v2 §2 적 잔해 [열, y칸]. 웨이브마다 새로 놓인다
export const RUBBLE: readonly (readonly [number, number])[] = [[0, 2.4], [2, 1.9], [4, 2.4]]

// 전선 2 눈마루 고지(T-141). 웨이브마다 성격이 하나씩 뚜렷하다. 새 적 둘(드론·침투조)은 T-145에서 넣었다
export const NO_FOES: WaveDef = { infantry: 0, assault: 0, shield: 0, marksman: 0, dog: 0, dogPlus: 0, rpg: 0, boss: 0, convoys: 0, gas: 0, flag: false, mgteam: 0, sapper: 0, commander: 0, drone: 0, infiltrator: 0, mortarteam: 0, tank: 0, post: 0 }
export const HILL_WAVES: readonly WaveDef[] = [
  { ...NO_FOES, infantry: 4, assault: 1 }, // 척후
  { ...NO_FOES, infantry: 2, dog: 7 }, // 군견 떼
  { ...NO_FOES, infantry: 4, drone: 4, convoys: 1 }, // 첫 드론
  { ...NO_FOES, infantry: 3, assault: 5, sapper: 1, drone: 2 }, // 눈보라 ①: 바람을 타고 오는 돌격병
  { ...NO_FOES, infantry: 5, shield: 3, rpg: 3, drone: 2, boss: 1, flag: true }, // 장갑차와 방패
  { ...NO_FOES, infantry: 4, shield: 9, mgteam: 3, rpg: 2, commander: 1, infiltrator: 3 }, // 방패 벽 뒤로 첫 침투조
  { ...NO_FOES, infantry: 2, assault: 7, dog: 12, sapper: 4, rpg: 5, drone: 5 }, // 눈보라 ②: 군견과 드론
  { ...NO_FOES, infantry: 3, assault: 10, marksman: 8, rpg: 7, gas: 1, commander: 3, infiltrator: 6 }, // 저격 사이로 숨어드는 침투조. 화학병이 열린 뒤부터 화학탄이 온다
  { ...NO_FOES, infantry: 4, shield: 8, dogPlus: 7, rpg: 9, gas: 1, mgteam: 5, commander: 3, convoys: 3, drone: 4, infiltrator: 3 }, // 눈보라 ③: 종대 총공세
  { ...NO_FOES, infantry: 3, assault: 5, shield: 8, marksman: 5, dogPlus: 6, rpg: 7, boss: 3, gas: 3, flag: true, mgteam: 4, sapper: 3, commander: 2, drone: 4, infiltrator: 4 }, // 장갑차 셋
]
// 고지라 바위와 눈더미가 많다. 위병소(3개)와 다른 자리의 V자 다섯 개
export const HILL_RUBBLE: readonly (readonly [number, number])[] = [[0, 1.5], [1, 2.6], [2, 1.6], [3, 2.6], [4, 1.5]]

// 전선 3 안개천 교량(T-145). 박격포조(3)와 전차(5)가 처음 나온다. 눈마루를 거친 사람이 오므로 드론과 침투조는 앞에서부터 섞인다
export const BRIDGE_WAVES: readonly WaveDef[] = [
  { ...NO_FOES, infantry: 5, assault: 2 }, // 다리 위 척후
  { ...NO_FOES, infantry: 3, dog: 5, drone: 3 }, // 강 위를 넘는 드론
  { ...NO_FOES, infantry: 6, assault: 3, mortarteam: 2 }, // 첫 박격포조
  { ...NO_FOES, infantry: 4, assault: 5, rpg: 2, infiltrator: 3 }, // 물안개 속 침투조
  { ...NO_FOES, infantry: 6, shield: 3, rpg: 3, mortarteam: 1, tank: 1, flag: true }, // 첫 전차
  { ...NO_FOES, infantry: 5, shield: 7, mgteam: 3, commander: 1, drone: 5, mortarteam: 2 }, // 방패 벽과 포격
  { ...NO_FOES, assault: 9, dog: 10, sapper: 3, rpg: 5, gas: 1, drone: 4, infiltrator: 4 }, // 도하 돌격
  { ...NO_FOES, infantry: 4, assault: 8, shield: 4, marksman: 7, rpg: 5, gas: 1, commander: 3, mortarteam: 4 }, // 강 건너의 저격과 포격
  { ...NO_FOES, infantry: 5, shield: 8, dogPlus: 8, rpg: 7, gas: 2, mgteam: 5, commander: 3, convoys: 2, drone: 6, infiltrator: 4, mortarteam: 3 }, // 총공세
  { ...NO_FOES, infantry: 4, assault: 6, shield: 8, marksman: 4, dogPlus: 6, rpg: 6, boss: 1, gas: 3, flag: true, mgteam: 4, sapper: 2, commander: 2, drone: 5, infiltrator: 4, mortarteam: 3, tank: 2 }, // 전차 둘과 장갑차
]
// 다리 위(가운데 세 열)에만 부서진 차가 있다. 물 위(양 끝)에는 숨을 곳이 없다
export const BRIDGE_RUBBLE: readonly (readonly [number, number])[] = [[1, 1.3], [2, 2.5], [3, 1.3]]
// 도하: 열마다 진입로에서 걸음에 곱한다. 양 끝 열은 강물이라 느리고, 다리 위 세 열은 빠르게 몰려온다. 드론은 강을 타지 않는다
const DRY: readonly number[] = [1, 1, 1, 1, 1]
export const FORD: readonly number[] = [0.6, 1.15, 1.15, 1.15, 0.6]

// 전선 4 철책 돌파(T-147). 능선 셋을 차례로 올라 적 초소(post)를 부수고, 마지막 땅에서 끊어진 철책을 넘는다
export const FENCE_WAVES: readonly WaveDef[] = [
  { ...NO_FOES, infantry: 6, assault: 3 }, // 첫째 능선의 척후
  { ...NO_FOES, infantry: 4, dog: 6, drone: 3 },
  { ...NO_FOES, infantry: 6, rpg: 2, mortarteam: 2, post: 1 }, // 첫째 초소
  { ...NO_FOES, infantry: 4, assault: 6, sapper: 2, infiltrator: 4 }, // 둘째 능선: 마른 풀 속의 침투조
  { ...NO_FOES, infantry: 6, shield: 4, rpg: 4, drone: 3, tank: 1, flag: true },
  { ...NO_FOES, infantry: 5, shield: 6, mgteam: 3, commander: 1, mortarteam: 2, post: 1 }, // 둘째 초소
  { ...NO_FOES, assault: 8, dog: 9, sapper: 2, rpg: 4, gas: 1, drone: 4, infiltrator: 3 }, // 밤, 셋째 능선
  { ...NO_FOES, infantry: 4, assault: 7, shield: 4, marksman: 6, rpg: 5, gas: 1, commander: 2, mortarteam: 3 },
  { ...NO_FOES, infantry: 4, shield: 6, dogPlus: 5, rpg: 5, gas: 1, mgteam: 4, commander: 2, convoys: 2, drone: 3, infiltrator: 3, mortarteam: 2, post: 1 }, // 셋째 초소
  { ...NO_FOES, infantry: 4, assault: 7, shield: 6, marksman: 4, dogPlus: 5, rpg: 5, boss: 1, gas: 2, flag: true, mgteam: 3, sapper: 2, commander: 1, drone: 4, infiltrator: 3, mortarteam: 2, tank: 2 }, // 끊어진 철책
]
// 땅마다 엄폐물의 자리가 다르다. from: 그 땅에서 싸우는 첫 웨이브. reward: 그 땅에 닿으면 받는 것(data.ts ADVANCE)
export type Leg = { from: number; name: string; rubble: readonly (readonly [number, number])[]; reward?: 'bags' | 'support' | 'supply' }
export const FENCE_LEGS: readonly Leg[] = [
  { from: 1, name: '첫째 능선', rubble: [[0, 2], [2, 2.7], [4, 2]] },
  { from: 4, name: '둘째 능선', rubble: [[1, 1.7], [3, 1.7], [0, 2.8], [4, 2.8]], reward: 'bags' },
  { from: 7, name: '셋째 능선', rubble: [[0, 1.7], [1, 2.8], [3, 2.8], [4, 1.7]], reward: 'support' },
  { from: 10, name: '마지막 철책', rubble: [[0, 1.4], [1, 2.2], [3, 2.2], [4, 1.4]], reward: 'supply' },
]

// 전선 5 완충지대(T-147). 지금까지의 적이 모두 섞인다. 마지막 웨이브는 준비 없이 셋이 이어진다(BUFFER_SURGES)
export const BUFFER_WAVES: readonly WaveDef[] = [
  { ...NO_FOES, infantry: 6, assault: 3, drone: 3 }, // 밤의 들판
  { ...NO_FOES, infantry: 4, dog: 7, infiltrator: 4 },
  { ...NO_FOES, infantry: 6, shield: 4, rpg: 3, mortarteam: 2 },
  { ...NO_FOES, infantry: 3, assault: 7, sapper: 3, rpg: 3, drone: 4, tank: 1 },
  { ...NO_FOES, infantry: 5, shield: 3, rpg: 2, mgteam: 2, mortarteam: 1, boss: 1, flag: true, post: 1 }, // 버려진 초소에 자리 잡은 적
  { ...NO_FOES, infantry: 5, shield: 8, mgteam: 4, commander: 2, drone: 4, infiltrator: 4 },
  { ...NO_FOES, assault: 9, dog: 9, sapper: 3, rpg: 5, gas: 1, drone: 5, mortarteam: 1 },
  { ...NO_FOES, infantry: 4, assault: 7, shield: 4, marksman: 7, rpg: 4, gas: 1, commander: 2, mortarteam: 3, tank: 1 },
  { ...NO_FOES, infantry: 5, shield: 7, dogPlus: 7, rpg: 6, gas: 2, mgteam: 4, commander: 2, convoys: 3, drone: 5, infiltrator: 4, mortarteam: 2 },
  { ...NO_FOES, infantry: 4, assault: 9, shield: 5, dogPlus: 6, rpg: 5, boss: 1, gas: 2, flag: true, drone: 5, sapper: 3 }, // 첫 파도: 돌격
]
export const BUFFER_SURGES: readonly WaveDef[] = [
  { ...NO_FOES, infantry: 4, shield: 7, marksman: 5, mgteam: 4, commander: 3, rpg: 6, infiltrator: 5, mortarteam: 3, tank: 1 }, // 둘째 파도: 화력
  { ...NO_FOES, infantry: 6, assault: 10, shield: 7, dogPlus: 7, rpg: 7, commander: 2, convoys: 2, drone: 6, sapper: 3, boss: 2, tank: 2 }, // 셋째 파도: 남은 모두
]
export const BUFFER_RUBBLE: readonly (readonly [number, number])[] = [[0, 2.6], [1, 1.5], [3, 1.5], [4, 2.6]]

// 눈보라: 정해진 웨이브 동안 양쪽 모두의 걸음(walk)과 사격(fire)에 곱한다. 적의 사거리, 수류탄, K9, 지뢰, 엄폐는 그대로다
export const BLIZZARD = { walk: 0.7, fire: 0.8 }
export type Wind = { walk: number; fire: number }

// 전선마다의 판(FRONTS 순서, V2-DESIGN §6.9). 아직 없는 전선은 위병소 표를 쓴다. 전선을 더하면 data-career.ts의 ready도 켠다
// legs: 나아가며 싸우는 땅들. surges: 마지막 웨이브에 준비 없이 이어지는 파도
// ground: 배경과 하늘(data-fx.ts의 GROUNDS). blizzard: 눈보라가 부는 웨이브 번호. lanes: 열마다 진입로의 걸음 배율
export type StageDef = { waves: readonly WaveDef[]; rubble: readonly (readonly [number, number])[]; weather: 'none' | 'snow' | 'rain'; ground: 'gate' | 'hill' | 'bridge' | 'fence' | 'buffer'; blizzard: readonly number[]; lanes: readonly number[]; legs?: readonly Leg[]; surges?: readonly WaveDef[]; words?: { line: string; won: string; lost: string } } // words: 나아가는 전선의 말. 없으면 방어선·사수·함락
export const STAGES: readonly StageDef[] = [
  { waves: WAVES, rubble: RUBBLE, weather: 'none', ground: 'gate', blizzard: [], lanes: DRY },
  { waves: HILL_WAVES, rubble: HILL_RUBBLE, weather: 'snow', ground: 'hill', blizzard: [4, 7, 9], lanes: DRY },
  { waves: BRIDGE_WAVES, rubble: BRIDGE_RUBBLE, weather: 'rain', ground: 'bridge', blizzard: [], lanes: FORD },
  { waves: FENCE_WAVES, rubble: FENCE_LEGS[0]!.rubble, weather: 'none', ground: 'fence', blizzard: [], lanes: DRY, legs: FENCE_LEGS, words: { line: '철책 돌파 출발선', won: '철책 돌파', lost: '철책 앞에서 후퇴' } },
  { waves: BUFFER_WAVES, rubble: BUFFER_RUBBLE, weather: 'none', ground: 'buffer', blizzard: [], lanes: DRY, surges: BUFFER_SURGES, words: { line: '완충지대 출발선', won: '완충지대 확보', lost: '완충지대에서 후퇴' } },
]
export const stageOf = (front: number): StageDef => STAGES[front] ?? STAGES[0]!
