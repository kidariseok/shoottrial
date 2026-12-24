// docs/TECH.md §8 레인 A·B 경계 고정 시그니처
import { watchAd } from '../ads'
import { fetchAvailableAssets } from '../assets'
import { playSfx } from '../audio'
import { hapticImpact, hapticNotification, hasAds, isNative } from '../platform'
import { isElite, CARDS, ENEMIES, CARD_KEYS, ECONOMY, ORDERS, REWARD, SPECIALTIES, TRAINING, type CardKey, type EliteKey } from '../data'
import {
  ORDER_TIER_NAMES,
  cloneHud,
  commandNote,
  commandView,
  getCardInitial,
  getCardName,
  getCardRoleMeta,
  getCharacterName,
  getCharacterIntro,
  getRankBars,
  getRankName,
  isSameHud,
  aceText,
  resultHighlight,
  resultTip,
  hudChips,
  type CommandId,
  type CommandView,
} from './helpers'
import { trainable, type Growth } from './growth'
import { soldierSheet } from './soldier-card'
import { loadRuns } from '../battle/persist'
import { debug } from '../debug'
import { recordWin, type Save } from '../save'
import { betterText, daySpan, goalLabel, lossText, momentsOf, nextGoal, placeOf, reachedOf, recordText, stillText, waveAdvice, worstWave, type Moment } from '../goals'
import { squadPool } from '../squad'
import { afterBattle, cardLevel, closeEliteStage, closePanel, getLobbySave, showLobby, squadUnlocked } from './lobby'
import './battle-v2.css'
import './barracks.css'
import './career.css'
import './elite.css'
import { dDay, proveElite, recordHeld, servedRatio, type Gain } from '../career'
import { CAREER, CAREER_RANKS, ELITES, FRONTS, MEDALS, type EliteId, type MedalId } from '../data-career'
import { stageOf } from '../stages'
import { eliteAt } from './elite'
import { eliteFigure, elitePortrait, medalIcon } from './medal'
import { endingBack, endingFirst } from './ending'
import { frontScene } from './front-map'

// T-110: 카드 그림이 실제로 있는 키(assets/index.json). 없으면 글자 상자로 폴백한다
// ponytail: 첫 상점이 열리기 전에 목록이 안 왔으면 그 판 첫 상점만 그림 없이 열린다, 그 뒤 렌더부터 적용
let artKeys = new Set<string>()
if (typeof window !== 'undefined') void fetchAvailableAssets().then((list) => (artKeys = new Set(list)))

export type Phase = 'prep' | 'fight' | 'settle'
export type Hud = {
  wave: number
  waves: number
  defcon: 2 | 1
  supply: number
  lines: boolean[] // 열마다 저지선이 남았는가(왼쪽부터). 모두 쓰면 함락
  phase: Phase
  prepLeft: number
  speed: 1 | 2
  synergies: { card: string; count: number; on: boolean }[]
  branches?: { name: string; effect: string }[] // 켜진 병과 연계
  support?: number
  // ---- v2 (docs/V2-DESIGN.md §4·§5). 전부 선택 필드라 넘기지 않으면 예전 화면 그대로다 ----
  command?: number // 지휘력 0~100(정수)
  focusCooldown?: number // 집중 사격 남은 초(올림). 0이면 쓸 수 있다
  grenadeCost?: number
  coverCost?: number // 전원 엄폐 비용
  buildCost?: number // 엄폐물 세우기 보급 비용(준비 단계)
  aiming?: 'support' | 'grenade' | 'build' | null // 위치를 고르는 중인 명령
  orders?: { id: string; name: string; tier: 1 | 2 | 3 }[] // 이번 판에 고른 작전 카드
  boss?: { name: string; ratio: number } | null // 살아 있는 보스 체력 0~1
  bosses?: { name: string; col: number; hp: number; maxHp: number }[] // 살아 있는 전차·장갑차마다 하나. col은 0부터. 없으면 boss로 그린다
  training?: { no: number; of: number } // 훈련 중이면 웨이브 대신 몇 번째인지 보여 준다
}
export type Offer = { card: string; cost: number; up?: number } | null // up: 사서 겹치면 오르는 계급

let currentCtl: BattleCtl | null = null
let lastHud: Hud | null = null
let currentSpeed: 1 | 2 = 1
let baseDangerTriggered = false
let bannerTimer: ReturnType<typeof setTimeout> | null = null
let defconFlashTimer: ReturnType<typeof setTimeout> | null = null
// 하단 판(.ui-shop) 하나를 준비 단계에는 상점, 전투 중에는 명령 바로 쓴다. main.ts가 이 판의 높이만큼 전장을 올린다
let dockMode: 'shop' | 'command' | 'closed' = 'closed'
let shopOpen = false
let fighting = false
let chipKey = '' // 시너지·작전 카드 칩을 마지막으로 그린 값
let coachStep: CoachStep | null = null
let orderPick: ((id: string) => void) | undefined

function triggerHaptic(action: () => Promise<void>): void {
  if (getLobbySave().settings.haptic) {
    void action()
  }
}

function emitShopVisibility(open: boolean): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return
  if (typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent('d2:shop-visibility', { detail: { open } }))
  }
}

function isKnownCardKey(card: string): card is CardKey {
  return Object.prototype.hasOwnProperty.call(CARDS, card)
}

// 특기가 있는 병과(보통 12종)의 두 특기
const specialty = (card: string) => (isKnownCardKey(card) && !isElite(card) ? SPECIALTIES[card] : null)

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

// 이름과 비용을 두 줄로 보여 주는 명령 버튼. 만든 뒤에는 글자와 상태만 바꾼다(누르는 도중에 버튼이 바뀌지 않게)
type CommandButton = { btn: HTMLButtonElement; label: HTMLElement; sub: HTMLElement }
function commandButton(className: string, icon: CommandId | null, run: () => void): CommandButton {
  const btn = el('button', `mil-btn ${className}`)
  btn.type = 'button'
  if (icon) btn.append(el('span', `cmd-icon ${icon}`))
  const text = el('span', 'cmd-text')
  const label = el('span', 'cmd-label')
  const sub = el('span', 'cmd-sub')
  text.append(label, sub)
  btn.append(text)
  btn.addEventListener('click', () => {
    if (btn.disabled) return
    triggerHaptic(() => hapticImpact('medium'))
    run()
  })
  return { btn, label, sub }
}

function paintCommand(b: CommandButton, v: CommandView): void {
  b.label.textContent = v.label
  b.sub.textContent = v.sub
  b.btn.disabled = !v.ready
  b.btn.classList.toggle('aiming', v.aiming)
}

interface UiRefs {
  root: HTMLElement
  hudEl: HTMLElement
  pauseBtn: HTMLButtonElement
  waveBox: HTMLElement
  defconBadge: HTMLElement
  supplyVal: HTMLElement
  linesPill: HTMLElement
  prepPill: HTMLElement
  supplyAdBtn: HTMLButtonElement
  speedBtn: HTMLButtonElement
  infoRow: HTMLElement
  bossEl: HTMLElement
  bossName: HTMLElement
  bossFill: HTMLElement
  bossVal: HTMLElement
  bossTrack: HTMLElement
  bossList: HTMLElement
  synergyRail: HTMLElement
  ordersEl: HTMLElement
  orderTip: HTMLElement
  statusEl: HTMLElement
  gaugeEl: HTMLElement
  gaugeFill: HTMLElement
  coverTick: HTMLElement
  grenadeTick: HTMLElement
  gaugeVal: HTMLElement
  noteEl: HTMLElement
  commands: Record<CommandId, CommandButton>
  shopEl: HTMLElement
  shopSupplyBadge: HTMLElement
  shopCards: HTMLElement
  rerollBtn: HTMLButtonElement
  freeRerollBtn: HTMLButtonElement
  goBtn: HTMLButtonElement
  specialtyBackdrop: HTMLElement
  orderBackdrop: HTMLElement
  cardInfoBackdrop: HTMLElement
  coachEl: HTMLElement
  skipBtn: HTMLButtonElement
  guideEl: HTMLElement
  bannerEl: HTMLElement
  defconFlashEl: HTMLElement
  pauseBackdrop: HTMLElement
  reviveBackdrop: HTMLElement
  resultBackdrop: HTMLElement
  exitBackdrop: HTMLElement
}

let refs: UiRefs | null = null

function getUiRoot(): HTMLElement | null {
  if (typeof document === 'undefined') return null
  return document.getElementById('ui')
}

function ensureRefs(): UiRefs | null {
  const root = getUiRoot()
  if (!root) return null
  if (refs && refs.root === root && root.contains(refs.hudEl)) {
    return refs
  }

  // HUD: 위 줄(일시정지 · 상태 · 보급 광고 · 배속) + 표시 줄(시너지 · 작전 카드 · 보스)
  const hudEl = el('div', 'ui-hud hidden')

  const pauseBtn = document.createElement('button')
  pauseBtn.type = 'button'
  pauseBtn.className = 'mil-btn hud-pause-btn'
  pauseBtn.textContent = 'Ⅱ'
  pauseBtn.setAttribute('aria-label', '일시정지')
  pauseBtn.addEventListener('click', () => {
    if (!currentCtl) return
    currentCtl.pause()
    openPauseModal()
  })
  const waveBox = el('div', 'hud-wave-box', '웨이브 1/10')
  const defconBadge = el('div', 'hud-defcon-badge defcon-2', '데프콘 2')
  const prepPill = el('div', 'hud-prep-pill', '준비 30초')
  const waveLine = el('div', 'hud-line')
  waveLine.append(waveBox, defconBadge, prepPill)

  const linesPill = el('div', 'hud-stat-pill lines-pill')
  linesPill.setAttribute('role', 'img')
  const supplyPill = el('div', 'hud-stat-pill')
  const supplyVal = el('span', 'val', '0')
  supplyPill.append(el('span', '', '보급'), supplyVal)
  const statLine = el('div', 'hud-line')
  statLine.append(linesPill, supplyPill)

  const centerGroup = el('div', 'hud-center')
  centerGroup.append(waveLine, statLine)

  const speedBtn = document.createElement('button')
  speedBtn.type = 'button'
  speedBtn.className = 'mil-btn hud-speed-btn'
  speedBtn.textContent = '1x'
  speedBtn.setAttribute('aria-label', '배속')
  speedBtn.addEventListener('click', () => {
    if (!currentCtl) return
    const nextSpeed: 1 | 2 = currentSpeed === 1 ? 2 : 1
    currentSpeed = nextSpeed
    speedBtn.textContent = `${nextSpeed}x`
    speedBtn.classList.toggle('active-2x', nextSpeed === 2)
    currentCtl.setSpeed(nextSpeed)
  })

  const supplyAdBtn = document.createElement('button')
  supplyAdBtn.type = 'button'
  supplyAdBtn.className = 'mil-btn brass hud-supply-ad-btn'
  supplyAdBtn.textContent = hasAds() ? '📺 긴급보급 +5' : isNative() ? '지원 보급 +5' : '체험 보급 +5'
  supplyAdBtn.addEventListener('click', () => {
    if (!currentCtl || supplyAdBtn.disabled) return
    supplyAdBtn.disabled = true
    void watchAd('supply').then((ok) => {
      supplyAdBtn.disabled = false
      if (ok) {
        triggerHaptic(() => hapticImpact('light'))
        currentCtl?.adSupply()
      }
    })
  })

  const rowTop = el('div', 'hud-row-top')
  rowTop.append(pauseBtn, centerGroup, supplyAdBtn, speedBtn)

  const bossEl = el('div', 'hud-boss hidden')
  const bossName = el('span', '')
  const bossTrack = el('div', 'hud-boss-track')
  const bossFill = el('div', 'hud-boss-fill')
  bossTrack.append(bossFill)
  const bossVal = el('span', '')
  const bossList = el('div', 'hud-boss-list hidden')
  bossEl.append(bossName, bossTrack, bossVal, bossList)
  const synergyRail = el('div', 'ui-synergy-rail')
  const ordersEl = el('button', 'hud-orders')
  ordersEl.type = 'button'
  ordersEl.setAttribute('aria-label', '고른 작전 카드 보기')
  const orderTip = el('div', 'order-tip hidden')
  orderTip.setAttribute('role', 'status')
  ordersEl.addEventListener('click', () => showOrderTip(orderTip.classList.contains('hidden')))
  const infoRow = el('div', 'hud-row-info hidden')
  infoRow.append(bossEl, synergyRail, ordersEl)

  hudEl.append(rowTop, infoRow, orderTip)

  // 하단 상점 패널 (T-126: 2단 분리형 카드 데크 — 1단 조작바 + 2단 5장 카드 풀폭)
  const shopEl = document.createElement('div')
  shopEl.className = 'ui-shop closed'

  const shopActions = document.createElement('div')
  shopActions.className = 'shop-actions'

  const shopActionsLeft = document.createElement('div')
  shopActionsLeft.className = 'shop-actions-left'

  const shopSupplyBadge = document.createElement('span')
  shopSupplyBadge.className = 'shop-supply-badge'
  shopSupplyBadge.textContent = '보급 0'

  const rerollBtn = document.createElement('button')
  rerollBtn.type = 'button'
  rerollBtn.className = 'mil-btn shop-btn-reroll'
  const rerollText = el('span', 'cmd-text')
  rerollText.append(el('span', 'cmd-label', '리롤'), el('span', 'cmd-sub', `보급 ${ECONOMY.rerollCost}`))
  rerollBtn.append(rerollText)

  const freeRerollBtn = document.createElement('button')
  freeRerollBtn.type = 'button'
  freeRerollBtn.className = 'mil-btn brass shop-btn-free-reroll'
  const freeText = el('span', 'cmd-text')
  freeText.append(el('span', 'cmd-label', '리롤'), el('span', 'cmd-sub', hasAds() ? '광고·무료' : '무료'))
  freeRerollBtn.append(freeText)
  freeRerollBtn.addEventListener('click', () => {
    if (!currentCtl || freeRerollBtn.disabled) return
    freeRerollBtn.disabled = true
    void watchAd('reroll').then((ok) => {
      freeRerollBtn.disabled = false
      if (ok) {
        triggerHaptic(() => hapticImpact('light'))
        currentCtl?.adReroll()
      }
    })
  })

  const commands: Record<CommandId, CommandButton> = {
    build: commandButton('shop-btn-build', null, () => currentCtl?.buildCover?.()),
    cover: commandButton('cmd-btn', 'cover', () => currentCtl?.takeCover?.()),
    grenade: commandButton('cmd-btn', 'grenade', () => currentCtl?.grenade?.()),
    support: commandButton('cmd-btn hud-support-btn', 'support', () => currentCtl?.fireSupport?.()),
  }

  shopActionsLeft.append(shopSupplyBadge, rerollBtn, freeRerollBtn, commands.build.btn)

  const goBtn = document.createElement('button')
  goBtn.type = 'button'
  goBtn.className = 'mil-btn action-go shop-btn-go'
  goBtn.textContent = '교전 시작'

  shopActions.append(shopActionsLeft, goBtn)

  const shopCards = document.createElement('div')
  shopCards.className = 'shop-cards'

  // 전투 중 명령 바: 지휘력 막대 + 지금 할 수 있는 일 한 줄 + 버튼 3개
  const gaugeEl = el('div', 'cmd-gauge')
  const gaugeTrack = el('div', 'cmd-gauge-track')
  const gaugeFill = el('div', 'cmd-gauge-fill')
  const coverTick = el('span', 'cmd-gauge-tick')
  const grenadeTick = el('span', 'cmd-gauge-tick')
  gaugeTrack.append(gaugeFill, coverTick, grenadeTick)
  const gaugeVal = el('span', 'cmd-gauge-val')
  gaugeEl.append(el('span', '', '지휘력'), gaugeTrack, gaugeVal)
  const noteEl = el('span', 'cmd-note')
  const statusEl = el('div', 'cmd-status')
  statusEl.append(gaugeEl, noteEl)
  const cmdButtons = el('div', 'cmd-buttons')
  cmdButtons.append(commands.cover.btn, commands.grenade.btn, commands.support.btn)
  const cmdBar = el('div', 'cmd-bar')
  cmdBar.append(statusEl, cmdButtons)

  shopEl.append(shopActions, shopCards, cmdBar)

  // 카드 정보 시트
  const cardInfoBackdrop = document.createElement('div')
  cardInfoBackdrop.className = 'ui-card-info-backdrop hidden'
  cardInfoBackdrop.addEventListener('click', (e) => {
    if (e.target === cardInfoBackdrop) tapInfoClosed()
  })

  const specialtyBackdrop = document.createElement('div')
  specialtyBackdrop.className = 'ui-modal-backdrop specialty-backdrop hidden'

  const orderBackdrop = el('div', 'ui-modal-backdrop order-backdrop hidden')

  // 첫 판 안내 말풍선
  const coachEl = el('div', 'ui-coach hidden')
  coachEl.setAttribute('aria-live', 'polite')

  // 훈련 건너뛰기. 특기 선택창 위에도 보이게 HUD 밖에 둔다
  const skipBtn = el('button', 'mil-btn ui-training-skip hidden', '건너뛰기')
  skipBtn.type = 'button'
  skipBtn.addEventListener('click', () => currentCtl?.skip?.())

  // 처음 만나는 적 안내
  const guideEl = el('div', 'ui-enemy-guide hidden')
  guideEl.setAttribute('role', 'status')

  // 중앙 배너
  const bannerEl = document.createElement('div')
  bannerEl.className = 'ui-banner hidden'

  // 데프콘 1 화면 테두리 붉은 점멸 오버레이
  const defconFlashEl = document.createElement('div')
  defconFlashEl.className = 'ui-defcon-flash hidden'

  // 일시정지 모달
  const pauseBackdrop = document.createElement('div')
  pauseBackdrop.className = 'ui-modal-backdrop hidden'

  // 부활 모달
  const reviveBackdrop = document.createElement('div')
  reviveBackdrop.className = 'ui-modal-backdrop hidden'

  // 결과 모달
  const resultBackdrop = document.createElement('div')
  resultBackdrop.className = 'ui-modal-backdrop hidden'

  // 종료 확인 모달 (레인 B 전용)
  const exitBackdrop = document.createElement('div')
  exitBackdrop.className = 'ui-modal-backdrop hidden'

  root.append(
    hudEl,
    shopEl,
    coachEl,
    guideEl,
    cardInfoBackdrop,
    specialtyBackdrop,
    orderBackdrop,
    skipBtn,
    bannerEl,
    defconFlashEl,
    pauseBackdrop,
    reviveBackdrop,
    resultBackdrop,
    exitBackdrop
  )

  refs = {
    root,
    hudEl,
    pauseBtn,
    waveBox,
    defconBadge,
    supplyVal,
    linesPill,
    prepPill,
    supplyAdBtn,
    speedBtn,
    infoRow,
    bossEl,
    bossName,
    bossFill,
    bossVal,
    bossTrack,
    bossList,
    synergyRail,
    ordersEl,
    orderTip,
    statusEl,
    gaugeEl,
    gaugeFill,
    coverTick,
    grenadeTick,
    gaugeVal,
    noteEl,
    commands,
    shopEl,
    shopSupplyBadge,
    shopCards,
    rerollBtn,
    freeRerollBtn,
    goBtn,
    cardInfoBackdrop,
    specialtyBackdrop,
    orderBackdrop,
    coachEl,
    skipBtn,
    guideEl,
    bannerEl,
    defconFlashEl,
    pauseBackdrop,
    reviveBackdrop,
    resultBackdrop,
    exitBackdrop,
  }

  dockMode = 'closed'
  chipKey = ''
  syncCtlButtons()
  return refs
}

function syncCtlButtons(): void {
  if (!refs) return
  const hasCtl = currentCtl !== null
  refs.root.classList.toggle('training', !!currentCtl?.skip)
  refs.skipBtn.classList.toggle('hidden', !currentCtl?.skip)
  refs.pauseBtn.classList.toggle('hidden', !hasCtl)
  refs.speedBtn.classList.toggle('hidden', !hasCtl)
  refs.supplyAdBtn.classList.toggle('hidden', !hasCtl)
  refs.freeRerollBtn.classList.toggle('hidden', !hasCtl)
  // 콜백을 넘기지 않은 명령은 버튼을 그리지 않는다
  refs.commands.cover.btn.classList.toggle('hidden', !currentCtl?.takeCover)
  refs.commands.grenade.btn.classList.toggle('hidden', !currentCtl?.grenade)
  refs.commands.support.btn.classList.toggle('hidden', !currentCtl?.fireSupport)
  refs.commands.build.btn.classList.toggle('hidden', !currentCtl?.buildCover)
  if (!hasCtl) {
    refs.pauseBackdrop.classList.add('hidden')
  }
}

// 하단 판을 지금 단계에 맞춘다. 전투 시작 때 shop(false)가 먼저 와도 명령 바가 있으면 판을 닫지 않는다
function syncDock(force = false): void {
  if (!refs) return
  const hasCommands = Boolean(currentCtl?.takeCover || currentCtl?.grenade || currentCtl?.fireSupport)
  const next = shopOpen ? 'shop' : fighting && hasCommands ? 'command' : 'closed'
  refs.root.classList.toggle('phase-fight', fighting && !shopOpen)
  if (next === dockMode && !force) return
  dockMode = next
  refs.shopEl.classList.toggle('closed', next === 'closed')
  // 닫힐 때는 내용을 그대로 두고 내려 보낸다
  if (next !== 'closed') refs.shopEl.classList.toggle('mode-command', next === 'command')
  emitShopVisibility(next !== 'closed')
  placeCoach()
}

// 가리킬 것이 화면에 없으면 말풍선도 숨긴다
function placeCoach(): void {
  if (!refs) return
  const at = coachStep?.anchor
  const visible = at === 'field' || at === 'top' || (at === 'command' ? dockMode === 'command' : at !== undefined && dockMode === 'shop')
  refs.coachEl.className = `ui-coach at-${at ?? 'none'}${visible ? '' : ' hidden'}`
  for (const a of ['shop', 'go', 'command'] as const) refs.shopEl.classList.toggle(`coach-${a}`, visible && at === a)
  for (const id of ['cover', 'grenade', 'support'] as const) refs.commands[id].btn.classList.toggle('now', visible && coachStep?.only === id)
}

// 판이 끝나거나 바뀌면 고르던 창과 안내를 닫고 콜백을 버린다
function dropChoices(): void {
  chooseSpecialty(null)
  chooseOrder(null)
  coach(null)
  enemyGuide(null)
}

function openPauseModal(): void {
  const r = ensureRefs()
  if (!r) return
  r.pauseBackdrop.innerHTML = ''

  const card = document.createElement('div')
  card.className = 'ui-modal-card'

  const header = document.createElement('div')
  header.className = 'modal-header'
  header.textContent = '작전 일시정지'

  const body = document.createElement('div')
  body.className = 'modal-body'
  const note = document.createElement('div')
  note.className = 'modal-note'
  note.textContent = '전투가 일시정지되었습니다. 작전을 계속하거나 포기할 수 있습니다.'
  body.appendChild(note)
  if (lastHud?.orders?.length) {
    const orders = el('div', 'pause-orders')
    for (const o of lastHud.orders) orders.append(el('span', `pause-order tier-${o.tier}`, o.name))
    body.append(orders)
  }

  const actions = document.createElement('div')
  actions.className = 'modal-actions'

  const resumeBtn = document.createElement('button')
  resumeBtn.type = 'button'
  resumeBtn.className = 'mil-btn action-go'
  resumeBtn.textContent = '계속'
  resumeBtn.addEventListener('click', () => {
    r.pauseBackdrop.classList.add('hidden')
    currentCtl?.resume()
  })

  const quitBtn = document.createElement('button')
  quitBtn.type = 'button'
  quitBtn.className = 'mil-btn'
  quitBtn.textContent = '포기'
  quitBtn.addEventListener('click', () => {
    r.pauseBackdrop.classList.add('hidden')
    dropChoices()
    currentCtl?.quit()
  })

  actions.append(resumeBtn, quitBtn)
  card.append(header, body, actions)
  r.pauseBackdrop.appendChild(card)
  r.pauseBackdrop.classList.remove('hidden')
}

// 전차·장갑차가 여럿이면 한 줄을 나눠 열 번호와 체력을 따로 적는다. 섞여 있으면 칸마다 이름도 적는다. 대수가 같으면 칸을 다시 만들지 않아 막대가 이어서 줄어든다
function drawBosses(list: HTMLElement, bosses: NonNullable<Hud['bosses']>, named: boolean): void {
  if (list.children.length !== bosses.length) {
    list.replaceChildren(
      ...bosses.map(() => {
        const part = el('div', 'hud-boss-part')
        const track = el('div', 'hud-boss-track')
        track.append(el('div', 'hud-boss-fill'))
        part.append(track, el('span', 'hud-boss-val'))
        return part
      })
    )
  }
  bosses.forEach((b, i) => {
    const part = list.children[i] as HTMLElement
    const ratio = b.maxHp > 0 ? Math.max(0, Math.min(1, b.hp / b.maxHp)) : 0
    part.style.setProperty('--boss', String(ratio))
    part.children[1]!.textContent = `${named ? `${b.name} ` : ''}${b.col + 1}열 ${Math.ceil(ratio * 100)}%`
  })
}

