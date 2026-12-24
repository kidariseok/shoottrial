// 모든 게임 수치의 단일 출처. GDD §3·§5.2~§5.4·§6과 1:1이다. 코드 안에 숫자를 박지 않는다.

import type { EliteId } from './data-career'

// 아트 배율. 원본 스프라이트 크기와 화면 크기의 비율이다.
export const SPRITE_SCALE = 1

// 좌표 구역(기준 해상도 720x1280, GDD §3). 판 전체는 화면이 길면 아래로 내려 그린다.
export const LAYOUT = {
  width: 720,
  baseHeight: 1280,
  cols: 5,
  cell: 128,
  marginX: 40,
  hudY: 0,
  hudH: 96,
  entryY: 96,
  entryRows: 2,
  mineY: 352,
  mineRows: 2,
  deployY: 608,
  deployRows: 3,
  lineY: 992,
  lineH: 48,
  benchY: 1040,
  benchH: 120,
  benchCell: 112, // 대기석 칸 한 변. 판매 칸은 5칸 오른쪽 6번째 칸이라 별도 값이 없다
  benchSlots: 5,
  benchMarginX: 24,
  shopY: 1160,
} as const

// 이 순서가 시너지 목록 정렬 순서다. 정예는 들지 않는다
export const CARD_KEYS = ['rifle', 'sniper', 'blower', 'cook', 'miner', 'chem', 'medic', 'mortar', 'antitank', 'signal', 'mg', 'engineer'] as const
export type SoldierKey = (typeof CARD_KEYS)[number]
// 싸울 수 있는 정예. 무인전투차와 항공 관제관은 아직 싸우지 못해 판에 나올 수 없다
export type EliteKey = EliteId
export type CardKey = SoldierKey | EliteKey
const ELITE_KEYS = ['commando', 'shingung', 'k9', 'ugv', 'heli'] as const satisfies readonly EliteKey[]
export const isElite = (card: string): card is EliteKey => ELITE_KEYS.some((k) => k === card)

// 어떤 일에 어떤 소리가 나는가. 크기·간격·우선순위는 src/data-audio.ts에 있다
// 공격 준비가 아니라 행동이 성립한 순간 한 번 요청한다. 날아가는 것은 발사음(attack·enemy)과 착탄음(explosion)이 따로다
export const BATTLE_AUDIO = {
  bgm: { prep: 'bgm_prep', 2: 'bgm_defcon2', 1: 'bgm_defcon1', boss: 'bgm_boss', result: 'bgm_result' },
  amb: 'amb_snow',
  gust: 'sfx_wind', // 눈보라가 불기 시작할 때
  enemy: {
    infantry: 'sfx_enemy_rifle', assault: 'sfx_enemy_rifle', shield: 'sfx_enemy_rifle', sapper: 'sfx_enemy_rifle', commander: 'sfx_enemy_rifle',
    mgteam: 'sfx_enemy_mg', marksman: 'sfx_sniper', rpg: 'sfx_rpg_fire', boss: 'sfx_mortar_fire', dog: 'sfx_dog', dogPlus: 'sfx_dog', drone: 'sfx_wind', infiltrator: 'sfx_enemy_rifle', mortarteam: 'sfx_mortar_fire', tank: 'sfx_mortar_fire', post: 'sfx_mortar_fire',
  },
  attack: {
    rifle: 'sfx_rifle', miner: 'sfx_rifle', chem: 'sfx_rifle', mg: 'sfx_mg', sniper: 'sfx_sniper', mortar: 'sfx_mortar_fire', antitank: 'sfx_at_fire',
    blower: 'sfx_wind', cook: 'sfx_heal', medic: 'sfx_heal', engineer: 'sfx_build', signal: null,
  },
  // 정예: 등장, 사격, 섬광탄, 유도탄 발사와 격추, 자주포 발사
  elite: { enter: 'sfx_mortar_fire', stamp: 'sfx_order', commando: 'sfx_rifle', shingung: 'sfx_rifle', flash: 'sfx_grenade', launch: 'sfx_rpg_fire', intercept: 'sfx_boom', k9: 'sfx_mortar_fire', ugv: 'sfx_mg', engine: 'sfx_engine', heli: 'sfx_rifle', call: 'sfx_radio', rotor: 'sfx_wind', cannon: 'sfx_mg' },
  explosion: 'sfx_boom', mine: 'sfx_mine', grenade: 'sfx_grenade', // 포탄·로켓·폭약의 착탄, 지뢰, 수류탄
  supportCall: 'sfx_radio', supportFall: 'sfx_support_whistle', supportBlast: 'sfx_support_blast',
  hit: 'sfx_hit', down: 'sfx_down', coverHit: 'sfx_cover_hit', coverBreak: 'sfx_cover_break', build: 'sfx_build',
  bossDown: 'sfx_boom', lastLine: 'sfx_mine', gasDrop: 'sfx_grenade', // 장갑차 파괴, 최후 저지선, 화학탄 낙하(AUDIO.gasGain만큼 작게)
  aim: 'sfx_aim_warn', charge: 'sfx_charge', counter: 'sfx_counter', bossEnter: 'sfx_engine', spotted: 'sfx_radio', waveStart: 'sfx_wave_start',
  merge: 'sfx_merge', buy: 'sfx_buy', order: 'sfx_order',
} as const

// GDD §5.2. range 단위는 "칸"이다. color는 아트 전 임시색(ART §2: 붉은색 계열 금지)
export const CARDS: Record<
  CardKey,
  { name: string; initial: string; color: number; cost: number; hp: number; atk: number; interval: number; range: number }
> = {
  rifle: { name: '소총수', initial: '소', color: 0x4a7c3a, cost: 1, hp: 100, atk: 10, interval: 0.8, range: 3.5 },
  sniper: { name: '저격수', initial: '저', color: 0x2f5d8a, cost: 3, hp: 70, atk: 60, interval: 2.5, range: 12 }, // 판 전체(대각선 약 8.6칸보다 크다)
  blower: { name: '제설병', initial: '제', color: 0x2a8c8c, cost: 2, hp: 180, atk: 4, interval: 1.5, range: 2 },
  cook: { name: '취사병', initial: '취', color: 0x8a8a3a, cost: 2, hp: 90, atk: 0, interval: 2.0, range: 1 }, // 인접 8칸의 반지름
  miner: { name: '지뢰설치병', initial: '지', color: 0x6a5a8a, cost: 2, hp: 80, atk: 24, interval: 1.0, range: 3 },
  chem: { name: '화학병', initial: '화', color: 0xb0b420, cost: 2, hp: 90, atk: 24, interval: 1.0, range: 3 }, // §5.2 지뢰설치병과 같은 단발 사격. 노랑 계열(r > g 금지)
  medic: { name: '의무병', initial: '의', color: 0x61aa83, cost: 2, hp: 90, atk: 0, interval: 1, range: 1 },
  mortar: { name: '박격포병', initial: '박', color: 0x808046, cost: 3, hp: 70, atk: 45, interval: 3, range: 8 },
  antitank: { name: '대전차병', initial: '대', color: 0x6a7992, cost: 3, hp: 80, atk: 100, interval: 4, range: 5 },
  signal: { name: '통신병', initial: '통', color: 0x4c9c9a, cost: 2, hp: 80, atk: 0, interval: 0, range: 1 },
  mg: { name: '기관총사수', initial: '기', color: 0x3d6b52, cost: 2, hp: 150, atk: 7, interval: 0.35, range: 5 }, // V2-DESIGN §6.2: 피해는 낮고 제압(SUPPRESS.perHit)이 크다. 방패병도 묶는 유일한 총(MG.shieldShare)
  engineer: { name: '공병', initial: '공', color: 0x7a8a4e, cost: 2, hp: 110, atk: 0, interval: 2, range: 1 }, // interval마다 모래주머니 수리(ENGINEER)
  // 정예(V2-DESIGN §6.9). 다른 병과처럼 이등병 기준이다. 실제로는 늘 ELITE.rank로 서고 웨이브마다 ELITE.perWave씩 세진다
  commando: { name: '특임대원', initial: '특', color: 0x3a4650, cost: 6, hp: 95, atk: 4.5, interval: 1.3, range: 5 }, // 한 번에 ELITE.commando.burst발
  shingung: { name: '신궁 사수', initial: '신', color: 0x5a7a66, cost: 6, hp: 80, atk: 11, interval: 0.8, range: 4.5 }, // 날아오는 것이 없을 때의 소총
  k9: { name: 'K9 자주포반', initial: 'K9', color: 0x66724a, cost: 7, hp: 110, atk: 30, interval: 10, range: 12 }, // atk는 포탄 한 발. 판 전체에 닿는다
  ugv: { name: '무인전투차', initial: '무', color: 0x5f6b40, cost: 7, hp: 250, atk: 2, interval: 0.3, range: 4.5 }, // 맨 앞에서 도발하며 버틴다
  heli: { name: '항공 관제관', initial: '항', color: 0x4a5a6a, cost: 7, hp: 80, atk: 7, interval: 0.8, range: 4.5 }, // 헬기를 기다리는 동안의 신호탄
}

// 정예 병과(V2-DESIGN §6.9). 판에 한 번 보급 cost(CARDS)로 부른다. 겹치지 않고 팔 수 없고 특기도 없다
// perWave: 웨이브마다 더하는 공격력·HP의 비율. 적 HP는 웨이브마다 +70%씩 오르지만 보통 병사는 진급으로 따라가므로 그보다 작다
export const ELITE = {
  rank: 4,
  perWave: 0.1,
  // flash: 던지는 간격(초), radius: 터지는 반지름(칸), stun: 멈추는 초, crowd: 조준하는 적이 없어도 던지는 수, reach: 던지는 거리(칸), flight: 날아가는 초
  commando: { burst: 3, flash: 12, radius: 1.6, stun: 1.5, crowd: 3, reach: 6, flight: 0.35 },
  // 위에서 떨어지는 포탄(K9 자주포반·공격헬기)은 전차의 정면 장갑을 지나친다: 전차에 주는 피해 배율
  top: 2.5,
  // sam: 유도탄 간격(초), flight: 날아가 맞기까지(초), airMult: 날아다니는 적에게 주는 피해 배율(소총 한 발 기준)
  shingung: { sam: 2, flight: 0.14, airMult: 12 },
  // delay: 첫 포탄이 떨어지기까지(초). 떨어지는 자리·간격·장갑 배율은 플레이어의 포격(SUPPORT)과 같고 한 발 피해만 CARDS.k9.atk다
  k9: { delay: 1.0 },
  // taunt: 도발하는 거리(칸)
  ugv: { taunt: 1.5 },
  // every: 헬기를 부르는 간격(초), crowd: 두 열에 이만큼 모이거나 aims명이 조준하거나 우두머리가 있어야 부른다, half: 쓸리는 폭의 절반(칸), delay: 부른 뒤 첫 탄까지, sweep: 방어선에서 맨 위까지 쓸고 가는 초, step: 자국 사이(칸), mult: 소총 한 발의 몇 배로 때리는가
  heli: { every: 20, crowd: 4, aims: 2, half: 1, delay: 1, sweep: 1.3, step: 0.5, mult: 13 },
} as const

