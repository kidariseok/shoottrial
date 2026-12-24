// T-131 v2 전투 화면: 명령 바·하단 판 전환·작전 카드 선택창·안내 말풍선·결과 화면
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { commandNote, commandView, hudChips, resultHighlight, resultTip } from '../src/ui/helpers'
import type { BattleCtl, Hud, OrderOffer } from '../src/ui/screens'

const FIGHT: Hud = {
  wave: 4,
  waves: 10,
  defcon: 2,
  supply: 3,
  lines: [true, true, true, true, true],
  phase: 'fight',
  prepLeft: 0,
  speed: 1,
  synergies: [{ card: 'rifle', count: 4, on: true }],
  support: 2,
  command: 60,
  focusCooldown: 0,
  coverCost: 25,
  grenadeCost: 60,
  buildCost: 1,
  aiming: null,
  orders: [],
  boss: null,
}

describe('명령 버튼이 보여 줄 것', () => {
  it('지휘력이 비용에 닿아야 켜지고, 전투 중에만 켜진다', () => {
    expect(commandView('cover', FIGHT)).toMatchObject({ sub: '지휘력 25', ready: true })
    expect(commandView('cover', { ...FIGHT, command: 24 }).ready).toBe(false)
    expect(commandView('cover', { ...FIGHT, command: 25 }).ready).toBe(true)
    expect(commandView('grenade', { ...FIGHT, command: 59 }).ready).toBe(false)
    expect(commandView('cover', { ...FIGHT, phase: 'settle' }).ready).toBe(false)
    expect(commandView('support', { ...FIGHT, support: 0 })).toMatchObject({ sub: '남은 횟수 0', ready: false })
  })

  it('위치를 고르는 중이면 비용이 모자라도 눌러서 취소할 수 있다', () => {
    expect(commandView('grenade', { ...FIGHT, command: 0, aiming: 'grenade' })).toMatchObject({ label: '취소', ready: true, aiming: true })
    expect(commandView('build', { ...FIGHT, phase: 'prep', supply: 0, aiming: 'build' })).toMatchObject({ label: '취소', ready: true, aiming: true })
  })

  it('엄폐물은 준비 단계에 보급이 있을 때만 켜진다', () => {
    expect(commandView('build', { ...FIGHT, phase: 'prep' })).toMatchObject({ sub: '보급 1', ready: true })
    expect(commandView('build', { ...FIGHT, phase: 'prep', supply: 0 }).ready).toBe(false)
    expect(commandView('build', FIGHT).ready).toBe(false)
  })

  it('비용은 화면에 박아 두지 않고 전투가 넘긴 값을 그대로 쓴다', () => {
    const h: Hud = { ...FIGHT, command: 41, supply: 6, coverCost: 41, grenadeCost: 42, buildCost: 7 }
    expect(commandView('cover', h)).toMatchObject({ sub: '지휘력 41', ready: true })
    expect(commandView('grenade', h)).toMatchObject({ sub: '지휘력 42', ready: false })
    expect(commandView('build', { ...h, phase: 'prep' })).toMatchObject({ sub: '보급 7', ready: false })
    expect(commandNote({ ...h, focusCooldown: 9 })?.text).toBe('집중 사격 9초 뒤')
  })

  it('v2 값을 넘기지 않는 전투에서는 비용을 적지 않고 막지도 않는다', () => {
    const old: Hud = { ...FIGHT, command: undefined, coverCost: undefined, focusCooldown: undefined }
    expect(commandView('cover', old)).toMatchObject({ sub: '', ready: true })
    expect(commandNote(old)).toBeNull()
  })

  it('한 줄 안내는 고르는 중 → 재사용 대기 → 집중 사격 순으로 알린다', () => {
    expect(commandNote({ ...FIGHT, aiming: 'grenade', focusCooldown: 3 })?.tone).toBe('aim')
    expect(commandNote({ ...FIGHT, aiming: 'support' })?.text).toContain('열')
    expect(commandNote({ ...FIGHT, focusCooldown: 3 })).toEqual({ text: '집중 사격 3초 뒤', tone: 'wait' })
    expect(commandNote(FIGHT)?.tone).toBe('ready')
    expect(commandNote({ ...FIGHT, phase: 'settle' })).toBeNull()
  })
})

