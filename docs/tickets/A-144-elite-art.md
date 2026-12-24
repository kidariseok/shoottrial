# A-144 정예 병과 다섯, 새 적 넷, 전선 배경 셋

상태: 완료 (로컬 인계, 총괄 병합 전)
담당: Codex(지시는 gpt-6.3-astra였으나 실제로는 `gpt-6.1-sol`이 진행했다. 코덱스 기본 모델이 바뀐 것을 총괄이 모르고 모델을 지정하지 않았다. 그림은 Codex 내장 이미지 생성으로 만들었다)

## 목표

사용자 말: "화려한 캐릭터를 쓸 수 있는 게 이 게임을 잘한다는 상징이 되면 좋을 거 같아." 정예는 **옆에 선 보통 병사와 급이 다르게** 보여야 한다. 새 적은 처음 보는 사람도 무엇을 하는 적인지 짐작할 수 있어야 한다.

## 선행

- A-133, A-136 (합쳐짐)

## 소유 경로

- `public/assets/` 그림과 `index.json`만 (m4a·`audio-credits.json` 제외), `art/`, `src/assets.ts`, `scripts/assets.mjs`, `scripts/assets-check.mjs`, `tests/assets*.test.ts`, `docs/shots/A-144-*`, `docs/tickets/A-144-elite-art.md`

## 허용 의존성

- 없음

## 참고 문서

- `AGENTS.md`(콘텐츠 원칙), `docs/V2-DESIGN.md` §6.9, `docs/ART.md`, `docs/tickets/A-133-gate-art.md`와 `A-136-veteran-art.md`(지난번 지시문과 처리 방법. **같은 방식으로 한다**)

## 할 일

**1. 정예 다섯**: 정예마다 생성 두 번(큰 초상 하나, 동작표 하나)

- 초상 `elite_<id>`(512×640, 배경 투명): 등장 연출과 출전 편성에 크게 나온다. 앞에서 본 3/4 상반신이나 장비 전체. 금빛 가장자리 빛, 당당한 자세. 카드와 아이콘도 이 그림을 줄여 쓰므로 따로 만들지 않는다.
- 동작표: `ally_<id>_idle`(2장), `_attack`(3장), `_hit`(1장), `_down`(1장). 사람은 128×128로 지금 병장 그림과 발 위치가 같다. **차량(k9, ugv)은 192×192**이고 칸보다 조금 크게 보인다. 뒤에서 본 3/4 시점, 총구와 포구는 화면 위쪽.

| id | 이름 | 모습 |
|---|---|---|
| commando | 특임대원 | 검은색에 가까운 특수 장비, 얼굴을 덮는 헬멧과 고글, 짧은 소총, 가슴에 섬광탄. 보통 병사의 위장복과 확연히 다른 어두운 실루엣, 금색 어깨 장식 하나 |
| shingung | 신궁 사수 | 어깨에 멘 긴 휴대용 대공 미사일 발사관(공개된 겉모습 수준), 하늘을 겨눈 자세, 위장 망토 |
| k9 | K9 자주포반 | 궤도 위의 큰 포탑과 아주 긴 포신. `_attack`은 포신이 뒤로 밀린 모습, `_down`은 멈춰 서서 연기 없이 기운 모습 |
| ugv | 무인전투차 | 바퀴 여섯 개의 낮고 각진 무인 차량, 위에 원격 기관총과 감시 장비, 앞에 두꺼운 방패판 |
| heli | 항공 관제관 | 큰 헤드셋과 지휘용 태블릿, 신호봉을 든 관제 병사. 초상에는 뒤로 공격헬기의 실루엣 |

**2. 새 적 넷**: 북방연합군의 가상 장비. 지금 적 그림과 같은 흙빛 군복과 앞에서 본 시점

| 키 | 모습 |
|---|---|
| `enemy_drone_walk`(2)·`_attack`(2)·`_hit`(1)·`_down`(1), 128×128 | 날개 네 개짜리 작은 자폭 드론. 위에서 비스듬히 본 모습. 배 밑에 묶은 탄두, 붉은 눈 하나. 지상 그림자는 그리지 않는다 |
| `enemy_infiltrator_*`(같은 네 동작) | 풀과 천을 두른 위장복에 얼굴을 가린 침투병. 낮은 자세, 짧은 총 |
| `enemy_mortarteam_*`(같은 네 동작) | 작은 박격포를 다루는 병사 한 명과 포탄 상자. 걷는 동작은 포신을 어깨에 멘 모습 |
| `boss_tank_hull`(256×256), `boss_tank_turret`(128×128) | 앞이 아래로 향한 전차의 몸체와 따로 도는 포탑. 지금 장갑차(`boss_apc_*`)보다 크고 낮고 넓다. 앞면 장갑이 두껍다는 것이 보인다 |

**3. 배경과 초소**(배경은 모두 720×1560, 위에서 비스듬히 본 시점은 `bg_gate`와 같다)

- `bg_bridge`: 비 내리는 새벽 강 위의 넓은 콘크리트 다리. 위에서 비스듬히 본 시점은 `bg_gate`와 같다. **가운데 세 열(x 168~552)은 다리 위 도로, 양쪽 끝 한 열씩(x 0~168, 552~720)은 얕은 강물**이다. 위쪽은 적이 오는 강 건너, 아래쪽은 우리 진지(모래주머니와 천막). 병사와 적이 또렷하게 보이도록 가운데는 밋밋하고 어둡게. 자리는 `docs/tickets/T-145-new-enemies.md`의 "안개천의 규칙과 자리"를 따른다: 강과 다리는 배치 구역 바로 위에서 끝나고 그 아래는 우리 쪽 강둑이다. 지금은 코드로 그린 다리가 나오므로(`?scene=battle&coach=0&front=bridge`) 그 화면을 찍어 다리 폭과 강둑 선을 똑같이 맞춘다.
- `bg_fence`: 늦은 오후의 능선. 위쪽에 길게 이어진 철책과 뜯겨 나간 자리, 마른 풀과 돌, 오래된 참호. 가운데는 밋밋하고 어둡게. 위아래로 이어 붙여 흐를 때 어색하지 않게 위 끝과 아래 끝의 색을 맞춘다.
- `bg_buffer`: 동트기 전의 넓은 들판. 버려진 초소와 안개, 멀리 낮은 산. 하늘은 그리지 않는다(빛은 코드가 바꾼다).
- `boss_post`(256×256, 두 칸: 온전·부서짐): 모래주머니와 통나무로 지은 북방연합군의 가상 초소. 앞이 아래로 향한다. 글자와 깃발은 그리지 않는다.

지킬 것

- **생성은 성공·거절·다시 그리기를 모두 합쳐 24번까지다.** Codex 내장 이미지 생성으로만 만든다. 다른 서비스로 바꾸지 않는다. 막히거나 한도 안내가 뜨면 우회하지 말고 보고한다.
- 순서: 특임대원 → 신궁 → K9 → 드론 → 침투조 → 박격포조 → 전차 → 안개천 → 무인전투차 → 항공 관제관 → 초소 → 철책 → 완충지대. 첫 정예를 처리해 게임 크기에서 옆의 병장과 나란히 확인한 뒤 나머지를 진행한다.
- 안전 검사에서 거절되면 단어만 바꾸지 말고 그림 내용을 덜 폭력적으로 바꾼다. 무엇을 그리는지 숨기지 않는다. 같은 대상은 3번까지 시도하고, 그래도 안 되면 남겨 두고 다음으로 간다. 거절 안내의 요청 번호는 어디에도 적지 않는다.
- 아군 공통: 지금 그림과 같은 비율과 주황 완장. 쏘는 순간·불빛·연기는 그리지 않는다(코드가 그린다).
- 실제 부대 마크, 제조사 로고, 글자, 숫자, 국기, 실제 계급장, 피, 고통 표현을 넣지 않는다. 배경 자홍색을 빼므로 분홍·보라를 쓰지 않는다.
- 원본 PNG는 git에 올라가지 않는 `art/source/_a144/`에 둔다. 저장소가 공개다. `src/battle/`과 `src/ui/`는 고치지 않는다.
- 기존 키의 결과가 달라지면 안 된다.

## 검증 명령

- `npm run verify`, `git status --short`

## 이미 되어 있는 것 (2026-12-25 03:40)

- 규격은 `src/assets.ts`에 모두 등록했다(정예 `ELITE_CONTRACTS`, 새 적, `boss_tank_*`, `boss_post`, 배경 넷). 그림 파일과 `index.json`만 놓으면 게임이 읽는다. 장 수를 늘릴 때만 `maxAssetFrames` 안에서 늘린다.
- 정예는 전투에서 싸운다. 확인 주소: `?scene=battle&coach=0&supply=30&elite=commando|shingung|k9`, 편성과 초상은 `?scene=ui&uiStep=elite-squad`. 무인전투차와 항공 관제관은 T-149가 같은 시간에 만들고 있어 그림만 놓고 규격 검사까지 한다. T-149는 K9와 무인전투차를 코드로도 그려 두었고, 이 티켓의 그림 파일이 들어오면 코드 그림이 스스로 물러난다. 그래서 **차량 그림은 포탑까지 한 장에 다 그린다.**
- 새 적: 눈마루 `?front=hill&wave=3`(드론)·`&wave=6`(침투조), 안개천 `?front=bridge&wave=3`(박격포조)·`&wave=5`(전차).
- 철책 돌파와 완충지대도 열려 있다: `?front=fence&wave=3`(초소를 점령하면 앞으로 나아가며 배경이 아래로 흐른다)·`?front=buffer&wave=10`(총공세 뒤 해가 뜬다). 지금은 코드로 그린 배경이므로 그 화면을 찍어 초소 자리와 철책 선, 밝기를 맞춘다. 흐르는 방식은 `src/battle/advance.ts`와 `field.ts`에서 읽는다(고치지 않는다).

## 완료 조건

- [x] 위의 키와 장부 갱신. 43키 전부 제작, 빠진 키 없음
- [x] 생성 횟수, 버린 그림, 지시문을 진행 기록에 적었다 (19/24회, 제외 13회)
- [x] `docs/shots/A-144-*.png`: 정예와 병장을 나란히 놓은 비교, 새 적과 지금 적의 비교, 검은 실루엣 비교, 안개천 배경 위에 병사와 적을 올린 모습

## 질문

- [x] 총괄 확인: bg_bridge 지시는 도로 x=144~576인 반면 현재 drawBridge의 BRIDGE.left/right=84/276(360폭), 즉 720폭에서 x=168~552다. 티켓의 폭과 현재 화면 폭 중 어느 기준을 따를지 확인 요청. 강둑 y=836/1560(현재 코드)은 유지 예정.

기존: 없음. 2026-12-25 사용자가 7차 계획을 승인했다(생성 횟수는 총괄이 정했다).

## 진행 기록

- 브랜치: kidariseok/a-144
- 기준 커밋: 529e9db13db8
- 세션: orca_session_id:c84e0be7-4bb7-47b9-ada1-9acd8b8858e6, Codex, 2026-12-25
- [x] AGENTS·HANDOFF 최신 절·V2-DESIGN §6.9·ART·A-133·A-136·T-145 자리 규칙 확인.
- [x] npm ci 및 기준 verify 통과: 55파일 768테스트, 197키, 타입·빌드 성공. 기존 청크 경고와 npm 취약점 집계(12개) 확인, 의존성 미변경.

### 승인된 작업 계획

1. 내장 이미지 생성으로 특임대원 초상과 동작표를 제작하고 기존 처리 도구로 정렬한다. 병장과 실제 크기 비교 후 진행한다.
2. 티켓 순서로 정예·적·배경·초소를 최대 24회 안에 만든다. 원본은 art/source/_a144/, 지시문·횟수는 이 기록에 남긴다.
3. public/assets·index·장부·키별 meta를 갱신한다. 필요 시 소유한 처리 도구만 보완하고 기존 PNG가 달라지지 않았는지 검사한다.
4. docs/shots/A-144-*에 비교·검은 실루엣·안개천 배치·실제 화면 증빙을 기록한다. verify와 git status 확인 후 로컬 커밋으로 인계한다.
5. 디버그: ?scene=battle&coach=0&supply=30&elite=commando, ?scene=ui&uiStep=elite-squad, ?scene=battle&coach=0&front=bridge, front=fence&wave=3, front=buffer&wave=10.

### 생성 기록


1회 성공, 특임대원 초상 채택.

```
Use case: stylized-concept. Create a large transparent portrait for an original Korean mobile defense game's elite commando. Match reference's chibi pixel art, chunky square pixels, dark navy clean outline, top-left cel lighting, adult with broad helmet and short proportions. Front three-quarter upper body portrait, proud composed stance. Almost black special equipment, enclosed helmet and dark goggles covering face, short compact rifle held upright safely, small flashbang canisters on chest, orange armband, one gold shoulder ornament and warm golden edge lighting. This must look visibly more elite than ordinary olive soldiers. Isolated with generous empty margin, no floor or background. No firing, flashes, smoke, blood, injury, text, numbers, logos, real insignia, flags, pink or purple. Portrait aspect 4:5.
```

2회 성공, 특임대원 동작표 채택.

```
Create sprite sheet of the SAME elite commando in latest portrait, match existing game's small chibi pixel art with large helmet short legs, navy outline. Black special equipment, orange armband, single modest gold shoulder plate. STRICT overhead three-quarter BACK VIEW, facing top of screen away from viewer. Full body every pose. Rifle barrel UP. Landscape sheet STRICT FOUR columns TWO rows eight equal cells with wide blank margins no dividers. Row1: idle, breathing idle, raise compact rifle, steady aim upward. Row2: recover aim, step back balance, seated quiet head bowed, seated quiet variant. No firing or weapon effects, no smoke or shadows or blood or pain. No text, numbers, badges, logos, flags, pink or purple on character. SOLID FLAT MAGENTA #FF00FF background. All figures same size and foot baseline, no overlaps.
```

