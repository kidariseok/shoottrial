import type { Scene } from 'phaser'
import { burst, comboText, dmgText, explosion, tracer } from './fx'

// v2 연출(docs/V2-DESIGN.md §7). 전투 코드는 이 함수들만 부른다. T-132가 속을 채운다.
// 규칙: 피해 판정은 부르는 쪽이 이미 끝냈거나 게임 dt로 따로 잰다. 여기서 콜백으로 판정하지 않는다.
// ponytail: 아래는 기존 연출로 이어 둔 임시 구현이다
type Side = 'ally' | 'enemy'

export function bullet(scene: Scene, x0: number, y0: number, x1: number, y1: number, o: { side: Side; kind: 'rifle' | 'mg' | 'heavy'; delaySec?: number }): void {
  tracer(scene, x0, y0, x1, y1, o.delaySec ?? 0)
}
// 로켓이 sec초 동안 날아간다. 닿는 순간의 폭발은 부르는 쪽이 explosion으로 따로 낸다
export function rocket(_scene: Scene, _x0: number, _y0: number, _x1: number, _y1: number, _sec: number): void {}
// 포물선으로 떨어지는 수류탄·포탄
export function lob(_scene: Scene, _x0: number, _y0: number, _x1: number, _y1: number, _sec: number, _kind: 'grenade' | 'shell'): void {}
// 땅에 남는 그을음. 개수 상한은 이 파일이 지킨다
export function scorch(_scene: Scene, _x: number, _y: number, _radiusPx: number): void {}
export function coverHit(scene: Scene, x: number, y: number): void {
  burst(scene, 'dust', x, y)
}
export function coverBreak(scene: Scene, x: number, y: number): void {
  explosion(scene, x, y, 0.5, false)
}
// 제압된 적 머리 위 표시(한 번 번쩍). 지속 표시는 전투 코드가 한다
export function suppressMark(_scene: Scene, _x: number, _y: number): void {}
export function critText(scene: Scene, x: number, y: number, amount: number): void {
  dmgText(scene, x, y, amount)
}
// 짧은 시간에 n명을 연속으로 쓰러뜨렸다(n >= 3)
export function streak(_scene: Scene, _n: number): void {}
export function bossIntro(_scene: Scene, _name: string): void {}
export function finalBlow(scene: Scene, x: number, y: number): void {
  comboText(scene, x, y)
}
export function weather(_scene: Scene, _kind: 'none' | 'snow' | 'rain'): void {}
// 명령을 쓴 순간. focus는 표적 위치, cover는 배치 구역 중심, grenade는 고른 지점
export function commandFx(_scene: Scene, _kind: 'focus' | 'cover' | 'grenade', _x: number, _y: number): void {}