describe('병과 연계와 시너지 칩', () => {
  const syn = (n: number) => (['rifle', 'sniper', 'cook', 'blower'] as const).slice(0, n).map((card, i) => ({ card, count: i + 1, on: i === 1 }))
  it('켜진 병과가 맨 앞, 그다음 켜진 시너지 순이고 효과를 읽어 준다', () => {
    const chips = hudChips({ synergies: syn(2), branches: [{ name: '보병', effect: '제압량 +20%' }] })
    expect(chips.map((c) => c.text)).toEqual(['보병', '저격수 ×2', '소총수 ×1'])
    expect(chips[0]).toMatchObject({ kind: 'branch', on: true, title: '병과 연계 보병: 제압량 +20%' })
  })
  it('칩이 많아지면 시너지 이름을 줄이고, 병과가 없으면 예전과 같다', () => {
    expect(hudChips({ synergies: syn(4) })[0]?.text).toBe('×2')
    expect(hudChips({ synergies: syn(3) })[0]?.text).toBe('저격수 ×2')
    expect(hudChips({ synergies: [] })).toEqual([])
  })
})

describe('결과 화면 한 줄', () => {
  it('마지막 HUD에서 확실한 것만 말한다', () => {
    expect(resultHighlight(true, FIGHT)).toContain('하나도 잃지 않고')
    expect(resultHighlight(true, { ...FIGHT, lines: [false, false, true, true, false] })).toContain('저지선 2개')
    expect(resultHighlight(false, null)).toBeNull()
  })

  it('진 판의 활약은 실제로 해낸 일만 말하고, 없으면 숨긴다', () => {
    const clear = (wave: number) => ({ e: 'wave_clear' as const, wave, supply: 0 })
    const lost = (wave: number) => ({ e: 'line_lost' as const, wave, col: 0 })
    const shot = (kills: number) => ({ e: 'fire_support' as const, wave: 2, col: 0, kills })
    const orders = [{ id: 'rapid', name: '속사 훈련', tier: 1 as const }]
    expect(resultHighlight(false, { ...FIGHT, orders }, [lost(1)])).toBeNull() // 연계를 켜고 작전 카드를 골라도 막아 낸 웨이브가 없다
    expect(resultHighlight(false, { ...FIGHT, synergies: [], orders }, [lost(1), clear(1), shot(1)])).toBeNull()
    expect(resultHighlight(false, FIGHT, [lost(1), clear(1)])).toContain('소총수 4명')
    expect(resultHighlight(false, FIGHT, [lost(1), { e: 'merge', card: 'mg', rank: 3 }, { e: 'merge', card: 'sniper', rank: 4 }])).toBe('저격수 한 명을 병장까지 키움')
    expect(resultHighlight(false, FIGHT, [clear(1), clear(2), lost(3), clear(3)])).toBe('2웨이브까지 저지선을 모두 지킴')
    expect(resultHighlight(false, FIGHT, [clear(1), clear(2), shot(2), shot(6)])).toBe('포병대 지원 한 번으로 적 6명 격퇴')
  })

  it('진 판에서 남긴 수단을 알려 주고, 남긴 것이 없으면 저지를 알려 준다', () => {
    expect(resultTip(FIGHT)).toContain('포병대 지원이 2회')
    expect(resultTip({ ...FIGHT, support: 0 })).toContain('전원 엄폐')
    expect(resultTip({ ...FIGHT, support: 0, command: 10 })).toContain('조준하는 적을 누르세요')
    expect(resultTip({ ...FIGHT, support: 0, command: undefined, focusCooldown: undefined })).toBeNull() // 저지가 없는 전투
  })
})