// GDD §5.3·V2-DESIGN §6.2 카드 특기·인물. 효과 수치도 이 표에서만 읽는다.
export type Specialty = 'A' | 'B'
export const SPECIALTIES = {
  rifle: { A: { name: '사수', description: '멀리 쏘지만 느리다. 사거리 +1.5칸, 공격 간격 ×1.15', range: 1.5, interval: 1.15 }, B: { name: '돌격', description: '가까이서 빠르고 세다. 사거리 −1칸, 공격 간격 ×0.75, 1.5칸 안 피해 ×1.3', range: -1, interval: 0.75, reach: 1.5, damage: 1.3 } },
  sniper: { A: { name: '정밀', description: '맨 처음 맞은 적이 크게 다친다. 첫 명중 대상 피해 ×1.5', damage: 1.5 }, B: { name: '관통', description: '한 줄로 선 적을 더 잘 꿰뚫는다. 사선 폭 0.8칸, 관통 감쇠 10%', width: 0.8, falloff: 0.1 } },
  blower: { A: { name: '방벽', description: '더 오래 버티고 공격을 대신 받는다. HP ×1.2, 받는 피해 −25%, 도발 2.5칸', hp: 1.2, armor: 0.75, taunt: 2.5 }, B: { name: '돌풍', description: '더 멀리, 더 자주 바람을 쏜다. 밀기 ×1.5, 취약 3.5초, 간격 ×0.8', knock: 1.5, vuln: 3.5, interval: 0.8 } },
  cook: { A: { name: '영양', description: '한 번에 더 많이 치료한다. 회복량 36', heal: 36 }, B: { name: '보급', description: '웨이브를 막을 때마다 보급을 더 받는다. 보급 +1', supply: 1 } },
  miner: { A: { name: '다량 매설', description: '지뢰를 하나 더 묻는다. 지뢰 +1', tokens: 1 }, B: { name: '부비트랩', description: '지뢰를 밟은 적이 멈춘다. 폭발 범위 안 적 1초 기절', stun: 1 } },
  chem: { A: { name: '제독', description: '독가스를 더 넓게, 더 빨리 지운다. 제독·보호 범위 +1칸, 제독 주기 2초', reach: 1, interval: 2 }, B: { name: '화생방 사격', description: '총에 맞은 적이 계속 피해를 입는다. 3초 중독, 초당 4 피해', poisonSec: 3, poisonDps: 4 } },
  medic: { A: { name: '응급처치', description: '더 빨리, 온전하게 일으킨다. 소생 시간 −2초, 소생 HP 100%', treatmentReduction: 2, reviveRatio: 1 }, B: { name: '위생', description: '곁에 있는 아군이 덜 다친다. 인접 아군 받는 피해 −10%', damageMult: 0.9 } },
  mortar: { A: { name: '고폭', description: '포탄이 더 넓게 터진다. 폭발 반지름 +0.6칸', radius: 0.6 }, B: { name: '조명탄', description: '포탄에 맞은 적이 피해를 더 받는다. 착탄 범위 취약 +20%, 4초', vulnSec: 4 } },
  antitank: { A: { name: '철갑', description: '단단한 적을 더 세게 때린다. 장갑 피해 배율 +1', armorBonus: 1 }, B: { name: '연속', description: '더 자주 쏜다. 공격 간격 ×0.7', interval: 0.7 } },
  signal: { A: { name: '지휘', description: '곁에 있는 아군이 더 빨리 쏜다. 공격 간격 −25%', intervalMult: 0.75 }, B: { name: '화력 유도', description: '포병대 지원을 더 부른다. +1회(판에 한 번)', charges: 1 } },
  mg: { A: { name: '거치 사격', description: '모래주머니 뒤에서 적을 더 잘 멈춘다. 제압 ×1.5(방패병에게도)', suppress: 1.5 }, B: { name: '이동 사격', description: '빨리 쏘지만 가까이만 닿는다. 공격 간격 ×0.8, 사거리 −1칸', interval: 0.8, range: -1 } },
  engineer: { A: { name: '보강', description: '모래주머니를 더 많이 고친다. 수리량 ×1.5', repair: 1.5 }, B: { name: '야전 축성', description: '부서진 모래주머니를 더 빨리 다시 세운다. 걸리는 시간 절반', rebuild: 0.5 } },
} as const
// 병사 소개 카드(V2-DESIGN §6.7). row는 칸 그림에서 설 배치 줄(0이 맨 앞). 사거리·능력 숫자는 rules가 계산하므로 여기 적지 않는다
// helper: 적을 직접 쏘지 않는 병과. "잘 잡는 적" 대신 "이럴 때 좋다"로 보여 준다
export const SOLDIER_INTRO: Record<CardKey, { does: string; good: string; spot: string; row: number; helper?: true }> = {
  commando: { does: '세 발씩 끊어 쏘고, 때가 되면 스스로 섬광탄을 던집니다.', good: '조준하는 적, 뭉쳐 있는 적', spot: '모래주머니 바로 뒤', row: 0 },
  shingung: { does: '날아오는 로켓과 드론을 공중에서 떨어뜨립니다. 없을 때는 소총을 쏩니다.', good: 'RPG병이나 드론이 많이 올 때', spot: '가운뎃줄', row: 1 },
  k9: { does: '적이 가장 많은 줄에 포탄 세 발을 스스로 쏩니다.', good: '한 줄로 몰려오는 적', spot: '맨 뒷줄', row: 2 },
  ugv: { does: '맨 앞에서 적의 눈길을 끌며 버티고, 기관총을 쉬지 않고 쏩니다. 상하면 공병이 고칩니다.', good: '한꺼번에 밀려오는 적', spot: '맨 앞줄', row: 0 },
  heli: { does: '때가 되면 공격헬기를 불러 두 줄을 한꺼번에 쓸어 버립니다. 그사이에는 신호탄을 쏩니다.', good: '두세 줄로 몰려오는 적, 조준하는 적', spot: '맨 뒷줄', row: 2 },
  rifle: { does: '가까운 적을 쉬지 않고 쏩니다.', good: '보병, 군견', spot: '모래주머니 바로 뒤', row: 0 },
  sniper: { does: '멀리 있는 적을 한 발에 꿰뚫습니다.', good: '지휘관, 한 줄로 선 적', spot: '맨 뒷줄', row: 2 },
  blower: { does: '다가온 적을 밀어내고 대신 맞아 줍니다.', good: '군견, 돌격병', spot: '맨 앞줄', row: 0 },
  cook: { does: '곁에 있는 다친 아군을 치료합니다.', good: '앞줄이 자꾸 다칠 때', spot: '앞줄 병사 바로 뒤', row: 1, helper: true },
  miner: { does: '전투 전에 지뢰를 묻고 총도 쏩니다.', good: '뭉쳐서 오는 적', spot: '가운뎃줄', row: 1 },
  chem: { does: '독가스를 지우고 총도 쏩니다.', good: '보병. 독가스가 올 때 꼭 필요', spot: '아군 한가운데', row: 1 },
  medic: { does: '쓰러진 아군을 바로 일으킵니다.', good: '병사가 자주 쓰러질 때', spot: '앞줄 병사 바로 뒤', row: 1, helper: true },
  mortar: { does: '멀리 있는 적 무리에 포탄을 떨어뜨립니다. 두 칸보다 가까운 적은 못 쏩니다.', good: '뭉쳐 있는 적', spot: '맨 뒷줄', row: 2 },
  antitank: { does: '단단한 적을 먼저 노려 크게 때립니다.', good: '장갑차, 방패병, 강화 군견', spot: '모래주머니 바로 뒤', row: 0 },
  signal: { does: '곁에 있는 아군이 더 빨리 쏘게 합니다. 처음 세우면 포병대 지원도 한 번 늘어납니다(판에 한 번만).', good: '센 병사가 모여 있을 때', spot: '사격하는 병사들 사이', row: 1, helper: true },
  mg: { does: '계속 쏴서 적을 멈춰 세웁니다.', good: '방패병, 몰려오는 보병', spot: '모래주머니 바로 뒤', row: 0 },
  engineer: { does: '있는 모래주머니를 고치고 다시 세웁니다. 새로 짓지는 않습니다.', good: '폭파조가 올 때', spot: '앞줄 가운데', row: 0, helper: true },
}
export const CHARACTERS = {
  rifle: { name: '{이름}', intro: '방금 자대에 온 신병', quotes: ['총은 몸이 기억한다.', '이제 눈 감고도 쏩니다.', '말년엔 총알도 아낍니다.'] },
  sniper: { name: '이상병', intro: '말수 적은 K14 사수', quotes: ['숨 한 번, 방아쇠 한 번.', '한 줄이면 충분합니다.', '조준경 너머로 다 보입니다.'] },
  blower: { name: '최제설', intro: '눈 치우던 솜씨로 막는 제설 담당', quotes: ['눈 치우던 솜씨로 막습니다.', '밀어낼수록 편해집니다.', '여긴 한 발짝도 못 넘습니다.'] },
  cook: { name: '박취사', intro: '밥심을 믿는 취사반장', quotes: ['든든히 먹어야 버팁니다.', '밥심이 전투력입니다.', '짬밥 내공 보여드리죠.'] },
  miner: { name: '조지뢰', intro: '깔아 둔 건 정직하다고 믿는 지뢰 담당', quotes: ['밟으면 끝입니다.', '깔아 둔 건 정직합니다.', '길은 제가 만들어 둡니다.'] },
  chem: { name: '한화학', intro: '방독면을 늘 챙기는 화생방 담당', quotes: ['방독면은 잊지 마세요.', '공기부터 지킵니다.', '독가스는 여기서 끝납니다.'] },
  medic: { name: '윤의무', intro: '아무도 두고 가지 않는 의무반', quotes: ['아프면 말하세요.', '누구도 두고 가지 않습니다.', '일어나세요. 아직 끝 아닙니다.'] },
  mortar: { name: '고박격', intro: '좌표를 외워 두는 81mm 박격포 담당', quotes: ['포탄 나갑니다!', '좌표 수정, 다시 갑니다.', '한 방에 정리합니다.'] },
  antitank: { name: '남전차', intro: '큰 것만 노리는 대전차 사수', quotes: ['큰 건 제 몫입니다.', '장갑도 뚫립니다.', '보스는 제게 맡기세요.'] },
  signal: { name: '송통신', intro: '무전기를 끼고 사는 통신반', quotes: ['무전 감도 양호.', '화력 지원 요청, 즉시 연결.', '전 부대, 제 목소리를 들으십시오.'] },
  mg: { name: '문기관', intro: '방패병도 묶어 세우는 기관총 사수', quotes: ['고개 못 들게 하겠습니다.', '탄띠는 넉넉합니다.', '이 앞으로는 아무도 못 옵니다.'] },
  commando: { name: '흑표범', intro: '소리 없이 먼저 들어가는 특임대원', quotes: [] },
  shingung: { name: '매의눈', intro: '하늘을 가장 먼저 보는 신궁 사수', quotes: [] },
  k9: { name: '큰천둥', intro: '맨 뒤에서 전장을 울리는 자주포반', quotes: [] },
  ugv: { name: '철거북', intro: '맨 앞을 혼자 지키는 무인전투차', quotes: [] },
  heli: { name: '하늘길', intro: '공격헬기를 불러오는 항공 관제관', quotes: [] },
  engineer: { name: '백공병', intro: '무너진 곳부터 살피는 야전 공병', quotes: ['무너지면 다시 쌓습니다.', '모래 한 포대도 허투루 안 씁니다.', '제가 있는 한 여긴 안 무너집니다.'] },
} as const
export const RANK_VISUAL = {
  scale: [1, 1, 1.1, 1.2], quoteMs: 1500, veteran: '말년', ring: 0xffe066, aura: 0xffd56a, promoteText: '진급!',
  bubble: { y: -88, fontPx: 20, color: '#ffffff', background: '#141c26', padding: 6 },
  ringShape: { w: 96, h: 24, lineW: 3, alpha: 0.85 },
  halo: { y: -10, w: 100, h: 120, alpha: 0.12 },
  star: { y: 52, points: 5, innerRadius: 18, outerRadius: 46, alpha: 0.4 },
  title: { y: -80, fontPx: 20 },
} as const

// V2-DESIGN §6.6. copies는 그 계급이 되는 데 드는 겹친 장수(이등병 1장부터). 판매 환급도 겹친 장수만큼이다
export const RANKS = {
  names: ['이등병', '일병', '상병', '병장'],
  max: 4,
  mult: 1.5,
  copies: [1, 2, 3, 5] as readonly number[],
}

