import { ELITE, isElite, CARDS, CARD_KEYS, CHARACTERS, RANKS, RANK_VISUAL, ROOKIE, SPECIALTIES, type CardKey } from '../data'
import { num, stats, unitInfoRows, type LogEvent } from '../rules'
import { josa } from '../goals'
import type { Hud, Phase } from './screens'

const RANK_NAMES: Record<number, string> = {
  1: '이등병',
  2: '일병',
  3: '상병',
  4: '병장',
}

export function getCardName(card: string): string {
  return CARDS[card as CardKey]?.name ?? card
}

export function getCardInitial(card: string): string {
  return CARDS[card as CardKey]?.initial ?? (card.slice(0, 1).toUpperCase() || '?')
}

export function getRankName(rank?: number): string {
  if (rank === undefined) return '—'
  return RANK_NAMES[rank] ?? `${rank}계급`
}

export function getRankBars(rank?: number): number {
  if (rank === undefined || rank < 1) return 1
  return Math.min(4, Math.floor(rank))
}

export function sortSynergies(
  synergies: Hud['synergies']
): { card: string; count: number; on: boolean }[] {
  return [...synergies].sort((a, b) => {
    if (a.on !== b.on) return a.on ? -1 : 1
    if (b.count !== a.count) return b.count - a.count
    return a.card.localeCompare(b.card)
  })
}

// HUD 한 줄에 놓을 칩. 켜진 병과 → 켜진 시너지 → 꺼진 시너지 순. 많아지면 시너지를 머리글자로 줄여 한 줄에 담는다
export const WIDE_CHIPS = 3
export function hudChips(h: Pick<Hud, 'synergies' | 'branches'>): { kind: 'branch' | 'synergy'; on: boolean; icon: string; text: string; title: string }[] {
  const branches = h.branches ?? []
  const wide = branches.length + h.synergies.length <= WIDE_CHIPS
  return [
    ...branches.map((b) => ({ kind: 'branch' as const, on: true, icon: '', text: b.name, title: `병과 연계 ${b.name}: ${b.effect}` })),
    ...sortSynergies(h.synergies).map((s) => {
      const name = getCardName(s.card)
      return { kind: 'synergy' as const, on: s.on, icon: getCardInitial(s.card), text: wide ? `${name} ×${s.count}` : `×${s.count}`, title: `${name} ${s.count}명${s.on ? ', 시너지 켜짐' : ''}` }
    }),
  ]
}

export function canFireSupport(phase: Phase, support?: number): boolean {
  return phase === 'fight' && (support ?? 0) > 0
}

// 평평한 값뿐이라 문자열로 견준다. 필드가 늘어도 고칠 곳이 없다
export function isSameHud(prev: Hud | null, next: Hud): boolean {
  return prev !== null && JSON.stringify(prev) === JSON.stringify(next)
}

export function cloneHud(h: Hud): Hud {
  return structuredClone(h)
}

export const ALL_CARDS = CARD_KEYS

// 도감은 시너지 없는 이등병 기준. 전투 정보창은 배치 상태로 계산한 행을 받는다.
export const getCodexRows = (card: CardKey, level = 1, wave = 1): [string, string][] => unitInfoRows({ card, rank: isElite(card) ? ELITE.rank : 1 }, 1, false, 1, undefined, { level, wave })

export function sanitizeRookieName(raw: string, fallback = '김신병'): string {
  const trimmed = raw.trim().slice(0, 6)
  return trimmed.length > 0 ? trimmed : fallback
}

export function mergeUnlockedCards(
  saveUnlocked: readonly string[],
  rawLocalUnlocked: string | null
): string[] {
  const set = new Set<string>(saveUnlocked)
  if (rawLocalUnlocked) {
    try {
      const parsed: unknown = JSON.parse(rawLocalUnlocked)
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (typeof item === 'string' && item.trim().length > 0) {
            set.add(item)
          }
        }
      }
    } catch {
      // 잘못된 JSON 무시
    }
  }
  return [...set]
}

export function formatBriefingText(template: string, name: string): string {
  const cleanName = sanitizeRookieName(name)
  return template.replace(/\{이름\}/g, cleanName)
}

// ---- T-109 걸어 다니는 생활관 순수 헬퍼(화면·입력 없이 계산만, tests/ui.test.ts) ----

export interface Vec {
  x: number
  y: number
}
export interface Rect {
  x: number
  y: number
  w: number
  h: number
}
export interface Zone {
  id: string
  x: number
  y: number
  r: number
}

// 스틱 시작점에서 현재 손가락까지의 벡터. 길이는 0~1(maxRadius에서 잘림)
export function stickVector(origin: Vec, point: Vec, maxRadius: number): Vec {
  const dx = point.x - origin.x
  const dy = point.y - origin.y
  const len = Math.hypot(dx, dy)
  if (len === 0 || maxRadius <= 0) return { x: 0, y: 0 }
  const k = Math.min(len, maxRadius) / maxRadius / len
  return { x: dx * k, y: dy * k }
}

const overlaps = (p: Vec, radius: number, c: Rect): boolean =>
  p.x + radius > c.x && p.x - radius < c.x + c.w && p.y + radius > c.y && p.y - radius < c.y + c.h

// 한 프레임 이동. 축마다 따로 밀어내서 벽에 비비며 미끄러진다. bounds는 중심이 다닐 수 있는 범위
export function moveStep(
  pos: Vec,
  dir: Vec,
  speed: number,
  dtMs: number,
  colliders: readonly Rect[],
  bounds: Rect,
  radius: number
): Vec {
  const d = (speed * dtMs) / 1000
  const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))
  const blocked = (p: Vec): boolean => colliders.some((c) => overlaps(p, radius, c))
  let next: Vec = { x: clamp(pos.x + dir.x * d, bounds.x, bounds.x + bounds.w), y: pos.y }
  if (blocked(next)) next = { x: pos.x, y: pos.y }
  const ny = clamp(pos.y + dir.y * d, bounds.y, bounds.y + bounds.h)
  if (!blocked({ x: next.x, y: ny })) next = { x: next.x, y: ny }
  return next
}

// 반경 안에 든 구역 중 가장 가까운 것(없으면 null)
export function nearestZone(pos: Vec, zones: readonly Zone[]): Zone | null {
  let best: Zone | null = null
  let bestD = Infinity
  for (const z of zones) {
    const d = Math.hypot(z.x - pos.x, z.y - pos.y)
    if (d <= z.r && d < bestD) {
      best = z
      bestD = d
    }
  }
  return best
}

// 비상등 맥동: 0~max를 주기마다 부드럽게 오간다. 광과민 가드: 주기가 1/3초보다 짧으면 1/3초로 올린다(초당 3회 이상 깜박이지 않는다)
export const MIN_PULSE_MS = 333
export function pulseAlpha(tMs: number, periodMs: number, max: number): number {
  const p = Math.max(MIN_PULSE_MS, periodMs)
  return ((1 - Math.cos((2 * Math.PI * tMs) / p)) / 2) * max
}

// 줄 순환(대사·방송 자막)
export function nextLine(index: number, lines: readonly string[]): number {
  return lines.length === 0 ? 0 : (index + 1) % lines.length
}

// 비상 연출 켜짐 여부. 저장값이 "0"일 때만 끈다(없으면 켬). 기기별 설정이라 세이브 형식과 따로 localStorage에 둔다
export const ALARM_FX_KEY = 'd2_alarm_fx'
export const readAlarmFx = (raw: string | null): boolean => raw !== '0'
export function loadAlarmFx(): boolean {
  try {
    return readAlarmFx(localStorage.getItem(ALARM_FX_KEY))
  } catch {
    return true
  }
}
export function saveAlarmFx(on: boolean): void {
  try {
    localStorage.setItem(ALARM_FX_KEY, on ? '1' : '0')
  } catch {
    // 저장 못 해도 이번 실행에는 영향 없음
  }
}

export function getCharacterName(card: string, rank?: number, name?: string): string {
  const person = CHARACTERS[card as CardKey]
  const base = name || (card === 'rifle' ? ROOKIE.name : person?.name) || getCardName(card)
  return rank === 4 && !isElite(card) ? `${RANK_VISUAL.veteran} ${base}` : base
}

export function getCharacterIntro(card: string): string {
  return CHARACTERS[card as CardKey]?.intro ?? '—'
}

// T-126: 병과 역할 배지·색상 계열·핵심 기능 1줄 요약·추천 활용 안내 (레인 A data.ts 무변경)
export type CardRoleTone = 'dps' | 'ranged' | 'tank' | 'support' | 'blast' | 'heavy'
export interface CardRoleMeta {
  role: string
  tone: CardRoleTone
  summary: string
  tip: string
}

