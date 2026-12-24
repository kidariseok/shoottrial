# T-130 v2 전투 핵심: 예고·엄폐·부상 복귀·명령

상태: 진행 중
담당: Claude Code (총괄 세션, 레인 A)

## 목표

원거리 적을 유지한 채, 플레이어의 대응(예고 끊기·엄폐·명령)에 따라 승패가 갈리는 전투를 만든다. 봇 기준은 V2-DESIGN §8이다.

## 선행

- 없음

## 소유 경로

- `src/battle/`
- `src/rules.ts`
- `src/data.ts`
- `src/stages.ts`
- `src/debug.ts`
- `src/main.ts`
- `src/audio.ts`
- `tests/`
- `scripts/playtest/`
- `docs/V2-DESIGN.md`
- `docs/tickets/`
- `src/ui/screens.ts`
- `src/ui/helpers.ts`
- `src/data-fx.ts`

## 허용 의존성

- 없음

## 참고 문서

- `docs/V2-DESIGN.md` 전체 (GDD §5·§3.2보다 우선한다)
- `docs/TECH.md` §7·§8

## 할 일

1. RPG병·지정사수 조준 예고와 취소(기절·밀림·제압)
2. 아군 모래주머니와 적 잔해 엄폐, 측면·폭발 예외
3. 부상과 전투 중 복귀
4. 지휘력과 집중 사격·전원 엄폐·수류탄
5. 작전 카드
6. 봇이 새 조작을 쓰게 고치고 §8 목표로 난이도 조정

## 검증 명령

- `npm run verify`

## 완료 조건

- [x] 봇 측정표(V2-DESIGN §8에 붙였다)
- [x] 규칙마다 `tests/rules-v2.test.ts` 검사
- [ ] `npm run verify` 통과

디버그 URL: `?scene=battle&wave=5&unlock=all&supply=30`

> `src/ui/`와 `src/data-fx.ts`는 공용 약속의 빈 구현을 넣는 데만 고친다. 그 뒤에는 T-131·T-132 소유다.

## 질문

<!-- 막히거나 결정이 필요하면 "- [ ] ..."로 적는다. -->

## 진행 기록

- 기준 브랜치: `kidariseok/v2-battle`
- 브랜치: `kidariseok/v2-battle` (main 26ee971에서 만들고 PR 58·54의 브랜치를 병합했다)
- [x] 1 조준 예고와 취소: RPG 1.6초, 지정사수 1.2초. 로켓은 예고한 자리로 날아가 0.35초 뒤 터진다(`enemies.ts` startAim·tickRockets)
- [x] 2 엄폐: `src/battle/cover.ts`. 처음 값(HP 260, 폭발 무시, 매번 재구매)은 투자할수록 손해였다. 집계해 보니 직사의 65%가 부서진 뒤에 들어와서 HP 800, 폭발 60% 감소, 웨이브 끝 자동 복구로 바꿨다
- [x] 3 부상 복귀: 8초(+5초씩), HP 40%, 의무병이 곁에 있으면 0.6배
- [x] 4 지휘력과 명령 3종. 5 작전 카드 17장(2·4·6·8웨이브)
- [x] 6 봇이 명령·엄폐·작전 카드를 쓴다. 측정표는 V2-DESIGN §8
- 난이도 값: 적 HP 증가 0.5→0.45, 적 피해 증가 0.1→0.08
- 디버그 URL: `?orders=ap,he`(작전 카드를 가진 채 시작)
- 다음: T-131·T-132·A-130 병합 뒤 새 그림을 `ART.enemy`에 연결하고(돌격병·방패병·지정사수의 색 덧칠과 이름표 제거), 합친 화면을 확인한다

## 결과 보고

- 바뀐 파일:
- 검증 결과:
- 스크린샷:
- 확인하지 못한 점:
- 다음 제안:
