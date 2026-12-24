import { fetchAvailableAssets } from '../assets'
import { eliteOf, elitesOf, frontOf, frontOpen, levelOf, meritOf } from '../career'
import { playBgm, playSfx, setSettings, type SfxKey } from '../audio'
import { CARDS, ROOKIE, SQUAD, UNLOCK, type CardKey } from '../data'
import { ELITES, FRONTS, FRONT_UNLOCKS, LEVELS, type EliteId } from '../data-career'
import { buyItem, ITEMS, ITEM_KEYS, ownsItem, priceOf } from '../data-locker'
import { debug } from '../debug'
import { loadRuns } from '../battle/persist'
import { clock, josa, notWonWith, RESULT_NAMES } from '../goals'
import { stageOf, WAVES } from '../stages'
import { defaultSave, load, offersTraining, patchSave, save, type Save } from '../save'
import { hapticImpact, hapticSelection } from '../platform'
import { nextUnlock } from '../rules'
import { isRecommended, RECOMMENDED, squadBranches, squadGap, squadPool } from '../squad'
import { eliteHow, eliteSlot, eliteStage, usableElites } from './elite'
import { endingFirst } from './ending'
import { frontMapBody } from './front-map'
import { levelBadge, trainable, trainTo } from './growth'
import { itemSvg } from './locker'
import { elitePortrait } from './medal'
import { cardInfo, soldierCard } from './screens'
import {
  ALL_CARDS,
  formatBriefingText,
  getCardInitial,
  getCardName,
  getCardRoleMeta,
  loadAlarmFx,
  mergeUnlockedCards,
  sanitizeRookieName,
  saveAlarmFx,
} from './helpers'

const LOCAL_UNLOCKED_KEY = 'd2_unlocked'
export const PRIVACY_POLICY_URL = 'https://newbie-defense.vercel.app/privacy.html'
export const SUPPORT_URL = 'https://newbie-defense.vercel.app/support.html'

export const BRIEFING_CUTS = [
  {
    key: 'brief_1',
    sfx: 'sfx_siren',
    tag: '01 / 04 · 자대 배치 첫날 밤',
    title: '낯선 생활관, 갑작스러운 경보',
    text: '6주 기초군사훈련을 마친 신병 {이름}. 자대 배치 첫날 밤, 생활관 스피커가 울린다.\n"실제 상황, 실제 상황. 데프콘 2 발령. 데프콘 2 발령."',
  },
  {
    key: 'brief_2',
    sfx: 'sfx_siren',
    tag: '02 / 04 · 화스트 페이스',
    title: '창밖이 번쩍였다',
    text: '군장을 싸기도 전에 포성이 생활관을 흔든다.\n동료들이 장비를 챙기고 방어 위치로 향한다.',
  },
  {
    key: 'brief_3',
    sfx: 'sfx_radio',
    tag: '03 / 04 · 위병소 긴급 무전',
    title: '정문이 뚫리고 있다',
    text: '“···북방연합군, 정문으로 진입 중.\n즉각 대응 바람.” 무전이 끊겼다.',
  },
  {
    key: 'brief_4',
    sfx: 'sfx_radio',
    tag: '04 / 04 · 첫 전투 투입',
    title: '이제, 네가 막아야 한다',
    text: '손에 든 건 K2 한 자루.\n동료를 배치하고 위병소를 사수하라.',
  },
] as const

let currentSave: Save = defaultSave()
let onDeployCallback: ((training: boolean) => void) | null = null
let overlayEl: HTMLElement | null = null
let availableAssets: Set<string> | null = null
let briefingRequest = 0

function getUiRoot(): HTMLElement | null {
  if (typeof document === 'undefined') return null
  return document.getElementById('ui')
}

function ensureOverlay(): HTMLElement | null {
  const root = getUiRoot()
  if (!root) return null
  if (overlayEl && root.contains(overlayEl)) {
    return overlayEl
  }
  const el = document.createElement('div')
  el.className = 'ui-lobby-overlay hidden'
  root.appendChild(el)
  overlayEl = el
  return el
}

async function ensureAvailableAssets(): Promise<Set<string>> {
  if (availableAssets) return availableAssets
  const list = await fetchAvailableAssets()
  availableAssets = new Set(list)
  return availableAssets
}

function readLocalUnlockedRaw(): string | null {
  if (typeof localStorage === 'undefined') return null
  try {
    return localStorage.getItem(LOCAL_UNLOCKED_KEY)
  } catch {
    return null
  }
}

function playBriefingSfxIfPresent(sfxKey: string, assets: Set<string>): void {
  if (!assets.has(sfxKey)) return
  try {
    playSfx(sfxKey as SfxKey)
  } catch {
    // 파일이 없거나 재생 실패 시 무시
  }
}

export function bindDeploy(onDeploy: (training: boolean) => void): void {
  onDeployCallback = onDeploy
}

export function hideLobbyOverlay(): void {
  briefingRequest++
  if (!overlayEl) return
  overlayEl.classList.add('hidden')
  overlayEl.innerHTML = ''
}

export function showFirstRun(): void {
  const wrap = ensureOverlay()
  if (!wrap) return

  wrap.innerHTML = ''
  wrap.className = 'ui-lobby-overlay mode-first-run'

  const card = document.createElement('div')
  card.className = 'first-run-card'

  const badge = document.createElement('div')
  badge.className = 'first-run-badge'
  badge.textContent = '제77보병사단 · 신병 전입 신고'

  const title = document.createElement('h1')
  title.className = 'first-run-title'
  title.textContent = '신병 성명 입력'

  const desc = document.createElement('label')
  desc.className = 'first-run-label'
  desc.setAttribute('for', 'rookie-name-input')
  desc.textContent = '성명 (1~6자, 비우면 기본값 "김신병")'

  const input = document.createElement('input')
  input.id = 'rookie-name-input'
  input.type = 'text'
  input.className = 'first-run-input'
  input.maxLength = 6
  input.placeholder = '김신병'
  input.value = sanitizeRookieName(currentSave.name)

  const notices = document.createElement('div')
  notices.className = 'first-run-notices'

  const noticeFiction = document.createElement('p')
  noticeFiction.className = 'first-run-notice-line'
  noticeFiction.textContent = '이 게임은 허구이며 실제 인물·부대·사건과 관계없습니다.'

  const noticeAi = document.createElement('p')
  noticeAi.className = 'first-run-notice-line'
  noticeAi.textContent = '일부 그래픽과 소리는 생성형 AI로 제작되었습니다.'

  notices.append(noticeFiction, noticeAi)

  const confirmBtn = document.createElement('button')
  confirmBtn.type = 'button'
  confirmBtn.className = 'mil-btn action-go first-run-confirm-btn'
  confirmBtn.textContent = '확인'
  confirmBtn.addEventListener('click', () => {
    const cleanName = sanitizeRookieName(input.value)
    currentSave = {
      ...currentSave,
      name: cleanName,
      firstRun: false,
    }
    void save(currentSave).then(() => {
      void showBriefing(0, true)
    })
  })

  card.append(badge, title, desc, input, notices, confirmBtn)
  wrap.appendChild(card)
}

// first: 이름을 막 적은 사람. 끝까지 보든 건너뛰든 훈련으로 이어진다
export async function showBriefing(cutIndex = 0, first = false): Promise<void> {
  const wrap = ensureOverlay()
  if (!wrap) return
  const training = first && debug.coach !== false
  const leave = async (): Promise<void> => (training ? startTraining() : showLobby())

  if (cutIndex < 0 || cutIndex >= BRIEFING_CUTS.length) {
    await leave()
    return
  }

  panelOpen = true
  const request = ++briefingRequest
  const assets = await ensureAvailableAssets()
  if (request !== briefingRequest) return
  const cut = BRIEFING_CUTS[cutIndex]!
  playBriefingSfxIfPresent(cut.sfx, assets)

  wrap.innerHTML = ''
  wrap.className = 'ui-lobby-overlay mode-briefing'

  const stage = document.createElement('div')
  stage.className = `briefing-stage cut-${cutIndex + 1}`

  const art = document.createElement('div')
  art.className = 'briefing-art'
  const image = document.createElement('img')
  image.alt = cut.title
  image.className = 'briefing-image'
  image.addEventListener('error', () => { image.remove(); art.classList.add('missing-art') })
  if (assets.has(cut.key)) image.src = `/assets/${cut.key}.png`
  else art.classList.add('missing-art')
  if (assets.has(cut.key)) art.appendChild(image)
  stage.appendChild(art)

  const topBar = document.createElement('div')
  topBar.className = 'briefing-top-bar'

  const stepTag = document.createElement('span')
  stepTag.className = 'briefing-step-tag'
  stepTag.textContent = cut.tag

  const skipBtn = document.createElement('button')
  skipBtn.type = 'button'
  skipBtn.className = 'mil-btn briefing-skip-btn'
  skipBtn.textContent = '건너뛰기'
  skipBtn.addEventListener('click', (e) => {
    e.stopPropagation()
    if (advanced) return
    advanced = true
    briefingRequest++
    void leave()
  })

  topBar.append(stepTag, skipBtn)

  const contentCard = document.createElement('div')
  contentCard.className = 'briefing-card'

  const titleEl = document.createElement('h1')
  titleEl.className = 'briefing-title'
  titleEl.textContent = cut.title

  const textEl = document.createElement('p')
  textEl.className = 'briefing-text'
  textEl.textContent = formatBriefingText(cut.text, currentSave.name)

  const hintEl = document.createElement('button')
  hintEl.type = 'button'
  hintEl.className = 'briefing-tap-hint'
  hintEl.textContent =
    cutIndex + 1 < BRIEFING_CUTS.length
      ? '다음 장면 →'
      : training ? '훈련 시작 →' : '생활관으로 이동 →'

  contentCard.append(titleEl, textEl, hintEl)
  stage.append(topBar, contentCard)

  let advanced = false
  const advance = (): void => {
    if (advanced) return
    advanced = true
    if (cutIndex + 1 < BRIEFING_CUTS.length) {
      void showBriefing(cutIndex + 1, first)
    } else {
      void leave()
    }
  }
  hintEl.addEventListener('click', (event) => { event.stopPropagation(); advance() })
  art.addEventListener('click', advance)

  wrap.appendChild(stage)
  // 컷이 바뀌면 버튼도 새로 생긴다. 키보드로도 연속해서 넘길 수 있다.
  hintEl.focus({ preventScroll: true })
}

