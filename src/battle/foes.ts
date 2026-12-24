// T-145 새 적의 움직임과 임시 그림. 수치는 data.ts(ENEMIES·AIM·AIR), 판정 계산은 rules.ts에 있다
import type { Scene } from 'phaser'
import { AIM, AIR, ART, BATTLE_AUDIO, ENEMIES, GRID, type EnemyType } from '../data'
import { playAt } from '../audio'
import { artKey, droneTarget, enemyAttackDamage } from '../rules'
import { hasArt, moveMotion } from './art'
import { rocket } from './fx-v2'
import { startAim, tightenAim, type Ctx, type Enemy } from './enemies'

// 이 적을 그릴 그림. 아직 그림이 없는 새 적은 코드로 그린 임시 그림을 쓴다. 파일이 들어오면 저절로 바뀐다
export function foeKey(scene: Scene, type: EnemyType): string | null {
  const key = type === 'boss' ? artKey('boss', 'apc', 'hull') : artKey('enemy', type, 'move')
  if (hasArt(key)) return key
  return type === 'drone' ? drawDrone(scene) : null
}

// 임시 드론: 네 날개와 매단 폭약. 도트 한 칸이 2px이다
function drawDrone(scene: Scene): string {
  const { key, dot, parts } = ART.drone
  if (scene.textures.exists(key)) return key
  const tex = scene.textures.createCanvas(key, ART.drone.size, ART.drone.size)!
  const g = tex.getContext()
  for (const [x, y, w, h, color] of parts) {
    g.fillStyle = `#${color.toString(16).padStart(6, '0')}`
    g.fillRect(x * dot, y * dot, w * dot, h * dot)
  }
  tex.refresh()
  scene.anims.create({ key, frames: [{ key }] })
  return key
}

// 드론 한 틱: 자기 열의 첫 아군 앞까지 날아가 겨누고 내리꽂힌다. 겨눈 자리는 바뀌지 않는다
// 그 열에 아군이 없으면 저지선까지 날아간다. 방어선에 닿으면 true
export function droneStep(ctx: Ctx, e: Enemy, walk: number, fire: number): boolean {
  if (!e.aim) {
    const target = droneTarget(e, ctx.allies)
    if (!target || target.y - e.y > AIR.hover) {
      moveMotion(e.view, ENEMIES.drone.speed, true)
      e.y += ENEMIES.drone.speed * walk
      return e.y >= GRID.lineY
    }
    e.plant = 0
    startAim(ctx, e, target, ENEMIES.drone.splash)
    playAt(BATTLE_AUDIO.aim, e.col, e)
  }
  e.plant += fire
  tightenAim(e, Math.min(1, e.plant / AIM.drone!))
  const at = e.aim!
  if (e.plant < AIM.drone!) return false
  const p = ctx.board.toScreen(at.col, at.y)
  playAt(BATTLE_AUDIO.enemy.drone, e.col)
  ctx.rockets.push({ col: at.col, y: at.y, left: AIR.fall, dmg: enemyAttackDamage('drone', e.wave), radius: ENEMIES.drone.splash, over: true })
  rocket(ctx.scene, e.view.x, e.view.y - AIR.lift, p.x, p.y, AIR.fall)
  e.planted = true // 스스로 터졌다. 처치로 세지 않는다
  e.gone = true
  return false
}
