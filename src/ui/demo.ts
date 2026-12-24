import { AUTO, Game, Scale } from 'phaser'
import { LAYOUT } from '../data'
import { debug } from '../debug'
import { CAREER, ELITES, MEDAL_KEYS, type EliteId } from '../data-career'
import { proveElite, recordHeld } from '../career'
import { calculateLogicalHeight } from '../device'
import { medalsEarned, type RunFacts } from '../medals'
import { defaultSave, recordWin, type Save } from '../save'
import { frontMapBody } from './front-map'
import { showEnding } from './ending'
import { adoptSave, previewLobby } from './lobby'
import { eliteIcon, medalIcon } from './medal'
import {
  askRevive,
  banner,
  bindBattle,
  cardInfo,
  chooseOrder,
  coach,
  hud,
  result,
  shop,
  type BattleCtl,
  type Hud,
  type Offer,
  type OrderOffer,
} from './screens'
import { WalkScene } from './walk'

const mockCtl: BattleCtl = {
  pause: () => console.log('[BattleCtl] pause()'),
  resume: () => console.log('[BattleCtl] resume()'),
  setSpeed: (s) => console.log('[BattleCtl] setSpeed(%d)', s),
  quit: () => console.log('[BattleCtl] quit()'),
  adReroll: () => console.log('[BattleCtl] adReroll()'),
  adSupply: () => console.log('[BattleCtl] adSupply()'),
  fireSupport: () => console.log('[BattleCtl] fireSupport()'),
  grenade: () => applyDemoHud({ ...currentDemoHud, aiming: currentDemoHud.aiming === 'grenade' ? null : 'grenade' }),
  takeCover: () => applyDemoHud({ ...currentDemoHud, command: Math.max(0, (currentDemoHud.command ?? 0) - (currentDemoHud.coverCost ?? 0)) }),
  buildCover: () => applyDemoHud({ ...currentDemoHud, aiming: currentDemoHud.aiming === 'build' ? null : 'build' }),
}

// 남은 저지선 n개(왼쪽부터 채운다)
const lines = (n: number): boolean[] => Array.from({ length: LAYOUT.cols }, (_, c) => c < n)

let currentDemoHud: Hud = {
  wave: 3,
  waves: 10,
  defcon: 2,
  supply: 2,
  lines: lines(5),
  phase: 'prep',
  prepLeft: 19,
  speed: 1,
  synergies: [
    { card: 'rifle', count: 2, on: true },
    { card: 'blower', count: 1, on: false },
    { card: 'cook', count: 1, on: false },
  ],
  support: 2,
}

let demoTimer: ReturnType<typeof setInterval> | null = null

function applyDemoHud(next: Hud): void {
  currentDemoHud = next
  hud(next)
}

const DEMO_OFFERS: Offer[] = [
  { card: 'rifle', cost: 1 },
  { card: 'sniper', cost: 3 },
  { card: 'blower', cost: 2 },
  { card: 'cook', cost: 2 },
  { card: 'miner', cost: 2 },
]

// ---- T-131 v2 전투 화면: 가짜 값 ----
const V2_HUD: Hud = {
  wave: 6,
  waves: 10,
  defcon: 2,
  supply: 7,
  lines: lines(4),
  phase: 'fight',
  prepLeft: 0,
  speed: 1,
  synergies: [
    { card: 'rifle', count: 4, on: true },
    { card: 'blower', count: 2, on: true },
    { card: 'cook', count: 1, on: false },
  ],
  branches: [{ name: '보병', effect: '소총수·기관총사수 제압량 +20%' }],
  support: 2,
  command: 72,
  focusCooldown: 0,
  coverCost: 25,
  grenadeCost: 60,
  buildCost: 1,
  aiming: null,
  orders: [
    { id: 'ap', name: '철갑탄 지급', tier: 1 },
    { id: 'rapid', name: '속사 훈련', tier: 2 },
  ],
  boss: null,
}

const DEMO_ORDERS: OrderOffer[] = [
  { id: 'fortify', name: '요새화', desc: '엄폐물 HP +70%, 웨이브가 끝나면 완전히 수리된다', style: '요새', tier: 1 },
  { id: 'doctrine', name: '제압 교리', desc: '제압이 50% 빨리 차고, 제압된 적은 피해를 30% 더 받는다', style: '화력전', tier: 2 },
  { id: 'promote', name: '특별 진급', desc: '배치한 아군 1명이 바로 한 계급 오른다', style: '보급', tier: 3 },
]

function demoShop(open: boolean, supply: number): void {
  shop(open, DEMO_OFFERS, supply, (i) => console.log('[shop] onBuy(%d)', i), () => console.log('[shop] onReroll()'), () => console.log('[shop] onGo()'))
}

// uiStep 이름 → 화면. 전장을 가리지 않는지 보려고 데모 조작 바는 띄우지 않는다
const V2_STEPS: Record<string, () => void> = {
  medals: sheet,
  // 정예와 레벨(T-146). 가짜 저장이라 무엇을 눌러도 진짜 저장은 그대로다
  'elite-none': () => previewLobby(GROWN({ elites: [] }), 'squad'),
  'elite-squad': () => previewLobby(GROWN({}), 'squad'),
  'elite-few': () => previewLobby(GROWN({ unlocked: OPENED.slice(0, 4), squad: undefined, elites: ['commando'] }), 'squad'), // 고를 병과가 없어도 정예가 있으면 연다
  'elite-codex': () => previewLobby(GROWN({}), 'codex'),
  'elite-walk': walkDemo,
  'end-lose': () => ended({}, { wave: 5 }, { unlocked: 'mg' }), // 첫 판, 5웨이브 패배
  'end-first': () => ended({ bestWave: 7, unlocked: OPENED }, { wave: 10, win: true, lines: 2, fellBefore: true }), // 예전 저장으로 첫 승리
  'end-clean': () => ended({ bestWave: 7, unlocked: OPENED }, { wave: 10, win: true, lines: 5 }), // 저지선을 하나도 잃지 않았다
  'end-quit': () => ended({ bestWave: 7, unlocked: OPENED }, { wave: 3, lines: 5 }, { gaveUp: true }),
  'end-again': () => ended(OLD_WIN, { wave: 10, win: true, lines: 4 }), // 다시 이긴 판
  'end-none': () => ended({ bestWave: 7, unlocked: OPENED }, { wave: 4 }), // 막아 본 웨이브까지만 막고 졌다
  'end-hill': () => ended({ ...OLD_WIN, held: [10, 2, 0, 0, 0] }, { wave: 6, front: 1 }),
  'map-start': () => map({ bestWave: 5 }),
  map: () => map({ ...OLD_WIN, held: [10, 0, 0, 0, 0] }),
  // 전쟁이 끝나는 날(T-148). -few: 기록이 적은 사람
  ending: () => ending('cast', VETERAN),
  'ending-report': () => ending('report', VETERAN),
  'ending-report-few': () => ending('report', QUICK),
  'ending-card': () => ending('card', VETERAN),
  'ending-card-few': () => ending('card', QUICK),
  'map-far': () => map({ ...OLD_WIN, held: [10, 10, 10, 4, 0], elites: ['commando', 'k9'] }),
  fight: () => v2Fight({}),
  poor: () => v2Fight({ command: 20, focusCooldown: 4, support: 0 }),
  last: () => v2Fight({ lines: [false, false, true, false, false] }), // 마지막 저지선
  aim: () => v2Fight({ aiming: 'grenade' }),
  boss: () => v2Fight({ wave: 10, defcon: 1, boss: { name: '장갑차', ratio: 0.62 } }),
  prep: () => v2Prep({}),
  build: () => v2Prep({ aiming: 'build' }),
  order: () => {
    v2Prep({})
    chooseOrder(DEMO_ORDERS, (id) => {
      const { name, tier } = DEMO_ORDERS.find((o) => o.id === id)!
      applyDemoHud({ ...currentDemoHud, orders: [...(currentDemoHud.orders ?? []), { id, name, tier }] })
    })
  },
  'coach-shop': () => {
    v2Prep({ wave: 1, orders: [], synergies: [] })
    coach({ id: 'buy', text: '카드를 눌러 병사를 데려오세요', anchor: 'shop' })
  },
  'coach-go': () => {
    v2Prep({ wave: 1, orders: [], synergies: [] })
    coach({ id: 'go', text: '배치가 끝나면 교전 시작!', anchor: 'go' })
  },
  'coach-field': () => {
    v2Fight({ wave: 3, orders: [], synergies: [] }) // 조준 예고를 하는 적은 3웨이브에 처음 나온다
    coach({ id: 'counter', text: '빨간 원이나 선이 뜨면 조준하는 적을 누르세요. 사격이 끊깁니다', anchor: 'field' })
  },
  'coach-command': () => {
    v2Fight({ wave: 5, orders: [] })
    coach({ id: 'cover', text: '빨간 조준이 여럿 뜨면 전원 엄폐! 서 있는 모래주머니도 보수됩니다', anchor: 'command' })
  },
  'coach-build': () => {
    v2Prep({ wave: 2, orders: [], synergies: [] })
    coach({ id: 'build', text: '세운 모래주머니는 부서져도 웨이브가 끝나면 절반 복구됩니다', anchor: 'field' })
  },
  lose: () => {
    v2Fight({ wave: 7, lines: lines(0), defcon: 1, phase: 'settle' })
    result({ win: false, wave: 7, kills: 96 }, () => console.log('[result] onAgain()'), () => console.log('[result] onLobby()'))
  },
  // 값이 계속 바뀌는 화면: 누르는 도중에 버튼이 바뀌거나 글자가 밀리지 않는지 본다
  tick: () => {
    v2Fight({ command: 0, boss: { name: '장갑차', ratio: 1 } })
    let t = 0
    demoTimer = setInterval(() => {
      t += 1
      applyDemoHud({
        ...currentDemoHud,
        command: Math.min(100, (currentDemoHud.command ?? 0) + 1),
        focusCooldown: Math.max(0, 5 - (Math.floor(t / 10) % 8)),
        boss: { name: '장갑차', ratio: 1 - (t % 200) / 200 },
      })
    }, 100)
  },
}

// 판이 끝난 화면(T-143). 전투가 하는 순서 그대로 계산해서 넘긴다. before: 이 판 전의 저장
function ended(before: Partial<Save>, run: Partial<RunFacts> & { wave: number }, more: { gaveUp?: boolean; unlocked?: string } = {}): void {
  const base: Save = { ...defaultSave(), firstRun: false, training: 'done', ...before }
  const f: RunFacts = { front: 0, win: false, held: run.wave - 1, lines: 0, squad: ['rifle', 'mg', 'sniper'], fellBefore: false, counters: 0, armor: 0, events: [], ...run }
  if (f.win) f.held = CAREER.waves
  adoptSave(base)
  v2Fight({ wave: run.wave, lines: lines(f.lines), defcon: 1, phase: 'settle' })
  const { save, gain } = recordHeld(base, f.front, f.held)
  const proof = f.win ? proveElite(save, f.front, f.lines) : null
  const after = proof ? recordWin(proof.save, f.lines, f.squad) : save
  result(
    { win: f.win, wave: run.wave, kills: 14 * run.wave, ...more, ace: { name: '문기관', card: 'mg', kills: 5 * run.wave }, career: { front: f.front, gain, medals: medalsEarned(after, f), elite: proof?.elite ?? null } },
    () => console.log('[result] onAgain()'),
    () => console.log('[result] onLobby()'),
  )
}