// 걷는 생활관(T-109): showLobby는 저장을 읽고 걷는 씬을 시작한다. 메뉴는 구역 앞에서 여는 패널이다
export type PanelKind = 'codex' | 'board' | 'admin' | 'px'

let onWalkCallback: (() => void) | null = null
let panelOpen = false

export function bindWalk(onWalk: () => void): void {
  onWalkCallback = onWalk
}

export const getLobbySave = (): Save => currentSave
// 주소로 화면을 바로 열어도(?scene=battle) 결과 화면이 저장된 기록을 본다
export const adoptSave = (s: Save): void => { currentSave = s }
// 판이 끝나면 전투가 저장한 값(최고 기록·해금) 위에 고칠 것만 얹는다. 이어서 다시 투입해도 지난 기록이 맞는다
export async function afterBattle(change: (s: Save) => Save): Promise<void> {
  currentSave = await patchSave(change)
}
// 생활관에서 고친 것(들은 이야기·관물대·PX)은 모두 이 길로 적는다. 바로 보이고, 그 사이의 다른 저장과 섞여도 남는다
export function updateSave(change: (s: Save) => Save): void {
  currentSave = change(currentSave)
  if (sandbox) return
  void patchSave(change).catch(() => {})
}
// 견본(demo.ts): 가짜 저장으로 생활관의 창을 연다. 진짜 저장에는 아무것도 적지 않는다
let sandbox = false
export function previewLobby(s: Save, step?: 'squad' | PanelKind): void {
  sandbox = true
  currentSave = s
  if (step === 'squad') pickSquad()
  else if (step) openPanel(step)
  else onWalkCallback?.()
}
export const isPanelOpen = (): boolean => panelOpen

// 출전 준비: 걷는 화면 어디서나 같은 동작. 갈 수 있는 전선이 둘 이상이면 지도에서 먼저 고른다
export function deploy(): void {
  if (FRONTS.filter((_, i) => frontOpen(currentSave, i)).length > 1) openMap(pickSquad)
  else pickSquad()
}

// 전선 지도. 갈 수 있는 전선을 고르면 적어 두고 닫는다. 출전 준비로 열었으면 편성으로 이어진다
function openMap(next?: () => void): void {
  showPanel('전선 지도', frontMapBody(currentSave, (front) => {
    updateSave((s) => ({ ...s, front }))
    closePanel()
    next?.()
  }))
}
// 이번에 나갈 전선. 단추·출입구·방송이 이것에 맞춘다
export const nowFront = (): (typeof FRONTS)[number] => FRONTS[frontOf(currentSave)]!
// 철책 돌파부터는 우리가 나아간다. 방송과 알림의 말이 달라진다
export const advancing = (): boolean => !!stageOf(frontOf(currentSave)).words

// 데려갈 카드를 골라야 할 만큼 해금했거나 함께 갈 정예가 있으면 편성 화면을 먼저 연다
function pickSquad(): void {
  const unlocked = squadUnlocked()
  if (unlocked.length > SQUAD.min || usableElites(currentSave).length > 0) openSquad(unlocked)
  else void launch(squadPool(unlocked, currentSave.squad))
}

export const squadUnlocked = (): CardKey[] => {
  const keys = mergeUnlockedCards(currentSave.unlocked, readLocalUnlockedRaw())
  return ALL_CARDS.filter((c) => debug.unlock === 'all' || keys.includes(c))
}

// 전투는 시작할 때 저장을 다시 읽는다. 편성 저장이 끝난 뒤에 넘어가야 방금 고른 편성이 쓰인다
let launching = false
// elite: 정예 자리를 건드렸을 때만 넘긴다(null이면 두고 간다). 건드리지 않았으면 나중에 얻은 정예가 저절로 선다
async function launch(squad: CardKey[], elite?: EliteId | null): Promise<void> {
  if (launching || sandbox) return
  launching = true
  if (currentSave.settings.haptic) void hapticImpact('heavy')
  if (elite !== undefined && (debug.squad || debug.elite)) debug.elite = elite ?? 'none'
  if (debug.squad) debug.squad = squad // ?squad=로 연 동안에는 고른 편성을 이 페이지에서만 쓰고 저장하지 않는다
  else {
    currentSave = { ...currentSave, squad, ...(elite === undefined || debug.elite ? {} : { elite: elite ?? '' }) }
    await save(currentSave).catch(() => {}) // 저장에 실패해도 출전은 막지 않는다
  }
  launching = false
  goBattle(false)
}

