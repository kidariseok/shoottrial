import { ART, UI } from './data'
// v2 연출 수치(T-132 소유). 게임 규칙 수치는 여기 두지 않는다(docs/V2-DESIGN.md §9)
// 길이는 논리 좌표 px, 시간은 게임 기준 ms(트윈이라 2배속이면 절반, 일시정지면 멈춘다)
export const FX2 = {
  // 모든 연출이 쓰는 텍스처 한 장(코드로 그린다). 한 장이라 휴대폰에서 텍스처를 갈아 끼우지 않는다. [x, y, 폭, 높이]
  // dot·square·glow·plus는 data.ts FX.kinds의 tex 이름과 크기를 그대로 따른다
  sheet: {
    key: 'fx2',
    w: 512,
    h: 256,
    frames: {
      glow: [0, 0, 64, 64],
      dot: [66, 0, 16, 16],
      square: [84, 0, 12, 12],
      plus: [66, 18, 28, 28],
      px: [70, 52, 4, 4], // 둘레 2px까지 칠하므로 옆 조각과 떨어뜨린다
      flake: [78, 50, 12, 12],
      ring: [98, 0, 124, 124],
      puff: [224, 0, 92, 92],
      star: [320, 0, 124, 124],
      chunk: [448, 0, 18, 14],
      grenade: [468, 0, 20, 20],
      shell: [490, 0, 18, 30],
      rocket: [448, 32, 60, 22],
      drop: [448, 56, 4, 40],
      shadow: [454, 56, 56, 26],
      chevron: [454, 84, 56, 38],
      scorchA: [0, 128, 158, 96],
      scorchB: [160, 128, 158, 96],
      reticle: [320, 128, 124, 124],
      streak: [0, 230, 126, 14],
      hazard: [128, 228, 190, 20],
    },
    chunky: { puff: 4, scorchA: 2, scorchB: 2 }, // 이 크기(px)의 네모로 뭉갠다. 도트 그림과 결을 맞춘다
    chunkyLevels: 5, // 뭉갠 그림의 투명도 단계 수
  },
  // 동시에 살아 있을 수 있는 수. 단계별 배율(auto.scale)이 곱해진다. shots가 가득 차도 로켓·수류탄(big)은 보인다
  max: { shots: 60, big: 44, scorch: 18, weather: 90 },
  // 스스로 줄이기: windowMs마다 프레임 수를 세서, low 아래로 downSec 이어지면 한 단계 낮추고, high 이상이 upSec 이어지면 한 단계 올린다
  // 다시 떨어질 때마다 올리는 데 걸리는 시간을 두 배로 늘린다(오르락내리락 방지). BattleScene의 저사양 전환(40 아래 2초)은 그대로 따로 돈다
  auto: { windowMs: 500, low: 50, high: 57, downSec: 1, upSec: 5, upMaxSec: 60, graceSec: 3, scale: [1, 0.65, 0.4] },
  // 넓은 번쩍임 제한: windowMs 안에 max번까지. mergeMs 안에 겹친 것은 한 번으로 본다(여러 폭발이 동시에 날 때). 실제 시간 기준이라 2배속이어도 3Hz를 넘지 않는다
  flash: { max: 3, windowMs: 1000, mergeMs: 60 },
  // floor는 카드 위·적(10) 아래. over·overlay는 적의 조준 예고(전투 코드가 fxDepth 50에 그린다)보다 아래라 예고를 가리지 않는다
  depth: { floor: 9, weather: 48, shadow: 48, over: 49.5, overlay: 49.7, text: 61 },

  // ---- 계급(T-137) ---- 배열의 첫 칸이 이등병. 이등병 값은 계급이 없던 때와 똑같다
  vetRank: 4, // 이 계급부터 병장 그림(ally_<카드>_vet_*)과 병장 전용 이펙트
  // 발밑과 몸 뒤 장식(카드 중심 기준 px, 칸은 ±64). line이 0이면 채운 타원. 일병 은색 한 겹, 상병 금색 두 겹, 병장 금빛 발판과 뒤 광채
  rankDeco: [
    [],
    [{ y: 52, w: 92, h: 22, line: 3, color: 0xdfe6ee, alpha: 0.8 }],
    [
      { y: 52, w: 112, h: 28, line: 0, color: 0xffd56a, alpha: 0.2 },
      { y: 52, w: 112, h: 28, line: 3, color: 0xffd23a, alpha: 0.95 },
      { y: 52, w: 88, h: 18, line: 2, color: 0xffd23a, alpha: 0.7 },
    ],
    [
      { y: -4, points: 24, inner: 50, outer: 63, color: 0xffc83a, alpha: 0.24 },
      { y: -4, w: 92, h: 104, line: 0, color: 0xffe9a8, alpha: 0.16 },
      { y: 50, w: 124, h: 32, line: 0, color: 0xffc83a, alpha: 0.5 },
      { y: 50, w: 124, h: 32, line: 5, color: 0xfff3c4, alpha: 1 },
    ],
  ],
  // "말년" 글자: 왼쪽 위. 윗줄 병사의 이름(y 44)과 체력바(y -56~-46), 오른쪽 작대기를 피한다
  vetTitle: { x: -44, y: -32, fontPx: 19, color: '#ffe066', stroke: '#141c26', strokeW: 4 },

  // 병장 그림(A-136)의 총구 끝. 그림 한 칸(128px)의 중심에서 잰 px. 화염과 탄이 여기서 나온다. 없는 보직은 전투 코드가 준 자리 그대로
  vetGun: { rifle: [24, -54], sniper: [-33, -53], mg: [20, -51], mortar: [32, -46], antitank: [42, -44], miner: [29, -48], chem: [32, -52], commando: [17, -57], shingung: [23, -56], heli: [33, -57] } as Record<string, readonly [number, number]>, // 정예는 늘 병장이라 여기 함께 둔다. 관제관은 신호봉 끝
  // 병장 진급 자세는 오른손 경례라 장비를 반대쪽에 든다. 이 보직은 끝날 때 몸을 돌려(폭이 줄었다 늘며) 대기 자세로 잇는다
  vetTurn: { cards: ['rifle', 'mg', 'antitank', 'chem', 'engineer'] as readonly string[], sec: 0.08, min: 0.15 },
  // 덧붙임은 재사용 묶음과 파티클을 이 비율보다 적게 쓰고 있을 때만 낸다. shots는 병장 15명이 한순간에 점사해도 적 탄의 자리가 남는 값이다
  extraShare: { shots: 0.25, big: 0.55, particles: 0.55 },
  // 커진 화염·맞은 자리 별빛은 자리(칸)마다 실제 시간 1초에 3번까지(flash). 넘으면 이등병 모양으로 낸다
  // scale: 총구 그림 배율, glow: 땅을 비추는 빛 배율, star: 총구 별빛 지름(0이면 없음)
  rankMuzzle: [
    { scale: 1, glow: 1, star: 0, sparks: 0 },
    { scale: 1.4, glow: 1.2, star: 0, sparks: 0 },
    { scale: 2, glow: 1.5, star: 110, sparks: 1 },
    { scale: 2.3, glow: 1.9, star: 170, sparks: 2 },
  ],
  startLen: 0.12, // 굵어진 탄은 더 짧게 시작해 쏘는 병사의 몸을 덮지 않는다
  muzzleStar: { ms: 110, alpha: 0.9, color: 0xffedb0 },
  // 탄: len·thick·star는 배율, sparks는 더하는 수. tint 0이면 편의 색 그대로
  rankBullet: [
    { len: 1, thick: 1, star: 1, sparks: 0, tint: 0 },
    { len: 1.15, thick: 1.35, star: 1.2, sparks: 0, tint: 0 },
    { len: 1.35, thick: 2, star: 1.6, sparks: 1, tint: 0xffeb94 },
    { len: 1.5, thick: 2.4, star: 1.9, sparks: 2, tint: 0xfff3c4 },
  ],
  // 병장 전용 탄. echo: 뒤따르는 탄(gap ms 간격, 굵기 배율, 옆으로 벌어지는 px), beam: 총구에서 표적까지 남는 빛줄기, ring: 맞은 자리 고리
  vetBullet: {
    rifle: { echo: { n: 2, gap: 34, thick: 0.6, side: 7 }, beam: null, ring: { from: 16, to: 76, ms: 180, alpha: 0.7, color: 0xffe9a8 } },
    mg: { echo: { n: 2, gap: 70, thick: 1.15, side: 3 }, beam: { thick: 20, alpha: 0.42, ms: 300, color: 0xffc23a }, ring: null },
    heavy: { echo: { n: 0, gap: 0, thick: 0, side: 0 }, beam: { thick: 26, alpha: 0.6, ms: 260, color: 0xffe066 }, ring: { from: 40, to: 210, ms: 320, alpha: 0.8, color: 0xfff3c4 } },
  },
  // 저격 빛줄기: outer·core는 선 굵기 배율, ms는 남는 시간 배율. 커진 빛은 실제 시간 1초에 3번까지
  rankSnipe: [
    { outer: 1, core: 1, ms: 1 },
    { outer: 1.3, core: 1.3, ms: 1.15 },
    { outer: 1.8, core: 1.8, ms: 1.5 },
    { outer: 2.5, core: 2.4, ms: 2.1 },
  ],
  // 병장 저격: 사선을 따라 고리가 차례로 터지고(at: 사선 위 위치 0~1), 끝에서 충격 고리와 별빛
  vetSnipe: {
    rings: [{ at: 0.08, to: 110, delay: 0 }, { at: 0.4, to: 90, delay: 40 }, { at: 0.72, to: 100, delay: 80 }],
    ring: { from: 20, ms: 280, alpha: 0.8, color: 0xffe9a8 },
    hit: { from: 40, to: 230, ms: 340, alpha: 0.95, color: 0xfff3c4 },
    star: { from: 110, to: 240, ms: 240, alpha: 1, color: 0xfff3c4 },
    sparks: 10,
  },
  // 진급: 고리 수와 별 수가 계급을 따라 는다. 병장은 빛기둥이 선다. 일병은 지금 그대로
  promote: {
    corporal: { rings: [{ from: 60, to: 260, ms: 480, alpha: 0.8, color: 0xffd23a, delay: 90 }], stars: 8, star: { from: 90, to: 230, ms: 300, alpha: 0.9, color: 0xffe9a8 } },
    sergeant: {
      rings: [{ from: 60, to: 300, ms: 520, alpha: 0.9, color: 0xffd23a, delay: 90 }, { from: 60, to: 430, ms: 700, alpha: 0.7, color: 0xfff3c4, delay: 200 }],
      stars: 22, star: { from: 150, to: 380, ms: 460, alpha: 1, color: 0xfff3c4 },
      pillar: { w: 110, h: 620, ms: 620, alpha: 0.85, color: 0xffdf80 },
    },
  },
  // 병장 박격포탄(배율)과 병장 송풍(옆으로 퍼지는 바람 고리)
  vetShell: { scale: 1.45, glowPx: 100, glowColor: 0xffdf80, glowAlpha: 0.8 },
  vetWind: { rings: 3, gap: 80, ring: { from: 70, to: 250, ms: 420, alpha: 0.75, color: 0xe6f6ff, flat: 0.45 }, snow: 14 },

  // ---- 현궁 ---- climb까지 솟으며 표적 위로 가고, 그 뒤 내리꽂는다(sec에 대한 비율이라 비행 시간이 바뀌어도 모양이 같다)
  missile: {
    climb: 0.58, ratio: 0.6, min: 130, max: 340, topPad: 230, // topPad: 화면 위 정보 막대에 가리지 않게 남기는 px
    scale: 1.35, slim: 0.85, grow: 0.7, tint: 0xfff3d0,
    glowPx: 120, glowColor: 0xffe9a8, glowAlpha: 0.95, tail: 40, trailPx: 15,
    shadowAlpha: 0.5, shadowScale: [0.9, 1.7], blast: 6,
    beam: { thick: 1.9, color: 0xfff3c4, alpha: 0.95 }, // 내리꽂을 때 뒤에 서는 빛줄기
    mark: { from: 120, to: 50, scale: 0.8, color: 0xfff3c4, lock: 0.6 }, // 표적 양옆에서 안쪽을 보는 화살표가 lock까지 조여 든다
  },

  // ---- K9 포격 ---- rise까지 화면 위로 솟고, fall부터 떨어진다(sec에 대한 비율)
  howitzer: {
    bottomPad: 300, // 화면 아래 명령 막대에 가리지 않게 올리는 px
    rise: 0.38, fall: 0.62, over: 130, jitter: 120,
    riseScale: [1.7, 2.6], fallScale: [3.6, 2.3], trailPx: 26,
    flash: { from: 200, to: 460, ms: 230, alpha: 0.95, color: 0xffdf90 },
    star: { from: 160, to: 380, ms: 190, alpha: 1, color: 0xfff3c4 },
    smoke: { cloud: 5, dust: 7, sparks: 8 },
    shadow: { from: 0.5, to: 3.4, alphaFrom: 0.15, alphaTo: 0.85 },
    beam: { len: 2.6, thick: 3.2, color: 0xffe9a8, alpha: 0.85 },
    // 땅이 울리는 고리와 흙(빛이 아니라 먼지라 번쩍임이 늘지 않는다)
    quake: { from: 90, to: 460, ms: 620, alpha: 0.6, color: 0xd8c8a0, flat: 0.55, solid: true },
    land: { dirt: 14, dust: 8 },
  },

  // ---- 탄 ----
  // 색: 아군 금색, 적 붉은색(가산 빛으로만 쓴다. 떨어지거나 땅에 남는 붉은 조각은 만들지 않는다)
  side: {
    ally: { tint: 0xffe066, glow: 0xfff3b0, spark: 'spark' },
    enemy: { tint: 0xff5a3c, glow: 0xff9a6a, spark: 'sparkFoe' },
  },
  // len·thick은 streak 그림 배율. 피해는 이미 끝났으므로 maxMs를 짧게 둔다. spread는 탄착이 흩어지는 폭
  bullet: {
    pxPerMs: 3.4,
    minMs: 80,
    maxMs: 170,
    startLen: 0.3, // 총구에서 짧게 시작해 늘어난다
    // 소총은 사격마다 불리므로 불꽃을 아낀다(맞은 느낌은 별빛 하나가 낸다)
    rifle: { len: 1.4, thick: 0.7, spread: 0, sparks: 2, star: 64 },
    mg: { len: 1.05, thick: 0.55, spread: 14, sparks: 1, star: 46 },
    heavy: { len: 2.1, thick: 1.5, spread: 0, sparks: 6, star: 130 },
    starMs: 110,
    starAlpha: 0.9,
    heavyRing: { from: 24, to: 110, ms: 240, alpha: 0.6 },
  },
  muzzle: { px: 120, ms: 90, alpha: 0.5, color: 0xffd98a }, // 총구 불빛이 주변 땅을 잠깐 비춘다

  // ---- 폭발 ---- 한 곳에서 크게 터질 때만 더해지는 것(여러 칸이 한꺼번에 터지면 생략한다)
  // smokeFrame: 섬광을 더 낼 수 없을 때 폭발 그림이 시작하는 장면(0부터. 앞의 넷은 밝다)
  blast: { smokeFrame: 4, starPx: 300, starMs: 150, starColor: 0xfff0c0, starAlpha: 0.9, dust: { from: 60, to: 330, ms: 520, alpha: 0.4, color: 0xb7a787 } },

  // ---- 로켓·수류탄 ----
  rocket: { scale: 1.45, glowPx: 96, glowColor: 0xffa040, glowAlpha: 0.95, tail: 34, trailPx: 12, shadowDy: 36, shadowAlpha: 0.4, blastDust: 5 },
  // arc: 높이 = 거리 x ratio(최소·최대). grow: 꼭대기에서 커지는 비율(위로 솟는 느낌)
  lob: {
    grenade: { frame: 'grenade', scale: 1.8, ratio: 0.4, min: 110, max: 240, grow: 0.45, spin: 9, trailPx: 0 },
    shell: { frame: 'shell', scale: 1.45, ratio: 0.7, min: 260, max: 460, grow: 0.6, spin: 0, trailPx: 18 },
    shadowScale: 0.8,
    shadowAlpha: 0.5,
    shadowMin: 0.45, // 꼭대기에서 그림자가 줄어드는 비율
  },

  // ---- 땅에 남는 그을음 ----
  // 무채색. 오래된 것일수록 옅다. mergeRatio: 반지름의 이 비율 안에 이미 있으면 새로 만들지 않고 갱신한다
  scorch: { alphaOld: 0.3, alphaNew: 0.85, mergeRatio: 0.45, tilt: 0.18, emberColor: 0xff8a3a, emberAlpha: 0.75, emberMs: 950, emberFrom: 1.4, emberFlat: 0.6 },

  // ---- 엄폐물 ----
  cover: { hitDust: 2, hitBits: 2, breakCloud: 2, ring: { from: 40, to: 210, ms: 380, alpha: 0.55, color: 0xcdbb95, flat: 0.55, solid: true } },

  // ---- 표시 ----
  // dy: 몸 중심에서 화살표까지. 전투 코드의 파란 제압 막대 위에 놓인다
  // 제압(한 판에 150번쯤): 작고 짧게. 글자는 textGapMs(실제 시간) 안에 한 번만(수류탄에 여럿이 걸려도 하나)
  suppress: { dy: 86, color: 0x9fe0ff, drop: 14, scale: 0.7, popScale: 1.05, popMs: 100, holdMs: 220, outMs: 160, textDy: 32, textColor: '#bfe9ff', textRise: 22, textMs: 520, fontPx: 28, textGapMs: 400 },
  // 저지(조준 예고 중인 적을 눌러 끊었다): 이 게임의 핵심 순간이라 금색으로 크게. 고리가 한 번 퍼진다
  counter: { dy: 86, color: 0xffe066, drop: 26, scale: 1.1, popScale: 1.9, popMs: 90, holdMs: 300, outMs: 160, textDy: 44, textColor: '#ffe066', textRise: 34, textMs: 700, fontPx: 48, textGapMs: 0 },
  counterRing: { from: 90, to: 250, ms: 260, alpha: 0.9, color: 0xffe066 },
  crit: { fontPx: 44, color: '#ffd23a', rise: 64, ms: 760, starPx: 150, starMs: 200, starColor: 0xffd23a, starAlpha: 0.8 },

  // ---- 큰 연출 ---- 전체 길이는 모두 1초 이하(in + hold + out)
  // streak.y: 적이 조준을 시작하는 줄보다 위(위병소 앞)
  streak: {
    y: 0.255, fontPx: 52, color: '#ffe066', stroke: '#2b1d08', strokeW: 8, inMs: 140, holdMs: 520, outMs: 220, popScale: 1.6,
    barFrom: 260, barTo: 760, barFlat: 0.14, barColor: 0xffb52e, barAlpha: 0.6, barMs: 420,
  },
  // y 0.5: DOM 배너(.ui-banner, 화면 38%)와 겹치지 않는다
  boss: {
    y: 0.5, bandH: 168, bandColor: 0x120d10, bandAlpha: 0.82, stripeH: 22, stripeTint: 0xff7a2e, inMs: 150, holdMs: 560, outMs: 200, slide: 260,
    fontPx: 60, nameDy: 16, color: '#ffffff', stroke: '#3a0f08', strokeW: 8, tagPx: 28, tagDy: 42, tagColor: '#ffb15a', edgeColor: 0xff4a2a, edgeAlpha: 0.38, edgeW: 220,
  },
  // 판을 시작할 때 한 번: 전선 이름과 임무. 병사 이름과 정찰 보고(60) 위에 뜬다
  front: {
    y: 0.36, depth: 60.5, bandH: 190, bandColor: 0x0b1118, bandAlpha: 0.86, lineH: 4, lineColor: 0xffd23a, inMs: 260, holdMs: 1500, outMs: 420, slide: 120,
    fontPx: 66, nameDy: -22, color: '#ffffff', stroke: '#0b1118', strokeW: 6, orderPx: 34, orderDy: 46, orderColor: '#ffe066',
  },
  final: {
    y: 0.3, fontPx: 64, color: '#fff3c4', stroke: '#3a2a08', strokeW: 9, inMs: 160, holdMs: 560, outMs: 240, popScale: 1.8, stars: 20, embers: 12,
    glow: { from: 120, to: 620, ms: 420, alpha: 0.95, color: 0xfff0c0 },
    star: { from: 160, to: 520, ms: 520, alpha: 1, color: 0xfff0c0, turn: 0.39 },
    beam: { from: 720, to: 1150, ms: 360, alpha: 0.9, color: 0xfff0c0, flat: 0.035 },
    rings: [{ from: 60, to: 420, ms: 460, alpha: 0.85, color: 0xffe066 }, { from: 60, to: 640, ms: 620, alpha: 0.7, color: 0xffe066, delay: 110 }],
  },

  // ---- 명령 ----
  command: {
    // 탁 맞물리고 0.3초 안에 사라진다. to의 고리 크기는 전투 코드가 남기는 집중 사격 고리(반지름 44)와 같다
    focus: { color: 0xffe066, alphaFrom: 0.5, from: 210, to: 118, turn: 0.79, inMs: 90, holdMs: 90, outMs: 120, sparks: 4, star: { from: 60, to: 130, ms: 130, alpha: 0.9, color: 0xfff3b0, delay: 90 } },
    // 떨어질 자리: 적 발밑의 작은 고리가 떨어질 때까지 조여 든다. ms는 COMMAND.grenadeFlight(0.6초)와 같다
    grenade: { color: 0xffe066, from: 104, to: 40, ms: 600, alphaFrom: 0.35, alphaTo: 0.85 },
    cover: {
      color: 0x9fe0ff, w: 640, chevrons: 5, scale: 1.2, drop: 46, stagger: 40, inMs: 140, holdMs: 160, outMs: 300, dust: 3, dustDy: 96,
      // 배치 구역을 덮는 옅은 푸른 막과 앞쪽 끝의 밝은 선. edgeDy: 구역 중심에서 앞쪽 끝까지
      veil: { from: 640, to: 640, ms: 640, alpha: 0.26, color: 0x6fc4ff, flat: 0.6, solid: true, depth: 48 },
      edge: { from: 560, to: 860, ms: 560, alpha: 0.95, color: 0x9fe0ff, flat: 0.045 },
      edgeDy: 192,
    },
  },

  // ---- 날씨 ---- 화면 고정 이미터 하나. 살아 있는 수는 max.weather까지. fallMs는 화면 위에서 아래까지 걸리는 시간, windX는 옆으로 밀리는 속도(px/초)
  weather: {
    top: -30,
    warmStepMs: 120, // 시작하자마자 화면이 차 있도록 미리 돌릴 때의 간격
    snow: { frame: ['flake', 'dot'], fallMs: { min: 8000, max: 15000 }, windX: { min: -30, max: 12 }, scale: { min: 0.35, max: 1 }, alpha: { min: 0.35, max: 0.85 }, tint: [0xffffff, 0xdfeeff], rotate: 0, spreadX: 160 },
    // 옆으로 몰아치는 눈. 긴 줄(drop)은 바람 방향으로 눕는다
    blizzard: { frame: ['flake', 'dot', 'drop'], fallMs: { min: 1500, max: 2600 }, windX: { min: -520, max: -340 }, scale: { min: 0.6, max: 1.6 }, alpha: { min: 0.3, max: 0.75 }, tint: [0xffffff, 0xdfeeff], rotate: 45, spreadX: 500 },
    veil: { key: 'fx_gust', size: 256, seed: 5, lines: 46, len: { min: 24, max: 90 }, alphaLine: { min: 0.25, max: 0.8 }, px: 2, slope: 0.5, scale: 2, alpha: 0.5, inMs: 700, loops: 8, ms: 5200 },
    rain: { frame: ['drop'], fallMs: { min: 950, max: 1300 }, windX: { min: -170, max: -150 }, scale: { min: 1, max: 1.9 }, alpha: { min: 0.3, max: 0.65 }, tint: [0xaac8e6, 0xd2e4f5], rotate: 7, spreadX: 220 },
  },

  text: { strokeW: 6, suppress: '제압!', counter: '저지!', streak: '연속 처치', boss: '경고', final: '격퇴!' },

  // ---- 더해지는 파티클 종류 ---- data.ts FX.kinds와 합쳐 같은 상한(400/200)을 나눠 쓴다
  // zone: 이 반지름 안에 흩어져 난다(explode에 좌표를 주면 cfg의 x·y 범위는 무시되므로 emitZone을 쓴다)
  kinds: {
    // 적 탄이 닿은 자리: 주황 빛만, 중력 없이 짧게(붉은 방울처럼 보이지 않게)
    sparkFoe: {
      tex: 'dot', n: 4, over: true,
      cfg: { speed: { min: 120, max: 300 }, angle: { min: 0, max: 360 }, lifespan: { min: 110, max: 220 }, scale: { start: 0.5, end: 0 }, alpha: { start: 1, end: 0 }, tint: [0xffffff, 0xffd0a0, 0xffa060], blendMode: 'ADD' },
    },
    // 로켓·포탄 꼬리 연기
    trail: {
      tex: 'puff', n: 1, over: false,
      cfg: { speed: { min: 4, max: 26 }, angle: { min: 0, max: 360 }, lifespan: { min: 480, max: 860 }, scale: { start: 0.24, end: 0.62 }, alpha: { start: 0.8, end: 0 }, tint: [0xe6e6e2, 0xc6c8c8, 0xa9adb0], gravityY: -18, rotate: { min: 0, max: 360 } },
    },
    // 폭발 뒤 위로 오르는 뭉게 연기
    cloud: {
      tex: 'puff', n: 6, over: false, zone: 28,
      cfg: { speed: { min: 18, max: 74 }, angle: { min: -130, max: -50 }, lifespan: { min: 800, max: 1500 }, scale: { start: 0.5, end: 1.3 }, alpha: { start: 0.8, end: 0 }, tint: [0xa3a29c, 0x85857f, 0x6b6b68], gravityY: -26, rotate: { min: 0, max: 360 } },
    },
    // 폭발에 튀어 오르는 흙덩이(회갈색)
    dirt: {
      tex: 'chunk', n: 9, over: true,
      cfg: { speed: { min: 210, max: 520 }, angle: { min: -155, max: -25 }, lifespan: { min: 480, max: 820 }, scale: { min: 0.6, max: 1.5 }, alpha: { start: 1, end: 0 }, tint: [0xb09c78, 0x8f7f63, 0x74695a], gravityY: 1050, rotate: { start: 0, end: 420 } },
    },
    // 폭발 불똥: 포물선으로 튀는 노란 빛
    cinder: {
      tex: 'dot', n: 9, over: true,
      cfg: { speed: { min: 220, max: 560 }, angle: { min: -165, max: -15 }, lifespan: { min: 420, max: 820 }, scale: { start: 0.7, end: 0 }, alpha: { start: 1, end: 0.2 }, tint: [0xfff3b0, 0xffd27a, 0xffb347], blendMode: 'ADD', gravityY: 780 },
    },
    // 땅을 따라 낮게 퍼지는 흙먼지
    dustRing: {
      tex: 'puff', n: 8, over: false,
      cfg: { speed: { min: 110, max: 210 }, angle: { min: 0, max: 360 }, lifespan: { min: 360, max: 620 }, scale: { start: 0.3, end: 0.9 }, alpha: { start: 0.6, end: 0 }, tint: [0xc4b592, 0xa39678], rotate: { min: 0, max: 360 } },
    },
    // 모래주머니 조각
    sandbag: {
      tex: 'chunk', n: 12, over: true,
      cfg: { speed: { min: 170, max: 430 }, angle: { min: -165, max: -15 }, lifespan: { min: 520, max: 880 }, scale: { min: 0.9, max: 2 }, alpha: { start: 1, end: 0 }, tint: [0xe0cfa6, 0xc2b088, 0xa8966f], gravityY: 1150, rotate: { start: 0, end: 360 } },
    },
    splinter: {
      tex: 'chunk', n: 2, over: true,
      cfg: { speed: { min: 110, max: 250 }, angle: { min: -150, max: -30 }, lifespan: { min: 260, max: 420 }, scale: { min: 0.45, max: 0.8 }, alpha: { start: 1, end: 0 }, tint: [0xe0cfa6, 0xc2b088], gravityY: 900, rotate: { start: 0, end: 300 } },
    },
    // 식어 가는 그을음에서 오르는 가는 연기
    wisp: {
      tex: 'puff', n: 3, over: false, zone: 24,
      cfg: { speed: { min: 14, max: 40 }, angle: { min: -105, max: -75 }, lifespan: { min: 1000, max: 1700 }, scale: { start: 0.2, end: 0.7 }, alpha: { start: 0.45, end: 0 }, tint: [0xb4b6b8, 0x93969a], gravityY: -14, rotate: { min: 0, max: 360 } },
    },
  },
} as const

