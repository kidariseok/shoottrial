// T-147 나아가는 싸움의 그림: 맨 위의 적 초소와 우리 깃발, 다음 땅으로 나아가는 판, 완충지대의 지원군과 해돋이
// 판정은 BattleScene과 rules.ts가 한다. 여기 것은 전투 결과를 바꾸지 않는다
import { BlendModes, type GameObjects, type Scene } from 'phaser'
import { POST, UI } from '../data'
import { ADVANCE_FX } from '../data-fx'
import { hasArt } from './art'
import type { Board } from './board'
import { burst } from './fx'

// 초소 그림. boss_post가 없으면 코드로 그린다. 프레임 0은 온전한 모습, 1은 부서진 모습
export function postKey(scene: Scene): string {
  if (hasArt('boss_post')) return 'boss_post'
  const { key, size, dot, frames, c } = ADVANCE_FX.post
  if (scene.textures.exists(key)) return key
  const tex = scene.textures.createCanvas(key, size * 2, size)!
  const g = tex.getContext()
  frames.forEach((parts, f) => {
    for (const [x, y, w, h, color] of parts) {
      g.fillStyle = c[color]!
      g.fillRect(f * size + x * dot, y * dot, w * dot, h * dot)
    }
    tex.add(String(f), 0, f * size, 0, size, size)
  })
  tex.refresh()
  return key
}

export type Land = {
  post(state: 'none' | 'stand' | 'ruin', next?: boolean): void // next: 아직 화면 위에 있는 다음 땅의 초소
  scroll(p: number, done?: boolean): void // 0→1: 지금 땅이 아래로 밀려나고 다음 땅이 내려온다
  tick(dt: number): void
}

export function createLand(scene: Scene, board: Board): Land {
  const here = scene.add.container(0, 0)
  const ahead = scene.add.container(0, -scene.scale.height)
  const { flag } = ADVANCE_FX
  let cloth: { g: GameObjects.Graphics; age: number } | null = null
  const at = board.toScreen(POST.col, POST.y)
  const drawFlag = () => {
    if (!cloth) return
    const { g, age } = cloth
    const up = Math.min(1, age / flag.riseSec)
    const ease = 1 - (1 - up) ** 3
    const top = -flag.pole + (1 - ease) * (flag.pole - flag.h)
    g.clear().fillStyle(flag.c.outline).fillRect(-4, -flag.pole - 6, 8, flag.pole + 6).fillStyle(flag.c.pole).fillRect(-2, -flag.pole - 4, 4, flag.pole + 4)
    for (let i = 0; i < flag.strips; i++) {
      const w = flag.w / flag.strips
      const sway = Math.round((Math.sin(age * flag.waveHz * Math.PI * 2 - i * 0.7) * flag.sway * (i + 1)) / flag.strips)
      g.fillStyle(flag.c.outline).fillRect(4 + i * w, top + sway - 2, w, flag.h + 4)
      g.fillStyle(i % 3 === 2 ? flag.c.shade : flag.c.cloth).fillRect(4 + i * w, top + sway, w, flag.h)
      g.fillStyle(flag.c.band).fillRect(4 + i * w, top + sway + flag.h * 0.4, w, flag.h * 0.2)
    }
  }
  return {
    post(state, next = false) {
      const box = next ? ahead : here
      box.removeAll(true)
      if (!next) cloth = null
      if (state === 'none') return
      box.add(scene.add.sprite(at.x, at.y, postKey(scene), state === 'ruin' ? 1 : 0))
      if (state !== 'ruin') return
      cloth = { g: scene.add.graphics({ x: at.x + flag.dx, y: at.y + flag.dy }), age: 0 }
      box.add(cloth.g)
      burst(scene, 'dustRing', at.x, at.y)
    },
    scroll(p, done = false) {
      const h = scene.scale.height
      if (!done) {
        here.y = p * h
        ahead.y = (p - 1) * h
        board.scroll(p)
        return
      }
      board.scroll(0)
      here.removeAll(true)
      cloth = null
      for (const o of [...ahead.list]) here.add(o)
      here.y = 0
      ahead.y = -h
    },
    tick(dt) {
      if (!cloth) return
      cloth.age += dt
      drawFlag()
    },
  }
}

