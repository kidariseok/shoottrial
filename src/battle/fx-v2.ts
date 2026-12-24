import { BlendModes, type GameObjects, type Scene, type Types } from 'phaser'
import { UI } from '../data'
import { createRng } from '../debug'
import { gunTip } from './art'
import { arcHeight, ELITE_FX, FX2, scorchAlpha } from '../data-fx'
import { amount, burst, dmgNumbersOn, explosion, extraOk, flashOk, floatText, free, pulse, rich, shake, shot, sprite, stageOf } from './fx'

// v2 연출(docs/V2-DESIGN.md §7). 전투 코드는 이 함수들만 부른다
// 규칙: 피해 판정은 부르는 쪽이 이미 끝냈거나 게임 dt로 따로 잰다. 여기서 콜백으로 판정하지 않는다
// 시간은 모두 트윈이라 2배속·일시정지를 그대로 따른다. 개수 상한은 fx.ts의 sprite·burst가 지킨다
type Side = 'ally' | 'enemy'
type Image = GameObjects.Image
const ms = (sec: number) => sec * UI.fx.msPerSec

// 날아가 맞는 탄. 아군 금색, 적 붉은색. mg는 가늘고 흩어지며, heavy는 굵고 맞은 자리에 고리가 퍼진다
// rank는 아군만 쓴다. 병장은 rifle이면 연속 예광탄, mg면 굵은 탄줄기, heavy면 굵은 빛과 큰 고리
export function bullet(scene: Scene, x0: number, y0: number, x1: number, y1: number, o: { side: Side; kind: 'rifle' | 'mg' | 'heavy'; delaySec?: number; rank?: number; color?: number }): void {
  shot(scene, x0, y0, x1, y1, o.side, o.kind, o.delaySec, o.rank, o.color)
}

// 섬광탄: 하얀 빛이 한 번 퍼지고 고리가 닿는 범위를 그린다. 넓은 번쩍임은 다른 폭발과 합쳐 1초 3번까지
export function flashbang(scene: Scene, x: number, y: number): void {
  const f = ELITE_FX.flash
  if (flashOk(scene)) {
    pulse(scene, 'big', 'glow', x, y, f.glow)
    pulse(scene, 'big', 'star', x, y, f.star)
  }
  pulse(scene, 'big', 'ring', x, y, f.ring)
  burst(scene, 'spark', x, y, f.sparks)
}

// 지난 자리마다 일정한 간격으로 연기를 남긴다. 프레임이 튀어도 간격이 고르다(여유가 없으면 성기게)
function trail(scene: Scene, px: number): (x: number, y: number) => void {
  const gap = px / amount()
  let last: { x: number; y: number } | null = null
  return (x, y) => {
    if (!last) last = { x, y }
    const d = Math.hypot(x - last.x, y - last.y)
    const n = Math.floor(d / gap)
    if (n < 1) return
    const [ux, uy] = [(x - last.x) / d, (y - last.y) / d]
    for (let i = 1; i <= n; i++) burst(scene, 'trail', last.x + ux * i * gap, last.y + uy * i * gap)
    last = { x: last.x + ux * n * gap, y: last.y + uy * n * gap }
  }
}

// 진행도 0~1을 sec초 동안 고르게 흘린다. 끝나면 그림을 돌려준다(씬이 닫히면 Phaser가 지운다)
function fly(scene: Scene, sec: number, parts: (Image | null)[], step: (t: number) => void, land?: () => void): () => void {
  step(0)
  let over = false
  const clear = () => {
    over = true
    for (const p of parts) if (p) free(scene, p)
  }
  const tween = scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: Math.max(1, ms(sec)),
    onUpdate: (tween) => step(tween.getValue() ?? 0),
    onComplete: () => {
      if (over) return
      clear()
      land?.()
    },
  })
  return () => { // 도중에 없앤다
    if (over) return
    clear()
    tween.remove()
  }
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t