// GDD §5.4. 단계가 켜지는 인원 수(계급 무관). 목록에 없는 단계는 없다
export const SYNERGY: Record<SoldierKey, readonly number[]> = {
  rifle: [2, 4],
  sniper: [2],
  blower: [2, 4],
  cook: [2],
  miner: [2],
  chem: [2], // 4명 단계 없음
  medic: [2],
  mortar: [2],
  antitank: [2],
  signal: [2],
  mg: [], // 새 두 보직은 같은 보직 시너지가 정해지지 않았다(병과 연계만 있다)
  engineer: [],
}

// V2-DESIGN §6.3 병과 연계: 같은 병과의 서로 다른 보직이 BRANCH_MIN종 이상 배치돼 있으면 켜진다(계급·인원·쓰러짐과 무관)
export const BRANCH_MIN = 2
export const BRANCHES = {
  infantry: { name: '보병', cards: ['rifle', 'mg'], effect: '소총수·기관총사수 제압량 +20%' },
  artillery: { name: '포병', cards: ['mortar', 'antitank'], effect: '박격포병·대전차병 공격 간격 −30%' },
  engineers: { name: '공병', cards: ['blower', 'miner', 'engineer'], effect: '모래주머니가 받는 피해 −50%' },
  support: { name: '지원', cards: ['cook', 'medic', 'chem'], effect: '부상 복귀 시간 −70%' },
  recon: { name: '정찰', cards: ['sniper', 'signal'], effect: '지휘력 회복 +20%' },
} as const satisfies Record<string, { name: string; cards: readonly CardKey[]; effect: string }>
export type Branch = keyof typeof BRANCHES
export const BRANCH_FX = { suppress: 1.2, interval: 0.7, coverDamage: 0.5, downSec: 0.3, command: 0.2 }

// GDD §6
export const ECONOMY = {
  startSupply: 6,
  baseIncome: 5,
  interestStep: 5,
  interestMax: 2,
  flagBonus: 3,
  earlyBonus: 1,
  rerollCost: 1,
  shopSize: 5,
  waveHpGrowth: 0.7,
} as const

// 매 판 시작 신병: 배치 구역 가운데 열 맨 아래 칸
// ponytail: 1단계는 기본 이름 고정, save.ts 연결은 3단계(META-01)
export const ROOKIE: { card: CardKey; name: string; col: number; row: number } = {
  card: 'rifle',
  name: '김신병',
  col: 2,
  row: 2,
}

// board.ts가 쓰는 화면 상수. 숫자 색은 Graphics·카메라 배경용, 글자 색은 CSS 문자열이다
export const UI = {
  entryLift: 128, // 짧은 화면에서 진입로 맨 위(y 0)를 내려 그리는 논리 px. 화면이 그만큼 길면 0이 된다
  shopScroll: 250, // 준비 단계에 상점이 대기석을 가리지 않게 카메라를 올리는 한도(논리 px)
  colors: {
    bg: 0x141c26,
    entry: 0x2a3644,
    mine: 0x3a4036,
    deployCell: 0x2f4a3a,
    line: 0xffe066,
    bench: 0x232d3a,
    sell: 0x5a4a7a,
    rankBar: 0xf0f0d0,
    hlOk: 0x66ff99, // 놓을 수 있는 칸 윤곽
    hlMerge: 0xffe066, // 합성 가능 칸 윤곽
    hlHover: 0xffffff, // 손가락 아래 칸 윤곽
    hitFlash: 0xffffff, // 피격 번쩍임(붉은색 금지)
    laneFlash: 0xbfe6ff, // 최후 저지선 열 섬광(밝은 청백색)
    lineUsed: 0x1b2026, // 꺼진 저지선(방어선 띠 위의 어두운 칸)
    lineCross: 0x8d8f86, // 꺼진 저지선의 ×
    lineBreach: 0xfff3c4, // 방금 뚫린 열과, 저지선을 대신 내준 열까지 잇는 표시
    tracer: 0xffe066, // 아군 탄 궤적
    snipe: 0xffffff, // 저격 흰 선
    wind: 0xbfe6ff, // 송풍 파동(청백색)
    revive: 0xd8ffd0, // 부활 번쩍임(흰색·연두)
    mineToken: 0x7fd1b9, // 지뢰 토큰 더미(아군 계열 청록, 붉은색·주황 금지)
    mineBuried: 0x9fe0c8, // 묻힌 일반 지뢰(반투명으로 그린다)
    mineAnti: 0xc79bff, // 대전차 토큰·지뢰(연보라, 일반과 구분)
    gas: 0xb8c84a, // 가스 칸(탁한 황록)
    gasWarn: 0xd23c3c, // 화학탄 예고(적의 예고라 붉은색 허용, ART §2)
    dogPlusStroke: 0xffffff, // 강화 군견 테두리
    supportPick: 0xffe066, // K9 포격 열 고르기 강조(노랑)
    supportWarn: 0xffd23a, // K9 포격 예고선(아군은 금색. 붉은색은 적의 조준·예고에만 쓴다)
  },
  fx: {
    snapMs: 120,
    flashMs: 300,
    promoteScale: 1.6,
    promoteMs: 200,
    popupMs: 700,
    popupRise: 60,
    stackHintDy: 84, // 끌어다 겹칠 때 뜨는 안내의 높이(대상 카드 중심에서 위로)
    dragDepth: 100,
    hlAlpha: 0.9,
    hlWidth: 4, // 놓을 수 있는 칸 윤곽 굵기
    hlHoverWidth: 8, // 손 아래 칸 윤곽 굵기
    flashAlpha: 0.2, // 합성 대상 계급 표시 반짝임의 낮은 알파
    fxDepth: 50, // 카드(0)보다 위, 드래그 카드(dragDepth)보다 아래
    hitMs: 120, // 피격 흰 번쩍임 시간
    hitAlpha: 0.8,
    dmgRise: 40, // 데미지 숫자가 떠오르는 높이
    dmgMs: 600,
    fallMs: 300, // 적 쓰러짐 페이드
    fallSink: 12, // 쓰러지며 가라앉는 높이
    laneFlashMs: 200,
    laneFlashAlpha: 0.7,
    allyBlastAlpha: 0.6, // 우리 칸에 떨어진 폭발 그림(크기·흔들림·빛은 그대로)
    fallenAlpha: 0.35, // 쓰러진 아군 카드 알파
    labelDepth: 60, // 아군 이름·체력·계급. 폭발·불·가스·조준 원(최대 51)보다 위, 큰 글자(FX2.depth.text 61)보다 아래
    enemyDepth: 10, // 카드(0)보다 위, fx(fxDepth)보다 아래
    spawnFadeMs: 300, // 적이 나타날 때 알파 0 -> 1
    lineUsedInset: 4, // 꺼진 칸의 좌우 여백(한쪽)
    lineCross: { r: 11, w: 5 }, // 꺼진 칸 가운데 ×의 반지름과 굵기
    lineBreach: { ms: 900, alpha: 0.95, linkMs: 1300, linkH: 10, dot: 13 }, // 뚫린 칸이 한 번 빛나고, 대신 쓴 칸까지 선이 이어졌다 사라진다
    msPerSec: 1000, // 초 -> 밀리초(연출 시차 변환)
    muzzleDy: 56, // 총구 위치: 카드 중심에서 위로
    tracerW: 4, // 탄 궤적 굵기
    tracerMs: 120,
    snipeW: 10, // 저격 흰 선 굵기
    windW: 96, // 송풍 파동 폭
    windH: 24, // 송풍 파동 두께
    windAlpha: 0.6,
    windMs: 400,
    healRise: 30, // 회복 숫자가 떠오르는 높이
    healMs: 600,
    reviveScale: 1.4, // 부활 번쩍임이 커지는 배율
    reviveAlpha: 0.9,
    reviveMs: 400,
    supportLineW: 10, // K9 포격 예고선 굵기
    supportLineAlpha: 0.85,
  },
  text: {
    promote: '진급!',
    stackDone: '최고 계급',
    combo: '연계!', // 밀어 넣기 지뢰 보너스 팝업
    sell: '판매',
    line: '방어선', // 앞에 전선 이름이 붙는다
    pickLeft: '남은 시간', // K9·수류탄 자리를 고르는 동안
    fontPx: 26,
    fontFamily: 'sans-serif',
    color: '#ffffff',
    popupColor: '#ffe066',
    healColor: '#66ff99', // 회복 숫자(초록)
    labelColor: '#cfd8dc',
    lineLabelColor: '#2b2b2b', // 노란 방어선 띠 위 라벨(밝은 라벨색은 안 읽힌다)
    bannerPoor: '보급이 부족합니다',
    bannerBenchFull: '대기석이 가득 찼습니다',
    // 첫 판 안내 말풍선(rules.coachId가 고른다)
    coach: {
      buy: { anchor: 'shop', text: '카드를 눌러 병사를 데려오세요' },
      place: { anchor: 'field', text: '대기석의 병사를 끌어 전선에 놓으세요. 모래주머니 뒤가 안전합니다' },
      go: { anchor: 'go', text: '배치가 끝나면 교전 시작!' },
      build: { anchor: 'field', text: '세운 모래주머니는 부서져도 웨이브가 끝나면 절반 복구됩니다' },
      counter: { anchor: 'field', text: '붉은 고리가 뜬 적을 누르세요. 사격이 끊깁니다' },
      cover: { anchor: 'command', text: '여럿이 함께 조준하면 전원 엄폐! 모래주머니도 보수됩니다' },
    },
    bannerFlag: '대규모 적 접근!',
    bannerFinal: '최종 방어전', // 앞에 전선 이름, 뒤에 장갑차·전차 대수가 붙는다
    bannerDefcon: '데프콘 1 — 칵키드 피스톨',
    bannerUnlock: '새 보직 해금',
    bannerBossDown: '격파',
    bannerRevive: '긴급 부활 — 저지선 3개 복구',
    // ?scene=log 기록 화면(GDD §11). 열마다 쓰는 짧은 말은 별도 키로 둔다
    logTitle: '판 기록',
    logRuns: '판 수',
    logWinRate: '승률',
    logAvgTime: '평균 판 시간',
    logAvgWave: '평균 도달 웨이브',
    logCardHead: '보직',
    logBuys: '구매',
    logRate: '구매율',
    logRecent: '최근 판',
    logWave: '웨이브',
    logWin: '승리',
    logLose: '패배',
    logQuit: '포기',
    logEmpty: '기록이 없습니다',
    logMin: '분',
    logSec: '초',
    logLow: ' (낮음)',
    logSep: ' · ',
    logPct: '%',
    logSupport: '포병대 지원 평균',
    logTimes: '회',
  },
  // 카드 도형 치수. LAYOUT.cell 기준 좌표이며 카드 중심이 원점이다. rank는 계급 작대기 묶음
  card: { inset: 10, initialPx: 64, namePx: 22, nameY: 44, nameStroke: '#141c26', nameStrokeW: 5, rankX: 40, rankY: -40, rankW: 28, rankH: 6, rankGap: 4 },
  // 카드 위 체력바. 카드 중심 기준 좌표, lowRatio 이하면 low 색
  bar: { w: 80, h: 10, y: -56, bg: 0x141c26, ok: 0x66ff99, low: 0xffe066, lowRatio: 0.4 },
  // 카메라 흔들림(ms, 세기)
  shake: { light: { ms: 80, intensity: 0.004 }, heavy: { ms: 200, intensity: 0.012 } },
  // 구역 격자선 굵기
  stroke: 2,
  // 카드 길게 누르기(정보 열기)까지 걸리는 시간(ms)과 이 거리(px) 넘게 움직이면 취소하는 여유
  hold: { ms: 400, slop: 12 },
  // 적 체력바: 몸통 위쪽에 놓는다. 색은 UI.bar를 쓴다
  enemyBar: { h: 8, gap: 6 },
  enemyStroke: 2, // 강화 군견 흰 테두리 px
  gas: { alpha: 0.3, artAlpha: 0.5, warnAlpha: 0.35, warnLineW: 5, blinkMs: 340, depth: 5 }, // 가스 칸 depth는 카드(0)와 적(enemyDepth) 사이, 예고는 fxDepth. blinkMs는 2배속에서도 1초 3번을 넘지 않게 둔다(광과민 기준)
  // 지뢰 토큰 더미: 적 진입 구역 아래쪽 왼쪽 열(논리 좌표, trayY는 칸 단위 y 중심). 준비 단계에는 적이 없어 비어 있다
  mine: { trayCol: 0, trayY: 1.5, tokenR: 36, buriedR: 40, alpha: 0.5, countPx: 36 },
  // ?scene=log 배치. 23줄 안팎(카드 6종): 제목 1 + 요약 4 + 카드 머리·5 + 최근 머리·10 + 블록 사이 간격 2
  // 시작 y는 HUD 띠(LAYOUT.hudH) 아래. lineH 44 x 24줄 + blockGap 44 x 2 = 1144 -> y 112 + 1144 = 1256 < 1280
  // colBuys·colRate는 보직 이름(최대 약 280px) 오른쪽 열, 구매율 열은 '100.0%'가 720 안에 들어오는 위치
  log: { x: 40, y: 112, titlePx: 40, px: 28, lineH: 44, blockGap: 44, colBuys: 380, colRate: 520, lowColor: '#ffe066', secPerMin: 60, pct: 100, rateDigits: 1, waveDigits: 1 },
} as const