3회 성공, 신궁 초상 채택.

```
Original Korean mobile defense game elite Shingung air-defense soldier portrait, transparent background 4:5. Chibi pixel art chunky square pixels navy outline top-left cel light matching existing soldier art. FRONT three-quarter half body, adult calm proud soldier olive digital camouflage helmet, orange armband, leafy camouflage cloak over shoulders. Prominent long portable air defense missile launcher resting on shoulder aimed into sky; publicly visible exterior only, no technical diagrams. Golden edge lighting. Whole launcher and head uncropped, generous transparent margin. No firing, smoke, weapon effects, shadows, injuries, blood, text, numbers, flags, logos, real insignia, pink or purple.
```

4회 성공, 신궁 동작표 채택.

```
Same Shingung soldier as attached portrait. Chibi pixel art navy outline short legs large helmet, orange armband olive camouflage leafy cloak, long shoulder-mounted portable air-defense launcher pointing diagonally UP at sky. STRICT BACK VIEW overhead three-quarter, face invisible. Landscape sheet FOUR columns TWO rows exactly eight separated full-body poses on solid #ff00ff magenta, same scale generous margins no lines. Row1 idle, breathing idle, hoist launcher skyward, brace shoulder aim upward. Row2 lower launcher slightly, step back to balance, quietly seated head bowed, seated variant. Preserve same body size equipment and baseline. No firing, flash, smoke, effects, floor shadow, blood, injury, pain, text, numbers, logos, flags, real insignia, pink or purple on figure.
```

5회 성공, K9 초상 채택.

```
Original mobile defense game elite K9 self propelled howitzer portrait, transparent background portrait 4:5. Stylized chibi pixel art chunky square pixels, clean dark navy outline, top-left cel light. Complete olive tracked vehicle with a broad large turret and exceptionally LONG cannon barrel, front three-quarter elevated view showcasing all tracks and turret in one piece, cannon toward upper left. Golden rim light and small orange allied identification panel. Only publicly visible exterior, simplified game proportions. Proud heroic equipment presentation with generous margin, all barrel uncropped. No firing, recoil effect, smoke, personnel, ground shadows, text, numbers, logos, flags or real insignia, pink or purple, blood.
```

6회 성공, K9 동작표 채택.

```
Same olive K9 self propelled howitzer as portrait but clean small game sprites, no glow or halo. Chibi chunky pixel art dark navy outline. STRICT overhead three-quarter REAR VIEW vehicle front and exceptionally long cannon point UP toward top edge. All turret and tracks included together in EVERY sprite. Landscape sheet FOUR columns TWO rows eight evenly separated full vehicle poses, identical size wide margins. Row1 stationary, stationary subtle suspension change, brace barrel, barrel recoils backward into turret with NO discharge. Row2 barrel restored, hull tilts slightly, stopped vehicle leaning sideways without smoke or damage, variant stopped leaning. Flat solid #FF00FF magenta background. No firing, flash, smoke, particles, ground shadows, personnel, blood, text, numbers, logos, flags, pink or purple on vehicle. Orange small identification panel. Complete long barrel uncropped in every cell.
```

7회 성공, 드론 생성. 7~9회 키별 처리 완료, 10회 분리 예정.

```
Original mobile defense game enemy drone sprite sheet. Chunky chibi pixel art dark navy outlines top-left cel light. Small fictional quadcopter with FOUR rotor arms, angular earth-brown metal body, one small red camera eye, simplified strapped payload below body. Overhead three-quarter FRONT view aimed toward bottom of screen. Landscape THREE columns TWO rows exactly six separated sprites equal size centered with generous margins solid #FF00FF magenta background. Row1 flying level, flying tilted, nose tips down preparing dive. Row2 diving nose down a little more, jolts sideways, quietly landed tilted rotors stopped. No explosions, flames, smoke, effects, floor or ground shadow, blood, injuries, text, numbers, logos, flags or actual insignia. No pink purple on drone. Clear readable four-rotor silhouette.
```

8회 성공, 침투조 생성. 7~9회 키별 처리 완료, 10회 분리 예정.

