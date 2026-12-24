import { beforeEach, describe, expect, it, vi } from 'vitest'
import { arcHeight, autoStart, bulletMs, flashGate, FX2, gunOffset, rankKey, scorchAlpha, stepAuto, turnPose } from '../src/data-fx'
import { FX, LAYOUT, UI } from '../src/data'

// Phaser는 DOM이 필요해 node에서 못 띄운다. 연출 코드가 쓰는 만큼만 흉내 낸 가짜 씬으로 개수·정리·시간을 센다
// 실제 그림과 Phaser 쪽 동작은 실행 중인 씬의 스크린샷(docs/shots/T-132-*.png)으로 확인한다
vi.mock('phaser', () => ({
  BlendModes: { ADD: 1, NORMAL: 0 },
  Textures: { FilterMode: { LINEAR: 0 } },
  GameObjects: { Image: class {} },
  Geom: { Circle: class {} },
}))

type Obj = Record<string, unknown> & { active: boolean; visible: boolean; alive: boolean; x: number; y: number; alpha: number }
// set*는 자기를 돌려주는 그림. 검사에 쓰는 값만 실제로 바꾼다
function fakeObj(type: string, x = 0, y = 0): Obj {
  const o: Record<string, unknown> = { type, x, y, active: true, visible: true, alive: true, alpha: 1, scaleX: 1, text: '', scene: {} }
  const set: Record<string, (...a: never[]) => void> = {
    setActive: (v: boolean) => void (o.active = v),
    setVisible: (v: boolean) => void (o.visible = v),
    setAlpha: (v: number) => void (o.alpha = v),
    setScale: (v: number) => void (o.scaleX = v),
    setText: (v: string) => void (o.text = v),
    setDepth: (v: number) => void (o.depth = v),
    setPosition: (px: number, py: number) => void ((o.x = px), (o.y = py)),
  }
  const p: Obj = new Proxy(o, {
    get: (t, k) => {
      if (typeof k !== 'string' || k in t) return t[k as string]
      if (k === 'destroy') return () => void (t.alive = false)
      if (k.startsWith('set')) return (...a: never[]) => (set[k]?.(...a), p)
      return undefined
    },
  }) as Obj
  return p
}

type Tween = { targets?: Obj; delay?: number; duration?: number; onStart?: () => void; onUpdate?: (t: { getValue: () => number }) => void; onComplete?: () => void }
function fakeScene() {
  const listeners = new Map<string, Set<(...a: number[]) => void>>()
  const on = (e: string, f: (...a: number[]) => void) => void (listeners.get(e) ?? listeners.set(e, new Set()).get(e)!).add(f)
  const made: Obj[] = []
  const keep = (o: Obj) => (made.push(o), o)
  const tweens: Tween[] = []
  const groups: { max: number; list: Obj[] }[] = []
  const emitters: { alive: number; timeScale: number; maxAliveParticles: number; frequency: number; destroyed: boolean }[] = []
  const board = fakeObj('Container')
  const scene = {
    textures: { exists: () => true },
    scale: { width: 720, height: 1560 },
    cameras: { main: { shake: () => {}, scrollX: 0, scrollY: 0 } },
    game: { loop: { time: 0 } },
    events: {
      on,
      once: on,
      off: (e: string, f: (...a: number[]) => void) => void listeners.get(e)?.delete(f),
    },
    children: { list: [fakeObj('Image'), board], moveTo: () => {} },
    tweens: {
      paused: false,
      timeScale: 1,
      add: (t: Tween) => void tweens.push(t),
      addCounter: (t: Tween) => void tweens.push(t),
      killTweensOf: (o: Obj) => {
        for (let i = tweens.length - 1; i >= 0; i--) if (tweens[i]?.targets === o) tweens.splice(i, 1)
      },
    },
    add: {
      group: ({ maxSize }: { maxSize: number }) => {
        const g = { max: maxSize, list: [] as Obj[] }
        groups.push(g)
        return {
          getTotalUsed: () => g.list.filter((o) => o.active).length,
          get: (x: number, y: number) => {
            const idle = g.list.find((o) => !o.active)
            if (idle) return idle
            if (g.list.length >= g.max) return null
            const o = keep(fakeObj('Image', x, y))
            g.list.push(o)
            return o
          },
          killAndHide: (o: Obj) => {
            if (!g.list.includes(o)) return
            ;(o.setActive as (v: boolean) => void)(false)
            ;(o.setVisible as (v: boolean) => void)(false)
          },
        }
      },
      layer: () => ({ add: () => {} }),
      image: (x: number, y: number) => keep(fakeObj('Image', x, y)),
      sprite: (x: number, y: number) => keep(fakeObj('Sprite', x, y)),
      line: (x: number, y: number) => keep(fakeObj('Line', x, y)),
      rectangle: (x: number, y: number) => keep(fakeObj('Rectangle', x, y)),
      text: (x: number, y: number, str: string) => {
        const o = keep(fakeObj('Text', x, y))
        o.text = str
        return o
      },
      particles: (_x: number, _y: number, _key: string, cfg: { maxAliveParticles?: number; frequency?: number }) => {
        const e = { alive: 0, timeScale: 1, maxAliveParticles: cfg.maxAliveParticles ?? 0, frequency: cfg.frequency ?? 0, destroyed: false }
        emitters.push(e)
        const api = {
          setDepth: () => api,
          setScrollFactor: () => api,
          fastForward: () => api,
          destroy: () => void (e.destroyed = true),
          explode: (n: number) => void (e.alive += n),
          getAliveParticleCount: () => e.alive,
        }
        for (const k of ['timeScale', 'maxAliveParticles', 'frequency'] as const) Object.defineProperty(api, k, { get: () => e[k], set: (v: number) => void (e[k] = v) })
        return api
      },
    },
  }
  return {
    scene: scene as never,
    raw: scene,
    made,
    tweens,
    groups,
    emitters,
    emit: (e: string, ...a: number[]) => [...(listeners.get(e) ?? [])].forEach((f) => f(...a)),
    listening: (e: string) => listeners.get(e)?.size ?? 0,
    // 밀린 트윈을 모두 끝까지 돌린다(끝나며 새로 생긴 것까지)
    finish: () => {
      for (let n = 0; tweens.length > 0 && n < 100000; n++) {
        const t = tweens.shift()
        t?.onStart?.()
        t?.onUpdate?.({ getValue: () => 1 })
        t?.onComplete?.()
      }
    },
  }
}

// ?fx= 값마다 모듈을 새로 불러온다(화려함 단계가 모듈에 남기 때문)
async function load(search = '') {
  vi.resetModules()
  vi.stubGlobal('location', { search })
  const fx = await import('../src/battle/fx')
  const v2 = await import('../src/battle/fx-v2')
  return { fx, v2 }
}