// ---- 07-02 이펙트 수치 (GDD §9 화려함 기준) ----
// 색은 "야간 작전" 톤: 아군 탄·섬광은 금색·흰색, 폭발·화염·불꽃은 주황~적색, 연기는 어두운 회색(분홍 없음)
// cfg는 Phaser 파티클 설정 그대로(속도·각도(도)·수명(ms)·크기·알파·색·중력). n은 한 번에 내는 개수
export const FX = {
  streakSec: 1.2, // 이 시간 안의 처치를 연속 처치로 센다
  streakMin: 3,
  maxParticles: 400, // 동시 파티클 상한. 넘으면 새 연출은 남은 자리만큼만 낸다
  // 렉 방지 예산(2026-10-30 측정: 한 화면에 객체 약 380, 글자 40+, 텍스처 종류 70+, 가산 혼합 19). 숫자 글자는 하나하나가 캔버스 텍스처라 상한을 둔다
  maxTexts: 24, // 동시에 떠 있는 숫자·글자 상한(넘으면 새 숫자는 건너뛴다)
  textPoolPerKey: 3, // 같은 숫자·색 글자를 숨겨 두고 다시 쓰는 개수(캔버스 텍스처를 다시 만들지 않는다)
  textPoolMax: 30, // 숨겨 둔 글자 전체 상한(글자마다 텍스처라 무한정 쌓지 않는다)
  autoLowFps: 40, // 이 프레임 속도 아래가 autoLowSec 이어지면 연출을 절반으로 낮춘다(세션 동안 유지)
  autoLowSec: 2,
  winHoldSec: 1.5, // 이긴 뒤 결과 창이 열리기까지
  noticeEverySec: 1, // 남은 적·모두 부상 배너를 다시 띄우는 간격(배너는 1.5초 뒤 꺼진다)
  noticeLeftMax: 5, // 남은 적이 이 수 이하일 때만 알린다(많을 때는 계속 떠 있어 눈에 걸리기만 했다)
  noticeHoldSec: 1.5, // 장갑차 격파 배너를 덮지 않는 시간
  autoLowGraceSec: 3, // 판 시작 직후 로딩 끊김은 세지 않는다
  lowScale: 0.5, // ?fx=low 일 때 개수 배율
  lowValue: 'low',
  lowMaxParticles: 200, // 저사양일 때 동시 파티클 상한
  hitStopSec: 0.05, // 큰 사건 때 전투가 멈추는 실제 시간
  depthOver: 51, // 파티클 깊이(그림 이펙트 fxDepth 위)
  depthUnder: 49, // 연기·가스 깊이(fxDepth 아래, 적 위)
  // 코드로 만드는 파티클 텍스처: 흰색 원·사각·부드러운 원·십자
  tex: { color: 0xffffff, dot: 8, square: 6, glow: 32, glowSteps: 8, plus: 14, plusThick: 5 },
  // 총구 섬광(그림 이펙트가 없을 때): 부드러운 원이 커지며 사라진다
  muzzle: { from: 0.3, to: 0.9, ms: 110, color: 0xfff3b0, alpha: 1 },
  // 탄 궤적: 가산 선 + 끝으로 날아가는 빛 알갱이 + 맞은 자리 불꽃
  tracer: { headScale: 0.35, headColor: 0xffffff },
  // 저격 빛줄기: 굵은 금빛 바깥 선 + 흰 심지
  snipe: { outerW: 28, outerAlpha: 0.45, outerColor: 0xffe066, ms: 150 },
  // 충격파 고리(지뢰·K9 포격·RPG): 커지며 사라진다
  ring: {
    blast: { r: 24, lineW: 8, color: 0xffb347, scale: 5, ms: 420, alpha: 0.9 },
    rank: { r: 40, lineW: 6, color: 0xffe066, scale: 2.4, ms: 420, alpha: 0.9 },
    flash: { color: 0xffe9b0, from: 1.5, to: 4, ms: 200, alpha: 0.9 }, // 폭발 중심 번쩍임(부드러운 원)
  },
  // 취약 표식: 적 머리 위 붉은 아래 화살표. 남은 취약 시간이 blinkHz 단위로 켜졌다 꺼진다
  vuln: { w: 24, h: 20, color: 0xd23c3c, blinkHz: 3, gap: 6 }, // 켜짐·꺼짐 한 쌍이 2/3초라 2배속에서도 1초 3번
  // 도발 고리: 제설병 발밑 금색 고리가 천천히 맥동한다(카드 중심 기준 좌표)
  taunt: { y: 52, w: 96, h: 24, lineW: 4, color: 0xffe066, alpha: 0.9, scale: 1.25, ms: 700 },
  // 가스 칸 연기: 가스가 있는 칸마다 puffSec 초에 한 번 피어오른다
  gas: { puffSec: 0.7, n: 1 }, // 2026-10-30 아이폰 렉: 가스 4칸이 겹쳐 가산 빛이 화면을 덮었다. 칸 표시는 타일이 하므로 연기는 드물게
  // 파티클 종류. tex는 위 텍스처 이름, depth는 over/under, blend는 가산 여부
  kinds: {
    spark: {
      tex: 'dot', n: 8, over: true,
      cfg: { speed: { min: 140, max: 380 }, angle: { min: 0, max: 360 }, lifespan: { min: 180, max: 380 }, scale: { start: 0.6, end: 0 }, alpha: { start: 1, end: 0 }, tint: [0xffffff, 0xfff3b0, 0xffe066], blendMode: 'ADD', gravityY: 400 },
    },
    fire: {
      tex: 'glow', n: 14, over: true,
      cfg: { speed: { min: 80, max: 320 }, angle: { min: 0, max: 360 }, lifespan: { min: 300, max: 600 }, scale: { start: 0.9, end: 0.2 }, alpha: { start: 0.9, end: 0 }, color: [0xfff3b0, 0xff9a2e, 0xd23c1c], blendMode: 'ADD' },
    },
    debris: {
      tex: 'square', n: 8, over: true,
      cfg: { speed: { min: 160, max: 420 }, angle: { min: 0, max: 360 }, lifespan: { min: 500, max: 900 }, scale: { start: 1, end: 0.5 }, alpha: { start: 1, end: 0 }, tint: [0x8a8f94, 0x6c7075, 0x555a5e], gravityY: 700, rotate: { start: 0, end: 360 } },
    },
    smoke: {
      tex: 'glow', n: 6, over: false,
      cfg: { speed: { min: 20, max: 70 }, angle: { min: -110, max: -70 }, lifespan: { min: 900, max: 1500 }, scale: { start: 0.6, end: 1.6 }, alpha: { start: 0.5, end: 0 }, tint: [0x3a3d42, 0x4a4d52, 0x2c2f33], gravityY: -30 },
    },
    dust: {
      tex: 'glow', n: 5, over: false,
      cfg: { speed: { min: 30, max: 90 }, angle: { min: 0, max: 360 }, lifespan: { min: 350, max: 600 }, scale: { start: 0.4, end: 0.9 }, alpha: { start: 0.45, end: 0 }, tint: [0x8c8272, 0x6f6759] },
    },
    dustTail: {
      tex: 'glow', n: 5, over: false,
      cfg: { speed: { min: 40, max: 120 }, angle: { min: 70, max: 110 }, lifespan: { min: 400, max: 700 }, scale: { start: 0.3, end: 0.7 }, alpha: { start: 0.5, end: 0 }, tint: [0xd8d2c4, 0xb8b2a4] },
    },
    snow: {
      tex: 'dot', n: 28, over: true,
      cfg: { speed: { min: 260, max: 520 }, angle: { min: -125, max: -55 }, lifespan: { min: 450, max: 750 }, scale: { start: 1, end: 0.3 }, alpha: { start: 1, end: 0 }, tint: [0xffffff, 0xbfe6ff, 0xdff3ff], blendMode: 'ADD' },
    },
    ember: {
      tex: 'dot', n: 5, over: true,
      cfg: { speed: { min: 120, max: 300 }, angle: { min: -125, max: -55 }, lifespan: { min: 400, max: 700 }, scale: { start: 0.5, end: 0 }, alpha: { start: 1, end: 0 }, color: [0xffd27a, 0xff7a1c], blendMode: 'ADD', gravityY: -60 },
    },
    casing: {
      tex: 'square', n: 1, over: true,
      cfg: { speed: { min: 140, max: 240 }, angle: { min: -60, max: -20 }, lifespan: { min: 450, max: 600 }, scale: { start: 0.6, end: 0.6 }, alpha: { start: 1, end: 0 }, tint: [0xd9b04a], gravityY: 1000, rotate: { start: 0, end: 540 } },
    },
    star: {
      tex: 'square', n: 12, over: true,
      cfg: { speed: { min: 120, max: 300 }, angle: { min: 0, max: 360 }, lifespan: { min: 500, max: 800 }, scale: { start: 1, end: 0 }, alpha: { start: 1, end: 0 }, tint: [0xffffff, 0xffe066, 0xd9b04a], blendMode: 'ADD', rotate: { start: 0, end: 360 }, gravityY: -80 },
    },
    plus: {
      tex: 'plus', n: 4, over: true,
      cfg: { speed: { min: 50, max: 110 }, angle: { min: -110, max: -70 }, lifespan: { min: 600, max: 900 }, scale: { start: 1, end: 0.6 }, alpha: { start: 1, end: 0 }, tint: [0x66ff99, 0xd8ffd0], blendMode: 'ADD' },
    },
    gasSmoke: {
      tex: 'glow', n: 1, over: false,
      cfg: { x: { min: -48, max: 48 }, y: { min: -32, max: 48 }, speed: { min: 30, max: 60 }, angle: { min: -115, max: -65 }, lifespan: { min: 1000, max: 1600 }, scale: { start: 0.6, end: 1.2 }, alpha: { start: 0.5, end: 0 }, tint: [0xe8ec60, 0x9fe05a, 0xc8d84a], blendMode: 'ADD' },
    },
  },
}

// ---- 2단계 전투 수치 (추가분) ----

