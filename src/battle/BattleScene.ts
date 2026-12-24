import { Scene, type GameObjects, type Input } from 'phaser'
import { forecastStrip, type Forecast, guideBottom, hudBottom, scoutStrip } from './scout'
import { SCOUT, TRAINING, COACH, COMMAND, COVER, ELITE, RANKS, SUPPRESS, ORDERS, ORDER_WAVES, SQUAD, V2_FX, type Mods, BATTLE, BATTLE_AUDIO, BRANCHES, BRANCH_FX, type Branch, CARD_KEYS, CARDS, isElite, type EliteKey, CHARACTERS, ECONOMY, ADVANCE, POST, SURGE, ENEMIES, ENEMY_GUIDE, FX, GRID, LAYOUT, LOG, REWARD, ROOKIE, RUN, SUPPORT, UI, UNLOCK, type CardKey, type EnemyType } from '../data'
import { playAmb, playAt, playBgm, playSfx, stopSfx } from '../audio'
import { createRng, debug } from '../debug'
import { topMult, chargeAt, marchTo, postAhead, rubbleOf, surgePlan, heavyText, isAir, isHeavy, blizzardSoon, windOf, aceOf, waveNotice, waveReport, activeBranches, behindSandbag, baseFallen, breachLines, coachId, type CoachId, nextTraining, trainingAt, trainingText, type TrainingId, dist, pickFocus, gainCommand, grenadeCost, grenadeDamage, orderMods, rollOrders, motionPhase, artKey, newEnemies, afterRun, guideTip, colAt, defconOf, gasPlan, income, mineTokenPlan, cookSupplyBonus, unitInfoRows, mergeUnlocked, nextRun, nextUnlock, spawnPlan, synergies, signalIntervalMult, supportGrant, supportDamage, supportHit, supportHits, supportRefill, type SupportSource, type FlowPhase, type GasDrop, type LogEvent, type RunResult, type SpawnEvent } from '../rules'
import { awardMedals, eliteOf, frontOf, levelOf, proveElite, recordHeld } from '../career'
import { CAREER, FRONTS, LEVELS } from '../data-career'
import { medalsEarned } from '../medals'
import { defaultSave, leaveTraining, load, recordWin, save, type Save } from '../save'
import { stageOf, type StageDef } from '../stages'
import * as ui from '../ui/screens'
import { art, bodyCard, playAct, downMotion, loadArt, promoteMotion, setupArt, setupMotion, tickMotion } from './art'
import { armGas, clearGas, createGas, tickGas, type Gas } from './gas'
import { createBoard, deployIndex, type Board, type Unit } from './board'
import { drawLog } from './log'
import { foeArt, reveal } from './foes'
import { createLand, heliShadows, inOut, stepUp, sunrise, type Land } from './advance'
import { commanderDown, counter, dropAim, hurtEnemy, removeEnemy, spawnEnemy, suppress, tickEnemies, tickMines, tickRockets, type Enemy, type Rocket } from './enemies'
import { blastCovers, buildSandbag, createCovers, layRubble, leaveSandbags, patchCovers, reinforce, sandbags, settleCovers, type Covers } from './cover'
import { gunDust, bossIntro, commandFx, finalBlow, frontIntro, weather, howitzer, lob, scorch, streak } from './fx-v2'
import { ELITE_FX, GROUNDS } from '../data-fx'
import { bakeVehicles, gunMouth, heliPass, kickGun } from './vehicles'
import { lowFpsStreak } from './budget'
import { burst, colBand, explosion, fall, promoteFx, hitStop, isLowFx, laneFlash, lineBreach, resetStop, setFxOptions, setLowFx, shake, stopping } from './fx'
import { orderNow } from '../orders'
import { loadRuns, readKey, removeKey, saveRun } from './persist'
import { buyCard, createShop, refill, toOffers, useAdReroll, useAdSupply, type Shop } from './shop'
import { shopPool, squadPool } from '../squad'
import { clearAlliedActions, branchesOf, collectAllies, endWave, hunker, powerOf, setPower, startWave, tickAllies, type Ally } from './units'

// ponytail: 같은 시드로 재시작해도 판마다 다른 시퀀스. 디버그에서 두 번째 판을 재현하려면 페이지를 새로 연다
let runsThisPage = 0

type Strike = { col: number; left: number; damage: number; line: GameObjects.Rectangle; sent: number; landed: number; kills: number; gun?: Ally; aid?: true } // gun: 정예 K9 자주포반이 스스로 쏜 포격, aid: 완충지대의 지원군이 쏘는 포격

export class BattleScene extends Scene {
  // 헤드리스 검증이 읽으므로 모두 public
  public board!: Board
  public art = art // 실제 그림이 있는 키(없는 키는 도형). 헤드리스가 읽는다
  public phase: FlowPhase = 'prep'
  public wave = 1
  public supply = 0
  public speed: 1 | 2 = 1
  public kills = 0
  public result: 'win' | 'lose' | null = null
  public enemies: Enemy[] = []
  public plan: SpawnEvent[] = []
  public spawned: SpawnEvent[] = []
  public lineUsed: boolean[] = [] // 열마다 하나인 저지선을 썼는가. 모두 쓰면 함락
  public prepLeft = 0
  public settleLeft = 0
  public clock = 0
  public nextIdx = 0
  private spawnRand!: () => number
  private dogRand!: () => number
  private gasRand!: () => number
  public gas!: Gas
  public gasDrops: GasDrop[] = [] // 이번 웨이브 화학탄 일정(헤드리스가 읽는다)
  public gasExtra = 0 // ?gas=N: 웨이브마다 화학탄 N회 추가
  // K9 포격(V2-DESIGN §6.6): 웨이브마다 차는 횟수(최대 SUPPORT.max)와 통신병·연락관의 추가 횟수를 따로 센다. 기본 횟수부터 쓴다
  // picking 남은 초(0이면 고르는 중 아님), strikes 예약된 포격(sent: 날린 포탄 수, landed: 떨어진 포탄 수)
  public supportBase = 0
  public supportExtra = 0
  public picking = 0
  public strikes: Strike[] = []
  public supportSources: SupportSource[] = []
  private supportOverride = false
  private pickBands: GameObjects.Shape[] = [] // 고르는 동안의 표시(열 칸·던질 범위·남은 시간)
  private pickRange: GameObjects.Ellipse | null = null // 수류탄이 떨어질 범위. 손끝을 따라다니고, 던지면 떨어질 때까지 남는다
  private pickTimer: { bar: GameObjects.Rectangle; text: GameObjects.Text } | null = null
  // v2(docs/V2-DESIGN.md §2~§5)
  public covers!: Covers
  public rockets: Rocket[] = []
  public command = 0 // 지휘력(소수)
  public coaching: CoachId | null = null // 떠 있는 첫 판 안내
  private guideLeft = 0 // 처음 만나는 적 안내가 떠 있을 남은 실제 초
  private guideQueue: EnemyType[] = [] // 아직 보여 주지 않은 종류
  private guideWave = 0 // 안내를 이미 살핀 웨이브
  private coachSlow = 0 // 안내 때문에 시간을 더 늦출 수 있는 실제 초
  // 훈련 한 판(V2-DESIGN §6.7). 단계는 TRAINING.steps의 번호이고, 넘어가는 조건은 rules.nextTraining이 정한다
  public training = false
  private step = 0
  private bought = 0
  private did = false // 이 단계에서 시킨 일을 했는가
  private used = false // 이 단계의 수류탄·K9을 쐈다. 떨어진 것을 볼 때까지 did는 아직이다
  private armed = false // 이 단계의 적이 한 번이라도 함께 조준했는가
  private gapLeft = 0 // 다음 단계의 적이 나오기까지
  private trainKey = ''
  private trainMarks: GameObjects.Graphics | null = null
  private markClock = 0
  public countered = false // 이번 판에 조준을 끊어 봤는가
  public counters = 0 // 이번 판에 조준을 끊은 횟수(훈장)
  public armorDowns = 0 // 이번 판에 부순 장갑차(훈장)
  public front = 0 // 지금 싸우는 전선(FRONTS 순서)
  public focus: Enemy | null = null
  public focusLeft = 0
  public focusCd = 0
  public aiming: 'grenade' | 'build' | null = null // 위치를 고르는 중인 명령
  private aimLeft = 0
  private lobs: { col: number; y: number; left: number; mark: GameObjects.Ellipse | null }[] = []
  private focusMark: GameObjects.Ellipse | null = null
  public orders: string[] = [] // 이번 판에 고른 작전 카드
  public mods: Mods = orderMods([])
  public orderOffers: string[] = [] // 마지막으로 제시한 카드(고른 뒤에도 남는다. 봇이 읽는다)
  public ordering = false // 작전 카드를 고르는 중(전투 시간 정지)
  private orderRand!: () => number
  private fireRand!: () => number
  // T-147 나아가는 싸움. 보상·돌격·총공세
  private land: Land | null = null
  private march = 0 // 다음 땅으로 나아가는 장면이 남은 실제 초
  public freeBags = 0 // 공짜로 세울 수 있는 모래주머니
  public charging = false // 초소만 남아 전원 돌격 중
  private siege = 0 // 우리 포탄이 초소에 떨어지기까지
  private shelled = false // 그 포탄을 이미 날렸는가
  public surge = 0 // 이어진 총공세의 번호(0: 첫 파도)
  public surgeAt = 0 // 지금 파도가 시작된 전투 시각
  private surgeRand!: () => number
  private showWin: (() => void) | null = null // 이긴 전장을 잠깐 보여 준 뒤 결과 창을 연다
  private winLeft = 0
  private noticeAt = 0 // 이 시각(전투 초)부터 끝 알림을 다시 띄운다
  private noticeText = ''
  private killsBefore = 0 // 이 웨이브가 시작될 때의 처치 수
  private bossDowns = 0 // 이 웨이브에 격파한 장갑차. 저지선을 뚫고 사라진 것은 세지 않는다
  private tankDowns = 0 // 이번 웨이브에 격파한 전차 수
  private killers = new Set<Unit>() // 적을 쓰러뜨린 병사(판 것도 남긴다)
  private killTimes: number[] = [] // 연속 처치 연출용
  public selecting = false
  public buying = false
  private runGeneration = 0
  private selectionUnit: Unit | null = null
  private selectionPick: ((spec: 'A' | 'B') => void) | null = null
  private waveRewarded = false
  public paused = false
  private meeting = false // 처음 산 병사의 소개가 떠 있다. 준비 시간이 멈춘다
  public hudCalls = 0 // ui.hud를 실제로 부른 횟수(헤드리스가 읽는다)
  private hudKey = ''
  public store!: Shop
  public unlocked: CardKey[] = []
  public ready = false // save 로드가 끝나 판이 만들어졌는가(헤드리스가 기다린다)
  public sv: Save = defaultSave() // 읽어 온 저장 내용(해금·최고 기록·이름)
  public pool: CardKey[] = [] // 이 준비 단계의 상점 풀(해금이 생겨도 현재 단계에는 반영하지 않는다)
  public squad: CardKey[] = [] // 이 판의 출전 편성. 판을 시작할 때 한 번만 정한다(V2-DESIGN §6.4)
  public newUnlock: CardKey | null = null
  public modal = false // 부활 제안이 떠 있는 동안 전투 정지
  public reviveUsed = false
  public gaveUp = false // 포기로 끝났는가(03-05 기록이 쓴다)
  private scout: GameObjects.Container | null = null // 준비 단계의 정찰 보고
  private forecast: GameObjects.Container | null = null // 눈보라 예보(준비)와 눈보라 표시(전투)
  private lineMarks: GameObjects.GameObject[][] = [] // 열마다 저지선 소진 표시(부활하면 되살린 열만 지운다)
  private shopKey = ''
  // 판 기록(GDD §11). Phaser Scene.events를 덮지 않도록 runEvents로 짓는다
  public runEvents: LogEvent[] = []
  public logOnly = false // ?scene=log: 판 없이 기록 표만
  public wallSec = 0 // 일시정지·모달을 뺀 실제 경과 초(배속 무관)
  private lowFpsSec = 0 // 프레임 속도가 autoLowFps 아래로 이어진 시간(초)
  public vulnKills = 0 // 이번 웨이브에 취약 상태로 죽은 적 수(웨이브 끝에 vuln_kill로 기록)

