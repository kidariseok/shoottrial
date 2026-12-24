# A-130 v2 새 적 3종과 엄폐물 그림

상태: 완료(전투 연결은 T-130)
담당: Claude Code (별도 세션) + Codex `gpt-6.3-astra` 이미지 생성

## 목표

돌격병·방패병·지정사수가 색이 아니라 실루엣으로 구분되고, 모래주머니와 잔해가 온전·반파·파괴로 보인다.

## 선행

- 없음

## 소유 경로

- `public/assets/`
- `art/LEDGER.json`
- `art/source/`
- `src/assets.ts`
- `scripts/assets.mjs`
- `scripts/assets-check.mjs`
- `tests/assets.test.ts`
- `tests/assets-pipeline.test.ts`
- `docs/tickets/A-130-v2-art.md`
- `docs/shots/`

## 허용 의존성

- 없음

## 참고 문서

- `docs/V2-DESIGN.md` 전체 (GDD §5·§3.2보다 우선한다) 특히 §2·§10
- `docs/ART.md` 전체
- `docs/tickets/A-105-motion-art.md` (기존 그림 제작 지시문)

## 할 일

1. 기존 보병 그림을 기준으로 화풍·크기·시점을 맞춘다. 적은 앞모습(아래를 본다)
2. 적 3종 × `walk`(4프레임)·`attack`(3)·`hit`(1~2)·`down`(1~3), `cover_sandbag`·`cover_rubble`(각 3프레임, 한 프레임 128×64)
3. 한 장에 여러 자세를 담는 시트로 요청해 호출 수를 줄인다. **이미지 생성은 모두 합쳐 12번을 넘기지 않는다**
4. 기존 처리 도구로 자르고 `index.json`·`LEDGER.json`을 갱신한다

## 검증 명령

- `npm run verify`

## 완료 조건

- [x] `?scene=gallery`에서 새 키가 모두 보인다
- [x] 실존 국가의 국기·견장·부대 마크, 제조사 로고, 피 표현이 없다
- [x] 만든 횟수와 지시문을 진행 기록에 적는다
- [x] 스크린샷 `docs/shots/A-130-*.png`
- [x] `npm run verify` 통과

디버그 URL: `?scene=gallery`

## 질문

<!-- 막히거나 결정이 필요하면 "- [ ] ..."로 적는다. -->

## 진행 기록

- 기준 브랜치: `kidariseok/v2-battle` (기준 커밋: `5e51b83`)
- 브랜치: `kidariseok/a130-v2-art`, 워크트리: `a130-v2-art` (`moonfish`는 총괄 세션이 쓰는 중이라 따로 만들었다)
- 계획: 한 장에 12자세(4×3 격자)를 담아 병과당 1장, 엄폐물 2종을 1장으로 생성 → 자세별로 잘라 `art/source/<키>/01.png…`에 두고 `node scripts/assets.mjs <키>`로 처리
- [x] 계약에 키 14개 추가(총 128개), 테스트 갱신
- [x] 처리 도구 보강(`scripts/assets.mjs`). 기존 키의 결과는 바뀌지 않는다
  - `cover_*`는 바닥 정렬: 가운데 정렬이면 낮아진 반파·파괴 프레임이 공중에 뜬다
  - `meta.json` 선택 항목 3개: `targetHeight`(기준 자세 높이), `nudgeX`(프레임별 가로 보정), `despill`(테두리에 밴 자홍 제거)
- [x] 이미지 생성 **5회 / 12회** (Codex CLI `gpt-6.3-astra`, 1536×1024, 호출마다 1장. `~/.codex/generated_images`에서 장수를 세어 확인)

| 번호 | 내용 | 참고 그림 | 결과 |
|---|---|---|---|
| 1 | 돌격병 12자세 | 보병 기준 시트, 보병 걷기 원본 | 사용 |
| 2 | 방패병 12자세 | 보병 기준 시트, 1번 | 버림: 방패가 어깨보다 좁아 검은 실루엣이 돌격병과 같았다 |
| 3 | 지정사수 12자세 | 보병 기준 시트, 1번 | 사용 |
| 4 | 모래주머니·잔해 각 3단계 | 보병 기준 시트, 1번 | 사용 |
| 5 | 방패병 다시: 방패만 크게 | 보병 기준 시트, 1번, 2번 | 사용 |

- 처리에서 고친 것(다시 만들지 않았다): 돌격병 높이 84px(96px이면 머리가 보병보다 크다), 지정사수 102px(총구 포함), 방패병 98px. 방패 철판에 밴 보랏빛을 `despill`로 회색으로 돌렸다
- 원본 시트는 이 워크트리의 `art/source/_a130/*.png`, 자른 자세는 `art/source/<키>/NN.png`에 있다. 둘 다 git에 올라가지 않는다

### 지시문

모든 호출 앞에 붙인 말:

```
Use your built-in image generation tool EXACTLY ONCE to make one single image. Usage is limited: do not make variants, do not retry, do not edit the result, even if it is imperfect. After it is generated, copy the original file (unmodified) to the relative path given at the end. Do not change any other file. Then reply only with the relative path and the pixel size.

IMAGE BRIEF
```

병과 시트(1·2·3·5번) 뒤에 붙인 말. 1번은 STYLE의 두 번째 문장이 "The attached images show the basic rifleman of the same fictional army; this is a different specialist of that army."였다:

```
STYLE: match the attached reference images exactly: the same chibi pixel-art proportions (large head about 40 percent of body height, short legs), the same chunky pixel size, the same thin dark navy (#1b1d26) outline thickness, the same muted olive-brown palette and simple cel shading, light from the top-left. The first attached image shows the basic rifleman and the second shows the finished 12-pose sheet of the assault trooper, both of the same fictional army; draw a DIFFERENT specialist of that army, using the second image as the exact guide for pixel size, outline, shading, head size, cell layout and margins, but not for clothing or weapon. Same three-quarter top-down view: every pose is seen from the FRONT, the soldier faces the viewer and advances toward the bottom of the image.

LAYOUT: landscape 3:2 image. A strict invisible grid of 4 columns x 3 rows, exactly 12 poses of the SAME soldier, one pose centered in each cell. Same scale in all 12 cells. In each row all feet rest on the same baseline. Every pose, including the weapon and lying poses, stays fully inside its own cell with a wide empty magenta margin on all sides; no pose touches or overlaps another cell or the image edge. No grid lines, no numbers, no labels.

BACKGROUND: perfectly flat solid magenta #FF00FF everywhere, no gradient, no floor, no cast shadow, no glow.

DO NOT DRAW: muzzle flash, smoke, dust, motion lines, impact stars, blood, wounds, text, letters, numbers, logos, flags, national emblems, stars, insignia, unit patches, cap badge, watermark or sparkle. The army is fictional. Do not use pink, purple or magenta on the soldier. Falling is shown simply as sitting down and lying down, no pain or gore.
```

1번 돌격병:

```
Pixel-art sprite sheet for a vertical mobile defense game: "assault trooper", a fast close-range attacker of a fictional army.

CHARACTER (identical in all 12 poses): wears a rounded dark olive-brown steel helmet with a chin strap and goggles pushed up on the front of the helmet, a dark brown scarf covering the neck, a slim dark tactical vest over the olive-brown uniform, sleeves rolled up, knee pads, dark boots. Carries a very SHORT compact submachine gun with a short barrel, held low and close in both hands. SILHOUETTE KEY: the whole body leans strongly forward in a crouched running posture, head thrust forward and low, knees bent, wide stride, compact and aggressive, clearly different from an upright rifleman.

THE 12 POSES, left to right, top to bottom:
Row 1 (sprinting run cycle, loops): 1 right foot forward contact, 2 passing pose body low, 3 left foot forward contact, 4 passing pose body low.
Row 2: 5 attack start: same crouched run stance with gun pulled in; 6 attack peak: braced wide low stance, short gun thrust straight out toward the viewer/bottom, shoulders recoiling; 7 attack recover: gun lowering, back to run stance; 8 hit A: flinches, upper body knocked back, head turned.
Row 3: 9 hit B: recovering toward the crouched run stance; 10 down A: staggering back on bent knees; 11 down B: dropped to knees and one hand, gun on the ground side; 12 down C: lying flat on the ground on his back, eyes closed, calm, horizontal, compact.
```

