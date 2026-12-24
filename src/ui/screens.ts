// docs/TECH.md §8 레인 A·B 경계 고정 시그니처
import { watchAd } from '../ads'
import { fetchAvailableAssets } from '../assets'
import { playSfx } from '../audio'
import { hapticImpact, hapticNotification, hasAds, isNative } from '../platform'
import { BATTLE, CARDS, SPECIALTIES, type CardKey } from '../data'
import {
  canFireSupport,
  cloneHud,
  getCardInitial,
  getCardName,
  getCardRoleMeta,
  getCharacterName,
  getCharacterIntro,
  getRankBars,
  getRankName,
  getShopCardInfoRows,
  isSameHud,
  sortSynergies,
} from './helpers'
import { closePanel, getLobbySave, showLobby } from './lobby'

// T-110: 카드 그림이 실제로 있는 키(assets/index.json). 없으면 글자 상자로 폴백한다
// ponytail: 첫 상점이 열리기 전에 목록이 안 왔으면 그 판 첫 상점만 그림 없이 열린다, 그 뒤 렌더부터 적용
let artKeys = new Set<string>()
if (typeof window !== 'undefined') void fetchAvailableAssets().then((list) => (artKeys = new Set(list)))
// 위병소 HP 막대의 최대치(시작 HP). 시작값이 data.ts에 있다
let hpMax: number = BATTLE.baseHp

export type Phase = 'prep' | 'fight' | 'settle'
export type Hud = {
  wave: number
  waves: number
  defcon: 2 | 1
  supply: number
  baseHp: number
  phase: Phase
  prepLeft: number
  speed: 1 | 2
  synergies: { card: string; count: number; on: boolean }[]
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
}
export type Offer = { card: string; cost: number } | null

let currentCtl: BattleCtl | null = null
let lastHud: Hud | null = null
let currentSpeed: 1 | 2 = 1
let baseDangerTriggered = false
let bannerTimer: ReturnType<typeof setTimeout> | null = null
let defconFlashTimer: ReturnType<typeof setTimeout> | null = null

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

interface UiRefs {
  root: HTMLElement
  hudEl: HTMLElement
  pauseBtn: HTMLButtonElement
  waveBox: HTMLElement
  defconBadge: HTMLElement
  supplyVal: HTMLElement
  hpVal: HTMLElement
  prepPill: HTMLElement
  supplyAdBtn: HTMLButtonElement
  speedBtn: HTMLButtonElement
  supportBtn: HTMLButtonElement
  synergyRail: HTMLElement
  shopEl: HTMLElement
  shopSupplyBadge: HTMLElement
  shopCards: HTMLElement
  rerollBtn: HTMLButtonElement
  freeRerollBtn: HTMLButtonElement
  goBtn: HTMLButtonElement
  specialtyBackdrop: HTMLElement
  cardInfoBackdrop: HTMLElement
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

  // HUD
  const hudEl = document.createElement('div')
  hudEl.className = 'ui-hud hidden'

  const rowTop = document.createElement('div')
  rowTop.className = 'hud-row-top'

  const leftGroup = document.createElement('div')
  leftGroup.className = 'hud-left-group'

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
  leftGroup.appendChild(pauseBtn)

  const centerGroup = document.createElement('div')
  centerGroup.className = 'hud-center-group'

  const waveBox = document.createElement('div')
  waveBox.className = 'hud-wave-box'
  waveBox.textContent = '웨이브 1/10'

  const defconBadge = document.createElement('div')
  defconBadge.className = 'hud-defcon-badge defcon-2'
  defconBadge.textContent = '데프콘 2'

  centerGroup.append(waveBox, defconBadge)

  const rightGroup = document.createElement('div')
  rightGroup.className = 'hud-right-group'

  const speedBtn = document.createElement('button')
  speedBtn.type = 'button'
  speedBtn.className = 'mil-btn hud-speed-btn'
  speedBtn.textContent = '1x'
  speedBtn.addEventListener('click', () => {
    if (!currentCtl) return
    const nextSpeed: 1 | 2 = currentSpeed === 1 ? 2 : 1
    currentSpeed = nextSpeed
    speedBtn.textContent = `${nextSpeed}x`
    speedBtn.classList.toggle('active-2x', nextSpeed === 2)
    currentCtl.setSpeed(nextSpeed)
  })
  rightGroup.appendChild(speedBtn)

  rowTop.append(leftGroup, centerGroup, rightGroup)

  const rowBottom = document.createElement('div')
  rowBottom.className = 'hud-row-bottom'