// 로켓이 sec초 동안 날아간다. 돌려준 함수를 부르면 공중에서 사라진다(신궁의 격추). 꼬리 불빛, 이어지는 연기, 땅 위 그림자. 닿는 순간의 폭발은 부르는 쪽이 explosion으로 따로 낸다
export function rocket(scene: Scene, x0: number, y0: number, x1: number, y1: number, sec: number): () => void {
  const c = FX2.rocket
  const angle = Math.atan2(y1 - y0, x1 - x0)
  const [tx, ty] = [Math.cos(angle) * c.tail, Math.sin(angle) * c.tail]
  const shadow = sprite(scene, 'big', 'shadow', x0, y0, FX2.depth.shadow)?.setAlpha(c.shadowAlpha).setRotation(angle) ?? null
  const glow = rich() ? (sprite(scene, 'big', 'glow', x0, y0)?.setTint(c.glowColor).setAlpha(c.glowAlpha).setBlendMode(BlendModes.ADD).setDisplaySize(c.glowPx, c.glowPx) ?? null) : null
  const body = sprite(scene, 'big', 'rocket', x0, y0)?.setRotation(angle).setScale(c.scale) ?? null
  const smoke = trail(scene, c.trailPx)
  burst(scene, 'dustRing', x0, y0, c.blastDust)
  return fly(scene, sec, [shadow, glow, body], (t) => {
    const x = x0 + (x1 - x0) * t
    const y = y0 + (y1 - y0) * t
    body?.setPosition(x, y)
    glow?.setPosition(x - tx, y - ty)
    shadow?.setPosition(x, y + c.shadowDy)
    smoke(x - tx, y - ty)
  })
}

// 현궁: 솟아올랐다가 표적 위에서 내리꽂는 대전차 미사일. 닿는 순간의 폭발은 부르는 쪽이 explosion으로 따로 낸다
// 땅 위 그림자는 엄폐물을 지나 곧게 가고 몸체는 그 위로 높이 떠 있다. 적 로켓(주황)과 달리 금빛·흰빛이다
export function missile(scene: Scene, x0: number, y0: number, x1: number, y1: number, sec: number): void {
  const c = FX2.missile
  ;({ x: x0, y: y0 } = gunTip(scene, x0, y0)) // 현궁은 병장만 쏜다
  const room = y1 - scene.cameras.main.scrollY - c.topPad
  const peak = Math.max(c.min, Math.min(c.max, Math.hypot(x1 - x0, y1 - y0) * c.ratio, room))
  const shadow = sprite(scene, 'big', 'shadow', x0, y0, FX2.depth.shadow)?.setAlpha(c.shadowAlpha) ?? null
  const marks = [-1, 1].map((side) => sprite(scene, 'big', 'chevron', x1 + side * c.mark.from, y1)?.setRotation((side * Math.PI) / 2).setScale(c.mark.scale).setTint(c.mark.color).setAlpha(0) ?? null)
  const beam = rich() ? (sprite(scene, 'big', 'streak', x1, y1)?.setOrigin(1, 0.5).setRotation(Math.PI / 2).setTint(c.beam.color).setAlpha(0).setBlendMode(BlendModes.ADD) ?? null) : null
  const glow = rich() ? (sprite(scene, 'big', 'glow', x0, y0)?.setTint(c.glowColor).setAlpha(c.glowAlpha).setBlendMode(BlendModes.ADD).setDisplaySize(c.glowPx, c.glowPx) ?? null) : null
  const body = sprite(scene, 'big', 'rocket', x0, y0)?.setTint(c.tint) ?? null
  const smoke = trail(scene, c.trailPx)
  burst(scene, 'dustRing', x0, y0, c.blast)
  let [px, py, angle] = [x0, y0, -Math.PI / 2]
  fly(scene, sec, [shadow, ...marks, beam, glow, body], (t) => {
    const up = Math.min(1, t / c.climb)
    const dive = Math.max(0, (t - c.climb) / (1 - c.climb))
    const go = 1 - (1 - up) ** 2 // 표적 위에 가까울수록 느려져 잠깐 멈춘 듯하다가 꽂힌다
    const high = dive > 0 ? 1 - dive ** 2 : Math.sin((up * Math.PI) / 2)
    const x = mix(x0, x1, go)
    const ground = mix(y0, y1, go)
    const y = ground - high * peak
    if (x !== px || y !== py) angle = Math.atan2(y - py, x - px)
    const [tx, ty] = [Math.cos(angle) * c.tail, Math.sin(angle) * c.tail]
    const size = c.scale * (1 + high * c.grow)
    body?.setPosition(x, y).setRotation(angle).setScale(size, size * c.slim)
    glow?.setPosition(x - tx, y - ty)
    shadow?.setPosition(x, ground).setScale(mix(c.shadowScale[0], c.shadowScale[1], go))
    if (dive > 0) beam?.setPosition(x1, y).setAlpha(c.beam.alpha * dive).setScale((dive * dive * peak) / FX2.sheet.frames.streak[2], c.beam.thick)
    const lock = Math.min(1, t / c.mark.lock)
    marks.forEach((m, i) => m?.setPosition(x1 + (i ? 1 : -1) * mix(c.mark.from, c.mark.to, lock), y1).setAlpha(lock))
    smoke(x - tx, y - ty)
    ;[px, py] = [x, y]
  })
}