type V2 = Awaited<ReturnType<typeof load>>['v2']
type Fx = Awaited<ReturnType<typeof load>>['fx']
// 모든 연출을 한 번씩 부른다. 자리는 매번 다르게
function everything(v2: V2, fx: Fx, scene: never, i: number): void {
  const x = 40 + ((i * 97) % 640)
  const y = 200 + ((i * 193) % 1000)
  for (const side of ['ally', 'enemy'] as const) for (const kind of ['rifle', 'mg', 'heavy'] as const) v2.bullet(scene, x, 900, y, 200, { side, kind, delaySec: 0.1 })
  v2.rocket(scene, x, 200, y, 900, 0.35)
  v2.lob(scene, x, 990, x, y, 0.5, 'grenade')
  v2.lob(scene, x, 990, x, y, 0.8, 'shell')
  v2.scorch(scene, x, y, 60)
  v2.coverHit(scene, x, y)
  v2.coverBreak(scene, x, y)
  v2.suppressMark(scene, x, y)
  v2.critText(scene, x, y, 10 + i)
  v2.streak(scene, 3 + i)
  v2.bossIntro(scene, '보스')
  v2.finalBlow(scene, x, y)
  v2.weather(scene, i % 2 ? 'snow' : 'rain')
  for (const kind of ['focus', 'cover', 'grenade'] as const) v2.commandFx(scene, kind, x, y)
  fx.explosion(scene, x, y)
  fx.muzzle(scene, x, y)
  // 병장 전용(T-137)
  for (const kind of ['rifle', 'mg', 'heavy'] as const) v2.bullet(scene, x, 900, y, 200, { side: 'ally', kind, rank: 4 })
  fx.muzzle(scene, x, y, 4)
  fx.promoteFx(scene, x, y, 4)
  fx.windWave(scene, x, y, 200, true, 4)
  v2.lob(scene, x, 990, x, y, 0.8, 'shell', 4)
  v2.missile(scene, x, 990, y, 300, 0.6)
  v2.howitzer(scene, x, y, 1)
}

describe('v2 연출 계산', () => {
  it('stepAuto: 느린 프레임이 이어져야 한 단계씩 낮추고, 바닥 아래로는 내려가지 않는다', () => {
    let a = autoStart()
    a = stepAuto(a, 30, 0.5)
    expect(a.level).toBe(0)
    a = stepAuto(a, 60, 0.1) // 한 번 회복하면 다시 센다
    a = stepAuto(a, 30, 0.6)
    expect(a.level).toBe(0)
    a = stepAuto(a, 30, 0.6)
    expect(a.level).toBe(1)
    for (let i = 0; i < 50; i++) a = stepAuto(a, 10, 1)
    expect(a.level).toBe(FX2.auto.scale.length - 1)
  })

  it('stepAuto: 오래 빠르면 되돌리고, 자주 떨어질수록 되돌리는 데 오래 걸린다. 측정 전 0은 무시한다', () => {
    const upTime = (drops: number) => {
      let a = { level: 1, bad: 0, good: 0, drops }
      let sec = 0
      for (; a.level === 1 && sec < 500; sec++) a = stepAuto(a, 60, 1)
      return sec
    }
    expect(upTime(1)).toBe(FX2.auto.upSec)
    expect(upTime(2)).toBe(FX2.auto.upSec * 2)
    expect(upTime(30)).toBe(FX2.auto.upMaxSec)
    expect(stepAuto(autoStart(), 0, 10)).toEqual(autoStart())
  })

  it('flashGate: 어떤 1초 구간에도 넓은 번쩍임은 3번까지, 거의 동시에 겹친 것은 한 번으로 본다', () => {
    let times: number[] = []
    const lit: number[] = []
    for (let t = 0; t < 10000; t += 70) {
      const next = flashGate(times, t)
      if (!next) continue
      times = next
      lit.push(t)
    }
    for (const from of lit) expect(lit.filter((t) => t >= from && t < from + 1000).length).toBeLessThanOrEqual(3)
    expect(lit.length).toBeGreaterThan(20)
    const one = flashGate([], 0)
    expect(flashGate(one ?? [], FX2.flash.mergeMs)).toEqual([0])
  })

  it('포물선은 양 끝이 땅이고 가운데가 꼭대기, 탄 시간은 최소·최대 안, 그을음은 새것일수록 진하다', () => {
    expect([arcHeight(0, 200), arcHeight(0.5, 200), arcHeight(1, 200)]).toEqual([0, 200, 0])
    expect(bulletMs(1)).toBe(FX2.bullet.minMs)
    expect(bulletMs(99999)).toBe(FX2.bullet.maxMs)
    const n = FX2.max.scorch
    expect(scorchAlpha(n - 1, n)).toBeCloseTo(FX2.scorch.alphaNew)
    expect(scorchAlpha(0, n)).toBeCloseTo(FX2.scorch.alphaOld)
    expect(scorchAlpha(0, 1)).toBeCloseTo(FX2.scorch.alphaNew)
  })
})