export function hud(h: Hud): void {
  const r = ensureRefs()
  if (!r) return
  fighting = h.phase !== 'prep'
  syncDock()
  if (isSameHud(lastHud, h) && !r.hudEl.classList.contains('hidden')) {
    return
  }
  lastHud = cloneHud(h)
  currentSpeed = h.speed

  r.hudEl.classList.remove('hidden')
  r.waveBox.textContent = h.training ? `훈련 ${h.training.no}/${h.training.of}` : `웨이브 ${h.wave}/${h.waves}`

  r.defconBadge.textContent = `데프콘 ${h.defcon}`
  r.defconBadge.className = `hud-defcon-badge defcon-${h.defcon}`

  r.supplyVal.textContent = String(h.supply)
  // 저지선 5칸 + 남은 수. 하나 남으면 눈에 띄게 바꾼다
  const left = h.lines.filter(Boolean).length
  const isDanger = left <= 1
  r.linesPill.replaceChildren(el('span', 'lines-label', isDanger && left > 0 ? '마지막 저지선' : '저지선'), ...h.lines.map((on) => el('i', `line-cell${on ? ' on' : ''}`)), el('span', 'val', String(left)))
  r.linesPill.setAttribute('aria-label', `저지선 ${left}개 남음`)
  r.linesPill.classList.toggle('danger', isDanger)
  if (isDanger && !baseDangerTriggered) {
    baseDangerTriggered = true
    triggerHaptic(() => hapticNotification('warning'))
  } else if (!isDanger) {
    baseDangerTriggered = false
  }

  if (h.phase === 'prep') {
    r.prepPill.textContent = `준비 ${Math.max(0, Math.ceil(h.prepLeft))}초`
  } else if (h.phase === 'fight') {
    r.prepPill.textContent = '교전 중'
  } else {
    r.prepPill.textContent = '정산 중'
  }

  r.speedBtn.textContent = `${h.speed}x`
  r.speedBtn.classList.toggle('active-2x', h.speed === 2)

  for (const id of ['cover', 'grenade', 'support', 'build'] as const) paintCommand(r.commands[id], commandView(id, h))

  // 지휘력은 0~100이라 값이 그대로 막대의 %다
  r.gaugeEl.classList.toggle('hidden', h.command === undefined)
  r.gaugeEl.style.setProperty('--command', String(Math.max(0, Math.min(1, (h.command ?? 0) / 100))))
  r.gaugeVal.textContent = String(h.command ?? 0)
  for (const [tick, cost] of [[r.coverTick, h.coverCost], [r.grenadeTick, h.grenadeCost]] as const) {
    tick.classList.toggle('hidden', cost === undefined)
    tick.style.setProperty('--at', `${cost ?? 0}%`)
  }
  const note = commandNote(h)
  r.noteEl.className = `cmd-note${note ? ` tone-${note.tone}` : ' hidden'}`
  r.noteEl.textContent = note?.text ?? ''
  r.statusEl.classList.toggle('hidden', h.command === undefined && note === null)

  const bosses = h.bosses ?? []
  const split = bosses.length > 0
  const kinds = new Set(bosses.map((b) => b.name))
  const boss = split ? { name: kinds.size === 1 ? bosses[0]!.name : '', ratio: 0 } : h.boss ?? null
  r.hudEl.classList.toggle('has-boss', boss !== null)
  r.bossEl.classList.toggle('hidden', boss === null)
  if (boss) {
    r.bossName.textContent = boss.name
    r.bossFill.style.setProperty('--boss', String(Math.max(0, Math.min(1, boss.ratio))))
    r.bossVal.textContent = `${Math.ceil(boss.ratio * 100)}%`
  }
  for (const one of [r.bossTrack, r.bossVal]) one.classList.toggle('hidden', split)
  r.bossList.classList.toggle('hidden', !split)
  drawBosses(r.bossList, bosses, kinds.size > 1)

  const orders = h.orders ?? []
  const chips = hudChips(h)
  r.infoRow.classList.toggle('hidden', boss === null && chips.length === 0 && orders.length === 0)
  const key = JSON.stringify([chips, orders])
  if (key === chipKey) return
  chipKey = key
  r.synergyRail.replaceChildren()
  for (const c of chips) {
    const chip = el('div', `synergy-chip${c.on ? ' on' : ''}${c.kind === 'branch' ? ' branch' : ''}`)
    if (c.icon) chip.append(el('span', 'synergy-icon', c.icon))
    chip.append(el('span', '', c.text))
    chip.setAttribute('role', 'img')
    chip.setAttribute('aria-label', c.title)
    r.synergyRail.append(chip)
  }
  r.ordersEl.replaceChildren()
  r.ordersEl.classList.toggle('hidden', orders.length === 0)
  showOrderTip(false)
  for (const o of orders) {
    const chip = el('span', `order-chip tier-${o.tier}`, o.name.slice(0, 1))
    chip.setAttribute('role', 'img')
    chip.setAttribute('aria-label', `작전 카드 ${o.name}`)
    r.ordersEl.append(chip)
  }
}

// 고른 작전 카드의 이름과 효과. 판을 멈추지 않고 잠깐 떴다가 사라진다. 전장을 누르는 데 방해되지 않는다
const ORDER_TIP_MS = 6000
let orderTipTimer: ReturnType<typeof setTimeout> | undefined
function showOrderTip(open: boolean): void {
  const tip = refs?.orderTip
  if (!tip) return
  clearTimeout(orderTipTimer)
  tip.classList.toggle('hidden', !open)
  if (!open) return
  tip.classList.toggle('fight', lastHud?.phase === 'fight') // 전투 중에는 적이 나오는 위쪽 대신 비어 있는 대기석 자리에 띄운다
  tip.replaceChildren()
  for (const o of lastHud?.orders ?? []) {
    const line = el('div', `order-tip-line tier-${o.tier}`)
    line.append(el('strong', '', o.name), el('span', '', ORDERS[o.id]?.desc ?? ''))
    tip.append(line)
  }
  orderTipTimer = setTimeout(() => showOrderTip(false), ORDER_TIP_MS)
}

export function shop(
  open: boolean,
  offers: Offer[],
  supply: number,
  onBuy: (i: number) => void,
  onReroll: () => void,
  onGo: () => void
): void {
  const r = ensureRefs()
  if (!r) return

  shopOpen = open
  syncDock(true)
  r.shopSupplyBadge.textContent = `보급 ${supply}`

  r.rerollBtn.onclick = () => {
    triggerHaptic(() => hapticImpact('light'))
    onReroll()
  }
  r.goBtn.onclick = () => {
    triggerHaptic(() => hapticImpact('heavy'))
    onGo()
  }

  r.shopCards.innerHTML = ''
  for (let i = 0; i < 5; i++) {
    const offer = offers[i] ?? null
    const cardEl = document.createElement('div')

    if (!offer) {
      cardEl.className = 'shop-card empty'
      cardEl.setAttribute('aria-disabled', 'true')
      cardEl.textContent = '—'
    } else {
      const insufficient = offer.cost > supply
      const roleMeta = getCardRoleMeta(offer.card)
      const cardName = getCardName(offer.card)
      const knownArt = artKeys.size === 0 ? isKnownCardKey(offer.card) : artKeys.has(`card_${offer.card}`)
      cardEl.className = `shop-card role-${roleMeta.tone}${insufficient ? ' insufficient' : ''}${knownArt ? ' has-art' : ''}`
      cardEl.setAttribute('role', 'button')
      cardEl.setAttribute('tabindex', '0')
      cardEl.setAttribute('data-card', offer.card)
      cardEl.setAttribute('aria-label', `${cardName} ${roleMeta.role} ${roleMeta.summary} 보급 ${offer.cost}`)

      // 상단 오버레이: 좌상단 보급 비용 + 우상단 상세 정보(i) 버튼
      const topBar = document.createElement('div')
      topBar.className = 'shop-card-top'

      const costEl = document.createElement('span')
      costEl.className = 'shop-card-cost'
      costEl.textContent = `보급 ${offer.cost}`

      const infoBtn = document.createElement('button')
      infoBtn.type = 'button'
      infoBtn.className = 'shop-card-info-btn'
      infoBtn.textContent = 'i'
      infoBtn.setAttribute('aria-label', `${cardName} 상세 정보`)
      infoBtn.addEventListener('click', (e) => {
        e.stopPropagation()
        triggerHaptic(() => hapticImpact('light'))
        if (isKnownCardKey(offer.card)) {
          soldierCard(offer.card, { name: offer.card === 'rifle' ? getLobbySave().name : undefined })
        } else {
          cardInfo(offer.card, 1)
        }
      })

      topBar.append(costEl, infoBtn)

      // 중앙 초상화 영역 (얼굴이 보급/정보 태그에 가리지 않도록 하단 정렬 + 역할 배지)
      const artWrap = document.createElement('div')
      artWrap.className = 'shop-card-art'

      const initialEl = document.createElement('div')
      initialEl.className = 'shop-card-initial'
      initialEl.textContent = getCardInitial(offer.card)
      artWrap.appendChild(initialEl)

      if (knownArt) {
        const img = document.createElement('img')
        img.className = 'shop-card-portrait'
        img.src = `/assets/card_${offer.card}.png`
        img.alt = ''
        img.addEventListener(
          'error',
          () => {
            img.remove()
            cardEl.classList.remove('has-art')
          },
          { once: true }
        )
        artWrap.appendChild(img)
      }

      const roleEl = document.createElement('span')
      roleEl.className = `shop-card-role role-${roleMeta.tone}`
      roleEl.textContent = roleMeta.role
      artWrap.appendChild(roleEl)
      if (offer.up) {
        artWrap.appendChild(el('span', 'shop-card-up', `▲ ${getRankName(offer.up)}`))
        cardEl.setAttribute('aria-label', `${cardEl.getAttribute('aria-label')} · 사면 ${getRankName(offer.up)} 진급`)
      }

      // 하단 이름 + 핵심 기능 1줄 요약
      const footer = document.createElement('div')
      footer.className = 'shop-card-footer'

      const nameEl = document.createElement('div')
      nameEl.className = 'shop-card-name'
      nameEl.textContent = cardName

      const summaryEl = document.createElement('div')
      summaryEl.className = 'shop-card-summary'
      summaryEl.textContent = roleMeta.summary

      footer.append(nameEl, summaryEl)

      cardEl.append(topBar, artWrap, footer)

      const triggerBuy = (): void => {
        triggerHaptic(() => hapticImpact('light'))
        onBuy(i)
      }
      cardEl.addEventListener('click', triggerBuy)
      cardEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          triggerBuy()
        }
      })
    }

    r.shopCards.appendChild(cardEl)
  }
}