// K9 포격 한 발: 화면 아래(아군 뒤쪽)에서 쏜 포탄이 sec초 뒤 (x, y)에 떨어진다. 닿는 순간의 폭발은 부르는 쪽이 낸다
// 발사 섬광 → 화면 위로 솟음 → 떨어질 자리의 그림자가 커짐 → 곧게 떨어짐 → 땅이 울리는 먼지 고리
export function howitzer(scene: Scene, x: number, y: number, sec: number, from?: { x: number; y: number }): void { // from: 판 위의 자주포가 쏠 때 포구 자리
  const c = FX2.howitzer
  const cam = scene.cameras.main
  const gunX = from?.x ?? x + (Math.random() * 2 - 1) * c.jitter
  const gunY = from?.y ?? cam.scrollY + scene.scale.height - c.bottomPad
  const top = cam.scrollY - c.over
  // 발사 빛은 1초에 한 번만 낸다. 3발이 이어져도 떨어질 때의 폭발 빛이 남는다(넓은 번쩍임은 모두 합쳐 1초 3번)
  if (rich() && flashOk(scene, 'howitzer', 1) && flashOk(scene)) {
    pulse(scene, 'big', 'glow', gunX, gunY, c.flash)
    pulse(scene, 'big', 'star', gunX, gunY, c.star)
  }
  burst(scene, 'cloud', gunX, gunY, c.smoke.cloud)
  burst(scene, 'dustRing', gunX, gunY, c.smoke.dust)
  burst(scene, 'cinder', gunX, gunY, c.smoke.sparks)
  const shadow = sprite(scene, 'big', 'shadow', x, y, FX2.depth.shadow)?.setAlpha(0) ?? null
  const beam = rich() ? (sprite(scene, 'big', 'streak', gunX, gunY)?.setOrigin(1, 0.5).setTint(c.beam.color).setBlendMode(BlendModes.ADD) ?? null) : null
  const body = sprite(scene, 'big', 'shell', gunX, gunY)
  const smoke = trail(scene, c.trailPx)
  fly(scene, sec, [shadow, beam, body], (t) => {
    const rising = t < c.rise
    const falling = t >= c.fall
    const u = rising ? t / c.rise : Math.max(0, (t - c.fall) / (1 - c.fall))
    const bx = rising ? gunX : x
    const by = rising ? mix(gunY, top, u) : mix(top, y, u ** 1.5)
    const size = rising ? mix(c.riseScale[0], c.riseScale[1], u) : mix(c.fallScale[0], c.fallScale[1], u)
    // 그림은 위를 본다. 떨어질 때는 뒤집는다. 빛줄기는 늘 지나온 쪽으로 늘어진다
    body?.setVisible(rising || falling).setPosition(bx, by).setScale(size).setRotation(rising ? 0 : Math.PI)
    beam?.setVisible(rising || falling).setPosition(bx, by).setRotation(rising ? -Math.PI / 2 : Math.PI / 2).setScale(c.beam.len, c.beam.thick).setAlpha(c.beam.alpha * Math.min(1, u * 4))
    shadow?.setScale(mix(c.shadow.from, c.shadow.to, t * t)).setAlpha(mix(c.shadow.alphaFrom, c.shadow.alphaTo, t))
    if (rising) smoke(bx, by)
  }, () => {
    pulse(scene, 'big', 'ring', x, y, c.quake)
    burst(scene, 'dirt', x, y, c.land.dirt)
    burst(scene, 'dustRing', x, y, c.land.dust)
  })
}

