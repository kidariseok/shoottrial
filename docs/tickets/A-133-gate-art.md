# A-133 위병소 새 병과·새 적 그림

상태: 완료
담당: Codex gpt-6.3-astra

## 목표

새 유닛의 도형을 기존 화풍의 그림으로 교체하고 검은 실루엣으로도 구분한다.

## 선행

- T-133에서 분기한 현재 워크트리만 사용

## 소유 경로

- `public/assets/` 그림과 index.json만 (m4a·audio-credits.json 제외)
- `art/LEDGER.json`
- `art/source/`
- `art/inbox/`
- `src/assets.ts`
- `scripts/assets.mjs`
- `scripts/assets-check.mjs`
- `tests/assets*.test.ts`
- `docs/shots/A-133-*`
- `docs/tickets/A-133-gate-art.md`

## 허용 의존성

- 없음

## 참고 문서

- AGENTS.md, docs/V2-DESIGN.md §6.2·§9 2차, docs/ART.md, A-130·A-104 티켓

## 할 일

1. 북방연합군 enemy_{mgteam,sapper,commander}_{walk,attack,hit,down} 제작. 넓은 챙 철모의 단독 기관총조는 몸보다 긴 양각대 기관총을 낮게 거치한다. 폭파조는 큰 각진 배낭과 짧은 총을 메고 숙여 달리다 상자를 내려놓는다. 몸에 폭약을 두르지 않는다. 긴 외투와 무표식 야전모, 쌍안경의 지휘관은 손을 뻗어 지시하고 권총을 쏜다.
2. ally_engineer_{idle,attack,hit,down,promote}, card_engineer, icon_engineer 제작. 위장복·공구 주머니·야전삽·모래주머니를 갖추고 삽으로 다진다. 사격하지 않는다. T-133 확정 후 같은 구성으로 아군 mg(문기관)도 제작한다.
3. Codex 내장 이미지 생성 9회 이내(전체 12회 중 3회 유보), 한 장에 12자세. 한도나 차단 시 우회 없이 보고한다. assault·marksman·miner와 moonfish/art/ref 원본은 참조만 한다. 실존 표식·별·붉은 띠·국기·견장·마크·로고·글자·피·고통·분홍·보라 제외.

## 검증 명령

- `npm ci`, `npm run verify`, `git status --short`

## 완료 조건

- [x] 26키와 장부 갱신, 기존 결과 유지
- [x] 검증 통과와 생성 횟수·폐기·지시문 기록
- [x] docs/shots/A-133-*.png 비교·실루엣·전투 확인

디버그 URL: `http://localhost:5186/?scene=battle`

## 작업 계획

1. art/source/_a133에 비공개 원본을 두고 기존 처리 도구로 적 3종을 public/assets 및 장부에 반영하고 로컬 커밋한다.
2. 공병 7키를 같은 방식으로 반영한다. 전투 코드는 유지한다.
3. 검증과 비교 화면 촬영 후 서버를 끄고 공병을 로컬 커밋한다. 병합·push·자동저장은 하지 않는다.

## 질문

없음. 2026-12-24 사용자 승인.

## 진행 기록

- 이어하기 기준 07b9194e647b. 적 기관총조의 거치 자세 두 컷만 새로 요청하고 5웨이브 불빛과 비교한다. 추가 2회 이내, 나머지 25키와 src 유지.

- 이어하기 2026-12-24 17:33 KST, 기준 a8e1f9b47131. T-133 확정에 따라 문기관 7키를 추가한다. 새 요청 3회 이내로 전신과 카드·아이콘을 만들고 비교·상점·배치와 적 기관총조 사격 장면을 확인한다.

- 이어하기 2026-12-24 17:28 KST, gpt-6.3-astra, 기준 17d76dc. 사용자 재승인으로 사격·조준·피격 연출을 제외한 기관총조 6자세를 최대 3회 요청하고 4키와 증빙을 갱신한다.

- 기준 커밋: 9e01f0d431ac
- 브랜치: kidariseok/a133-gate-art
- 세션 시작: gpt-6.3-astra, 2026-12-24 17:10 KST
- [x] npm ci 및 시작 시 verify 빌드 확인. 원본 경로 git 제외 확인.
- [x] 1~3회 중 폭파조·지휘관 사용. 폭파조 8번은 찡그린 표정과 상자가 남아 제외하고 피격은 9번만 사용했다. 8키 assets:check 통과(119키).
- 1차 작업은 총괄 지시로 기관총조 4키를 제외하고 15키만 반영했다.

