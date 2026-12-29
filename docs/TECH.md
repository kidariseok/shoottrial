# TECH: 기술 구조 v1.0

> 작성: 2026-10-20, Claude(기획). 원칙은 ponytail(가장 짧게 동작하는 구조)이다. 구현 담당은 이 문서를 수정하지 않는다.
> v1.0: 토스 미니앱 → **구글 플레이(Capacitor 안드로이드)**로 바꿨다. 이전 판은 `docs/_archive/qrf-TECH.md`.

## 1. 스택

| 항목 | 선택 | 상태 |
|---|---|---|
| 언어·번들러 | TypeScript + Vite | 확정 |
| 게임 엔진 | **Phaser 4.2.1**(버전 고정) | 확정. 인터넷 예제는 대부분 Phaser 3다. 낯선 API는 `node_modules/phaser/types`에서 확인한다 |
| 앱 포장 | **Capacitor**(안드로이드 먼저, iOS는 M5+) | 버전은 H-101에서 최신 안정판을 확인해 고정한다 |
| 광고 | Capacitor용 AdMob 플러그인(후보: `@capacitor-community/admob`) | ❓ R-101에서 패키지·버전·테스트 광고 ID 확인 |
| 저장 | `@capacitor/preferences`(브라우저에서는 `localStorage` 폴백) | ❓ R-101 |
| 백버튼·생명주기 | `@capacitor/app`(`backButton`, `appStateChange`) | ❓ R-101에서 이벤트 이름 확인 |
| 테스트 | Vitest | 순수 함수(`rules.ts`)·세이브·광고 흐름만 테스트한다 |
| 메뉴 UI | **순수 DOM + CSS**(React 없음) | Safe Area를 CSS로 처리하고, 한글이 선명하다 |
| 폰트 | Pretendard 또는 A-101에서 정한 OFL 폰트 | A-101 |

**❓ 항목은 R-101 결과(`docs/research/play-launch.md`)로 확인하기 전에 코드로 쓰지 않는다.**

## 2. 폴더 구조와 레인 소유

이 구조 밖에 파일을 만들려면 티켓 허가가 필요하다. **레인**은 `docs/ROADMAP.md` §3이다(A = Claude 코어 전투, B = Antigravity 플랫폼·UI).

```
shoottrial/
├─ index.html              # B  #game(캔버스) + #ui(DOM 오버레이) + Safe Area CSS 변수
├─ capacitor.config.ts     # B
├─ package.json            # B  scripts: dev, build, test, typecheck, verify, assets:check
├─ android/                # B  Capacitor가 만든 안드로이드 프로젝트
├─ src/
│  ├─ main.ts              # B  부팅: platform.init() → save.load() → ui.show('lobby')
│  ├─ platform.ts          # B  ★ Capacitor 플러그인을 import하는 유일한 파일
│  ├─ save.ts              # B  세이브 load/save (§5)
│  ├─ audio.ts             # B  BGM/SFX, 백그라운드·광고 중 정지 (§6)
│  ├─ ads.ts               # B  보상형 광고 (§7)
│  ├─ assets.ts            # B  에셋 키 표 + 없는 키는 단색 플레이스홀더 (ART.md §4)
│  ├─ debug.ts             # B  URL 파라미터 해석 (§9)
│  ├─ ui/
│  │  ├─ screens.ts        # B  DOM 화면·HUD·상점·모달. A가 부르는 함수는 §8에 고정
│  │  ├─ lobby.ts          # B  첫 실행·브리핑·생활관 패널(도감·기록·설정·크레딧)
│  │  ├─ walk.ts           # B  걸어 다니는 생활관 Phaser 씬(T-109): 조이스틱·구역·충돌·동료
│  │  └─ style.css         # B
│  ├─ data.ts              # A  모든 수치 표(카드·적·경제·시너지). GDD §5·§6과 1:1
│  ├─ stages.ts            # A  웨이브 표 (GDD §5.7)
│  ├─ rules.ts             # A  순수 함수: 합성·시너지 집계·이자·피해·밀어내기·상점 추첨·웨이브 스케일
│  └─ battle/
│     ├─ BattleScene.ts    # A  단계 전환(준비·전투·정산), 일시정지, 2배속
│     ├─ board.ts          # A  칸 좌표, 드래그·보정·합성, 대기석, 지뢰 구역
│     ├─ units.ts          # A  아군 행동(카드별 switch)
│     ├─ enemies.ts        # A  적 행동(종류별 switch) + 보스
│     ├─ gas.ts            # A  화학탄 예고·가스 칸·제독(M3)
│     └─ fx.ts             # A  섬광·흔들림·파티클·팝업
├─ tests/                  # A  rules.test.ts · (B) save.test.ts · ads.test.ts
├─ public/assets/          # D→B  ART.md §4 에셋 계약 표의 파일만
├─ art/                    # D  LEDGER.json(에셋 장부), source/(AI 원본, 빌드 제외)
├─ scripts/
│  ├─ harness/             # 기획 전용(읽기 전용)
│  └─ assets-check.mjs     # B  장부·계약·파일 대조 (H-102)
└─ docs/
```