  const statsGroup = document.createElement('div')
  statsGroup.className = 'hud-left-group'

  const supplyPill = document.createElement('div')
  supplyPill.className = 'hud-stat-pill'
  const supplyLabel = document.createElement('span')
  supplyLabel.textContent = '보급'
  const supplyVal = document.createElement('span')
  supplyVal.className = 'val'
  supplyVal.textContent = '0'
  supplyPill.append(supplyLabel, supplyVal)

  const hpPill = document.createElement('div')
  hpPill.className = 'hud-stat-pill hp-pill'
  const hpLabel = document.createElement('span')
  hpLabel.textContent = '위병소 HP'
  const hpVal = document.createElement('span')
  hpVal.className = 'val'
  hpVal.textContent = '20'
  hpPill.append(hpLabel, hpVal)

  const prepPill = document.createElement('div')
  prepPill.className = 'hud-prep-pill'
  prepPill.textContent = '준비 30초'

  statsGroup.append(supplyPill, hpPill, prepPill)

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

  rowBottom.append(statsGroup, supplyAdBtn)

  const supportBtn = document.createElement('button')
  supportBtn.type = 'button'
  supportBtn.className = 'mil-btn hud-support-btn disabled'
  supportBtn.disabled = true
  supportBtn.textContent = '화력 지원 ×0'
  supportBtn.addEventListener('click', () => {
    if (supportBtn.disabled) return
    triggerHaptic(() => hapticImpact('medium'))
    currentCtl?.fireSupport?.()
  })

  hudEl.append(rowTop, rowBottom, supportBtn)

  // 좌측 활성 시너지 줄
  const synergyRail = document.createElement('div')
  synergyRail.className = 'ui-synergy-rail'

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
  rerollBtn.textContent = '리롤 (1)'

  const freeRerollBtn = document.createElement('button')
  freeRerollBtn.type = 'button'
  freeRerollBtn.className = 'mil-btn brass shop-btn-free-reroll'
  freeRerollBtn.textContent = hasAds() ? '📺 무료' : isNative() ? '지원 무료' : '체험 무료'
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

  shopActionsLeft.append(shopSupplyBadge, rerollBtn, freeRerollBtn)

  const goBtn = document.createElement('button')
  goBtn.type = 'button'
  goBtn.className = 'mil-btn action-go shop-btn-go'
  goBtn.textContent = '전투 투입!'

  shopActions.append(shopActionsLeft, goBtn)

  const shopCards = document.createElement('div')
  shopCards.className = 'shop-cards'

  shopEl.append(shopActions, shopCards)

  // 카드 정보 시트
  const cardInfoBackdrop = document.createElement('div')
  cardInfoBackdrop.className = 'ui-card-info-backdrop hidden'
  cardInfoBackdrop.addEventListener('click', (e) => {
    if (e.target === cardInfoBackdrop) cardInfo(null)
  })

  const specialtyBackdrop = document.createElement('div')
  specialtyBackdrop.className = 'ui-modal-backdrop specialty-backdrop hidden'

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
    synergyRail,
    shopEl,
    cardInfoBackdrop,
    specialtyBackdrop,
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
    hpVal,
    prepPill,
    supplyAdBtn,
    speedBtn,
    supportBtn,
    synergyRail,
    shopEl,
    shopSupplyBadge,
    shopCards,
    rerollBtn,
    freeRerollBtn,
    goBtn,
    cardInfoBackdrop,
    specialtyBackdrop,
    bannerEl,
    defconFlashEl,
    pauseBackdrop,
    reviveBackdrop,
    resultBackdrop,
    exitBackdrop,
  }

  syncCtlButtons()
  return refs
}

function syncCtlButtons(): void {
  if (!refs) return
  const hasCtl = currentCtl !== null
  refs.pauseBtn.classList.toggle('hidden', !hasCtl)
  refs.speedBtn.classList.toggle('hidden', !hasCtl)
  refs.supplyAdBtn.classList.toggle('hidden', !hasCtl)
  refs.freeRerollBtn.classList.toggle('hidden', !hasCtl)
  if (!hasCtl) {
    refs.pauseBackdrop.classList.add('hidden')
  }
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
    chooseSpecialty(null)
    currentCtl?.quit()
  })

  actions.append(resumeBtn, quitBtn)
  card.append(header, body, actions)
  r.pauseBackdrop.appendChild(card)
  r.pauseBackdrop.classList.remove('hidden')
}