```
Original mobile defense game enemy infiltrator of fictional Northern Union army. Match chunky chibi pixel art large head short legs, dark navy outline top-left cel light. Earth brown olive uniform, face concealed in cloth mask, ragged cloak of grass and fabric strips around shoulders and helmet, low crouched posture compact short rifle. FRONT view from overhead three-quarter, faces bottom edge. Landscape sprite sheet THREE columns TWO rows exactly six equal separated full-body poses generous margin solid #FF00FF magenta backdrop. Row1 crouch walk left foot, crouch walk right foot, raise rifle toward viewer. Row2 quiet low aim no discharge, step back balance, seated head bowed quietly. Same scale same baseline. No firing, flash, smoke, particles, floor shadow, blood, pain, injuries, text, numbers, logos, badges, flags, actual insignia, pink purple on figure. Distinct ragged triangular silhouette.
```

9회 성공, 박격포조 생성. 7~9회 키별 처리 완료, 10회 분리 예정.

```
Original mobile defense game's fictional Northern Union enemy mortar crewman, ONE soldier with small mortar and shell box. Chunky chibi pixel art large brown steel helmet short legs, earth brown uniform, navy outline top-left cel light, overhead three-quarter FRONT VIEW facing bottom. Landscape sheet THREE columns TWO rows six separate equal full-body sprites centered wide margins on SOLID #FF00FF magenta. Row1: walk with mortar tube on shoulder left foot, same walk right foot, kneeling beside small deployed mortar tube and shell crate with hand raised. Row2 hand rests beside mortar rim in quiet operating posture, step back balance beside mortar, quietly seated head bowed beside stopped mortar. In operating poses mortar muzzle at mid torso height pointing toward bottom foreground, barrel inclined. One soldier per cell. Same body scale. No firing, flash, smoke, particles, shadows, blood, injuries, pain, text, numbers, logos, insignia, flags, pink purple on figure.
```

10회 성공, 전차 부품 생성. 7~9회 키별 처리 완료, 10회 분리 예정.

```
Original mobile defense game fictional enemy tank components sheet, chunky chibi pixel art dark navy outline, brown olive low wide heavy armor unlike narrow armored car. Overhead three-quarter FRONT view, hull front faces straight DOWN. Wide landscape image exactly TWO equal halves on SOLID #FF00FF magenta, generous margin. LEFT half: complete broad LOW tracked hull only with thick sloping front glacis at bottom, exposed circular turret mounting plate centered top deck, NO turret NO barrel. RIGHT half: standalone matching squat turret with long cannon pointing vertically DOWN, circular rotation pivot at turret center, no hull. Both orthographic overhead consistent perspective top-left cel light. Each full object isolated no overlap no shadows. No firing, smoke, effects, text, numbers, logos, insignia, flags, blood, pink or purple.
```

- [x] 특임대원 초상·동작 5키와 신궁·K9 각 5키, 새 적 12키 처리. 차량만 중앙 피벗·170px 높이를 적용하도록 기존 도구를 보완했고 기존 키 동작은 유지했다.
- [x] docs/shots/A-144-commando-compare.png 크기 비교, A-144-commando-battle.png 실제 합류 버튼 동작, A-144-bridge-before.png 현재 배경 기록. 총 생성 10/24, 거절 0, 폐기 0.
- 다음: 안개천 폭 답변 후 전차 부품 처리·안개천·무인전투차·관제관·초소·철책·완충지대, 전체 검증·비교 증빙. 현재 서버 5194와 Playwright 브라우저는 작업 재개를 위해 실행 중.

- 총괄 답변(2026-12-25): 다리 x=168~552, 양쪽 강물 0~168·552~720. 판 x=40, 열 폭128이 기준. 난간은 도로 바깥, 강둑 y=836 유지. 티켓 본문 폭 수정 승인. 중간 verify 768테스트·224키·빌드 통과, 커밋 21da81a.

11회 성공, 안개천 생성, 좌표 맞춤 후 채택.

```
Create ONLY background art, no UI or characters. Original mobile defense game dark desaturated chunky pixel-art map matching the attached top-down night military gate art style. Portrait aspect EXACT 720:1560. STRICT overhead three-quarter view with parallel vertical lines NO vanishing point. Rainy blue gray dawn river crossing. Geometry on a 720x1560 coordinate canvas is CRITICAL: broad straight concrete bridge road between x=168 and x=552 from y=208 to y=836. Quiet shallow river water occupies x=0..168 and x=552..720 in that same vertical range. Bridge railings just OUTSIDE road edges. Far bank spans top at y=208, distant tree shadows only topmost strip. At y=836 bridge and both river banks END across full width; below y=836 is entirely OUR DRY MUDDY BANK, central dark quiet earth track, tiny tents and sandbags confined to lower corners near y=1200..1480. Lower half must NOT be bridge or water. Flat dark uncluttered middle for soldiers readability, rain-wet texture restrained. No bright center markings, no extra bridge crossing horizontally, no perspective narrowing, no sky. No people, vehicles, flags, letters, logos, text, numbers, weapons, UI. Illustration fills canvas opaque. Main bridge width 384/720=53.33 percent and shore at 53.59 percent image height.
```

12회 성공, 무인전투차 초상 채택.

```
Original Korean mobile defense game elite unmanned ground combat vehicle portrait. Transparent background 4:5 portrait composition. Chibi chunky pixel art with dark navy outline, top-left cel lighting, tasteful gold edge light. Complete LOW angular olive robotic vehicle with exactly SIX large rugged wheels, three each side, a broad thick sloped armored SHIELD plate in front, compact remote machine gun turret and prominent camera/sensor mast on top, orange identification panel. Elevated front three-quarter view showing all equipment as one piece, generous empty margins, barrel and wheels fully uncropped. Public fictional exterior only. No human driver, no firing, flash, smoke, effects, ground shadow, text, numbers, logos, real insignia, flags, blood or pink purple.
```

13회 성공, 무인전투차 첫 동작표, 바퀴 수 오류로 제외.

```
Same elite six-wheel unmanned ground vehicle as latest portrait. Small chunky chibi pixel art navy outline, no halo, olive low angular armored hull, exactly SIX rugged wheels three per side, thick shield plate at FRONT, remote machine gun and camera mast, orange panel. STRICT overhead three-quarter REAR VIEW vehicle nose and gun toward TOP edge away from viewer. All turret and wheels in one piece each pose. Landscape FOUR columns TWO rows exactly eight equal cells with generous solid #FF00FF margins, no dividers. Row1 stationary, slight suspension idle, turret braces, gun tilted upward slightly in quiet ready posture. Row2 restores turret, jolts sideways, quietly stopped leaning sideways, stopped variant. No firing, flashes, smoke, damage, particles, ground shadows, people, text, numbers, logos, flags, actual insignia, pink or purple. Same scale all poses uncropped.
```

14회 성공, 무인전투차 바퀴 6개 수정 동작표 채택.

```
Correct only wheel count in attached eight-sprite sheet. Each unmanned vehicle MUST have exactly THREE wheels on visible right side and THREE on left side, SIX total, NOT four wheels per side. Shorten hull wheelbase to fit only three evenly spaced wheel axles. Keep same eight poses four columns two rows, same olive angular hull, orange panels, camera mast, remote gun, overhead rear three-quarter view facing top. Flat #FF00FF magenta background, same navy outline pixel art. Leave ample margins all around. No text, firing, smoke, shadows or effects.
```

15회 성공, 항공 관제관 초상 생성.

```
Original Korean mobile defense game elite air controller portrait isolated on transparent background 4:5. Chibi chunky pixel art adult soldier broad helmet short proportions navy outline top-left cel light matching existing pixel soldiers. FRONT three-quarter upper body calm confident pose. Olive camouflage, orange armband, very large padded radio headset over helmet with microphone, rugged command tablet in one arm, long pale amber signal baton upright in other hand. Behind shoulder a small dark stylized ATTACK HELICOPTER silhouette, rotor and slim cockpit recognisable, no firing no smoke. Subtle golden edge lighting, all equipment uncropped and generous empty margin. No text, numbers, logos, flags, actual insignia, blood, injuries, pain, floor shadow, pink or purple.
```

16회 성공, 항공 관제관 동작표 채택.

```
Same female adult air controller soldier as latest portrait, game sprite sheet. Chibi chunky pixel art navy outline, olive digital camouflage, oversized headset around helmet, orange armband, short brown hair tied behind, tablet in left hand, slim amber signal baton in right. STRICT overhead three-quarter BACK view facing UP away from viewer, face invisible. NO helicopter in sprites. Landscape FOUR columns TWO rows exactly eight equal cells with wide solid #FF00FF magenta margins. Row1 idle looking at tablet, slight breathing, raise signal baton, extend baton toward top edge to direct aircraft. Row2 lower baton, step back balancing, quietly seated head bowed, seated variant. Full body same size and baseline. No glow or floating light blobs, no effects, firing, smoke, shadows, blood, pain, text, numbers, badges, logos, flags, pink or purple on figure.
```

17회 성공, 초소 2상태 채택.

```
Original mobile defense game fictional Northern Union fortification post sprite sheet, chunky pixel art dark navy outline, top-left cel light. A small squat open-front bunker made of tan sandbags and stacked dark timber logs, roof of thick logs and earth. Overhead three-quarter FRONT VIEW open firing slit faces BOTTOM edge. Landscape image TWO equal separate cells. LEFT intact post. RIGHT same footprint but collapsed roof, spilled sandbags and snapped logs, no smoke or flames. Consistent same size and visual footprint both cells. Wide flat solid #FF00FF magenta margin all around, no terrain or shadows. No soldiers, guns, flags, text, numbers, symbols, real marks, blood, pink purple on objects. Broad horizontal silhouette, all parts contained.
```

