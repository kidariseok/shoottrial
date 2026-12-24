# A-144 정예 병과 다섯, 새 적 넷, 전선 배경 셋

상태: 진행 중
담당: Codex gpt-6.3-astra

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

- `bg_bridge`: 비 내리는 새벽 강 위의 넓은 콘크리트 다리. 위에서 비스듬히 본 시점은 `bg_gate`와 같다. **가운데 세 열(x 144~576)은 다리 위 도로, 양쪽 끝 한 열씩(x 0~144, 576~720)은 얕은 강물**이다. 위쪽은 적이 오는 강 건너, 아래쪽은 우리 진지(모래주머니와 천막). 병사와 적이 또렷하게 보이도록 가운데는 밋밋하고 어둡게. 자리는 `docs/tickets/T-145-new-enemies.md`의 "안개천의 규칙과 자리"를 따른다: 강과 다리는 배치 구역 바로 위에서 끝나고 그 아래는 우리 쪽 강둑이다. 지금은 코드로 그린 다리가 나오므로(`?scene=battle&coach=0&front=bridge`) 그 화면을 찍어 다리 폭과 강둑 선을 똑같이 맞춘다.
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

- [ ] 위의 키와 장부 갱신. 못 만든 것은 빈칸으로 두고 적는다
- [ ] 생성 횟수, 버린 그림, 지시문을 진행 기록에 적는다
- [ ] `docs/shots/A-144-*.png`: 정예와 병장을 나란히 놓은 비교, 새 적과 지금 적의 비교, 검은 실루엣 비교, 안개천 배경 위에 병사와 적을 올린 모습

## 질문

없음. 2026-12-25 사용자가 7차 계획을 승인했다(생성 횟수는 총괄이 정했다).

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