function goBattle(training: boolean): void {
  if (sandbox) return
  playBgm(null)
  closePanel()
  hideLobbyOverlay()
  onDeployCallback?.(training)
}

export const startTraining = (): void => goBattle(true)

export async function showLobby(): Promise<void> {
  sandbox = false
  currentSave = await load()
  setSettings({ bgm: currentSave.settings.bgm, sfx: currentSave.settings.sfx })
  playBgm('bgm_lobby')
  closePanel()
  hideLobbyOverlay()
  onWalkCallback?.()
  const card = debug.uiStep?.startsWith('card:') ? debug.uiStep.slice(5) : ''
  if (card in CARDS) {
    debug.uiStep = undefined
    showSoldier(card as CardKey)
  }
  const step = debug.uiStep
  if (step === 'squad' || step === 'map' || (step && step in PANELS)) {
    debug.uiStep = undefined // 전투에서 돌아올 때 다시 뜨지 않게 한 번만 연다
    if (step === 'squad') pickSquad()
    else if (step === 'map') openMap()
    else openPanel(step as PanelKind)
  }
  endingFirst(() => playBgm('bgm_lobby')) // 전쟁을 끝낸 사람은 전역부터 한다
}

// 생활관 그림을 다 받은 뒤 WalkScene이 부른다. 받는 중에 훈련으로 넘어가면 같은 그림을 두 번 받는다
export function lobbyReady(): void {
  if (!panelOpen && offersTraining(currentSave) && debug.coach !== false) offerTraining()
}

// 이미 플레이한 저장에 한 번만 권한다. 띄우는 순간 적어 두어 어떻게 닫아도 다시 묻지 않는다
function offerTraining(): void {
  currentSave = { ...currentSave, training: 'offered' }
  void save(currentSave).catch(() => {})
  const box = el('div', 'lobby-panel-stack training-offer')
  const go = el('button', 'mil-btn action-go training-offer-go', '훈련하기') as HTMLButtonElement
  const later = el('button', 'mil-btn training-offer-later', '나중에') as HTMLButtonElement
  go.type = later.type = 'button'
  go.addEventListener('click', startTraining)
  later.addEventListener('click', () => closePanel())
  box.append(el('p', 'training-offer-text', '전투 방법을 직접 해 보며 익히는 짧은 훈련입니다.'), el('p', 'lobby-panel-note', '나중에 게시판에서 다시 할 수 있습니다. 지금 기록은 그대로입니다.'), go, later)
  showPanel('훈련 한 판', box)
}

// 정예를 고르는 화면. 뒤로 가기는 이것만 닫고 고르던 편성은 남긴다
let closeStage: (() => void) | null = null
export function closeEliteStage(): boolean {
  const was = closeStage
  was?.()
  return was !== null
}

export function closePanel(): boolean {
  closeEliteStage()
  const was = panelOpen
  panelOpen = false
  if (was) {
    cardInfo(null)
    hideLobbyOverlay()
  }
  return was
}