// ---- 순수 계산(tests/fx-v2.test.ts) ----

// 자동 감소 상태. level 0이 전체이고 클수록 적게 낸다. bad·good은 이어진 초, drops는 지금까지 낮춘 횟수
export type Auto = { level: number; bad: number; good: number; drops: number }
export const autoStart = (): Auto => ({ level: 0, bad: 0, good: 0, drops: 0 })

// 한 틱. fps가 0 이하(측정 전)면 그대로 둔다
export function stepAuto(a: Auto, fps: number, sec: number): Auto {
  const c = FX2.auto
  if (fps <= 0) return a
  const bad = fps < c.low ? a.bad + sec : 0
  const good = fps >= c.high ? a.good + sec : 0
  if (bad >= c.downSec && a.level < c.scale.length - 1) return { level: a.level + 1, bad: 0, good: 0, drops: a.drops + 1 }
  const wait = Math.min(c.upMaxSec, c.upSec * 2 ** Math.max(0, a.drops - 1))
  if (good >= wait && a.level > 0) return { ...a, level: a.level - 1, bad: 0, good: 0 }
  return { ...a, bad, good }
}

// 넓은 번쩍임을 지금 내도 되는가. times는 지난 번쩍임의 실제 시각(ms). 허용하면 새 목록을, 아니면 null을 돌려준다
export function flashGate(times: readonly number[], now: number, max: number = FX2.flash.max): number[] | null {
  const c = FX2.flash
  const recent = times.filter((t) => now - t < c.windowMs)
  const last = recent[recent.length - 1]
  if (last !== undefined && now - last <= c.mergeMs) return recent
  return recent.length < max ? [...recent, now] : null
}

