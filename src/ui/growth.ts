// 병과 교육(docs/V2-DESIGN.md §6.9): 유공을 내고 병과 레벨을 올리는 칸. 병사 소개 카드 안에 들어간다
import { levelCost, levelOf, meritOf, raiseLevel } from '../career'
import type { CardKey } from '../data'
import { LEVELS } from '../data-career'
import type { Save } from '../save'
import { levelStats, statText } from './helpers'

export const el = (tag: string, cls: string, text?: string): HTMLElement => {
  const e = document.createElement(tag)
  e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

export type GrowthRow = { name: string; now: string; next: string | null }
// 직접 쏘지 않는 병과는 오르는 것이 HP뿐이다. next가 null이면 최고 레벨
export function growthRows(card: CardKey, level: number): GrowthRow[] {
  const now = levelStats(card, level)
  const next = level < LEVELS.max ? levelStats(card, level + 1) : null
  const row = (name: string, k: 'atk' | 'hp'): GrowthRow => ({ name, now: statText(now[k]), next: next && statText(next[k]) })
  return [...(now.atk > 0 ? [row('공격력', 'atk')] : []), row('HP', 'hp')]
}

export const trainable = (s: Save, cards: readonly CardKey[]): CardKey[] => cards.filter((c) => raiseLevel(s, c) !== null)
// want: 누른 순간에 정한 다음 레벨. 저장이 겹쳐 같은 변경이 두 번 얹혀도(save.ts의 patching) 한 번만 오른다
export const trainTo = (card: CardKey, want: number) => (s: Save): Save => (levelOf(s, card) >= want ? s : raiseLevel(s, card) ?? s)

// 레벨 1은 조용하고 높을수록 눈에 띈다(barracks.css의 data-lv)
export function levelBadge(level: number): HTMLElement {
  const b = el('span', 'lv', `Lv ${level}`)
  b.setAttribute('data-lv', String(level))
  return b
}

export type Growth = { save: () => Save; raise: (want: number) => void }
const GUARD_MS = 400 // 카드를 연 손가락이나 연달아 누른 손가락이 유공을 쓰지 않게 한다

// onUp: 레벨이 오른 뒤 카드의 다른 곳을 고친다
export function growthBox(card: CardKey, g: Growth, onUp: (level: number) => void): HTMLElement {
  const box = el('section', 'growth')
  box.addEventListener('click', (e) => e.stopPropagation()) // 카드는 어디를 눌러도 닫힌다. 이 칸은 빗나가도 닫히지 않는다
  let readyAt = Date.now() + GUARD_MS
  const paint = (up: boolean): void => {
    const s = g.save()
    const level = levelOf(s, card), cost = levelCost(level), merit = meritOf(s)
    const pips = el('span', 'growth-pips')
    for (let i = 1; i <= LEVELS.max; i++) pips.append(el('i', `${i <= level ? 'on' : ''}${up && i === level ? ' new' : ''}`))
    const head = el('div', 'growth-head')
    head.append(el('strong', '', '병과 교육'), pips, el('span', 'growth-merit', `가진 유공 ${merit}`))
    const rows = el('div', 'growth-rows')
    for (const r of growthRows(card, level)) {
      const line = el('div', 'growth-row')
      line.append(el('span', 'growth-name', r.name), el('b', up ? 'growth-now up' : 'growth-now', r.now))
      if (r.next) line.append(el('span', 'growth-arrow', '→'), el('b', 'growth-next', r.next))
      rows.append(line)
    }
    box.className = `growth${cost === null ? ' max' : ''}${up ? ' up' : ''}`
    if (cost === null) return box.replaceChildren(head, rows, el('p', 'growth-max', '최고 레벨 · 모든 교육을 마쳤습니다'))
    const go = el('button', 'mil-btn growth-go') as HTMLButtonElement
    go.type = 'button'
    go.append(el('span', '', '레벨 올리기'), el('small', '', `유공 ${cost}`))
    go.disabled = merit < cost
    go.classList.toggle('action-go', !go.disabled)
    go.addEventListener('click', () => {
      if (Date.now() < readyAt) return
      readyAt = Date.now() + GUARD_MS
      g.raise(level + 1)
      if (levelOf(g.save(), card) <= level) return
      paint(true)
      onUp(level + 1)
    })
    const parts = [head, rows, go]
    if (go.disabled) parts.push(el('p', 'growth-short', `유공이 ${cost - merit} 모자랍니다. 웨이브를 막아 내면 얻고, 처음 막는 웨이브에서 많이 받습니다.`))
    box.replaceChildren(...parts)
  }
  paint(false)
  return box
}
