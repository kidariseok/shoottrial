import type { Scene, GameObjects } from 'phaser'
import { ART, ENEMIES, FORECAST, LAYOUT, SCOUT, UI, type EnemyType } from '../data'
import { artKey, scoutLanes, type SpawnEvent } from '../rules'
import { hasArt } from './art'

// 상단 막대의 아래 끝(논리 px). 노치와 보스 체력 줄에 따라 높이가 달라 화면에서 잰다
export function hudBottom(scene: Scene): number {
  const canvas = scene.game.canvas.getBoundingClientRect()
  const hud = document.querySelector('.ui-hud:not(.hidden)')?.getBoundingClientRect()
  return hud && canvas.height > 0 ? ((hud.bottom - canvas.top) * scene.scale.height) / canvas.height : LAYOUT.hudH
}

// 떠 있는 첫 적 안내의 아래 끝(논리 px). 없으면 0. 눈보라 예보가 그 아래로 비킨다
export function guideBottom(scene: Scene): number {
  const canvas = scene.game.canvas.getBoundingClientRect()
  const guide = document.querySelector('.ui-enemy-guide:not(.hidden)')?.getBoundingClientRect()
  return guide && canvas.height > 0 ? ((guide.bottom - canvas.top) * scene.scale.height) / canvas.height : 0
}

// 정찰 보고: 준비하는 동안 줄마다 가장 위험한 적의 그림과 적 수. 화면에 붙어 있고 입력은 받지 않는다
export function scoutStrip(scene: Scene, plan: readonly SpawnEvent[]): GameObjects.Container {
  const { h, gap, img, bossImg, imgX, textX, fontPx, bg, bgAlpha, edge, boss, bossW } = SCOUT.strip
  const w = LAYOUT.cell - gap * 2
  const strip = scene.add.container(0, hudBottom(scene) + gap).setScrollFactor(0).setDepth(UI.fx.labelDepth)
  scoutLanes(plan).forEach(({ type, n }, col) => {
    const x = LAYOUT.marginX + (col + 0.5) * LAYOUT.cell
    const big = type === 'boss'
    strip.add(scene.add.rectangle(x, h / 2, w, h, bg, bgAlpha).setStrokeStyle(big ? bossW : UI.stroke, big ? boss : edge))
    if (type) strip.add(face(scene, type, x + imgX, h / 2, big ? bossImg : img))
    strip.add(scene.add.text(type ? x + textX : x, h / 2, type ? `${n}` : SCOUT.none, { fontFamily: UI.text.fontFamily, fontSize: `${fontPx}px`, fontStyle: 'bold', color: big ? SCOUT.strip.bossText : UI.text.color }).setOrigin(0.5))
  })
  return strip
}

function face(scene: Scene, type: EnemyType, x: number, y: number, size: number): GameObjects.GameObject {
  const key = type === 'boss' ? artKey('boss', 'apc', 'hull') : artKey('enemy', type, 'move')
  if (!hasArt(key)) return scene.add.rectangle(x, y, size, size, ENEMIES[type].color)
  const s = scene.add.sprite(x, y, key, 0)
  if (type === 'dogPlus') s.setTint(ART.dogPlusTint)
  return s.setScale(size / Math.max(s.width, s.height))
}

export type Forecast = keyof typeof FORECAST.text
// 눈보라 예보: 다음 웨이브(next)·이번 웨이브(now) 준비와 전투 중(storm). 화면에 붙어 있고 입력은 받지 않는다
export function forecastStrip(scene: Scene, kind: Forecast): GameObjects.Container {
  const { head, tip } = FORECAST.text[kind]
  const { w, h, pad, bg, bgAlpha, edge, headPx, tipPx, headColor, tipColor, flake } = FORECAST
  const tall = tip ? h * 2 - pad : h
  const x = LAYOUT.width / 2
  const box = scene.add.container(0, 0).setScrollFactor(0).setDepth(UI.fx.labelDepth)
  const text = (str: string, y: number, px: number, color: string) => scene.add.text(x, y, str, { fontFamily: UI.text.fontFamily, fontSize: `${px}px`, fontStyle: 'bold', color }).setOrigin(0.5)
  const title = text(head, h / 2, headPx, headColor)
  const icons = [-1, 1].map((side) => {
    const g = scene.add.graphics({ x: x + side * (title.width / 2 + flake * 2), y: h / 2 }).lineStyle(3, edge)
    for (let k = 0; k < 3; k++) g.lineBetween(-Math.cos((k * Math.PI) / 3) * flake, -Math.sin((k * Math.PI) / 3) * flake, Math.cos((k * Math.PI) / 3) * flake, Math.sin((k * Math.PI) / 3) * flake)
    return g
  })
  const width = tip ? w : title.width + flake * 8
  box.add([scene.add.rectangle(x, tall / 2, width, tall, bg, bgAlpha).setStrokeStyle(UI.stroke, edge), title, ...icons])
  if (tip) box.add(text(tip, h * 1.5 - pad, tipPx, tipColor))
  return box
}