// 포물선 높이. t는 0~1 진행도이고 가운데에서 peak
export const arcHeight = (t: number, peak: number): number => 4 * peak * t * (1 - t)

// 거리에 맞춘 탄 비행 시간(ms)
export const bulletMs = (dist: number): number => Math.min(FX2.bullet.maxMs, Math.max(FX2.bullet.minMs, dist / FX2.bullet.pxPerMs))

// 그을음 투명도: n개 중 i번째(0이 가장 오래된 것). 뒤에 쌓인 수만큼 옅어져 상한에서 alphaOld가 된다
export const scorchAlpha = (i: number, n: number): number => {
  const { alphaOld, alphaNew } = FX2.scorch
  return alphaNew - ((alphaNew - alphaOld) * (n - 1 - i)) / (FX2.max.scorch - 1)
}

// 정예 병과의 모습(T-144). standIn: 전용 그림(ally_<정예>_*)이 없을 때 빌려 쓰는 병장 그림과 그 위에 입히는 금색
export const ELITE_FX = {
  standIn: { commando: 'rifle', shingung: 'sniper', k9: 'mortar', ugv: 'mg', heli: 'signal' },
  tint: 0xffd070,
  enterSec: 1.4, // 등장 장면의 길이(실제 초). enterGuard초 뒤부터 눌러서 넘긴다
  enterGuard: 0.3,
  burstGap: 0.07, // 점사 탄 사이(초). 보이기만 한다
  title: '정예',
  name: { color: '#ffe9a6', stroke: '#3b2a08', w: 118, h: 24, y: 44, fill: 0x2a1f08, alpha: 0.88, line: 2, edge: 0xffd766 },
  // 발밑: 넓은 금빛 웅덩이와 두 겹 고리, 몸 뒤의 빛기둥
  deco: [
    { y: 46, w: 150, h: 48, line: 0, color: 0xffc83a, alpha: 0.35 },
    { y: -14, w: 104, h: 128, line: 0, color: 0xffe9a8, alpha: 0.14 },
    { y: 50, w: 132, h: 36, line: 0, color: 0xffd23a, alpha: 0.5 },
    { y: 50, w: 140, h: 40, line: 3, color: 0xffc23a, alpha: 0.9 },
    { y: 50, w: 118, h: 30, line: 3, color: 0xfff3c4, alpha: 1 },
  ],
  bodyMin: 128, // 사람 그림의 높이
  bodyMax: 192, // 이 폭(px)의 그림(차량)은 계급만큼 키우지 않는다
  // 총구와 탄 색: 특임대원 청백, 신궁 연두(붉은색은 적의 공격에만 쓴다)
  shot: { commando: 0xa8f0ff, shingung: 0xc8ffb0, ugv: 0xffe9a0, heli: 0xffe6a8 },
  muzzle: { star: { from: 40, to: 104, ms: 110, alpha: 0.95 }, ring: { from: 16, to: 70, ms: 170, alpha: 0.8 } },
  // 코드로 그린 차량(battle/vehicles.ts). pivotY: 포탑 축의 그림 속 y, reach: 축에서 총구까지(px), swing: 좌우로 도는 한계(라디안), turn: 초당 도는 각, kick: 쏠 때 밀리는 px, track: 지나온 자국
  // tip: 그림 파일 속 총구 끝(카드 중심에서). 나머지는 코드로 그린 차량의 도는 포탑 값
  vehicle: {
    ugv: { tip: [45, -87], pivotY: 122, reach: 62, swing: 2.2, turn: 7, kick: 5, kickSec: 0.09, track: { x: [-47, 47], w: 18, h: 66, gap: 9, alpha: 0.5 } },
    k9: { tip: [3, -112], pivotY: 126, reach: 132, swing: 0.32, turn: 0.8, kick: 20, kickSec: 0.55, track: { x: [-50, 50], w: 22, h: 72, gap: 7, alpha: 0.5 } },
  },
  paint: { ink: '#14170f', base: '#66733f', light: '#87965a', edge: '#b4c07f', dark: '#3a4227', camo: '#4c562f', tire: '#23262a', tread: '#43484d', steel: '#565c63', shine: '#a9b2b8', gold: '#ffcf4a', lamp: '#fff1b0', glass: '#8d9a78', lens: '#7fe3ff' },
  clank: { hit: { n: 5, spread: 26, y: -14 }, wreck: { cinder: 9, cloud: 6 } },
  // 공격헬기: 그림자가 앞서가고, 몸은 조준 예고(fxDepth) 아래로 난다. lead: 탄이 떨어지는 자리보다 뒤에 있는 px, over: 화면 밖 여유
  heli: {
    w: 260, h: 330, rotor: 300, scale: 1.12, depth: 49, lead: 330, over: 230, sway: 12, spin: 17, noseDy: -128, gunDx: 0,
    shadow: { dx: 46, dy: -200, scale: 0.92, alpha: 0.34, depth: 11 },
    lane: { color: 0xffd76a, alpha: 0.13, ms: 700 },
    call: { text: '공격헬기 진입!', color: '#ffe9a6', dy: -92, ring: { from: 30, to: 190, ms: 620, alpha: 0.9, color: 0xffe08a } },
    // 바람: 땅에서 양옆으로 밀려나는 먼지·눈·물보라. gap은 초
    wash: { gap: 0.075, dx: 62, push: 100, from: 46, to: 170, ms: 620, alpha: 0.62, color: { gate: 0xc9b68c, hill: 0xffffff, bridge: 0xcfeaff } as Record<string, number>, ring: { from: 120, to: 330, ms: 480, alpha: 0.32, flat: 0.6 } },
    // 기관포: 두 줄로 찍히는 자국
    gun: { dx: 40, jitter: 13, scorch: 26, star: { from: 30, to: 84, ms: 130, alpha: 0.95, color: 0xfff0b8 }, flash: { from: 50, to: 130, ms: 90, alpha: 0.85, color: 0xffe6a0 }, dirt: 3, boom: 0.62 },
  },
  // 공중 격추: 꼬리 연기를 남기는 유도탄과 맞은 자리의 흰 고리
  sam: { scale: 1.1, tint: 0xeafff4, glowPx: 90, glowColor: 0xbfffe0, trailPx: 9, ring: { from: 30, to: 210, ms: 360, alpha: 0.95, color: 0xe8fff2 }, sparks: 12, blast: 0.7, text: '격추!', textDy: -70, textColor: '#d8ffe8' },
  // 자주포가 쏠 때: 포구(몸 중심에서)와 흙먼지, 내 포격과 헷갈리지 않게 옅은 예고선
  k9: { dust: 9, cloud: 4, line: 0.45, recoil: 0.6 },
  flash: {
    glow: { from: 120, to: 420, ms: 260, alpha: 0.75, color: 0xfff6d8 },
    ring: { from: 60, to: 410, ms: 420, alpha: 0.95, color: 0xfff3c4 },
    star: { from: 260, to: 90, ms: 220, alpha: 0.9, color: 0xffffff },
    sparks: 10,
  },
} as const

// 계급에 맞는 그림 키. 병장이면 ally_<카드>_vet_<동작>, 그 그림이 없거나 병장이 아니면 보통 키. 적과 보스 키는 그대로 돌려준다
export function rankKey(key: string, rank: number, has: (key: string) => boolean): string {
  const plain = key.replace(/^(ally_[a-z]+)_vet_/, '$1_')
  if (rank < FX2.vetRank) return plain
  const vet = plain.replace(/^(ally_[a-z]+)_/, '$1_vet_')
  return has(vet) ? vet : plain
}

// 병장 총구가 카드 중심에서 얼마나 떨어져 있는가(px). 몸은 발끝(footY)을 중심으로 scale만큼 커진다
export function gunOffset(card: string, scale: number, footY: number): { x: number; y: number } | null {
  const g = FX2.vetGun[card]
  return g ? { x: g[0] * scale, y: footY + (g[1] - footY) * scale } : null
}

// 진급 자세가 끝나기 전 몸을 돌리는 모습. left: 남은 초. 폭 배율과, 이미 돌아서 대기 그림을 보일 때인지
export function turnPose(left: number): { width: number; back: boolean } {
  const { sec, min } = FX2.vetTurn
  if (left >= sec * 2) return { width: 1, back: false }
  return { width: Math.max(min, Math.abs(left - sec) / sec), back: left < sec }
}