// GDD §5.6. 웨이브 HP 스케일(rules.waveHp)은 보스에도 적용한다(OQ-3: W5 1776, W10 2496)
// color는 아트 전 임시색(ART §2: 적은 회갈색 계열, 붉은색·주황은 적의 공격·경보에만), size는 칸 대비 비율
// T-121: speed 칸/초, interval/firstShot 초, range/splash 칸, armor 직접 피격 배율. 모든 적은 자기 사거리로 교전한다.
// pressAfter초 넘게 멈춰 쏜 적은 사거리가 초당 pressRate칸씩 줄어 앞으로 나온다(긴 사거리와 부상 복귀가 만드는 교착 방지)
export const ENEMY_COMBAT = { damageGrowth: 0.1, pressAfter: 9, pressRate: 0.25 }
export const ENEMY_KEYS = ['infantry', 'dog', 'rpg', 'boss', 'dogPlus', 'assault', 'shield', 'marksman', 'mgteam', 'sapper', 'commander', 'drone', 'infiltrator', 'mortarteam', 'tank', 'post'] as const
export type EnemyType = (typeof ENEMY_KEYS)[number]
export const ENEMIES: Record<
  EnemyType,
  {
    name: string
    hp: number
    speed: number
    dmg: number
    interval: number
    knock: number
    range: number
    firstShot: number
    armor: number
    splash: number
    color: number
    size: number
    air?: true // 하늘을 난다: 지뢰·박격포·대전차탄이 닿지 않고 엄폐물과 철조망을 지나친다. 신궁 사수가 먼저 노린다
  }
> = {
  infantry: { name: '보병', hp: 120, speed: 0.35, dmg: 10, interval: 1, knock: 1, range: 3.5, firstShot: 0.35, armor: 1, splash: 0, color: 0x80786a, size: 0.55 },
  dog: { name: '군견', hp: 80, speed: 0.9, dmg: 6, interval: 0.5, knock: 1.5, range: 1.5, firstShot: 0.15, armor: 1, splash: 0, color: 0x6a5f50, size: 0.45 },
  rpg: { name: 'RPG병', hp: 180, speed: 0.3, dmg: 35, interval: 3, knock: 1, range: 4.5, firstShot: 1.6, armor: 1, splash: 1.1, color: 0x5f6b73, size: 0.55 },
  boss: { name: '장갑차', hp: 2400, speed: 0.15, dmg: 40, interval: 1, knock: 0.25, range: 3, firstShot: 0.8, armor: 1, splash: 0, color: 0x4a5560, size: 0.9 },
  dogPlus: { name: '강화 군견', hp: 160, speed: 0.9, dmg: 6, interval: 0.5, knock: 1.0, range: 1.5, firstShot: 0.15, armor: 1, splash: 0, color: 0x4a4238, size: 0.45 }, // §5.6 군견보다 단단하고 덜 밀린다
  assault: { name: '돌격병', hp: 170, speed: 0.65, dmg: 14, interval: 0.7, knock: 1, range: 2.75, firstShot: 0.3, armor: 1, splash: 0, color: 0x617971, size: 0.55 },
  shield: { name: '방패병', hp: 360, speed: 0.28, dmg: 16, interval: 1.1, knock: 0.5, range: 2, firstShot: 0.5, armor: 0.55, splash: 0, color: 0x526c80, size: 0.65 },
  marksman: { name: '지정사수', hp: 160, speed: 0.28, dmg: 28, interval: 2.4, knock: 1, range: 5.25, firstShot: 1.2, armor: 1, splash: 0, color: 0x776b89, size: 0.55 },
  // V2-DESIGN §6.2. 기관총조의 firstShot은 거치 시간(AIM.mgteam), 폭파조의 사격은 폭약을 쓴 뒤의 약한 사격이다
  mgteam: { name: '기관총조', hp: 220, speed: 0.25, dmg: 5, interval: 0.4, knock: 1, range: 4.5, firstShot: 1.2, armor: 1, splash: 0, color: 0x5c5a48, size: 0.6 },
  sapper: { name: '폭파조', hp: 200, speed: 0.75, dmg: 6, interval: 1, knock: 1, range: 1.5, firstShot: 0.35, armor: 1, splash: 0, color: 0x8a7a4a, size: 0.5 },
  commander: { name: '지휘관', hp: 260, speed: 0.25, dmg: 12, interval: 1.5, knock: 1, range: 4, firstShot: 0.5, armor: 1, splash: 0, color: 0x5a4f78, size: 0.55 },
  // T-145. 드론은 쏘지 않고 AIM.drone초 겨눈 뒤 내리꽂힌다(battle/foes.ts). splash는 폭발 반지름
  drone: { name: '자폭 드론', hp: 45, speed: 0.9, dmg: 45, interval: 1, knock: 2, range: 1, firstShot: 1, armor: 1, splash: 0.8, color: 0x3f5a6b, size: 0.5, air: true },
  infiltrator: { name: '침투조', hp: 160, speed: 0.5, dmg: 16, interval: 0.8, knock: 1, range: 1.2, firstShot: 0.5, armor: 1, splash: 0, color: 0x46584a, size: 0.55 },
  // 박격포조: 맨 위(LOB.top)에 자리를 잡는다. 사거리는 어느 열의 뒷줄이든 닿는 길이이고, 오래 쏘면 pressAfter가 끌어내린다
  mortarteam: { name: '박격포조', hp: 160, speed: 0.3, dmg: 40, interval: 5, knock: 1, range: 8, firstShot: 2.4, armor: 1, splash: 1, color: 0x6b7050, size: 0.6 },
  // 전차: 정면 장갑(TANK.front)과 미리 보이는 포탄(splash). 장갑차의 충격파는 없다
  tank: { name: '전차', hp: 3200, speed: 0.12, dmg: 60, interval: 4, knock: 0.15, range: 4, firstShot: 2, armor: 1, splash: 1.1, color: 0x4f5a45, size: 0.95 },
  // T-147 적 초소: 맨 위(POST)에 버티고 서서 움직이지도 밀리지도 않는다. 어느 열이든 닿고, 부숴야 웨이브가 끝난다
  post: { name: '적 초소', hp: 2400, speed: 0, dmg: 34, interval: 5, knock: 0, range: 10, firstShot: 2.5, armor: 1, splash: 1.1, color: 0x6d5b3a, size: 1.3 },
}

// 정찰 보고: 준비하는 동안 줄마다 무엇이 몇 명 오는지 보여 준다. danger는 위험한 순서(앞이 더 위험)
export const SCOUT = {
  danger: ['post', 'tank', 'boss', 'mortarteam', 'rpg', 'mgteam', 'marksman', 'commander', 'infiltrator', 'sapper', 'drone', 'shield', 'dogPlus', 'assault', 'dog', 'infantry'] as readonly EnemyType[],
  none: '없음',
  // 논리 px. 상단 막대 바로 아래에 붙는다. 높이를 바꾸면 battle-v2.css의 --scout-h도 바꾼다
  strip: { h: 72, gap: 4, img: 92, bossImg: 68, imgX: -26, textX: 32, fontPx: 32, bg: 0x10161d, bgAlpha: 0.82, edge: 0x6f7a86, boss: 0xff7a2e, bossW: 5, bossText: '#ffb15a' },
}

// 눈보라 예보(V2-DESIGN §6.9 전선 2). 정찰 보고 바로 아래 붙는다. 배율은 stages.ts의 BLIZZARD
export const FORECAST = {
  text: {
    next: { head: '다음 웨이브 눈보라', tip: '포병대 지원을 아껴 두세요' },
    now: { head: '눈보라가 온다', tip: '모두 걸음과 사격이 느려져요. 수류탄·K9은 그대로!' },
    storm: { head: '눈보라', tip: '' },
    ford: { head: '도하', tip: '물속의 적은 느리고, 다리 위의 적은 빨라요' },
  },
  w: 640, h: 44, pad: 6, bg: 0x14202e, bgAlpha: 0.88, edge: 0x9fd4ff, headPx: 28, tipPx: 25, headColor: '#cfeaff', tipColor: '#ffffff', flake: 11,
}

// 조준·거치하는 적에게 누구나 할 수 있는 대응. 결과 화면(goals.waveAdvice)도 같은 말을 쓴다
export const AIM_TIP = '조준하면 바로 누르세요. 공격이 끊깁니다.'

// 처음 만나는 적 안내(V2-DESIGN §6.6): 하는 일 한 줄(act)과 대응(tips). sec 뒤나 누르면 사라진다
// tips는 앞에서부터 보고 card가 이번 판 편성에 있는 첫 줄을 보여 준다(rules.guideTip). 마지막은 card 없이 명령만으로 할 수 있는 것이다
export type GuideTip = { card?: CardKey; text: string }
export const ENEMY_GUIDE: { sec: number; text: Record<EnemyType, { act: string; tips: readonly GuideTip[] }> } = {
  sec: 8, // 한 종류마다. 여럿이면 차례로 보여 준다
  text: {
    infantry: { act: '걸어오며 총을 쏜다.', tips: [{ card: 'rifle', text: '모래주머니 뒤에 소총수를 세우세요.' }, { text: '뭉쳐서 오면 수류탄을 던지세요.' }] },
    dog: { act: '빠르게 달려와 문다.', tips: [{ card: 'blower', text: '제설병을 맨 앞줄에 세워 밀어내세요.' }, { card: 'rifle', text: '소총수를 앞줄에 세우세요.' }, { text: '달려올 때 눌러서 집중 사격하세요.' }] },
    rpg: { act: '멀리서 조준해 모래주머니까지 부순다.', tips: [{ text: AIM_TIP }] },
    assault: { act: '빠르게 파고들어 가까이서 몰아 쏜다.', tips: [{ card: 'mg', text: '기관총사수로 묶으세요.' }, { card: 'blower', text: '제설병을 맨 앞줄에 세워 밀어내세요.' }, { card: 'miner', text: '오는 줄에 지뢰를 묻으세요.' }, { text: '몰려오면 수류탄을 던지세요.' }] },
    sapper: { act: '모래주머니에 폭약을 붙인다.', tips: [{ text: '달려올 때 눌러서 집중 사격하세요.' }] },
    mgteam: { act: '자리를 잡고 아군을 제압한다.', tips: [{ text: AIM_TIP }] },
    boss: { act: '단단한 장갑으로 버티며 밀고 온다.', tips: [{ card: 'antitank', text: '대전차병을 세우고 포병대 지원을 쏘세요.' }, { text: '장갑차가 있는 열에 포병대 지원을 쏘세요.' }] },
    shield: { act: '방패로 총알 피해를 줄인다.', tips: [{ card: 'antitank', text: '대전차병이 방패째 뚫습니다.' }, { card: 'mg', text: '기관총사수로 멈춰 세우세요.' }, { card: 'miner', text: '오는 줄에 지뢰를 묻으세요.' }, { text: '방패병이 선 열에 포병대 지원을 쏘세요.' }] },
    commander: { act: '가까운 적을 빠르게 한다.', tips: [{ card: 'sniper', text: '저격수가 먼저 노립니다.' }, { text: '먼저 눌러서 집중 사격하세요.' }] },
    marksman: { act: '아주 멀리서 한 명을 노려 쏜다.', tips: [{ text: AIM_TIP }] },
    dogPlus: { act: '군견보다 단단하고 덜 밀린다.', tips: [{ card: 'antitank', text: '대전차병이 먼저 노립니다.' }, { card: 'miner', text: '오는 줄에 지뢰를 묻으세요.' }, { text: '달려올 때 눌러서 집중 사격하세요.' }] },
    drone: { act: '모래주머니 위로 날아와 병사에게 내리꽂힌다.', tips: [{ card: 'mg', text: '기관총사수의 총에 약합니다.' }, { card: 'rifle', text: '소총수의 총에 약합니다. 고리가 뜨면 누르세요.' }, { card: 'blower', text: '제설병의 바람에 멀리 밀려납니다.' }, { text: '붉은 고리가 뜨면 누르세요. 그 자리에서 멈춥니다.' }] },
    infiltrator: { act: '숨어서 앞줄을 지나 뒷줄을 노린다.', tips: [{ card: 'sniper', text: '저격수가 멀리서 찾아냅니다.' }, { card: 'signal', text: '통신병이 멀리서 찾아냅니다.' }, { text: '흐릿한 윤곽과 발자국을 누르면 드러납니다.' }, { text: '발자국 앞에 수류탄을 던지세요.' }] },
    tank: { act: '정면은 총알이 튕긴다. 포탄을 쏜다.', tips: [{ card: 'antitank', text: '대전차병은 정면도 뚫습니다.' }, { text: '병사를 옆 열에 세우세요. 옆은 뚫립니다.' }, { card: 'miner', text: '오는 줄에 지뢰를 묻으세요.' }, { text: '전차가 있는 열에 포병대 지원을 쏘세요.' }] },
    post: { act: '맨 위에서 버티며 포탄을 쏜다. 부숴야 나아간다.', tips: [{ card: 'antitank', text: '대전차병의 탄이 초소에 잘 듭니다.' }, { text: '붉은 고리가 뜨면 누르세요. 포격이 끊깁니다.' }] },
    mortarteam: { act: '맨 위에서 뒷줄에 포탄을 떨어뜨린다.', tips: [{ text: '붉은 고리가 뜨면 누르세요. 포격이 끊깁니다.' }, { card: 'sniper', text: '저격수를 앞쪽에 세워 먼저 쓰러뜨리세요.' }, { text: '박격포조가 있는 열에 포병대 지원을 쏘세요.' }] },
  },
}