// rank: 병장 박격포탄은 크고 금빛을 두른다
// 포물선으로 떨어지는 수류탄·포탄. 그림자는 땅을 따라가고, 높이 오를수록 물체는 커지고 그림자는 작아진다
export function lob(scene: Scene, x0: number, y0: number, x1: number, y1: number, sec: number, kind: 'grenade' | 'shell', rank = 1): { peak: number; stop: () => void } {
  const c = FX2.lob
  if (rank >= FX2.vetRank) ({ x: x0, y: y0 } = gunTip(scene, x0, y0))
  const k = c[kind]
  const peak = Math.min(k.max, Math.max(k.min, Math.hypot(x1 - x0, y1 - y0) * k.ratio))
  const shadow = sprite(scene, 'big', 'shadow', x0, y0, FX2.depth.shadow)?.setAlpha(c.shadowAlpha) ?? null
  const vet = rank >= FX2.vetRank ? FX2.vetShell : null
  const glow = vet && extraOk(scene) ? (sprite(scene, 'big', 'glow', x0, y0)?.setTint(vet.glowColor).setAlpha(vet.glowAlpha).setBlendMode(BlendModes.ADD).setDisplaySize(vet.glowPx, vet.glowPx) ?? null) : null
  const body = sprite(scene, 'big', k.frame, x0, y0)
  const smoke = k.trailPx > 0 ? trail(scene, k.trailPx) : null
  let [px, py] = [x0, y0]
  const stop = fly(scene, sec, [shadow, glow, body], (t) => {
    const high = arcHeight(t, 1)
    const x = x0 + (x1 - x0) * t
    const ground = y0 + (y1 - y0) * t
    const y = ground - high * peak
    shadow?.setPosition(x, ground).setScale(c.shadowScale * (1 - high * c.shadowMin))
    body?.setPosition(x, y).setScale(k.scale * (vet?.scale ?? 1) * (1 + high * k.grow))
    glow?.setPosition(x, y)
    // 수류탄은 돌고, 포탄은 날아가는 쪽을 본다(그림이 위를 보므로 90도 더한다)
    if (k.spin > 0) body?.setRotation(t * k.spin)
    else if (x !== px || y !== py) body?.setRotation(Math.atan2(y - py, x - px) + Math.PI / 2)
    smoke?.(x, y)
    ;[px, py] = [x, y]
  })
  return { peak, stop }
}

// 땅에 남는 그을음. 상한을 넘으면 가장 오래된 것을 지우고, 오래된 것일수록 옅다. 가까운 곳이 또 터지면 있던 것을 새것으로 되살린다
export function scorch(scene: Scene, x: number, y: number, radiusPx: number): void {
  const c = FX2.scorch
  const { ground, marks } = stageOf(scene)
  const size = (radiusPx * 2) / FX2.sheet.frames.scorchA[2]
  const near = marks.findIndex((m) => Math.hypot(m.x - x, m.y - y) < radiusPx * c.mergeRatio)
  let mark = near >= 0 ? marks.splice(near, 1)[0] : undefined
  if (mark) mark.setScale(Math.max(mark.scaleX, size))
  else {
    mark = scene.add.image(x, y, FX2.sheet.key, Math.random() < 0.5 ? 'scorchA' : 'scorchB')
    mark.setScale(size).setRotation((Math.random() * 2 - 1) * c.tilt).setFlip(Math.random() < 0.5, Math.random() < 0.5)
    ground.add(mark)
  }
  marks.push(mark)
  while (marks.length > Math.ceil(FX2.max.scorch * amount())) marks.shift()?.destroy()
  marks.forEach((m, i) => m.setAlpha(scorchAlpha(i, marks.length)))
  if (!rich()) return
  pulse(scene, 'big', 'glow', x, y, { from: radiusPx * c.emberFrom, to: radiusPx, ms: c.emberMs, alpha: c.emberAlpha, color: c.emberColor, flat: c.emberFlat, depth: FX2.depth.shadow })
  burst(scene, 'wisp', x, y)
}

export function coverHit(scene: Scene, x: number, y: number): void {
  burst(scene, 'dust', x, y, FX2.cover.hitDust)
  burst(scene, 'splinter', x, y, FX2.cover.hitBits)
}

// 엄폐물이 부서진다: 모래주머니 조각이 튀고 흙먼지가 낮게 퍼진다. 번쩍임은 없다(폭발과 구분)
export function coverBreak(scene: Scene, x: number, y: number): void {
  const c = FX2.cover
  burst(scene, 'sandbag', x, y)
  burst(scene, 'dustRing', x, y)
  burst(scene, 'cloud', x, y, c.breakCloud)
  pulse(scene, 'big', 'ring', x, y, c.ring)
  shake(scene, 'light')
}