  constructor() {
    super('battle')
  }

  // 클래스 필드 초기값은 생성자에서 한 번만 돈다. 씬 재시작은 create만 다시 부르므로 판 상태는 여기서 전부 되돌린다
  private levels: (card: CardKey) => number = () => 1
  public elite: EliteKey | null = null // 이 판에 부를 수 있는 정예. 부르면 null
  private entering = 0 // 정예 등장 장면이 떠 있을 남은 실제 초
  private sandbox = false // ?elite=로 연 판. 저장을 바꾸지 않는다
  private callKey = ''

  private keep(job: () => unknown) {
    if (!this.sandbox) job()
  }

  private resetRun() {
    clearAlliedActions(this)
    this.runGeneration += 1
    this.selecting = false
    this.buying = false
    this.selectionUnit = null
    this.selectionPick = null
    this.waveRewarded = false
    ui.chooseSpecialty(null)
    this.phase = 'prep'
    this.wave = this.training ? 1 : Math.min(CAREER.waves, Math.max(1, debug.wave ?? 1))
    this.supply = this.training ? TRAINING.supply : (debug.supply ?? ECONOMY.startSupply)
    this.step = 0
    this.bought = 0
    this.did = false
    this.used = false
    this.armed = false
    this.gapLeft = 0
    this.trainKey = ''
    this.trainMarks = null
    this.markClock = 0
    this.kills = 0
    this.killers = new Set()
    this.showWin = null
    this.result = null
    this.enemies = []
    this.plan = []
    this.spawned = []
    this.gasDrops = []
    this.picking = 0
    this.strikes = []
    this.pickBands = []
    this.pickRange = null
    this.pickTimer = null
    // ponytail: 게이트 때 debug.ts로 옮긴다
    const sup = new URLSearchParams(location.search).get('support')
    this.supportOverride = sup !== null
    this.supportSources = []
    this.supportBase = 0
    this.supportExtra = Number(sup) || 0 // ?support=N: 채우지 않고 N회로 시작한다
    this.rockets = []
    this.land = null
    this.march = 0
    this.freeBags = 0
    this.charging = false
    this.surge = 0
    this.surgeAt = 0
    this.command = COMMAND.start
    this.coaching = null
    this.guideLeft = 0
    this.guideQueue = []
    this.guideWave = 0
    this.coachSlow = COACH.slowSec
    this.countered = false
    this.counters = 0
    this.armorDowns = 0
    this.focus = null
    this.focusLeft = 0
    this.focusCd = 0
    this.aiming = null
    this.aimLeft = 0
    this.lobs = []
    this.focusMark = null
    this.orders = [...(debug.orders ?? [])]
    this.syncMods()
    this.orderOffers = []
    this.ordering = false
    this.killTimes = []
    ui.chooseOrder(null)
    this.lineUsed = Array<boolean>(LAYOUT.cols).fill(false)
    this.prepLeft = 0
    this.settleLeft = 0
    this.clock = 0
    this.nextIdx = 0
    this.paused = false
    this.meeting = false
    this.elite = null
    this.entering = 0
    this.callKey = ''
    ui.eliteCall(null)
    ui.eliteEntrance(null)
    this.modal = false
    this.reviveUsed = false
    this.gaveUp = false
    this.newUnlock = null
    this.lineMarks = []
    this.scout = null
    this.forecast = null
    this.shopKey = ''
    this.runEvents = []
    this.wallSec = 0
    this.lowFpsSec = 0
    this.vulnKills = 0
    resetStop()
    this.hudKey = ''
    this.hudCalls = 0
    this.data.set('motionSerial', 0)
    this.tweens.resumeAll()
  }

  // 지금 전선의 판(웨이브 표·엄폐물·날씨)
  get stage(): StageDef {
    return stageOf(this.front)
  }

  private log(ev: LogEvent) {
    this.runEvents.push(ev)
  }

  // 웨이브 클리어 기록. 정산 수입을 더하기 전 값이다
  private clearWave() {
    if (this.waveRewarded) return
    this.waveRewarded = true
    this.supply += cookSupplyBonus(this.board.deployed().map((d) => d.unit))
    this.flushVulnKills()
    this.log({ e: 'wave_clear', wave: this.wave, lines: this.lineUsed.filter((u) => !u).length, supply: this.supply })
  }

  get support(): number {
    return this.supportBase + this.supportExtra
  }

  // 지원 보너스는 판당 출처별 한 번. 판매·재배치나 웨이브 전환으로 다시 충전하지 않는다.
  private syncSignalSupport() {
    if (this.supportOverride || !this.board) return
    const signals = collectAllies(this.board).filter((a) => a.combat.alive && a.unit.card === 'signal').map((a) => ({ ...a.unit, col: a.col, row: a.row }))
    const grant = supportGrant(this.supportSources, signals)
    this.supportSources = grant.sources
    this.supportExtra += grant.bonus
  }

  // 취약 처치 수를 기록하고 0으로 되돌린다(없으면 기록하지 않는다)
  private flushVulnKills() {
    if (this.vulnKills > 0) this.log({ e: 'vuln_kill', wave: this.wave, n: this.vulnKills })
    this.vulnKills = 0
  }

  preload() {
    loadArt(this)
  }

  // training: 생활관이 넘긴다. 넘기지 않으면(주소로 바로 연 전투) ?training=1을 본다
  create(data?: { training?: boolean }) {
    if (debug.scene === 'log') {
      this.logOnly = true
      this.cameras.main.setBackgroundColor(UI.colors.bg)
      drawLog(this, loadRuns())
      return
    }
    this.logOnly = false
    setupArt(this)
    bakeVehicles(this)
    this.training = data?.training ?? debug.training ?? false
    this.resetRun()
    if (this.training && data?.training === undefined) this.step = trainingAt(debug.step)
    this.log({ e: 'run_start', run: nextRun(loadRuns()) })
    // 화면이 길면 판 전체를 아래로 내린다. 값만 넘기고 좌표 계산은 board.ts가 한다
    const dy = this.scale.height - LAYOUT.baseHeight
    this.cameras.main.setBackgroundColor(UI.colors.bg)
    const base = debug.seed + runsThisPage * RUN.reseedStep
    if (!this.training) runsThisPage += 1 // 훈련은 다음 판의 시드를 바꾸지 않는다
    this.spawnRand = createRng(base)
    this.dogRand = createRng(base + 1)
    this.gasRand = createRng(base + RUN.gasSeed)
    this.orderRand = createRng(base + RUN.orderSeed)
    this.fireRand = createRng(base + RUN.fireSeed)
    this.surgeRand = createRng(base + RUN.surgeSeed)
    // ponytail: 게이트 때 debug.ts로 옮긴다
    this.gasExtra = Number(new URLSearchParams(location.search).get('gas') ?? 0) || 0
    this.store = createShop(base + 2)
    this.ready = false
    const generation = this.runGeneration
    this.events.once('shutdown', () => {
      // 결과 곡은 다음 화면이 부른 곡으로 넘어간다. 생활관이 켠 음악을 늦은 shutdown이 끄지 않는다.
      if (!this.result) playBgm(null)
      playAmb(null)
      clearAlliedActions(this)
      this.endSupport()
      this.runGeneration += 1
      this.ready = false
      this.cancelSelection()
      this.ordering = false
      ui.chooseOrder(null)
      ui.bindBattle(null)
      ui.cardInfo(null)
      ui.eliteCall(null)
      ui.eliteEntrance(null)
    })
    // 로드가 끝나기 전에는 판을 만들지 않는다. 실패해도 기본 저장으로 진행한다
    load()
      .catch(() => defaultSave())
      .then((sv) => { if (generation === this.runGeneration) this.begin(sv, dy) })
  }

  // 저장을 읽은 뒤 판 만들기(보드·신병·덱·첫 상점)
  private begin(sv: Save, dy: number) {
    this.sv = sv
    const want = this.training ? null : (debug.elite ?? eliteOf(sv)) // ?elite=none: 데려가지 않는다
    this.elite = want && isElite(want) ? want : null
    this.sandbox = !!debug.elite && !!this.elite
    setFxOptions({ dmgNumbers: sv.settings.dmgNumbers }) // 설정의 "데미지 숫자"가 전투 연출에 닿는다(이전에는 저장만 되고 쓰이지 않았다)
    const legacy = readKey(LOG.unlockedKey) // 예전 d2_unlocked: 처음 한 번 save로 옮기고 지운다
    const merged = mergeUnlocked(sv.unlocked, legacy)
    sv.unlocked = merged
    if (legacy !== null) {
      this.keep(() => {
        removeKey(LOG.unlockedKey)
        void save(sv).catch(() => {})
      })
    }
    this.front = this.training ? 0 : Math.max(0, debug.front ? FRONTS.findIndex((f) => f.id === debug.front) : frontOf(sv))
    this.unlocked = debug.unlock === 'all' ? [...CARD_KEYS] : merged
    this.squad = this.training ? [ROOKIE.card] : squadPool(this.unlocked, debug.squad ?? sv.squad)
    if (!this.training && !debug.squad && debug.unlock !== 'all') sv.squad = this.squad // 디버그로 연 판은 저장된 편성을 바꾸지 않는다

    const at = debug.level ? Math.min(LEVELS.max, debug.level) : 0 // ?level=3: 모든 병과. 훈련은 늘 레벨 1
    const { levels } = sv
    this.levels = this.training ? () => 1 : (card) => at || levelOf({ levels }, card) // 판을 시작할 때의 레벨이 끝까지 간다
    this.board = createBoard(this, {
      dy,
      ground: this.stage.ground,
      line: this.stage.words?.line ?? `${FRONTS[this.front]!.name} ${UI.text.line}`,
      keep: this.training,
      name: (card) => card === 'rifle' ? sv.name || ROOKIE.name : CHARACTERS[card].name,
      onSpecialty: (unit, done) => this.chooseSpecialty(unit, done),
      onSell: (refund) => {
        this.supply += refund
      },
      onMerge: (card, rank) => this.log({ e: 'merge', card, rank }),
      onHold: (u) => {
        if (!u) return ui.cardInfo(null)
        const allies = collectAllies(this.board)
        const entry = allies.find((a) => a.unit === u)
        const signals = allies.filter((a) => a.unit.card === 'signal').map((a) => ({ ...a.unit, col: a.col, row: a.row, alive: a.combat.alive }))
        const signalMult = entry ? signalIntervalMult(signals, entry.col, entry.row) : 1
        // 대기석 카드도 지금 배치된 병과를 기준으로 보여 준다
        ui.cardInfoDetail(u.card, u.rank, { name: u.name, spec: u.spec, rows: unitInfoRows(u, allies.filter((a) => a.unit.card === u.card).length, defconOf(this.wave) === 1, signalMult, branchesOf(allies), powerOf(u.card)) })
      },
    })
    weather(this, this.stage.weather)
    this.covers = createCovers(this, this.board, GROUNDS[this.stage.ground].cover) // 카드보다 먼저 만들어 모래주머니가 카드 뒤에 깔린다
    if (this.stage.waves.some((w) => w.post > 0)) this.land = createLand(this, this.board)
    for (const [col, row] of COVER.start) buildSandbag(this.covers, col, row, this.mods)
    // 신병을 먼저 놓아야 디버그 덱이 같은 칸을 차지하지 않는다
    this.board.place('deploy', deployIndex(ROOKIE.col, ROOKIE.row), { card: ROOKIE.card, rank: 1, name: sv.name || ROOKIE.name })
    this.gas = createGas(this, this.board)
    if (this.training) this.dealTraining()
    else this.board.dealDeck(debug.deck ?? [], debug.rank, debug.spec)

    this.setSpeed(debug.speed ?? 1)
    ui.bindBattle({
      pause: () => this.pause(),
      resume: () => this.resume(),
      setSpeed: (s) => this.setSpeed(s),
      quit: () => this.quit(),
      adReroll: () => this.adReroll(),
      adSupply: () => this.adSupply(),
      fireSupport: () => this.fireSupport(),
      grenade: () => this.grenade(),
      takeCover: () => this.takeCover(),
      buildCover: this.training ? undefined : () => this.buildCover(),
      skip: this.training ? () => this.endTraining(false) : undefined,
    })
    this.input.on('pointermove', (p: Input.Pointer) => {
      if (!this.pickRange) return
      const at = this.board.toCell(p.worldX, p.worldY)
      this.placeRange(this.pickRange, at.col, at.y)
    })
    this.input.on('pointerdown', (p: Input.Pointer) => {
      if (this.inputBlocked()) return
      if (this.march > 0) return this.arrive()
      if (this.picking > 0) return this.pickColumn(colAt(p.worldX))
      const at = this.board.toCell(p.worldX, p.worldY)
      if (this.aiming === 'grenade') return this.throwGrenade(at.col, at.y)
      if (this.aiming === 'build') return this.build(Math.round(at.col), Math.floor(at.y - GRID.deployTop))
      if (this.phase === 'fight') this.focusAt(at.col, at.y)
    })
    this.ready = true
    this.startPrep()
    if (!this.training) frontIntro(this, FRONTS[this.front]!.name, FRONTS[this.front]!.order)
    if (this.training && TRAINING.steps[this.step]!.no > 4) this.startFight() // ?step=5 이상
    this.syncHud()
  }