2번 방패병(버림):

```
Pixel-art sprite sheet for a vertical mobile defense game: "shield bearer", a slow heavy front-line soldier of a fictional army.

CHARACTER (identical in all 12 poses): wears a heavy dark olive-brown steel helmet with a flat dark visor strip pushed up, thick padded olive-brown armor coat with shoulder pads, dark gloves, heavy boots. Holds in front of the body a HUGE plain rectangular steel ballistic shield, dark gunmetal gray with a lighter worn edge, riveted frame and one narrow horizontal viewing slit near the top. The shield is completely blank: no symbol, no text, no paint marks. A small pistol is held in the other hand beside the shield edge. SILHOUETTE KEY: the big flat shield covers the body from chin to shins, so the figure reads as a wide solid gray rectangle with only the helmeted head and eyes above it and the boots below it. The shield always faces the viewer. Total width including shield no more than 75 percent of total height.

THE 12 POSES, left to right, top to bottom:
Row 1 (slow heavy walk cycle, loops): 1 right foot forward contact, 2 passing pose body slightly lower, 3 left foot forward contact, 4 passing pose body slightly lower. The shield stays steady in front, bobbing only a little.
Row 2: 5 attack start: walking stance behind the shield, pistol raised next to the shield edge; 6 attack peak: pistol arm extended past the side edge of the shield, aiming straight toward the viewer/bottom, small recoil; 7 attack recover: pistol pulled back behind the shield, walking stance; 8 hit A: knocked back a little, shield tilted, head ducking behind it.
Row 3: 9 hit B: bracing the shield again, back toward walking stance; 10 down A: staggering, shield slipping to one side; 11 down B: dropped to one knee, leaning on the lowered shield; 12 down C: lying flat on the ground on his back, eyes closed, calm, the shield lying flat right next to him, partly under his arm, compact.
```

3번 지정사수:

```
Pixel-art sprite sheet for a vertical mobile defense game: "designated marksman", a patient long-range shooter of a fictional army.

CHARACTER (identical in all 12 poses): wears a loose camouflage cloak with a deep hood over the head, made of ragged strips of cloth and dry grass in muted olive, moss green and tan, the ragged hem reaching the knees and covering the shoulders and arms; the face is half in shadow under the hood with a dark scarf over mouth and nose, only the eyes visible; dark boots. Carries a VERY LONG slim bolt-action scoped rifle with a wooden stock and a long thin barrel wrapped in cloth strips. SILHOUETTE KEY: a shaggy triangular cloaked shape with a hood instead of a cap or helmet, and a rifle almost as long as the soldier is tall. To keep every pose narrow, the long rifle is carried steeply upright, close to the body, barrel pointing up past the shoulder in the walking poses, and in the aiming pose it points down toward the viewer/bottom of the image, foreshortened. Total width no more than 75 percent of total height.

THE 12 POSES, left to right, top to bottom:
Row 1 (careful stalking walk cycle, loops): 1 right foot forward contact, 2 passing pose body slightly lower, 3 left foot forward contact, 4 passing pose body slightly lower. The cloak hem sways gently.
Row 2: 5 attack start: standing in the walking stance, rifle coming down from the shoulder; 6 attack peak: kneeling on one knee, eye on the scope, long rifle aimed straight toward the viewer/bottom, holding steady; 7 attack recover: rising, rifle going back up toward the shoulder; 8 hit A: flinches, upper body knocked back, hood shaking.
Row 3: 9 hit B: recovering toward the walking stance; 10 down A: staggering back on bent knees; 11 down B: dropped to knees, rifle lowered beside him; 12 down C: lying flat on the ground on his back covered by the cloak, eyes closed, calm, rifle lying close along the body, compact.
```