export const CARD_ROLE_META: Record<CardKey, CardRoleMeta> = {
  rifle: {
    role: '딜러',
    tone: 'dps',
    summary: '안정 화력',
    tip: '초반 보병 방어와 빠른 진급(짬) 확보에 적합한 기본 주력 보병.',
  },
  sniper: {
    role: '원거리',
    tone: 'ranged',
    summary: '전열 관통',
    tip: '전장 전체 사거리. 지휘관이 있으면 먼저 노리고, 사선에 선 적을 함께 꿰뚫는다.',
  },
  blower: {
    role: '탱커',
    tone: 'tank',
    summary: '넉백·도발',
    tip: '최전열 메인 탱커. 군견·돌격병을 밀어내어 후열을 보호하고 지뢰 연계 유도.',
  },
  cook: {
    role: '지원',
    tone: 'support',
    summary: '아군 치료',
    tip: '인접 8칸 아군을 지속 치료. 제설병 뒤 배치로 전열 유지력 극대화.',
  },
  miner: {
    role: '함정',
    tone: 'blast',
    summary: '범위 폭발',
    tip: '매 준비 단계 지뢰를 매설해 밀집 보병을 일망타진. 제설병 밀치기와 시너지.',
  },
  chem: {
    role: '제독',
    tone: 'support',
    summary: '가스 제독',
    tip: 'W7 이후 화학탄 가스를 정화해 아군 피해·감속을 막는 필수 카운터.',
  },
  medic: {
    role: '소생',
    tone: 'support',
    summary: '긴급 소생',
    tip: '쓰러진 아군을 소생시켜 전선 붕괴 방지. 취사병과 함께 후열 안정화.',
  },
  mortar: {
    role: '광역',
    tone: 'blast',
    summary: '광역 포격',
    tip: '최소 사거리 2칸 밖 밀집 적군에게 81mm 광역 포격으로 대량 피해.',
  },
  antitank: {
    role: '결전',
    tone: 'heavy',
    summary: '장갑 우선',
    tip: '방패병·강화 군견·장갑차를 먼저 노린다. 병장이 되면 현궁으로 장갑차를 어디서든 맞힌다.',
  },
  signal: {
    role: '버프',
    tone: 'support',
    summary: '공속 버프',
    tip: '인접 아군 공격 간격 단축 + 포병대 지원 강화. 고화력 병과 옆 배치 추천.',
  },
  mg: {
    role: '제압',
    tone: 'dps',
    summary: '방패병도 제압',
    tip: '방패병도 묶는 유일한 총. 쉬지 않고 쏴 적을 멈춰 세운다. 모래주머니 뒤에 두면 좋다.',
  },
  commando: {
    role: '정예',
    tone: 'heavy',
    summary: '섬광탄',
    tip: '조준하는 적이 자주 나오는 줄 가까이에 두면 섬광탄이 스스로 끊어 준다.',
  },
  shingung: {
    role: '정예',
    tone: 'heavy',
    summary: '로켓 격추',
    tip: '어느 줄에 있어도 날아오는 로켓을 떨어뜨린다. 맞지 않을 안쪽에 두면 좋다.',
  },
  k9: {
    role: '정예',
    tone: 'heavy',
    summary: '자동 포격',
    tip: '판 어디든 닿으니 맨 뒷줄에 둔다. 포병대 지원 단추와는 따로 쏜다.',
  },
  ugv: {
    role: '정예',
    tone: 'heavy',
    summary: '최전방 방패',
    tip: '맨 앞줄에 세워 적의 총을 대신 받게 한다. 곁에 공병을 두면 계속 고쳐 준다.',
  },
  heli: {
    role: '정예',
    tone: 'heavy',
    summary: '공격헬기',
    tip: '헬기는 어디서든 부르니 맨 뒷줄에 숨겨 둔다. 적이 두세 줄로 몰릴 때 가장 세다.',
  },
  engineer: {
    role: '수리',
    tone: 'support',
    summary: '엄폐 수리',
    tip: '전투 중에 모래주머니를 고치고 다시 세운다. 폭파조가 오는 웨이브에 가운데 두면 좋다.',
  },
}

const FALLBACK_ROLE_META: CardRoleMeta = {
  role: '병과',
  tone: 'dps',
  summary: '전술 배치',
  tip: '상황에 맞게 전열과 후열을 조합해 전선을 지키세요.',
}

export function getCardRoleMeta(card: string): CardRoleMeta {
  return CARD_ROLE_META[card as CardKey] ?? FALLBACK_ROLE_META
}