const el = (tag: string, cls: string, text?: string): HTMLElement => {
  const e = document.createElement(tag)
  e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

// 카드 그림. 그림 파일이 없으면 머리글자가 남는다
function cardIcon(card: CardKey): HTMLElement {
  const icon = el('div', 'lobby-codex-icon', getCardInitial(card))
  const image = document.createElement('img')
  image.src = `/assets/card_${card}.png`
  image.alt = ''
  image.addEventListener('error', () => image.remove(), { once: true })
  icon.appendChild(image)
  icon.setAttribute('data-card', card)
  icon.append(levelBadge(cardLevel(card)))
  return icon
}

// 보여 줄 병과 레벨. ?level=이 있으면 그것이다
export const cardLevel = (card: CardKey): number => (debug.level ? Math.min(LEVELS.max, debug.level) : levelOf(currentSave, card))
// 지금 유공으로 올릴 수 있는 해금 병과
export const trainableNow = (): CardKey[] => trainable(currentSave, squadUnlocked())

// 도감과 출전 편성이 여는 병사 소개. 여기서만 교육할 수 있다
const showSoldier = (card: CardKey): void => soldierCard(card, {
  name: card === 'rifle' ? currentSave.name : undefined,
  growth: debug.level ? undefined : { save: getLobbySave, raise: (want) => raiseCard(card, want) },
})
function raiseCard(card: CardKey, want: number): void {
  updateSave(trainTo(card, want))
  if (levelOf(currentSave, card) !== want) return
  playSfx(want === LEVELS.max ? 'sfx_order' : 'sfx_merge')
  if (currentSave.settings.haptic) void hapticImpact('heavy')
  paintLevels()
}
// 뒤에 떠 있는 도감·편성 카드의 레벨과 "올릴 수 있음" 표시를 맞춘다
function paintLevels(): void {
  const can = trainableNow()
  for (const icon of overlayEl?.querySelectorAll('.lobby-codex-icon[data-card]') ?? []) {
    const card = icon.getAttribute('data-card') as CardKey
    icon.querySelector('.lv')?.replaceWith(levelBadge(cardLevel(card)))
    icon.closest('.codex-card')?.classList.toggle('can-train', can.includes(card))
  }
}

// 정예 병과: 실력으로만 얻는다. 얻기 전에는 실루엣과 얻는 법을 보여 준다
function eliteBox(): HTMLElement {
  const box = el('section', 'elite-box')
  const mine = elitesOf(currentSave)
  const going = eliteOf(currentSave)
  const head = el('div', 'elite-head')
  head.append(el('strong', '', '정예 병과'), el('span', '', `${mine.length} / ${ELITES.length}`))
  box.append(head, el('p', 'elite-note', '실력으로만 얻습니다. 전선을 지키고 증명하세요.'))
  for (const e of ELITES) {
    const got = mine.includes(e.id)
    const row = el('div', `elite-row${got ? ' got' : ''}`)
    row.setAttribute('data-elite', e.id)
    const pic = el('div', 'elite-pic')
    pic.append(elitePortrait(e.id, got))
    const text = el('div', 'elite-text')
    text.append(el('strong', '', e.name), el('p', '', e.lure), el('small', '', got ? (!e.ready ? '증명 완료 · 합류 준비 중' : e.id === going ? '이번에 함께 갑니다' : '출전 편성에서 고를 수 있음') : eliteHow(e.id)))
    row.append(pic, text)
    box.append(row)
  }
  return box
}

// 이 병과가 어느 전선에서 열리는가
export function unlockText(card: CardKey): string {
  const front = FRONTS[FRONT_UNLOCKS.findIndex((list) => list.includes(card))]
  return front ? `${front.name} ${UNLOCK.atWave}웨이브에서 해금` : '아직 열리지 않음'
}

function codexBody(): HTMLElement {
  const unlocked = new Set(squadUnlocked())
  const grid = el('div', 'lobby-codex-grid')
  const can = trainableNow()
  for (const cardKey of ALL_CARDS) {
    const on = unlocked.has(cardKey)
    const item = el('button', `lobby-codex-card codex-card ${on ? 'unlocked' : 'locked'}${can.includes(cardKey) ? ' can-train' : ''}`) as HTMLButtonElement
    item.type = 'button'
    item.disabled = !on
    const icon = on ? cardIcon(cardKey) : el('div', 'lobby-codex-icon', '🔒')
    if (on) {
      item.addEventListener('click', () => showSoldier(cardKey))
    }
    item.append(
      icon,
      el('div', 'lobby-codex-name', getCardName(cardKey)),
      el('div', 'lobby-codex-sub', on ? '소개 · 교육' : unlockText(cardKey))
    )
    grid.appendChild(item)
  }
  const box = el('div', 'lobby-panel-stack')
  box.append(eliteBox(), el('strong', 'codex-title', `병과 ${unlocked.size} / ${ALL_CARDS.length}`), el('p', 'lobby-panel-note codex-how', '병과를 누르면 유공으로 교육해 레벨을 올릴 수 있습니다.'), grid)
  return box
}

// 최근 다섯 판, 새 판이 위. 훈련은 판 기록에 남지 않는다
const RECENT = 5
function recentRuns(): HTMLElement {
  const runs = loadRuns().slice(-RECENT).reverse()
  if (runs.length === 0) return el('p', 'lobby-panel-note recent-empty', '아직 기록이 없습니다. 이 창을 닫고 오른쪽 아래 "출전 준비"를 누르면 첫 판이 시작됩니다.')
  const box = el('div', 'recent-runs')
  box.append(el('div', 'lobby-record-label', '최근 전적 (맨 위가 마지막 판)'))
  for (const r of runs) {
    const row = el('div', `recent-run ${r.result}`)
    const bar = el('div', 'goal-bar')
    for (let w = 1; w <= WAVES.length; w++) bar.append(el('span', w <= r.wave ? 'on' : ''))
    row.append(el('strong', 'recent-result', RESULT_NAMES[r.result]), bar, el('span', 'recent-wave', `${r.wave}웨이브`), el('span', 'recent-time', clock(r.sec)))
    box.append(row)
  }
  return box
}

function boardBody(): HTMLElement {
  const box = el('div', 'lobby-panel-stack')
  const row = el('div', 'lobby-record-row')
  row.append(el('span', 'lobby-record-label', '최고 기록'), el('span', 'lobby-record-val', `웨이브 ${currentSave.bestWave}`))
  const notice = el('p', 'lobby-panel-note', currentSave.discharged ? '[당직] 전쟁은 끝났다. 지난 전선은 훈련으로 다시 설 수 있다.' : advancing() ? `[당직] ${nowFront().name} 작전 준비. 전 장병은 출동 대기.` : `[당직] ${nowFront().name}에 적 침투 징후. 전 장병은 전투 투입 준비.`)
  const map = el('button', 'mil-btn action-go lobby-map-btn', '전선 지도') as HTMLButtonElement
  map.type = 'button'
  map.addEventListener('click', () => openMap())
  const rebrief = el('button', 'mil-btn lobby-rebrief-btn', '브리핑 다시 보기') as HTMLButtonElement
  rebrief.type = 'button'
  rebrief.addEventListener('click', () => {
    closePanel()
    void showBriefing(0)
  })
  const retrain = el('button', 'mil-btn lobby-rebrief-btn lobby-retrain-btn', '훈련 다시 하기') as HTMLButtonElement
  retrain.type = 'button'
  retrain.addEventListener('click', startTraining)
  box.append(row, map, recentRuns(), notice, rebrief, retrain)
  return box
}

function adminBody(): HTMLElement {
  const box = el('div', 'lobby-panel-stack')
  const grid = el('div', 'lobby-settings-grid')
  const defs: { key: keyof Save['settings']; label: string }[] = [
    { key: 'bgm', label: 'BGM' },
    { key: 'sfx', label: '효과음' },
    { key: 'haptic', label: '진동' },
    { key: 'dmgNumbers', label: '데미지 숫자' },
  ]
  const toggle = (label: string, get: () => boolean, set: () => void): HTMLButtonElement => {
    const btn = el('button', '') as HTMLButtonElement
    btn.type = 'button'
    const paint = (): void => {
      btn.className = `mil-btn lobby-setting-btn ${get() ? 'on' : 'off'}`
      btn.textContent = `${label}: ${get() ? '켜짐' : '꺼짐'}`
    }
    paint()
    btn.addEventListener('click', () => {
      set()
      paint()
    })
    return btn
  }
  for (const d of defs) {
    grid.appendChild(
      toggle(
        d.label,
        () => currentSave.settings[d.key],
        () => {
          currentSave = { ...currentSave, settings: { ...currentSave.settings, [d.key]: !currentSave.settings[d.key] } }
          setSettings({ bgm: currentSave.settings.bgm, sfx: currentSave.settings.sfx })
          if (!sandbox) void save(currentSave)
          if (d.key === 'haptic' && currentSave.settings.haptic) {
            void hapticImpact('light')
          }
        }
      )
    )
  }
  // 비상 연출(붉은 비상등·방송 자막): 기기별 설정이라 세이브 형식과 따로 localStorage에 둔다
  let alarm = loadAlarmFx()
  grid.appendChild(
    toggle(
      '비상 연출',
      () => alarm,
      () => {
        alarm = !alarm
        saveAlarmFx(alarm)
      }
    )
  )
  const links = el('div', 'lobby-settings-links')
  const privacyBtn = el('button', 'mil-btn lobby-link-btn', '개인정보 처리방침') as HTMLButtonElement
  privacyBtn.type = 'button'
  privacyBtn.addEventListener('click', () => {
    window.open(PRIVACY_POLICY_URL, '_blank', 'noopener,noreferrer')
  })
  const supportBtn = el('button', 'mil-btn lobby-link-btn', '고객 지원 · 문의') as HTMLButtonElement
  supportBtn.type = 'button'
  supportBtn.addEventListener('click', () => {
    window.open(SUPPORT_URL, '_blank', 'noopener,noreferrer')
  })
  links.append(privacyBtn, supportBtn)
  const credits = el('footer', 'lobby-credits')
  credits.append(
    el('div', '', '이 게임은 허구이며 실제 인물·부대·사건과 관계없습니다.'),
    el('div', '', '일부 그래픽과 소리는 생성형 AI로 제작되었습니다.'),
    el('div', '', '오픈소스: Phaser (MIT) · Capacitor (MIT)')
  )
  box.append(grid, links, credits)
  return box
}

// PX: 유공으로 관물대에 놓을 물건을 산다. 사고 나면 그 자리에서 다시 그린다
function pxBody(): HTMLElement {
  const box = el('div', 'lobby-panel-stack')
  const paint = (said = '유공으로 물건을 사거나, 병과 도감에서 병사를 교육합니다. 물건은 싸우는 힘을 바꾸지 않습니다.'): void => {
    const merit = meritOf(currentSave)
    const purse = el('div', 'lobby-record-row')
    purse.append(el('span', 'lobby-record-label', '가진 유공'), el('span', 'lobby-record-val', String(merit)))
    const shelf = el('div', 'px-shelf')
    const goods = ITEM_KEYS.filter((id) => priceOf(id) !== null).sort((a, b) => priceOf(a)! - priceOf(b)!)
    for (const id of goods) {
      const price = priceOf(id)!
      const mine = ownsItem(currentSave, id)
      const row = el('div', 'px-row')
      const pic = el('div', 'px-pic')
      pic.innerHTML = itemSvg(id)
      const text = el('div', 'px-text')
      text.append(el('strong', '', ITEMS[id].name), el('p', '', ITEMS[id].about))
      const buy = el('button', 'mil-btn px-buy', mine ? '가짐' : `유공 ${price}`) as HTMLButtonElement
      buy.type = 'button'
      buy.setAttribute('data-buy', id)
      buy.disabled = mine || merit < price
      buy.classList.toggle('action-go', !buy.disabled)
      buy.addEventListener('click', () => {
        updateSave((s) => buyItem(s, id))
        playSfx('sfx_buy')
        if (currentSave.settings.haptic) void hapticSelection()
        paint(`${josa(ITEMS[id].name, '을', '를')} 샀습니다. 내 관물대에서 놓아 보세요.`)
      })
      row.append(pic, text, buy)
      shelf.append(row)
    }
    const next = nextUnlock(squadUnlocked(), FRONTS.length - 1)
    const note = el('p', 'lobby-panel-note', said)
    note.setAttribute('role', 'status')
    box.replaceChildren(purse, note, shelf, el('p', 'lobby-panel-note px-how', '유공은 웨이브를 막아 내면 얻습니다. 처음 막은 웨이브에서 많이 받습니다.'), el('p', 'lobby-panel-note px-next', next ? `다음 병과 ${getCardName(next)}: ${unlockText(next)}` : '보급 병과를 모두 열었습니다.'))
  }
  paint()
  return box
}

const PANELS: Record<PanelKind, { title: string; body: () => HTMLElement }> = {
  codex: { title: '병과 도감', body: codexBody },
  board: { title: '게시판', body: boardBody },
  admin: { title: '행정반 · 설정', body: adminBody },
  px: { title: 'PX', body: pxBody },
}

// 구역 앞에서 "열기"를 누르면 걷는 화면 위에 패널을 띄운다. 바깥을 누르거나 닫기를 누르면 닫힌다
export function openPanel(kind: PanelKind): void {
  showPanel(PANELS[kind].title, PANELS[kind].body())
}

// 화면을 통째로 쓰는 창(관물대). 뒤로 가기와 closePanel로 닫힌다
export function openStage(mode: string): HTMLElement | null {
  const wrap = ensureOverlay()
  if (!wrap) return null
  wrap.innerHTML = ''
  wrap.className = `ui-lobby-overlay ${mode}`
  panelOpen = true
  const stage = el('div', `${mode}-root`)
  wrap.append(stage)
  return stage
}

function showPanel(title: string, ...body: HTMLElement[]): void {
  const wrap = ensureOverlay()
  if (!wrap) return
  if (currentSave.settings.haptic) void hapticSelection()
  wrap.innerHTML = ''
  wrap.className = 'ui-lobby-overlay mode-panel'
  const card = el('div', 'lobby-panel-card')
  const head = el('div', 'lobby-panel-head')
  const close = el('button', 'mil-btn lobby-panel-close', '닫기') as HTMLButtonElement
  close.type = 'button'
  close.addEventListener('click', () => closePanel())
  head.append(el('h2', 'lobby-section-title', title), close)
  card.append(head, ...body)
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap) closePanel()
  })
  wrap.appendChild(card)
  panelOpen = true
}