describe('v2 연출 상한과 정리', () => {
  beforeEach(() => void vi.unstubAllGlobals())

  it('모든 연출을 100번씩 한꺼번에 불러도 살아 있는 수가 상한을 넘지 않는다', async () => {
    const { fx, v2 } = await load('?fx=high')
    const s = fakeScene()
    for (let i = 0; i < 100; i++) everything(v2, fx, s.scene, i)
    expect(s.groups.map((g) => g.max)).toEqual([FX2.max.shots, FX2.max.big])
    for (const g of s.groups) expect(g.list.length).toBeLessThanOrEqual(g.max)
    expect(fx.stageOf(s.scene).marks.length).toBeLessThanOrEqual(FX2.max.scorch)
    expect(fx.stageOf(s.scene).titles.size).toBeLessThanOrEqual(4)
    expect(fx.aliveParticles(s.scene)).toBeLessThanOrEqual(FX.maxParticles)
    // 날씨 이미터는 언제나 하나만 남는다
    const live = s.emitters.filter((e) => !e.destroyed && e.maxAliveParticles > 0)
    expect(live.length).toBe(1)
    expect(live[0]?.maxAliveParticles).toBeLessThanOrEqual(FX2.max.weather)
    // 지우지 않은 화면 오브젝트 전체: 재사용 묶음 + 그을음 + 큰 글자 + 떠오르는 글자
    const max = FX2.max.shots + FX2.max.big + FX2.max.scorch + 4 + FX.maxTexts
    expect(s.made.filter((o) => o.alive && o.type !== 'Rectangle').length).toBeLessThanOrEqual(max) // 사각형은 그림 없는 송풍의 대체 도형이다
  })

  it('트윈이 모두 끝나면 그을음만 남고 재사용 묶음은 빈다', async () => {
    const { fx, v2 } = await load('?fx=high')
    const s = fakeScene()
    for (let i = 0; i < 5; i++) everything(v2, fx, s.scene, i)
    s.finish()
    for (const g of s.groups) expect(g.list.filter((o) => o.active).length).toBe(0)
    expect(s.made.filter((o) => o.type === 'Text' && o.alive && o.visible).length).toBe(0)
  })

  it('그을음은 오래된 것부터 지우고, 가까운 자리는 새로 만들지 않는다', async () => {
    const { fx, v2 } = await load('?fx=high')
    const s = fakeScene()
    const n = FX2.max.scorch + 10
    for (let i = 0; i < n; i++) v2.scorch(s.scene, i * 1000, 0, 100)
    const marks = () => fx.stageOf(s.scene).marks.map((m) => m.x / 1000)
    expect(marks()).toEqual(Array.from({ length: FX2.max.scorch }, (_, i) => i + 10))
    v2.scorch(s.scene, 12000 + 5, 0, 100) // 12번 자리 바로 옆: 되살아나 맨 뒤로 간다
    expect(marks().length).toBe(FX2.max.scorch)
    expect(marks().at(-1)).toBe(12)
    expect(fx.stageOf(s.scene).marks.at(-1)?.alpha).toBeCloseTo(FX2.scorch.alphaNew)
  })

  it('씬을 다시 시작하면 붙잡은 것을 모두 놓고, 다음 판은 새로 시작한다', async () => {
    const { fx, v2 } = await load('?fx=high')
    const s = fakeScene()
    everything(v2, fx, s.scene, 1)
    const old = fx.stageOf(s.scene)
    expect(s.listening('preupdate')).toBe(1)
    s.emit('shutdown')
    expect(s.listening('preupdate')).toBe(0)
    const next = fx.stageOf(s.scene)
    expect(next).not.toBe(old)
    expect([next.marks.length, next.titles.size, next.emitters.size, next.weather]).toEqual([0, 0, 0, null])
    expect(s.listening('preupdate')).toBe(1)
  })
})

