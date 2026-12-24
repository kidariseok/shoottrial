// docs/TECH.md §9 디버그 URL 파라미터 및 헬퍼

export interface DeckItem {
  card: string
  n: number
}

export interface DebugConfig {
  scene: string
  rank?: number
  spec?: 'A' | 'B'
  wave?: number
  unlock?: string
  supply?: number
  deck?: DeckItem[]
  god?: boolean
  seed: number
  speed?: 1 | 2
  fps?: boolean
  safe?: boolean
  uiStep?: string
  coach?: boolean // ?coach=1|0: 첫 전투 말풍선을 늘 켜거나 끈다. 0이면 훈련·병사 소개도 끈다. 없으면 저장을 따른다
  training?: boolean // ?scene=battle&training=1: 훈련을 바로 연다
  step?: number // &step=1~10: 훈련의 그 단계부터(V2-DESIGN §6.7의 번호)
  orders?: string[] // ?orders=ap,he: v2 작전 카드를 처음부터 가진다
  front?: string // ?front=hill: 그 전선에서 싸운다(열리지 않았어도). FRONTS의 id
  held?: number[] // ?held=10,3: 전선마다 막아 낸 웨이브. 보통 저장과 따로 적는 확인용 저장을 쓴다
  elite?: string // ?elite=commando: 저장과 상관없이 그 정예를 데려간다. ?elite=none: 데려가지 않는다
  level?: number // ?level=3: 모든 병과를 그 레벨로 본다
  squad?: string[] // ?squad=rifle,mg: 저장된 출전 편성 대신 쓴다. ?scene=walk&unlock=all&uiStep=squad: 편성 화면을 바로 연다. &uiStep=card:mortar: 그 병사의 소개 카드를 바로 연다. &uiStep=locker|codex|px|board|map: 생활관의 그 창을 연다
}

export function parseDeck(val: string): DeckItem[] {
  if (!val.trim()) return []
  return val.split(',').map((part) => {
    const [card = '', countStr = '1'] = part.split(':')
    const n = parseInt(countStr, 10)
    return {
      card: card.trim(),
      n: Number.isNaN(n) ? 1 : n,
    }
  }).filter((item) => item.card.length > 0)
}

export function createRng(seed: number): () => number {
  let s = seed >>> 0
  return function rand(): number {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function parseDebugParams(search: string): DebugConfig {
  const params = new URLSearchParams(search)
  const scene = params.get('scene') ?? 'battle'
  const seedParam = params.get('seed')
  const seed = seedParam !== null ? parseInt(seedParam, 10) : Date.now()

  const waveParam = params.get('wave')
  const wave = waveParam !== null ? parseInt(waveParam, 10) : undefined

  const unlock = params.get('unlock') ?? undefined

  const supplyParam = params.get('supply')
  const supply = supplyParam !== null ? parseInt(supplyParam, 10) : undefined

  const deckParam = params.get('deck')
  const deck = deckParam !== null ? parseDeck(deckParam) : undefined

  const rankParam = Number(params.get('rank'))
  const rank = Number.isInteger(rankParam) && rankParam >= 1 && rankParam <= 4 ? rankParam : undefined
  const specParam = params.get('spec')
  const spec = specParam === 'A' || specParam === 'B' ? specParam : undefined
  const god = params.get('god') === '1'

  const speedParam = params.get('speed')
  let speed: 1 | 2 | undefined = undefined
  if (speedParam === '2') speed = 2
  else if (speedParam === '1') speed = 1

  const fps = params.get('fps') === '1'
  const safe = params.get('safe') === '1'
  const uiStep = params.get('uiStep') ?? undefined
  const coachParam = params.get('coach')
  const coach = coachParam === null ? undefined : coachParam === '1'
  const training = params.get('training') === '1'
  const stepParam = Number(params.get('step'))
  const step = Number.isInteger(stepParam) && stepParam >= 1 ? stepParam : undefined
  const orders = params.get('orders')?.split(',').filter(Boolean)
  const squad = params.get('squad')?.split(',').map((s) => s.trim()).filter(Boolean)

  const front = params.get('front') ?? undefined
  const elite = params.get('elite') ?? undefined
  const levelParam = Number(params.get('level'))
  const level = Number.isInteger(levelParam) && levelParam >= 1 ? levelParam : undefined
  const held = params.get('held')?.split(',').map((n) => Number(n) || 0)

  return {
    scene,
    front,
    held,
    elite,
    level,
    rank,
    spec,
    wave,
    unlock,
    supply,
    deck,
    god,
    seed: Number.isNaN(seed) ? Date.now() : seed,
    speed,
    fps,
    safe,
    uiStep,
    coach,
    training,
    step,
    orders,
    squad,
  }
}

// 브라우저 런타임용 현재 설정
export const debug: DebugConfig =
  typeof window !== 'undefined'
    ? parseDebugParams(window.location?.search ?? '')
    : { scene: 'battle', seed: 0 }

export const rand = createRng(debug.seed)

export function initDebugOverlays(
  config: DebugConfig = debug,
  getActiveObjects?: () => number
): void {
  if (typeof document === 'undefined') return
  const ui = document.getElementById('ui')
  if (!ui) return

  if (config.safe) {
    const safeEl = document.createElement('div')
    safeEl.className = 'safe-area-overlay'
    ui.appendChild(safeEl)
  }

  if (config.fps) {
    const fpsEl = document.createElement('div')
    fpsEl.className = 'debug-fps'
    fpsEl.textContent = 'FPS: -- | OBJ: 0'
    ui.appendChild(fpsEl)

    let frames = 0
    let lastTime = performance.now()

    function updateFps(now: number) {
      frames++
      if (now - lastTime >= 500) {
        const fps = Math.round((frames * 1000) / (now - lastTime))
        const objCount = getActiveObjects ? getActiveObjects() : 0
        fpsEl.textContent = `FPS: ${fps}\nOBJ: ${objCount}`
        frames = 0
        lastTime = now
      }
      requestAnimationFrame(updateFps)
    }

    requestAnimationFrame(updateFps)
  }
}