// 웨이브마다 조금씩 밝아지는 하늘빛. 한 줄이 한 웨이브이고 마지막 줄은 이긴 아침이다
// [밤 그늘의 진하기, 더하는 빛의 색, 위쪽 세기, 아래쪽 세기]. 붉은 예고와 헷갈리지 않게 푸른빛에서 연한 금빛으로만 간다
// 다섯째 값은 밤 그늘 대신 쓸 색
export type SkyStages = readonly (readonly [number, number, number, number, number?])[]
export const SKY = { night: 0x030816, fadeMs: 1200 }
const GATE_SKY: SkyStages = [
  [0.5, 0x24406e, 0, 0],
  [0.44, 0x24406e, 0.08, 0],
  [0.38, 0x24406e, 0.16, 0.04],
  [0.3, 0x2c4c7c, 0.26, 0.08],
  [0.24, 0x34567f, 0.32, 0.1],
  [0.18, 0x3f6286, 0.35, 0.12],
  [0.13, 0x4d6c88, 0.37, 0.13],
  [0.09, 0x647686, 0.38, 0.13],
  [0.06, 0x82806f, 0.39, 0.13],
  [0.03, 0xa08a5c, 0.4, 0.13],
  [0, 0xd8bd84, 0.52, 0.3],
]
// 눈마루: 달밤 → 눈보라(4·7·9는 뿌연 회청색) → 갠 새벽
const HILL_SKY: SkyStages = [
  [0.42, 0x24406e, 0.05, 0],
  [0.36, 0x24406e, 0.1, 0],
  [0.32, 0x2c4c7c, 0.14, 0.04],
  [0.16, 0x7f93aa, 0.46, 0.2],
  [0.3, 0x2c4c7c, 0.18, 0.06],
  [0.26, 0x34567f, 0.2, 0.08],
  [0.12, 0x8a9db2, 0.5, 0.24],
  [0.2, 0x3f6286, 0.22, 0.1],
  [0.06, 0x93a5b8, 0.54, 0.28],
  [0.16, 0xff9a4a, 0.3, 0, 0x26305a],
  [0, 0xff9a3c, 0.5, 0.05],
]

