// T-145 새 적의 움직임과 임시 그림. 수치는 data.ts(ENEMIES·AIM·AIR), 판정 계산은 rules.ts에 있다
import type { GameObjects, Scene } from 'phaser'
import { AIM, AIR, ART, BATTLE_AUDIO, ENEMIES, GRID, HIDE, LAYOUT, LOB, TANK, UI, V2_FX, type EnemyType } from '../data'
import { playAt } from '../audio'
import { artKey, droneTarget, enemyAttackDamage, spotted } from '../rules'
import { hasArt, moveMotion } from './art'
import { floatText } from './fx'
import { lob, rocket } from './fx-v2'
import { postKey } from './advance'
import { startAim, tightenAim, type Ctx, type Enemy, type Shown } from './enemies'

// 이 적을 그릴 그림과 색. 아직 그림이 없는 새 적은 빌려 쓰거나 코드로 그린다. 파일이 들어오면 저절로 바뀐다
export function foeArt(scene: Scene, type: EnemyType): { key: string | null; tint?: number; turret?: string } {
  if (type === 'post') return { key: postKey(scene) }
  const heavy = type === 'boss' ? 'apc' : type === 'tank' ? 'tank' : null
  const turretOf = (who: string) => (hasArt(artKey('boss', who, 'turret')) ? artKey('boss', who, 'turret') : undefined)
  const key = heavy ? artKey('boss', heavy, 'hull') : artKey('enemy', type, 'move')
  if (hasArt(key)) return { key, tint: type === 'dogPlus' ? ART.dogPlusTint : undefined, turret: heavy ? turretOf(heavy) : undefined }
  const stand = ART.stand[type]
  if (stand && hasArt(stand.key)) return { ...stand, turret: heavy ? turretOf('apc') : undefined }
  return { key: type === 'drone' ? drawDrone(scene) : null }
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

// 물속을 걷는 적은 그림자 대신 물거품을 두른다
export function wade(e: Enemy, lanes: readonly number[]): void {
  const wet = !ENEMIES[e.type].air && e.y < GRID.deployTop && (lanes[e.col] ?? 1) < 1
  if (wet === (e.view.getData('wet') ?? false)) return
  e.view.setData('wet', wet)
  const { color, alpha } = wet ? ART.foam : ART.shadow
  ;(e.view.getData('shadow') as GameObjects.Ellipse | undefined)?.setFillStyle(color, alpha)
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
  const [x, y] = [e.view.x, e.view.y - AIR.lift]
  ctx.rockets.push({ col: at.col, y: at.y, left: AIR.fall, dmg: enemyAttackDamage('drone', e.wave), radius: ENEMIES.drone.splash, over: true, shown: { x, y, sec: AIR.fall, stop: rocket(ctx.scene, x, y, p.x, p.y, AIR.fall) } })
  e.planted = true // 스스로 터졌다. 처치로 세지 않는다
  e.gone = true
  return false
}

// 숨은 침투조 한 틱: 아군이 찾아내면 드러나고, 아니면 걸을 때마다 발자국을 남긴다
export function hideStep(ctx: Ctx, e: Enemy): void {
  if (spotted(e, ctx.allies.map((a) => ({ col: a.col, y: a.y, alive: a.combat.alive, card: a.unit.card })))) return reveal(ctx.scene, e)
  const n = Math.floor(e.y / HIDE.step)
  if (n === e.view.getData('step')) return
  e.view.setData('step', n)
  const { w, h, dx, dy, color, alpha, ms } = HIDE.print
  const mark = ctx.scene.add.ellipse(e.view.x + (n % 2 ? dx : -dx), e.view.y + dy, w, h, color, alpha).setDepth(UI.fx.enemyDepth - 1)
  ctx.scene.tweens.add({ targets: mark, alpha: 0, duration: ms, onComplete: () => mark.destroy() })
}

// 드러난다. 한번 드러나면 다시 숨지 못한다
export function reveal(scene: Scene, e: Enemy): void {
  if (!e.hidden) return
  e.hidden = false
  scene.tweens.killTweensOf(e.view)
  e.view.setAlpha(1)
  if (e.hp <= 0 || e.gone) return
  floatText(scene, e.view.x, e.view.y - UI.fx.muzzleDy, HIDE.text, HIDE.textColor, UI.fx.fxDepth, UI.fx.popupRise, UI.fx.popupMs)
  playAt(BATTLE_AUDIO.spotted, e.col)
}

// 박격포조의 포탄: 나는 동안에도 떨어질 자리를 계속 보여 준다
export function shellFx(scene: Scene, x0: number, y0: number, x1: number, y1: number): Pick<Shown, 'peak' | 'stop'> {
  const { color, fill, line, lineW } = V2_FX.aim
  const r = ENEMIES.mortarteam.splash * LAYOUT.cell * 2
  const mark = scene.add.ellipse(x1, y1, r, r, color, fill).setStrokeStyle(lineW, color, line).setDepth(UI.fx.fxDepth)
  const arc = lob(scene, x0, y0, x1, y1, LOB.flight, 'shell')
  scene.tweens.add({ targets: mark, scale: 0.85, duration: LOB.flight * UI.fx.msPerSec, onComplete: () => mark.destroy() })
  return { peak: arc.peak, stop: () => { arc.stop(); scene.tweens.killTweensOf(mark); mark.destroy() } }
}

// 전차의 앞 장갑 표시: 정면(아래쪽)의 두꺼운 쇠빛 호
export function frontPlate(scene: Scene): GameObjects.Graphics {
  const { r, y, from, to, w, color, alpha } = TANK.plate
  const g = scene.add.graphics({ x: 0, y }).lineStyle(w, color, alpha)
  g.beginPath().arc(0, 0, r, (from * Math.PI) / 180, (to * Math.PI) / 180).strokePath()
  return g
}

// 정면으로 쏜 총이 튕긴다. 답(옆 열)을 함께 알려 준다
export function deflect(scene: Scene, e: Enemy, clock: number): void {
  const last = (e.view.getData('deflect') as number | undefined) ?? -Infinity
  if (clock >= last && clock - last < TANK.textSec) return
  e.view.setData('deflect', clock)
  floatText(scene, e.view.x, e.view.y + TANK.textDy, TANK.text, TANK.textColor, UI.fx.fxDepth, UI.fx.popupRise, TANK.textMs)
}
