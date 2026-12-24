# A-130 v2 새 적 3종과 엄폐물 그림

상태: 진행 중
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

- [ ] `?scene=gallery`에서 새 키가 모두 보인다
- [ ] 실존 국가의 국기·견장·부대 마크, 제조사 로고, 피 표현이 없다
- [ ] 만든 횟수와 지시문을 진행 기록에 적는다
- [ ] 스크린샷 `docs/shots/A-130-*.png`
- [ ] `npm run verify` 통과

디버그 URL: `?scene=gallery`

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