4번 엄폐물:

```
Pixel-art sprite sheet for a vertical mobile defense game: two kinds of battlefield cover objects, each shown in three damage states. No people, no weapons.

STYLE: match the attached reference images: the same chunky pixel size, the same thin dark navy (#1b1d26) outline thickness, the same muted military palette and simple cel shading, light from the top-left. Three-quarter top-down view as in a vertical defense game: you see the front face and a little of the top.

LAYOUT: landscape 3:2 image. A strict invisible grid of 3 columns x 2 rows, one object centered in each cell, everything fully inside its cell with a wide empty magenta margin; nothing touches another cell or the image edge. In each row all three objects have the same total width, are drawn at the same scale and rest on the same ground baseline. Each object is WIDE and LOW: width is about twice the height. No grid lines, no labels.

Row 1, SANDBAG WALL (friendly side cover), light tan burlap sandbags:
1 intact: a neat low wall of three stacked rows of plump tied sandbags, about 11 bags, slightly curved, sturdy.
2 half destroyed: same wall and same width, top row gone, a gap in the middle, several bags torn with sand spilling out, about 60 percent of the intact height.
3 destroyed: same width, only a flat low heap of torn empty burlap and spilled sand, about 30 percent of the intact height, one connected flat pile.

Row 2, RUBBLE BARRICADE (enemy side cover), cold gray broken concrete, clearly different from the tan sandbags:
4 intact: a chunky barricade of broken gray concrete blocks with bent rusty steel bars and a cracked concrete barrier piece, sturdy.
5 half destroyed: same width, cracked and collapsed in the middle, smaller chunks, about 60 percent of the intact height.
6 destroyed: same width, only a flat low heap of small gray concrete chunks and dust-colored gravel, about 30 percent of the intact height, one connected flat pile.

BACKGROUND: perfectly flat solid magenta #FF00FF everywhere, no gradient, no floor, no cast shadow, no glow.
DO NOT DRAW: people, fire, smoke, dust clouds, explosions, text, letters, numbers, logos, flags, emblems, warning signs, watermark or sparkle. Do not use pink, purple or magenta on the objects, no bright red or orange.
```

5번 방패병:

```
Pixel-art sprite sheet for a vertical mobile defense game: "shield bearer", a slow heavy front-line soldier of a fictional army. The THIRD attached image is the previous version of this same soldier. Keep the same helmet with dark visor strip, the same padded olive-brown coat, gloves, boots, pistol, face and colors, the same 12 poses in the same order. CHANGE ONLY THE SHIELD: it is far too small there.

THE NEW SHIELD: a HUGE full-body rectangular ballistic wall shield, much WIDER THAN THE SHOULDERS on both sides and reaching from just under the eyes all the way down to the ankles. It hides the arms, the shoulders, the torso and the legs completely. In the walking and attack poses the ONLY visible parts of the soldier are the helmet and eyes above the top edge, the two boot tips below the bottom edge, and in the attack poses one gloved hand with the pistol. The shield is a flat upright rectangle, about 1.25 times as wide as the helmet and about 60 percent of the total figure height, with straight vertical sides and square corners. SILHOUETTE KEY: filled in solid black, the figure must look like a big straight-sided rectangular block with a round helmet on top. Dark gunmetal gray plate with a lighter worn riveted frame and one narrow horizontal viewing slit near the top. Completely blank: no symbol, no text, no paint marks. Total width of each standing pose no more than 80 percent of its height.

THE 12 POSES, left to right, top to bottom:
Row 1 (slow heavy walk cycle, loops): 1 right boot forward, 2 passing pose slightly lower, 3 left boot forward, 4 passing pose slightly lower. The huge shield stays upright and steady in front.
Row 2: 5 attack start: pistol hand appears at the upper side edge of the shield; 6 attack peak: pistol hand reaches past the side edge aiming straight toward the viewer, small recoil, feet braced; 7 attack recover: pistol hand pulling back behind the shield; 8 hit A: knocked back a little, the whole huge shield tilted sideways, head ducking behind it.
Row 3: 9 hit B: shield upright again, bracing; 10 down A: staggering, the huge shield tilting further; 11 down B: dropped to one knee behind the shield standing on the ground, leaning on it; 12 down C: lying flat on his back on the ground, eyes closed, calm, the huge shield lying flat over his body like a blanket, only the helmeted head and the boots sticking out, compact.
```
## 결과 보고

