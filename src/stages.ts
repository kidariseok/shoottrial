// 스테이지 1 웨이브 표(GDD §5.7). 수치의 단일 출처이며 다른 모듈을 import하지 않는다.
// 화학탄 횟수(gas)·강화 군견(dogPlus)은 GDD §5.6

// 종대(convoys) 보병은 infantry에 더해진다(T-121: 웨이브6은 보병9+종대5). 새3종은 기존 보병 일부를 대체한다.
// T-133: 기관총조·폭파조·지휘관도 보병·돌격병을 대신한다(웨이브마다 총수는 그대로). 처음 만나는 웨이브에는 한 종류씩만 나온다
export type WaveDef = { infantry: number; assault: number; shield: number; marksman: number; dog: number; dogPlus: number; rpg: number; boss: number; convoys: number; gas: number; flag: boolean; mgteam: number; sapper: number; commander: number; drone: number; infiltrator: number; mortarteam: number; tank: number }

// 출현 간격(초), 종대 인원, 종대 안 간격(초)
export const STAGE1 = { spawnGap: 0.8, convoySize: 5, convoyGap: 0.5 }

// T-145 적은 눈마루부터 나온다. 위병소의 판은 바꾸지 않는다
const NO_NEW = { drone: 0, infiltrator: 0, mortarteam: 0, tank: 0 }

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
export const NO_FOES: WaveDef = { infantry: 0, assault: 0, shield: 0, marksman: 0, dog: 0, dogPlus: 0, rpg: 0, boss: 0, convoys: 0, gas: 0, flag: false, mgteam: 0, sapper: 0, commander: 0, drone: 0, infiltrator: 0, mortarteam: 0, tank: 0 }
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

// 눈보라: 정해진 웨이브 동안 양쪽 모두의 걸음(walk)과 사격(fire)에 곱한다. 적의 사거리, 수류탄, K9, 지뢰, 엄폐는 그대로다
export const BLIZZARD = { walk: 0.7, fire: 0.8 }
export type Wind = { walk: number; fire: number }

// 전선마다의 판(FRONTS 순서, V2-DESIGN §6.9). 아직 없는 전선은 위병소 표를 쓴다. 전선을 더하면 data-career.ts의 ready도 켠다
// ground: 배경과 하늘(data-fx.ts의 GROUNDS). blizzard: 눈보라가 부는 웨이브 번호
export type StageDef = { waves: readonly WaveDef[]; rubble: readonly (readonly [number, number])[]; weather: 'none' | 'snow' | 'rain'; ground: 'gate' | 'hill'; blizzard: readonly number[] }
export const STAGES: readonly StageDef[] = [
  { waves: WAVES, rubble: RUBBLE, weather: 'none', ground: 'gate', blizzard: [] },
  { waves: HILL_WAVES, rubble: HILL_RUBBLE, weather: 'snow', ground: 'hill', blizzard: [4, 7, 9] },
]
export const stageOf = (front: number): StageDef => STAGES[front] ?? STAGES[0]!