// 나아가는 동안의 걸음: 병사들이 자리를 지킨 채 발을 구른다. done이면 제자리로
export function stepUp(scene: Scene, views: readonly GameObjects.Container[], sec: number, done: boolean): void {
  const { hz, lift } = ADVANCE_FX.step
  views.forEach((v, i) => {
    const base = (v.getData('standY') as number | undefined) ?? v.y
    if (done) {
      v.y = base
      v.setData('standY', undefined)
      return
    }
    v.setData('standY', base)
    const beat = Math.sin(sec * hz * Math.PI + i * 0.9)
    v.y = base - Math.abs(beat) * lift
    if (Math.abs(beat) < 0.12) burst(scene, 'dust', v.x, base + UI.fx.muzzleDy, 2)
  })
}

// 헬기 그림자 셋이 우리 쪽에서 적 쪽으로 지나간다
export function heliShadows(scene: Scene): void {
  const c = ADVANCE_FX.heli
  const h = scene.scale.height
  for (const [x, delay, scale] of c.flight) {
    const body = scene.add.graphics().fillStyle(c.color).fillEllipse(0, 0, 46, 108).fillRect(-6, 40, 12, 96).fillRect(-26, 124, 52, 10).fillRect(-44, -8, 88, 10)
    const rotor = scene.add.graphics().fillStyle(c.color).fillRect(-118, -5, 236, 10).fillRect(-5, -118, 10, 236)
    const disc = scene.add.graphics().fillStyle(c.color, 0.25).fillCircle(0, 0, 118)
    const ship = scene.add.container(x, h + c.over, [disc, body, rotor]).setDepth(UI.fx.fxDepth).setAlpha(c.alpha).setScale(scale)
    scene.tweens.add({ targets: rotor, angle: c.turns * 360, duration: c.ms, delay })
    scene.tweens.add({ targets: ship, y: -c.over, x: x + c.drift, duration: c.ms, delay, onComplete: () => ship.destroy() })
  }
}

// 해돋이: 산 너머에서 빛 덩어리가 떠오르고 빛줄기가 들판을 훑는다
export function sunrise(scene: Scene): void {
  const c = ADVANCE_FX.sun
  const { width } = scene.scale
  if (!scene.textures.exists(c.key)) {
    const tex = scene.textures.createCanvas(c.key, c.size, c.size)!
    const g = tex.getContext()
    const r = c.size / 2
    const light = g.createRadialGradient(r, r, 0, r, r, r)
    for (const [at, color] of c.stops) light.addColorStop(at, color)
    g.fillStyle = light
    g.fillRect(0, 0, c.size, c.size)
    tex.refresh()
  }
  const x = width / 2
  const glow = scene.add.image(x, c.from, c.key).setDisplaySize(c.w, c.w).setBlendMode(BlendModes.ADD).setAlpha(0).setDepth(UI.fx.fxDepth)
  scene.tweens.add({ targets: glow, y: c.to, alpha: c.alpha, duration: c.ms, ease: 'Quad.easeOut' })
  const rays = scene.add.graphics({ x, y: c.from }).setBlendMode(BlendModes.ADD).setAlpha(0).setDepth(UI.fx.fxDepth)
  for (const [deg, half, alpha] of c.rays) {
    const point = (d: number) => [Math.sin((d * Math.PI) / 180) * c.reach, Math.cos((d * Math.PI) / 180) * c.reach] as const
    const [ax, ay] = point(deg - half)
    const [bx, by] = point(deg + half)
    rays.fillStyle(c.ray, alpha).fillTriangle(0, 0, ax, ay, bx, by)
  }
  scene.tweens.add({ targets: rays, y: c.to, alpha: 1, angle: c.sweep, duration: c.ms, ease: 'Quad.easeOut' })
}

export const inOut = (p: number): number => (p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2)