18회 성공, 철책 배경 채택.

```
ONLY background art for original mobile defense game, same dark desaturated chunky pixel-art map style as military gate reference. Very tall vertical battlefield aspect 720:1560, strict overhead three-quarter map view, parallel lines no vanishing point NO SKY. Late afternoon dry ridgeline ground, muted olive ochre dirt. Long wire fence runs horizontally at 18 percent image height (y=276 of1560), torn open central gap around x=300..420. Low old trenches and scattered stones and dry grass mainly edges. Central broad vertical 384px corridor plain DARK and low detail so sprites are readable. Tiny abandoned timber dugout far lower RIGHT corner only. No foreground oversized objects. TOP and BOTTOM edge strips must have MATCHING identical dark brown soil colors and similar sparse texture, so vertically repeating image can scroll without seam; all fence and props well away from edges. No sky, people, vehicles, text, letters, numbers, flags, logos, UI, guns, effects. Full canvas opaque, restrained lighting no bright yellow road.
```

19회 성공, 완충지대 배경 채택.

```
ONLY original mobile defense game background art. Same dark desaturated chunky pixel-art top-down military map style. Very tall portrait aspect 720:1560. Strict overhead three-quarter view looking DOWN onto wide open field before dawn, NO SKY or horizon. Muted blue green gray ground, faint low ridges represented as terrain shapes near TOP corners, thin fog on side edges, tiny abandoned timber guard post and old sandbags in upper far LEFT edge, scattered sparse grass and tiny rocks confined edges. Broad central vertical corridor plain DARK low detail for clearly readable soldiers, entirely traversable dirt. Empty quiet field with solemn serious mood. No bright path, no large central buildings, no vanishing point, no sky, people, vehicles, text, numbers, flags, logos, UI, firing, effects. Opaque full canvas image. Predawn lighting is dim; code will add sunrise.
```

- [x] 정예 25키·새 적 12키·전차 2키·초소 1키·배경 3키 합계 43키 입고. 누적 에셋 240키. 생성 19/24, 성공19·거절0·제외1(13회 바퀴 수 오류). 8칸 정예 시트는 마지막 예비 앉기 자세를 빼고 7장을 썼다.
- [x] 안개천 원본의 도로 경계 x=270/746, 강둑 y=924(1016×1548)를 기존 이미지 재표본 방식으로 720×1560의 x=168/552·y=836에 맞췄다. 건너편 둑 y=208. 철책은 세로 반복을 위해 아래 32px에 기존 위쪽 흙색을 섞고 마지막 행을 첫 행과 같게 맞췄다. art/source/_a144/backgrounds.mjs에 좌표와 처리 보존.
- [x] 기존 PNG와 장부 항목을 다시 처리하지 않고 새 키만 처리. 원본·분할 PNG는 git 제외, 키별 meta·재현 스크립트는 포함.
- 차량 피벗 회귀 테스트를 추가했다. 첫 실행은 테스트 작성 중 헬퍼 반환형을 잘못 써 실패했으며 실제 헬퍼 계약에 맞게 수정 후 재실행한다.


## 결과 보고 (2026-12-25)

- 브랜치 `kidariseok/a-144`. 단계별 로컬 커밋: fb1256a(계획·기준), dac70af(첫 정예), 21da81a(신궁·K9·새 적), d7151ee(전체 입고), 마지막 증빙 커밋은 git log에서 확인한다. push·병합·autosave 실행 안 함.
- **43키 전부 완료**: 정예 5종×5키=25, 새 적 3종×4키=12, 전차 차체·포탑=2, 초소=1, 배경=3. `public/assets/index.json` 총 240키. art/LEDGER.json·키별 meta에 생성 출처·프롬프트·검사일 기록.
- **생성 19/24회**(내장 imagegen만 사용), 성공19·거절0·폐기1. 제외한 13회는 바퀴가 한쪽4개라 14회로 교체했다. 원본 19개는 `art/source/_a144/`의 git 제외 PNG로 남겼다. 프롬프트는 위 1~19회에 전부 기록. 정예 시트의 여덟 번째 예비 자세는 사용하지 않았다.
- 원본 정렬·색 번짐 제거·같은 배율 축소·발 기준선 처리는 기존 `scripts/assets.mjs`. 새 차량에만 중앙 피벗과 192 캔버스 높이 상한을 적용했다. 사람은 y=116 유지, 차량 내용 높이170·중앙 정렬. 회귀 테스트 추가. `src/battle/`·`src/ui/`·기존 그림·수치·의존성 변경 없음.
- 배경 3장은 720×1560, 2×2 픽셀과 색단계 정리로 각각 약235·176·120KiB, 새 PNG 모두512KiB 이하. 안개천은 총괄 승인 x=168~552·강둑 y=836. 철책 첫·마지막 행 동일 검증. 재현용 처리 스크립트와 비교용 HTML은 art/source/_a144/에 포함.
- **최종 검증**: `npm run verify` 타입 성공, 55파일 **769테스트 통과**, `assets:check` **240키 통과**, 빌드 성공. 기존 큰 청크 경고만 유지. `git diff --check` 통과. 기존197 PNG를 git 기준과 바이트 비교해 변경0, 기존 장부 항목 모두 동일, 새43 PNG HTTP200 확인. 처음 바이트 비교는 Node 기본 출력 버퍼 상한에 걸려 실패했고 16MB로 늘린 재실행에서 통과했다.