> 이미지 도구의 안전 검사(폭력 항목)에서 거절됨

### 적 지시문 (enemy_assault_walk·enemy_marksman_walk 참조)

공통

```
Pixel-art sprite sheet for a vertical mobile defense game. Match attached sprites' chibi proportions (large head 40 percent, short legs), chunky pixels, dark navy outline, muted olive brown uniform, cel shading, top left light, high three-quarter top-down FRONT view facing viewer moving toward bottom. New specialist of same fictional army.
Landscape 3:2. Strict invisible grid 4 columns by 3 rows, exactly 12 poses of SAME soldier, centered one per cell, same scale, feet aligned within rows. Wide empty solid flat #ff00ff magenta margin around each pose including weapon. No overlap or cropping. Magenta background only. No grid, floor, shadow, effects, flashes, text, numbers, logos, badges, flags, insignia, epaulettes, red bands, stars, blood, pain, wounds, purple or pink clothing.
Row 1: four DIFFERENT forward walk cycle poses: right foot forward, passing low, left foot forward, passing high. Row 2: three attack frames as described below then a fourth frame flinching backward. Row 3: recovering from flinch, staggering on bent knees, sitting dropped to ground, lying flat on back horizontal calm eyes closed.
```

mgteam

```
Single broad-shouldered muscular heavy machine gunner. Brown wide steel helmet, bronze ammunition belt diagonally across chest. HUGE long heavy black belt-fed machine gun longer than his height carried diagonally across torso, long barrel projects far to right, distinctive two legs of bipod. Attack frames: kneel to deploy bipod, fire from VERY LOW prone position with bipod planted on ground aimed toward viewer slightly right, prone recoil.
```

sapper

```
Demolition specialist, small brown helmet with dark band, oversized rigid SQUARE tan equipment backpack with two leather straps rising well ABOVE helmet and wider than shoulders visible even from front. Compact short carbine slung behind. Leaning deeply forward RUNNING, arms pumping. No explosives on body. Attack frames: kneeling holding a separate small olive rectangular hard case in both hands, placing case on ground, pulling hands back from case on ground.
```

commander

```
Commanding officer. Plain unmarked soft brown field cap with short visor, flared ankle length brown greatcoat billowing outward, binoculars hanging on chest, leather gloves. Walk with one arm outstretched pointing decisively toward lower right, other hand at waist. Attack frames: draw small pistol, arm extended aiming pistol toward viewer, pistol recoils upward.
```

### 공병 지시문

- [x] 4회차 ally_miner_idle·card_miner 참조, 12자세 전부 사용(2·3·1·2·4). 5회차 card_miner·4회차 참조, 좌우 분할해 카드와 아이콘에 사용했다.
- 1차 총 5회 요청(성공 4장, 입력 차단 1회), 통째로 버린 그림 없음. 원본은 art/source/_a133/에만 보관하고 잘라 둔 PNG도 git 제외. 기존 처리 도구의 despill과 nudgeX를 썼다.

4회차

```
Match the attached chibi pixel art game sprites, chunky square pixels, thin dark navy outline and cel shading lit upper left. Same olive green digital camouflage uniform, round camo helmet, orange armband, dark gloves, boots. New original field engineer, distinctive brown leather belt with bulky tool pouches and silver wrench, broad steel shovel with long wood shaft and D handle, tied tan burlap sandbag. No weapons, mines, insignia, stars, badges, flags, symbols, text, effects, shadows, floor, pink or purple on figure. Solid flat #ff00ff magenta background.
Landscape 3:2 sprite sheet. EXACTLY 12 full-body separate sprites, invisible grid of FOUR columns and THREE rows. Same engineer same scale, each centered inside cell with wide clear margins including shovel. 3/4 top down BACK view facing UP, back of helmet visible, never show face. One sprite per cell.
Row 1: standing holding sandbag under left arm and shovel diagonally up to right blade above shoulder, breathing variation, kneeling raising shovel over sandbag to his right, tamping bag down with flat of shovel.
Row 2: lift shovel back up off bag, brief startled flinch, dropped to knees, resting flat face down.
Row 3: promotion sequence, four standing frames: straighten, raise right hand, salute at helmet, hand lowered. Shovel in left hand.
```