describe('부르는 쪽(T-130)과의 약속', () => {
  beforeEach(() => void vi.unstubAllGlobals())
  const texts = (s: ReturnType<typeof fakeScene>) => s.made.filter((o) => o.type === 'Text').map((o) => o.text)
  const used = (s: ReturnType<typeof fakeScene>) => s.groups.flatMap((g) => g.list.filter((o) => o.active))

  it('저지(같은 순간 같은 자리의 집중 사격 + 제압)만 크게 내고, 나머지 제압은 보통으로 낸다', async () => {
    const { v2 } = await load('?fx=high')
    const said = (run: (s: ReturnType<typeof fakeScene>) => void) => {
      const s = fakeScene()
      s.raw.game.loop.time = 1000
      run(s)
      return texts(s)
    }
    expect(said((s) => (v2.commandFx(s.scene, 'focus', 300, 400), v2.suppressMark(s.scene, 300, 400)))).toEqual([FX2.text.counter])
    expect(said((s) => v2.suppressMark(s.scene, 300, 400))).toEqual([FX2.text.suppress])
    // 다른 적, 또는 집중 사격 뒤에 사격이 쌓여 걸린 제압
    expect(said((s) => (v2.commandFx(s.scene, 'focus', 300, 400), v2.suppressMark(s.scene, 428, 400)))).toEqual([FX2.text.suppress])
    expect(said((s) => (v2.commandFx(s.scene, 'focus', 300, 400), (s.raw.game.loop.time = 1016), v2.suppressMark(s.scene, 300, 400)))).toEqual([FX2.text.suppress])
  })

  it('수류탄에 여럿이 한꺼번에 제압되면 화살표는 적마다, 글자는 하나만 뜬다. 저지 글자는 막히지 않는다', async () => {
    const { v2 } = await load('?fx=high')
    const s = fakeScene()
    for (let i = 0; i < 5; i++) v2.suppressMark(s.scene, 100 * i, 400)
    expect(used(s).length).toBe(5)
    expect(texts(s)).toEqual([FX2.text.suppress])
    v2.commandFx(s.scene, 'focus', 100, 400)
    v2.suppressMark(s.scene, 100, 400)
    expect(texts(s)).toEqual([FX2.text.suppress, FX2.text.counter])
  })

  it('집중 사격 표시는 0.3초 안에 끝난다', async () => {
    const { v2 } = await load('?fx=high')
    const s = fakeScene()
    v2.commandFx(s.scene, 'focus', 300, 400)
    expect(Math.max(...s.tweens.map((t) => (t.delay ?? 0) + (t.duration ?? 0)))).toBeLessThanOrEqual(300)
  })

  it('수류탄 표시는 적보다 아래에 깔리는 작은 고리 하나다(한 칸을 넘지 않는다)', async () => {
    const { fx, v2 } = await load('?fx=high')
    const s = fakeScene()
    v2.commandFx(s.scene, 'grenade', 300, 400)
    expect(used(s).map((o) => o.depth)).toEqual([FX2.depth.floor])
    expect(FX2.depth.floor).toBeLessThan(UI.fx.enemyDepth)
    expect(FX2.command.grenade.from).toBeLessThan(LAYOUT.cell)
    expect(fx.aliveParticles(s.scene)).toBe(0)
  })

  it('그림 연출은 조준 예고(fxDepth)보다 아래에 그린다. 큰 글자만 위에 뜬다', async () => {
    const { fx, v2 } = await load('?fx=high')
    const s = fakeScene()
    for (let i = 0; i < 3; i++) everything(v2, fx, s.scene, i)
    expect(used(s).length).toBeGreaterThan(20)
    for (const o of used(s)) expect(o.depth).toBeLessThan(UI.fx.fxDepth)
  })

  it('소총 한 발은 그림 하나와 파티클 두 개를 넘지 않는다', async () => {
    const { fx, v2 } = await load('?fx=high')
    for (const side of ['ally', 'enemy'] as const) {
      const s = fakeScene()
      v2.bullet(s.scene, 100, 900, 100, 300, { side, kind: 'rifle' })
      expect(used(s).length).toBe(1)
      s.tweens.shift()?.onComplete?.() // 닿은 순간
      expect(used(s).length).toBe(1)
      expect(fx.aliveParticles(s.scene)).toBeLessThanOrEqual(2)
    }
  })
})