// 칸 단위 y. 적 진입 구역 맨 위가 0이다(LAYOUT.entryY 기준). 02-CONTEXT 좌표계
export const GRID = {
  mineTop: (LAYOUT.mineY - LAYOUT.entryY) / LAYOUT.cell,
  deployTop: (LAYOUT.deployY - LAYOUT.entryY) / LAYOUT.cell,
  lineY: (LAYOUT.lineY - LAYOUT.entryY) / LAYOUT.cell,
}

// GDD §5.6 보스 충격파
// 충격파: 보스 y가 이 값 이상이 되거나 맨 앞 아군에게 막히는 순간 중 먼저, 한 번(확정). 등장 순간(0)이 아니다
export const BOSS = { shockStun: 1.5, shockY: GRID.deployTop }

// V2-DESIGN §6.6 K9 포격. 웨이브마다 perWave회 채워지고 max회까지 모인다(통신병·연락관의 추가분은 따로 센다)
// 열 하나에 at(칸 단위 y)의 순서로 한 발씩 떨어진다. 한 발은 그 열에서 위아래 radius칸의 적을 맞힌다. 피해는 적 HP와 같은 비율로 오른다(rules.supportDamage)
// delay(첫 발까지)·gap(포탄 사이)·flight(날아오는 시간)·pickSec(열 고르기 제한)은 초. gap은 2배속에서도 번쩍임이 1초 3번을 넘지 않는 값이다
export const SUPPORT = { perWave: 1, max: 2, damage: 200, armorMult: 6, at: [1.2, 3.5, 5.8] as readonly number[], radius: 1.2, delay: 1.0, gap: 0.7, flight: 0.9, pickSec: 5 }

// GDD §5.6 군견. triggerGap은 배치 구역 윗변 앞 칸 수, laneMs는 열 옮김 트윈 시간(연출 보정값)
export const DOG = { triggerGap: 0.5, laneMs: 250 }

// GDD §4·§4.1·§4.2. 준비/정산 초, 데프콘 1(웨이브 7~) 규칙. 위병소 HP는 없다: 저지선(열마다 하나)을 모두 쓰면 함락된다(V2-DESIGN §6.6)
// maxDt·slideSpeed는 연출·판정 보정값
export const BATTLE = {
  prepFirst: 30,
  prepNext: 20,
  settleSec: 1.5,
  defcon1From: 7,
  defcon1AllyInterval: 0.8,
  defcon1SpawnGap: 0.7,
  maxDt: 0.1,
  slideSpeed: 8,
}

// GDD §5.1·§5.2 전투 2.0. 거리는 칸 단위 유클리드. 제설병 취약·도발·지뢰 연계
// tieEps는 거리 비교 오차(같은 거리 판정), pierceWidth는 저격 사선 폭, minePush*는 밀린 뒤 지뢰에 닿는 허용 초와 배율
export const COMBAT = {
  meleeReach: 1.5,
  pierceWidth: 0.4,
  tieEps: 1e-9,
  blowerArmor: 0.9,
  vulnSec: 2,
  vulnMult: 1.2,
  minePushSec: 1,
  minePushMult: 1.5,
}

// GDD §5.3 능력. corporal·sergeant는 능력이 켜지는 계급(상병 3, 병장 4)
export const ABILITY = {
  corporal: 3,
  sergeant: 4,
  burstCount: 2,
  burstGap: 0.12, // 2점사 두 번째 발까지 간격(연출 보정값)
  sergeantRifleInterval: 0.8,
  sniperFalloff: 0.2,
  sniperStun: 1,
  knockBase: 1,
  knockSergeant: 2,
  burnSec: 3,
  burnDps: 8,
  cookHeal: 24,
  cookBuff: 0.2,
  cookRevive: 0.5, // 기존 수치 계약 호환용. 취사병은 소생하지 않는다.
  cookReachSergeant: 2,
}

// GDD §5.4 시너지 효과. 인덱스 = 켜진 시너지 단계 수(SYNERGY 길이 + 1)
export const SYN_FX: {
  rifleInterval: readonly number[]
  sniperDamage: readonly number[]
  blowerKnock: readonly number[]
  blowerRange: readonly number[]
  medicTreatment: readonly number[]
  mortarInterval: readonly number[]
  antitankArmor: readonly number[]
} = {
  rifleInterval: [1, 0.8, 0.6],
  sniperDamage: [1, 1.3],
  blowerKnock: [1, 1.5, 1.5],
  blowerRange: [0, 0, 1],
  medicTreatment: [0, 1],
  mortarInterval: [1, 0.8],
  antitankArmor: [0, 0.5],
}

// GDD §5.2·§5.3·§5.4·§5.6 화학전. 가스 칸은 배치 구역 5x3 칸 단위, 시간은 초
export const GAS = {
  warn: 1.5, // 예고 초
  life: 20, // 지속 초(겹쳐 떨어지면 더하지 않고 이 값으로 갱신)
  slow: 2, // 가스 위 아군 공격 간격 배율
  dps: 5, // 가스 위 아군 초당 피해
  cleanse: 3, // 화학병 제독 주기 초
  reach: [1, 2] as readonly number[], // [이등병·일병, 상병 이상] 체비셰프 거리
  sgtBuff: 1.15, // 병장 범위 reach[0] 안 아군(자기 제외) 직접 공격 피해 배율
  at: [0.35, 0.7] as readonly number[], // 그 웨이브 마지막 출현 시각 대비 떨어지는 시점
  size: 2, // 화학탄 한 발의 한 변 칸 수(2x2)
}

// GDD §5.3·§5.5. 토큰은 계급 수(1~4) + 병장 +2, 시너지 +1(02-CONTEXT). 피해는 폭발 칸과 위아래 blast칸
export const MINES = {
  tokensByRank: [1, 2, 3, 4] as readonly number[],
  sergeantBonus: 2,
  synergyBonus: 1,
  damage: 150, // 1웨이브 값. K9처럼 웨이브의 적 HP와 같은 비율로 오른다(rules.mineDamage)
  bossMult: 3,
  blast: 1,
}

// base = 첫 판 해금. 웨이브 atWave에 도달할 때마다 하나씩 연다. 여는 순서는 전선마다 다르다(data-career.ts의 FRONT_UNLOCKS)
export const UNLOCK: { base: readonly CardKey[]; atWave: number } = {
  base: ['rifle', 'blower', 'sniper'],
  atWave: 5,
}
export const SQUAD = { min: 5, size: 8 } // 출전 편성: 한 판에 데려가는 병과 수(V2-DESIGN §6.4). 적게 데려가면 상점에 원하는 병과가 자주 나온다

// 같은 페이지에서 "다시 투입"할 때마다 난수 시드에 더하는 간격(판마다 다른 출현 순서)
export const RUN = { reseedStep: 7919, gasSeed: 3, orderSeed: 4, fireSeed: 5, surgeSeed: 7 } // gasSeed: 화학탄 난수 스트림 = 시드 + 3

// GDD §10 보상형 광고 슬롯 횟수·양, 부활이 되살리는 저지선(열 번호, V2-DESIGN §6.6)
export const REWARD = {
  adRerollMax: 3,
  adSupplyMax: 1,
  adSupplyAmount: 5,
  reviveLines: [1, 2, 3] as readonly number[],
}

// GDD §11. 키는 localStorage 키, maxRuns 최근 판 수, recent 목록 길이, lowRate 구매율 경고선
export const LOG = {
  runsKey: 'd2_playlog',
  unlockedKey: 'd2_unlocked',
  maxRuns: 50,
  recent: 10,
  lowRate: 0.05,
}

// docs/ART.md §2·§4 그림 반영. 실제 그림이 목록(indexUrl)에 있는 키만 스프라이트로 그리고 나머지는 도형이다
// foot은 발끝 피벗 비율(116/128), footY는 카드·적 중심에서 발끝까지 px, fps는 반복(loop)·1회(once) 애니메이션 초당 프레임
export const ART = {
  indexKey: 'art_index',
  indexUrl: '/assets/index.json',
  dir: '/assets/',
  fps: { loop: 6, once: 12, attackShare: 0.55, minClipSec: 0.01, walkPerSpeed: 12, minWalk: 2 },
  motion: {
    enterScale: 0.6, enterSec: 0.18,
    anticipate: 0.07, anticipateSec: 0.07, recoilPx: 3, recoilShare: 0.24,
    idleScale: 0.018, idleSec: 1.8, shadowScale: 0.04,
    hitPx: 4, hitSec: 0.08, walkBob: 0.03,
    laneAngle: 12, promoteSec: 0.5, seedSalt: 137, phaseStep: 0.61803398875,
  },
  loopSuffix: ['_idle', '_walk', '_run'] as readonly string[],
  loopKeys: ['fx_gas'] as readonly string[],
  foot: 116 / 128,
  footY: 52,
  shadow: { w: 84, h: 24, alpha: 0.35, color: 0x000000 },
  foam: { alpha: 0.55, color: 0xbfd6de }, // 물속을 걷는 적의 발밑
  hitMs: 120, // 피격 틴트 시간
  hitGapMs: 340, // 같은 몸이 다시 번쩍일 수 있을 때까지(실제 시간). 1초에 세 번을 넘지 않는다
  hitTint: 0xffffff,
  hitBig: 128, // 그림 폭이 이보다 크면 하얗게 채우는 대신 hitGlow만큼 밝아진다
  hitGlow: 0x3a3428,
  fallAngle: 80, // 쓰러질 때 기울기(도)
  dogPlusTint: 0x8a7468, // 강화 군견: 같은 그림에 진한 틴트
  gridAlpha: 0.35, // bg_gate가 있을 때 판 칸 색의 알파
  // 드론 그림이 들어오기 전의 임시 그림: [x, y, 폭, 높이, 색]. 한 칸은 dot px
  drone: { key: 'foe_drone', size: 128, dot: 4, parts: [
    [3, 9, 10, 1, 0xb9c4cc], [19, 9, 10, 1, 0xb9c4cc], [1, 17, 12, 1, 0xdfe7ec], [19, 17, 12, 1, 0xdfe7ec],
    [7, 10, 2, 3, 0x1b232b], [23, 10, 2, 3, 0x1b232b], [6, 18, 2, 3, 0x1b232b], [24, 18, 2, 3, 0x1b232b],
    [8, 12, 16, 2, 0x2b3640], [7, 20, 18, 2, 0x2b3640], [11, 11, 10, 12, 0x1b232b], [12, 12, 8, 10, 0x54697a], [13, 13, 6, 3, 0x7d95a6],
    [14, 17, 4, 3, 0x10161c], [15, 18, 2, 1, 0x7fd4ff], [13, 23, 6, 6, 0x1b232b], [14, 23, 4, 5, 0xa8904a], [14, 25, 4, 1, 0x5f5130],
  ] },
  // 그림이 들어오기 전에 빌려 쓰는 그림과 색
  stand: { infiltrator: { key: 'enemy_sapper_walk', tint: 0x8fb39a }, mortarteam: { key: 'enemy_mgteam_walk', tint: 0x8fd0c0 }, tank: { key: 'boss_apc_hull', tint: 0xe0d6ac } } as Partial<Record<string, { key: string; tint: number }>>,
  // 적 종류 -> 그림 이름과 걷기(달리기)·공격 상태 이름. 강화 군견은 군견 그림을 쓴다
  enemy: {
    infantry: { id: 'inf', move: 'walk', act: 'attack' },
    dog: { id: 'dog', move: 'run', act: 'bite' },
    dogPlus: { id: 'dog', move: 'run', act: 'bite' },
    rpg: { id: 'rpg', move: 'walk', act: 'fire' },
    assault: { id: 'assault', move: 'walk', act: 'attack' },
    shield: { id: 'shield', move: 'walk', act: 'attack' },
    marksman: { id: 'marksman', move: 'walk', act: 'attack' },
    mgteam: { id: 'mgteam', move: 'walk', act: 'attack' },
    sapper: { id: 'sapper', move: 'walk', act: 'attack' },
    commander: { id: 'commander', move: 'walk', act: 'attack' },
    drone: { id: 'drone', move: 'walk', act: 'attack' },
    infiltrator: { id: 'infiltrator', move: 'walk', act: 'attack' },
    mortarteam: { id: 'mortarteam', move: 'walk', act: 'attack' },
  },
} as const

export const SPECIALTY_RULES = { cookTargets: 2 } as const

// GDD §5.2~5.4·§5.8 새4종. 지연·보호는 초, 반지름은 칸 단위다.
export const NEW_CARDS = {
  medic: { treatmentSec: 4, reviveRatio: 0.6, uses: 2, sergeantUses: 4, protectionSec: 3, protectionMult: 0.5 },
  mortar: { minRange: 2, radius: 1, delay: 0.8, secondShotDelay: 0.5, sergeantRadius: 0.5, sergeantDelay: 0.5 },
  // missileRank부터 현궁(V2-DESIGN §6.6): 장갑차를 판 어디서든 노리고 위에서 내리꽂는다. flight는 날아가는 초
  antitank: { armorMult: 4, missileRank: 4, missileArmorMult: 9, stunSec: 1, flight: 0.7 },
  signal: { reach: 1, intervalMult: 0.85, corporalReach: 2, sergeantSupport: 1.5, maxBonus: 3 },
}

// 새4종 예고/소생 연출 보정값. 전투 판정에는 NEW_CARDS를 쓴다.
export const NEW_CARD_FX = {
  mortar: { color: 0xffe066, alpha: 0.6, fill: 0.1, lineW: 3 }, // fill: 원 안쪽은 옅게 칠해 밑의 적을 가리지 않는다
  medic: { color: 0x66ff99, lineW: 3, alpha: 0.75 },
} as const

// ==== v2 전투(docs/V2-DESIGN.md). 수치는 모두 봇·플레이 측정으로 고치는 가설이다 ====

// §2 엄폐. 아군 모래주머니는 배치 칸 앞쪽 변에, 적 잔해는 진입로에 있다. y는 칸 단위
export const COVER = {
  allyHp: 800, // 직사 피해의 65%가 부서진 뒤에 들어와서 400에서 올렸다(2026-12-24 집계)
  rubbleHp: 120,
  block: 0.65, // 정면 직사 피해 중 엄폐물이 대신 받는 비율
  blastMult: 2, // 폭발이 엄폐물에 주는 피해 배율
  blastBlock: 0.6, // 앞에 모래주머니가 서 있으면 폭발 피해에서 빠지는 비율(대신 엄폐물이 크게 다친다)
  allyReach: 1.5, // 모래주머니가 지키는 깊이(칸): 바로 뒤 두 줄
  rubbleReach: 0.7,
  hugGap: 0.4, // 적이 잔해 뒤에 멈추는 간격
  hugFrom: 2.2, // 잔해가 이 거리 안에 있으면 쏘기보다 먼저 붙는다
  repair: 0.5, // 웨이브가 끝나면 모래주머니가 회복하는 최대 HP 비율(부서진 것도 다시 쌓인다)
  buildCost: 1,
  start: [[1, 0], [2, 0], [3, 0]] as readonly (readonly [number, number])[], // [열, 배치 행]
  huggers: ['infantry', 'marksman', 'rpg'] as readonly EnemyType[],
}

// §3 조준 예고(초). 여기 있는 적만 예고하고, 예고 중 기절·밀림·제압을 당하면 취소된다
export const AIM: Partial<Record<EnemyType, number>> = { rpg: 1.6, marksman: 1.2, mgteam: 1.2, drone: 1, mortarteam: 1.6, tank: 1.6, post: 1.8 }
// 전차의 정면 장갑: 같은 열에서 guns로 쏘면 front배만 들어간다. 옆 열에서 쏘면 그대로 뚫린다. textSec: '튕김' 글자의 간격(초), plate: 앞 장갑 표시
export const TANK = {
  front: 0.3, guns: ['rifle', 'mg', 'sniper', 'miner', 'chem', 'commando', 'shingung', 'ugv', 'heli'] as readonly CardKey[],
  text: '튕김! 옆 열에서 쏘세요', textColor: '#e2f1fb', textSec: 3, textMs: 1300, textDy: 128, plate: { r: 74, y: 36, from: 40, to: 140, w: 7, color: 0xb9d3e6, alpha: 0.85 },
}
// 단단한 우두머리. 제압되지 않고, 지휘관의 영향을 받지 않고, 현궁이 어디서든 노린다
export const HEAVY = ['boss', 'tank'] as const
// T-147 적 초소의 자리(열, 칸 단위 y). 초소만 남으면 전원 돌격: 사거리가 닿지 않는 병사도 쏘고, 우리 포가 every초마다 최대 HP의 share씩 깎는다(먼저 first초를 기다린다)
export const POST = { col: 2, y: 0.62, siege: { first: 2.5, every: 3, share: 0.07 }, banner: '전원 돌격! 초소를 빼앗아라', down: '초소 점령! 깃발을 올린다' }
// 한 땅에서 다음 땅으로 나아가는 초와, 나아갈 때마다 받는 것
export const ADVANCE = {
  sec: 1.5, to: '전진!',
  reward: {
    bags: { text: '모래주머니 2개 무료', bags: 2 },
    support: { text: '포병대 지원 1회 추가', support: 1 },
    supply: { text: '보급 6 도착', supply: 6 },
  } as Record<'bags' | 'support' | 'supply', { text: string; bags?: number; support?: number; supply?: number }>,
}
// 완충지대의 마지막 총공세. gap: 다음 파도까지 숨 돌리는 초. 마지막 파도에 지원군이 온다: volleys는 우리 포격이 시작되는 초, step은 옆 열로 옮겨 가는 간격, at은 포탄이 떨어지는 y(우리 병사 앞에서 멈춘다)
export const SURGE = {
  gap: 2.5, text: '총공세', aid: '지원군 도착! 모두 일어나 밀어붙여라',
  volleys: [6, 15] as readonly number[], cols: [2, 0, 4, 1, 3] as readonly number[], at: [0.6, 1.8, 3] as readonly number[], step: 0.45, damage: 0.5, line: 0.25, winHoldSec: 4,
}
// 박격포조: 자리를 잡는 y(칸), 포탄이 나는 초(이 동안 떨어질 자리가 계속 보인다)
export const LOB = { top: 0.6, flight: 0.9 }
// T-145 하늘을 나는 적. guns의 총은 mult배로 아프다. hover: 아군 위 이만큼(칸) 앞에서 멈춰 겨눈다, fall: 내리꽂는 초, lift: 땅에서 뜬 높이(px)
export const AIR = { guns: ['rifle', 'mg', 'commando', 'shingung', 'ugv', 'heli'] as readonly CardKey[], mult: 1.5, hover: 1, fall: 0.15, lift: 30 }
// 숨어서 오는 침투조. near: 아군이 이 칸 안이면 들킨다, spotters: 멀리서 찾아내는 병과와 그 거리(칸), side: 노리는 뒷줄 아군의 좌우 폭(칸)
// alpha: 숨은 동안의 윤곽, step: 발자국 간격(칸), print: 발자국 그림
export const HIDE = {
  near: 2, spotters: { sniper: 4, signal: 4 } as Partial<Record<CardKey, number>>, side: 1,
  alpha: 0.3, step: 0.28, print: { w: 9, h: 15, dx: 10, dy: 50, color: 0x0c131c, alpha: 0.5, ms: 5000 }, text: '발견!', textColor: '#ffe066',
}
// §6.2 위병소 묶음의 적. 거리는 칸, 시간은 초
// 기관총조가 쏘는 열에서 모래주머니 뒤에 있지 않은 아군의 공격 간격 배율. resetSec: 압박(ENEMY_COMBAT)으로 자리를 옮길 때 이만큼 더 나아가서 거치한다(거치 예고가 깜빡이지 않게)
export const PIN = { sec: 1, mult: 1.35, resetSec: 4 }
export const SAPPER = { sec: 1.5, radius: 1, dmg: 60, coverDmg: 600, gap: 0.4, backOff: 0.5 } // gap: 모래주머니 앞에 멈추는 간격, backOff: 폭약을 놓고 물러서는 칸
// §6.2 위병소 묶음의 아군
export const MG = { splashRadius: 1, splashShare: 0.5, sergeantDmg: 0.3, shieldShare: 0.5 } // shieldShare: 다른 총이 묶지 못하는 방패병에게 쌓이는 제압의 몫, 상병: 맞은 적 둘레의 적도 제압의 일부, 병장: 제압된 적에게 주는 피해 증가
export const ENGINEER = { repair: 60, corporalRepair: 1.5, rebuildSec: 6, rebuildHp: 0.5, sergeantReach: 1 }
export const COMMANDER = { radius: 1.6, haste: 1.25, stunSec: 1 } // stunSec: 쓰러지면 범위 안 적이 멈추는 시간
export const ROCKET = { flight: 0.35, coreRadius: 0.5, edgeMult: 0.5 } // coreRadius(칸) 안은 전부, 그 밖은 edgeMult만큼 받는다
export const SUPPRESS = {
  max: 100,
  decay: 8, // 초당 감소
  sec: 1.6,
  immuneSec: 3, // 풀린 뒤 다시 쌓이지 않는 시간
  perHit: { rifle: 26, mg: 20, miner: 14, chem: 14, sniper: 50, commando: 14, shingung: 20, ugv: 8, heli: 20 } as Partial<Record<CardKey, number>>,
  immune: ['boss', 'shield', 'tank', 'post'] as readonly EnemyType[],
}
// 부상: 쓰러진 뒤 스스로 돌아오기까지. 같은 웨이브에서 다시 쓰러질수록 길다
export const DOWN = { baseSec: 8, stepSec: 5, hpRatio: 0.4, medicMult: 0.6 }

// §4 전술 명령
export const COMMAND = {
  max: 100,
  start: 40,
  regen: 2.5, // 초당
  perKill: 2,
  focusSec: 5,
  focusCooldown: 5,
  focusMult: 1.35,
  focusYield: 2, // 이 거리(칸) 안에 다른 적이 있는 아군은 눈앞의 적부터 쏜다
  focusSuppress: 2.5, // 집중 사격 표적에 제압이 쌓이는 배율: 조준 예고를 끊는 도구다
  counterGain: 10, // 저지: 조준 예고 중인 적을 집중 사격으로 찍으면 바로 끊기고 돌려받는 지휘력
  focusPick: 0.8, // 누른 점에서 이 거리(칸) 안의 적을 고른다
  coverCost: 25,
  coverSec: 2.5, // 피해가 줄어드는 시간
  coverHold: 1.5, // 그중 사격을 멈추는 시간
  coverMult: 0.15,
  coverRepair: 0.35, // 전원 엄폐가 서 있는 모래주머니를 보수하는 최대 HP 비율
  grenadeCost: 60,
  grenadeRadius: 1.3,
  grenadeDamage: 120,
  grenadeGrowth: 0.3, // 웨이브마다 더해지는 피해 비율
  grenadeFlight: 0.6,
  aimSec: 6, // 위치 고르기 제한 시간
}