  pause() {
    if (this.result) return
    this.paused = true
    this.syncLock()
    this.tweens.pauseAll()
  }

  resume() {
    this.paused = false
    if (!this.selecting && !this.modal && !this.ordering && !this.meeting) this.tweens.resumeAll()
    this.syncLock()
    if (this.selecting) this.showSelection()
    else if (this.ordering) this.showOrders()
  }

  private inputBlocked() {
    return this.meeting || this.busy()
  }

  private busy() {
    return !this.ready || !!this.result || this.paused || this.modal || this.selecting || this.buying || this.ordering
  }

  private syncLock() {
    this.board?.lock(this.inputBlocked() || this.picking > 0 || this.aiming !== null)
  }

  private chooseSpecialty(unit: Unit, done: (spec: 'A' | 'B') => void) {
    this.selecting = true
    this.selectionUnit = unit
    this.selectionPick = done
    this.tweens.pauseAll()
    this.syncLock()
    this.syncShop()
    this.showSelection()
  }

  private showSelection() {
    const unit = this.selectionUnit
    const done = this.selectionPick
    if (!unit || !done) return
    const generation = this.runGeneration
    ui.chooseSpecialty(unit, (spec) => {
      if (generation !== this.runGeneration || this.result || this.paused || !this.selecting || this.selectionUnit !== unit || this.selectionPick !== done) return
      if (!this.board.units().some((entry) => entry.unit === unit)) return
      this.selecting = false
      this.selectionUnit = null
      this.selectionPick = null
      ui.chooseSpecialty(null)
      done(spec)
      if (!this.selecting && !this.paused && !this.modal) this.tweens.resumeAll()
      this.syncLock()
      this.syncShop()
    })
  }

  private cancelSelection() {
    this.selecting = false
    this.buying = false
    this.selectionUnit = null
    this.selectionPick = null
    ui.chooseSpecialty(null)
  }

  // 포기
  quit() {
    if (this.training) return this.endTraining(false)
    this.cancelSelection()
    this.ordering = false
    ui.chooseOrder(null)
    this.resume() // 트윈이 멈춘 채 결과로 가지 않게
    this.gaveUp = true
    this.finish(false)
  }

  // 광고 자체는 M4에서 B가 연결, 여기서는 보상만 적용
  adReroll() {
    if (this.training || this.inputBlocked() || this.phase !== 'prep' || !useAdReroll(this.store)) return
    refill(this.store, this.pool)
    this.syncShop()
  }

  adSupply() {
    if (this.training || this.inputBlocked() || !useAdSupply(this.store)) return
    this.supply += REWARD.adSupplyAmount
  }

  setSpeed(s: 1 | 2) {
    this.speed = s
    this.tweens.timeScale = s
  }

  startPrep() {
    playBgm(BATTLE_AUDIO.bgm.prep)
    playAmb(BATTLE_AUDIO.amb)
    this.phase = 'prep'
    setPower(this.levels, this.wave)
    this.board.setPhase('prep')
    if (!this.supportOverride) this.supportBase = supportRefill(this.supportBase)
    // 지뢰설치병 수·계급·시너지로 이번 준비 단계 토큰이 정해진다(MINE-01)
    this.waveRewarded = false
    this.dealMines()
    this.board.sky.set(this.wave)
    if (this.land) this.land.post(postAhead(this.stage, this.wave) ? 'stand' : 'none')
    if (this.stage.legs) layRubble(this.covers, rubbleOf(this.stage, this.wave))
    this.prepLeft = this.wave === 1 ? BATTLE.prepFirst : BATTLE.prepNext
    if (this.training) {
      this.store.offers = [...TRAINING.offers]
      return this.syncShop()
    }
    this.plan = spawnPlan(this.wave, this.spawnRand, defconOf(this.wave) === 1, this.stage.waves) // 정찰 보고가 보여 준 그대로 나온다
    this.scout?.destroy()
    this.scout = scoutStrip(this, this.plan)
    this.setForecast(this.wave === 1 && this.stage.lanes.some((n) => n !== 1) ? 'ford' : blizzardSoon(this.stage, this.wave))
    this.pool = shopPool(this.squad, this.newUnlock)
    refill(this.store, this.pool) // 준비 단계마다 무료로 새로 채운다
    if (this.wave === UNLOCK.atWave) this.unlockNext() // 새 카드는 다음 준비 단계 풀부터
    this.syncShop()
    if (ORDER_WAVES.includes(this.wave)) this.offerOrders()
  }

  // 눈보라: 준비 단계의 예보와 전투 중 표시. 바람은 전투가 시작될 때 불고, 막아 내면 갠다
  private setForecast(kind: Forecast | null) {
    this.forecast?.destroy()
    this.forecast = kind && forecastStrip(this, kind)
    this.placeForecast()
  }

  private placeForecast() {
    if (!this.forecast) return
    const { gap, h } = SCOUT.strip
    this.forecast.setY(this.phase === 'prep' ? Math.max(hudBottom(this) + gap + h, guideBottom(this)) + gap * 2 : hudBottom(this) + gap * 2)
  }

  private dealMines() {
    const miners = this.board.deployed().filter((d) => d.unit.card === 'miner').map((d) => d.unit)
    this.board.setTokens([...mineTokenPlan(miners), ...Array.from({ length: this.mods.mines }, () => ({ anti: false, stun: false }))])
  }

  // ---- v2 작전 카드 ----
  private syncMods() {
    this.mods = orderMods(this.orders)
    this.data.set('mods', this.mods)
  }

  private offerOrders() {
    this.orderOffers = rollOrders(this.orders, this.orderRand)
    if (this.orderOffers.length === 0) return
    this.ordering = true
    this.syncLock()
    this.syncShop()
    this.showOrders()
  }

  private showOrders() {
    const generation = this.runGeneration
    const units = collectAllies(this.board).map((a) => ({ ...a.unit, backRow: a.row === LAYOUT.deployRows - 1, covered: behindSandbag(sandbags(this.covers), a) }))
    const now = { units, mods: this.mods, wave: this.wave, support: this.support, sandbags: sandbags(this.covers).length, branches: activeBranches(units.map((u) => u.card)) }
    ui.chooseOrder(this.orderOffers.map((id) => ({ id, ...ORDERS[id]!, now: orderNow(id, now) ?? undefined })), (id) => {
      if (generation === this.runGeneration && !this.paused && !this.result) this.pickOrder(id)
    })
  }

  pickOrder(id: string) {
    if (!this.ordering || !this.orderOffers.includes(id)) return
    this.ordering = false
    ui.chooseOrder(null)
    playSfx(BATTLE_AUDIO.order)
    this.orders.push(id)
    this.syncMods()
    this.log({ e: 'order', wave: this.wave, id })
    const got = ORDERS[id]!.mods
    this.supportExtra += got.support ?? 0
    if (got.coverHp) reinforce(this.covers, this.mods)
    if (got.mines) this.dealMines() // 고르는 시점은 준비 단계 첫 순간이라 아직 묻은 토큰이 없다
    this.syncLock()
    this.syncShop()
    if (got.promote) {
      const pool = this.board.units().filter((u) => u.zone === 'deploy' && u.unit.rank < RANKS.max)
      const pick = pool[Math.floor(this.orderRand() * pool.length)]
      if (pick) this.board.promote(pick.zone, pick.i)
    }
  }

  // ---- v2 전술 명령 ----
  private spend(cost: number): boolean {
    if (this.command < cost) return false
    this.command -= cost
    return true
  }

  // 누른 자리의 적을 집중 사격 표적으로 삼는다. 붉은 고리(조준 중)가 먼저다
  focusAt(col: number, y: number) {
    const foes = this.enemies.filter((e) => e.hp > 0 && !e.gone)
    const i = pickFocus({ col, y }, foes.map((e) => ({ col: e.col, y: e.y, aiming: !!e.aim })), COMMAND.focusPick)
    if (i !== null) this.focusEnemy(foes[i]!)
  }

  focusEnemy(e: Enemy) {
    if (!this.may('counter') || (this.training && !e.aim)) return
    if (this.inputBlocked() || this.phase !== 'fight') return
    reveal(this, e) // 숨은 침투조는 누르면 드러난다. 집중 사격이 준비되지 않았어도 통한다
    if ( this.focusCd > 0 || this.focus === e) return
    this.endFocus()
    this.focus = e
    this.focusLeft = COMMAND.focusSec
    this.focusCd = COMMAND.focusCooldown
    const { r, lineW, color } = V2_FX.focus
    this.focusMark = this.add.ellipse(e.view.x, e.view.y, r * 2, r * 2).setStrokeStyle(lineW, color).setDepth(UI.fx.fxDepth)
    commandFx(this, 'focus', e.view.x, e.view.y)
    if (counter(this, e)) {
      this.did = true
      this.countered = true
      this.counters += 1
      this.command = Math.min(COMMAND.max, this.command + COMMAND.counterGain)
    }
    this.log({ e: 'command', wave: this.wave, kind: 'focus' })
  }

  private endFocus() {
    this.focus = null
    this.focusLeft = 0
    this.focusMark?.destroy()
    this.focusMark = null
  }

  takeCover() {
    if (!this.may('cover') || this.inputBlocked() || this.phase !== 'fight' || !this.spend(COMMAND.coverCost)) return
    hunker(collectAllies(this.board))
    patchCovers(this.covers, COMMAND.coverRepair)
    const p = this.board.toScreen((LAYOUT.cols - 1) / 2, GRID.deployTop + LAYOUT.deployRows / 2)
    commandFx(this, 'cover', p.x, p.y)
    this.did = true
    this.log({ e: 'command', wave: this.wave, kind: 'cover' })
  }

  // 위치 고르기를 켜고 끈다. 지휘력·보급은 확정할 때만 쓴다
  private aimAt(kind: 'grenade' | 'build') {
    if (this.aiming === kind) return this.endAim()
    if (this.picking > 0) return
    this.endAim()
    this.aiming = kind
    this.aimLeft = COMMAND.aimSec
    if (kind === 'grenade') {
      this.showRange()
      return this.syncLock()
    }
    const { color, alpha } = V2_FX.pick
    const y0 = this.board.toScreen(0, GRID.deployTop).y
    const y1 = this.board.toScreen(0, GRID.lineY).y
    for (let c = 0; c < LAYOUT.cols; c++) this.pickBands.push(colBand(this, this.board.toScreen(c, 0).x, y0, y1, LAYOUT.cell, color, alpha))
    this.syncLock()
  }

  // 수류탄: 던질 수 있는 곳의 테두리와 떨어질 범위
  private showRange() {
    const { field, range } = V2_FX.aimPick
    const { color } = V2_FX.pick
    const y0 = this.board.toScreen(0, 0).y
    const y1 = this.board.toScreen(0, GRID.lineY).y
    this.pickBands.push(colBand(this, LAYOUT.width / 2, y0, y1, LAYOUT.cols * LAYOUT.cell, color, 0).setStrokeStyle(field.lineW, color, field.line))
    const d = COMMAND.grenadeRadius * LAYOUT.cell * 2
    this.pickRange = this.add.ellipse(0, 0, d, d, color, range.fill).setStrokeStyle(range.lineW, color, range.line).setDepth(UI.fx.fxDepth)
    this.placeRange(this.pickRange, range.start.col, range.start.y)
    this.showPickTime(COMMAND.aimSec, COMMAND.aimSec)
  }

  // 화면 위쪽은 세로가 눌려 있어(squashY) 판정 원의 위아래 끝을 화면으로 옮겨 맞춘다
  private placeRange(mark: GameObjects.Ellipse, col: number, y: number) {
    const top = this.board.toScreen(col, y - COMMAND.grenadeRadius)
    const bottom = this.board.toScreen(col, y + COMMAND.grenadeRadius).y
    mark.setPosition(top.x, (top.y + bottom) / 2).setScale(1, (bottom - top.y) / mark.height)
  }

  // 고를 수 있는 시간이 얼마나 남았는가. 제한이 없는 훈련에는 없다
  private showPickTime(left: number, of: number) {
    if (this.training) return
    const { h, dy, bg, bgAlpha, fontPx, textDy } = V2_FX.aimPick.timer
    if (!this.pickTimer) {
      const y = hudBottom(this) + dy
      const bar = (color: number, alpha: number) => this.add.rectangle(0, y, LAYOUT.width, h, color, alpha).setOrigin(0, 0).setScrollFactor(0).setDepth(UI.fx.labelDepth)
      this.pickBands.push(bar(bg, bgAlpha))
      this.pickTimer = {
        bar: bar(V2_FX.pick.color, 1),
        text: this.add.text(LAYOUT.width / 2, y + textDy, '', { fontFamily: UI.text.fontFamily, fontSize: `${fontPx}px`, color: UI.text.color, backgroundColor: UI.card.nameStroke, padding: { x: 8, y: 2 } }).setOrigin(0.5).setScrollFactor(0).setDepth(UI.fx.labelDepth),
      }
    }
    this.pickTimer.bar.setScale(Math.max(0, left / of), 1)
    this.pickTimer.text.setText(`${UI.text.pickLeft} ${Math.max(1, Math.ceil(left))}초`)
  }

  private endAim() {
    if (!this.aiming) return
    this.aiming = null
    this.endPick()
  }

  grenade() {
    if (!this.may('grenade') || this.inputBlocked() || this.phase !== 'fight' || this.command < grenadeCost(this.mods)) return
    this.aimAt('grenade')
  }

  throwGrenade(col: number, y: number) {
    const mark = this.pickRange
    this.pickRange = null // 던지면 떨어질 때까지 남긴다
    this.endAim()
    if (this.inputBlocked() || this.phase !== 'fight' || col < -0.5 || col > LAYOUT.cols - 0.5 || y < 0 || y > GRID.lineY || !this.spend(grenadeCost(this.mods))) return mark?.destroy()
    this.lobs.push({ col, y, left: COMMAND.grenadeFlight, mark })
    this.used = true
    const from = this.board.toScreen(col, GRID.lineY)
    const to = this.board.toScreen(col, y)
    if (mark) this.placeRange(mark, col, y)
    lob(this, from.x, from.y, to.x, to.y, COMMAND.grenadeFlight, 'grenade')
    commandFx(this, 'grenade', to.x, to.y)
    this.log({ e: 'command', wave: this.wave, kind: 'grenade' })
  }

  buildCover() {
    if (this.inputBlocked() || this.phase !== 'prep') return
    if (this.supply < this.bagCost) return ui.banner(UI.text.bannerPoor, 'info')
    this.aimAt('build')
  }

  build(col: number, row: number): boolean {
    this.endAim()
    if (this.inputBlocked() || this.phase !== 'prep' || this.supply < this.bagCost || !buildSandbag(this.covers, col, row, this.mods)) return false
    playAt(BATTLE_AUDIO.build, col)
    this.supply -= this.bagCost
    this.freeBags = Math.max(0, this.freeBags - 1)
    this.log({ e: 'command', wave: this.wave, kind: 'build' })
    this.syncShop()
    return true
  }

  // 지휘력 회복, 표적 추적, 수류탄 착탄
  private tickCommands(dt: number, branches: readonly Branch[]) {
    this.command = gainCommand(this.command, dt, 0, this.mods, branches)
    this.focusCd = Math.max(0, this.focusCd - dt)
    if (this.focus) {
      this.focusLeft -= dt
      if (this.focusLeft <= 0 || this.focus.hp <= 0 || this.focus.gone) this.endFocus()
      else this.focusMark?.setPosition(this.focus.view.x, this.focus.view.y)
    }
    if (this.aiming && !this.training) { // 훈련에서는 고를 때까지 기다린다
      this.aimLeft -= dt
      this.showPickTime(this.aimLeft, COMMAND.aimSec)
      if (this.aimLeft <= 0) this.endAim()
    }
    this.lobs = this.lobs.filter((g) => {
      g.left -= dt
      if (g.left > 0) return true
      g.mark?.destroy()
      const p = this.board.toScreen(g.col, g.y)
      const dmg = grenadeDamage(this.wave, this.mods)
      playAt(BATTLE_AUDIO.grenade, g.col)
      explosion(this, p.x, p.y)
      scorch(this, p.x, p.y, COMMAND.grenadeRadius * LAYOUT.cell)
      shake(this, 'light')
      for (const e of this.enemies) {
        if (e.gone || e.hp <= 0 || dist(g, e) > COMMAND.grenadeRadius) continue
        hurtEnemy(this, e, dmg)
        suppress(this, e, SUPPRESS.max)
      }
      blastCovers(this.covers, g, COMMAND.grenadeRadius, dmg)
      return false
    })
  }

  private endCommands() {
    this.endFocus()
    this.endAim()
    for (const g of this.lobs) g.mark?.destroy()
    this.lobs = []
    this.rockets = []
  }

  // 웨이브 5 도달 해금. unlocked를 새 배열로 바꾸므로 pool(이번 단계 스냅샷)은 그대로다
  private unlockNext() {
    const next = nextUnlock(this.unlocked, this.front)
    if (!next) return
    this.unlocked = CARD_KEYS.filter((k) => this.unlocked.includes(k) || k === next)
    this.sv.unlocked = this.unlocked
    if (this.sv.squad && this.sv.squad.length < SQUAD.size) this.sv.squad = [...this.sv.squad, next] // 다음 판에 빠뜨리지 않게 빈자리에 넣는다
    this.keep(() => save(this.sv).catch(() => {}))
    this.newUnlock = next
    this.log({ e: 'unlock', card: next, via: 'wave5' })
    ui.banner(`${UI.text.bannerUnlock}: ${CARDS[next].name}`, 'info')
  }

  startFight() {
    if (this.inputBlocked() || this.phase !== 'prep') return
    playBgm(this.plan.some((ev) => isHeavy(ev.type)) ? BATTLE_AUDIO.bgm.boss : BATTLE_AUDIO.bgm[defconOf(this.wave)])
    this.syncSignalSupport()
    clearAlliedActions(this)
    this.phase = 'fight'
    this.scout?.destroy()
    this.scout = null
    const storm = this.stage.blizzard.includes(this.wave)
    this.setForecast(storm ? 'storm' : null)
    if (storm) {
      weather(this, 'blizzard')
      playSfx(BATTLE_AUDIO.gust)
    }
    this.board.setPhase('fight')
    this.board.setTokens(0, false) // 쓰지 않은 토큰은 사라지고 묻힌 지뢰는 남는다
    this.endAim()
    layRubble(this.covers, rubbleOf(this.stage, this.wave))
    startWave(collectAllies(this.board), this.mods)
    this.killTimes = []
    this.gasDrops = this.training ? [] : gasPlan(this.wave, this.plan, this.gasRand, this.gasExtra, this.stage.waves)
    armGas(this.gas, this.gasDrops)
    this.spawned = []
    this.clock = 0
    this.nextIdx = 0
    this.killsBefore = this.kills
    this.noticeAt = 0
    this.noticeText = ''
    this.bossDowns = 0
    this.tankDowns = 0
    this.charging = false
    this.surge = 0
    this.surgeAt = 0
    if (this.wave === BATTLE.defcon1From && !this.stage.waves[this.wave - 1]?.flag) {
      ui.banner(UI.text.bannerDefcon, 'defcon') // 사이렌은 배너가 낸다. 웨이브 시작 소리와 겹치지 않게 하나만
      shake(this, 'heavy')
    } else {
      playSfx(BATTLE_AUDIO.waveStart)
      if (this.stage.waves[this.wave - 1]?.flag) ui.banner(this.wave === this.stage.waves.length ? `${this.lastStand()} · ${heavyText(this.plan.map((ev) => ev.type))}` : UI.text.bannerFlag, 'flag')
    }
    this.syncShop()
  }

  // 마지막 웨이브의 이름
  private lastStand(): string {
    const { legs, surges } = this.stage
    if (surges) return `${SURGE.text} ${this.surge + 1}/${surges.length + 1}`
    return legs?.at(-1)?.name ?? `${FRONTS[this.front]!.name} ${UI.text.bannerFinal}`
  }

  // ---- T-147 나아가는 싸움 ----

  // 초소만 남으면 전원 돌격. 우리 포탄이 초소를 조금씩 깎아, 쏠 병사가 없어도 언젠가는 무너진다
  private tickCharge(dt: number) {
    const post = chargeAt(this.enemies, this.nextIdx >= this.plan.length)
    if (!post) return
    if (!this.charging) {
      this.charging = true
      this.siege = POST.siege.first
      this.shelled = false
      this.noticeAt = this.clock + FX.noticeHoldSec
      this.noticeText = ''
      ui.banner(POST.banner, 'flag')
      playSfx(BATTLE_AUDIO.waveStart)
    }
    this.siege -= dt
    const { x, y } = post.view
    if (!this.shelled && this.siege <= SUPPORT.flight) {
      this.shelled = true
      howitzer(this, x, y, Math.max(0, this.siege))
    }
    if (this.siege > 0) return
    this.siege = POST.siege.every
    this.shelled = false
    playAt(BATTLE_AUDIO.explosion, post.col)
    explosion(this, x, y)
    shake(this, 'light')
    hurtEnemy(this, post, post.maxHp * POST.siege.share)
  }