### 2.1 일부러 만들지 않는 것

| 흔한 설계 | 대신 | 다시 고려할 조건 |
|---|---|---|
| `GameStateMachine` 클래스 | `BattleScene`의 `phase` 변수 하나(`'prep' \| 'fight' \| 'settle'`) + `switch` | 단계가 5개를 넘으면 |
| `ObjectPool<T>` | Phaser `Group({ maxSize })` + `get()` | 없음 |
| ECS·컴포넌트 클래스 | 카드·적은 **데이터 행 + 종류별 `switch`** | 카드가 20종을 넘고 switch가 300줄을 넘으면 |
| 2D 충돌 시스템 | **열 단위 1D 판정**(같은 열 배열에서 y 비교) | 없음(차선 게임이다) |
| 길찾기 | 직선 하강. 군견의 열 변경은 한 번 옆으로 이동하는 트윈 | 없음 |
| `AdManager`·`SaveService` 클래스 | 모듈 함수 | 없음 |
| 이벤트 버스 | 직접 함수 호출(§8) | 없음 |

## 3. 화면·좌표

| 항목 | 내용 |
|---|---|
| 방향 | **세로 고정**(`AndroidManifest`의 `screenOrientation="portrait"`) |
| 논리 해상도 | **720×1280**. 화면이 더 길면 위아래 배경을 최대 720×1560까지 보여준다. Phaser `Scale.FIT`. A-101에서 아트 결이 정해지면 재확인한다 |
| 칸 | 128×128. 판 구역 좌표는 GDD §3의 표를 `data.ts`의 `LAYOUT` 상수 하나로 둔다 |
| Safe Area | CSS `env(safe-area-inset-*)` → CSS 변수 `--sa-*`. 캔버스 HUD는 `platform.safeRect()` 안에 둔다. 안드로이드 15+ edge-to-edge에서 값이 오는지 ❓ T-101 실측 |
| `?safe=1` | Safe Area 경계를 초록 선으로 그린다. 화면 티켓의 스크린샷에 포함한다 |

## 4. 플랫폼 사실 표

✅ = 공식 문서로 확인, ❓ = R-101에서 확인. **❓는 확인 전에 코드로 쓰지 않는다.**