// ---- T-131 v2 전투 화면 순수 헬퍼 (tests/ui-v2.test.ts) ----

export type CommandId = 'cover' | 'grenade' | 'support' | 'build'
export interface CommandView {
  label: string
  sub: string // 비용·남은 횟수·지금 할 일
  ready: boolean // false면 흐리게 하고 누를 수 없다
  aiming: boolean
}

// 명령 버튼 한 개가 보여 줄 것. 위치를 고르는 중에는 비용이 모자라도 눌러서 취소할 수 있다
export function commandView(id: CommandId, h: Hud): CommandView {
  const fight = h.phase === 'fight'
  const command = h.command ?? Infinity // 지휘력을 아직 넘기지 않는 전투에서는 비용으로 막지 않는다
  const cost = (n: number | undefined, unit: string): string => (n === undefined ? '' : `${unit} ${n}`)
  switch (id) {
    case 'cover':
      return { label: '전원 엄폐', sub: cost(h.coverCost, '지휘력'), ready: fight && command >= (h.coverCost ?? 0), aiming: false }
    case 'grenade': {
      const aiming = h.aiming === 'grenade'
      return {
        label: aiming ? '취소' : '수류탄',
        sub: aiming ? '던지지 않기' : cost(h.grenadeCost, '지휘력'),
        ready: aiming || (fight && command >= (h.grenadeCost ?? 0)),
        aiming,
      }
    }
    case 'support': {
      const aiming = h.aiming === 'support'
      return {
        label: '포병대 지원',
        sub: aiming ? '열 고르는 중' : `남은 횟수 ${Math.max(0, h.support ?? 0)}`,
        ready: aiming || canFireSupport(h.phase, h.support),
        aiming,
      }
    }
    case 'build': {
      const aiming = h.aiming === 'build'
      return {
        label: aiming ? '취소' : '엄폐물',
        sub: aiming ? '칸을 누르기' : h.buildCost === 0 ? '무료' : cost(h.buildCost, '보급'),
        ready: aiming || (h.phase === 'prep' && h.supply >= (h.buildCost ?? 0)),
        aiming,
      }
    }
  }
}

// 지휘력 막대 옆 한 줄: 지금 전장을 누르면 무슨 일이 생기는지. 알릴 것이 없으면 null
export function commandNote(h: Hud): { text: string; tone: 'aim' | 'ready' | 'wait' } | null {
  if (h.aiming === 'grenade') return { text: '던질 곳을 누르세요', tone: 'aim' }
  if (h.aiming === 'support') return { text: '포격할 열을 누르세요', tone: 'aim' }
  if (h.phase !== 'fight' || h.focusCooldown === undefined) return null
  return h.focusCooldown > 0
    ? { text: `집중 사격 ${Math.ceil(h.focusCooldown)}초 뒤`, tone: 'wait' }
    : { text: '적을 누르면 집중 사격', tone: 'ready' }
}

export const ORDER_TIER_NAMES = { 1: '일반', 2: '희귀', 3: '특급' } as const

// 결과 화면의 "이번 판의 활약" 한 줄. 이긴 판은 남긴 저지선, 진 판은 판 기록에서 실제로 해낸 일만 고른다. 없으면 null
// ponytail: 유닛별 처치는 판 기록에 없다, 전투가 남기게 되면 그것을 먼저 쓴다
const FEAT = { supportKills: 3, heldWaves: 2 } // 이보다 적으면 내세우지 않는다
export function resultHighlight(win: boolean, last: Hud | null, events: readonly LogEvent[] = []): string | null {
  if (win) {
    if (!last) return null
    const left = last.lines.filter(Boolean).length
    return left === last.lines.length ? '저지선을 하나도 잃지 않고 사수' : `저지선 ${left}개를 남기고 사수`
  }
  const hit = Math.max(0, ...events.map((e) => (e.e === 'fire_support' ? e.kills : 0)))
  if (hit >= FEAT.supportKills) return `포병대 지원 한 번으로 적 ${hit}명 격퇴`
  const firstLoss = Math.min(Infinity, ...events.map((e) => (e.e === 'line_lost' ? e.wave : Infinity)))
  const held = events.flatMap((e) => (e.e === 'wave_clear' && e.wave < firstLoss ? [e.wave] : []))
  if (held.length >= FEAT.heldWaves) return `${Math.max(...held)}웨이브까지 저지선을 모두 지킴`
  const top = events.find((e) => e.e === 'merge' && e.rank === RANKS.max)
  if (top?.e === 'merge') return `${getCardName(top.card)} 한 명을 ${getRankName(RANKS.max)}까지 키움`
  // 연계는 켜기만 해서는 활약이 아니다. 그 편성으로 웨이브를 막아 냈을 때만
  const team = events.some((e) => e.e === 'wave_clear') ? sortSynergies(last?.synergies ?? []).find((x) => x.on) : undefined
  return team ? `${getCardName(team.card)} ${team.count}명이 함께 전선을 지킴` : null
}

