import { describe, expect, it } from 'vitest'
import { FRONTS } from '../src/data-career'
import { ADVANCE, AIM, ENEMIES, LAYOUT, POST, SUPPRESS, SURGE, type EnemyType } from '../src/data'
import { ADVANCE_FX, GROUNDS } from '../src/data-fx'
import { createRng } from '../src/debug'
import { chargeAt, isHeavy, legOf, marchTo, postAhead, pressRange, rubbleOf, spawnPlan, surgePlan } from '../src/rules'
import { NO_FOES, STAGES, stageOf } from '../src/stages'

// T-147 철책 돌파와 완충지대
const fence = stageOf(FRONTS.findIndex((f) => f.id === 'fence'))
const buffer = stageOf(FRONTS.findIndex((f) => f.id === 'buffer'))
const nums = Array.from({ length: 10 }, (_, i) => i + 1)

describe('철책 돌파', () => {
  it('웨이브 10개, 깃발은 5·10, 3·6·9는 초소를 부숴야 끝난다', () => {
    expect(fence.waves).toHaveLength(10)
    expect(nums.filter((w) => fence.waves[w - 1]!.flag)).toEqual([5, 10])
    expect(nums.filter((w) => fence.waves[w - 1]!.post)).toEqual([3, 6, 9])
  })

  it('4·7·10웨이브를 앞두고 새 땅으로 나아가며, 그때마다 보상이 하나씩 다르다', () => {
    expect(nums.filter((w) => marchTo(fence, w))).toEqual([4, 7, 10])
    const got = nums.flatMap((w) => marchTo(fence, w)?.reward ?? [])
    expect(new Set(got).size).toBe(3)
    for (const k of got) expect(ADVANCE.reward[k].text.length).toBeGreaterThan(3)
    expect(nums.map((w) => legOf(fence, w)!.from)).toEqual([1, 1, 1, 4, 4, 4, 7, 7, 7, 10])
  })

  it('땅마다 엄폐물의 자리가 다르고 판 안에 있으며 초소를 가리지 않는다', () => {
    const spots = fence.legs!.map((l) => JSON.stringify([...l.rubble].sort()))
    expect(new Set(spots).size).toBe(spots.length)
    for (const l of fence.legs!) for (const [c, y] of l.rubble) expect(c >= 0 && c < LAYOUT.cols && y > POST.y && y < 4).toBe(true)
    expect(rubbleOf(fence, 5)).toBe(fence.legs![1]!.rubble)
  })

  it('초소는 그 땅에 들어설 때부터 보이고 마지막 땅에는 없다', () => {
    expect(nums.filter((w) => postAhead(fence, w))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(nums.filter((w) => postAhead(buffer, w))).toEqual([5])
  })

  it('나아가지 않는 전선에는 땅도 초소도 없다', () => {
    for (const s of STAGES.slice(0, 3)) for (const w of nums) {
      expect([legOf(s, w), marchTo(s, w), postAhead(s, w)]).toEqual([null, null, false])
      expect(rubbleOf(s, w)).toBe(s.rubble)
    }
  })
})

describe('적 초소', () => {
  it('난수를 쓰지 않고 맨 앞에 선다. 다른 적의 순서와 자리는 그대로다', () => {
    const def = { ...NO_FOES, infantry: 5, dog: 3, boss: 1 }
    const plain = spawnPlan(1, createRng(3), false, [def])
    expect(spawnPlan(1, createRng(3), false, [{ ...def, post: 1 }])).toEqual([{ t: 0, col: POST.col, type: 'post' }, ...plain])
  })

  it('움직이지도 밀리지도 제압되지도 않고, 쏘기 전에 예고하며, 사거리가 줄지 않는다', () => {
    const p = ENEMIES.post
    expect([p.speed, p.knock, isHeavy('post'), SUPPRESS.immune.includes('post')]).toEqual([0, 0, true, true])
    expect(AIM.post).toBeGreaterThan(1)
    expect(AIM.post).toBeLessThan(p.firstShot)
    expect(pressRange('post', 9999)).toBe(p.range)
  })

  it('나올 적이 다 나오고 초소만 남았을 때만 전원 돌격한다', () => {
    const e = (type: EnemyType, hp = 10, gone = false) => ({ type, hp, gone })
    const post = e('post')
    expect(chargeAt([post], false)).toBeNull()
    expect(chargeAt([post, e('infantry')], true)).toBeNull()
    expect(chargeAt([post, e('infantry', 0), e('dog', 5, true)], true)).toBe(post)
    expect(chargeAt([], true)).toBeNull()
    expect(chargeAt([e('infantry')], true)).toBeNull()
  })

  it('쏠 병사가 없어도 우리 포탄만으로 한 분 안에 무너진다', () => {
    expect(POST.siege.first + Math.ceil(1 / POST.siege.share - 1) * POST.siege.every).toBeLessThan(60)
  })
})

describe('완충지대', () => {
  it('웨이브 10개에 마지막은 세 파도이고, 새 적까지 모두 섞인다', () => {
    expect(buffer.waves).toHaveLength(10)
    expect(nums.filter((w) => buffer.waves[w - 1]!.flag)).toEqual([5, 10])
    expect(buffer.surges).toHaveLength(2)
    const all = [...buffer.waves, ...buffer.surges!]
    for (const k of Object.keys(ENEMIES) as EnemyType[]) expect(all.some((w) => w[k] > 0), k).toBe(true)
  })

  it('다음 파도는 정한 시각부터 나온다', () => {
    const late = surgePlan(buffer.surges![0]!, createRng(1), 50)
    expect(late[0]!.t).toBe(50)
    expect(late).toEqual([...late].sort((a, b) => a.t - b.t))
  })

  it('지원 포격은 모든 열에 떨어진다', () => {
    expect([...SURGE.cols].sort()).toEqual([0, 1, 2, 3, 4])
  })

  it('하늘은 웨이브마다 하나씩에 지원군·동틀 녘·해돋이가 더 있다', () => {
    expect(GROUNDS.fence.sky).toHaveLength(11)
    expect(GROUNDS.buffer.sky).toHaveLength(13)
    expect(GROUNDS.buffer.sky[12]![0]).toBe(0)
  })
})

it('초소 그림의 두 모습이 틀 안에 있다', () => {
  const { size, dot, frames } = ADVANCE_FX.post
  expect(frames).toHaveLength(2)
  for (const f of frames) for (const [x, y, w, h] of f) expect(x >= 0 && y >= 0 && (x + w) * dot <= size && (y + h) * dot <= size, `${x},${y},${w},${h}`).toBe(true)
})
