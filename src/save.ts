// docs/TECH.md §5 세이브
import { loadRuns } from './battle/persist'
import { ROOKIE } from './data'
import { debug } from './debug'
import { prefsGet, prefsSet } from './platform'
import type { PlayRun } from './rules'

export type Save = {
  v: 1
  name: string                 // 신병 이름
  unlocked: string[]           // 해금된 카드 id
  bestWave: number
  runs: number
  firstRun: boolean            // 이름 화면을 띄울지에만 쓴다
  squad?: string[]             // 지난 출전 편성 카드 id. 없으면 고른 적이 없다
  seen?: string[]              // 안내한 적 종류. 없으면 아무도 안내하지 않았다
  met?: string[]               // 소개한 병사 카드 id. 없으면 아무도 소개하지 않았다
  training?: Training          // 훈련(V2-DESIGN §6.7). 없으면 아직 권하지도 않았다
  wins?: number                // 10웨이브를 막아 낸 횟수. 없으면 0
  bestLines?: number           // 이긴 판에서 남긴 저지선의 최고치
  wonWith?: string[]           // 이긴 판에 데려간 병과 카드 id
  // ---- 전역까지의 성장(V2-DESIGN §6.9). 읽을 때는 career.ts의 함수를 쓴다 ----
  held?: number[]              // 전선마다 막아 낸 웨이브의 최고치(FRONTS 순서). 없으면 bestWave·wins에서 계산한다
  front?: number               // 고른 전선. 없으면 갈 수 있는 가장 먼 곳
  merit?: number               // 쓸 수 있는 유공
  levels?: Record<string, number> // 병과 레벨. 없으면 1
  medals?: Record<string, number> // 받은 훈장 → 받은 날의 남은 날수
  badge?: string               // 호칭으로 단 훈장 id
  elites?: string[]            // 증명해서 얻은 정예 병과 id
  elite?: string               // 이번에 데려갈 정예. 없으면 고른 적이 없다, ''이면 데려가지 않는다
  owned?: string[]             // 관물대에 놓을 수 있는 물건 id
  locker?: Record<string, string> // 관물대 자리 → 놓은 훈장이나 물건 id
  heard?: string[]             // 들은 이야기 id
  discharged?: number          // 전역한 횟수
  dischargedAt?: number        // 처음 전역한 때(ms). 전역증에 적는다
  settings: { bgm: boolean; sfx: boolean; haptic: boolean; dmgNumbers: boolean }
}

// offered: 권하기만 했다, skipped: 건너뛰었다(첫 전투에서 말풍선을 띄운다), done: 훈련이나 첫 전투 말풍선으로 배웠다
const TRAINING = ['offered', 'skipped', 'done'] as const
export type Training = (typeof TRAINING)[number]

// ?held= 로 연 화면은 보통 저장을 건드리지 않는다. 값마다 따로 적어, 앞서 본 값이 남아 보이지 않는다
export const SAVE_KEY = debug.held ? `d2_save_held_${debug.held.join('_')}` : 'd2_save_v1'
const INITIAL_UNLOCKED = ['rifle', 'blower', 'sniper'] as const

export function defaultSave(): Save {
  return {
    v: 1,
    name: ROOKIE.name,
    unlocked: [...INITIAL_UNLOCKED],
    bestWave: 0,
    runs: 0,
    firstRun: true,
    settings: {
      bgm: true,
      sfx: true,
      haptic: true,
      dmgNumbers: true,
    },
  }
}

function log(event: string): void {
  console.warn(event)
}

function isValidSave(obj: unknown): obj is Save {
  if (!obj || typeof obj !== 'object') return false
  const s = obj as Record<string, unknown>
  if (s.v !== 1) return false
  if (typeof s.name !== 'string') return false
  if (!Array.isArray(s.unlocked) || !s.unlocked.every((x) => typeof x === 'string')) return false
  if (typeof s.bestWave !== 'number' || !Number.isFinite(s.bestWave)) return false
  if (typeof s.runs !== 'number' || !Number.isFinite(s.runs)) return false
  if (typeof s.firstRun !== 'boolean') return false
  if (!s.settings || typeof s.settings !== 'object') return false
  const st = s.settings as Record<string, unknown>
  return (
    typeof st.bgm === 'boolean' &&
    typeof st.sfx === 'boolean' &&
    typeof st.haptic === 'boolean' &&
    typeof st.dmgNumbers === 'boolean'
  )
}

// 편성·안내한 적·소개한 병사는 틀려도 저장 전체를 버리지 않는다. 그 값만 없던 것으로 읽는다
function readList<K extends 'squad' | 'seen' | 'met' | 'wonWith' | 'elites' | 'owned' | 'heard'>(key: K, raw: unknown): Pick<Save, K> | object {
  return Array.isArray(raw) && raw.every((x) => typeof x === 'string') ? { [key]: [...raw] } : {}
}

const readCount = (key: 'wins' | 'bestLines' | 'front' | 'merit' | 'discharged' | 'dischargedAt', raw: unknown): Partial<Save> =>
  isCount(raw) ? { [key]: raw } : {}