// 제압된 적 머리 위 표시. x·y는 적의 몸 중심이고 머리 위로 올려 그린다. 지속 표시는 전투 코드가 한다
// 부르는 곳이 둘이다: 사격·수류탄으로 제압될 때와, 조준 예고 중인 적을 눌러 끊는 저지 때
// 저지는 같은 순간 같은 자리에서 commandFx('focus')가 먼저 불리는 것으로 알아보고 훨씬 크게 낸다
export function suppressMark(scene: Scene, x: number, y: number): void {
  const st = stageOf(scene)
  const now = scene.game.loop.time
  const counter = st.focused?.at === now && st.focused.x === x && st.focused.y === y
  const c = counter ? FX2.counter : FX2.suppress
  const top = y - c.dy
  if (counter) {
    pulse(scene, 'big', 'ring', x, y, FX2.counterRing)
    shake(scene, 'light')
  }
  if (now - st.said >= c.textGapMs) {
    st.said = now
    floatText(scene, x, top - c.textDy, counter ? FX2.text.counter : FX2.text.suppress, c.textColor, FX2.depth.over, c.textRise, c.textMs, c.fontPx)
  }
  const o = sprite(scene, 'big', 'chevron', x, top - c.drop)
  if (!o) return
  o.setTint(c.color).setAlpha(0).setScale(c.popScale)
  scene.tweens.add({ targets: o, alpha: 1, scale: c.scale, y: top, duration: c.popMs, ease: 'Quad.easeOut' })
  scene.tweens.add({ targets: o, alpha: 0, delay: c.popMs + c.holdMs, duration: c.outMs, onComplete: () => free(scene, o) })
}

// 치명타: 별빛 위로 큰 숫자가 떠오른다. 설정에서 숫자를 껐으면 별빛만
export function critText(scene: Scene, x: number, y: number, amount: number): void {
  const c = FX2.crit
  if (rich()) pulse(scene, 'shots', 'star', x, y, { from: c.starPx / 2, to: c.starPx, ms: c.starMs, alpha: c.starAlpha, color: c.starColor })
  if (dmgNumbersOn()) floatText(scene, x, y, `${Math.round(amount)}!`, c.color, FX2.depth.over, c.rise, c.ms, c.fontPx)
}

// ---- 큰 연출 ----
// 화면에 붙은 큰 글자. 자리(slot)마다 글자 하나를 다시 쓴다. 튀어나왔다가 머물고 사라진다
type Big = { fontPx: number; color: string; stroke: string; strokeW: number; inMs: number; holdMs: number; outMs: number }
function title(scene: Scene, slot: string, str: string, y: number, c: Big, pop: number, slide = 0): void {
  const { titles } = stageOf(scene)
  const mid = scene.scale.width / 2
  const have = titles.get(slot)
  const t = have ?? scene.add
    .text(mid, y, str, { fontFamily: UI.text.fontFamily, fontSize: `${c.fontPx}px`, fontStyle: 'bold', color: c.color, stroke: c.stroke, strokeThickness: c.strokeW })
    .setOrigin(0.5).setScrollFactor(0).setDepth(FX2.depth.text)
  titles.set(slot, t)
  scene.tweens.killTweensOf(t)
  if (t.text !== str) t.setText(str)
  t.setVisible(true).setAlpha(0).setScale(pop).setPosition(mid - slide, y)
  scene.tweens.add({ targets: t, alpha: 1, scale: 1, x: mid, duration: c.inMs, ease: 'Quad.easeOut' })
  scene.tweens.add({ targets: t, alpha: 0, delay: c.inMs + c.holdMs, duration: c.outMs, onComplete: () => t.setVisible(false) })
}

// 짧은 시간에 n명을 연속으로 쓰러뜨렸다(n >= 3). 3, 4, 5…로 이어 불리므로 글자만 갱신하고, 빛 띠는 1초 3번까지만 낸다
export function streak(scene: Scene, n: number): void {
  const c = FX2.streak
  const { width, height } = scene.scale
  const y = height * c.y
  title(scene, 'streak', `${FX2.text.streak} ×${n}`, y, c, c.popScale)
  if (!rich() || !flashOk(scene)) return
  pulse(scene, 'big', 'glow', width / 2, y, { from: c.barFrom, to: c.barTo, ms: c.barMs, alpha: c.barAlpha, color: c.barColor, flat: c.barFlat, depth: FX2.depth.overlay, fixed: true })
  const cam = scene.cameras.main
  burst(scene, 'star', width / 2 + cam.scrollX, y + cam.scrollY)
}

