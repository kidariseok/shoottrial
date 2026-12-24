// 훈장 그림(결과 화면·관물대·전역증이 함께 쓴다). T-143이 속을 채운다
import { MEDALS, type MedalId } from '../data-career'

// got이 false면 아직 받지 못한 훈장(어두운 윤곽)이다. 크기는 부르는 쪽 CSS가 정한다(기본 96×120)
export function medalIcon(id: MedalId, got = true): HTMLElement {
  const box = document.createElement('div')
  box.className = `medal${got ? '' : ' medal-locked'}`
  box.textContent = MEDALS[id].name.slice(0, 2)
  return box
}