const isCount = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0
// 값이 하나라도 틀리면 그 칸만 버린다
function readMap<K extends 'levels' | 'medals' | 'locker'>(key: K, raw: unknown, ok: (x: unknown) => boolean): Partial<Save> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  return { [key]: Object.fromEntries(Object.entries(raw).filter(([, v]) => ok(v))) }
}
const readHeld = (raw: unknown): Partial<Save> => (Array.isArray(raw) && raw.every(isCount) ? { held: [...raw] } : {})

export function parseSave(raw: string): Save {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isValidSave(parsed)) {
      log('save_corrupt')
      return defaultSave()
    }
    return {
      v: 1,
      name: parsed.name,
      unlocked: [...parsed.unlocked],
      bestWave: parsed.bestWave,
      runs: parsed.runs,
      firstRun: parsed.firstRun,
      ...readList('squad', parsed.squad),
      ...readList('seen', parsed.seen),
      ...readList('met', parsed.met),
      ...readCount('wins', parsed.wins),
      ...readCount('bestLines', parsed.bestLines),
      ...readList('wonWith', parsed.wonWith),
      ...readHeld(parsed.held),
      ...readCount('front', parsed.front),
      ...readCount('merit', parsed.merit),
      ...readMap('levels', parsed.levels, isCount),
      ...readMap('medals', parsed.medals, isCount),
      ...(typeof parsed.badge === 'string' ? { badge: parsed.badge } : {}),
      ...readList('elites', parsed.elites),
      ...(typeof parsed.elite === 'string' ? { elite: parsed.elite } : {}),
      ...readList('owned', parsed.owned),
      ...readMap('locker', parsed.locker, (x) => typeof x === 'string'),
      ...readList('heard', parsed.heard),
      ...readCount('discharged', parsed.discharged),
      ...readCount('dischargedAt', parsed.dischargedAt),
      ...(TRAINING.some((t) => t === parsed.training) ? { training: parsed.training } : {}),
      settings: { ...parsed.settings },
    }
  } catch {
    log('save_corrupt')
    return defaultSave()
  }
}

// 아직 끝나지 않은 쓰기. 읽기는 이것을 기다려야 방금 저장한 값을 본다
let writing: Promise<unknown> = Promise.resolve()

export async function load(): Promise<Save> {
  await writing
  return read()
}

async function read(): Promise<Save> {
  const raw = await prefsGet(SAVE_KEY)
  if (raw === null || raw === '') {
    return debug.held ? { ...defaultSave(), firstRun: false, training: 'done', bestWave: Math.min(10, (debug.held[0] ?? 0) + 1), runs: 1, held: debug.held } : defaultSave()
  }
  return fillWins(parseSave(raw), loadRuns())
}

// 아직 끝나지 않은 patchSave들. 그 사이에 부른 save()의 값에는 이 변경이 들어 있을 수 없다
const patching = new Set<(s: Save) => Save>()

// 앞선 쓰기 뒤에 줄을 선다. 값은 부른 순간의 것이고, 끝나지 않은 patchSave의 변경을 얹어 적는다
export function save(data: Save): Promise<void> {
  const text = JSON.stringify([...patching].reduce((s, change) => change(s), data))
  const done = writing.then(() => prefsSet(SAVE_KEY, text))
  writing = done.catch(() => {})
  return done
}

// 저장된 값을 읽어 고쳐 쓴다. 앞선 쓰기가 끝난 뒤에 읽고, 다음 읽기는 이 쓰기를 기다린다
export function patchSave(change: (s: Save) => Save): Promise<Save> {
  patching.add(change)
  const done = writing.then(async () => {
    const next = change(await read())
    await prefsSet(SAVE_KEY, JSON.stringify(next))
    return next
  }).finally(() => patching.delete(change))
  writing = done.catch(() => {})
  return done
}

// 훈련을 권할까: 이름 화면을 지났는데 훈련 기록이 없는 저장(이미 플레이한 폰, 훈련 도중에 앱을 끈 사람)
export const offersTraining = (s: Save): boolean => !s.firstRun && s.training === undefined

// 훈련에서 나온다. 한 번 배운 사람이 다시 하다가 나가도 배운 것으로 둔다
export const leaveTraining = (s: Save, done: boolean): Save => ({ ...s, training: done || s.training === 'done' ? 'done' : 'skipped' })

// 승리 수를 세기 전의 저장(wins 없음)은 남아 있는 판 기록에서 채운다. 이미 이긴 사람에게 첫 승리를 다시 시키지 않는다
export function fillWins(s: Save, runs: readonly PlayRun[]): Save {
  const won = runs.filter((r) => r.result === 'win')
  if (s.wins !== undefined || won.length === 0) return s
  return won.reduce((a: Save, r) => recordWin(a,
    r.events.reduce((n, e) => (e.e === 'wave_clear' && e.wave === r.wave ? (e.lines ?? 0) : n), 0),
    r.events.flatMap((e) => (e.e === 'card_buy' ? [e.card] : [])), // 산 카드는 모두 편성에 있던 병과다
  ), s)
}

// 이긴 판을 적는다. left: 남긴 저지선 수, squad: 데려간 병과
export const recordWin = (s: Save, left: number, squad: readonly string[]): Save => ({
  ...s,
  wins: (s.wins ?? 0) + 1,
  bestLines: Math.max(s.bestLines ?? 0, left),
  wonWith: [...new Set([...(s.wonWith ?? []), ...squad])],
})