| 항목 | 상태 | 내용 |
|---|---|---|
| 개인 개발자 계정은 프로덕션 전 비공개 테스트(테스터 12명 × 14일) | ❓ | 2023-11 이후 만든 개인 계정에 적용된다고 알려져 있다. 현재 조건을 R-101에서 확인한다 |
| 타깃 API 레벨 요구 | ❓ | R-101 |
| AAB + Play 앱 서명 | ❓ | R-101 |
| 등급(IARC 설문)으로 한국 등급 대체 여부 | ❓ | R-101. 이전 조사(`docs/_archive/tickets/R-002-launch-legal.md`)도 참고 |
| 게임제작업·배급업 등록 필요 여부(개인, 무료 + 광고) | ❓ | R-101 |
| 데이터 보안 양식, 개인정보처리방침 URL, 광고 포함 표시 | ❓ | R-101 |
| 전쟁·실제 국가가 등장하는 게임 콘텐츠 정책 | ❓ | R-101(GDD §2.3) |
| AdMob 보상형 광고 이벤트 이름, 테스트 광고 ID | ❓ | R-101 |
| 백버튼 이벤트, 앱 백그라운드·복귀 이벤트 | ❓ | R-101 |

### 4.1 시작 화면 (2026-12-30, 시뮬레이터와 가상 폰에서 확인)

- **아이폰은 시작 화면 그림이 25MB(가로×세로×4)를 넘으면 그리지 않고 검은 화면을 띄운다.** Capacitor가 기본으로 넣는 2732×2732가 여기에 걸려, 2026-12-30까지는 기본 그림도 나오지 않았다. 지금은 2048×2048 한 장(`LaunchFace.imageset`)이다. 오류는 시뮬레이터에서 `log show --predicate 'process == "splashboardd"'`로만 보인다.
- 덮어 깔 때 시스템(`splashboardd`)이 옛 앱의 그림 목록을 붙들고 있으면 얼굴 없이 바탕색만 저장되고, 껐다 켜도 그대로다. 껐다 켠 **다음 다시 깔면** 나온다. 폰에 깔기 전에 `devicectl device info processes`로 그 프로그램이 없는지 본다.
- `capacitor.config.ts`의 `backgroundColor`를 정하지 않으면 웹뷰가 흰색이라 시작 화면과 게임 사이에 흰 화면이 낀다. `index.html`의 바탕색, 시작 화면 가장자리 색과 셋을 같게 둔다.
- 안드로이드는 테마의 `windowSplashScreenBackground`와 `windowSplashScreenAnimatedIcon`(288dp, 내용은 지름 192dp 동그라미 안)을 쓴다. 정하지 않으면 기본 로봇 그림이 나온다.

## 5. 세이브

```ts
// save.ts가 다루는 모양 (구현은 B 레인)
type Save = {
  v: 1
  name: string                 // 신병 이름
  unlocked: string[]           // 해금된 카드 id
  bestWave: number
  runs: number
  firstRun: boolean            // 이름 화면을 띄울지에만 쓴다
  // v2에서 더한 선택 필드. 없는 예전 저장도 그대로 읽는다
  squad?: string[]             // 지난 출전 편성
  seen?: string[]              // 안내를 실제로 띄운 적 종류
  met?: string[]               // 소개한 병사
  training?: Training          // 훈련을 권했는지·건너뛰었는지·끝냈는지. 없으면 아직 권하지 않았다
  wins?: number                // 10웨이브를 막아 낸 횟수
  bestLines?: number           // 이긴 판에서 남긴 저지선의 최고치
  wonWith?: string[]           // 이긴 판에 데려간 병과
  // 전역까지의 성장(V2-DESIGN §6.9). 직접 읽지 말고 career.ts의 함수로 읽는다
  held?: number[]              // 전선마다 막아 낸 웨이브의 최고치. 없으면 bestWave·wins에서 계산
  front?: number; merit?: number; levels?: Record<string, number>   // 고른 전선, 유공, 병과 레벨
  medals?: Record<string, number>; badge?: string                   // 받은 훈장 → 받은 날의 남은 날수, 호칭으로 단 훈장
  elites?: string[]; elite?: string                                 // 증명한 정예, 이번에 데려갈 정예('' = 두고 간다)
  owned?: string[]; locker?: Record<string, string>; heard?: string[]; discharged?: number; dischargedAt?: number // 관물대 물건, 자리, 들은 이야기, 전역 횟수, 처음 전역한 때(ms)
  settings: { bgm: boolean; sfx: boolean; haptic: boolean; dmgNumbers: boolean }
}
```

- 키는 `d2_save_v1` 하나이고 값은 `JSON.stringify`다.
- **저장 위치(2026-10-23, 06-02)**: 해금·최고 기록·판 수·신병 이름은 `save.ts`(`d2_save_v1`, Capacitor Preferences)에 둔다. 예전 `localStorage` `d2_unlocked`는 전투가 처음 열릴 때 한 번 합쳐 옮기고 지운다. `d2_playlog`(판 기록, GDD §11)는 측정용이라 `src/battle/persist.ts`가 localStorage에 그대로 쓴다.
- 저장 시점은 판 종료, 해금, 설정 변경, 이름 입력, 편성 확정(출전할 때), 훈련을 권한 때와 끝내거나 건너뛴 때, 적 안내와 병사 소개를 띄운 때다. **전투의 진행 상태(배치·보급·웨이브)는 저장하지 않는다.**
- **이긴 기록은 결과 화면이 아니라 이긴 순간에 저장한다**(`BattleScene.finish` → `recordWin`). `wins`가 없는 예전 저장은 읽을 때 `d2_playlog`의 이긴 판으로 채운다(`fillWins`).
- 판이 끝나면 `recordHeld` → `proveElite` → `recordWin` → `awardMedals` 순서로 고쳐 한 번에 적는다(`BattleScene.finish`). 막아 낸 웨이브를 최고 웨이브보다 먼저 적어야 남은 날이 줄어든다.
- 일부만 바꿀 때는 `patchSave((s) => …)`를 쓴다. 저장은 한 줄로 서서 차례로 되고, 아직 끝나지 않은 `patchSave`의 변경은 그 사이에 부른 `save()`에도 얹힌다(`tests/save-queue.test.ts`).
- 파싱에 실패하면 기본값 + `log('save_corrupt')`. 앱이 멈추면 안 된다.
- `v`가 바뀌면 `migrate(old)` 함수 하나를 추가한다(그때 만든다).

## 6. 오디오

- 사용자 설정(`bgm`, `sfx`)과 시스템 정지 플래그(`hidden`, `ad`)를 OR로 합쳐 음소거를 정한다.
- 정지 트리거: 앱 백그라운드(`platform.onPause`), 광고 show 직전
- 재개는 앱이 돌아오고 광고가 끝났을 때만 한다. 그 뒤 첫 `pointerdown`에서 `sound.context.resume()`를 한 번 더 부른다.
- 효과음은 동시에 8개까지만 재생한다.
- **아이폰 앱에서 `fetch`로 받은 소리 파일은 `status`가 0이고 `ok`가 거짓이다.** 내용은 온전하다(Capacitor 8.5.3 `WebViewAssetHandler.swift`가 소리·영상 확장자에만 HTTP 상태를 붙이지 않는다. iOS 27.2 시뮬레이터에서 확인). `res.ok`만 보지 말고 `audio.ts`의 `arrived()`를 쓴다.
- Web Audio만 쓰는 화면은 iOS에서 주변음(Ambient)으로 분류되어 **무음 모드에서 꺼진다**(WebKit `MediaSessionManagerCocoa.mm`). `navigator.audioSession.type = 'playback'`이면 재생(Playback) 분류로 바뀌는 것을 시뮬레이터에서 확인했다. 지금은 쓰지 않는다.

## 7. 보상형 광고 흐름

```
preload() ─▶ loaded=true
show(slot):
  if !loaded → 즉시 false(버튼은 애초에 비활성)
  audio.mute('ad') → 플러그인 show
  보상 이벤트 → earned=true (이 시점에는 보상하지 않는다)
  닫힘/실패 이벤트 → audio.unmute('ad') → earned면 보상 1회 → preload() 다시
```

