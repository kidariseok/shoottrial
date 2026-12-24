# T-134 출전 편성

상태: 진행 중
담당: Claude Code (오르카 별도 세션)

## 목표

해금한 카드가 8종을 넘으면 전투에 들어가기 전에 데려갈 8종을 고른다. 지난 편성이 기억돼 있어 버튼 한 번으로 바로 나갈 수도 있다.

## 선행

- 없음. 전투 쪽 연결(할 일 5)만 T-133과 합친 뒤에 한다

## 소유 경로

- `src/squad.ts`
- `src/save.ts`
- `src/debug.ts`
- `src/ui/lobby.ts`
- `src/ui/style.css`
- `tests/squad.test.ts`
- `tests/save.test.ts`
- `tests/debug.test.ts`

예외: `src/data.ts`에는 `UNLOCK` 바로 아래에 `SQUAD` 상수 한 줄만 더한다(수치는 `data.ts`에만 두는 규칙 때문이다. 이 파일의 나머지는 T-133이 고치는 중이다).

## 허용 의존성

- 없음

## 참고 문서

- `docs/V2-DESIGN.md` §6.4·§9(2차 공통 규칙)·§10
- `AGENTS.md`(코드 원칙·화면 원칙)

## 할 일

1. **순수 계산** `src/squad.ts`: `squadPool(unlocked, squad)`
   - 해금이 8종 이하면 전부 돌려준다. 결과 순서는 `CARD_KEYS` 순서다.
   - 소총수는 늘 포함한다. 모르는 id, 해금하지 않은 id, 중복은 버린다. 모자라면 해금한 카드에서 `CARD_KEYS` 순서로 채우고, 넘치면 8종까지만 쓴다.
   - `tests/squad.test.ts`에서 위 경우를 모두 검사한다.
2. **저장**: `Save.squad?: string[]`. `parseSave`가 옮겨 주고, 값이 없거나 형식이 틀려도 저장 전체를 버리지 않는다. 필드가 없는 예전 저장이 그대로 읽히는 검사를 넣는다.
3. **디버그**: `?squad=rifle,mg,...` → `debug.squad`. 편성 화면을 바로 볼 방법도 만들고 주소를 결과 보고에 적는다.
4. **편성 화면**(`src/ui/lobby.ts`): 전투 투입을 누르면 뜬다. 기존 패널과 도감의 모양을 재사용한다.
   - 카드마다 그림(없으면 머리글자), 이름, 비용, 역할(`getCardRoleMeta`)을 보여 준다. 고른 수를 "6 / 8"처럼 보여 준다.
   - 소총수는 고정이고 이유를 짧게 적는다. 8종이 찼을 때 새 카드를 누르면 하나를 빼라고 알려 준다.
   - "이대로 출전"은 8종일 때만 켜진다. 바깥 누르기·닫기·안드로이드 뒤로가기는 출전하지 않고 생활관으로 돌아간다.
   - 390×844와 360×700에서 스크롤해 모든 카드에 닿고, 누르는 곳은 44px 이상이고, Safe Area 안에 있다.
   - 전투 결과 화면의 "다시 투입"은 지난 편성으로 바로 시작한다(지금 동작 유지).
5. **전투 연결(2단계)**: 총괄 세션이 T-133과 합쳤다고 알리면 `BattleScene.startPrep`의 상점 풀에 `squadPool`을 건다. 판 도중 해금한 카드는 그 판의 다음 준비 단계부터 풀에 더한다. 그 전까지는 `src/battle/`을 고치지 않는다.
6. 생활관 설정의 고지 "일부 그래픽은 생성형 AI로 제작되었습니다."를 "일부 그래픽과 소리는 생성형 AI로 제작되었습니다."로 바꾼다.

## 검증 명령

- `npm run verify`

## 완료 조건

- [x] 해금 8종 이하: 편성 화면 없이 바로 전투로 간다
- [x] 해금 9종 이상: 편성 화면 → 8종 선택 → 전투. 다시 들어오면 지난 편성이 골라져 있다 (상점에 8종만 나오는 것은 할 일 5에서)
- [x] 예전 저장(편성 없음)으로 시작해도 이름·해금·기록이 그대로다
- [x] `npm run verify` 통과
- [x] 스크린샷 `docs/shots/T-134-*.png` (두 화면 크기)