  // 초소를 부쉈다: 무너진 초소 위로 우리 깃발이 오른다
  private capture(e: Enemy) {
    this.land?.post('ruin')
    explosion(this, e.view.x, e.view.y)
    shake(this, 'heavy')
    hitStop()
    playAt(BATTLE_AUDIO.bossDown, e.col)
    playSfx(BATTLE_AUDIO.merge)
    removeEnemy(e)
  }

  // 다음 땅으로. 병사는 자리를 지키고 땅이 아래로 흐른다. 모래주머니는 두고 온다
  private startMarch() {
    const leg = marchTo(this.stage, this.wave)!
    this.march = ADVANCE.sec
    playSfx(BATTLE_AUDIO.waveStart)
    this.board.sky.set(this.wave)
    layRubble(this.covers, leg.rubble)
    this.land?.post(postAhead(this.stage, this.wave) ? 'stand' : 'none', true)
    this.tickMarch(0)
    ui.banner(`${leg.name}으로 ${ADVANCE.to}${leg.reward ? ` · ${ADVANCE.reward[leg.reward].text}` : ''}`, 'info')
  }

  private tickMarch(real: number) {
    this.march -= real
    if (this.march <= 0) return this.arrive()
    const sec = ADVANCE.sec - this.march
    const p = inOut(sec / ADVANCE.sec)
    const h = this.scale.height
    this.land?.scroll(p)
    this.covers.back.setY(p * h).setAlpha(1 - p)
    this.covers.front.setY((p - 1) * h)
    stepUp(this, this.board.deployed().map((d) => d.view), sec, false)
  }

  private arrive() {
    this.march = 0
    this.land?.scroll(1, true)
    stepUp(this, this.board.deployed().map((d) => d.view), 0, true)
    this.covers.back.setY(0).setAlpha(1)
    this.covers.front.setY(0)
    leaveSandbags(this.covers)
    const { reward } = marchTo(this.stage, this.wave)!
    const got = reward && ADVANCE.reward[reward]
    this.freeBags += got?.bags ?? 0
    this.supportExtra += got?.support ?? 0
    this.supply += got?.supply ?? 0
    this.startPrep()
  }

  private get bagCost(): number {
    return this.freeBags > 0 ? 0 : COVER.buildCost
  }

  // 마지막 총공세: 준비 없이 다음 파도가 온다. 마지막 파도에는 지원군이 함께 온다
  private nextSurge(): boolean {
    const def = this.stage.surges?.[this.surge]
    if (!def || this.wave !== this.stage.waves.length) return false
    this.surge += 1
    this.surgeAt = this.clock
    const late = surgePlan(def, this.surgeRand, this.clock + SURGE.gap)
    this.plan = [...this.plan, ...late]
    this.noticeAt = this.clock + FX.noticeHoldSec
    this.noticeText = ''
    playSfx(BATTLE_AUDIO.waveStart)
    if (this.surge < this.stage.surges!.length) ui.banner(`${this.lastStand()} · ${heavyText(late.map((ev) => ev.type))}`, 'flag')
    else this.reinforce()
    return true
  }

  // 지원군: 모두 일어나 체력을 되찾고, 헬기가 지나간 뒤 다섯 열에 포격이 쏟아진다. 하늘이 밝아지기 시작한다
  private reinforce() {
    ui.banner(SURGE.aid, 'flag')
    playSfx(BATTLE_AUDIO.supportCall)
    playSfx(BATTLE_AUDIO.gust)
    const allies = collectAllies(this.board)
    endWave(allies)
    startWave(allies, this.mods)
    for (const a of allies) burst(this, 'star', a.view.x, a.view.y)
    heliShadows(this)
    this.board.sky.set(this.stage.waves.length + 1)
    for (const at of SURGE.volleys) SURGE.cols.forEach((col, k) => {
      const line = colBand(this, this.board.toScreen(col, 0).x, this.board.worldY(LAYOUT.entryY), this.board.worldY(LAYOUT.lineY), UI.fx.supportLineW, UI.colors.supportWarn, UI.fx.supportLineAlpha * SURGE.line)
      this.strikes.push({ col, left: at + k * SURGE.step, damage: supportDamage([], this.wave) * SURGE.damage, line, sent: 0, landed: 0, kills: 0, aid: true })
    })
  }

  // 상점 패널. 값이 바뀔 때만 ui.shop을 부른다(부를 때마다 5칸을 새로 그린다)
  syncShop() {
    const open = this.phase === 'prep' && !this.busy() // 소개 뒤에서는 상점을 열어 두어 화면이 출렁이지 않는다. 사기는 buy가 막는다
    const offers = toOffers(this.store, this.board.units()) // 겹치거나 팔면 진급 표시도 바뀐다
    this.syncElite(open)
    const key = JSON.stringify([open, this.supply, offers])
    if (key === this.shopKey) return
    this.shopKey = key
    ui.shop(open, offers, this.supply, (i) => this.buy(i), () => this.reroll(), () => this.go())
  }

  // 정예를 부르는 금색 칸. 데려가지 않은 판과 이미 부른 뒤에는 없다
  private syncElite(open: boolean) {
    const offer = open && this.elite ? { card: this.elite, cost: CARDS[this.elite].cost, poor: this.supply < CARDS[this.elite].cost } : null
    const key = JSON.stringify(offer)
    if (key === this.callKey) return
    this.callKey = key
    ui.eliteCall(offer, () => this.callElite())
  }

  // 정예를 부른다: 판에 한 번. 대기석 빈칸에 서고, 등장 장면이 끝날 때까지 준비 시간이 멈춘다
  callElite() {
    const card = this.elite
    if (!card || this.inputBlocked() || this.phase !== 'prep') return
    if (this.supply < CARDS[card].cost) return ui.banner(UI.text.bannerPoor, 'info')
    const free = this.board.benchFree()
    if (free === null) return ui.banner(UI.text.bannerBenchFull, 'info')
    this.supply -= CARDS[card].cost
    this.elite = null
    this.board.place('bench', free, { card, rank: ELITE.rank })
    this.data.set('ground', this.stage.ground) // 헬기 바람이 일으키는 것: 먼지·눈·물보라
    this.log({ e: 'elite', card, wave: this.wave })
    this.syncShop()
    this.meeting = true
    this.entering = ELITE_FX.enterSec
    this.tweens.pauseAll()
    this.syncLock()
    playSfx(BATTLE_AUDIO.elite.enter)
    ui.eliteEntrance(card, () => { if (this.entering < ELITE_FX.enterSec - ELITE_FX.enterGuard) this.entered(card) })
  }

  private entered(card: EliteKey) {
    if (this.entering <= 0) return
    this.entering = 0
    ui.eliteEntrance(null)
    this.meeting = false
    if (!this.paused) this.tweens.resumeAll()
    if (card === 'heli') heliPass(this, LAYOUT.width / 2, this.board.toScreen(0, 0).y, this.board.worldY(LAYOUT.lineY), false) // 합류하는 순간 헬기가 머리 위를 지나간다
    playSfx(BATTLE_AUDIO.elite.stamp)
    if (card === 'heli' || card === 'k9' || card === 'ugv') playSfx(card === 'heli' ? BATTLE_AUDIO.elite.rotor : BATTLE_AUDIO.elite.engine)
    const view = this.children.list.find((o) => (o.getData?.('slot') as { unit?: Unit } | undefined)?.unit?.card === card) as GameObjects.Container | undefined
    if (view) promoteFx(this, view.x, view.y, ELITE.rank)
    this.introduce(card)
    this.syncLock()
  }

  buy(i: number) {
    if (this.inputBlocked() || this.phase !== 'prep') return
    if (this.training && (!(this.may('buy') || this.may('again')) || this.store.offers[i] !== ROOKIE.card)) return
    this.buying = true
    this.syncLock()
    const generation = this.runGeneration
    const card = this.store.offers[i]
    const r = buyCard(this.store, this.board, i, this.supply, () => {
      if (generation !== this.runGeneration || this.result) return
      this.buying = false
      if (card) this.introduce(card)
      this.syncLock()
      this.syncShop()
    })
    if (r.kind !== 'bench' && r.kind !== 'merge') this.buying = false
    this.syncLock()
    if (r.kind === 'poor') ui.banner(UI.text.bannerPoor, 'info')
    else if (r.kind === 'full') ui.banner(UI.text.bannerBenchFull, 'info')
    else if ((r.kind === 'bench' || r.kind === 'merge') && r.card) {
      playSfx(BATTLE_AUDIO.buy)
      this.supply -= r.cost
      this.log({ e: 'card_buy', card: r.card, rank: 1 })
      this.bought += 1
    }
    this.syncShop()
  }

  // 처음 산 병사를 한 번 소개한다(V2-DESIGN §6.7)
  private introduce(card: CardKey) {
    if (this.training || debug.coach === false || this.sv.met?.includes(card)) return
    const met = [...(this.sv.met ?? []), card]
    this.sv.met = met
    this.keep(() => load().then((sv) => save({ ...sv, met })).catch(() => {}))
    const generation = this.runGeneration
    this.meeting = true
    this.tweens.pauseAll()
    ui.soldierCard(card, {
      name: card === 'rifle' ? this.sv.name : undefined,
      wave: this.wave,
      onClose: () => {
        if (generation !== this.runGeneration) return
        this.meeting = false
        if (!this.paused && !this.selecting && !this.modal && !this.ordering) this.tweens.resumeAll()
        this.syncLock()
      },
    })
  }

  reroll() {
    if (this.training || this.inputBlocked() || this.phase !== 'prep') return
    if (this.supply < ECONOMY.rerollCost) return ui.banner(UI.text.bannerPoor, 'info')
    this.supply -= ECONOMY.rerollCost
    refill(this.store, this.pool)
    this.syncShop()
  }

  // 전투 투입!: 준비 시간이 남은 채 누르면 조기 투입 보너스
  go() {
    if (!this.may('go') || this.inputBlocked() || this.phase !== 'prep') return
    this.supply += ECONOMY.earlyBonus
    this.startFight()
  }

  // K9 포격 열 고르기(전투 단계, 남은 횟수가 있을 때). 5열 강조 + 카드 입력 잠금
  fireSupport() {
    if (!this.inputBlocked()) this.syncSignalSupport()
    if (!this.may('support') || this.inputBlocked() || this.phase !== 'fight' || this.support <= 0 || this.picking > 0) return
    this.endAim()
    playSfx(BATTLE_AUDIO.supportCall)
    this.picking = SUPPORT.pickSec
    const y0 = this.board.worldY(LAYOUT.entryY)
    const y1 = this.board.worldY(LAYOUT.lineY)
    const { inset, fill, line, lineW } = V2_FX.aimPick.lane
    for (let c = 0; c < LAYOUT.cols; c++) this.pickBands.push(colBand(this, this.board.toScreen(c, 0).x, y0, y1, LAYOUT.cell - inset * 2, UI.colors.supportPick, fill).setStrokeStyle(lineW, UI.colors.supportPick, line))
    this.showPickTime(SUPPORT.pickSec, SUPPORT.pickSec)
    this.syncLock()
  }

  // 열 확정. 판 밖(-1)이면 취소하고 횟수는 그대로
  pickColumn(col: number) {
    if (this.inputBlocked() || this.picking <= 0) return
    this.endPick()
    if (col < 0) return
    this.used = true
    if (this.supportBase > 0) this.supportBase -= 1
    else this.supportExtra -= 1
    const line = colBand(this, this.board.toScreen(col, 0).x, this.board.worldY(LAYOUT.entryY), this.board.worldY(LAYOUT.lineY), UI.fx.supportLineW, UI.colors.supportWarn, UI.fx.supportLineAlpha)
    const signals = collectAllies(this.board).filter((a) => a.combat.alive && a.unit.card === 'signal').map((a) => ({ ...a.unit, col: a.col, row: a.row }))
    const strike: Strike = { col, left: SUPPORT.delay, damage: supportDamage(signals, this.wave) * (1 + this.mods.blast), line, sent: 0, landed: 0, kills: 0 }
    this.strikes.push(strike)
    playAt(BATTLE_AUDIO.supportFall, col, strike)
  }

  // 정예 K9 자주포반의 포격. 지원 횟수·지휘력과 상관없고, 플레이어의 포격보다 예고선이 옅다
  private autoStrike(col: number, damage: number, gun: Ally) {
    const line = colBand(this, this.board.toScreen(col, 0).x, this.board.worldY(LAYOUT.entryY), this.board.worldY(LAYOUT.lineY), UI.fx.supportLineW, UI.colors.supportWarn, UI.fx.supportLineAlpha * ELITE_FX.k9.line)
    this.strikes.push({ col, left: ELITE.k9.delay, damage: damage * (1 + this.mods.blast), line, sent: 0, landed: 0, kills: 0, gun })
  }
  private gunFire({ view, col }: Ally) {
    playAt(BATTLE_AUDIO.elite.k9, col)
    playAct(view, artKey('ally', bodyCard('k9'), 'attack'), ELITE_FX.k9.recoil)
    kickGun(view)
    gunDust(this, view.x, view.y)
  }

  private endPick() {
    this.picking = 0
    for (const b of this.pickBands) b.destroy()
    this.pickBands = []
    this.pickRange?.destroy()
    this.pickRange = null
    this.pickTimer?.bar.destroy()
    this.pickTimer?.text.destroy()
    this.pickTimer = null
    this.syncLock()
  }

  // 전투가 끝나면 고르기·남은 포격을 버린다(줄어든 횟수는 돌려주지 않는다)
  private endSupport() {
    this.endPick()
    for (const s of this.strikes) this.endStrike(s)
    this.strikes = []
  }

  // 기록은 포탄이 아니라 포격 한 번에 하나다
  private endStrike(s: Strike) {
    s.line.destroy()
    stopSfx(s)
    if (s.landed > 0 && !s.gun && !s.aid) this.log({ e: 'fire_support', wave: this.wave, col: s.col, kills: s.kills })
  }

  // dt는 배속·일시정지가 반영된 값. 고르기 제한과 포탄의 낙하를 재고, 때가 되면 차례로 터뜨린다
  private tickSupport(dt: number) {
    if (this.picking > 0 && !this.training) { // 훈련에서는 고를 때까지 기다린다
      this.picking -= dt
      this.showPickTime(this.picking, SUPPORT.pickSec)
      if (this.picking <= 0) this.endPick()
    }
    this.strikes = this.strikes.filter((s) => {
      s.left -= dt
      if (s.aid) s.line.setVisible(s.left < SUPPORT.delay)
      const due = (k: number) => s.left + k * SUPPORT.gap // k번째 포탄이 떨어지기까지
      while (s.sent < SUPPORT.at.length && due(s.sent) <= SUPPORT.flight) {
        const p = this.board.toScreen(s.col, (s.aid ? SURGE.at : SUPPORT.at)[s.sent]!)
        if (s.gun) this.gunFire(s.gun)
        howitzer(this, p.x, p.y, Math.max(0, due(s.sent)), s.gun && gunMouth(s.gun.view, 'k9'))
        s.sent += 1
      }
      while (s.landed < s.sent && due(s.landed) <= 0) this.landShell(s)
      if (s.landed < SUPPORT.at.length) return true
      this.endStrike(s)
      return false
    })
  }

  // K9 포탄 한 발. 처치 수는 기존 정리 단계가 센다
  private landShell(s: Strike) {
    const y = (s.aid ? SURGE.at : SUPPORT.at)[s.landed]!
    const p = this.board.toScreen(s.col, y)
    s.landed += 1
    if (this.trainingId === 'support' && !s.gun) this.did = true
    stopSfx(s) // 2배속이면 낙하음이 첫 포탄보다 길다
    playAt(s.gun ? BATTLE_AUDIO.explosion : BATTLE_AUDIO.supportBlast, s.col)
    for (const e of supportHits(s.col, y, s.gun ? this.enemies.filter((o) => !isAir(o.type)) : this.enemies)) {
      hurtEnemy(this, e, supportHit(s.damage, e.type) * (s.gun ? topMult(e.type) : 1), s.gun?.unit)
      if (e.hp <= 0) s.kills += 1
    }
    explosion(this, p.x, p.y)
    scorch(this, p.x, p.y, SUPPORT.radius * LAYOUT.cell)
    shake(this, s.gun || s.aid ? 'light' : 'heavy')
    if (s.landed === 1 && !s.gun && !s.aid) hitStop() // 멈칫은 포격 한 번에 한 번
  }

  startSettle() {
    const before = this.supply
    clearAlliedActions(this)
    this.clearWave()
    this.endSupport()
    this.endCommands()
    settleCovers(this.covers, this.mods)
    clearGas(this.gas)
    endWave(collectAllies(this.board))
    this.phase = 'settle'
    this.setForecast(null)
    weather(this, this.stage.weather) // 눈보라가 갠다
    this.board.setPhase('settle')
    this.settleLeft = BATTLE.settleSec
    // 이자는 정산 시점 보급 기준. 마지막 웨이브 승리는 이 함수를 거치지 않는다
    this.supply += income({ supply: this.supply, flag: this.stage.waves[this.wave - 1]?.flag ?? false, early: false }) + this.mods.income
    const lost = this.runEvents.filter((ev) => ev.e === 'line_lost' && ev.wave === this.wave).length
    if (this.stage.waves[this.wave - 1]?.post) ui.banner(POST.down, 'info')
    else if (!this.training) ui.banner(waveReport({ wave: this.wave, kills: this.kills - this.killsBefore, lost, bosses: this.bossDowns, tanks: this.tankDowns, supply: this.supply - before }), 'info')
    this.syncShop()
  }

  update(_time: number, delta: number) {
    if (this.entering > 0 && !this.paused) {
      const left = this.entering - Math.min(delta / 1000, BATTLE.maxDt)
      const card = this.board.units().find((u) => isElite(u.unit.card))?.unit.card
      if (left > 0) this.entering = left
      else if (card && isElite(card)) this.entered(card)
      return
    }
    if (this.logOnly || !this.ready || this.paused || this.modal || this.selecting || this.buying || this.ordering || this.meeting) return
    if (!this.result) this.syncSignalSupport()
    const real = Math.min(delta / 1000, BATTLE.maxDt)
    this.tickCoach(real)
    this.tickGuide(real)
    const pace = this.speed * (this.slowed() ? COACH.slow : 1)
    this.tweens.timeScale = pace // 날아가는 그림과 판정이 같은 빠르기로 흐른다
    const dt = stopping(real) ? 0 : real * pace // 히트스톱 중에는 전투 시간이 흐르지 않는다
    // 새 카드(도형 포함)를 기존 보드 함수 변경 없이 찾아 몸 모션만 연결한다.
    // 유닛·적은 컨테이너뿐이다. 글자·도형·파티클 수백 개를 매 프레임 복사해 훑지 않는다
    for (const child of this.children.list.filter((c) => c.type === 'Container')) {
      const view = child as GameObjects.Container
      const slot = view.data?.get('slot') as { unit?: { card: CardKey; rank: number } } | undefined
      if (slot?.unit && !view.getData('motionReady')) {
        const serial = this.data.get('motionSerial') as number
        this.data.set('motionSerial', serial + 1)
        const key = artKey('ally', bodyCard(slot.unit.card), 'idle')
        view.setData('base', key).setData('motionReady', true)
        setupMotion(view, key, motionPhase(debug.seed, serial))
        promoteMotion(view, slot.unit.rank)
      }
      tickMotion(view, dt)
    }
    if (this.showWin && (this.winLeft -= real) <= 0) {
      this.showWin()
      this.showWin = null
    }
    if (this.result) return // 마지막 처치의 쓰러짐·페이드는 결과 화면에서도 끝낸다
    this.wallSec += real
    this.land?.tick(real)
    // 프레임 속도가 오래 낮으면 연출을 절반으로 낮춘다(휴대폰 대비). 시작 직후의 로딩 끊김은 세지 않는다
    this.lowFpsSec = this.wallSec > FX.autoLowGraceSec ? lowFpsStreak(this.lowFpsSec, this.game.loop.actualFps, real, FX.autoLowFps) : 0
    if (this.lowFpsSec >= FX.autoLowSec && !isLowFx()) setLowFx(true)
    switch (this.phase) {
      case 'prep':
        this.scout?.setY(hudBottom(this) + SCOUT.strip.gap)
        this.placeForecast()
        if (!this.training) this.prepLeft -= dt
        if (this.prepLeft <= 0) this.startFight()
        break
      case 'fight':
        this.fightTick(dt)
        break
      case 'settle':
        if (this.march > 0) {
          this.tickMarch(real)
          break
        }
        this.settleLeft -= dt
        if (this.settleLeft <= 0) {
          this.wave += 1
          if (marchTo(this.stage, this.wave)) this.startMarch()
          else this.startPrep()
        }
        break
    }
    if (this.training) this.tickTraining(real, dt)
    if (this.result) return
    this.syncHud()
    this.syncShop()
  }