5회차

```
Match the attached chibi pixel art game sprites, chunky square pixels, thin dark navy outline and cel shading lit upper left. Same olive green digital camouflage uniform, round camo helmet, orange armband, dark gloves, boots. New original field engineer, distinctive brown leather belt with bulky tool pouches and silver wrench, broad steel shovel with long wood shaft and D handle, tied tan burlap sandbag. No weapons, mines, insignia, stars, badges, flags, symbols, text, effects, shadows, floor, pink or purple on figure. Solid flat #ff00ff magenta background.
Landscape 3:2 image split into TWO equal halves with wide clear empty magenta margins. No divider or borders. LEFT HALF centered: single front-facing waist-up portrait of the engineer from second reference in exact style and crop of first reference, unmasked determined young adult face, holding steel shovel upright blade visible beside head and hugging small sandbag. Helmet fully visible. RIGHT HALF centered: one bold isolated inventory icon, JUST a silver shovel laid diagonally across a tan tied sandbag. No people on right. Both illustrations entirely contained in their own half.
```

- [x] 적 커밋 f941a32 이후 공병 7키 반영. 원래 index·장부 항목이 기준 커밋과 같은지 대조했다. Chrome과 5186 서버 종료.

### 기관총조 추가 요청

- [x] 새 요청 1회 성공, 거절 0회. 누적 6/12회(성공 5장, 거절 1회). 보병·돌격병·지정사수 걷기 시트 참조. 사격과 피격 묘사를 빼고 장비 운반·거치·균형 잡기·앉아 쉬기로 바꿨다.
- [x] art/source/_a133/mgteam.png 3열×2행 중 walk 1·2, attack 4·5, hit 3, down 6. 여섯 자세 전부 사용하고 중복·폐기 없음. 원본과 분할 PNG는 git 제외. 보행 시 총열 포함 104px, 키별 meta.json으로 중심 보정.
- [x] 5웨이브와 비교 화면을 촬영하고 5186 서버 및 브라우저 종료. 이전 거절 안내의 요청 식별자를 티켓에서 삭제했다.

```
Create one pixel-art game animation reference sheet with six quiet noncombat poses of the same fictional country's adult machine gun soldier for our mobile game. Use the attached game art as style reference. Chibi proportions, large head, short legs, dark navy outline, chunky pixels, simple cel shading from top left, muted olive brown uniform, dark boots. Broad padded shoulders, very wide brim plain steel helmet, small brown utility pack. Distinct silhouette with a long machine gun longer than his height with folded bipod carried diagonally over shoulder. Front three-quarter slightly overhead camera.
Landscape 3:2 canvas. Strict invisible grid THREE columns by TWO rows, one complete figure in each square with generous empty margins, identical scale. Solid flat magenta #ff00ff backdrop, no ground shadow or grid.
Top row left to right: 1 walking toward bottom carrying machine gun over shoulder barrel tilted up to right, left foot forward. 2 same with right foot forward. 3 stepping back to find balance with one hand out, machine gun still slung.
Bottom row left to right: 4 low kneeling at rest behind stationary machine gun on bipod facing sideways to screen right slightly down, hands resting on knees. 5 same but torso leaning forward slightly, head above gun. 6 sitting quietly on ground, head bowed, machine gun set down beside him.
No firing, aiming, combat, injuries, distress, falling, effects, ammunition, markings, real insignia, epaulettes, stars, red bands, flags, letters, logos, pink or purple on character.
```

### 아군 기관총사수 추가 요청

- [x] 7회차 성공. 공병·소총수·저격수 대기 그림 참조, 4열 3행의 뒷모습 12자세 전부 사용. 대기 2, 공격 3, 피격 1, 앉기 2, 진급 4 순서다. 총구를 위로 향하게 하고 오른손 경례가 되도록 진급 4장만 좌우 반전했다. 반전으로 진급 중에는 탄통 위치도 바뀐다.
- [x] 8회차 성공. 공병 카드와 7회차 참조, 왼쪽은 상반신 카드, 오른쪽은 탄통 아이콘으로 사용. 추가 거절·폐기 없음. 누적 8/12회(성공 7장, 거절 1회). 원본 allymg.png와 mgportrait.png는 art/source/_a133 아래에만 둔다.

7회차

```
Original fictional allied adult machine gunner for our mobile game. Match the attached game sprites' chibi proportions, short legs and large head, crisp chunky pixel art, thin dark navy outlines, upper left cel lighting. Olive green digital camouflage, round brimless camo helmet, orange armband, dark gloves, large rectangular olive ammunition box on left hip. Long dark machine gun with a bipod. Solid flat #ff00ff magenta background. No firing, bullets, flash, effects, injuries, pain, text, logos, stars, flags, red bands, insignia, shadows on ground, purple or pink on figure.
Single landscape 3:2 game sprite sheet. STRICT invisible grid FOUR columns by THREE rows. Twelve separate full-body poses of same man centered each cell with wide empty margins. Constant scale. High three-quarter overhead view FROM BEHIND facing top of screen, only BACK of helmet visible, NO FACE. Long machine gun longer than body at his right, barrel points UP toward top edge of image away from viewer, deployed bipod feet splayed wide.
Row 1: 1 low kneeling behind machine gun on bipod, 2 subtle breathing variation, 3 hands gripping machine gun, 4 leans forward lower holding it.
Row 2: 5 starts to straighten still kneeling with hands on gun, 6 steps back spreading one arm for balance, 7 sitting with gun laid beside him, 8 seated head bowed quietly.
Row 3: four standing poses with gun upright beside left shoulder: at attention, raising right hand, salute at helmet, lower right hand.
```

8회차

```
Original fictional allied adult machine gunner for our mobile game. Match the attached game sprites' chibi proportions, short legs and large head, crisp chunky pixel art, thin dark navy outlines, upper left cel lighting. Olive green digital camouflage, round brimless camo helmet, orange armband, dark gloves, large rectangular olive ammunition box on left hip. Long dark machine gun with a bipod. Solid flat #ff00ff magenta background. No firing, bullets, flash, effects, injuries, pain, text, logos, stars, flags, red bands, insignia, shadows on ground, purple or pink on figure.
One landscape 3:2 image with two separate illustrations. LEFT half: one front-facing waist-up character card portrait of this machine gunner, same framing as reference portrait, full helmet visible, confident calm determined face, carrying the machine gun vertically at his shoulder pointing up, visible folded bipod, brass ammunition belt across torso. No shovel or sandbag. RIGHT half: a single inventory icon showing only a closed olive green metal ammunition box with handle and a short golden cartridge belt draped across it. Strong bold silhouette, readable when tiny. Clean margins on every side around each illustration, no overlap, no divider, no border.
```

### 적 기관총조 거치 방향 수정

- [x] 9회차 성공. 걷기 시트와 지정사수·돌격병 공격 시트를 참조해 정면으로 바꿨다. 104px 높이로 환산한 총구가 y≈83이라 불빛 중심 y=64와 약 19px 차이가 나서 수정용으로만 사용했다.
- [x] 10회차 성공. 9회차를 참조해 총구를 양손 사이로 높이고 양각대를 늘렸다. 누적 10/12회(성공 9장, 거절 1회). art/source/_a133/mgset.png와 mgset2.png는 git 제외. 후자의 두 자세를 6회차 4·5번 대신 사용했다.
- [x] enemy_mgteam_attack만 matchFirstFrame으로 걷기 높이 104px에 맞췄다. 발끝 y=116 기준 총구는 두 컷 모두 (64,64) 부근이다. 5웨이브와 11종 비교·실루엣을 다시 촬영했다. 나머지 25키와 전투 코드는 유지했다.

9회차