- **닫힘만으로는 보상하지 않는다.** 보상은 한 번만 준다(중복 방지 플래그).
- 개발·테스트 빌드는 테스트 광고 ID를, 출시 빌드만 운영 ID를 환경변수(`VITE_ADMOB_*`)로 넣는다.
- 슬롯은 GDD §10의 4개다: `revive`, `reroll`, `supply`, `unlock`.

## 8. 레인 A·B 경계 (고정 시그니처)

`src/battle/`(A)은 DOM을 직접 만지지 않는다. `src/ui/screens.ts`(B)의 아래 함수만 부른다. H-101이 이 시그니처의 빈 구현을 만들고, B가 채운다. **시그니처를 바꾸려면 A가 이 표를 먼저 고친다.**

```ts
export type Phase = 'prep' | 'fight' | 'settle'
export type Hud = { wave: number; waves: number; defcon: 2 | 1; supply: number; lines: boolean[]; phase: Phase; prepLeft: number; speed: 1 | 2; synergies: { card: string; count: number; on: boolean }[]; support?: number }  // lines: 열마다 저지선이 남았는가, support: 남은 포병대 지원 횟수(GDD §5.8). v2에서 더한 선택 필드는 src/ui/screens.ts가 기준이다
export type Offer = { card: string; cost: number } | null

export function hud(h: Hud): void                                              // 매 프레임이 아니라 값이 바뀔 때만
export function shop(open: boolean, offers: Offer[], supply: number, onBuy: (i: number) => void, onReroll: () => void, onGo: () => void): void
export function cardInfo(card: string | null, rank?: number): void            // null이면 닫기
export type CardDetail = { name?: string; spec?: 'A' | 'B'; rows?: [string, string][] }
export function cardInfoDetail(card: string | null, rank?: number, detail?: CardDetail): void
export function chooseSpecialty(request: { card: string; rank: number; name?: string } | null, onPick?: (spec: 'A' | 'B') => void): void
export function banner(text: string, kind: 'flag' | 'defcon' | 'info'): void
export function result(r: { win: boolean; wave: number; kills: number; unlocked?: string; gaveUp?: boolean }, onAgain: () => void, onLobby: () => void): void
export function askRevive(onYes: () => void, onNo: () => void): void

// 전투 제어: BattleScene이 시작할 때 bindBattle(ctl), 끝날 때 bindBattle(null)을 부른다.
// HUD의 일시정지·2배속 버튼, 일시정지 모달(계속·포기), 전투 중 뒤로가기, 광고 보상 버튼은 B가 그리고 이 함수들을 부른다.
export type BattleCtl = {
  pause(): void
  resume(): void
  setSpeed(s: 1 | 2): void
  quit(): void          // 포기 → A가 결과 화면(result)으로 간다
  adReroll(): void      // 광고를 끝까지 본 뒤 B가 부른다. A가 무료 리롤 1회를 적용한다
  adSupply(): void      // 광고를 끝까지 본 뒤 B가 부른다. A가 보급 +5를 적용한다
  fireSupport?(): void  // M3(선택, Phase 5부터 A가 넘긴다): HUD "포병대 지원" 버튼. A가 열 고르기를 시작한다(전투 단계·남은 횟수 > 0일 때만 동작)
}
export function bindBattle(ctl: BattleCtl | null): void
export function lobby(): void  // M3: A가 결과 화면 "생활관"에서 battle 씬을 멈춘 뒤 부른다. B가 로비를 그리고, 전투 투입하면 B가 battle 씬을 다시 시작한다(T-105)
```

v2에서 더한 것(2026-12-25 기준, **정확한 모양은 `src/ui/screens.ts`가 기준이다**)

