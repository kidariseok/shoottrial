// 눈마루 고지 배경. bg_hill 그림이 생기면 쓰지 않는다. 절반 크기로 한 번만 그려 두 배로 늘려, 위병소 그림의 도트 굵기와 맞춘다
import type { Scene } from 'phaser'
import { HILL } from '../data-fx'
import { createRng } from '../debug'

type Pen = CanvasRenderingContext2D
const css = (c: number) => `#${c.toString(16).padStart(6, '0')}`

export function drawHill(scene: Scene, key: string): void {
  if (scene.textures.exists(key)) return // 판을 다시 시작해도 한 번만 그린다
  const tex = scene.textures.createCanvas(key, HILL.w, HILL.h)
  if (!tex) return
  paint(tex.getContext())
  tex.refresh()
}

function paint(g: Pen): void {
  const { w, h, c } = HILL
  const rand = createRng(HILL.seed)
  const px = (x: number, y: number, pw: number, ph: number, color: number) => {
    g.fillStyle = css(color)
    g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(pw)), Math.max(1, Math.round(ph)))
  }
  // 도트 타원: 안티앨리어싱이 없게 가로줄로 채운다
  const oval = (cx: number, cy: number, rx: number, ry: number, color: number) => {
    for (let y = -Math.floor(ry); y <= ry; y++) {
      const half = rx * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2))
      px(cx - half, cy + y, half * 2, 1, color)
    }
  }
  // 울퉁불퉁한 눈밭 얼룩
  const patch = (cx: number, cy: number, rx: number, ry: number, color: number) => {
    const a = rand() * 6, b = rand() * 6
    for (let y = -Math.floor(ry); y <= ry; y++) {
      const half = rx * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2))
      const l = half + Math.round(Math.sin(y * 0.35 + a) * 3 + rand() * 2)
      const r = half + Math.round(Math.sin(y * 0.3 + b) * 3 + rand() * 2)
      px(cx - l, cy + y, l + r, 1, color)
    }
  }

  // 1. 밤하늘과 별
  HILL.sky.forEach((color, i) => px(0, (i * HILL.horizon) / HILL.sky.length, w, HILL.horizon / HILL.sky.length + 1, color))
  for (let i = 0; i < HILL.stars; i++) px(rand() * w, rand() * HILL.horizon * 0.7, 1, 1, c.star)
  // 2. 능선 세 겹. 뒤로 갈수록 흐리고, 꼭대기에 눈이 쌓였다
  for (const r of HILL.ridges) {
    for (let x = 0; x < w; x++) {
      const top = Math.round(r.y - r.amp * (0.6 * Math.sin(x / r.len + r.phase) + 0.3 * Math.sin((x / r.len) * 2.7 + r.phase * 2) + 0.12 * Math.sin(x / 3.1)))
      px(x, top, 1, HILL.floor - top + 12, r.rock)
      px(x, top, 1, r.cap + Math.round(2 * Math.sin(x / 5 + r.phase) + rand() * 3), r.snow)
      if (rand() < 0.3) px(x, top + r.cap + 3 + rand() * 9, 1, 3 + rand() * 4, r.snow)
    }
  }
  // 3. 눈밭: 바탕, 쌓인 결, 반짝임
  for (let x = 0; x < w; x++) {
    const top = Math.round(HILL.floor + 4 * Math.sin(x / 34) + 2 * Math.sin(x / 11))
    px(x, top, 1, h - top, c.snow)
    px(x, top, 1, 2, c.lit)
  }
  for (const [x, y, rx, ry] of HILL.shade) patch(x, y, rx, ry, c.shade)
  for (const [x, y, rx, ry] of HILL.lit) {
    patch(x, y + 2, rx, ry, c.shade)
    patch(x, y, rx, ry, c.lit)
  }
  for (let i = 0; i < HILL.drifts; i++) { // 바람이 만든 짧은 물결
    const x = rand() * w, y = HILL.floor + 12 + rand() * (h - HILL.floor - 14), n = 8 + rand() * 20
    for (let k = 0; k < n; k++) {
      const dy = Math.round(2 * Math.sin((k / n) * Math.PI))
      px(x + k, y - dy, 1, 1, c.lit)
      px(x + k, y - dy + 1, 1, 1, c.shade)
    }
  }
  for (let i = 0; i < HILL.sparkles; i++) px(rand() * w, HILL.floor + 8 + rand() * (h - HILL.floor - 8), 1, 1, c.bright)
  // 4. 다져진 길과 발자국: 능선에서 내려와 진지로 이어진다
  for (let y = HILL.floor + 6; y < h; y++) {
    const t = (y - HILL.floor) / (h - HILL.floor)
    const mid = w / 2 + 16 * Math.sin(y / 70), half = 20 + 34 * Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.5) + 3 * Math.sin(y / 9)
    px(mid - half, y, half * 2, 1, c.path)
    px(mid - half - 1, y, 2, 1, c.shade)
    px(mid + half, y, 1, 1, c.lit)
  }
  for (const [x0, bend, phase] of HILL.tracks) {
    for (let y = HILL.floor + 14, k = 0; y < h; y += 9, k++) {
      const x = x0 + bend * Math.sin(y / 60 + phase) + (k % 2 ? 4 : -4)
      px(x, y, 2, 3, c.print) // 앞꿈치와 뒤꿈치
      px(x, y + 4, 2, 1, c.print)
      px(x + 2, y + 1, 1, 4, c.lit)
    }
  }

  // 5. 놓인 것들. 아래에 있는 것이 앞에 오도록 y 순서로 그린다
  const shadow = (x: number, y: number, rx: number) => oval(x + 2, y, rx, Math.max(2, rx * 0.28), c.shade)
  const pine = (x: number, y: number, s: number) => {
    shadow(x, y, 13 * s)
    px(x - 2 * s, y - 7 * s, 4 * s, 7 * s, c.trunk)
    for (let k = 0; k < 4; k++) {
      const base = y - 5 * s - k * 10 * s, half = (16 - k * 3.4) * s, rise = 15 * s
      for (let i = 0; i < rise; i++) {
        const wide = half * (1 - i / rise) + (i % 3 === 0 ? 1 : 0)
        px(x - wide - 1, base - i, wide * 2 + 2, 1, c.outline)
        px(x - wide, base - i, wide * 2, 1, i < rise * 0.35 ? c.pineDark : c.pine)
        if (i > rise * 0.3) px(x - wide, base - i, wide * (0.75 + rand() * 0.5), 1, i > rise * 0.6 ? c.bright : c.lit) // 왼쪽 달빛을 받은 눈
      }
    }
  }
  const rock = (x: number, y: number, s: number) => {
    shadow(x, y, 15 * s)
    oval(x, y - 6 * s, 14 * s + 1, 8 * s + 1, c.outline)
    oval(x, y - 6 * s, 14 * s, 8 * s, c.rock)
    oval(x + 4 * s, y - 4 * s, 8 * s, 4 * s, c.rockDark)
    oval(x - 1, y - 10 * s, 12 * s, 4 * s, c.lit)
    oval(x - 3 * s, y - 11 * s, 8 * s, 2.4 * s, c.bright)
  }
  const bags = (x: number, y: number, n: number) => {
    shadow(x + (n * 11) / 2, y + 1, n * 6)
    for (let row = 0; row < 3; row++)
      for (let k = 0; k < n - (row % 2); k++) {
        const bx = x + k * 11 + (row % 2) * 5, by = y - row * 6
        px(bx + 1, by - 6, 9, 7, c.outline) // 모서리를 깎아 자루처럼 둥글게
        px(bx, by - 5, 11, 5, c.outline)
        px(bx + 2, by - 5, 7, 5, c.bag)
        px(bx + 1, by - 4, 9, 3, c.bag)
        px(bx + 2, by - 1, 7, 1, c.bagDark)
        px(bx + 5, by - 4, 1, 2, c.bagDark)
      }
    for (let k = 0; k < n; k++) { // 위에 쌓인 눈
      px(x + k * 11, y - 20 - (k % 2), 11, 4, c.lit)
      px(x + k * 11 + 1, y - 21 - (k % 2), 8, 2, c.bright)
    }
  }
  const tent = (x: number, y: number, s: number) => {
    shadow(x, y + 1, 30 * s)
    for (let i = 0; i < 30 * s; i++) {
      const half = 7 * s + (i / (30 * s)) * 22 * s
      const yy = y - 30 * s + i
      px(x - half - 1, yy, half * 2 + 2, 1, c.outline)
      px(x - half, yy, half * 2, 1, i % 11 < 5 ? c.tent : c.tentDark)
      if (i < 15 * s) px(x - half, yy, half * 2 - (rand() * 6 + i * 0.5), 1, i < 9 * s ? c.bright : c.lit)
    }
    for (let i = 0; i < 15 * s; i++) px(x - (i * 0.42), y - 15 * s + i, i * 0.84 + 1, 1, c.dark)
    px(x - 3, y - 5, 6, 5, c.lamp) // 천막 안 불빛
  }
  const crate = (x: number, y: number) => {
    shadow(x + 9, y, 10)
    px(x, y - 14, 18, 14, c.outline)
    px(x + 1, y - 13, 16, 12, c.wood)
    px(x + 1, y - 7, 16, 1, c.woodDark)
    px(x, y - 17, 18, 4, c.lit)
    px(x + 1, y - 18, 14, 2, c.bright)
  }
  // 말뚝과 철조망
  const wire = (x: number, y0: number, y1: number) => {
    for (let y = y0; y < y1; y += 5) {
      px(x - 3, y, 7, 1, c.wire)
      px(x - 4, y + 1, 1, 3, c.wire)
      px(x + 4, y + 1, 1, 3, c.wire)
    }
    for (let y = y0; y < y1; y += 44) {
      px(x - 2, y - 14, 5, 24, c.outline)
      px(x - 1, y - 13, 3, 22, c.woodDark)
      px(x - 2, y - 16, 5, 3, c.bright)
    }
  }
  for (const [x, y0, y1] of HILL.wires) wire(x, y0, y1)
  const draw = { pine, rock, bags, tent, crate: (x: number, y: number) => crate(x, y) }
  for (const [kind, x, y, s] of [...HILL.props].sort((a, b) => a[2] - b[2])) draw[kind](x, y, s)
}