// 보스 등장: 어두운 띠와 경고 빗금 사이로 이름이 밀려 들어온다. 1초 안에 끝난다
export function bossIntro(scene: Scene, name: string): void {
  const c = FX2.boss
  const { width, height } = scene.scale
  const y = height * c.y
  const over = FX2.depth.overlay
  const tile = FX2.sheet.frames.hazard[2]
  const parts: [Image | null, number][] = [[sprite(scene, 'big', 'px', width / 2, y, over)?.setTint(c.bandColor).setDisplaySize(width, c.bandH) ?? null, c.bandAlpha]]
  for (let x = 0; x < width; x += tile)
    for (const side of [-1, 1])
      parts.push([sprite(scene, 'big', 'hazard', x, y + (side * (c.bandH - c.stripeH)) / 2, over)?.setOrigin(0, 0.5).setTint(c.stripeTint).setDisplaySize(tile, c.stripeH) ?? null, 1])
  if (rich() && flashOk(scene))
    for (const x of [0, width]) parts.push([sprite(scene, 'big', 'glow', x, height / 2, over)?.setTint(c.edgeColor).setBlendMode(BlendModes.ADD).setDisplaySize(c.edgeW, height) ?? null, c.edgeAlpha])
  for (const [o, alpha] of parts) {
    if (!o) continue
    o.setScrollFactor(0).setAlpha(0)
    scene.tweens.add({ targets: o, alpha, duration: c.inMs })
    scene.tweens.add({ targets: o, alpha: 0, delay: c.inMs + c.holdMs, duration: c.outMs, onComplete: () => free(scene, o) })
  }
  title(scene, 'bossTag', FX2.text.boss, y - c.tagDy, { ...c, fontPx: c.tagPx, color: c.tagColor, strokeW: 0 }, 1)
  title(scene, 'boss', name, y + c.nameDy, c, 1, c.slide)
}

// 판을 시작할 때: 어두운 띠에 전선 이름과 임무가 떠올랐다 사라진다. 입력은 막지 않는다
export function frontIntro(scene: Scene, name: string, order: string): void {
  const c = FX2.front
  const { width, height } = scene.scale
  const y = height * c.y
  const bar = (dy: number, h: number, tint: number) => sprite(scene, 'big', 'px', width / 2, y + dy, c.depth)?.setTint(tint).setDisplaySize(width, h)
  const parts = [[bar(0, c.bandH, c.bandColor), c.bandAlpha], [bar(-c.bandH / 2, c.lineH, c.lineColor), 1], [bar(c.bandH / 2, c.lineH, c.lineColor), 1]] as const
  for (const [o, alpha] of parts) {
    if (!o) continue
    o.setScrollFactor(0).setAlpha(0)
    scene.tweens.add({ targets: o, alpha, duration: c.inMs })
    scene.tweens.add({ targets: o, alpha: 0, delay: c.inMs + c.holdMs, duration: c.outMs, onComplete: () => free(scene, o) })
  }
  title(scene, 'front', name, y + c.nameDy, c, 1, -c.slide)
  title(scene, 'order', order, y + c.orderDy, { ...c, fontPx: c.orderPx, color: c.orderColor }, 1, c.slide)
}

// 마지막 처치: 빛이 크게 터지고 고리 두 개와 가로 빛줄기, 금빛 조각이 퍼진다
export function finalBlow(scene: Scene, x: number, y: number): void {
  const c = FX2.final
  const { width, height } = scene.scale
  if (rich() && flashOk(scene)) {
    pulse(scene, 'big', 'glow', x, y, c.glow)
    pulse(scene, 'big', 'star', x, y, c.star)
    pulse(scene, 'big', 'glow', width / 2, y, c.beam)
  }
  for (const r of c.rings) pulse(scene, 'big', 'ring', x, y, r)
  burst(scene, 'star', x, y, c.stars)
  burst(scene, 'cinder', x, y, c.embers)
  stageOf(scene).titles.get('streak')?.setVisible(false) // 같은 자리에 뜨는 연속 처치 글자를 비킨다
  title(scene, 'final', FX2.text.final, height * c.y, c, c.popScale)
}