describe('v2 연출 시간과 단계', () => {
  beforeEach(() => void vi.unstubAllGlobals())

  it('연속 처치·보스 등장·마지막 처치는 1초 안에 끝난다', async () => {
    const { v2 } = await load('?fx=high')
    for (const run of [(s: never) => v2.streak(s, 4), (s: never) => v2.bossIntro(s, '보스'), (s: never) => v2.finalBlow(s, 300, 300)]) {
      const s = fakeScene()
      run(s.scene)
      expect(s.tweens.length).toBeGreaterThan(0)
      expect(Math.max(...s.tweens.map((t) => (t.delay ?? 0) + (t.duration ?? 0)))).toBeLessThanOrEqual(1000)
    }
  })

  it('로켓과 포물선은 정확히 받은 시간 동안 날아간다(판정과 어긋나지 않게)', async () => {
    const { v2 } = await load('?fx=high')
    const s = fakeScene()
    v2.rocket(s.scene, 0, 0, 0, 500, 0.35)
    v2.lob(s.scene, 0, 0, 0, 500, 0.8, 'shell')
    expect(s.tweens.map((t) => t.duration)).toEqual([350, 800])
  })

  it('파티클은 배속과 일시정지를 트윈과 똑같이 따른다', async () => {
    const { v2 } = await load('?fx=high')
    const s = fakeScene()
    v2.coverBreak(s.scene, 100, 100)
    v2.weather(s.scene, 'snow')
    s.raw.tweens.timeScale = 2
    s.emit('preupdate', 0, 16)
    expect(new Set(s.emitters.map((e) => e.timeScale))).toEqual(new Set([2]))
    s.raw.tweens.paused = true
    s.emit('preupdate', 0, 16)
    expect(new Set(s.emitters.map((e) => e.timeScale))).toEqual(new Set([0]))
  })

  it('프레임이 떨어지면 스스로 줄인다. ?fx=high는 줄이지 않고 저사양 전환도 받지 않는다', async () => {
    const slow = async (search: string) => {
      const { fx, v2 } = await load(search)
      const s = fakeScene()
      v2.weather(s.scene, 'rain')
      for (let t = 0; t < 10000; t += 33) s.emit('preupdate', t) // 30fps로 10초
      return { fx, s, weather: s.emitters[0]?.maxAliveParticles ?? 0 }
    }
    const auto = await slow('')
    expect(auto.fx.amount()).toBe(FX2.auto.scale.at(-1))
    expect(auto.fx.rich()).toBe(false)
    expect(auto.weather).toBe(Math.ceil(FX2.max.weather * auto.fx.amount()))
    for (let t = 10000; t < 60000; t += 16) auto.s.emit('preupdate', t) // 다시 빨라지면 되돌아온다
    expect(auto.fx.amount()).toBe(1)
    const high = await slow('?fx=high')
    high.fx.setLowFx(true)
    expect([high.fx.amount(), high.fx.isLowFx(), high.weather]).toEqual([1, false, FX2.max.weather])
    const low = await slow('?fx=low')
    expect([low.fx.amount(), low.fx.isLowFx()]).toEqual([FX.lowScale, true])
  })

  it('느려지면 2초 안에 줄이기 시작하고, 앱을 껐다 켠 긴 공백은 느린 것으로 세지 않는다', async () => {
    const { fx } = await load('')
    const s = fakeScene()
    fx.stageOf(s.scene)
    let t = 0
    const run = (ms: number, step: number) => {
      for (const end = t + ms; t < end; t += step) s.emit('preupdate', t)
    }
    run(5000, 16)
    for (let i = 0; i < 6; i++) {
      t += 20000
      run(3000, 16)
    }
    expect(fx.amount()).toBe(1)
    run(2000, 25)
    expect(fx.amount()).toBeLessThan(1)
  })

  it('폭발이 쏟아져도 넓은 번쩍임(가산 큰 빛)은 실제 시간 1초에 3번까지다', async () => {
    const { fx } = await load('?fx=high')
    const s = fakeScene()
    const tweens: number[] = []
    for (let t = 0; t < 1000; t += 100) {
      s.raw.game.loop.time = t
      fx.explosion(s.scene, 300, 300)
      tweens.push(s.tweens.length)
      s.finish()
    }
    // 번쩍임이 허락된 폭발만 빛과 별빛 트윈이 둘 더 붙는다
    const dark = Math.min(...tweens)
    expect(tweens.filter((n) => n === dark + 2).length).toBe(FX2.flash.max)
    expect(tweens.filter((n) => n === dark).length).toBe(10 - FX2.flash.max)
  })
})