// §5 작전 카드. 효과는 전부 더하는 값이고 0이 기본이다(rules.orderMods가 합친다)
export const MOD_KEYS = ['smallArms', 'suppress', 'suppressedDmg', 'haste', 'crit', 'backRow', 'coverHp', 'coverRepair', 'coverHaste', 'wire', 'support', 'blast', 'grenadeCost', 'mines', 'maxHp', 'downSpeed', 'downHp', 'income', 'command', 'promote'] as const
export type Mods = Record<(typeof MOD_KEYS)[number], number>
export const CRIT_MULT = 2 // 급소 사격
export const ORDER_WAVES: readonly number[] = [2, 4, 6, 8]
export const ORDERS: Record<string, { name: string; desc: string; style: string; tier: 1 | 2 | 3; mods: Partial<Mods> }> = {
  ap: { name: '철갑탄 지급', desc: '소총수·기관총사수·지뢰설치병·화학병 피해 +30%', style: '화력전', tier: 1, mods: { smallArms: 0.3 } },
  doctrine: { name: '제압 교리', desc: '제압이 50% 빨리 차고, 제압된 적은 피해를 30% 더 받는다', style: '화력전', tier: 2, mods: { suppress: 0.5, suppressedDmg: 0.3 } },
  rapid: { name: '속사 훈련', desc: '모든 아군이 12% 빨리 공격한다', style: '화력전', tier: 2, mods: { haste: 0.12 } },
  crit: { name: '급소 사격', desc: '총을 쏠 때 15% 확률로 피해 2배', style: '정밀전', tier: 2, mods: { crit: 0.15 } },
  tower: { name: '감시 초소', desc: '맨 뒷줄 아군의 피해 +35%', style: '정밀전', tier: 1, mods: { backRow: 0.35 } },
  fortify: { name: '요새화', desc: '엄폐물 HP +70%, 웨이브가 끝나면 완전히 수리된다', style: '요새', tier: 1, mods: { coverHp: 0.7, coverRepair: 0.5 } },
  trench: { name: '교통호', desc: '엄폐물 뒤의 아군이 20% 빨리 공격한다', style: '요새', tier: 2, mods: { coverHaste: 0.2 } },
  wire: { name: '철조망', desc: '지뢰 구역을 지나는 적이 35% 느려진다', style: '요새', tier: 1, mods: { wire: 0.35 } },
  liaison: { name: '포병 연락관', desc: '포병대 지원 +2회', style: '포병', tier: 2, mods: { support: 2 } },
  he: { name: '고폭탄', desc: '박격포·수류탄·지뢰·포병대 지원 피해 +40%', style: '포병', tier: 2, mods: { blast: 0.4 } },
  grenades: { name: '수류탄 상자', desc: '수류탄에 드는 지휘력 -40%', style: '포병', tier: 1, mods: { grenadeCost: 0.4 } },
  minefield: { name: '지뢰 지대', desc: '준비 단계마다 지뢰 2개를 더 받는다', style: '함정', tier: 1, mods: { mines: 2 } },
  plates: { name: '방탄 플레이트', desc: '모든 아군의 최대 HP +20%', style: '지속', tier: 2, mods: { maxHp: 0.2 } },
  kit: { name: '응급 키트', desc: '부상에서 40% 빨리 돌아오고 HP를 20% 더 회복한다', style: '지속', tier: 1, mods: { downSpeed: 0.4, downHp: 0.2 } },
  convoy: { name: '보급로 확보', desc: '웨이브마다 보급 +2', style: '보급', tier: 1, mods: { income: 2 } },
  promote: { name: '특별 진급', desc: '배치한 아군 1명이 바로 한 계급 오른다', style: '보급', tier: 3, mods: { promote: 1 } },
  hq: { name: '지휘소', desc: '지휘력이 60% 빨리 찬다', style: '지휘', tier: 1, mods: { command: 0.6 } },
}

// 전투 코드가 그리는 v2 표식(연출 수치는 src/data-fx.ts)
// 첫 판 안내: 조준 끊기를 처음 배우는 동안 시간을 늦춘다. slowSec은 한 판에 늦출 수 있는 실제 초의 합
export const COACH = { slow: 0.3, slowSec: 12, crowd: 2, doneWave: 3 } // doneWave: 이 웨이브를 넘겼거나 한 번 끊어 봤으면 다음 판부터 안내하지 않는다

// V2-DESIGN §6.7 훈련 한 판. 위에서부터 하나씩 한다. no는 설계 표의 단계 번호(?step=N), 넘어가는 조건은 rules.trainingDone
// text: 말풍선, aim: 위치를 고르는 동안의 말풍선, after: 볼 것을 본 뒤의 말풍선(읽고 누르면 넘어간다)
// button: 켜 둘 명령 버튼, aims: 이만큼 함께 조준해야 말풍선이 뜬다(그동안 시간을 늦춘다), foes: 나오는 적 [종류, 열, y]
type TrainingStep = { no: number; id: string; anchor: 'field' | 'top' | 'shop' | 'go' | 'command'; text: string; aim?: string; after?: string; button?: 'cover' | 'grenade' | 'support'; aims?: number; foes?: readonly (readonly [EnemyType, number, number])[] }
export const TRAINING = {
  supply: 3, // 소총수 두 장에 한 장 여유
  offers: ['sniper', 'rifle', 'blower', 'rifle', 'cook'] as readonly CardKey[], // 소총수만 살 수 있다
  gap: 1.6, // 해낸 뒤 결과를 보고 다음 단계로 가는 초
  holdSec: 0.3, // 시킨 일을 하기 전까지 아군은 쏘지 않는다(적이 먼저 쓰러지지 않게)
  guard: { floor: 0.5, mult: 0.2 }, // 부상 단계 전에는 HP가 이 비율 아래로 내려가지 않고 피해도 줄어든다
  leftHp: 20, // 단계를 마치면 남은 적은 이 HP로 멈춰 서서 아군이 마무리한다
  downSec: 4, // 부상 단계에서 스스로 돌아오기까지. 실제 전투(DOWN.baseSec)보다 짧게 보여 준다
  place: [1, 0] as readonly [number, number], // 놓으라고 짚어 주는 칸 [열, 배치 행]
  mark: { color: 0xffe066, lineW: 5, hz: 1.2 }, // 짚어 주는 칸의 테두리. 실제 시간으로 깜빡여 배속과 상관없다
  steps: [
    { no: 1, id: 'buy', anchor: 'shop', text: '소총수 카드를 눌러 데려오세요' },
    { no: 2, id: 'place', anchor: 'field', text: '병사를 끌어 모래주머니 뒤에 놓으세요' },
    { no: 3, id: 'again', anchor: 'shop', text: '소총수를 한 장 더 데려오세요' },
    { no: 3, id: 'merge', anchor: 'field', text: '' }, // 장수는 rules.trainingText가 RANKS에서 만든다
    { no: 4, id: 'go', anchor: 'go', text: '준비 끝. 교전 시작!' },
    { no: 5, id: 'counter', anchor: 'field', text: '붉은 고리가 뜬 적을 누르세요. 사격이 끊깁니다', aims: 1, foes: [['marksman', 3, 1.8]] },
    { no: 6, id: 'cover', anchor: 'command', text: '여럿이 조준할 때는 전원 엄폐!', button: 'cover', aims: 2, foes: [['marksman', 1, 1.8], ['rpg', 2, 1.5], ['marksman', 3, 1.8]] },
    { no: 7, id: 'grenade', anchor: 'command', text: '적이 뭉쳤습니다. 수류탄을 누르세요', aim: '적이 뭉친 곳을 누르세요', after: '지휘력은 시간이 지나거나 적을 쓰러뜨리면 찹니다', button: 'grenade', foes: [['infantry', 2, 1.4], ['infantry', 1, 1.8], ['infantry', 3, 1.8], ['infantry', 2, 2.3]] },
    { no: 8, id: 'support', anchor: 'command', text: '포병대 지원을 누르세요. 웨이브마다 한 번 채워집니다', aim: '적이 늘어선 열을 누르세요', button: 'support', foes: [['shield', 2, 1.2], ['infantry', 2, 2.3], ['shield', 2, 3.4]] },
    { no: 9, id: 'line', anchor: 'top', text: '적이 방어선에 닿으면 저지선이 터집니다', after: '저지선 한 칸을 썼습니다. 다섯 칸을 다 쓰면 집니다', foes: [['assault', 3, 4.4]] },
    { no: 10, id: 'down', anchor: 'top', text: '쓰러진 병사는 잠시 뒤 스스로 돌아옵니다', after: '같은 웨이브에 또 쓰러지면 더 오래 걸립니다', foes: [['marksman', 3, 1.8]] },
  ] as const satisfies readonly TrainingStep[],
  end: { title: '훈련 끝', text: '이제 위병소를 지켜라.', button: '생활관으로' },
}

export const V2_FX = {
  aim: { color: 0xff5a3c, fill: 0.06, line: 1, lineW: 5, sniperW: 2, alphaFrom: 0.55, alphaTo: 1, ringR: 46, ringFrom: 1.6 }, // ring: 조준하는 적을 두르고 쏠 때까지 조여 든다
  focus: { color: 0xffd54a, r: 44, lineW: 4 },
  pick: { color: 0xffd54a, alpha: 0.18 },
  // 위치 고르기. lane: K9 열 칸, field·range: 수류탄을 던질 수 있는 테두리와 떨어질 범위, timer: 남은 시간 막대(상단 막대 바로 아래)
  aimPick: {
    lane: { inset: 5, fill: 0.07, line: 0.95, lineW: 5 },
    field: { line: 0.55, lineW: 3 },
    range: { fill: 0.16, line: 1, lineW: 5, start: { col: 2, y: 2 } },
    timer: { h: 12, dy: 6, bg: 0x141c26, bgAlpha: 0.85, fontPx: 26, textDy: 28 },
  },
  sandbag: { color: 0x9c8a5e, edge: 0x5d5136, w: 104, h: 26, dy: 4 },
  rubble: { color: 0x6d6a66, edge: 0x3a3836, w: 104, h: 34, dy: 0 },
  // 엄폐물 위의 눈: 온전·반파·파괴마다 [x, y, 폭, 두께](엄폐물 중심 기준 px)
  snowCap: {
    sandbag: [[[-46, -32, 34, 10], [-20, -38, 42, 12], [16, -32, 32, 10]], [[-42, -20, 28, 8], [6, -24, 30, 8]], [[-30, 4, 22, 6], [10, 6, 20, 6]]],
    rubble: [[[-40, -22, 30, 11], [-14, -34, 38, 12], [20, -20, 26, 10]], [[-36, -12, 26, 9], [4, -18, 30, 9]], [[-28, 6, 24, 6], [8, 8, 22, 6]]],
  } as Record<'sandbag' | 'rubble', readonly (readonly (readonly [number, number, number, number])[])[]>,
  bar: { w: 72, h: 5, gap: 22 },
  rebuild: { color: 0x9fe0ff, alpha: 0.7 }, // 공병이 다시 세우는 모래주머니의 진행 막대
  down: { text: '복귀', unit: '초', color: '#ffe9a8', background: '#141c26', padding: { x: 6, y: 3 }, fontPx: 24, dy: -4 },
  suppressed: { color: 0x7fd4ff, w: 18, gap: 26 },
  pinned: { text: '묶임', color: '#ffc46b', fontPx: 22, dy: 14 }, // 기관총조에 사격이 늦춰진 아군
  command: { color: 0xb79cff, fill: 0.07, line: 0.6, lineW: 3, markW: 18, markH: 12, dy: 10, text: '지휘 공백!', textColor: '#d9c8ff' }, // 지휘관의 범위와 빨라진 적
}