const VETERAN: Partial<Save> = { held: [10, 10, 10, 10, 10], runs: 87, wins: 41, wonWith: ['rifle', 'mg', 'cook', 'medic', 'signal', 'sniper', 'blower', 'mortar', 'antitank', 'engineer'], elites: ELITES.map((e) => e.id), medals: Object.fromEntries(MEDAL_KEYS.map((id) => [id, 0])) }
const QUICK: Partial<Save> = { held: [10, 10, 10, 10, 10], runs: 6, wins: 5, medals: { gate: 800, hill: 600, bridge: 400, fence: 200, buffer: 0, first: 950 } }
function ending(from: 'cast' | 'report' | 'card', over: Partial<Save>): void {
  const save: Save = { ...defaultSave(), firstRun: false, training: 'done', ...over }
  adoptSave(save)
  showEnding(save, () => console.log('[ending] done()'), undefined, from)
}

// 생활관의 창과 같은 틀에 지도를 넣는다
function map(before: Partial<Save>): void {
  document.querySelector('.demo-map')?.remove()
  const wrap = document.createElement('div')
  wrap.className = 'ui-lobby-overlay mode-panel demo-map'
  const card = document.createElement('div')
  card.className = 'lobby-panel-card'
  card.append(frontMapBody({ ...defaultSave(), ...before }, (i) => console.log('[front-map] pick(%d)', i)))
  wrap.append(card)
  document.getElementById('ui')?.append(wrap)
}

// 생활관은 Phaser 화면이라 견본에서도 게임을 하나 띄운다. 진짜 저장에는 아무것도 적지 않는다
function walkDemo(): void {
  previewLobby(GROWN({}))
  document.querySelector('.ui-demo-backdrop')?.remove()
  const height = calculateLogicalHeight()
  new Game({ type: AUTO, parent: 'game', pixelArt: true, backgroundColor: '#0b0d12', scale: { mode: Scale.FIT, autoCenter: Scale.CENTER_BOTH, width: 720, height }, scene: [WalkScene] })
}

const GROWN = (over: Partial<Save>): Save => ({
  ...defaultSave(), firstRun: false, training: 'done', runs: 40, bestWave: 10, wins: 6, bestLines: 5, held: [10, 10, 10, 4, 0], merit: 150,
  unlocked: ['rifle', 'blower', 'sniper', 'mg', 'antitank', 'cook', 'engineer', 'chem', 'medic', 'signal', 'miner'], squad: ['rifle', 'sniper', 'blower', 'mg', 'antitank', 'cook'],
  met: ['rifle', 'blower', 'sniper', 'mg', 'antitank', 'cook', 'engineer', 'chem', 'medic', 'signal'], levels: { rifle: 5, mg: 4, sniper: 3, cook: 2 },
  medals: { gate: 800, hill: 600, bridge: 400, first: 950, intact: 800 }, elites: ['commando', 'shingung', 'k9', 'ugv', 'heli'], wonWith: ['rifle', 'sniper', 'blower', 'mg', 'cook', 'antitank'], ...over,
})
const OPENED = ['rifle', 'blower', 'sniper', 'mg', 'antitank', 'cook']
const OLD_WIN: Partial<Save> = { unlocked: OPENED, bestWave: 10, wins: 1, bestLines: 5, wonWith: ['rifle'], medals: { gate: 800, first: 950 }, elites: ['commando'], held: [10, 0, 0, 0, 0] }

// 훈장 14개와 정예 5종을 받은 것·못 받은 것, 세 크기로 한 화면에 모은다(?scene=ui&uiStep=medals)
function sheet(): void {
  const root = document.getElementById('ui')
  if (!root) return
  const box = document.createElement('div')
  box.className = 'demo-medals'
  const row = (px: number, nodes: HTMLElement[]): void => {
    const line = document.createElement('div')
    for (const n of nodes) n.style.width = `${px}px`
    line.append(...nodes)
    box.append(line)
  }
  row(160, MEDAL_KEYS.map((id) => medalIcon(id)))
  row(48, MEDAL_KEYS.map((id) => medalIcon(id)))
  row(72, MEDAL_KEYS.map((id) => medalIcon(id, false)))
  const ids = ELITES.map((e): EliteId => e.id)
  row(96, [...ids.map((id) => eliteIcon(id)), ...ids.map((id) => eliteIcon(id, false))])
  root.append(box)
}