// ── 최소 DOM: screens.ts의 전투 화면이 쓰는 것만 흉내 낸다 ──
class El {
  type = ''
  disabled = false
  offsetWidth = 0
  parentElement: El | null = null
  children: El[] = []
  attrs = new Map<string, string>()
  onclick: (() => void) | null = null
  props = new Map<string, string>()
  style = { setProperty: (k: string, v: string) => void this.props.set(k, v) }
  private names = new Set<string>()
  private text = ''
  private handlers: ((e: unknown) => void)[] = []
  classList = {
    add: (...n: string[]) => n.forEach((x) => this.names.add(x)),
    remove: (...n: string[]) => n.forEach((x) => this.names.delete(x)),
    contains: (n: string) => this.names.has(n),
    toggle: (n: string, on = !this.names.has(n)) => (on ? this.names.add(n) : this.names.delete(n), on),
  }
  get className(): string { return [...this.names].join(' ') }
  set className(v: string) { this.names = new Set(v.split(/\s+/).filter(Boolean)) }
  get textContent(): string { return this.children.length ? this.children.map((c) => c.textContent).join('') : this.text }
  set textContent(v: string) { this.children = []; this.text = v }
  set innerHTML(v: string) { this.textContent = v }
  append(...nodes: El[]): void { for (const n of nodes) { n.parentElement = this; this.children.push(n) } }
  appendChild(n: El): El { this.append(n); return n }
  replaceChildren(...nodes: El[]): void { this.children = []; this.text = ''; this.append(...nodes) }
  before(n: El): void { const p = this.parentElement!; n.parentElement = p; p.children.splice(p.children.indexOf(this), 0, n) }
  after(n: El): void { const p = this.parentElement!; n.parentElement = p; p.children.splice(p.children.indexOf(this) + 1, 0, n) }
  remove(): void { const p = this.parentElement; if (p) p.children = p.children.filter((c) => c !== this) }
  contains(t: El): boolean { return t === this || this.children.some((c) => c.contains(t)) }
  setAttribute(k: string, v: string): void { this.attrs.set(k, v) }
  addEventListener(type: string, cb: (e: unknown) => void): void { if (type === 'click') this.handlers.push(cb) }
  click(): void {
    if (this.disabled) return
    this.onclick?.()
    this.handlers.forEach((h) => h({ target: this, stopPropagation() {} }))
  }
  all(cls: string): El[] { return this.children.flatMap((c) => [...(c.classList.contains(cls) ? [c] : []), ...c.all(cls)]) }
  one(cls: string): El {
    const found = this.all(cls)[0]
    if (!found) throw new Error(`없음: ${cls}`)
    return found
  }
}

const OFFERS: OrderOffer[] = [
  { id: 'ap', name: '철갑탄 지급', desc: '피해 +30%', style: '화력전', tier: 1 },
  { id: 'rapid', name: '속사 훈련', desc: '12% 빨리', style: '화력전', tier: 2 },
  { id: 'promote', name: '특별 진급', desc: '1명 진급', style: '보급', tier: 3 },
]

