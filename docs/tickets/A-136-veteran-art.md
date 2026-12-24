# A-136 병장 12종 그림

상태: 완료(2026-12-24 `kidariseok/v2-battle`에 합침)
담당: Codex gpt-6.3-astra

## 목표

아군 12종이 병장이 되면 장비와 총이 바뀐 새 그림으로 보인다. 같은 사람이 더 노련해진 모습이고, 검은 실루엣만 봐도 이등병과 구분된다.

## 선행

- A-130, A-133 (합쳐짐)

## 소유 경로

- `public/assets/` 그림과 `index.json`만 (m4a·`audio-credits.json` 제외)
- `art/LEDGER.json`
- `art/source/`
- `art/inbox/`
- `src/assets.ts`
- `scripts/assets.mjs`
- `scripts/assets-check.mjs`
- `tests/assets*.test.ts`
- `docs/shots/A-136-*`
- `docs/tickets/A-136-veteran-art.md`

## 허용 의존성

- 없음

## 참고 문서

- `AGENTS.md`(콘텐츠 원칙), `docs/V2-DESIGN.md` §6.6·§9·§10의 3차 약속, `docs/ART.md`
- `docs/tickets/A-133-gate-art.md`와 `A-130-v2-art.md`: 지난번 지시문과 처리 방법. **같은 방식으로 한다**

## 할 일

1. 보직마다 한 장(12자세 이내)을 만들어 `ally_<카드>_vet_idle`(2장)·`_attack`(3장)·`_hit`(1장)·`_down`(1장)·`_promote`(4장)를 뽑는다. 크기와 발 위치는 지금 `ally_<카드>_*`와 같다. 카드와 아이콘은 만들지 않는다.
2. 계약(`src/assets.ts`)과 검사 도구에 새 키를 넣는다. 기존 키의 결과가 달라지면 안 된다.
3. 순서: 소총수 → 저격수 → 기관총사수 → 박격포병 → 대전차병 → 제설병 → 나머지 6종. 첫 장(소총수)을 처리해 게임 크기에서 확인한 뒤 나머지를 진행한다.

| 카드 | 병장의 모습 (지금 그림의 같은 사람) |
|---|---|
| rifle 소총수 | 조준경과 손잡이가 달린 신형 소총, 두툼한 방탄조끼, 철모 위 야간 투시 장비 |
| sniper 저격수 | 풀잎 위장망을 어깨에 두름, 더 길고 묵직한 저격총과 큰 조준경 |
| mg 기관총사수 | 더 굵은 신형 기관총과 큰 탄통, 넓은 방탄 어깨 |
| mortar 박격포병 | 더 크고 굵은 박격포, 등에 포탄 가방 |
| antitank 대전차병 | 어깨에 얹는 크고 네모난 대전차 미사일 발사관과 조준 장치(현궁 계열의 공개된 겉모습 수준) |
| blower 제설병 | 등에 멘 대형 송풍기와 굵은 관, 방한 장비 |
| cook 취사병 | 커다란 보온 국통을 등에 메고 큰 국자를 듦 |
| miner 지뢰설치병 | 긴 탐지기와 등에 멘 상자 묶음 |
| chem 화학병 | 온몸을 덮는 보호복과 큰 제독 분무기 |
| medic 의무병 | 큰 의무 배낭과 접이식 들것. 표식은 지금 의무병 그림과 같은 것만 쓴다(붉은 십자 금지) |
| signal 통신병 | 긴 안테나 두 개가 솟은 큰 무전 배낭 |
| engineer 공병 | 두꺼운 보호 장구, 큰 야전삽과 모래주머니 지게 |

지킬 것