export function hud(h: Hud): void {
  const r = ensureRefs()
  if (!r) return
  if (isSameHud(lastHud, h) && !r.hudEl.classList.contains('hidden')) {
    return
  }
  lastHud = cloneHud(h)
  currentSpeed = h.speed

  r.hudEl.classList.remove('hidden')
  r.waveBox.textContent = `웨이브 ${h.wave}/${h.waves}`

  r.defconBadge.textContent = `데프콘 ${h.defcon}`
  r.defconBadge.className = `hud-defcon-badge defcon-${h.defcon}`

  r.supplyVal.textContent = String(h.supply)
  r.hpVal.textContent = String(h.baseHp)
  // 위병소 HP 막대: 시작 HP 대비 비율, 30% 이하면 붉게
  hpMax = Math.max(hpMax, h.baseHp)
  const hpPillEl = r.hpVal.parentElement
  const isDanger = h.baseHp / hpMax <= 0.3
  hpPillEl?.style.setProperty('--hp', `${Math.max(0, Math.min(100, (h.baseHp / hpMax) * 100))}%`)
  hpPillEl?.classList.toggle('danger', isDanger)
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
    r.prepPill.textContent = '웨이브 정산'
  }

  r.speedBtn.textContent = `${h.speed}x`
  r.speedBtn.classList.toggle('active-2x', h.speed === 2)

  const supportCount = Math.max(0, h.support ?? 0)
  const canSupport = canFireSupport(h.phase, h.support)
  r.supportBtn.textContent = `화력 지원 ×${supportCount}`
  r.supportBtn.disabled = !canSupport
  r.supportBtn.classList.toggle('disabled', !canSupport)
  r.supportBtn.classList.toggle('active-support', canSupport)

  // 시너지 갱신
  r.synergyRail.innerHTML = ''
  const sorted = sortSynergies(h.synergies)
  for (const syn of sorted) {
    const chip = document.createElement('div')
    chip.className = `synergy-chip${syn.on ? ' on' : ''}`

    const icon = document.createElement('span')
    icon.className = 'synergy-icon'
    icon.textContent = getCardInitial(syn.card)

    const label = document.createElement('span')
    label.textContent = `${getCardName(syn.card)} ×${syn.count}`

    chip.append(icon, label)
    r.synergyRail.appendChild(chip)
  }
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

  r.shopEl.classList.toggle('closed', !open)
  r.shopSupplyBadge.textContent = `보급 ${supply}`
  emitShopVisibility(open)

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
          cardInfoDetail(offer.card, 1, {
            name: offer.card === 'rifle' ? getLobbySave().name : undefined,
            rows: getShopCardInfoRows(offer.card),
          })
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

export function cardInfo(card: string | null, rank?: number): void {
  cardInfoDetail(card, rank)
}

export type CardDetail = { name?: string; spec?: 'A' | 'B'; rows?: [string, string][] }