// 가장 많이 잡은 병사. 조사는 괄호 앞의 이름에 맞춘다
export type Ace = { name: string; card: CardKey; kills: number }
export const aceText = (a: Ace): string => `${a.name}(${getCardName(a.card)})${josa(a.name, '이', '가').slice(a.name.length)} ${a.kills}명을 막아 냈습니다`

// 진 판에서 쓰지 않고 남긴 수단을 알려 준다. 남긴 것이 없으면 돈이 들지 않는 저지를 알려 준다(집중 사격이 없는 전투면 null)
export function resultTip(last: Hud | null): string | null {
  if (!last) return null
  if ((last.support ?? 0) > 0) return `포병대 지원이 ${last.support}회 남아 있었습니다. 적이 한 열에 몰릴 때 쓰세요.`
  if (last.command !== undefined && last.coverCost !== undefined && last.command >= last.coverCost)
    return `지휘력이 ${last.command} 남아 있었습니다. 빨간 조준이 여럿 뜨면 전원 엄폐를 쓰세요. 모래주머니도 보수됩니다.`
  return last.focusCooldown === undefined ? null : '빨간 원이나 선이 뜨면 조준하는 적을 누르세요. 사격이 끊기고 지휘력을 돌려받습니다.'
}

// 이등병의 레벨별 수치(교육 칸). 배율은 전투와 같은 rules.stats가 곱한다
export const levelStats = (card: CardKey, level: number): { atk: number; hp: number } => stats(card, 1, undefined, level)
export const statText = num

export function getShopCardInfoRows(card: CardKey, level = 1, wave = 1): [string, string][] {
  const rows: [string, string][] = [['보급 비용', `${CARDS[card].cost} 보급${isElite(card) ? ' · 판에 한 번' : ''}`], ...getCodexRows(card, level, wave)]
  if (isElite(card)) return rows
  const spec = SPECIALTIES[card]
  return [
    ...rows,
    ['특기 A', `${spec.A.name} — ${spec.A.description}`],
    ['특기 B', `${spec.B.name} — ${spec.B.description}`],
  ]
}

// ---- 전역까지의 성장(V2-DESIGN §6.9): 끝낸 전선 수(0~5)마다의 계급장과 상단 테두리. 생활관 상단·머리 위 이름·관물대가 함께 쓴다 ----
export type RankLook = { bars: number; star: boolean; wreath: boolean; plate: string; edge: string; mark: string }
export const RANK_LOOKS: readonly RankLook[] = [
  { bars: 1, star: false, wreath: false, plate: '#2a3138', edge: '#a3adb6', mark: '#c9d0d6' },
  { bars: 2, star: false, wreath: false, plate: '#33402a', edge: '#9db06a', mark: '#dfe8bd' },
  { bars: 3, star: false, wreath: false, plate: '#24405a', edge: '#86b4dc', mark: '#dcefff' },
  { bars: 4, star: false, wreath: false, plate: '#4a3a16', edge: '#e8c35a', mark: '#ffe9a6' },
  { bars: 4, star: true, wreath: false, plate: '#5a3410', edge: '#ffce5c', mark: '#fff0bd' },
  { bars: 4, star: true, wreath: true, plate: '#1c2f4e', edge: '#ffe08a', mark: '#ffffff' },
]
// 계급장 하나를 48×56 칸에 그릴 네모들 [x, y, 너비, 높이]. 별이 있으면 아래로 내려 자리를 비운다
export function rankBarRects({ bars, star }: RankLook): [number, number, number, number][] {
  const h = star ? 4 : 5, gap = star ? 2 : 3
  const top = (star ? 34 : 28) - (bars * h + (bars - 1) * gap) / 2
  return Array.from({ length: bars }, (_, i) => [star ? 14 : 12, top + i * (h + gap), star ? 20 : 24, h])
}
// 별의 꼭짓점 열 개
export const starPoints = (cx: number, cy: number, r: number): Vec[] =>
  Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const d = i % 2 ? r * 0.45 : r
    return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d }
  })