```
Draw exactly two separate pixel-art game sprites, one per half of a wide 2:1 canvas. Same fictional army machine gun soldier as the first reference, identical plain broad-brim brown steel helmet, olive brown uniform, brown pouches and boots. Match chunky chibi pixels, navy outline and colors. FRONT view from slightly above. Use the middle poses of the other references for direction.
Two quiet stationary poses of this soldier kneeling behind his machine gun on its deployed bipod, facing the bottom of the screen. No firing or recoil. The barrel is foreshortened, coming toward the viewer and slightly downward, NOT sideways. Show the dark round muzzle dead center horizontally just BELOW his face, at chest level about halfway down the figure. Two long wide splayed bipod legs form a large open triangle extending down to the level of his knees on the ground. Keep the face high above the gun. In the left sprite his hands rest on the grips; in the right sprite he settles slightly lower with bent elbows. Gun and bipod stay fixed in both poses. Large wide helmet, compact short legs.
Same scale and baseline. No touching or cropping, generous solid flat #ff00ff magenta margin all around both poses. No floor shadow, flashes, smoke, bullets, effects, injuries, text, badges, markings, stars, logos, flags, red bands or pink or purple on character.
```

10회차

```
Edit this original mobile game pixel-art pair of a fictional army machine gunner. Keep the exact same two kneeling soldiers, broad brim steel helmets, faces, uniforms, colors and solid #FF00FF background. No firing, no flash, no smoke, no recoil, no lettering or markings. Correct the height of BOTH guns for a fixed game animation anchor. Raise the front end of each stationary machine gun so the circular front opening is centered precisely BETWEEN the two hands, at chest height just under the chin. Show the barrel very foreshortened, looking almost directly into the round end, centered horizontally. The bipod legs must now be substantially LONGER and spread out from between the hands down past the knees, like a tall capital A. Keep feet of bipod fixed at the original ground level. The gun opening must be halfway between top of helmet and ground, not down by the knees. Same wide two-frame sheet with wide empty margins.
```

## 결과 보고

- docs/shots/A-133-mgteam-fire.png는 ?scene=battle&wave=5&unlock=all&supply=99&seed=42 에서 소총수를 첫 열 가운데 줄에 놓고 촬영했다. 왼쪽 위 기관총조가 정면을 향해 거치한 순간이다. 배너가 없는 장면에서 불빛이 눈을 가리지 않고 얼굴 아래 양손 사이 총구에 겹친다. 탄은 같은 열 아래쪽으로 진행한다.

- docs/shots/A-133-mg.png는 ?scene=battle&unlock=all&supply=99&seed=42 에서 구매 후 문기관을 둘째 열 앞줄에 배치하고 다시 리롤한 화면이다. 배치 유닛과 상점 카드가 함께 보인다. 위쪽 총열과 벌어진 양각대로 소총수·저격수·공병 및 적 기관총조와 구분된다. 문기관의 진급·피격·앉기는 시트로 확인했고 실제 전투 재생은 확인하지 못했다.

- docs/shots/A-133-mgteam.png는 ?scene=battle&wave=5&seed=42 전투 중 왼쪽 첫 열의 기관총조다. 넓은 철모와 어깨 위 사선 총열, 낮은 거치 자세와 양각대를 비교·실루엣 화면에서 확인했다. 실제 전투에서 기관총조의 피격·퇴장 순간은 확인하지 못했다.

- 바뀐 파일은 public/assets의 PNG 26개와 index.json, art/LEDGER.json, art/source의 키별 meta.json, 티켓과 증빙이다. 전투 코드·처리 도구 변경 없음.
- npm run verify 통과. 32개 파일 491개 테스트, 에셋 137키, 빌드 성공(청크 크기 경고). git diff --check 통과.
- docs/shots/A-133-compare.png와 A-133-silhouette.png에서 기존 6종과 새 5종의 이동·공격을 비교했다. 각진 배낭, 외투와 팔, 삽날이 검은색에서도 구분된다.
- 사용자 확인 방법은 `?scene=battle&wave=6&unlock=all&supply=99&seed=42`에서 작전 카드 선택 후 리롤, 공병 구매와 배치, 전투 투입이다. docs/shots/A-133-shop.png, A-133-placed.png, A-133-battle.png에 각각 상점·공병 배치·폭파조와 지휘관 출현을 기록했다.
- 삽질과 상자 설치는 프레임 비교로 확인했다. 실제 수리·설치 순간, 전 동작 재생 및 안드로이드 기기에서는 확인하지 못했다.

## 인계 메모

적 기관총조와 아군 기관총사수까지 반영했다.
