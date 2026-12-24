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

- [ ] 봇 측정표를 진행 기록에 붙인다
- [ ] 규칙마다 `tests/rules-v2.test.ts` 검사
- [ ] `npm run verify` 통과

디버그 URL: `?scene=battle&wave=5&unlock=all&supply=30`

> `src/ui/`와 `src/data-fx.ts`는 공용 약속의 빈 구현을 넣는 데만 고친다. 그 뒤에는 T-131·T-132 소유다.

## 질문

<!-- 막히거나 결정이 필요하면 "- [ ] ..."로 적는다. -->

## 진행 기록

- 기준 브랜치: `kidariseok/v2-battle`
- 브랜치: (시작할 때 적는다)

## 결과 보고

- 바뀐 파일:
- 검증 결과:
- 스크린샷:
- 확인하지 못한 점:
- 다음 제안:
