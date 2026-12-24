// T-143 전선 지도의 상태(V2-DESIGN §6.9)
import { describe, expect, it } from 'vitest'
import { frontOpen } from '../src/career'
import { CAREER, FRONTS } from '../src/data-career'
import { defaultSave, type Save } from '../src/save'
import { frontState } from '../src/ui/front-map'

const at = (more: Partial<Save> = {}): Save => ({ ...defaultSave(), ...more })
const labels = (s: Save) => FRONTS.map((_, i) => frontState(s, i).label)

describe('전선 지도', () => {
  it('처음에는 위병소에 있고 나머지는 잠겨 있다', () => {
    expect(labels(at())).toEqual(['지금 여기', '잠김', '잠김', '잠김', '잠김'])
  })

  it('위병소를 끝내면 다음 곳이 열리거나, 전투가 아직 없으면 준비 중이다', () => {
    const s = at({ held: [CAREER.waves, 0, 0, 0, 0] })
    expect(labels(s).slice(0, 3)).toEqual(frontOpen(s, 1) ? ['완료', '지금 여기', '잠김'] : ['지금 여기', '준비 중', '잠김'])
    expect(frontState(s, 0).done).toBe(true)
  })

  it('끝낸 곳을 다시 고르면 그곳이 지금 여기다', () => {
    const s = at({ held: [CAREER.waves, 0, 0, 0, 0], front: 0 })
    expect(frontState(s, 0)).toMatchObject({ here: true, done: true, open: true })
    expect(frontState(s, 1).label).toBe(frontOpen(s, 1) ? '갈 수 있음' : '준비 중')
  })
})