### 완료 조건별 증거

| 조건 | 결과와 증빙 |
|---|---|
| 키와 장부 | 43키 전부 public/assets·index·LEDGER·meta 반영, 미제작0 |
| 생성 횟수·제외본·프롬프트 | 위 1~19회 기록. 13회 제외 PNG `art/source/_a144/ugv-discarded-13.png`(git 제외) |
| 정예와 병장 비교 | `docs/shots/A-144-elite-compare.png`(5종, 계약 크기1배), `A-144-commando-battle.png`·`A-144-shingung-battle.png`·`A-144-k9-battle.png`(실제 배치, 병장 나란히) |
| 새 적과 기존 적 비교 | `docs/shots/A-144-enemy-compare.png`(걷기·동작·실루엣·차체·초소2상태), `A-144-drone-battle.png`·`A-144-hill-enemies.png`(실제 출현) |
| 검은 실루엣 | `docs/shots/A-144-silhouette-compare.png`(정예5종과 병장), 적은 enemy-compare의 오른쪽 열 |
| 안개천 위 병사·적 | `docs/shots/A-144-bridge-compare.png`(계약 크기1배 합성), `A-144-bridge-battle.png`(실제 박격포조·전차 출현), `A-144-bridge-before.png`(교체 전) |
| 철책·완충지대 | `docs/shots/A-144-fence-before.png`·`A-144-fence-after.png`·`A-144-fence-scroll.png`(board.scroll(0.5)로 배경 반 화면 이동), `A-144-buffer-before.png`·`A-144-buffer-after.png` |
| 편성 초상 | `docs/shots/A-144-elite-squad.png`(실제 UI 견본의 K9 초상) |

### 직접 확인과 남은 확인

- 직접 확인: PNG 규격·장수·발/중앙 기준점·배경 좌표·512KB·기존 결과 보존·정예3종 실제 배치 텍스처·새 적4종 실제 텍스처·초소2상태 비교·배경3종 실제 로딩·정예/적 비교와 검은 실루엣·새43파일 정상 응답. 실제 전투 사진 일부는 원래 디버그 URL과 장면 함수로 시간을 진행했고, 정예와 병장을 나란히 놓기 위해 board.place/move를 호출했다. 게임 코드나 판정은 수정하지 않았다.
- 미확인: iPhone·Android 실기기, 전체10웨이브, 모든 피격·퇴장 동작의 실제 재생, 실제 승리 후 철책 전진 전 과정·완충지대 해돋이, T-149의 무인전투차/관제관 전투 연결. 무인전투차·관제관은 티켓 지시대로 PNG·장수·정렬과 비교 화면까지만 확인했다.
- 못 맞춘 목표: 빠진 키나 완료 조건 없음. 무인전투차 초상에는 앞 방패판이 잘 보이나 뒤 동작에서는 앞쪽이라 가려진다. 장비가 크게 보이도록 한 차량 그림은 가장자리 열에서 화면 밖으로 일부 잘릴 수 있다(전차 실제 사진 좌측). 이는 기존 중앙 배치 방식이며 전투 코드 수정은 하지 않았다.
- 다른 세션이 할 일: 총괄 검토·병합, T-149와 정예2종 연결 확인, 실기기에서 크기·가독성·퇴장/전진/해돋이 확인. 필수 후속 코드 수정은 발견하지 않았다.

- [x] 서버5194 종료(exit130)·전용 Playwright 브라우저 종료 확인. 종료 직후 연결 해제 오류는 서버를 먼저 끈 데 따른 것이다. 검증 로그 `docs/shots/A-144-verify.txt` 저장.