// 안개천: 흐린 새벽(푸른 잿빛) → 조금씩 걷히는 구름 → 맑은 아침
const BRIDGE_SKY: SkyStages = [
  [0.4, 0x3c5570, 0.06, 0, 0x0a1420],
  [0.36, 0x3c5570, 0.1, 0.02, 0x0a1420],
  [0.32, 0x46607a, 0.14, 0.04, 0x0a1420],
  [0.28, 0x4c667e, 0.18, 0.06, 0x0e1a28],
  [0.26, 0x546c82, 0.2, 0.08, 0x0e1a28],
  [0.22, 0x5c7286, 0.22, 0.1, 0x122030],
  [0.2, 0x64788a, 0.24, 0.1, 0x122030],
  [0.16, 0x6e808e, 0.26, 0.12, 0x162434],
  [0.13, 0x7c8890, 0.28, 0.12, 0x162434],
  [0.1, 0x948e84, 0.3, 0.12, 0x1c2836],
  [0, 0xf0c98a, 0.46, 0.22],
]

// 철책 돌파: 늦은 오후 → 노을(4~6) → 밤(7~10) → 넘어선 새벽
const FENCE_SKY: SkyStages = [
  [0, 0xffd59a, 0.12, 0.04],
  [0.05, 0xffc27a, 0.16, 0.05, 0x2a1c3a],
  [0.1, 0xffae62, 0.2, 0.06, 0x2a1c3a],
  [0.16, 0xff8f4a, 0.34, 0.1, 0x2c1d44],
  [0.22, 0xff7a45, 0.36, 0.1, 0x2c1d44],
  [0.32, 0xf0685a, 0.3, 0.06, 0x221a44],
  [0.44, 0x5a5aa8, 0.14, 0.02, 0x0e1230],
  [0.48, 0x3c4f90, 0.12, 0, 0x0a1028],
  [0.52, 0x34508a, 0.1, 0, 0x081024],
  [0.48, 0x4a68a8, 0.16, 0.02, 0x081024],
  [0.16, 0x9fb8e6, 0.32, 0.12, 0x182448],
]
// 완충지대: 한밤이 길게 이어진다 → 지원군이 오면 동트는 빛(11) → 적이 무너지면 붉은 새벽(12) → 해돋이(13)
const BUFFER_SKY: SkyStages = [
  [0.46, 0x2c4478, 0.08, 0, 0x070d20],
  [0.48, 0x2c4478, 0.08, 0, 0x070d20],
  [0.5, 0x2c4478, 0.08, 0, 0x070d20],
  [0.5, 0x33508a, 0.08, 0, 0x070d20],
  [0.52, 0x33508a, 0.1, 0, 0x070d20],
  [0.52, 0x33508a, 0.1, 0, 0x070d20],
  [0.54, 0x3a5490, 0.1, 0, 0x070d20],
  [0.54, 0x3a5490, 0.1, 0, 0x070d20],
  [0.56, 0x40589a, 0.1, 0, 0x070d20],
  [0.56, 0x4a5fa0, 0.12, 0, 0x070d20],
  [0.34, 0x7f8fc8, 0.3, 0.06, 0x141c3c],
  [0.18, 0xf09a68, 0.36, 0.08, 0x2a2448],
  [0, 0xffc978, 0.42, 0.2],
]

// 전선마다의 바닥(stages.ts StageDef.ground). bg 그림이 있으면 쓰고, 없으면 draw로 그린다(720×1560 한 장). grid는 칸 색
// cover: 엄폐물에 얹는 눈. gate의 grid는 UI.colors 그대로다
export type GroundId = 'gate' | 'hill' | 'bridge' | 'fence' | 'buffer'
export type CoverLook = { tint: number; snow: number; shade: number } | null
export const GROUNDS: Record<GroundId, { bg: string; draw: boolean; sky: SkyStages; grid: { entry: number; mine: number; deployCell: number; bench: number }; alpha: number; label: string; cover: CoverLook }> = {
  gate: { bg: 'bg_gate', draw: false, sky: GATE_SKY, grid: { entry: UI.colors.entry, mine: UI.colors.mine, deployCell: UI.colors.deployCell, bench: UI.colors.bench }, alpha: ART.gridAlpha, label: UI.text.lineLabelColor, cover: null },
  hill: { bg: 'bg_hill', draw: true, sky: HILL_SKY, grid: { entry: 0x4a5f7c, mine: 0x55657e, deployCell: 0x40587a, bench: 0x26344a }, alpha: 0.28, label: '#fff1c2', cover: { tint: 0xd6e4f4, snow: 0xe9f3fd, shade: 0xa9c0d8 } },
  bridge: { bg: 'bg_bridge', draw: true, sky: BRIDGE_SKY, grid: { entry: 0x4f6472, mine: 0x5a6a70, deployCell: 0x4a5a4c, bench: 0x28323a }, alpha: 0.2, label: '#f2ead0', cover: null },
  fence: { bg: 'bg_fence', draw: true, sky: FENCE_SKY, grid: { entry: 0x5f5a42, mine: 0x6b654a, deployCell: 0x55583f, bench: 0x2f2c24 }, alpha: 0.18, label: '#fff0cc', cover: null },
  buffer: { bg: 'bg_buffer', draw: true, sky: BUFFER_SKY, grid: { entry: 0x4a5a58, mine: 0x55645c, deployCell: 0x47584a, bench: 0x222a2c }, alpha: 0.18, label: '#e6eefc', cover: null },
}