// ---- 날씨 ----
// 화면에 붙은 이미터 하나. 같은 날씨를 다시 부르면 그대로 둔다. 개수는 fx.ts가 매 프레임 여유에 맞춘다
export function weather(scene: Scene, kind: 'none' | 'snow' | 'rain' | 'blizzard'): void {
  const st = stageOf(scene)
  if ((st.weather?.kind ?? 'none') === kind) return
  st.weather?.emitter.destroy()
  if (st.weather?.veil) {
    scene.tweens.killTweensOf(st.weather.veil)
    st.weather.veil.destroy()
  }
  st.weather = null
  if (kind === 'none') return
  const c = FX2.weather
  const k = c[kind]
  const { width, height } = scene.scale
  const fall = height - c.top * 2
  const lifeMs = (k.fallMs.min + k.fallMs.max) / 2
  const max = Math.ceil(FX2.max.weather * amount())
  const cfg: Types.GameObjects.Particles.ParticleEmitterConfig = {
    frame: [...k.frame],
    x: { min: -k.spreadX, max: width + k.spreadX },
    y: c.top,
    lifespan: { ...k.fallMs },
    speedX: { ...k.windX },
    speedY: { onEmit: (p) => (fall / (p?.life || lifeMs)) * UI.fx.msPerSec }, // 수명이 먼저 정해지므로 바닥에 닿을 때 끝나게 속도를 맞춘다
    scale: { ...k.scale },
    alpha: { ...k.alpha },
    tint: [...k.tint],
    rotate: k.rotate,
    frequency: lifeMs / max,
    maxAliveParticles: max,
  }
  const emitter = scene.add.particles(0, 0, FX2.sheet.key, cfg).setScrollFactor(0).setDepth(FX2.depth.weather)
  emitter.fastForward(k.fallMs.max, c.warmStepMs)
  st.weather = { kind, emitter, lifeMs, veil: kind === 'blizzard' ? gustVeil(scene) : undefined }
}

// 눈보라의 바람 줄기: 비스듬한 흰 줄 무늬 한 장이 화면을 빠르게 지나간다. 그림 한 장이라 휴대폰에서도 가볍다
function gustVeil(scene: Scene): GameObjects.TileSprite {
  const c = FX2.weather.veil
  const tex = scene.textures.exists(c.key) ? null : scene.textures.createCanvas(c.key, c.size, c.size)
  if (tex) {
    const g = tex.getContext()
    const rand = createRng(c.seed)
    for (let i = 0; i < c.lines; i++) {
      const [x, y, n] = [rand() * c.size, rand() * c.size, c.len.min + rand() * (c.len.max - c.len.min)]
      g.fillStyle = `rgba(255,255,255,${(c.alphaLine.min + rand() * (c.alphaLine.max - c.alphaLine.min)).toFixed(2)})`
      for (let k = 0; k < n; k += c.px) g.fillRect((((x - k) % c.size) + c.size) % c.size, (y + k * c.slope) % c.size, c.px, c.px) // 가장자리에서 이어진다
    }
    tex.refresh()
  }
  const { width, height } = scene.scale
  const veil = scene.add.tileSprite(0, 0, width, height, c.key).setOrigin(0, 0).setScrollFactor(0).setDepth(FX2.depth.weather).setTileScale(c.scale).setAlpha(0)
  scene.tweens.add({ targets: veil, alpha: c.alpha, duration: c.inMs })
  scene.tweens.add({ targets: veil, tilePositionX: c.size * c.loops, tilePositionY: -c.size * c.loops * c.slope, duration: c.ms, repeat: -1 })
  return veil
}

// ---- 명령 ----
// 명령을 쓴 순간. focus는 표적 위치, cover는 배치 구역 중심, grenade는 떨어질 자리(던지는 순간에 불린다)
export function commandFx(scene: Scene, kind: 'focus' | 'cover' | 'grenade', x: number, y: number): void {
  if (kind === 'focus') focusOrder(scene, x, y)
  else if (kind === 'cover') coverOrder(scene, x, y)
  else landingMark(scene, x, y)
}

// 집중 사격: 조준 표시가 표적에 탁 맞물리며 빛이 튄다. 남는 고리는 전투 코드가 그린다
function focusOrder(scene: Scene, x: number, y: number): void {
  const c = FX2.command.focus
  stageOf(scene).focused = { x, y, at: scene.game.loop.time }
  burst(scene, 'spark', x, y, c.sparks)
  if (rich()) pulse(scene, 'big', 'star', x, y, c.star)
  const o = sprite(scene, 'big', 'reticle', x, y)
  if (!o) return
  const px = FX2.sheet.frames.reticle[2]
  o.setTint(c.color).setAlpha(c.alphaFrom).setScale(c.from / px).setRotation(-c.turn)
  scene.tweens.add({ targets: o, alpha: 1, scale: c.to / px, rotation: 0, duration: c.inMs, ease: 'Quad.easeIn' })
  scene.tweens.add({ targets: o, alpha: 0, delay: c.inMs + c.holdMs, duration: c.outMs, onComplete: () => free(scene, o) })
}

