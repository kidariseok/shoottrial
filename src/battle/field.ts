// 철책 돌파와 완충지대의 배경. bg_fence·bg_buffer 그림이 생기면 쓰지 않는다. 절반 크기로 한 번만 그려 두 배로 늘린다
// 위아래 끝이 이어지게 그려 판이 나아갈 때 그대로 흘려보낸다
import type { Scene } from 'phaser'
import { FIELDS } from '../data-fx'
import { createRng } from '../debug'

const css = (c: number) => `#${c.toString(16).padStart(6, '0')}`

export function drawField(scene: Scene, key: string, id: keyof typeof FIELDS): void {
  if (scene.textures.exists(key)) return
  const { w, h, seed, c, patches, tufts, stones, trenches, craters, fence, hills, props } = FIELDS[id]
  const tex = scene.textures.createCanvas(key, w, h)
  if (!tex) return
  const g = tex.getContext()
  const rand = createRng(seed)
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
  const inside = (m: number) => m + rand() * (h - m * 2) // 위아래 끝에 걸치지 않아 이음새가 보이지 않는다
  px(0, 0, w, h, c.soil)
  for (let i = 0; i < patches; i++) oval(rand() * w, inside(14), 16 + rand() * 44, 4 + rand() * 9, [c.soilDark, c.soilLit, c.grassDark][i % 3]!)
  // 발길에 다져진 가운데 길
  for (let y = 0; y < h; y++) {
    const bend = 12 * Math.sin((y / h) * Math.PI * 4), half = 78 + 5 * Math.sin((y / h) * Math.PI * 14) + rand() * 2
    px(w / 2 + bend - half, y, half * 2, 1, c.path)
    if (y % 6 < 4) for (const t of [-30, 30]) px(w / 2 + bend + t - 4, y, 8, 1, c.pathDark)
  }
  for (let i = 0; i < patches; i++) oval(w / 2 + (rand() - 0.5) * 130, inside(10), 8 + rand() * 20, 2 + rand() * 4, i % 2 ? c.pathDark : c.pathLit)
  for (const [y, from, to] of trenches) {
    for (let x = from; x < to; x++) {
      const yy = y + 4 * Math.sin(x / 13)
      px(x, yy - 3, 1, 3, c.soilLit)
      px(x, yy, 1, 9, c.hole)
      px(x, yy + 9, 1, 2, c.soilDark)
    }
    for (let x = from + 4; x < to - 6; x += 13) px(x, y + 4 * Math.sin(x / 13) + 1, 8, 2, c.wood)
  }
  for (const [x, y, r] of craters) {
    oval(x, y, r + 3, r * 0.5 + 2, c.soilLit)
    oval(x, y + 1, r, r * 0.42, c.hole)
    oval(x + 2, y + 2, r * 0.6, r * 0.22, c.soilDark)
  }
  for (let i = 0; i < tufts; i++) {
    const x = rand() * w, y = inside(12)
    if (Math.abs(x - w / 2) < 84 && rand() < 0.8) continue
    px(x - 1, y, 6, 1, c.grassDark)
    for (let k = 0; k < 4; k++) px(x + k * 1.4, y - 3 - rand() * 5, 1, 5, k % 2 ? c.grass : c.grassLit)
  }
  for (let i = 0; i < stones; i++) {
    const x = rand() * w, y = inside(12), r = 1.5 + rand() * 4
    if (Math.abs(x - w / 2) < 70 && r > 3) continue
    oval(x + 1, y + 1, r + 1, r * 0.6 + 1, c.outline)
    oval(x, y, r, r * 0.6, c.stone)
    px(x - r * 0.5, y - r * 0.4, r, 1, c.stoneLit)
  }
  for (const r of hills) for (let x = 0; x < w; x++) {
    const top = r.y - r.amp * Math.sin((x / w) * Math.PI * 2 * r.waves + r.phase)
    px(x, top, 1, 16, r.color)
  }
  // 버려진 것들: 무너진 초소, 빈 상자, 모래주머니
  for (const [kind, x, y] of props) {
    oval(x + 3, y + 1, kind === 'hut' ? 34 : 13, kind === 'hut' ? 7 : 3, c.soilDark)
    if (kind === 'hut') {
      px(x - 26, y - 30, 52, 30, c.outline)
      px(x - 25, y - 29, 50, 28, c.wood)
      for (let k = -25; k < 25; k += 7) px(x + k, y - 29, 1, 28, c.woodDark)
      px(x - 30, y - 37, 44, 9, c.outline)
      px(x - 29, y - 36, 42, 7, c.woodDark)
      px(x - 9, y - 18, 14, 17, c.outline)
      px(x + 12, y - 22, 9, 8, c.outline)
    } else for (let row = 0; row < 2; row++) for (let k = 0; k < 4 - row; k++) {
      px(x - 20 + k * 10 + row * 5, y - 5 - row * 5, 11, 6, c.outline)
      px(x - 19 + k * 10 + row * 5, y - 4 - row * 5, 9, 4, row ? c.bagLit : c.bag)
    }
  }
  // 철책: 기둥과 겹겹의 철망, 위의 둥근 가시철망. 가운데가 끊어져 있다
  if (fence) for (let x = 0; x < w; x++) {
    const torn = Math.abs(x - w / 2) < fence.gap
    const lean = torn ? 99 : Math.max(0, fence.gap + 14 - Math.abs(x - w / 2)) * 0.6 // 끊긴 끝은 땅으로 처진다
    const y = fence.y + lean
    if (torn) {
      if (rand() < 0.12) px(x, fence.y + fence.tall - rand() * 6, 4, 1, c.wire)
      continue
    }
    const tall = fence.tall - lean
    if ((x + Math.floor(y)) % 5 === 0) for (let k = 0; k < tall; k += 5) px(x, y + k, 1, 3, c.wireDark)
    if (x % 2) for (let k = 2; k < tall; k += 9) px(x, y + k, 1, 1, c.wire)
    px(x, y - 3 + 3 * Math.sin(x * 0.9), 1, 1, c.wireLit)
    px(x, y - 3 - 3 * Math.sin(x * 0.9), 1, 1, c.wire)
    if (x % 36 === 0) {
      px(x - 1, y - 8, 5, tall + 12, c.outline)
      px(x, y - 7, 3, tall + 10, c.post)
      px(x, y - 7, 1, tall + 10, c.wireLit)
    }
    if (x % 4 === 0) px(x, fence.y + fence.tall + 1, 4, 2, c.soilDark)
  }
  tex.refresh()
}