function v2Fight(over: Partial<Hud>): void {
  demoShop(false, 7)
  applyDemoHud({ ...V2_HUD, ...over })
}

function v2Prep(over: Partial<Hud>): void {
  applyDemoHud({ ...V2_HUD, phase: 'prep', prepLeft: 24, ...over })
  demoShop(true, 7)
}

function hideAllModals(): void {
  cardInfo(null)
  chooseOrder(null)
  coach(null)
  if (typeof document === 'undefined') return
  const modals = document.querySelectorAll('.ui-modal-backdrop')
  modals.forEach((el) => el.classList.add('hidden'))
}

function stopDemoCycle(): void {
  if (demoTimer !== null) {
    clearInterval(demoTimer)
    demoTimer = null
  }
}

function ensureDemoControls(): void {
  if (typeof document === 'undefined') return
  const uiRoot = document.getElementById('ui')
  if (!uiRoot || uiRoot.querySelector('.ui-demo-controls')) return

  const bar = document.createElement('div')
  bar.className = 'ui-demo-controls'

  const supportToggleBtn = document.createElement('button')
  supportToggleBtn.type = 'button'
  supportToggleBtn.className = 'mil-btn demo-support-toggle-btn'
  supportToggleBtn.textContent = '포병대 지원 켜짐/꺼짐'
  supportToggleBtn.addEventListener('click', () => {
    stopDemoCycle()
    const isCurrentlyOn =
      currentDemoHud.phase === 'fight' && (currentDemoHud.support ?? 0) > 0
    if (isCurrentlyOn) {
      applyDemoHud({
        ...currentDemoHud,
        phase: 'fight',
        support: 0,
      })
    } else {
      applyDemoHud({
        ...currentDemoHud,
        phase: 'fight',
        prepLeft: 0,
        support: 2,
      })
    }
  })

  const defconBtn = document.createElement('button')
  defconBtn.type = 'button'
  defconBtn.className = 'mil-btn demo-defcon-banner-btn'
  defconBtn.textContent = '데프콘 1 배너'
  defconBtn.addEventListener('click', () => {
    stopDemoCycle()
    hideAllModals()
    applyDemoHud({
      ...currentDemoHud,
      wave: Math.max(7, currentDemoHud.wave),
      defcon: 1,
      phase: 'fight',
      prepLeft: 0,
      support: currentDemoHud.support ?? 2,
    })
    banner('데프콘 1 발령 — 전 장병 실탄 지급!', 'defcon')
  })

  bar.append(supportToggleBtn, defconBtn)
  uiRoot.appendChild(bar)
}

