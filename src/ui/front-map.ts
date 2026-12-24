// 전선 지도(docs/V2-DESIGN.md §6.9): 어디까지 왔고 다음에 어디로 가는지 보고, 나갈 전선을 고른다. T-143이 속을 채운다
import { frontOpen } from '../career'
import { FRONTS } from '../data-career'
import type { Save } from '../save'

// 창 안에 넣을 내용. 갈 수 있는 전선을 고르면 pick을 부른다(저장과 다음 화면은 부르는 쪽이 한다)
export function frontMapBody(s: Save, pick: (front: number) => void): HTMLElement {
  const box = document.createElement('div')
  box.className = 'lobby-panel-stack front-map'
  FRONTS.forEach((f, i) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'mil-btn'
    b.textContent = f.name
    b.disabled = !frontOpen(s, i)
    b.addEventListener('click', () => pick(i))
    box.append(b)
  })
  return box
}