// 정예를 부르는 금색 칸(T-144). 상점 카드 앞에 선다. null이면 치워서 상점이 정예 없는 판과 똑같아진다
export function eliteCall(offer: { card: EliteKey; cost: number; poor: boolean } | null, onCall?: () => void): void {
  const r = ensureRefs()
  if (!r) return
  r.shopEl.querySelector('.elite-call')?.remove()
  r.shopEl.classList.toggle('has-elite', !!offer)
  if (!offer) return
  const name = getCardName(offer.card)
  const btn = el('button', `elite-call${offer.poor ? ' poor' : ''}`)
  btn.type = 'button'
  btn.setAttribute('aria-label', `정예 ${name} 부르기, 보급 ${offer.cost}, 판에 한 번`)
  const pic = el('span', 'elite-call-pic')
  pic.append(elitePortrait(offer.card, true))
  const text = el('span', 'elite-call-text')
  text.append(el('strong', '', name), el('small', '', '정예 · 판에 한 번'))
  btn.append(pic, text, el('b', 'elite-call-cost', `보급 ${offer.cost}`))
  btn.addEventListener('click', () => {
    triggerHaptic(() => hapticImpact(offer.poor ? 'light' : 'heavy'))
    onCall?.()
  })
  r.shopEl.prepend(btn)
}

// 정예의 등장: 어두워진 화면을 금빛 띠가 가르고 이름이 찍힌다. 끝나는 때는 전투가 정한다(null). 누르면 onSkip
export function eliteEntrance(card: EliteKey | null, onSkip?: () => void): void {
  const r = ensureRefs()
  if (!r) return
  r.root.querySelector('.elite-enter')?.remove()
  if (!card) return
  const layer = el('div', 'elite-enter')
  layer.setAttribute('role', 'status')
  const pic = el('div', 'elite-enter-pic')
  pic.append(elitePortrait(card, true))
  const words = el('div', 'elite-enter-words')
  words.append(el('small', '', '정예 합류'), el('strong', '', getCardName(card)), el('span', '', eliteAt(card).lure))
  const band = el('div', 'elite-enter-band')
  band.append(el('i', 'elite-enter-shine'), pic, words)
  layer.append(band)
  layer.addEventListener('pointerdown', () => onSkip?.())
  r.root.append(layer)
  triggerHaptic(() => hapticImpact('heavy'))
}

export function cardInfo(card: string | null, rank?: number): void {
  cardInfoDetail(card, rank)
}

export type CardDetail = { name?: string; spec?: 'A' | 'B'; rows?: [string, string][] }

// 정보창이 어떤 길로 닫혀도(탭, 뒤로가기, 특기 선택, 씬 종료) 한 번 부른다. 병사 소개가 멈춘 준비 시간을 여기서 푼다
let onInfoClose: (() => void) | undefined
let infoGuardUntil = 0

function tapInfoClosed(): void {
  if (Date.now() >= infoGuardUntil) cardInfo(null)
}

// 병사 소개(V2-DESIGN §6.7). onClose가 있으면 사는 순간 뜬 것이라 연달아 누른 탭으로 바로 닫히지 않게 한다
export function soldierCard(card: CardKey, opts: { name?: string; onClose?: () => void; growth?: Growth; wave?: number } = {}): void {
  const r = ensureRefs()
  if (!r) return
  cardInfo(null)
  onInfoClose = opts.onClose
  infoGuardUntil = opts.onClose ? Date.now() + 350 : 0
  r.cardInfoBackdrop.appendChild(soldierSheet(card, getCharacterName(card, 1, opts.name), tapInfoClosed, isElite(card) ? 1 : cardLevel(card), opts.growth, opts.wave))
  r.cardInfoBackdrop.classList.remove('hidden')
}

export function cardInfoDetail(card: string | null, rank?: number, detail?: CardDetail): void {
  const r = ensureRefs()
  if (!r) return
  const closed = onInfoClose
  onInfoClose = undefined
  infoGuardUntil = 0
  closed?.()

  if (card === null) {
    r.cardInfoBackdrop.classList.add('hidden')
    r.cardInfoBackdrop.innerHTML = ''
    return
  }

  r.cardInfoBackdrop.innerHTML = ''
  const sheet = document.createElement('div')
  sheet.className = 'ui-card-sheet'

  const header = document.createElement('div')
  header.className = 'card-sheet-header'

  const titleWrap = document.createElement('div')
  const bars = document.createElement('span')
  bars.className = 'rank-bars'
  const barCount = getRankBars(rank)
  for (let i = 0; i < barCount; i++) {
    const line = document.createElement('span')
    line.className = 'rank-bar-line'
    bars.appendChild(line)
  }

  const title = document.createElement('span')
  title.className = 'card-sheet-title'
  title.textContent = getCardName(card)
  titleWrap.append(bars, title)

  const knownCard = isKnownCardKey(card)
  const roleMeta = knownCard ? getCardRoleMeta(card) : null
  if (roleMeta) {
    const roleBadge = document.createElement('span')
    roleBadge.className = `card-sheet-role role-${roleMeta.tone}`
    roleBadge.textContent = roleMeta.role
    titleWrap.appendChild(roleBadge)
  }

  const closeBtn = document.createElement('button')
  closeBtn.type = 'button'
  closeBtn.className = 'mil-btn'
  closeBtn.textContent = '닫기'
  closeBtn.addEventListener('click', () => cardInfo(null))

  header.append(titleWrap, closeBtn)

  const grid = document.createElement('div')
  grid.className = 'card-sheet-grid'

  const rows: [string, string][] = [
    ['인물', getCharacterName(card, rank, detail?.name)],
    ...(roleMeta
      ? ([
          ['역할', `${roleMeta.role} · ${roleMeta.summary}`],
          ['핵심 활용', roleMeta.tip],
        ] as [string, string][])
      : []),
    ['소개', getCharacterIntro(card)],
    ['보직명', getCardName(card)],
    ['계급(짬)', getRankName(rank)],
    ['특기', detail?.spec ? `${detail.spec} · ${specialty(card)?.[detail.spec].name ?? '—'}` : '미선택'],
    ...(detail?.spec ? [['특기 효과', specialty(card)?.[detail.spec].description ?? '—'] as [string, string]] : []),
    ...(detail?.rows ?? []),
  ]

  for (const [label, val] of rows) {
    const lEl = document.createElement('div')
    lEl.className = 'card-sheet-label'
    lEl.textContent = label
    const vEl = document.createElement('div')
    vEl.className = 'card-sheet-val'
    vEl.textContent = val
    grid.append(lEl, vEl)
  }

  sheet.append(header, grid)
  r.cardInfoBackdrop.appendChild(sheet)
  r.cardInfoBackdrop.classList.remove('hidden')
}

export function banner(text: string, kind: 'flag' | 'defcon' | 'info'): void {
  const r = ensureRefs()
  if (!r) return

  if (bannerTimer !== null) {
    clearTimeout(bannerTimer)
    bannerTimer = null
  }

  r.bannerEl.textContent = text
  r.bannerEl.className = `ui-banner kind-${kind}`

  if (kind === 'flag') {
    triggerHaptic(() => hapticNotification('warning'))
  }

  if (kind === 'defcon') {
    triggerHaptic(() => hapticNotification('error'))
    playSfx('sfx_siren')

    if (defconFlashTimer !== null) {
      clearTimeout(defconFlashTimer)
      defconFlashTimer = null
    }
    r.defconFlashEl.classList.remove('hidden', 'active')
    void r.defconFlashEl.offsetWidth
    r.defconFlashEl.classList.add('active')
    defconFlashTimer = setTimeout(() => {
      r.defconFlashEl.classList.remove('active')
      r.defconFlashEl.classList.add('hidden')
      defconFlashTimer = null
    }, 1200)
  }

  bannerTimer = setTimeout(() => {
    r.bannerEl.classList.add('hidden')
    bannerTimer = null
  }, 1500)
}

export function result(
  r: { win: boolean; wave: number; kills: number; unlocked?: string; gaveUp?: boolean; ace?: { name: string; card: CardKey; kills: number }; career?: { front: number; gain: Gain; medals: MedalId[]; elite: EliteId | null } },
  onAgain: () => void,
  onLobby: () => void
): void {
  const refsObj = ensureRefs()
  if (!refsObj) return
  stopCount()
  closeMoments = null
  const front = r.career?.front ?? 0

  if (r.win) {
    triggerHaptic(() => hapticNotification('success'))
  } else if (!r.gaveUp) {
    triggerHaptic(() => hapticNotification('error'))
  }

  refsObj.resultBackdrop.innerHTML = ''
  const card = document.createElement('div')
  card.className = 'ui-modal-card result-card'

  const header = document.createElement('div')
  header.className = `modal-header ${r.win ? 'win' : 'lose'}`
  header.textContent = r.gaveUp ? '작전 중단 — 자발적 포기' : r.win ? `작전 성공 — ${stageOf(front).words?.won ?? `${placeOf(front)} 사수`}` : `작전 실패 — ${stageOf(front).words?.lost ?? `${placeOf(front)} 함락`}`

  const body = document.createElement('div')
  body.className = 'modal-body'

  // 나아간 만큼(남은 날·유공) → 숫자 두 개 → 웨이브 칸 → 활약 한 줄 → 다음 판에 쓸 도움말 순으로 읽힌다
  const waves = lastHud?.waves ?? 10
  const tiles = el('div', 'result-tiles')
  const waveNum = el('div', 'result-num')
  waveNum.append(el('span', '', String(r.wave)), el('small', '', ` / ${waves}`))
  const waveTile = el('div', '')
  waveTile.append(waveNum, el('div', 'result-cap', '도달 웨이브'))
  const killNum = el('div', 'result-num')
  killNum.append(el('span', '', String(r.kills)), el('small', '', '명'))
  const killTile = el('div', '')
  killTile.append(killNum, el('div', 'result-cap', '격퇴한 적'))
  tiles.append(waveTile, killTile)

  const steps = el('div', 'result-steps')
  for (let w = 1; w <= waves; w++) {
    const state = r.win || w < r.wave ? ' done' : w === r.wave ? ' lost' : ''
    steps.append(el('span', `result-step${state}`))
  }
  body.append(tiles, steps)

  // 방금 끝난 판의 기록. 쓰기에 실패했거나 화면만 연 데모면 없다
  const [prev, last] = [undefined, undefined, ...loadRuns().filter((x) => (x.front ?? 0) === front)].slice(-2) // 같은 전선의 판끼리만 견준다
  const run = last && last.wave === r.wave && last.result === (r.gaveUp ? 'quit' : r.win ? 'win' : 'lose') ? last : null
  const ace = !r.gaveUp && r.ace && r.ace.kills >= 1 ? r.ace : null
  const best = r.gaveUp ? null : ace ? aceText(ace) : resultHighlight(r.win, lastHud, run?.events)
  if (best) {
    const line = el('div', 'result-line')
    line.append(el('div', 'result-cap', '이번 판의 활약'), el('div', 'result-best', best))
    if (ace) {
      const face = document.createElement('img')
      face.className = 'result-ace'
      face.alt = ''
      face.src = `/assets/card_${ace.card}.png`
      const { card } = ace
      face.addEventListener('error', () => {
        if (!isElite(card)) return face.remove()
        const figure = eliteFigure(card)
        figure.classList.add('result-ace')
        face.replaceWith(figure)
      }, { once: true })
      line.classList.add('with-ace')
      line.append(face)
    }
    body.append(line)
  }
  if (r.unlocked) {
    const line = el('div', 'result-line')
    line.append(el('div', 'result-cap', '새 해금 카드'), el('div', 'result-best', getCardName(r.unlocked)))
    body.append(line)
  }
  const before = getLobbySave()
  const unlocked = squadUnlocked()
  const squad = squadPool(unlocked, debug.squad ?? before.squad)
  const loss = r.win || r.gaveUp || !run ? null : worstWave(run.events, r.wave)
  if (loss) {
    const advice = waveAdvice(loss.wave, unlocked, squad, loss.by, stageOf(front).waves)
    const why = el('div', 'result-line result-tip result-why')
    why.append(el('div', '', lossText(loss)))
    if (advice) why.append(el('div', 'result-advice', advice))
    body.append(why)
  } else {
    const tip = r.win || r.gaveUp ? null : resultTip(lastHud)
    if (tip) body.append(el('div', 'result-line result-tip', tip))
  }
  const record = recordText(reachedOf(before, front), r.wave) ?? (run ? betterText(prev, run) : null)
  if (record) steps.after(el('div', 'result-record', record))
  // 기록은 전투가 판이 끝난 순간에 적었다(BattleScene.finish). 여기서는 보여 줄 말을 고르려고 같은 순서로 다시 계산한다
  const left = lastHud?.lines.filter(Boolean).length ?? 0
  const held = r.win ? CAREER.waves : r.wave - 1
  let after = run || r.career ? recordHeld(before, front, held).save : before
  if (r.win && after !== before) after = recordWin(proveElite(after, front, left).save, left, squad)
  if (run) void afterBattle((s) => s).catch(() => {})
  const goal = nextGoal(after, CARD_KEYS.filter((c) => unlocked.includes(c) || c === r.unlocked), front)
  const goalBox = el('div', 'result-line goal')
  const bar = el('div', 'goal-bar')
  for (let i = 0; i < goal.of; i++) bar.append(el('span', i < goal.now ? 'on' : ''))
  goalBox.append(el('div', 'result-cap', goalLabel(goal)), el('div', 'goal-text', goal.text), bar, el('div', 'result-cap', `${goal.unit} ${goal.now} / ${goal.of}`))
  body.append(goalBox)

  // 남은 날. 전투가 넘긴 값만 보여 준다
  let count = (): void => {}
  if (r.career) {
    const { gain } = r.career
    const { from, to } = daySpan(before, gain)
    const days = el('div', 'result-days')
    const line = el('div', 'days-line')
    const now = el('strong', 'days-now', dDay(to))
    if (gain.days) line.append(el('span', 'days-from', dDay(from)), el('span', 'days-arrow', '→'))
    line.append(now)
    const served = el('div', 'days-bar')
    served.style.setProperty('--from', `${100 * servedRatio(before)}%`)
    served.style.setProperty('--to', `${100 * servedRatio(after)}%`)
    served.append(el('span', 'days-new'), el('span', 'days-old'))
    const foot = el('div', 'days-foot')
    foot.append(el('span', '', gain.days ? `전역까지 ${gain.days}일 줄었습니다` : '전역까지 남은 날'), el('b', 'days-merit', `유공 +${gain.merit}`))
    days.append(line, served, foot)
    if (!gain.days) days.append(el('div', 'days-still', stillText(after, front, held)))
    if (gain.merit && trainable(after, unlocked).length) days.append(el('div', 'days-spend', '유공으로 병사를 교육할 수 있습니다'))
    tiles.before(days)
    count = () => {
      days.classList.add('go')
      if (gain.days) countDays(now, from, to)
    }
  }

  const actions = document.createElement('div')
  actions.className = 'modal-actions'

  const againBtn = document.createElement('button')
  againBtn.type = 'button'
  againBtn.className = 'mil-btn action-go'
  againBtn.textContent = '다시 투입'
  againBtn.addEventListener('click', () => {
    stopCount()
    refsObj.resultBackdrop.classList.add('hidden')
    endingFirst(onAgain)
  })

  const lobbyBtn = document.createElement('button')
  lobbyBtn.type = 'button'
  lobbyBtn.className = 'mil-btn'
  lobbyBtn.textContent = '생활관'
  lobbyBtn.addEventListener('click', () => {
    stopCount()
    refsObj.resultBackdrop.classList.add('hidden')
    onLobby()
  })

  actions.append(againBtn, lobbyBtn)
  card.append(header, body, actions)
  refsObj.resultBackdrop.appendChild(card)
  refsObj.resultBackdrop.classList.remove('hidden')
  const moments = r.career ? momentsOf(after, r.career) : []
  if (moments.length) showMoments(refsObj.resultBackdrop, moments, count)
  else count()
}

let countTimer: ReturnType<typeof setInterval> | null = null
function stopCount(): void {
  if (countTimer !== null) clearInterval(countTimer)
  countTimer = null
}
// 남은 날이 세어 내려간다. 움직임을 줄인 기기에서는 바로 끝 값이다
function countDays(at: HTMLElement, from: number, to: number): void {
  stopCount()
  if (typeof matchMedia !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const steps = 24
  let i = 0
  at.textContent = dDay(from)
  countTimer = setInterval(() => {
    i += 1
    at.textContent = dDay(Math.round(to + (from - to) * (1 - i / steps) ** 2))
    if (i % 4 === 0) playSfx('sfx_click')
    if (i < steps) return
    stopCount()
    at.classList.add('landed')
    playSfx('sfx_order')
    triggerHaptic(() => hapticImpact('medium'))
  }, 45)
}

// 처음 있는 일을 한 장씩 크게 보여 준다. 결과 창 위에 덮고, 다 보거나 건너뛰면 onDone을 부른다
const MOMENT_GUARD_MS = 350 // 전투에서 누르던 손가락이 첫 장을 넘기지 않게 한다
let closeMoments: (() => void) | null = null // 떠 있는 장면을 건너뛴다(뒤로가기)
function showMoments(host: HTMLElement, list: Moment[], onDone: () => void): void {
  const layer = el('div', 'result-moment')
  layer.setAttribute('role', 'dialog')
  layer.setAttribute('aria-modal', 'true')
  let i = -1
  let shownAt = 0
  const close = (): void => {
    closeMoments = null
    layer.remove()
    onDone()
  }
  const next = (): void => {
    if (Date.now() - shownAt < MOMENT_GUARD_MS) return
    i += 1
    const m = list[i]
    if (!m) return close()
    shownAt = Date.now()
    const view = momentView(m)
    layer.className = `result-moment at-${m.kind}`
    layer.setAttribute('aria-label', `${view.kicker}: ${view.name}`)
    playSfx(view.sfx)
    triggerHaptic(() => (m.kind === 'medal' ? hapticNotification('success') : hapticImpact('heavy')))
    const stage = el('div', 'moment-stage')
    const art = el('div', 'moment-art')
    art.append(view.art)
    stage.append(el('div', 'moment-rays'), art)
    const sparks = el('div', 'moment-sparks')
    for (let k = 0; k < 16; k++) {
      const s = el('span', '')
      s.style.setProperty('--x', `${(k * 37) % 100}%`)
      s.style.setProperty('--d', `${-((k * 0.61) % 3.2)}s`)
      sparks.append(s)
    }
    const go = el('button', 'mil-btn action-go moment-next', i < list.length - 1 ? `다음 (${i + 1}/${list.length})` : '결과 보기')
    go.type = 'button'
    const parts: HTMLElement[] = [sparks, el('div', 'moment-kicker', view.kicker), stage, el('div', 'moment-name', view.name), el('div', 'moment-text', view.text)]
    if (view.tag) parts.push(el('div', 'moment-tag', view.tag))
    parts.push(go)
    if (i < list.length - 1) {
      const skip = el('button', 'moment-skip', '건너뛰기')
      skip.type = 'button'
      skip.addEventListener('click', (e) => {
        e.stopPropagation()
        close()
      })
      parts.push(skip)
    }
    layer.replaceChildren(...parts)
  }
  layer.addEventListener('click', next) // 단추를 눌러도, 화면 아무 데나 눌러도 넘어간다
  next()
  closeMoments = close
  host.append(layer)
}

type MomentView = { kicker: string; art: HTMLElement; name: string; text: string; tag?: string; sfx: 'sfx_merge' | 'sfx_order' | 'sfx_wave_start' }
function momentView(m: Moment): MomentView {
  if (m.kind === 'medal') return { kicker: '훈장 수여', art: medalIcon(m.id), name: MEDALS[m.id].name, text: `${MEDALS[m.id].how}.`, tag: `호칭 “${MEDALS[m.id].title}”`, sfx: 'sfx_order' }
  if (m.kind === 'elite') {
    const e = ELITES.find((x) => x.id === m.id)!
    return { kicker: '정예 병과 증명', art: elitePortrait(e.id, true), name: e.name, text: `${e.lure}.`, tag: e.ready ? '출전 편성의 금색 자리에 섭니다' : '합류 준비 중', sfx: 'sfx_merge' }
  }
  if (m.kind === 'front') {
    const f = FRONTS[m.front]!
    return { kicker: m.open ? '다음 전선이 열렸습니다' : '다음 전선', art: frontScene(m.front), name: f.name, text: f.about, tag: m.open ? f.order : '준비 중', sfx: 'sfx_wave_start' }
  }
  // 계급 이름이 그대로인 진급(병장 → 분대장)은 호칭으로 말한다
  const [was, now] = [CAREER_RANKS[m.done - 1]!, CAREER_RANKS[m.done]!]
  const art = el('div', 'rank-patch')
  for (let k = 0; k <= Math.min(m.done, CAREER_RANKS.length - 2); k++) art.append(el('span', 'rank-bar'))
  return { kicker: now.name === was.name ? '새 직책' : '진급 신고', art, name: now.name === was.name ? now.title : `${was.name} → ${now.name}`, text: now.name === was.name ? '더 많은 전우를 이끈다.' : `이제 “${now.title}”입니다.`, sfx: 'sfx_merge' }
}

export function askRevive(onYes: () => void, onNo: () => void): void {
  const r = ensureRefs()
  if (!r) return

  r.reviveBackdrop.innerHTML = ''
  const card = document.createElement('div')
  card.className = 'ui-modal-card'

  const header = document.createElement('div')
  header.className = 'modal-header lose'
  header.textContent = '저지선 모두 소진 — 긴급 부활'

  const body = document.createElement('div')
  body.className = 'modal-body'

  const desc = document.createElement('div')
  desc.className = 'modal-stat-row'
  desc.innerHTML = `<span class="modal-stat-label">부활 효과</span><span class="modal-stat-val">가운데 저지선 ${REWARD.reviveLines.length}개 복구</span>`

  const note = document.createElement('div')
  note.className = 'modal-note'
  note.textContent = hasAds()
    ? '광고를 끝까지 보면 부활합니다'
    : isNative()
      ? '작전 지원으로 부활 기회가 1회 제공됩니다'
      : '웹 체험판에서는 광고 없이 부활을 체험할 수 있습니다'

  body.append(desc, note)

  const actions = document.createElement('div')
  actions.className = 'modal-actions'

  const yesBtn = document.createElement('button')
  yesBtn.type = 'button'
  yesBtn.className = 'mil-btn brass'
  yesBtn.textContent = hasAds() ? '📺 광고 보고 부활' : isNative() ? '작전 지원 부활' : '체험 부활'
  yesBtn.addEventListener('click', () => {
    if (yesBtn.disabled) return
    yesBtn.disabled = true
    noBtn.disabled = true
    void watchAd('revive').then((ok) => {
      r.reviveBackdrop.classList.add('hidden')
      if (ok) onYes()
      else onNo()
    })
  })

  const noBtn = document.createElement('button')
  noBtn.type = 'button'
  noBtn.className = 'mil-btn'
  noBtn.textContent = '포기'
  noBtn.addEventListener('click', () => {
    r.reviveBackdrop.classList.add('hidden')
    onNo()
  })

  actions.append(yesBtn, noBtn)
  card.append(header, body, actions)
  r.reviveBackdrop.appendChild(card)
  r.reviveBackdrop.classList.remove('hidden')
}

// 전투 제어: BattleScene이 시작할 때 bindBattle(ctl), 끝날 때 bindBattle(null)을 부른다.
// HUD의 일시정지·2배속 버튼, 일시정지 모달(계속·포기), 전투 중 뒤로가기, 광고 보상 버튼은 B가 그리고 이 함수들을 부른다.
export type BattleCtl = {
  pause(): void
  resume(): void
  setSpeed(s: 1 | 2): void
  quit(): void          // 포기 → A가 결과 화면(result)으로 간다
  adReroll(): void      // 광고를 끝까지 본 뒤 B가 부른다. A가 무료 리롤 1회를 적용한다
  adSupply(): void      // 광고를 끝까지 본 뒤 B가 부른다. A가 보급 +5를 적용한다
  fireSupport?(): void  // M3(선택): HUD "K9 포격" 버튼
  // v2(선택). 없으면 버튼을 그리지 않는다
  grenade?(): void      // 전투: 던질 지점 고르기 시작. 다시 누르면 취소
  takeCover?(): void    // 전투: 전원 엄폐 즉시 발동
  buildCover?(): void   // 준비: 엄폐물 세울 칸 고르기 시작. 다시 누르면 취소
  skip?(): void         // 훈련 건너뛰기. 있으면 훈련 화면으로 그린다(§6.7)
}

// v2 작전 카드 3장 중 1장 고르기. null이면 닫고 콜백을 버린다. 고르는 동안 게임시간은 A가 멈춘다
export type OrderOffer = { id: string; name: string; desc: string; style: string; tier: 1 | 2 | 3; now?: string } // now: 지금 편성에 얼마나 듣는지
export function chooseOrder(offers: OrderOffer[] | null, onPick?: (id: string) => void): void {
  orderPick = undefined
  const r = ensureRefs()
  if (!r) return
  r.orderBackdrop.replaceChildren()
  r.orderBackdrop.classList.add('hidden')
  if (!offers || offers.length === 0) return
  cardInfo(null)
  triggerHaptic(() => hapticImpact('medium'))
  orderPick = onPick

  const panel = el('div', 'ui-modal-card order-panel')
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-modal', 'true')
  panel.setAttribute('aria-label', '작전 카드 선택')
  const options = el('div', 'order-options')
  for (const o of offers) {
    const btn = el('button', `mil-btn order-option tier-${o.tier}`)
    btn.type = 'button'
    btn.setAttribute('data-order-id', o.id)
    btn.append(
      el('span', 'order-name', o.name),
      el('span', 'order-tier', `${o.style} · ${ORDER_TIER_NAMES[o.tier]}`),
      el('span', 'order-desc', o.desc)
    )
    if (o.now) btn.append(el('span', 'order-now', o.now))
    btn.addEventListener('click', () => {
      // 한 번만 처리한다. 이미 고른 창, 일시정지 중, 끝난 판의 버튼은 무시한다
      if (!onPick || orderPick !== onPick || !r.pauseBackdrop.classList.contains('hidden')) return
      triggerHaptic(() => hapticImpact('medium'))
      chooseOrder(null)
      onPick(o.id)
    })
    options.append(btn)
  }
  panel.append(
    el('div', 'modal-header', '작전 카드 선택'),
    el('div', 'modal-note', '한 장을 고르면 이번 판이 끝날 때까지 효과가 남습니다.'),
    options
  )
  r.orderBackdrop.append(panel)
  r.orderBackdrop.classList.remove('hidden')
}

// v2 첫 판 안내 한 줄. null이면 닫는다. anchor는 가리킬 곳이다
// only: 켜 둘 명령 버튼(훈련), confirm: 읽고 누르는 말풍선이면 "확인"이 하는 일
export type CoachStep = { id: string; text: string; anchor: 'field' | 'top' | 'shop' | 'go' | 'command'; only?: CommandId; confirm?: () => void }
export function coach(step: CoachStep | null): void {
  coachStep = step
  const r = ensureRefs()
  if (!r) return
  r.coachEl.textContent = ''
  if (step?.confirm) {
    const ok = el('button', 'mil-btn action-go coach-confirm', '확인')
    ok.type = 'button'
    ok.addEventListener('click', step.confirm)
    r.coachEl.append(el('span', '', step.text), ok)
  } else r.coachEl.textContent = step?.text ?? ''
  placeCoach()
}

// 처음 만나는 적 안내. 적 진입 구역 위에 뜨고, 누르면 닫힌다. null이면 닫는다. 그림은 가로로 이어진 프레임의 첫 장만 보인다
export type EnemyGuideItem = { id: string; name: string; act: string; tip: string; img: string }
export function enemyGuide(items: EnemyGuideItem[] | null, onClose?: () => void): void {
  const r = ensureRefs()
  if (!r) return
  r.guideEl.replaceChildren()
  r.guideEl.classList.toggle('hidden', !items?.length)
  r.guideEl.onclick = null
  if (!items?.length) return
  r.guideEl.append(el('div', 'enemy-guide-title', '처음 만나는 적'))
  for (const it of items) {
    const row = el('div', 'enemy-guide-row')
    const img = el('span', 'enemy-guide-img')
    if (artKeys.size === 0 || artKeys.has(it.img)) img.style.backgroundImage = `url(/assets/${it.img}.png)`
    else img.textContent = it.name.split(' ').at(-1)![0]! // 아직 그림이 없는 적
    const text = el('div', 'enemy-guide-text')
    text.append(el('b', '', it.name), el('span', '', it.act), el('span', 'enemy-guide-tip', it.tip))
    row.append(img, text)
    r.guideEl.append(row)
  }
  r.guideEl.onclick = () => {
    enemyGuide(null)
    onClose?.()
  }
}

// 훈련 마무리 화면. 누르면 생활관으로 간다
export function trainingEnd(onClose: () => void): void {
  const r = ensureRefs()
  if (!r) return
  triggerHaptic(() => hapticNotification('success'))
  r.resultBackdrop.replaceChildren()
  const card = el('div', 'ui-modal-card training-end')
  const go = el('button', 'mil-btn action-go training-end-btn', TRAINING.end.button)
  go.type = 'button'
  go.addEventListener('click', () => {
    if (go.disabled) return
    go.disabled = true
    r.resultBackdrop.classList.add('hidden')
    onClose()
  })
  card.append(el('div', 'modal-header win', TRAINING.end.title), el('p', 'training-end-text', TRAINING.end.text), go)
  r.resultBackdrop.append(card)
  r.resultBackdrop.classList.remove('hidden')
}

export function bindBattle(ctl: BattleCtl | null): void {
  if (ctl !== currentCtl || ctl === null) dropChoices()
  if (ctl === null) {
    baseDangerTriggered = false
    fighting = false
  }
  currentCtl = ctl
  ensureRefs()
  syncCtlButtons()
  syncDock()
}

export function lobby(): void {
  dropChoices()
  currentCtl = null
  shopOpen = false
  fighting = false
  baseDangerTriggered = false
  lastHud = null
  if (bannerTimer !== null) {
    clearTimeout(bannerTimer)
    bannerTimer = null
  }
  if (defconFlashTimer !== null) {
    clearTimeout(defconFlashTimer)
    defconFlashTimer = null
  }
  const r = ensureRefs()
  if (r) {
    r.hudEl.classList.add('hidden')
    syncDock(true)
    cardInfo(null)
    r.bannerEl.classList.add('hidden')
    r.defconFlashEl.classList.remove('active')
    r.defconFlashEl.classList.add('hidden')
    r.pauseBackdrop.classList.add('hidden')
    r.reviveBackdrop.classList.add('hidden')
    r.resultBackdrop.classList.add('hidden')
    syncCtlButtons()
  }
  void showLobby()
}

// 레인 B 전용: 안드로이드 뒤로가기 종료 확인 모달 (T-101 할 일 6)
export function confirmExit(onYes: () => void, onNo: () => void): void {
  const r = ensureRefs()
  if (!r) return

  r.exitBackdrop.innerHTML = ''
  const card = document.createElement('div')
  card.className = 'ui-modal-card'

  const header = document.createElement('div')
  header.className = 'modal-header'
  header.textContent = '종료 확인'

  const body = document.createElement('div')
  body.className = 'modal-body'

  const note = document.createElement('div')
  note.className = 'modal-note'
  note.textContent = '데프콘 2 작전을 종료하시겠습니까?'
  body.appendChild(note)

  const actions = document.createElement('div')
  actions.className = 'modal-actions'

  const noBtn = document.createElement('button')
  noBtn.type = 'button'
  noBtn.className = 'mil-btn action-go'
  noBtn.textContent = '계속'
  noBtn.addEventListener('click', () => {
    r.exitBackdrop.classList.add('hidden')
    onNo()
  })

  const yesBtn = document.createElement('button')
  yesBtn.type = 'button'
  yesBtn.className = 'mil-btn'
  yesBtn.textContent = '나가기'
  yesBtn.addEventListener('click', () => {
    r.exitBackdrop.classList.add('hidden')
    onYes()
  })

  actions.append(noBtn, yesBtn)
  card.append(header, body, actions)
  r.exitBackdrop.appendChild(card)
  r.exitBackdrop.classList.remove('hidden')
}

export function handleBack(onExit: () => void): void {
  if (endingBack()) return
  if (closeMoments) return closeMoments()
  if (refs && !refs.cardInfoBackdrop.classList.contains('hidden')) {
    cardInfo(null)
    return
  }
  if (closeEliteStage() || closePanel()) return
  if (currentCtl) {
    currentCtl.pause()
    openPauseModal()
    return
  }
  confirmExit(onExit, () => {})
}

// 선택은 한 번만 처리한다. 숨겨진 옛 버튼과 종료된 판의 콜백은 폐기한다.
let specialtyPick: ((spec: 'A' | 'B') => void) | undefined
export function chooseSpecialty(
  request: { card: string; rank: number; name?: string } | null,
  onPick?: (spec: 'A' | 'B') => void
): void {
  specialtyPick = undefined
  const r = ensureRefs()
  if (!r) return
  r.specialtyBackdrop.replaceChildren()
  r.specialtyBackdrop.classList.add('hidden')
  if (!request) return
  cardInfo(null)
  const choices = specialty(request.card)
  if (!choices) return
  triggerHaptic(() => hapticImpact('medium'))
  specialtyPick = onPick
  const panel = document.createElement('div')
  panel.className = 'ui-modal-card specialty-card'
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-modal', 'true')
  panel.setAttribute('aria-label', '특기 선택')
  const header = document.createElement('div')
  header.className = 'modal-header'
  header.textContent = `${getCharacterName(request.card, request.rank, request.name)} · ${getRankName(request.rank)}`
  const note = document.createElement('div')
  note.className = 'modal-note'
  note.textContent = '특기를 선택하십시오. 선택하는 동안 작전은 멈춥니다.'
  const options = document.createElement('div')
  options.className = 'specialty-options'
  for (const spec of ['A', 'B'] as const) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'mil-btn specialty-option'
    const name = document.createElement('strong')
    name.textContent = `${spec} · ${choices[spec].name}`
    const description = document.createElement('span')
    description.textContent = choices[spec].description
    button.append(name, description)
    button.addEventListener('click', () => {
      if (!panel.isConnected || !specialtyPick || !r.pauseBackdrop.classList.contains('hidden')) return
      const pick = specialtyPick
      options.querySelectorAll('button').forEach((b) => { b.disabled = true })
      triggerHaptic(() => hapticImpact('medium'))
      chooseSpecialty(null)
      pick(spec)
    })
    options.append(button)
  }
  panel.append(header, note, options)
  r.specialtyBackdrop.append(panel)
  r.specialtyBackdrop.classList.remove('hidden')
  options.querySelector('button')?.focus()
}