| 이름 | 쓰임 |
|---|---|
| `Hud`의 `command`·`focusCooldown`·`grenadeCost`·`coverCost`·`buildCost`·`aiming`·`orders`·`branches` | 지휘력과 명령, 작전 카드, 켜진 병과 연계 |
| `Hud.bosses` | 살아 있는 장갑차마다 `{ col, hp, maxHp }`. 없으면 `boss` 하나로 그린다 |
| `Hud.training` | 훈련 중이면 웨이브 대신 `{ no, of }`를 보여 준다 |
| `BattleCtl`의 `grenade`·`takeCover`·`buildCover`·`skip` | 명령 버튼과 훈련 건너뛰기. 없으면 버튼을 그리지 않는다 |
| `chooseOrder(offers, onPick)` | 작전 카드 고르기. `OrderOffer.now`는 지금 편성에 얼마나 듣는지 |
| `coach(step)`, `trainingEnd(onClose)` | 말풍선(첫 판·훈련)과 훈련 마무리 화면 |
| `soldierCard(card, opts)` | 병사 소개 카드. 첫 구매·도감·편성·상점 `i`가 함께 쓴다 |
| `enemyGuide(items, onClose)` | 처음 만나는 적 안내 |
| `result`의 `ace` | 가장 많이 막은 병사 |

- 대기석·판매 칸·배치 구역·지뢰 토큰은 **캔버스(A)**다. 드래그가 한 좌표계 안에서 끝나야 하기 때문이다.
- HUD 버튼·모달·상점 패널은 **DOM(B)**이다. 전투로 가는 입력은 `onBuy`·`onReroll`·`onGo` 콜백과 `bindBattle`의 `ctl`뿐이다.
- 상점 카드를 누르면 `onBuy(i)` → A가 보급을 차감하고 대기석에 넣는다.
- 전투 중 안드로이드 뒤로가기 → B가 `ctl.pause()` 후 일시정지 모달을 띄운다(로비에서는 종료 확인 모달).
- A는 해금·최고 기록 저장에 B의 `save.ts`(`load()`/`save()`)를 import해 쓴다(06-02부터). `?scene=log`는 B의 `main.ts`가 `battle` 씬으로 시작하고, A가 그 안에서 기록 화면을 그린다.
- **M4(2026-10-23)**: A는 전투 소리를 위해 B의 `audio.ts`에서 `playSfx(key)`·`playBgm(key | null)`만 import해 부른다(T-106이 제공). 생활관 배경음·버튼 클릭음은 B가 한다.
- **M3 변경(2026-10-22)**: `Hud.support`와 `BattleCtl.fireSupport()`를 더했다. B는 전투 단계이고 `support > 0`일 때만 버튼을 켠다(T-104).
- **T-112(2026-10-25 사용자 승인)**: 기존 `cardInfo`2인자 호출을 유지하고 `cardInfoDetail`로 인물·특기·실제 계산 수치 행을 전달한다. 수치는 A의 순수 계산에서 만들고 DOM은 표시만 한다.
- **T-116(2026-10-27 사용자 승인)**: `result`의 선택적 `gaveUp`은 자발적 포기 표시용이다. 생략한 기존 호출은 승리/패배 표시를 유지하며, 판 기록·해금 계산에는 관여하지 않는다.
- `chooseSpecialty`는 준비/전투 중 합성 직후 호출한다. 선택 중 게임시간·구매·드래그·전투 투입을 잠그며, 전투 중에도 잠시 멈춰 즉시 고른다. null·씬 종료·unbind는 콜백을 폐기한다. 한 번 선택한 콜백은 다시 실행하지 않는다. 뒤로가기로 일시정지 후 계속하면 선택으로 돌아간다.
- 광고 슬롯 중 `revive`는 `askRevive`, `unlock`은 로비(B)가 처리한다. `reroll`·`supply`만 `ctl`을 거친다.

## 9. 디버그 URL