- **생성은 성공·거절·다시 그리기를 모두 합쳐 18번까지다**(사용자 승인). Codex 내장 이미지 생성으로만 만든다. 다른 서비스로 바꾸지 않는다. 막히거나 한도 안내가 뜨면 우회하지 말고 보고한다.
- 안전 검사에서 거절되면 단어만 바꾸지 말고 그림 내용을 덜 폭력적으로 바꾼다. 무엇을 그리는지 숨기지 않는다. 같은 보직이 두 번 거절되면 그 보직은 남겨 두고 다음으로 간다. 거절 안내의 요청 번호는 어디에도 적지 않는다.
- 아군 공통: 지금 그림과 같은 위장복 색·철모·주황 완장·비율, 뒤에서 본 3/4 시점. 총구는 화면 위쪽을 향한다. 쏘는 순간·불빛·연기는 그리지 않는다(코드가 그린다).
- 실제 부대 마크, 제조사 로고, 글자, 숫자, 국기, 실제 계급장, 피, 고통 표현을 넣지 않는다. 배경 자홍색을 빼므로 인물에 분홍·보라를 쓰지 않는다. 계급 작대기는 코드가 그린다.
- 참고 그림: `public/assets/ally_<카드>_*.png`, `card_<카드>.png`. 큰 원본은 `/Users/jinseokoh/orca/workspaces/shoottrial/moonfish/art/ref/`와 `/Users/jinseokoh/orca/workspaces/shoottrial/a133-gate-art/art/source/_a133/`에 있다(읽기만 한다).
- 원본 PNG는 git에 올라가지 않는 `art/source/_a136/`에 둔다. 저장소가 공개다.
- `src/battle/`은 고치지 않는다.

## 검증 명령

- `npm run verify`, `git status --short`

## 완료 조건

- [x] 60키(12종 × 5)와 장부 갱신. 못 만든 보직은 빈칸으로 두고 적었다
- [x] 생성 횟수, 버린 그림, 지시문을 진행 기록에 적었다
- [x] `docs/shots/A-136-*.png`: 보직마다 지금 그림과 병장을 나란히 놓은 비교, 검은 실루엣 비교, 게임 크기 비교

## 질문

없음. 2026-12-24 사용자가 계획과 생성 횟수를 승인했다.

## 진행 기록

- 브랜치: kidariseok/a-136
- 기준 커밋: a6a3f05cf32c
- 세션 시작 2026-12-24 19:30 KST, Codex gpt-6.3-astra
- [x] npm ci 및 npm run verify 통과(530개, 137키, 빌드 성공).

### 작업 계획

1. src/assets.ts와 tests/assets.test.ts에서 병장 계약과 검사 범위를 확인하고 소총수 원본을 art/source/_a136에 보관한다.
2. 기존 처리 도구로 public/assets와 art/LEDGER.json을 갱신하고 docs/shots에서 소총수 게임 크기를 먼저 확인한다.
3. 표 순서로 나머지 보직을 처리하고 비교·실루엣·게임 크기를 기록한다.
4. http://localhost:5186/?scene=gallery 및 npm run verify, git status --short로 확인한다. 전투 연결은 T-137 담당이다.

### 생성 지시문

각 보직의 ally_<카드>_idle과 card_<카드>를 참조했다. 아래 두 문단 사이에 각 보직의 영문 요청을 넣었다. 기본 사용 순서는 1·2 / 3·4·5 / 6 / 8 / 9~12이며 7번째 앉는 중간 자세는 제외한다.

Same character as attached reference, promoted veteran of fictional allied army in our original mobile game. Match chibi pixel art, chunky square pixels, dark navy outline, upper left cel lighting, large head short legs, olive green digital camouflage, round camo helmet, orange armband, gloves and boots. Adult. Strict 3/4 overhead BACK VIEW facing UP away from viewer, only back of helmet visible. No firing, flashes, smoke, effects, injuries, pain, shadows, lettering, numbers, badges, logos, flags, insignia, pink or purple on figure. Solid flat magenta #ff00ff background.
Landscape 3:2 sprite sheet STRICT FOUR columns THREE rows, exactly twelve full body sprites identical scale, one centered per cell wide empty margins all around including gear. No grid lines.