// 수류탄이 떨어질 자리: 적 발밑에서 작은 고리 하나가 떨어지는 순간까지 조여 든다. 폭발은 부르는 쪽이 따로 낸다
function landingMark(scene: Scene, x: number, y: number): void {
  const c = FX2.command.grenade
  const o = sprite(scene, 'big', 'ring', x, y, FX2.depth.floor)
  if (!o) return
  const px = FX2.sheet.frames.ring[2]
  o.setTint(c.color).setAlpha(c.alphaFrom).setScale(c.from / px)
  scene.tweens.add({ targets: o, alpha: c.alphaTo, scale: c.to / px, duration: c.ms, onComplete: () => free(scene, o) })
}

// 전원 엄폐: 배치 구역에 푸른 막이 덮이고 앞쪽 끝에 밝은 선이 그어진다. 열마다 "숙여" 화살표가 차례로 내려온다
function coverOrder(scene: Scene, x: number, y: number): void {
  const c = FX2.command.cover
  pulse(scene, 'big', 'px', x, y, c.veil)
  if (rich() && flashOk(scene)) pulse(scene, 'big', 'glow', x, y - c.edgeDy, c.edge)
  for (let i = 0; i < c.chevrons; i++) {
    const cx = x + ((i + 0.5) / c.chevrons - 0.5) * c.w
    burst(scene, 'dust', cx, y + c.dustDy, c.dust)
    const o = sprite(scene, 'big', 'chevron', cx, y - c.drop)
    if (!o) continue
    const delay = i * c.stagger
    o.setTint(c.color).setAlpha(0).setScale(c.scale)
    scene.tweens.add({ targets: o, alpha: 1, y, delay, duration: c.inMs, ease: 'Quad.easeOut' })
    scene.tweens.add({ targets: o, alpha: 0, delay: delay + c.inMs + c.holdMs, duration: c.outMs, onComplete: () => free(scene, o) })
  }
}

// 정예의 총구: 보통 화염 위에 십자 불꽃과 작은 고리. 넓은 번쩍임이 아니라 화면이 깜빡이지 않는다
export function eliteMuzzle(scene: Scene, x: number, y: number, color: number): void {
  const at = gunTip(scene, x, y)
  pulse(scene, 'shots', 'star', at.x, at.y, { ...ELITE_FX.muzzle.star, color })
  pulse(scene, 'shots', 'ring', at.x, at.y, { ...ELITE_FX.muzzle.ring, color })
}

// 신궁의 유도탄: 연기 꼬리를 남기며 sec초 만에 닿는다. 닿으면 공중에서 터진다
export function intercept(scene: Scene, x0: number, y0: number, x1: number, y1: number, sec: number): void {
  const c = ELITE_FX.sam
  const angle = Math.atan2(y1 - y0, x1 - x0)
  const glow = rich() ? (sprite(scene, 'big', 'glow', x0, y0)?.setTint(c.glowColor).setBlendMode(BlendModes.ADD).setDisplaySize(c.glowPx, c.glowPx) ?? null) : null
  const body = sprite(scene, 'big', 'rocket', x0, y0)?.setRotation(angle).setScale(c.scale).setTint(c.tint) ?? null
  const smoke = trail(scene, c.trailPx)
  fly(scene, sec, [glow, body], (t) => {
    const [x, y] = [mix(x0, x1, t), mix(y0, y1, t)]
    body?.setPosition(x, y)
    glow?.setPosition(x, y)
    smoke(x, y)
  }, () => {
    explosion(scene, x1, y1, c.blast)
    pulse(scene, 'big', 'ring', x1, y1, c.ring)
    burst(scene, 'spark', x1, y1, c.sparks)
    floatText(scene, x1, y1 + c.textDy, c.text, c.textColor, UI.fx.fxDepth, UI.fx.popupRise, UI.fx.popupMs)
  })
}

// 자주포 포구의 흙먼지. 발사 불빛은 howitzer가 낸다
export function gunDust(scene: Scene, x: number, y: number): void {
  burst(scene, 'dustRing', x, y, ELITE_FX.k9.dust)
  burst(scene, 'cloud', x, y, ELITE_FX.k9.cloud)
}