describe('계급 연출(T-137)', () => {
  beforeEach(() => void vi.unstubAllGlobals())
  const active = (s: ReturnType<typeof fakeScene>) => s.groups.flatMap((g) => g.list.filter((o) => o.active))

  it('rankKey: 병장이고 그림이 있을 때만 병장 키로 바꾸고, 적·보스 키는 건드리지 않는다', () => {
    const has = (k: string) => k !== 'ally_rifle_vet_hit'
    expect(rankKey('ally_rifle_idle', 4, has)).toBe('ally_rifle_vet_idle')
    expect(rankKey('ally_rifle_hit', 4, has)).toBe('ally_rifle_hit') // 그 동작만 그림이 없다
    expect(rankKey('ally_rifle_idle', 3, has)).toBe('ally_rifle_idle')
    expect(rankKey('ally_rifle_vet_idle', 4, has)).toBe('ally_rifle_vet_idle') // 두 번 바꿔도 같다
    expect(rankKey('ally_rifle_vet_attack', 3, has)).toBe('ally_rifle_attack')
    expect(rankKey('enemy_inf_walk', 4, has)).toBe('enemy_inf_walk')
    expect(rankKey('boss_apc_hull', 4, has)).toBe('boss_apc_hull')
  })

  it('병장 총구: 커진 몸에 맞춰 발끝을 중심으로 멀어지고, 총이 없는 보직은 자리를 바꾸지 않는다', () => {
    expect(gunOffset('sniper', 1, 52)).toEqual({ x: -33, y: -53 })
    expect(gunOffset('sniper', 1.2, 52)?.x).toBeCloseTo(-39.6)
    expect(gunOffset('sniper', 1.2, 52)?.y).toBeCloseTo(-74)
    expect(gunOffset('cook', 1.2, 52)).toBeNull()
  })

  it('진급 자세는 끝에서 폭이 줄었다가, 돌아선 뒤 대기 그림으로 다 펴지며 끝난다', () => {
    const s = FX2.vetTurn.sec
    expect(turnPose(s * 3)).toEqual({ width: 1, back: false })
    expect(turnPose(s)).toEqual({ width: FX2.vetTurn.min, back: false })
    expect(turnPose(s / 2).back).toBe(true)
    expect(turnPose(0)).toEqual({ width: 1, back: true })
  })

  it('계급을 넣지 않은 것은 이등병과 같고, 적은 계급을 넣어도 커지지 않는다', async () => {
    const { fx, v2 } = await load('?fx=high')
    const run = (f: (s: never) => void) => {
      const s = fakeScene()
      f(s.scene)
      return [active(s).map((o) => [o.scaleX, o.alpha]), fx.aliveParticles(s.scene)]
    }
    for (const kind of ['rifle', 'mg', 'heavy'] as const) {
      expect(run((s) => v2.bullet(s, 0, 900, 0, 300, { side: 'ally', kind }))).toEqual(run((s) => v2.bullet(s, 0, 900, 0, 300, { side: 'ally', kind, rank: 1 })))
      expect(run((s) => v2.bullet(s, 0, 900, 0, 300, { side: 'enemy', kind, rank: 4 }))).toEqual(run((s) => v2.bullet(s, 0, 900, 0, 300, { side: 'enemy', kind })))
    }
    const n = (rank: number) => (run((s) => v2.bullet(s, 0, 900, 0, 300, { side: 'ally', kind: 'rifle', rank }))[0] as unknown[]).length
    expect([n(1), n(2), n(3)]).toEqual([1, 1, 1])
    expect(n(4)).toBeGreaterThan(1)
  })

  it('병장 15명이 한순간에 점사해도 적 탄이 그림을 받는다', async () => {
    const { fx, v2 } = await load('?fx=high')
    const s = fakeScene()
    for (let i = 0; i < 15; i++) {
      const x = 104 + (i % 5) * 128
      const y = 700 + Math.floor(i / 5) * 128
      fx.muzzle(s.scene, x, y, 4)
      for (let k = 0; k < 3; k++) v2.bullet(s.scene, x, y, x, 300, { side: 'ally', kind: 'rifle', rank: 4, delaySec: k * 0.08 })
    }
    const before = active(s).length
    v2.bullet(s.scene, 300, 300, 300, 900, { side: 'enemy', kind: 'rifle' })
    expect(active(s).length).toBe(before + 1)
  })

  it('현궁과 K9은 받은 시간에 정확히 끝나고 쓴 그림을 모두 돌려준다', async () => {
    const { v2 } = await load('?fx=high')
    for (const sec of [0.35, 1]) for (const run of [(s: never) => v2.missile(s, 100, 900, 300, 400, sec), (s: never) => v2.howitzer(s, 300, 400, sec)]) {
      const s = fakeScene()
      run(s.scene)
      expect(s.tweens.map((t) => t.duration)).toContain(sec * 1000)
      s.finish()
      expect(active(s).length).toBe(0)
    }
  })

  it('K9 3발을 이어 쏴도 발사 빛은 한 번이라, 떨어질 때 폭발 빛의 자리가 남는다', async () => {
    const { fx, v2 } = await load('?fx=high')
    const s = fakeScene()
    for (const t of [0, 150, 300]) { // 2배속으로 0.3초 간격
      s.raw.game.loop.time = t
      v2.howitzer(s.scene, 300, 400, 1)
    }
    expect(fx.stageOf(s.scene).flashes.get('wide')).toEqual([0])
  })

  it('한 자리에서 빠르게 쏴도 커진 총구 화염은 실제 시간 1초에 3번까지다', async () => {
    const { fx } = await load('?fx=high')
    const s = fakeScene()
    for (let t = 0; t < 1000; t += 100) {
      s.raw.game.loop.time = t
      fx.muzzle(s.scene, 300, 700, 4)
      s.finish()
    }
    const [gun] = [...fx.stageOf(s.scene).flashes].filter(([k]) => k.startsWith('gun'))
    expect(gun?.[1].length).toBe(FX2.flash.max)
  })

  it('진급 멈춤은 계급이 높아도 길어지지 않는다(전투 시간을 바꾸지 않는다)', async () => {
    const { fx } = await load('?fx=high')
    const left = (rank: number) => {
      fx.resetStop()
      fx.promoteFx(fakeScene().scene, 300, 700, rank)
      let n = 0
      while (fx.stopping(0.001) && n < 1000) n++
      return n
    }
    expect(left(4)).toBe(left(2))
  })

  it('상병이 이등병보다, 병장이 상병보다 장식이 많다', () => {
    const n = FX2.rankDeco.map((d) => d.length)
    expect(n).toEqual([...n].sort((a, b) => a - b))
    expect(new Set(n).size).toBe(4)
  })
})