Row 1: at rest, subtle breathing variation, starts action, peak action.
Row 2: action recovery, step back with one arm out to balance, sit down, seated quietly head bowed.
Row 3: standing at attention, raise right hand, salute at helmet, lower right hand. Equipment on left for salute.

- [x] 1/18 소총수 성공. 진급만 좌우 반전해 오른손 경례로 맞췄다. docs/shots/A-136-rifle.png에서 배치 배율과 발 기준 확인. 60키 계약과 고정 장수 검사 추가.

rifle — Rifleman. Thick broad plate carrier vest, prominent raised twin night vision tubes sticking ABOVE helmet, new dark rifle with scope and foregrip sticking up at right shoulder, barrel toward top edge. Action: bring rifle up, lean forward holding steady, ease back.

- [x] 2~6회 저격수부터 제설병까지 모두 성공. 누적 6/18, 거절·폐기 시트 없음. 기관총사수와 대전차병 진급만 좌우 반전해 경례를 맞췄고 장비 방향도 바뀐다. 계약 총수 테스트를 214로 수정한 뒤 에셋 테스트 25개 통과.

sniper — Sniper kneeling on one knee. Wide ragged triangle of shaggy leafy camouflage netting over shoulders, tufts sticking out. Extra long heavy sniper rifle with huge scope upright beside shoulder barrel toward top edge. Action: lean into scope, lower torso still kneeling, relax.

mg — Machine gunner kneeling with very broad armored pauldrons, huge olive rectangular ammo box hanging out to left, heavy thick new machine gun with wide deployed bipod at right, barrel toward top edge. Action: reach for grips, lean low over stationary gun, straighten slightly.

mortar — Mortar crewman with large shell satchel across back, kneeling beside a massive very wide tall olive mortar tube on tripod at his right pointing toward top edge, taller than helmet. Action: lift hand to rim, lean in, draw hand back. Keep tube stationary.

antitank — Anti-tank specialist carrying a massive long BOX SHAPED rectangular olive missile launcher with square end cap and bulky optical sight on right shoulder, projecting diagonally UP above helmet toward top right. Action: hoist to shoulder, brace wide stance, relax.

blower — Snow removal specialist in padded winter gear with fur collar and huge circular fan backpack snow blower with giant thick curved corrugated hose and big flared nozzle to right. Action: raise nozzle toward top edge, lean into it, relax.

- [x] 7~12회 취사병부터 공병까지 모두 성공. 공병 진급만 좌우 반전. 60키 132프레임의 발 기준선과 여백 확인. 검은 윤곽에서 취사병·화학병·공병의 대기 장비가 더 두드러지도록 보완 예정.

cook — Field cook. Huge shiny stainless steel insulated soup urn backpack with lid and two protruding side handles, very large silver round soup ladle projecting over right shoulder. Action: lift ladle, extend ladle high, bring back. Keep reference white apron and white chef cap over helmet.

miner — Mine layer. Stack of olive rectangular equipment cases strapped across back, long metal detector with big open search ring projecting far to left, scoped carbine in right hand pointing toward top edge. Action: raise carbine, lean forward, relax.

chem — Decontamination specialist in bulky sealed full body olive protective suit and respirator, twin oversized yellow olive cylinders on back and thick hose to large decontamination sprayer. Action: raise spray wand, lean forward, ease back.

medic — Field medic with extra large olive medical backpack and tall folded canvas stretcher with handles projecting above left shoulder. Only the reference's green plus on a white patch, no red cross or other symbols. Action: kneel, reach forward with white bandage roll, rise.

signal — Radio operator with huge rectangular olive radio backpack with TWO long tall diverging whip antennas extending distinctly above helmet on opposite sides. Action: lift handset, hold at ear, return.

engineer — Field engineer in extra thick protective armor, wooden pack frame laden with tied tan sandbags, huge broad silver spade on long handle sticking up at right. Action: lift shovel, tamp down a sandbag with blade, raise again.

