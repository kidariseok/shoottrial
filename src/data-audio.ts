// 소리 수치(T-135 소유). data-fx.ts처럼 data.ts의 예외다(docs/V2-DESIGN.md §9). 키 목록은 docs/tickets/A-135-sound.md를 따른다
export interface SfxDef {
  name: string
  n: number // 파일 가짓수: <키>.m4a, <키>_2.m4a, ...
  vol: number
  pitch: number // 높낮이 흔들림 폭. 0.05면 재생 속도 0.95~1.05배
  prio: number // 자리가 꽉 차면 작은 쪽을 끊는다
  gap: number // 같은 소리를 다시 낼 수 있는 최소 간격(ms). 0이면 요청마다 난다
  duck?: true // 배경음을 잠깐 낮춘다
}

// 크기(vol)는 파일마다 잰 크기와 역할별 목표에서 계산했다(표와 계산 방법: T-135 티켓). 파일을 바꾸면 다시 잰다
// 긴 소리가 짧은 간격으로 불리는 기관총·송풍·회복은 간격으로 겹침을 줄인다
// 우선순위: 0 피격, 1 총성, 2 보직·조작, 3 발사·진급, 4 폭발, 5 조준 경고, 6 한 번뿐인 알림
export const SFX = {
  sfx_rifle: { name: '소총', n: 3, vol: 0.42, pitch: 0.05, prio: 1, gap: 45 },
  sfx_mg: { name: '기관총', n: 3, vol: 0.45, pitch: 0.04, prio: 1, gap: 150 },
  sfx_sniper: { name: '저격', n: 2, vol: 0.84, pitch: 0.03, prio: 2, gap: 60 },
  sfx_enemy_rifle: { name: '적 소총', n: 3, vol: 0.51, pitch: 0.05, prio: 1, gap: 45 },
  sfx_enemy_mg: { name: '적 기관총', n: 2, vol: 0.24, pitch: 0.04, prio: 1, gap: 800 },
  sfx_mortar_fire: { name: '박격포 발사', n: 1, vol: 0.32, pitch: 0.04, prio: 3, gap: 80 },
  sfx_at_fire: { name: '대전차 로켓 발사', n: 1, vol: 0.22, pitch: 0.03, prio: 3, gap: 80 },
  sfx_rpg_fire: { name: '적 로켓 발사', n: 1, vol: 0.53, pitch: 0.03, prio: 3, gap: 80 },
  sfx_boom: { name: '포탄 착탄', n: 3, vol: 0.44, pitch: 0.06, prio: 4, gap: 70, duck: true },
  sfx_mine: { name: '지뢰 폭발', n: 1, vol: 0.78, pitch: 0.05, prio: 4, gap: 70, duck: true },
  sfx_grenade: { name: '수류탄', n: 1, vol: 0.48, pitch: 0.05, prio: 4, gap: 70, duck: true },
  sfx_support_whistle: { name: 'K9 포격 낙하음', n: 1, vol: 0.31, pitch: 0, prio: 6, gap: 300 },
  sfx_support_blast: { name: 'K9 포격 폭발', n: 1, vol: 0.25, pitch: 0, prio: 6, gap: 300, duck: true },
  sfx_hit: { name: '방탄 피격', n: 3, vol: 0.35, pitch: 0.07, prio: 0, gap: 90 },
  sfx_cover_hit: { name: '모래주머니 피탄', n: 2, vol: 0.33, pitch: 0.07, prio: 0, gap: 90 },
  sfx_cover_break: { name: '모래주머니 무너짐', n: 1, vol: 0.41, pitch: 0.04, prio: 3, gap: 100 },
  sfx_build: { name: '모래주머니 쌓기', n: 1, vol: 0.39, pitch: 0.04, prio: 2, gap: 300 },
  sfx_aim_warn: { name: '적 조준 경고', n: 1, vol: 0.4, pitch: 0, prio: 5, gap: 0 },
  sfx_counter: { name: '저지 성공', n: 1, vol: 0.95, pitch: 0, prio: 6, gap: 120 },
  sfx_charge: { name: '폭약 타이머', n: 1, vol: 0.48, pitch: 0, prio: 6, gap: 0 },
  sfx_down: { name: '아군 쓰러짐', n: 1, vol: 0.45, pitch: 0.04, prio: 4, gap: 100 },
  sfx_wave_start: { name: '웨이브 시작', n: 1, vol: 0.65, pitch: 0, prio: 6, gap: 500 },
  sfx_wind: { name: '제설기 송풍', n: 2, vol: 0.15, pitch: 0.05, prio: 2, gap: 700 },
  sfx_heal: { name: '회복', n: 1, vol: 0.11, pitch: 0.02, prio: 2, gap: 400 },
  sfx_dog: { name: '군견', n: 1, vol: 0.16, pitch: 0.06, prio: 2, gap: 400 },
  sfx_engine: { name: '장갑차 엔진', n: 1, vol: 0.3, pitch: 0.02, prio: 4, gap: 500 },
  sfx_merge: { name: '진급', n: 1, vol: 0.54, pitch: 0, prio: 3, gap: 80 },
  sfx_order: { name: '작전 카드 선택', n: 1, vol: 0.5, pitch: 0, prio: 3, gap: 100 },
  sfx_buy: { name: '카드 구매', n: 1, vol: 0.94, pitch: 0.02, prio: 3, gap: 40 },
  sfx_click: { name: '버튼', n: 1, vol: 0.39, pitch: 0.02, prio: 2, gap: 30 },
  sfx_siren: { name: '비상 사이렌', n: 1, vol: 0.33, pitch: 0, prio: 6, gap: 500 },
  sfx_radio: { name: '무전기 잡음', n: 1, vol: 0.66, pitch: 0.02, prio: 3, gap: 200 },
} as const satisfies Record<string, SfxDef>
export type SfxKey = keyof typeof SFX

// 길게 반복하는 소리. amb_로 시작하면 playAmb로 배경음과 함께 깐다
export const BGM = {
  bgm_lobby: { name: '생활관', vol: 0.28 },
  bgm_prep: { name: '웨이브 준비', vol: 0.25 },
  bgm_defcon2: { name: '전투(데프콘 2)', vol: 0.2 },
  bgm_defcon1: { name: '데프콘 1', vol: 0.2 },
  bgm_boss: { name: '장갑차 등장', vol: 0.2 },
  bgm_result: { name: '판이 끝난 뒤', vol: 0.28 },
  amb_snow: { name: '눈바람(환경음)', vol: 0.2 },
} as const satisfies Record<string, { name: string; vol: number }>
export type LoopKey = keyof typeof BGM
export type AmbKey = Extract<LoopKey, `amb_${string}`>
export type BgmKey = Exclude<LoopKey, AmbKey>

export const AUDIO = {
  maxSfx: 8, // docs/TECH.md §6
  cutMs: 40, // 자리를 내주거나 끊긴 소리를 줄이는 시간(뚝 끊기는 잡음 방지)
  tailMs: 500, // 난 지 이만큼 지난 소리는 우선순위를 잃는다. 폭발 꼬리(2~3초)가 자리를 다 차지하지 않게
  alertPrio: 5, // 이 우선순위부터는 꼬리도 지킨다
  aimHold: 0.12, // 조준이 이만큼(게임 초) 이어져야 경고음을 낸다
  bgmFadeMs: 300,
  gasGain: 0.6, // 화학탄은 수류탄 소리를 작게 낸다. 1보다 작게 낸 소리는 배경음을 낮추지 않는다
  panMax: 0.6, // 가장자리 열의 좌우 위치
  duck: { to: 0.4, downMs: 40, holdMs: 250, upMs: 500 },
  // 마지막 단 압축기. 총성·폭발 한 발(최고 0.5)은 문턱(-6dB = 0.5) 아래라 그대로 지나간다
  // trim은 압축기가 저절로 키우는 몫(이 설정에서 1.28배, 크롬에서 잰 값)을 되돌린다. 위 값을 바꾸면 다시 잰다
  limiter: { threshold: -6, ratio: 12, knee: 6, attack: 0.003, release: 0.15, trim: 0.78 },
} as const