describe('전투 화면 동작', () => {
  let ui: El
  let opened: boolean[]
  let screens: typeof import('../src/ui/screens')

  const ctl = (extra: Partial<BattleCtl> = {}): BattleCtl => ({
    pause: vi.fn(), resume: vi.fn(), setSpeed: vi.fn(), quit: vi.fn(), adReroll: vi.fn(), adSupply: vi.fn(), ...extra,
  })
  const v2 = () => ctl({ takeCover: vi.fn(), grenade: vi.fn(), fireSupport: vi.fn(), buildCover: vi.fn() })
  const shop = (open: boolean) => screens.shop(open, [], 3, vi.fn(), vi.fn(), vi.fn())
  const hidden = (cls: string) => ui.one(cls).classList.contains('hidden')
  const commands = () => ui.all('cmd-btn')

  it('훈련이면 건너뛰기를 띄우고, 켜 둔 명령만 짚고, 읽는 말풍선에는 확인을 단다', () => {
    const skip = vi.fn()
    const ok = vi.fn()
    screens.bindBattle({ ...v2(), skip })
    expect(ui.classList.contains('training')).toBe(true)
    ui.one('ui-training-skip').click()
    expect(skip).toHaveBeenCalledTimes(1)
    screens.hud({ ...FIGHT, training: { no: 7, of: 10 } })
    expect(ui.one('hud-wave-box').textContent).toBe('훈련 7/10')
    screens.coach({ id: 'grenade', text: '수류탄', anchor: 'command', only: 'grenade' })
    expect(commands().map((b) => b.classList.contains('now'))).toEqual([false, true, false])
    screens.coach({ id: 'line', text: '저지선', anchor: 'top', confirm: ok })
    expect(hidden('ui-coach')).toBe(false)
    ui.one('coach-confirm').click()
    expect(ok).toHaveBeenCalledTimes(1)
    screens.bindBattle(null)
    expect(ui.classList.contains('training')).toBe(false)
    expect(hidden('ui-training-skip')).toBe(true)
  })

  beforeEach(async () => {
    vi.resetModules()
    ui = new El()
    opened = []
    vi.stubGlobal('document', { createElement: () => new El(), getElementById: (id: string) => (id === 'ui' ? ui : null) })
    vi.stubGlobal('window', { dispatchEvent: (e: { detail: { open: boolean } }) => opened.push(e.detail.open) })
    vi.doMock('../src/platform', () => ({ isNative: () => false, hasAds: () => false, hapticImpact: vi.fn(async () => {}), hapticNotification: vi.fn(async () => {}) }))
    vi.doMock('../src/audio', () => ({ playSfx: vi.fn() }))
    vi.doMock('../src/assets', () => ({ fetchAvailableAssets: vi.fn(async () => []) }))
    vi.doMock('../src/ads', () => ({ watchAd: vi.fn(async () => true) }))
    vi.doMock('../src/ui/lobby', () => ({ closePanel: () => false, showLobby: vi.fn(async () => {}), getLobbySave: () => ({ name: '김신병', unlocked: [], bestWave: 0, settings: { haptic: false } }), squadUnlocked: () => ['rifle', 'sniper', 'blower'], afterBattle: vi.fn(async () => {}) }))
    screens = await import('../src/ui/screens')
  })

  afterEach(() => {
    for (const m of ['platform', 'audio', 'assets', 'ads', 'ui/lobby']) vi.doUnmock(`../src/${m}`)
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it('콜백을 넘기지 않으면 명령 버튼을 그리지 않고 하단 판도 닫힌다', () => {
    screens.bindBattle(ctl())
    shop(false)
    screens.hud(FIGHT)
    expect(commands()).toHaveLength(3)
    expect(commands().every((b) => b.classList.contains('hidden'))).toBe(true)
    expect(hidden('shop-btn-build')).toBe(true)
    expect(ui.one('ui-shop').classList.contains('closed')).toBe(true)
    expect(opened.at(-1)).toBe(false)
  })

  it('하단 판은 준비 = 상점, 전투·정산 = 명령 바로 바뀌고 전장 이동 신호를 보낸다', () => {
    screens.bindBattle(v2())
    screens.hud({ ...FIGHT, phase: 'prep' })
    shop(true)
    const dock = ui.one('ui-shop')
    expect([dock.classList.contains('closed'), dock.classList.contains('mode-command'), opened.at(-1)]).toEqual([false, false, true])

    shop(false) // 전투 씬은 상점부터 닫고 HUD를 보낸다
    screens.hud(FIGHT)
    expect([dock.classList.contains('closed'), dock.classList.contains('mode-command'), opened.at(-1)]).toEqual([false, true, true])

    const before = opened.length
    screens.hud({ ...FIGHT, phase: 'settle' })
    expect(dock.classList.contains('mode-command')).toBe(true)
    expect(opened).toHaveLength(before) // 정산 동안 전장이 출렁이지 않는다

    screens.bindBattle(null)
    expect(dock.classList.contains('closed')).toBe(true)
    expect(opened.at(-1)).toBe(false)
  })

  it('HUD가 계속 바뀌어도 버튼은 같은 것이고, 비용이 모자라면 눌리지 않는다', () => {
    const c = v2()
    screens.bindBattle(c)
    const before = commands()
    for (let i = 0; i <= 60; i++) screens.hud({ ...FIGHT, command: i })
    commands().forEach((b, i) => expect(b).toBe(before[i]))
    commands().forEach((b) => b.click())
    expect([c.takeCover, c.grenade, c.fireSupport].map((f) => vi.mocked(f!).mock.calls.length)).toEqual([1, 1, 1])

    screens.hud({ ...FIGHT, command: 10, support: 0 })
    commands().forEach((b) => b.click())
    expect(c.takeCover).toHaveBeenCalledTimes(1)
    expect(c.fireSupport).toHaveBeenCalledTimes(1)

    screens.hud({ ...FIGHT, aiming: 'grenade' })
    expect(commands()[1]!.classList.contains('aiming')).toBe(true)
  })

  it('장갑차가 둘이면 열과 체력을 나눠 적고, 목록이 없으면 지금 막대로 돌아간다', () => {
    screens.bindBattle(v2())
    const boss = { name: '장갑차', ratio: 0.84 }
    screens.hud({ ...FIGHT, boss, bosses: [{ name: '장갑차', col: 1, hp: 2010, maxHp: 2400 }, { name: '장갑차', col: 3, hp: 2400, maxHp: 2400 }] })
    expect(ui.all('hud-boss-val').map((e) => e.textContent)).toEqual(['2열 84%', '4열 100%'])
    expect([hidden('hud-boss'), hidden('hud-boss-list')]).toEqual([false, false])
    expect(ui.one('hud-boss').children[0]!.textContent).toBe('장갑차')
    screens.hud({ ...FIGHT, bosses: [{ name: '장갑차', col: 3, hp: 1, maxHp: 2400 }] })
    expect(ui.all('hud-boss-val').map((e) => e.textContent)).toEqual(['4열 1%'])
    // 전차와 장갑차가 섞이면 칸마다 이름을 적는다
    screens.hud({ ...FIGHT, bosses: [{ name: '전차', col: 1, hp: 30, maxHp: 60 }, { name: '장갑차', col: 2, hp: 60, maxHp: 60 }] })
    expect(ui.all('hud-boss-val').map((e) => e.textContent)).toEqual(['전차 2열 50%', '장갑차 3열 100%'])
    expect(ui.one('hud-boss').children[0]!.textContent).toBe('')
    screens.hud({ ...FIGHT, boss })
    expect([hidden('hud-boss'), hidden('hud-boss-list')]).toEqual([false, true])
    expect(ui.one('hud-boss').textContent).toContain('84%')
    screens.hud({ ...FIGHT, bosses: [] })
    expect(hidden('hud-boss')).toBe(true)
  })

  it('보스가 살아 있을 때만 체력 막대가 나오고, 고른 작전 카드는 HUD에 남는다', () => {
    screens.bindBattle(v2())
    screens.hud({ ...FIGHT, boss: { name: '장갑차', ratio: 0.421 }, orders: [{ id: 'ap', name: '철갑탄 지급', tier: 1 }] })
    expect(hidden('hud-boss')).toBe(false)
    expect(ui.one('hud-boss').textContent).toContain('43%')
    expect(ui.one('order-chip').textContent).toBe('철')
    screens.hud({ ...FIGHT, orders: [{ id: 'ap', name: '철갑탄 지급', tier: 1 }] })
    expect(hidden('hud-boss')).toBe(true)
    expect(ui.all('order-chip')).toHaveLength(1)
  })

  it('작전 카드는 3장을 보여 주고 한 번만 고른다', () => {
    screens.bindBattle(v2())
    const pick = vi.fn()
    screens.chooseOrder(OFFERS, pick)
    expect(pick).not.toHaveBeenCalled()
    const cards = ui.all('order-option')
    expect(cards.map((b) => b.attrs.get('data-order-id'))).toEqual(['ap', 'rapid', 'promote'])
    expect(cards[1]!.textContent).toContain('화력전 · 희귀')
    cards[1]!.click()
    cards[2]!.click() // 이미 닫힌 창의 버튼
    expect(pick.mock.calls).toEqual([['rapid']])
    expect(hidden('order-backdrop')).toBe(true)
  })

  it('일시정지 중에는 작전 카드를 고르지 않고, 계속하면 다시 고를 수 있다', () => {
    screens.bindBattle(v2())
    const pick = vi.fn()
    screens.chooseOrder(OFFERS, pick)
    ui.one('hud-pause-btn').click()
    ui.all('order-option')[0]!.click()
    expect(pick).not.toHaveBeenCalled()
    ui.all('action-go').find((b) => b.textContent === '계속')!.click()
    ui.all('order-option')[0]!.click()
    expect(pick).toHaveBeenCalledWith('ap')
  })

  it.each([
    ['null', () => screens.chooseOrder(null)],
    ['bindBattle(null)', () => screens.bindBattle(null)],
    ['새 전투', () => screens.bindBattle(v2())],
    ['lobby()', () => screens.lobby()],
  ])('%s이면 창과 안내를 닫고 콜백을 버린다', (_name, end) => {
    screens.bindBattle(v2())
    const pick = vi.fn()
    screens.chooseOrder(OFFERS, pick)
    if (_name !== 'null') screens.coach({ id: 'a', text: '안내', anchor: 'field' })
    const stale = ui.all('order-option')
    end()
    stale.forEach((b) => b.click())
    expect(pick).not.toHaveBeenCalled()
    expect(hidden('order-backdrop')).toBe(true)
    expect(hidden('ui-coach')).toBe(true)
  })

  it('안내 말풍선은 가리킬 것이 화면에 있을 때만 나온다', () => {
    screens.bindBattle(v2())
    screens.hud({ ...FIGHT, phase: 'prep' })
    shop(true)
    screens.coach({ id: 'go', text: '전투 투입!', anchor: 'go' })
    expect([hidden('ui-coach'), ui.one('ui-shop').classList.contains('coach-go')]).toEqual([false, true])
    shop(false)
    screens.hud(FIGHT)
    expect([hidden('ui-coach'), ui.one('ui-shop').classList.contains('coach-go')]).toEqual([true, false])
    screens.coach({ id: 'cover', text: '전원 엄폐', anchor: 'command' })
    expect([hidden('ui-coach'), ui.one('ui-shop').classList.contains('coach-command')]).toEqual([false, true])
    screens.coach(null)
    expect(hidden('ui-coach')).toBe(true)
  })

  it('고른 작전 카드를 누르면 이름과 효과가 뜨고 다시 누르면 닫힌다', () => {
    screens.bindBattle(v2())
    screens.hud(FIGHT)
    expect(hidden('hud-orders')).toBe(true)
    screens.hud({ ...FIGHT, orders: [{ id: 'ap', name: '철갑탄 지급', tier: 1 }] })
    expect([hidden('hud-orders'), hidden('order-tip')]).toEqual([false, true])
    ui.one('hud-orders').click()
    expect(hidden('order-tip')).toBe(false)
    expect(ui.one('order-tip').textContent).toContain('철갑탄 지급')
    expect(ui.one('order-tip').textContent).toContain('피해 +30%')
    ui.one('hud-orders').click()
    expect(hidden('order-tip')).toBe(true)
  })

  it('가장 많이 잡은 병사가 있으면 활약의 첫 줄이고, 0명이거나 포기했으면 말하지 않는다', () => {
    screens.hud(FIGHT)
    const show = (o: object) => screens.result({ win: true, wave: 10, kills: 37, ...o }, vi.fn(), vi.fn())
    show({ ace: { name: '문기관', card: 'mg', kills: 23 } })
    expect(ui.one('result-best').textContent).toBe('문기관(기관총사수)이 23명을 막아 냈습니다')
    expect(ui.all('result-ace')).toHaveLength(1)
    show({ ace: { name: '이소라', card: 'rifle', kills: 1 } })
    expect(ui.one('result-best').textContent).toBe('이소라(소총수)가 1명을 막아 냈습니다')
    show({ ace: { name: '문기관', card: 'mg', kills: 0 } })
    expect(ui.one('result-best').textContent).toContain('저지선')
    expect(ui.all('result-ace')).toHaveLength(0)
    show({ win: false, gaveUp: true, ace: { name: '문기관', card: 'mg', kills: 5 } })
    expect(ui.all('result-best')).toHaveLength(0)
  })

  it('결과 화면에 도달 웨이브·처치·활약이 나오고, 포기하면 활약을 말하지 않는다', () => {
    screens.bindBattle(v2())
    screens.hud(FIGHT)
    screens.bindBattle(null) // 전투 씬은 결과보다 먼저 연결을 끊는다
    screens.result({ win: false, wave: 4, kills: 37 }, vi.fn(), vi.fn())
    expect(ui.all('result-num').map((n) => n.textContent)).toEqual(['4 / 10', '37명'])
    expect(ui.all('result-step').map((s) => s.className.replace('result-step', '').trim())).toEqual(['done', 'done', 'done', 'lost', '', '', '', '', '', ''])
    expect(ui.all('result-best')).toHaveLength(0) // 판 기록이 없으면 내세울 것도 없다
    screens.result({ win: true, wave: 10, kills: 37 }, vi.fn(), vi.fn())
    expect(ui.one('result-best').textContent).toContain('하나도 잃지 않고')
    screens.result({ win: false, wave: 4, kills: 37, gaveUp: true }, vi.fn(), vi.fn())
    expect(ui.all('result-best')).toHaveLength(0)
    expect(ui.all('result-tip')).toHaveLength(0)
  })

  describe('나아간 만큼(T-143)', () => {
    const none = { days: 0, merit: 3, rank: null }
    const show = (o: object, again = vi.fn()) => screens.result({ win: false, wave: 5, kills: 37, ...o }, again, vi.fn())

    it('남은 날이 어디서 어디로 줄었는지와 유공을 적고, 제목은 싸운 전선이다', () => {
      show({ career: { front: 1, gain: { days: 40, merit: 40, rank: null }, medals: [], elite: null } })
      expect(ui.one('modal-header').textContent).toBe('작전 실패 — 눈마루 고지 함락')
      expect(ui.one('days-from').textContent).toBe('D-1000')
      expect(ui.one('days-now').textContent).toBe('D-960')
      expect(ui.one('days-merit').textContent).toBe('유공 +40')
      expect([ui.all('days-still').length, ui.all('result-moment').length]).toEqual([0, 0])
    })

    it('날이 줄지 않으면 까닭을 적는다. 중단한 판도 같다', () => {
      show({ wave: 1, gaveUp: true, career: { front: 0, gain: { ...none, merit: 0 }, medals: [], elite: null } })
      expect(ui.one('modal-header').textContent).toBe('작전 중단 — 자발적 포기')
      expect(ui.all('days-from')).toHaveLength(0)
      expect(ui.one('days-still').textContent).toContain('1웨이브를 막으면 10일')
    })

    it('처음 있는 일을 한 장씩 넘기고, 다 보면 결과 단추가 그대로 눌린다', () => {
      vi.useFakeTimers()
      try {
        const again = vi.fn()
        show({ win: true, wave: 10, career: { front: 0, gain: { days: 200, merit: 100, rank: '일병' }, medals: ['gate', 'first'], elite: 'commando' } }, again)
        const seen: string[] = []
        while (ui.all('result-moment').length) {
          seen.push(`${ui.one('moment-kicker').textContent}/${ui.one('moment-name').textContent}`)
          ui.one('result-moment').click() // 뜨자마자 누른 것은 무시한다
          expect(ui.one('moment-name').textContent).toBe(seen[seen.length - 1]!.split('/')[1])
          vi.advanceTimersByTime(400)
          ui.one('result-moment').click()
        }
        expect(seen.slice(0, 4)).toEqual(['진급 신고/이등병 → 일병', '훈장 수여/위병소 방어장', '훈장 수여/첫 교전장', '정예 병과 증명/특임대원'])
        expect(seen[4]).toMatch(/^다음 전선.*눈마루 고지$/)
        ui.one('result-card').one('modal-actions').children[0]!.click()
        expect(again).toHaveBeenCalledTimes(1)
      } finally {
        vi.useRealTimers()
      }
    })

    it('건너뛰면 남은 장을 모두 닫는다', () => {
      show({ career: { front: 0, gain: none, medals: ['first', 'counter'], elite: null } })
      ui.one('moment-skip').click()
      expect(ui.all('result-moment')).toHaveLength(0)
    })

    it('뒤로가기는 장면을 먼저 닫고, 앱을 끄는 창을 띄우지 않는다', () => {
      show({ career: { front: 0, gain: none, medals: ['first'], elite: null } })
      const exit = vi.fn()
      screens.handleBack(exit)
      expect(ui.all('result-moment')).toHaveLength(0)
      expect(ui.one('result-card').parentElement!.classList.contains('hidden')).toBe(false)
      expect(exit).not.toHaveBeenCalled()
    })
  })
})
