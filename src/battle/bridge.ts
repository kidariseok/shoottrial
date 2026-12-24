// 안개천 교량 배경. bg_bridge 그림이 생기면 쓰지 않는다. 눈마루(hill.ts)처럼 절반 크기로 한 번만 그려 두 배로 늘린다
import type { Scene } from 'phaser'
import { BRIDGE } from '../data-fx'
import { LAYOUT } from '../data'
import { createRng } from '../debug'

type Pen = CanvasRenderingContext2D
const css = (c: number) => `#${c.toString(16).padStart(6, '0')}`

export function drawBridge(scene: Scene, key: string): void {
  if (scene.textures.exists(key)) return // 판을 다시 시작해도 한 번만 그린다
  const tex = scene.textures.createCanvas(key, BRIDGE.w, BRIDGE.h)
  if (!tex) return
  paint(tex.getContext())
  tex.refresh()
}

// 강 위를 흐르는 물안개. 이어지는 무늬 한 장을 띠로 늘여 옆으로 민다
export function riverMist(scene: Scene): void {
  const { key, size, puffs, bands } = BRIDGE.mist
  const tex = scene.textures.exists(key) ? null : scene.textures.createCanvas(key, size, size)
  if (tex) {
    const g = tex.getContext()
    const rand = createRng(BRIDGE.seed)
    for (let i = 0; i < puffs; i++) {
      const [x, y, r] = [rand() * size, size * (0.3 + rand() * 0.4), size * (0.12 + rand() * 0.16)]
      for (const dx of [-size, 0, size]) { // 가장자리에서 이어진다
        const fog = g.createRadialGradient(x + dx, y, 0, x + dx, y, r)
        fog.addColorStop(0, 'rgba(214,228,234,0.35)')
        fog.addColorStop(1, 'rgba(214,228,234,0)')
        g.fillStyle = fog
        g.fillRect(x + dx - r, y - r, r * 2, r * 2)
      }
    }
    tex.refresh()
  }
  const h = scene.scale.height
  bands.forEach(([y, tall, alpha, ms], i) => {
    const band = scene.add.tileSprite(LAYOUT.width / 2, y * h, LAYOUT.width, size, key).setAlpha(alpha).setScale(1, (tall * h) / size)
    scene.tweens.add({ targets: band, tilePositionX: i % 2 ? -size * 4 : size * 4, duration: ms, repeat: -1 })
  })
}