function runStep(stepName: string): void {
  hideAllModals()
  bindBattle(mockCtl)
  const v2 = V2_STEPS[stepName]
  if (v2) return v2()
  ensureDemoControls()

  switch (stepName) {
    case 'hud': {
      applyDemoHud({
        wave: 7,
        waves: 10,
        defcon: 1,
        supply: 5,
        lines: lines(5),
        phase: 'fight',
        prepLeft: 0,
        speed: 1,
        synergies: [
          { card: 'rifle', count: 2, on: true },
          { card: 'blower', count: 1, on: false },
          { card: 'cook', count: 1, on: false },
        ],
        support: 2,
      })
      shop(
        true,
        DEMO_OFFERS,
        5,
        (i) => console.log('[shop] onBuy(%d)', i),
        () => console.log('[shop] onReroll()'),
        () => console.log('[shop] onGo()')
      )
      banner('데프콘 1 발령 — 전 장병 실탄 지급!', 'defcon')
      break
    }

    case 'card': {
      applyDemoHud({
        wave: 7,
        waves: 10,
        defcon: 1,
        supply: 5,
        lines: lines(3),
        phase: 'fight',
        prepLeft: 0,
        speed: 2,
        synergies: [
          { card: 'rifle', count: 4, on: true },
          { card: 'blower', count: 2, on: true },
          { card: 'sniper', count: 1, on: false },
        ],
        support: 2,
      })
      shop(
        false,
        DEMO_OFFERS,
        5,
        (i) => console.log('[shop] onBuy(%d)', i),
        () => console.log('[shop] onReroll()'),
        () => console.log('[shop] onGo()')
      )
      cardInfo('rifle', 3)
      banner('데프콘 1 발령 — 전 장병 실탄 지급!', 'defcon')
      break
    }

    case 'pause': {
      applyDemoHud({
        wave: 5,
        waves: 10,
        defcon: 2,
        supply: 4,
        lines: lines(4),
        phase: 'fight',
        prepLeft: 0,
        speed: 1,
        synergies: [
          { card: 'rifle', count: 2, on: true },
          { card: 'sniper', count: 2, on: true },
        ],
        support: 1,
      })
      shop(
        false,
        DEMO_OFFERS,
        4,
        (i) => console.log('[shop] onBuy(%d)', i),
        () => console.log('[shop] onReroll()'),
        () => console.log('[shop] onGo()')
      )
      banner('경고: 대규모 적 접근!', 'flag')
      const pauseBtn = document.querySelector<HTMLButtonElement>('.hud-pause-btn')
      pauseBtn?.click()
      break
    }

    case 'revive': {
      applyDemoHud({
        wave: 8,
        waves: 10,
        defcon: 1,
        supply: 1,
        lines: lines(0),
        phase: 'fight',
        prepLeft: 0,
        speed: 1,
        synergies: [{ card: 'rifle', count: 2, on: true }],
        support: 0,
      })
      shop(
        false,
        DEMO_OFFERS,
        1,
        (i) => console.log('[shop] onBuy(%d)', i),
        () => console.log('[shop] onReroll()'),
        () => console.log('[shop] onGo()')
      )
      askRevive(
        () => console.log('[askRevive] onYes()'),
        () => console.log('[askRevive] onNo()')
      )
      break
    }

    case 'result': {
      applyDemoHud({
        wave: 10,
        waves: 10,
        defcon: 1,
        supply: 8,
        lines: lines(3),
        phase: 'settle',
        prepLeft: 0,
        speed: 1,
        synergies: [
          { card: 'rifle', count: 4, on: true },
          { card: 'cook', count: 2, on: true },
        ],
        support: 0,
      })
      shop(
        false,
        DEMO_OFFERS,
        8,
        (i) => console.log('[shop] onBuy(%d)', i),
        () => console.log('[shop] onReroll()'),
        () => console.log('[shop] onGo()')
      )
      result(
        { win: true, wave: 10, kills: 142, unlocked: 'miner' },
        () => console.log('[result] onAgain()'),
        () => console.log('[result] onLobby()')
      )
      break
    }
  }
}

export function startUiDemo(): void {
  if (typeof document !== 'undefined') {
    const gameEl = document.getElementById('game')
    if (gameEl) {
      const bg = document.createElement('div')
      bg.className = 'ui-demo-backdrop'
      gameEl.appendChild(bg)
    }
  }

  const steps = ['hud', 'card', 'pause', 'revive', 'result'] as const
  if (debug.uiStep && (debug.uiStep in V2_STEPS || steps.includes(debug.uiStep as (typeof steps)[number]))) {
    runStep(debug.uiStep)
    return
  }

  let idx = 0
  runStep(steps[idx]!)
  demoTimer = setInterval(() => {
    idx = (idx + 1) % steps.length
    runStep(steps[idx]!)
  }, 3000)
}