export function cardInfoDetail(card: string | null, rank?: number, detail?: CardDetail): void {
  const r = ensureRefs()
  if (!r) return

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
    ['특기', detail?.spec ? `${detail.spec} · ${SPECIALTIES[card as CardKey]?.[detail.spec]?.name ?? '—'}` : '미선택'],
    ...(detail?.spec ? [['특기 효과', SPECIALTIES[card as CardKey]?.[detail.spec]?.description ?? '—'] as [string, string]] : []),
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
    const playOptionalSfx = playSfx as (key: string) => boolean
    try {
      playOptionalSfx('sfx_radio')
      playOptionalSfx('sfx_siren')
    } catch {
      // sfx_radio·sfx_siren 파일이 없으면 조용히 넘어간다
    }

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
  r: { win: boolean; wave: number; kills: number; unlocked?: string; gaveUp?: boolean },
  onAgain: () => void,
  onLobby: () => void
): void {
  const refsObj = ensureRefs()
  if (!refsObj) return

  if (r.win) {
    triggerHaptic(() => hapticNotification('success'))
  } else if (!r.gaveUp) {
    triggerHaptic(() => hapticNotification('error'))
  }

  refsObj.resultBackdrop.innerHTML = ''
  const card = document.createElement('div')
  card.className = 'ui-modal-card'

  const header = document.createElement('div')
  header.className = `modal-header ${r.win ? 'win' : 'lose'}`
  header.textContent = r.gaveUp ? '작전 중단 — 자발적 포기' : r.win ? '작전 성공 — 위병소 사수' : '작전 실패 — 위병소 돌파됨'

  const body = document.createElement('div')
  body.className = 'modal-body'

  const stats: [string, string][] = [
    ['결과', r.gaveUp ? '포기' : r.win ? '승리' : '패배'],
    ['도달 웨이브', `${r.wave} / 10`],
    ['처치 수', `${r.kills}`],
    ['새 해금 카드', r.unlocked ? getCardName(r.unlocked) : '—'],
  ]

  for (const [k, v] of stats) {
    const row = document.createElement('div')
    row.className = 'modal-stat-row'
    const lEl = document.createElement('span')
    lEl.className = 'modal-stat-label'
    lEl.textContent = k
    const vEl = document.createElement('span')
    vEl.className = 'modal-stat-val'
    vEl.textContent = v
    row.append(lEl, vEl)
    body.appendChild(row)
  }

  const actions = document.createElement('div')
  actions.className = 'modal-actions'

  const againBtn = document.createElement('button')
  againBtn.type = 'button'
  againBtn.className = 'mil-btn action-go'
  againBtn.textContent = '다시 투입'
  againBtn.addEventListener('click', () => {
    refsObj.resultBackdrop.classList.add('hidden')
    onAgain()
  })

  const lobbyBtn = document.createElement('button')
  lobbyBtn.type = 'button'
  lobbyBtn.className = 'mil-btn'
  lobbyBtn.textContent = '생활관'
  lobbyBtn.addEventListener('click', () => {
    refsObj.resultBackdrop.classList.add('hidden')
    onLobby()
  })

  actions.append(againBtn, lobbyBtn)
  card.append(header, body, actions)
  refsObj.resultBackdrop.appendChild(card)
  refsObj.resultBackdrop.classList.remove('hidden')
}

export function askRevive(onYes: () => void, onNo: () => void): void {
  const r = ensureRefs()
  if (!r) return

  r.reviveBackdrop.innerHTML = ''
  const card = document.createElement('div')
  card.className = 'ui-modal-card'

  const header = document.createElement('div')
  header.className = 'modal-header lose'
  header.textContent = '위병소 방어선 붕괴 — 긴급 부활'

  const body = document.createElement('div')
  body.className = 'modal-body'

  const desc = document.createElement('div')
  desc.className = 'modal-stat-row'
  desc.innerHTML = '<span class="modal-stat-label">부활 효과</span><span class="modal-stat-val">HP 10 + 저지선 복구</span>'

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
  fireSupport?(): void  // M3(선택): HUD "화력 지원" 버튼
  // v2(선택). 없으면 버튼을 그리지 않는다
  grenade?(): void      // 전투: 던질 지점 고르기 시작. 다시 누르면 취소
  takeCover?(): void    // 전투: 전원 엄폐 즉시 발동
  buildCover?(): void   // 준비: 엄폐물 세울 칸 고르기 시작. 다시 누르면 취소
}

// v2 작전 카드 3장 중 1장 고르기. null이면 닫고 콜백을 버린다. 고르는 동안 게임시간은 A가 멈춘다
// ponytail: T-131이 선택창을 채우기 전까지는 첫 장을 바로 고른다(전투가 멈춘 채 남지 않게)
export type OrderOffer = { id: string; name: string; desc: string; style: string; tier: 1 | 2 | 3 }
export function chooseOrder(offers: OrderOffer[] | null, onPick?: (id: string) => void): void {
  const first = offers?.[0]
  if (first) onPick?.(first.id)
}

// v2 첫 판 안내 한 줄. null이면 닫는다. anchor는 가리킬 곳이다. T-131이 채운다
export type CoachStep = { id: string; text: string; anchor: 'field' | 'shop' | 'go' | 'command' }
export function coach(_step: CoachStep | null): void {}

export function bindBattle(ctl: BattleCtl | null): void {
  if (ctl !== currentCtl || ctl === null) chooseSpecialty(null)
  if (ctl === null) baseDangerTriggered = false
  currentCtl = ctl
  ensureRefs()
  syncCtlButtons()
}

export function lobby(): void {
  chooseSpecialty(null)
  currentCtl = null
  hpMax = BATTLE.baseHp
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
    r.synergyRail.innerHTML = ''
    r.shopEl.classList.add('closed')
    emitShopVisibility(false)
    r.cardInfoBackdrop.classList.add('hidden')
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
  if (refs && !refs.cardInfoBackdrop.classList.contains('hidden')) {
    cardInfo(null)
    return
  }
  if (closePanel()) return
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
  const choices = SPECIALTIES[request.card as CardKey]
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