// 철책 돌파와 완충지대의 배경을 코드로 그릴 때 쓰는 자리와 색(battle/field.ts). 절반 크기 좌표(360×780)
type FieldProp = readonly ['hut' | 'bags', number, number]
type Field = {
  w: number; h: number; seed: number; patches: number; tufts: number; stones: number
  trenches: readonly (readonly [number, number, number])[]; craters: readonly (readonly [number, number, number])[] // [y, 왼쪽, 오른쪽], [x, y, 크기]
  fence: { y: number; tall: number; gap: number } | null; hills: readonly { y: number; amp: number; waves: number; phase: number; color: number }[]; props: readonly FieldProp[]
  c: Record<'soil' | 'soilDark' | 'soilLit' | 'path' | 'pathDark' | 'pathLit' | 'hole' | 'grass' | 'grassDark' | 'grassLit' | 'stone' | 'stoneLit' | 'outline' | 'wood' | 'woodDark' | 'bag' | 'bagLit' | 'wire' | 'wireDark' | 'wireLit' | 'post', number>
}
export const FIELDS: Record<'fence' | 'buffer', Field> = {
  fence: {
    w: 360, h: 780, seed: 23, patches: 90, tufts: 520, stones: 120,
    trenches: [[236, 0, 92], [262, 268, 360], [470, 0, 60], [520, 300, 360]], craters: [[58, 330, 12], [306, 186, 14], [40, 560, 10], [322, 610, 13], [148, 300, 8]],
    fence: { y: 138, tall: 30, gap: 62 }, hills: [], props: [['bags', 40, 214], ['bags', 322, 420], ['hut', 322, 700], ['bags', 36, 690]],
    c: {
      soil: 0x6f6442, soilDark: 0x5c5236, soilLit: 0x847850, path: 0x5a5138, pathDark: 0x4c4430, pathLit: 0x686044, hole: 0x342e22, grass: 0x9a8a52, grassDark: 0x5d5534, grassLit: 0xb8a564,
      stone: 0x7c7a6c, stoneLit: 0x9c9a88, outline: 0x231f18, wood: 0x6a5436, woodDark: 0x4a3a26, bag: 0x857650, bagLit: 0x978860, wire: 0x9aa2a0, wireDark: 0x59605e, wireLit: 0xc6cecb, post: 0x707876,
    },
  },
  buffer: {
    w: 360, h: 780, seed: 31, patches: 110, tufts: 640, stones: 70,
    trenches: [[300, 0, 70], [330, 296, 360]], craters: [[60, 210, 15], [300, 236, 13], [44, 420, 12], [326, 470, 15], [210, 178, 9], [150, 350, 10], [70, 640, 12]],
    fence: null, hills: [], props: [['hut', 54, 150], ['bags', 316, 160], ['bags', 34, 520], ['bags', 324, 640]],
    c: {
      soil: 0x4a5848, soilDark: 0x3c493c, soilLit: 0x5c6b56, path: 0x47503f, pathDark: 0x3a4335, pathLit: 0x555f4b, hole: 0x262e28, grass: 0x6d8060, grassDark: 0x3c4a38, grassLit: 0x8a9c76,
      stone: 0x6c7672, stoneLit: 0x8a9692, outline: 0x182019, wood: 0x5a4c38, woodDark: 0x3e3428, bag: 0x716a4e, bagLit: 0x857d5e, wire: 0x8f9a98, wireDark: 0x4e5856, wireLit: 0xb8c4c0, post: 0x66706c,
    },
  },
}

// T-147 나아가는 싸움의 연출(battle/advance.ts)
type Dot = readonly [number, number, number, number, 'line' | 'log' | 'logDark' | 'bag' | 'bagDark' | 'bagLit' | 'roof' | 'roofLit' | 'dark' | 'gun' | 'ash'] // [x, y, 폭, 높이, 색]
const postBags = (y: number, n: number, x0: number): Dot[] => Array.from({ length: n }, (_, k): Dot[] => [[x0 + k * 7, y, 8, 6, 'line'], [x0 + 1 + k * 7, y + 1, 6, 4, k % 3 ? 'bag' : 'bagLit'], [x0 + 1 + k * 7, y + 4, 6, 1, 'bagDark']]).flat()
export const ADVANCE_FX = {
  // 초소: 통나무 벽과 지붕, 총안, 앞에 두 겹 모래주머니. 도트 한 칸이 4px(64×64칸)
  post: {
    key: 'foe_post', size: 256, dot: 4,
    c: { line: '#1c1712', log: '#6b5234', logDark: '#4b3823', bag: '#8a7a54', bagDark: '#665a3d', bagLit: '#a29166', roof: '#4d5340', roofLit: '#687056', dark: '#14110d', gun: '#4a5258', ash: '#35302a' } as Record<Dot[4], string>,
    frames: [
      [
        [8, 10, 48, 36, 'line'], [10, 12, 44, 32, 'log'], ...[17, 23, 29, 35, 41].map((y): Dot => [10, y, 44, 1, 'logDark']), [10, 12, 2, 32, 'logDark'], [52, 12, 2, 32, 'logDark'],
        [4, 6, 56, 10, 'line'], [6, 8, 52, 6, 'roof'], [6, 8, 52, 2, 'roofLit'], ...[14, 24, 34, 44].map((x): Dot => [x, 8, 1, 6, 'line']),
        [18, 24, 28, 9, 'line'], [20, 26, 24, 5, 'dark'], [29, 27, 6, 14, 'line'], [30, 28, 4, 12, 'gun'],
        ...postBags(40, 8, 3), ...postBags(45, 8, 6), ...postBags(50, 9, 0),
      ],
      [
        [8, 26, 20, 20, 'line'], [10, 28, 16, 16, 'log'], [10, 33, 16, 1, 'logDark'], [10, 39, 16, 1, 'logDark'], [44, 32, 12, 14, 'line'], [46, 34, 8, 11, 'log'],
        [24, 38, 24, 10, 'ash'], [28, 34, 5, 12, 'line'], [29, 35, 3, 10, 'logDark'], [34, 40, 16, 4, 'line'], [35, 41, 14, 2, 'log'], [14, 42, 14, 5, 'line'], [15, 43, 12, 3, 'roof'],
        ...postBags(45, 3, 3), ...postBags(47, 2, 44), ...postBags(51, 4, 0), ...postBags(51, 3, 40), [30, 50, 8, 4, 'ash'],
      ],
    ] as readonly (readonly Dot[])[],
  },
  // 우리 깃발: 실제 깃발이 아니라 부대 신호기처럼 단순한 색 띠다
  flag: { dx: 34, dy: 40, pole: 178, w: 96, h: 58, strips: 12, sway: 9, waveHz: 0.9, riseSec: 1.1, c: { outline: 0x14201c, pole: 0xc9d2cf, cloth: 0x2f8f72, shade: 0x277b62, band: 0xffe9a8 } },
  step: { hz: 5, lift: 9 },
  heli: { color: 0x04080f, alpha: 0.42, over: 260, ms: 3400, drift: 60, turns: 9, flight: [[330, 0, 1.25], [130, 420, 1], [560, 700, 1.05]] as readonly (readonly [number, number, number])[] },
  sun: {
    key: 'sun_glow', size: 256, w: 1500, from: -320, to: -40, alpha: 0.95, ms: 3200, reach: 1900, sweep: 3, ray: 0xffd890,
    stops: [[0, 'rgba(255,246,214,1)'], [0.14, 'rgba(255,226,150,0.9)'], [0.4, 'rgba(255,176,92,0.38)'], [1, 'rgba(255,150,70,0)']] as readonly (readonly [number, string])[],
    rays: [[-46, 5, 0.1], [-28, 7, 0.13], [-9, 5, 0.12], [8, 8, 0.14], [27, 5, 0.12], [45, 7, 0.1]] as readonly (readonly [number, number, number])[],
  },
}