디버그 URL: `http://localhost:5184/?scene=walk&unlock=all&uiStep=squad` (편성 화면을 바로 연다. 웹 시작 화면에서 "게임 시작"을 한 번 누른다. `&squad=signal,antitank`로 처음 고른 상태를 바꾼다)

## 질문

<!-- 막히거나 결정이 필요하면 "- [ ] ..."로 적는다. -->

## 진행 기록

- 기준 브랜치: `kidariseok/v2-battle`, 작업 브랜치: `kidariseok/t134-squad`
- [x] 할 일 1~3: `squadPool`, `Save.squad`, `?squad=`와 검사
- [x] 할 일 4: 편성 화면. 8종 이하여도 출전할 때 편성을 저장하고, 저장이 끝난 뒤 전투로 넘어간다(티켓에 없던 결정. 다음에 9종이 되면 쓰던 카드가 골라진 채 열리게 하려는 것이다)
- [x] 할 일 6: 설정 고지 문구
- [ ] 할 일 5: 총괄이 T-133과 합친 뒤 진행. 넣을 줄은 아래 인계 메모

## 결과 보고

- 바뀐 파일: `src/squad.ts`, `src/data.ts`(`SQUAD` 한 줄), `src/save.ts`, `src/debug.ts`, `src/ui/lobby.ts`, `src/ui/style.css`, `tests/squad.test.ts`, `tests/save.test.ts`, `tests/debug.test.ts`, `docs/shots/T-134-*.png`
- 검증 결과: `npm run verify` 통과(테스트 480개). 브라우저에서 고르기·찼을 때 안내·닫기·바깥·뒤로가기·출전·다시 투입·재접속을 눌러 확인. 누르는 곳은 최소 44px
- 예전 저장: 편성 없는 4종 저장은 바로 전투로 가고 이름·해금·최고 웨이브·판 수가 그대로다. 9종 저장은 편성 화면이 뜬다
- 스크린샷: `docs/shots/T-134-squad-390x844.png`, `T-134-squad-360x700.png`, `T-134-full-390x844.png`(찼을 때), `T-134-pick-390x844.png`(6종)
- 사용자 확인 방법: `npx vite --port 5184` 후 위 디버그 URL
- 확인하지 못한 점: 안드로이드 실기기(뒤로가기는 웹에서 같은 `handleBack`을 불러 확인), 실제 새 카드 `mg`·`engineer`(16장 스크롤은 카드를 복제해 확인), 상점이 편성을 따르는지(할 일 5), 아래 제안 코드의 실행
- 다음 제안: 같은 고지가 `src/ui/lobby.ts` 첫 실행 화면과 `src/web.ts` 시작 화면에도 "일부 그래픽은"으로 남아 있고, `src/device.ts`는 "그래픽·텍스트"라고 적는다. 티켓 범위 밖이라 두었다. 함께 바꿀지 정해야 한다

## 인계 메모

할 일 5에서 `src/battle/BattleScene.ts`에 넣을 줄(제안, 실행해 보지 않았다):

1. import: `import { squadPool } from '../squad'`
2. 필드(`pool` 옆): `private squad: CardKey[] = [] // 판을 시작할 때 정한 출전 편성`
3. `begin()`의 `this.unlocked = debug.unlock === 'all' ? ...` 바로 아래: `this.squad = squadPool(this.unlocked, debug.squad ?? sv.squad)`, 이어서 `sv.squad = this.squad`. 판 끝 저장에 함께 남아, 생활관에 들르지 않고 "다시 투입"만으로 7→8→9종이 되어도 직전 판의 8종이 유지된다(없으면 9종째에 통신병이 빠질 수 있다)
4. `startPrep()`의 `this.pool = this.unlocked`를 교체: `this.pool = CARD_KEYS.filter((k) => this.squad.includes(k) || k === this.newUnlock)`

`startPrep`에서 `squadPool(this.unlocked, ...)`를 매번 부르면 안 된다. 판 도중 8종에서 9종이 되면 새 카드가 빠지거나 쓰던 카드가 밀려난다.