- 바뀐 파일: `src/assets.ts`(키 14개 추가, 총 128개), `scripts/assets.mjs`, `tests/assets.test.ts`, `tests/assets-pipeline.test.ts`, `public/assets/`(새 PNG 14장, `index.json`), `art/LEDGER.json`, `art/source/`(`meta.json` 14개, `README.md`)
- 새 키와 프레임 수

| 키 | walk | attack | hit | down |
|---|---|---|---|---|
| `enemy_assault_*` (128×128) | 4 | 3 | 2 | 3 |
| `enemy_shield_*` (128×128) | 4 | 3 | 2 | 3 |
| `enemy_marksman_*` (128×128) | 4 | 3 | 2 | 3 |

| 키 | 프레임 | 기준점 |
|---|---|---|
| `cover_sandbag` (128×64) | 3: 온전·반파·파괴 | 바닥 중앙(그림 맨 아랫줄이 땅) |
| `cover_rubble` (128×64) | 3: 온전·반파·파괴 | 바닥 중앙 |

- 전투에 이을 때(T-130)
  - 적 발 기준선은 기존과 같은 y=116이다. 공격은 3프레임이고 가장 큰 동작은 2번째(번호 1)다
  - 엄폐물은 `setOrigin(0.5, 1)`로 두고, 재생하지 말고 HP에 따라 `setFrame(0·1·2)`로 바꾼다. 갤러리에서는 세 단계가 차례로 재생돼 보인다
  - 색을 입히던 처리(tint)는 새 그림에 쓰면 색이 겹치니 뺀다
    - 단, `src/battle/enemies.ts`의 `spawnEnemy`는 `ENEMIES[...].tint`가 있을 때만 병과 이름표와 방패병의 코드 방패 사각형도 그린다(2026-12-24 코드로 확인). `tint` 값을 지우면 이름표도 사라지고, 남기면 방패 사각형이 새 방패 그림 위에 겹친다. 이름표를 남길지 먼저 정하고 조건을 나눈다
  - 지금은 `src/data.ts`의 `ART.enemy`에서 세 병과가 `id: 'inf'`를 가리켜 새 그림이 전투에 나오지 않는다. `id`를 `assault`·`shield`·`marksman`으로 바꾸면 된다(`move: 'walk'`, `act: 'attack'`은 그대로)
- 검증 결과: `npm run verify` 종료 코드 0(테스트 408개, 에셋 111개 검사, 빌드 성공). 첫 실행은 다른 작업과 겹쳐 기존 시간 제한(5초) 테스트 3개가 시간 초과로 실패했고, 단독으로 다시 돌려 모두 통과했다. 새 프레임 전부 발끝 y=116, 엄폐물 바닥 y=63. 도구 변경 전후로 기존 그림 8종의 처리 결과가 바이트까지 같다
- 스크린샷: `docs/shots/A-130-gallery.png`(`?scene=gallery`), `docs/shots/A-130-lineup.png`(실제 배경 위 1배 크기·흑백·검은 실루엣 비교. 갤러리 화면이 아니라 그림을 합성한 것), `docs/shots/A-130-frames.png`(전체 프레임)
- 확인하지 못한 점: 실제 전투 화면(연결 전이라 볼 수 없다), 폰 실기기
- 다음 제안: `docs/ART.md` §4 표에 새 키 14개와 엄폐물 기준점을 적는다(이 티켓의 소유 경로 밖이라 고치지 않았다)
