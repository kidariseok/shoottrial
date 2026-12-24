# T-131 v2 전투 화면

상태: 진행 중
담당: Claude Code (별도 세션)

## 목표

전투 중 어떤 적도 UI에 가려지지 않고, 처음 하는 사람도 지금 무엇을 해야 하는지 알며, 새 명령과 작전 카드를 엄지로 쓸 수 있다.

## 선행

- T-130의 빈 구현(기준 브랜치에 들어 있음)

## 소유 경로

- `src/ui/screens.ts`
- `src/ui/helpers.ts`
- `src/ui/style.css`
- `src/ui/battle-v2.css`
- `src/ui/demo.ts`
- `tests/ui.test.ts`
- `tests/ui-v2.test.ts`
- `tests/ux-edge-cardbay.test.ts`
- `docs/tickets/T-131-v2-battle-ui.md`
- `docs/shots/`

## 허용 의존성

- 없음

## 참고 문서

- `docs/V2-DESIGN.md` 전체 (GDD §5·§3.2보다 우선한다) 특히 §4·§5·§10
- `docs/TECH.md` §3·§8
- `docs/tickets/T-126-ux-edge-cardbay.md`

## 할 일

1. 시너지 목록이 1열을, 화력 지원 버튼이 5열 위쪽을 가리는 문제를 없앤다. 전투 중에는 적이 지나는 자리에 불투명한 UI를 두지 않는다
2. 전투 단계 하단에 명령 바: 지휘력 막대, 전원 엄폐, 수류탄, 화력 지원, 집중 사격 재사용 표시. 비용이 모자라면 흐리게, 위치를 고르는 중이면 강조. 콜백이 없으면 그 버튼을 그리지 않는다
3. 준비 단계에 엄폐물 세우기 버튼(보급 비용 표시)
4. `chooseOrder`: 3장 선택창(이름·한 줄 설명·스타일·등급). 고른 카드는 HUD에 작게 남는다
5. 보스 체력 막대, `coach` 첫 판 안내 말풍선
6. 결과 화면: 도달 웨이브·처치·가장 활약한 점이 한눈에 보이게 다듬는다
7. `ui/demo.ts`에 새 화면을 볼 수 있는 `uiStep`을 추가한다

## 검증 명령

- `npm run verify`

## 완료 조건

- [ ] 360×780, 393×852, 430×932에서 캡처하고 Safe Area 밖으로 나간 요소가 없다
- [ ] 누르는 영역은 44px 이상
- [ ] 스크린샷 `docs/shots/T-131-*.png`
- [ ] `npm run verify` 통과

디버그 URL: `?scene=ui&uiStep=<이름>`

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