| 파라미터 | 효과 | 담당 |
|---|---|---|
| `?scene=battle` | 로비를 건너뛰고 전투를 바로 연다 | B(H-101) |
| `?motion=0` | T-111 몸 모션 연결을 끄고 이전 동작과 비교한다(기본 켜짐) | A·B(T-111) |
| `?fx=low` / `?fx=high` | `low`: 저사양(파티클 절반·상한 200, 가산 빛·고리·탄 궤적·가스 연기·데미지 숫자 생략). `high`: 폰에서도 전체 연출. **기본은 폰(아이폰·안드로이드 브라우저)이면 low로 시작**하고, 그 밖에서도 전투 중 프레임 속도가 2초 이상 40fps 아래면 자동으로 low가 된다(세션 동안 유지) | A(2026-10-30 렉 완화) |
| `?scene=gallery` | 모든 에셋 키를 격자로 표시 | B(H-101) |
| `?scene=walk` | 첫 실행·브리핑을 건너뛰고 걷는 생활관을 바로 연다 | B(T-109) |
| `?zones=1` | 걷는 생활관의 구역 반경·충돌 사각형을 선으로 그린다 | B(T-109) |
| `?wave=5` | 지정 웨이브부터 시작 | A |
| `?unlock=all` | 모든 카드 해금 | B |
| `?supply=99` | 시작 보급 | A |
| `?deck=rifle:4,sniper:2` | 시작할 때 대기석에 카드 지급 | A |
| `?god=1` | 위병소 무적 | A |
| `?seed=42` | 난수 고정 | B(H-101이 `debug.seed`로 제공) |
| `?speed=2` | 2배속으로 시작 | A |
| `?scene=log` | 로컬 판 기록(`d2_playlog`)의 카드별 구매율·평균 시간(GDD §11) | A |
| `?fps=1` | FPS·활성 오브젝트 수 | B |
| `?safe=1` | Safe Area 표시 | B |
| `?guide=1` | 처음 만나는 적 안내를 이미 본 적도 다시 띄운다(`&wave=6&unlock=all`처럼 새 적이 나오는 웨이브와 함께) | A(T-136) |
| `?support=9` | 포병대 지원 횟수를 정해 시작한다. 웨이브마다 채우지 않는다 | A |
| `?rank=4` / `?spec=A` | `?deck=`로 주는 카드의 계급(1 이등병~4 병장)과 특기 | A |
| `?training=1` / `&step=5` | `?scene=battle`과 함께: 훈련을 연다. `step`은 1~10단계 | A(T-138) |
| `?coach=1` / `?coach=0` | 첫 판 말풍선을 늘 켠다 / 말풍선·훈련·병사 소개를 끈다 | A(T-130) |
| `?orders=ap,he` | 작전 카드를 가진 채 시작 | A(T-130) |
| `?squad=rifle,mg` | 저장된 편성 대신 이 편성으로 시작(저장은 바뀌지 않는다) | B(T-134) |
| `?uiStep=squad` / `?uiStep=card:mortar` | `?scene=walk&unlock=all`과 함께: 편성 화면 / 그 병사의 소개 카드 | B(T-134·T-138) |
| `?uiStep=locker` / `codex` / `px` / `board` / `map` | `?scene=walk`와 함께: 내 관물대·도감·PX·게시판·전선 지도 | B(T-142·T-143) |
| `?held=10,3` | 전선마다 막아 낸 웨이브를 정해 연다. 값마다 따로 저장하므로 보통 기록은 바뀌지 않는다 | 총괄(6차) |
| `?front=hill\|bridge\|fence\|buffer` | 그 전선에서 싸운다(열리지 않았어도) | A(T-141) |
| `?elite=commando\|shingung\|k9\|ugv\|heli` / `?elite=none` | 저장과 상관없이 그 정예를 데려간다 / 데려가지 않는다 | A(T-144) |
| `?level=3` | 모든 병과를 그 레벨로 본다 | A(T-144) |
| `?scene=ui&uiStep=medals` | 화면 견본. 결과 화면은 `end-first`·`end-lose`·`end-clean`·`end-quit`·`end-again`·`end-none`·`end-hill`, 지도는 `map`·`map-start`·`map-far` | B(T-143) |
| `?scene=lobby&brief=1` | 브리핑을 바로 연다 | B |
| `?scene=sound` | 모든 소리를 하나씩 듣는다 | B(T-135) |

새 기능을 만들면 볼 수 있는 파라미터를 함께 추가하고 이 표가 아니라 **티켓**에 적는다. 게이트 때 Claude가 이 표로 옮긴다.

## 10. 검증 명령

| 명령 | 내용 |
|---|---|
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | `vitest run` |
| `npm run build` | `vite build` |
| `npm run assets:check` | 에셋 계약·장부 대조(H-102 이후) |
| **`npm run verify`** | 위를 순서대로 실행. **Stop 훅이 작업 종료 전에 자동으로 실행한다** |
| `npx cap sync android && npx cap run android` | 실기기 실행(T-101 이후). verify에는 넣지 않는다 |

**성능 예산**(M4에서 실측)

| 항목 | 목표 |
|---|---|
| AAB 크기 | 40MB 이하 |
| 첫 화면 | 3초 안 |
| 프레임 | 저가 안드로이드에서 적 40 + 아군 15일 때 평균 55fps 이상 |
| 메모리 | 5판 연속 후 JS 힙 증가 5MB 이하 |

## 11. 금지 목록 (요약은 AGENTS.md)

| 금지 | 대신 |
|---|---|
| React·Vue·Svelte, 상태관리 라이브러리, ECS | DOM + 모듈 변수 |
| `*Manager`·`*Service` 클래스 | 모듈 함수 |
| 직접 만든 풀·상태 머신 클래스 | Phaser Group / `phase` 변수 |
| 하드코딩 수치 | `data.ts`·`stages.ts` |
| 새 npm 패키지 | 티켓 `## 허용 의존성`에 있을 때만 |
| `platform.ts` 밖에서 `@capacitor/*` import | `platform.ts` 함수 |
| 매 프레임 플러그인 호출, 매 프레임 `ui.hud()` | 값이 바뀔 때 1회 |
| `eval`, `new Function`, 원격 스크립트 | — |

## 12. 자동 저장과 브랜치 (공용 컴퓨터 + Orca 병렬)

작업하던 컴퓨터에서 앱을 지워도 진행이 남도록, **저장은 사람이나 에이전트의 기억이 아니라 훅이 한다.**

| 언제 | 무엇이 | 하는 일 |
|---|---|---|
| 에이전트가 턴을 끝낼 때마다 | `stop-gate.mjs` → `autosave.mjs` | 바뀐 파일 전부 커밋 → **지금 브랜치로 push**(`origin HEAD:<브랜치>`) |
| 작업 중 5분마다 | `post-tool.mjs` → `autosave.mjs` | 같음 |
| 티켓 마무리 | `/finish-ticket` | 완료 커밋 + push + **main으로 가는 PR 생성** |
| 사람이 원할 때 | `node scripts/harness/autosave.mjs` | 즉시 저장 |

- **티켓 1개 = 브랜치 1개 = Orca 워크트리 1개**다. 브랜치 이름은 Orca가 정한 것을 그대로 쓰고, 티켓 `## 진행 기록`의 `브랜치:` 줄에 적는다.
- main에는 PR로만 들어간다. 병합은 사용자(또는 게이트 때 Claude)가 한다.
- detached HEAD에서는 push하지 않고 `.harness/push-failed`에 이유를 남긴다.
- 재설치 후에는 `git fetch` → 티켓 진행 기록의 `브랜치:`로 `git switch <브랜치>` → `/start-ticket <ID>`(`docs/SETUP.md` §4).
- 비밀값(`.env*`, 키스토어)은 `.gitignore`에 있어 올라가지 않는다. 저장소는 **PUBLIC**이다.