// bg_hill 그림이 없을 때 코드로 그리는 눈마루 고지(battle/hill.ts). 절반 크기 좌표(360×780). 자리와 크기는 모두 여기 있다
type HillProp = readonly ['pine' | 'rock' | 'bags' | 'tent' | 'crate', number, number, number] // [종류, x, y(바닥), 크기. bags는 자루 수]
type Blob = readonly [number, number, number, number] // [x, y, 가로 반지름, 세로 반지름]
export const HILL = {
  w: 360, h: 780, seed: 7, horizon: 96, floor: 118, stars: 60, drifts: 90, sparkles: 320,
  c: {
    star: 0xcfe0f5, snow: 0x7288a4, shade: 0x5c7190, lit: 0x92a8c0, bright: 0xc3d5e6, path: 0x64799a, print: 0x4b5f7f, outline: 0x1c2636, dark: 0x141b28,
    pine: 0x2c4a4a, pineDark: 0x1d3438, trunk: 0x33291f, rock: 0x4d5868, rockDark: 0x394353, bag: 0x7d7358, bagDark: 0x5b533f, tent: 0x47583f, tentDark: 0x374731,
    lamp: 0xffcf7a, wood: 0x5f4e36, woodDark: 0x43382a, wire: 0x34415a,
  },
  sky: [0x0c1428, 0x101b34, 0x162440, 0x1d2f4e, 0x263b5d],
  ridges: [
    { y: 70, amp: 24, len: 38, phase: 0.6, cap: 8, rock: 0x33476a, snow: 0x5b7497 },
    { y: 88, amp: 18, len: 27, phase: 2.4, cap: 7, rock: 0x2c3d5a, snow: 0x6f89a9 },
    { y: 106, amp: 11, len: 21, phase: 4.1, cap: 6, rock: 0x27354d, snow: 0x869dba },
  ],
  shade: [[60, 210, 60, 14], [300, 260, 66, 16], [70, 400, 56, 18], [310, 450, 60, 16], [50, 620, 60, 20], [320, 660, 56, 18]] as readonly Blob[],
  lit: [[96, 170, 46, 8], [276, 186, 52, 9], [44, 300, 40, 12], [322, 352, 42, 12], [52, 500, 44, 12], [316, 560, 40, 13], [66, 720, 50, 12], [300, 740, 52, 12]] as readonly Blob[],
  tracks: [[166, 14, 0], [196, 18, 1.4], [140, 10, 3]] as readonly (readonly [number, number, number])[],
  wires: [[8, 200, 760], [352, 200, 760]] as readonly (readonly [number, number, number])[],
  props: [
    ['pine', 34, 150, 1], ['pine', 66, 138, 0.8], ['pine', 326, 148, 1.05], ['pine', 292, 136, 0.75], ['pine', 14, 176, 1.1], ['pine', 350, 184, 1.1], ['pine', 104, 132, 0.6], ['pine', 252, 130, 0.6],
    ['rock', 88, 176, 1], ['rock', 270, 188, 1.2], ['rock', 40, 238, 1.3], ['rock', 322, 270, 1.1], ['rock', 300, 232, 0.7], ['rock', 64, 262, 0.7],
    ['bags', 18, 330, 5], ['bags', 288, 340, 5], ['rock', 44, 392, 1.2], ['pine', 338, 420, 1.15], ['rock', 312, 432, 0.8], ['pine', 26, 452, 1.05],
    ['tent', 46, 566, 1], ['tent', 316, 574, 1], ['crate', 78, 584, 1], ['crate', 266, 592, 1], ['bags', 20, 610, 6], ['bags', 276, 618, 6],
    ['pine', 24, 706, 1.2], ['pine', 338, 712, 1.2], ['rock', 76, 716, 1], ['rock', 290, 730, 1.1], ['crate', 44, 756, 1], ['crate', 306, 764, 1],
  ] as readonly HillProp[],
}

// bg_bridge 그림이 없을 때 코드로 그리는 안개천 교량(battle/bridge.ts). 절반 크기 좌표(360×780). 열 하나는 64, 다리는 가운데 세 열(84~276)
type BridgeProp = readonly ['reed' | 'rock' | 'bags' | 'tent' | 'crate' | 'tree', number, number, number]
export const BRIDGE = {
  w: 360, h: 780, seed: 11, far: 104, shore: 418, left: 84, right: 276, ripples: 420, seams: 26, puddles: 9, pebbles: 260, tufts: 150,
  sky: [0x5d6f7e, 0x6a7c89, 0x778893, 0x86959d, 0x94a2a7],
  hills: [{ y: 66, amp: 16, len: 41, phase: 0.4, color: 0x6d808b }, { y: 80, amp: 12, len: 29, phase: 2.1, color: 0x5a6d77 }, { y: 94, amp: 7, len: 19, phase: 4, color: 0x475a61 }],
  c: {
    deep: 0x2c4656, water: 0x37566a, wave: 0x4b7086, glint: 0x86a9b8, foam: 0xa9c3cc, shallow: 0x4d6e78,
    deck: 0x6b7174, deckLit: 0x7d8486, deckDark: 0x565c60, seam: 0x43494d, line: 0xb9b189, rail: 0x8f979a, railDark: 0x3a4146, pier: 0x4c5357,
    mud: 0x515a47, mudDark: 0x424a3b, mudLit: 0x616b52, path: 0x6a6550, pathDark: 0x575341, wet: 0x5d7480, grass: 0x55704a, grassDark: 0x3c5438, pebble: 0x7c8078,
    outline: 0x182126, reed: 0x7c8455, reedDark: 0x515c3c, rock: 0x6a7276, rockDark: 0x4a5257, rockLit: 0x8b9497,
    bag: 0x8d8058, bagDark: 0x675c40, tent: 0x4c5f42, tentDark: 0x384831, wood: 0x6d583c, woodDark: 0x4b3c2a, lamp: 0xffd58a, leaf: 0x3f5a44, leafDark: 0x2c4234, trunk: 0x3a3026,
  },
  cracks: [[120, 190], [236, 262], [152, 330], [208, 150], [250, 372], [104, 286]] as readonly (readonly [number, number])[],
  props: [
    ['tree', 20, 116, 1], ['tree', 50, 110, 0.8], ['tree', 312, 112, 0.9], ['tree', 344, 118, 1.1], ['reed', 68, 122, 1], ['reed', 292, 124, 1],
    ['rock', 30, 196, 1], ['rock', 330, 236, 1.1], ['rock', 46, 312, 0.8], ['rock', 312, 350, 1], ['reed', 16, 262, 1.1], ['reed', 346, 300, 1.1], ['reed', 24, 378, 1], ['reed', 338, 392, 1],
    ['reed', 44, 432, 1.2], ['reed', 74, 438, 0.9], ['reed', 290, 438, 1], ['reed', 320, 432, 1.2], ['rock', 18, 452, 1.2], ['rock', 344, 456, 1.1],
    ['tent', 46, 574, 1], ['tent', 316, 582, 1], ['crate', 78, 590, 1], ['crate', 262, 598, 1], ['bags', 18, 622, 6], ['bags', 276, 630, 6],
    ['tree', 24, 716, 1.3], ['tree', 338, 722, 1.3], ['rock', 84, 728, 0.9], ['crate', 288, 752, 1],
  ] as readonly BridgeProp[],
  // 물안개: 옆으로 천천히 흐르는 띠 [y(판 기준 비율), 높이 비율, 진하기, 한 바퀴 ms]
  mist: { key: 'bridge_mist', size: 256, puffs: 26, bands: [[0.13, 0.12, 0.34, 60000], [0.3, 0.16, 0.2, 85000], [0.46, 0.1, 0.16, 70000]] as readonly (readonly [number, number, number, number])[] },
}