  private fightTick(dt: number) {
    // 1. 출현
    this.clock += dt
    for (let ev = this.plan[this.nextIdx]; ev && ev.t <= this.clock; ev = this.plan[this.nextIdx]) {
      this.enemies.push(spawnEnemy(this, this.board, ev, this.wave))
      if (ev.type === 'post') this.land?.post('none') // 서 있던 초소가 적이 된다
      else if (isHeavy(ev.type)) {
        bossIntro(this, ENEMIES[ev.type].name)
        playAt(BATTLE_AUDIO.bossEnter, ev.col)
      }
      this.spawned.push(ev)
      this.nextIdx += 1
    }
    if (this.land) this.tickCharge(dt)
    // 2. 아군 수집(매 틱 새로)
    const allies = collectAllies(this.board)
    // 3. 적 행동, 방어선 도달 처리
    const wind = windOf(this.stage, this.wave)
    const foes = { scene: this, board: this.board, enemies: this.enemies, allies: this.trainingId === 'line' ? [] : allies, dogRand: this.dogRand, covers: this.covers, rockets: this.rockets, mods: this.mods, wind, lanes: this.stage.lanes }
    const branches = branchesOf(allies)
    this.covers.guard = branches.includes('engineers') ? BRANCH_FX.coverDamage : 1
    const reached = tickEnemies(foes, dt)
    tickRockets(foes, dt)
    this.rockets = foes.rockets
    if (this.training && this.trainingId !== 'line') for (const e of reached) e.gone = true // 저지선은 그 단계에서만 쓴다
    const through = reached.filter((e) => !e.gone && e.hp > 0)
    for (const { col, line } of breachLines(this.lineUsed, through.map((e) => e.col))) this.sweepLine(col, line, through.find((e) => e.col === col)?.type)
    this.tickCommands(dt, branches)
    tickGas({ scene: this, board: this.board, gas: this.gas, allies, wave: this.wave, log: (ev) => this.log(ev) }, this.clock, dt)
    tickAllies({ charge: this.charging ? this.enemies.find((e) => e.type === 'post' && e.hp > 0) : null, scene: this, board: this.board, enemies: this.enemies, allies, defcon1: defconOf(this.wave) === 1, gas: this.gas.cells, clock: this.clock, wave: this.wave, covers: this.covers, focus: this.focus, mods: this.mods, rand: this.fireRand, wind, rockets: this.rockets, strike: (col, damage, gun) => this.autoStrike(col, damage, gun) }, dt)
    // 지뢰: 아군 사격 뒤, 정리 전(터진 지뢰의 사망도 같은 틱 정리가 센다)
    tickMines({ scene: this, board: this.board, enemies: this.enemies, clock: this.clock, wave: this.wave, mods: this.mods, log: (ev) => this.log(ev) })
    this.tickSupport(dt)
    // 4. 정리
    this.enemies = this.enemies.filter((e) => {
      if (e.gone) {
        removeEnemy(e)
        return false
      }
      if (e.hp <= 0) {
        this.kills += 1
        if (e.killer) {
          e.killer.kills = (e.killer.kills ?? 0) + 1
          this.killers.add(e.killer)
        }
        this.command = gainCommand(this.command, 0, 1, this.mods)
        this.killTimes = [...this.killTimes.filter((s) => this.clock - s <= FX.streakSec), this.clock]
        if (this.killTimes.length >= FX.streakMin) streak(this, this.killTimes.length)
        dropAim(e)
        if (!this.training && this.nextIdx >= this.plan.length && this.surge >= (this.wave === this.stage.waves.length ? this.stage.surges?.length ?? 0 : 0) && this.enemies.every((o) => o === e || o.gone || o.hp <= 0)) finalBlow(this, e.view.x, e.view.y)
        if (e.vuln > 0) this.vulnKills += 1
        if (e.type === 'commander') commanderDown(this, this.enemies, e)
        if (e.type === 'post') {
          this.capture(e)
          return false
        }
        if (isHeavy(e.type)) {
          if (e.type === 'tank') this.tankDowns += 1
          else this.bossDowns += 1
          this.armorDowns += 1 // 훈장의 장갑차 수에는 전차도 센다
          const of = this.plan.filter((ev) => ev.type === e.type).length
          const down = `${ENEMIES[e.type].name} ${UI.text.bannerBossDown}`
          this.noticeAt = this.clock + FX.noticeHoldSec
          this.noticeText = '' // 다음 알림을 그때까지 미룬다
          ui.banner(of > 1 ? `${down} ${e.type === 'tank' ? this.tankDowns : this.bossDowns}/${of}` : down, 'info')
          playAt(BATTLE_AUDIO.bossDown, e.col)
          explosion(this, e.view.x, e.view.y) // 보스 처치: 큰 폭발 + 흔들림 + 히트스톱
          shake(this, 'heavy')
          hitStop()
        }
        this.tweens.killTweensOf(e.view)
        if (!downMotion(e.view)) fall(this, e.view)
        return false
      }
      return true
    })
    if (this.training) return // 훈련은 단계가 끝낸다
    // 5. 종료 판정
    if (baseFallen(this.lineUsed)) this.onBaseDown()
    else if (this.nextIdx >= this.plan.length && this.enemies.length === 0) {
      if (this.nextSurge()) return
      if (this.wave === this.stage.waves.length) {
        this.clearWave()
        this.finish(true)
      } else this.startSettle()
    } else if (!this.charging) this.tickNotice(allies)
    // 마지막 파도의 적이 반 넘게 쓰러지면 동이 튼다
    if (this.stage.surges && this.surge === this.stage.surges.length && !this.result) {
      const late = this.plan.filter((ev) => ev.t > this.surgeAt).length
      if (late > 0 && (this.plan.length - this.nextIdx + this.enemies.length) / late < 0.5) this.board.sky.set(this.stage.waves.length + 2)
    }
  }

  // 웨이브의 끝: 모두 부상이면 가장 빠른 복귀까지 남은 초, 적이 다 나온 뒤에는 남은 적 수. 바뀌면 바로, 그대로면 배너가 꺼지기 전에 다시 띄운다
  private tickNotice(allies: Ally[]) {
    const text = waveNotice({
      downs: allies.map((a) => ({ name: a.unit.name ?? CARDS[a.unit.card].name, left: a.combat.alive ? 0 : a.combat.downLeft })),
      left: this.nextIdx >= this.plan.length ? this.enemies.length : 0,
    })
    if (this.clock < this.noticeAt && (text === this.noticeText || !this.noticeText)) return
    this.noticeText = text
    if (!text) return
    this.noticeAt = this.clock + FX.noticeEverySec
    ui.banner(text, 'info')
  }

  // 저지선 하나가 터져 col 열의 적을 모두 쓸어낸다. line은 쓴 저지선의 열(rules.breachLines)
  private sweepLine(col: number, line: number, type?: EnemyType) {
    for (const o of this.enemies) {
      if (o.col !== col || o.gone || o.hp <= 0 || o.type === 'post') continue
      o.gone = true
      removeEnemy(o)
    }
    const top = this.board.toScreen(col, 0)
    const lineY = this.board.worldY(LAYOUT.lineY)
    playAt(BATTLE_AUDIO.lastLine, col)
    laneFlash(this, top.x, top.y, lineY)
    shake(this, 'heavy')
    if (debug.god) return
    this.lineUsed[line] = true
    this.log({ e: 'line_lost', wave: this.wave, col, type })
    // 방어선 띠 위, 쓴 저지선의 열 칸을 끈다
    const x = this.board.toScreen(line, 0).x
    const cy = lineY + LAYOUT.lineH / 2
    const { r, w } = UI.fx.lineCross
    this.lineMarks[line] = [
      this.add.rectangle(x, cy, LAYOUT.cell - UI.fx.lineUsedInset * 2, LAYOUT.lineH, UI.colors.lineUsed),
      this.add.graphics({ x, y: cy }).lineStyle(w, UI.colors.lineCross).lineBetween(-r, -r, r, r).lineBetween(-r, r, r, -r),
    ]
    this.board.showLineLabel(false)
    lineBreach(this, top.x, x, cy)
  }

  // 저지선을 모두 씀: 판당 한 번 부활을 묻는다. 묻는 동안 전투와 트윈이 멈춘다
  private onBaseDown() {
    if (this.reviveUsed) return this.finish(false)
    this.reviveUsed = true
    this.modal = true
    this.syncLock()
    this.tweens.pauseAll()
    // 광고는 M4에서 B가 연결. 지금은 예 = 바로 부활
    const generation = this.runGeneration
    ui.askRevive(
      () => { if (generation === this.runGeneration && !this.result && this.modal) this.revive() },
      () => {
        if (generation !== this.runGeneration || this.result || !this.modal) return
        this.modal = false
        this.tweens.resumeAll()
        this.finish(false)
      },
    )
  }

  private revive() {
    for (const col of REWARD.reviveLines) {
      this.lineUsed[col] = false
      for (const o of this.lineMarks[col] ?? []) o.destroy()
      this.lineMarks[col] = []
    }
    this.board.showLineLabel(!this.lineUsed.some(Boolean))
    this.modal = false
    this.tweens.resumeAll()
    this.syncLock()
    ui.banner(UI.text.bannerRevive, 'info')
  }

  private finish(win: boolean) {
    if (this.result) return
    playBgm(BATTLE_AUDIO.bgm.result)
    clearAlliedActions(this)
    this.cancelSelection()
    this.result = win ? 'win' : 'lose'
    this.setForecast(null)
    if (win) {
      this.board.sky.set(Infinity) // 그 전선의 마지막 하늘
      if (this.stage.surges) sunrise(this)
      weather(this, 'none') // 이긴 아침에는 갠다
    }
    this.syncLock()
    this.flushVulnKills() // 지는 웨이브의 취약 처치도 남긴다(이긴 판은 clearWave가 이미 비웠다)
    this.endSupport()
    this.endCommands()
    this.ordering = false
    ui.chooseOrder(null)
    clearGas(this.gas)
    const kind: RunResult = this.gaveUp ? 'quit' : win ? 'win' : 'lose'
    const sec = Math.round(this.wallSec)
    this.log({ e: 'run_end', result: kind, wave: this.wave, sec })
    const { front } = this
    const lines = this.lineUsed.filter((u) => !u).length
    const fellBefore = loadRuns().some((r) => (r.front ?? 0) === front && r.result === 'lose')
    this.keep(() => saveRun({ t: Date.now(), result: kind, wave: this.wave, sec, events: this.runEvents, front }))
    // 막아 낸 웨이브는 최고 웨이브·승리보다 먼저 적는다. 예전 저장은 그 둘에서 막아 낸 웨이브를 계산하므로, 뒤에 적으면 이번 판이 이미 한 것으로 보인다
    const held = win ? this.stage.waves.length : this.wave - 1
    const { save: next, gain } = recordHeld(this.sv, front, held)
    Object.assign(this.sv, next, afterRun(this.sv, this.wave))
    // 결과 창은 1.5초 뒤에 열린다. 그 사이 앱이 꺼져도 승리가 남도록 여기서 적는다
    const proof = win ? proveElite(this.sv, front, lines) : null
    if (proof) Object.assign(this.sv, recordWin(proof.save, lines, this.squad))
    const medals = medalsEarned(this.sv, { front, win, held, lines, squad: this.squad, fellBefore, counters: this.counters, armor: this.armorDowns, events: this.runEvents })
    Object.assign(this.sv, awardMedals(this.sv, medals))
    if (this.sv.training === 'skipped' && (this.countered || this.wave > COACH.doneWave)) this.sv.training = 'done'
    this.showCoach(null)
    this.keep(() => save(this.sv).catch(() => {}))
    this.board.setPhase('settle')
    this.syncShop()
    this.syncHud()
    ui.bindBattle(null)
    const show = () => ui.result(
      { win, wave: this.wave, kills: this.kills, unlocked: this.newUnlock ?? undefined, gaveUp: this.gaveUp, career: { front, gain, medals, elite: proof?.elite ?? null }, ace: aceOf([...this.killers, ...this.board.units().map((u) => u.unit)]) },
      () => this.scene.restart(),
      () => {
        this.scene.stop()
        ui.lobby()
      },
    )
    if (!win) return show()
    this.winLeft = this.stage.surges ? SURGE.winHoldSec : FX.winHoldSec
    this.showWin = show
  }

  // 첫 판 안내(훈련을 건너뛴 사람). 조준 끊기를 처음 가르치는 동안에만 시간을 늦춘다
  private tickCoach(real: number) {
    if (this.training || !(debug.coach ?? this.sv.training === 'skipped') || this.inputBlocked()) return
    const units = this.board.units()
    this.showCoach(coachId({
      phase: this.phase, wave: this.wave, countered: this.countered,
      bench: units.filter((u) => u.zone === 'bench').length,
      deployed: units.filter((u) => u.zone === 'deploy').length,
      aims: this.enemies.filter((e) => e.aim && e.hp > 0).length,
    }))
    if (this.coaching === 'counter') this.coachSlow -= real
  }

  // 처음 만나는 적 안내(V2-DESIGN §6.6). 작전 카드 창이 떠 있으면 update가 멈춰 있어 고른 뒤에 뜬다
  private tickGuide(real: number) {
    if (this.training || this.inputBlocked()) return
    // 첫 판 말풍선이 떠 있는 준비에서는 미룬다: 작은 화면에서는 둘이 함께 뜨면 앞줄 병사를 가린다. 본 것으로 적지 않아 다음 준비에 나온다
    if (this.phase === 'prep' && this.guideWave !== this.wave && !this.coaching) {
      this.guideWave = this.wave
      const forced = new URLSearchParams(location.search).get('guide') === '1' // ?guide=1: 이미 본 적도 다시 안내한다
      const fresh = newEnemies(this.wave, forced ? [] : this.sv.seen, this.stage.waves)
      if (fresh.length === 0) return
      this.guideQueue = [...fresh]
      this.nextGuide()
    }
    if (this.guideLeft <= 0) return
    this.guideLeft -= real
    if (this.phase !== 'prep') this.guideQueue = []
    if (this.phase !== 'prep' || this.guideLeft <= 0) this.nextGuide()
  }