- 13~15회 성공. 7·9회 시트는 국통·분무기 윤곽이 작아 13·14회로 교체. 15회는 삽을 어깨에 올려 다지기가 보이지 않아 다시 요청한다.

cook — Field cook in white apron with white chef cap over helmet. SILHOUETTE PRIORITY: huge wide shiny steel cylindrical insulated soup urn strapped across entire back, much wider than shoulders, protruding square handles sticking far out to both sides. Oversize LONG silver ladle with bowl half the size of his head sticking high ABOVE head on right in every pose. Action: raise ladle higher, lean forward, relax.

chem — Decontamination specialist. Massive sealed olive hazmat suit with raised padded hood enclosing helmet, chunky boots. Oversized twin yellow decontamination tanks flanking shoulders. HUGE industrial sprayer with wide shower head pointing up above helmet at right and very thick looping black hose. Unmistakable wide silhouette. Action: lift sprayer, lean forward, relax.

engineer — Heavy field engineer, bulky protective shoulder armor. HUGE wooden A-frame backpack extending above left shoulder loaded high with four stacked tied tan sandbags, much wider than shoulders. Extra wide silver square shovel held upright blade projecting above helmet at right. Unmistakable broad silhouette. Action: lift shovel, tamp a sandbag with blade, raise again.

- [x] 16회 공병 성공. 12회 원본을 세 번째 참고로 추가했다. 12회 지게가 작아 교체했고 15회는 사용하지 않았다. 16회 진급만 좌우 반전했다.

engineer — Field engineer. Copy all the poses of third reference EXACTLY, especially sprite FOUR: bending low with shovel blade pressing DOWN onto a tan sandbag on the ground to right. Change his equipment in every pose: HUGE wooden A-frame backpack with stack of four tied tan sandbags sticking out far beyond LEFT shoulder, broad steel shoulder pads, big square shovel blade as wide as helmet. Action: lift shovel, press down on bag on ground, lift off bag. Maintain huge stack on his back throughout.

## 결과 보고

- 내장 생성 16/18회, 성공 16, 거절 0. 제외한 시트는 7·9·12·15회, 채택 12장. 원본 art/source/_a136/와 분할 PNG는 git 제외. 최종 시트마다 7번 자세를 빼고 11장 사용했다.
- 12종 × 5키 전부 반영. 기존 137개 파일 목록과 장부 항목은 기준 커밋과 동일하다. 기존 PNG 변경 없음. 새 132프레임 모두 128×128, 마지막 불투명 행 y=116, 위·양옆 여백 확인. scripts/assets-check.mjs는 scripts/assets.mjs의 계약을 그대로 읽는다.
- docs/shots/A-136-rifle.png로 소총수 먼저 확인. docs/shots/A-136-compare.png와 docs/shots/A-136-silhouette.png는 각 보직 대기 첫 장과 동작 둘째 장의 같은 배율 비교다. docs/shots/A-136-game.png는 위병소 배경 위에 배치 배율 1·1.2로 그린 브라우저 비교 화면이다. docs/shots/A-136-gallery.png는 실제 갤러리 첫 화면이며 병장 PNG 60개의 정상 응답을 확인했다.
- npm run verify 통과(33개 파일 531개 테스트, 에셋 197키, 빌드 성공, 기존 청크 크기 경고). 갤러리 계약은 미등록 그림 포함 214개다. Chrome과 5186 서버 종료.
- 공병 피격 한 장에서 지게의 모래주머니가 보이지 않는다. 소총수·기관총사수·대전차병·공병은 오른손 경례를 위해 진급 시 장비 좌우가 바뀐다. 전투 중 계급별 키 교체와 이펙트 정렬은 T-137에서 연결 후 확인해야 한다. 안드로이드 실기기와 실제 전투 재생은 확인하지 않았다.
