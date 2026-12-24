// 밤에서 새벽으로. 배경 그림 바로 위, 판과 병사 아래에만 빛을 얹는다. 색과 세기는 data-fx.SKY
import { BlendModes, type GameObjects, type Scene } from 'phaser'
import { SKY, type SkyStages } from '../data-fx'
import { LAYOUT } from '../data'

export type Sky = { set(stage: number): void } // stage: 웨이브 번호. 마지막 웨이브보다 크면 이긴 아침

export function createSky(scene: Scene, stages: SkyStages): Sky {
  const root = scene.add.container(0, 0) // 만든 자리(배경 바로 위)를 지킨다
  let now = -1
  let old: GameObjects.Container | null = null
  return {
    set(stage) {
      const i = Math.min(stages.length, Math.max(1, stage)) - 1
      if (i === now) return
      const [shade, color, top, bottom, night = SKY.night] = stages[i]!
      const h = scene.scale.height
      const light = scene.add.graphics().fillGradientStyle(color, color, color, color, top, top, bottom, bottom).fillRect(0, 0, LAYOUT.width, h).setBlendMode(BlendModes.ADD)
      const next = scene.add.container(0, 0, [scene.add.rectangle(0, 0, LAYOUT.width, h, night, shade).setOrigin(0, 0), light])
      root.add(next)
      const last = old
      old = next
      if (now >= 0) {
        next.setAlpha(0)
        scene.tweens.add({ targets: next, alpha: 1, duration: SKY.fadeMs })
        scene.tweens.add({ targets: last, alpha: 0, duration: SKY.fadeMs, onComplete: () => last?.destroy() })
      }
      now = i
    },
  }
}