  // 한 종류씩 보여 준다. 누르면 다음 종류로 넘어가고, 남은 것이 없으면 닫는다
  private nextGuide() {
    const k = this.guideQueue.shift()
    this.guideLeft = k ? ENEMY_GUIDE.sec : 0
    if (k && !this.sv.seen?.includes(k)) { // 실제로 띄운 것만 본 것으로 적는다. 못 본 종류는 다음 판에 나온다
      this.sv.seen = [...(this.sv.seen ?? []), k]
      this.keep(() => save(this.sv).catch(() => {}))
    }
    ui.enemyGuide(k ? [{
      id: k, name: ENEMIES[k].name, act: ENEMY_GUIDE.text[k].act, tip: guideTip(k, this.squad),
      img: foeArt(this, k).key ?? artKey('enemy', k, 'move'),
    }] : null, () => this.nextGuide())
  }

  // 조준 끊기를 가르치는 동안 시간을 늦춘다. 훈련은 시킨 일을 할 때까지 계속 늦춘다
  private slowed(): boolean {
    if (!this.training) return this.coaching === 'counter' && this.coachSlow > 0
    const step = TRAINING.steps[this.step]
    return !!step && 'aims' in step && !this.did && this.gapLeft <= 0 && this.aims() >= step.aims
  }

  private aims = () => this.enemies.filter((e) => e.aim && e.hp > 0 && !e.gone).length

  // ---- 훈련 한 판 ----
  get trainingId(): TrainingId | null {
    return this.training ? (TRAINING.steps[this.step]?.id ?? null) : null
  }

  // 훈련에서는 지금 시킨 일만 할 수 있다. 진짜 판에서는 늘 참이다
  private may(id: TrainingId): boolean {
    if (!this.training) return true
    const step = TRAINING.steps[this.step]
    return step?.id === id && !this.did && !this.used && this.gapLeft <= 0 && (!('aims' in step) || this.armed)
  }

  // ?step=N으로 중간부터 열면 앞 단계에서 해 두었을 배치를 만들어 준다
  private dealTraining() {
    this.command = COMMAND.max
    const past = (id: TrainingId) => this.step > TRAINING.steps.findIndex((s) => s.id === id)
    const [col, row] = TRAINING.place
    const rifle = { card: ROOKIE.card, rank: 1 }
    this.bought = past('again') ? 2 : past('buy') ? 1 : 0
    this.supply -= this.bought * CARDS[ROOKIE.card].cost
    if (past('merge')) this.board.place('deploy', deployIndex(col, row), { ...rifle, rank: 2, spec: 'A' })
    else if (past('place')) this.board.place('deploy', deployIndex(col, row), rifle)
    if (this.trainingId === 'place' || this.trainingId === 'merge') this.board.place('bench', 0, rifle)
  }

  // 단계의 적을 내보낸다. 놓치거나 먼저 쓰러져도 같은 적이 다시 나온다
  private spawnTraining() {
    const step = TRAINING.steps[this.step]
    if (!step || !('foes' in step)) return
    for (const [type, col, y] of step.foes) {
      const e = spawnEnemy(this, this.board, { t: 0, type, col }, 1)
      e.y = y
      e.view.y = this.board.toScreen(col, y).y
      this.enemies.push(e)
    }
    if (step.id === 'down') for (const a of collectAllies(this.board)) Object.assign(a.combat, { hp: 1, protection: 0, protectionMult: 1 }) // 한 발에 쓰러지는 것을 보여 준다
  }

  private tickTraining(real: number, dt: number) {
    this.drawTrainMarks(real)
    if (this.gapLeft > 0) {
      this.gapLeft -= dt
      if (this.gapLeft > 0) return
      for (const e of this.enemies) e.gone = true
      this.rockets = []
      this.command = COMMAND.max // 단계마다 지휘력을 채워 준다. 쓴 만큼 줄어드는 것은 그대로 보인다
      this.spawnTraining()
    }
    const step = TRAINING.steps[this.step]!
    const units = this.board.units()
    let seen = false
    let confirm = false
    if (this.phase === 'fight') {
      const allies = collectAllies(this.board)
      const fallen = allies.find((a) => a.combat.downs > 0)
      for (const a of allies) {
        a.combat.hold = TRAINING.holdSec
        if (step.id === 'down') continue
        a.combat.protection = 1
        a.combat.protectionMult = TRAINING.guard.mult
        a.combat.hp = Math.max(a.combat.hp, a.combat.maxHp * TRAINING.guard.floor)
      }
      if ('aims' in step && this.aims() >= step.aims) this.armed = true
      if (step.id === 'grenade') seen = confirm = this.used && this.lobs.length === 0
      if (step.id === 'line') seen = confirm = this.lineUsed.some(Boolean)
      if (step.id === 'down' && fallen) {
        if (!this.armed) {
          // 한 명이 쓰러졌다. 쏜 적은 물러가고 나머지는 멀쩡하다
          this.armed = true
          fallen.combat.downLeft = TRAINING.downSec
          for (const e of this.enemies) e.gone = true
          for (const a of allies) if (a.combat.alive) a.combat.hp = a.combat.maxHp
        }
        seen = confirm = fallen.combat.alive
      }
      const over = step.id === 'line' ? seen : step.id === 'down' ? this.armed : this.used
      if (!over && !this.did && this.strikes.length + this.lobs.length === 0 && !this.enemies.some((e) => e.hp > 0 && !e.gone)) this.spawnTraining()
    }
    const next = nextTraining(this.step, {
      phase: this.phase, bought: this.bought, did: this.did,
      bench: units.filter((u) => u.zone === 'bench').length,
      rank: Math.max(...units.map((u) => u.unit.rank)),
    })
    if (next !== this.step) return this.enterTraining(next)
    const waiting = ('aims' in step && !this.armed) || (this.used && !seen) // 쏜 뒤에는 떨어질 때까지 지시를 숨긴다
    this.showTraining(waiting ? '' : trainingText(next, this.aiming !== null || this.picking > 0, seen), confirm)
  }

  private enterTraining(next: number) {
    this.step = next
    this.did = false
    this.used = false
    this.armed = false
    this.showTraining('', false)
    if (next >= TRAINING.steps.length) return this.endTraining(true)
    if (this.phase !== 'fight') return
    this.gapLeft = TRAINING.gap
    for (const e of this.enemies) {
      e.hp = Math.min(e.hp, TRAINING.leftHp)
      e.stun = TRAINING.gap * 2
    }
    for (const a of collectAllies(this.board)) a.combat.hold = 0
  }

  private showTraining(text: string, confirm: boolean) {
    const step = TRAINING.steps[this.step]
    const key = `${this.step}${text}${confirm}`
    if (key === this.trainKey) return
    this.trainKey = key
    ui.coach(step && text ? { id: step.id, anchor: step.anchor, text, only: 'button' in step ? step.button : undefined, confirm: confirm ? () => { this.did = true } : undefined } : null)
  }

  // 끌어야 할 병사와 놓을 칸을 테두리로 짚어 준다
  private drawTrainMarks(real: number) {
    this.trainMarks ??= this.add.graphics().setDepth(UI.fx.fxDepth)
    const g = this.trainMarks.clear()
    const id = this.trainingId
    if (id !== 'place' && id !== 'merge') return
    this.markClock += real
    const { color, lineW, hz } = TRAINING.mark
    g.setAlpha(0.65 + 0.35 * Math.sin(this.markClock * hz * Math.PI * 2)).lineStyle(lineW, color)
    const box = (x: number, y: number, size: number) => g.strokeRect(x - size / 2, y - size / 2, size, size)
    for (const u of this.board.units()) {
      if (u.zone === 'bench') box(LAYOUT.benchMarginX + (u.i + 0.5) * LAYOUT.benchCell, this.board.worldY(LAYOUT.benchY + LAYOUT.benchH / 2), LAYOUT.benchCell)
      else if (id === 'merge') {
        const p = this.board.toScreen(u.i % LAYOUT.cols, GRID.deployTop + Math.floor(u.i / LAYOUT.cols) + 0.5)
        box(p.x, p.y, LAYOUT.cell)
      }
    }
    if (id === 'place') {
      const p = this.board.toScreen(TRAINING.place[0], GRID.deployTop + TRAINING.place[1] + 0.5)
      box(p.x, p.y, LAYOUT.cell)
    }
  }

  // 훈련에서 나간다(끝냄·건너뛰기·포기). 저장에는 훈련 기록만 남기고 판 기록·최고 기록은 건드리지 않는다
  private endTraining(done: boolean) {
    if (this.result) return
    this.cancelSelection()
    this.result = 'win'
    this.paused = false
    this.tweens.resumeAll()
    this.trainMarks?.clear()
    this.endSupport()
    this.endCommands()
    this.syncLock()
    this.syncShop()
    ui.bindBattle(null)
    const leave = () => {
      this.scene.stop()
      ui.lobby()
    }
    void load()
      .then((sv) => save(leaveTraining(sv, done)))
      .catch(() => {}) // 저장에 실패해도 생활관으로는 돌아간다
      .then(() => (done ? ui.trainingEnd(leave) : leave()))
  }

  private showCoach(id: CoachId | null) {
    if (this.coaching === id) return
    this.coaching = id
    ui.coach(id && { id, ...UI.text.coach[id] })
  }

  private heavies = () => this.enemies.filter((e) => isHeavy(e.type) && e.hp > 0 && !e.gone)

  private bossHud() {
    const list = this.heavies()
    if (list.length === 0) return null
    const sum = (k: 'hp' | 'maxHp') => list.reduce((n, e) => n + e[k], 0)
    return { name: list.length > 1 ? heavyText(list.map((e) => e.type)) : ENEMIES[list[0]!.type].name, ratio: Math.round((sum('hp') / sum('maxHp')) * 100) / 100 }
  }

  // HUD. 값이 바뀔 때만 ui.hud를 부른다(준비 초는 올림 정수라 소수 초가 값 변화로 잡히지 않는다)
  private syncHud() {
    const deployed = this.board.deployed().map((d) => d.unit.card)
    const h: ui.Hud = {
      wave: this.wave,
      waves: this.stage.waves.length,
      defcon: defconOf(this.wave),
      supply: this.supply,
      lines: this.lineUsed.map((u) => !u),
      phase: this.phase,
      prepLeft: this.phase === 'prep' ? Math.ceil(Math.max(0, this.prepLeft)) : 0,
      speed: this.speed,
      synergies: synergies(deployed),
      branches: activeBranches(deployed).map((b) => ({ name: BRANCHES[b].name, effect: BRANCHES[b].effect })),
      support: this.support,
      command: Math.floor(this.command),
      focusCooldown: Math.ceil(this.focusCd),
      grenadeCost: grenadeCost(this.mods),
      coverCost: COMMAND.coverCost,
      buildCost: this.bagCost,
      aiming: this.picking > 0 ? 'support' : this.aiming,
      training: this.training ? { no: TRAINING.steps[this.step]?.no ?? 0, of: TRAINING.steps.at(-1)!.no } : undefined,
      orders: this.orders.map((id) => ({ id, name: ORDERS[id]?.name ?? id, tier: ORDERS[id]?.tier ?? 1 })),
      boss: this.bossHud(),
      bosses: this.heavies().map((e) => ({ name: ENEMIES[e.type].name, col: e.col, hp: Math.ceil(e.hp), maxHp: e.maxHp })),
    }
    const key = JSON.stringify(h)
    if (key === this.hudKey) return
    this.hudKey = key
    this.hudCalls += 1
    ui.hud(h)
  }
}