// 아직 한 번도 데려오지 않은 병과. 편성에 없으면 새로 열린 것이다
const isNewCard = (card: CardKey, squad: ReadonlySet<CardKey>): boolean => !squad.has(card) && !currentSave.met?.includes(card)

// 출전 편성(V2-DESIGN §6.4): 지난 편성이 골라진 채로 열린다. 닫으면 고친 내용은 버린다
function openSquad(unlocked: CardKey[]): void {
  const picked = new Set<CardKey>(squadPool(unlocked, debug.squad ?? currentSave.squad))
  const grid = el('div', 'lobby-codex-grid squad-grid')
  const foot = el('div', 'squad-foot')
  const count = el('strong', 'squad-count')
  const note = el('p', 'squad-note')
  note.setAttribute('role', 'status')
  const gap = el('p', 'squad-gap')
  const branches = el('p', 'squad-branches')
  const advice = el('div', 'squad-advice')
  advice.append(gap, branches)
  const items = new Map<CardKey, HTMLElement>()
  const need = Math.min(SQUAD.min, unlocked.length)
  const all = unlocked.length <= SQUAD.min // 고를 것이 없다. 정예만 고르고 나간다
  const fresh = unlocked.filter((c) => isNewCard(c, picked))
  // 정예 자리. choice는 자리를 건드린 뒤에만 정해진다
  const known = debug.elite === undefined ? eliteOf(currentSave) : usableElites(currentSave).find((id) => id === debug.elite) ?? null
  let choice: EliteId | null | undefined
  const seat = el('div', 'eslot-box')
  const paintSeat = (joined = false): void => seat.replaceChildren(eliteSlot(currentSave, choice === undefined ? known : choice, joined, () => {
    playSfx('sfx_click')
    closeStage = eliteStage(overlayEl!, currentSave, choice === undefined ? known : choice, (id) => {
      choice = id
      playSfx(id ? 'sfx_merge' : 'sfx_click')
      if (currentSave.settings.haptic) void (id ? hapticImpact('heavy') : hapticSelection())
      paintSeat(id !== null)
    }, () => { closeStage = null })
  }))
  paintSeat()
  const notWon = notWonWith(currentSave)
  if (fresh.length > 0) grid.append(el('p', 'squad-goal', `새로 열린 병과: ${fresh.map(getCardName).join(' · ')}. 아직 편성에 없습니다.`))
  else if (notWon.length > 0 && !all) grid.append(el('p', 'squad-goal', `아직 함께 이기지 않은 병과 ${notWon.length}종: ${notWon.map(getCardName).join(' · ')}`))
  // 누르면 화면의 선택만 바뀐다. 저장은 "이대로 출전"에서 한다
  const rec = el('button', 'mil-btn squad-rec', '추천 편성') as HTMLButtonElement
  rec.type = 'button'
  rec.addEventListener('click', () => {
    picked.clear()
    for (const c of squadPool(unlocked, RECOMMENDED)) picked.add(c)
    for (const [c, item] of items) item.setAttribute('aria-pressed', String(picked.has(c)))
    if (currentSave.settings.haptic) void hapticSelection()
    paint()
  })
  const go = el('button', 'mil-btn action-go squad-go', '이대로 출전') as HTMLButtonElement
  go.type = 'button'
  go.addEventListener('click', () => void launch(squadPool(unlocked, [...picked]), choice))

  const paint = (warning?: string): void => {
    const left = need - picked.size
    count.replaceChildren(el('span', '', `${picked.size}종`), ...(all ? [] : [el('small', '', `${SQUAD.min}~${SQUAD.size}종`)]))
    note.textContent = warning ?? (left > 0 ? `${left}종을 더 골라야 나갈 수 있습니다.` : all ? '가진 병과가 모두 함께 갑니다.' : '적게 데려가면 원하는 병과가 상점에 자주 나와 진급이 빠릅니다.')
    note.classList.toggle('warn', warning !== undefined)
    go.disabled = left > 0
    const same = isRecommended(unlocked, [...picked])
    rec.replaceChildren(el('span', '', '추천 편성'), ...(same ? [el('small', '', '지금 편성')] : []))
    rec.setAttribute('aria-pressed', String(same))
    const lack = squadGap([...picked], unlocked)
    gap.textContent = lack ?? '해금한 병과 가운데 꼭 필요한 역할이 모두 있습니다.'
    gap.classList.toggle('warn', lack !== null)
    const on = squadBranches([...picked])
    branches.textContent = on.length > 0 ? `함께 세우면 켜지는 연계: ${on.join(' · ')}` : '함께 세워 켤 수 있는 연계가 없습니다.'
  }

  for (const card of [...fresh, ...unlocked.filter((c) => !fresh.includes(c))]) { // 새로 열린 병과가 먼저 보인다
    const fixed = card === ROOKIE.card
    const role = getCardRoleMeta(card)
    const item = el('button', 'lobby-codex-card unlocked squad-card') as HTMLButtonElement
    item.type = 'button'
    item.setAttribute('aria-pressed', String(picked.has(card)))
    items.set(card, item)
    item.append(
      cardIcon(card),
      el('div', 'lobby-codex-name', getCardName(card)),
      el('div', 'lobby-codex-sub', `보급 ${CARDS[card].cost} · ${role.role}`),
      el('div', 'lobby-codex-sub', fixed ? '고정 · 시작 신병' : role.summary)
    )
    if (fresh.includes(card)) {
      item.classList.add('fresh')
      item.append(el('div', 'lobby-codex-sub squad-new', '새 병과'))
    } else if (notWon.includes(card)) item.append(el('div', 'lobby-codex-sub squad-new', '☆ 첫 승리 전'))
    item.addEventListener('click', () => {
      if (fixed) return paint('소총수는 시작 신병과 합쳐야 해서 늘 함께 갑니다.')
      if (all) return paint(`${SQUAD.min}종까지는 가진 병과가 모두 함께 갑니다.`)
      if (!picked.has(card) && picked.size >= SQUAD.size) return paint(`${SQUAD.size}종이 찼습니다. 뺄 병과를 먼저 누르세요.`)
      if (!picked.delete(card)) picked.add(card)
      item.setAttribute('aria-pressed', String(picked.has(card)))
      if (currentSave.settings.haptic) void hapticSelection()
      paint()
    })
    // 버튼 안에 버튼을 둘 수 없어 칸으로 감싸고 "i"를 위에 얹는다
    const info = el('button', 'squad-info-btn', 'i') as HTMLButtonElement
    info.type = 'button'
    info.setAttribute('aria-label', `${getCardName(card)} 소개`)
    info.addEventListener('click', () => showSoldier(card))
    const cell = el('div', 'squad-cell')
    cell.append(item, info)
    grid.appendChild(cell)
  }

  paint()
  if (all) foot.classList.add('all')
  foot.append(count, note, ...(all ? [] : [advice, rec]), go)
  showPanel('출전 편성', seat, grid, foot)
  grid.parentElement?.classList.add('squad-panel')
}

export async function startEntryFlow(initialSave?: Save): Promise<void> {
  currentSave = initialSave ?? (await load())
  setSettings({
    bgm: currentSave.settings.bgm,
    sfx: currentSave.settings.sfx,
  })
  if (currentSave.firstRun) {
    showFirstRun()
  } else {
    await showLobby()
  }
}