function paint(g: Pen): void {
  const { w, h, c, far, shore, left, right } = BRIDGE
  const rand = createRng(BRIDGE.seed)
  const px = (x: number, y: number, pw: number, ph: number, color: number) => {
    g.fillStyle = css(color)
    g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(pw)), Math.max(1, Math.round(ph)))
  }
  const oval = (cx: number, cy: number, rx: number, ry: number, color: number) => {
    for (let y = -Math.floor(ry); y <= ry; y++) {
      const half = rx * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2))
      px(cx - half, cy + y, half * 2, 1, color)
    }
  }
  // 1. 흐린 하늘과 안개 낀 산
  BRIDGE.sky.forEach((color, i) => px(0, (i * far) / BRIDGE.sky.length, w, far / BRIDGE.sky.length + 1, color))
  for (const r of BRIDGE.hills) for (let x = 0; x < w; x++) {
    const top = Math.round(r.y - r.amp * (0.6 * Math.sin(x / r.len + r.phase) + 0.3 * Math.sin((x / r.len) * 2.3 + r.phase)))
    px(x, top, 1, far - top + 10, r.color)
  }
  // 2. 강물: 가운데가 깊고 물가가 얕다. 가로 물결이 반짝인다
  px(0, far + 4, w, shore - far, c.water)
  for (let y = far + 4; y < shore; y++) {
    const edge = 5 + 3 * Math.sin(y / 17) + rand() * 2
    px(0, y, edge, 1, c.shallow)
    px(w - edge, y, edge, 1, c.shallow)
    if (y % 3 === 0) for (const x of [left - 26, right + 4]) px(x + rand() * 4, y, 20, 1, c.deep) // 다리 그늘
  }
  for (let i = 0; i < BRIDGE.ripples; i++) {
    const side = rand() < 0.5 ? rand() * left : right + rand() * (w - right)
    const y = far + 10 + rand() * (shore - far - 14), n = 4 + rand() * 13, bright = rand()
    px(side, y, n, 1, bright > 0.86 ? c.foam : bright > 0.6 ? c.glint : c.wave)
    px(side + 2, y + 1, n * 0.7, 1, c.deep)
  }
  px(0, far + 2, w, 4, c.reedDark) // 건너편 둑
  for (let x = 0; x < w; x += 2) px(x, far - 1 - rand() * 4, 1, 5, rand() < 0.5 ? c.reed : c.reedDark)
  // 3. 우리 쪽 둑: 젖은 흙과 물가의 거품
  for (let x = 0; x < w; x++) {
    const top = Math.round(shore + 5 * Math.sin(x / 23) + 2 * Math.sin(x / 7))
    px(x, top - 3, 1, 3, c.foam)
    px(x, top, 1, 5, c.mudDark)
    px(x, top + 5, 1, h - top, c.mud)
  }
  for (let i = 0; i < BRIDGE.tufts; i++) {
    const x = rand() * w, y = shore + 18 + rand() * (h - shore - 20)
    px(x, y, 3, 1, c.grassDark)
    px(x, y - 3, 1, 3, c.grass)
    px(x + 2, y - 4, 1, 4, c.grass)
  }
  for (let i = 0; i < 26; i++) oval(rand() * w, shore + 26 + rand() * (h - shore - 30), 14 + rand() * 26, 4 + rand() * 6, rand() < 0.5 ? c.mudDark : c.mudLit)
  // 4. 다리에서 이어진 길
  for (let y = shore - 2; y < h; y++) {
    const t = (y - shore) / (h - shore), half = 96 - 34 * Math.min(1, t * 2.4) + 3 * Math.sin(y / 11), mid = w / 2 + 8 * Math.sin(y / 60) * t
    px(mid - half, y, half * 2, 1, c.path)
    px(mid - half, y, 3, 1, c.pathDark)
    px(mid + half - 3, y, 3, 1, c.pathDark)
    for (const track of [-24, 24]) if (y % 5 < 4) px(mid + track - 4, y, 8, 1, c.pathDark) // 바퀴 자국
  }
  for (let i = 0; i < BRIDGE.puddles; i++) {
    const x = 110 + rand() * 140, y = shore + 30 + rand() * (h - shore - 60), rx = 9 + rand() * 13
    oval(x, y, rx, 4, c.pathDark)
    oval(x, y, rx - 2, 3, c.wet)
    px(x - rx * 0.4, y - 1, rx * 0.6, 1, c.foam)
  }
  for (let i = 0; i < BRIDGE.pebbles; i++) px(rand() * w, shore + 8 + rand() * (h - shore - 8), 1 + rand() * 2, 1, c.pebble)
  // 5. 다리: 교각, 상판, 이음새, 가운데 차선, 난간
  for (let y = far + 40; y < shore; y += 74) for (const x of [left - 9, right - 1]) {
    px(x, y, 10, 22, c.outline)
    px(x + 1, y + 1, 8, 20, c.pier)
    px(x - 3, y + 22, 16, 2, c.foam)
  }
  px(left - 2, far - 2, right - left + 4, shore - far + 6, c.outline)
  px(left, far - 2, right - left, shore - far + 5, c.deck)
  for (let y = far; y < shore; y += BRIDGE.seams) {
    px(left, y, right - left, 1, c.seam)
    px(left, y + 1, right - left, 1, c.deckLit)
    for (let k = 0; k < 9; k++) px(left + 8 + rand() * (right - left - 30), y + 4 + rand() * 18, 6 + rand() * 18, 1, rand() < 0.5 ? c.deckDark : c.deckLit)
  }
  for (let y = far + 6; y < shore - 6; y += 22) px(w / 2 - 1, y, 3, 12, c.line)
  for (const [x0, y0] of BRIDGE.cracks) { // 금과 젖은 자리
    oval(x0 + 5, y0 + 6, 13, 4, c.deckDark)
    oval(x0 + 5, y0 + 6, 10, 2.5, c.wet)
    for (let k = 0, x = x0, y = y0; k < 14; k++, x += rand() * 3 - 0.8, y += 1) px(x, y, 1, 1, c.seam)
  }
  for (const [x, inner] of [[left - 3, 1], [right - 3, -1]] as const) {
    px(x, far - 6, 7, shore - far + 10, c.outline)
    px(x + 1, far - 5, 5, shore - far + 8, c.railDark)
    px(x + 2, far - 5, 2, shore - far + 8, c.rail)
    for (let y = far; y < shore; y += 17) {
      px(x - 1, y, 9, 5, c.outline)
      px(x, y, 7, 3, c.rail)
      px(x + (inner > 0 ? 8 : -5), y + 4, 4, 2, c.deckDark)
    }
  }
  // 6. 놓인 것들. 아래에 있는 것이 앞에 온다
  const shadow = (x: number, y: number, rx: number) => oval(x + 2, y, rx, Math.max(2, rx * 0.26), c.mudDark)
  const draw: Record<(typeof BRIDGE.props)[number][0], (x: number, y: number, s: number) => void> = {
    reed: (x, y, s) => {
      oval(x, y, 11 * s, 2.5, c.reedDark)
      for (let k = 0; k < 13; k++) {
        const dx = (k - 6) * 1.6 * s, tall = (10 + rand() * 12) * s
        px(x + dx, y - tall, 1, tall, k % 3 ? c.reed : c.reedDark)
        if (k % 4 === 0) px(x + dx - 0.5, y - tall - 3, 2, 4, c.woodDark)
      }
    },
    rock: (x, y, s) => {
      oval(x, y + 1, 15 * s, 3, y < shore ? c.foam : c.mudDark)
      oval(x, y - 5 * s, 13 * s + 1, 7 * s + 1, c.outline)
      oval(x, y - 5 * s, 13 * s, 7 * s, c.rock)
      oval(x + 3 * s, y - 3 * s, 8 * s, 4 * s, c.rockDark)
      oval(x - 3 * s, y - 8 * s, 7 * s, 2.5 * s, c.rockLit)
    },
    tree: (x, y, s) => {
      shadow(x, y, 13 * s)
      px(x - 2 * s, y - 14 * s, 4 * s, 14 * s, c.trunk)
      for (const [dx, dy, r] of [[0, -22, 13], [-8, -17, 9], [8, -17, 9], [0, -32, 9]] as const) oval(x + dx * s, y + dy * s, r * s + 1, r * s * 0.8 + 1, c.outline)
      for (const [dx, dy, r] of [[-8, -17, 9], [8, -17, 9], [0, -22, 13], [0, -32, 9]] as const) {
        oval(x + dx * s, y + dy * s, r * s, r * s * 0.8, c.leafDark)
        oval(x + (dx - 2) * s, y + (dy - 2) * s, r * s * 0.7, r * s * 0.5, c.leaf)
      }
    },
    bags: (x, y, n) => {
      shadow(x + (n * 11) / 2, y + 1, n * 6)
      for (let row = 0; row < 3; row++) for (let k = 0; k < n - (row % 2); k++) {
        const bx = x + k * 11 + (row % 2) * 5, by = y - row * 6
        px(bx + 1, by - 6, 9, 7, c.outline)
        px(bx, by - 5, 11, 5, c.outline)
        px(bx + 1, by - 5, 9, 4, c.bag)
        px(bx + 2, by - 1, 7, 1, c.bagDark)
        px(bx + 5, by - 4, 1, 2, c.bagDark)
      }
    },
    tent: (x, y, s) => {
      shadow(x, y + 1, 30 * s)
      for (let i = 0; i < 30 * s; i++) {
        const half = 7 * s + (i / (30 * s)) * 22 * s, yy = y - 30 * s + i
        px(x - half - 1, yy, half * 2 + 2, 1, c.outline)
        px(x - half, yy, half * 2, 1, i % 11 < 5 ? c.tent : c.tentDark)
      }
      for (let i = 0; i < 15 * s; i++) px(x - i * 0.42, y - 15 * s + i, i * 0.84 + 1, 1, c.outline)
      px(x - 3, y - 5, 6, 5, c.lamp)
    },
    crate: (x, y) => {
      shadow(x + 9, y, 10)
      px(x, y - 14, 18, 14, c.outline)
      px(x + 1, y - 13, 16, 12, c.wood)
      px(x + 1, y - 7, 16, 1, c.woodDark)
      px(x + 1, y - 13, 16, 2, c.pathDark)
    },
  }
  for (const [kind, x, y, s] of [...BRIDGE.props].sort((a, b) => a[2] - b[2])) draw[kind](x, y, s)
}
