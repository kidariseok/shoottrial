// 병사 소개 카드(docs/V2-DESIGN.md §6.7). 처음 살 때, 도감, 출전 편성, 상점 "i"가 같은 카드를 쓴다
import { RANKS, SOLDIER_INTRO, type CardKey } from '../data'
import { rankPerks, reachCells } from '../rules'
import { growthBox, levelBadge, type Growth } from './growth'
import { getCardName, getCardRoleMeta, getCharacterIntro, getShopCardInfoRows } from './helpers'

const FRAME = 128 // docs/ART.md: 그림 띠 한 프레임의 px

const el = (tag: string, cls: string, text?: string): HTMLElement => {
  const e = document.createElement(tag)
  e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

// 가로 그림 띠에서 한 프레임만 보인다. 프레임 수는 그림마다 달라 읽은 뒤에 맞춘다
function strip(key: string): HTMLElement {
  const box = el('div', 'soldier-strip')
  const img = document.createElement('img')
  img.alt = ''
  img.addEventListener('load', () => { img.style.animationTimingFunction = `steps(${Math.max(1, Math.round(img.naturalWidth / FRAME))})` })
  img.addEventListener('error', () => img.remove(), { once: true })
  img.src = `/assets/${key}.png`
  box.appendChild(img)
  return box
}

function reachView(card: CardKey): HTMLElement {
  const { cells, at, label } = reachCells(card, SOLDIER_INTRO[card].row)
  const box = el('div', 'soldier-reach')
  const grid = el('div', 'soldier-grid')
  cells.forEach((line, r) => line.forEach((on, c) => {
    grid.appendChild(el('i', r === at.row && c === at.col ? 'me' : on ? 'on' : ''))
  }))
  grid.setAttribute('role', 'img')
  grid.setAttribute('aria-label', `닿는 거리 ${label}`)
  box.append(grid, el('div', 'soldier-reach-label', label))
  return box
}

function facts(rows: [string, string][]): HTMLElement {
  const list = el('dl', 'soldier-facts')
  for (const [k, v] of rows) list.append(el('dt', '', k), el('dd', '', v))
  return list
}

// 수치 단추와 펼친 표, 교육 칸을 뺀 어디를 눌러도 닫힌다. growth: 생활관에서 열었을 때만. 없으면 레벨을 보기만 한다
export function soldierSheet(card: CardKey, person: string, close: () => void, level = 1, growth?: Growth): HTMLElement {
  const intro = SOLDIER_INTRO[card]
  const role = getCardRoleMeta(card)
  const perks = rankPerks(card)
  const sheet = el('div', `soldier-card${growth ? ' with-growth' : ''}`)
  sheet.addEventListener('click', close)

  const head = el('div', 'soldier-head')
  let badge = levelBadge(level)
  head.append(el('span', 'soldier-name', getCardName(card)), badge, el('span', `card-sheet-role role-${role.tone}`, `${role.role} · ${role.summary}`), el('span', 'soldier-person', person))

  const act = el('div', 'soldier-act')
  act.appendChild(strip(`ally_${card}_attack`))
  const view = el('div', 'soldier-view')
  view.append(act, reachView(card))

  const ranks = el('div', 'soldier-ranks')
  ranks.append(strip(`ally_${card}_vet_idle`), facts([[RANKS.names[2] ?? '', perks.corporal], [RANKS.names[3] ?? '', perks.sergeant]]))

  const brief = el('div', 'soldier-brief')
  brief.append(view, el('p', 'soldier-does', intro.does), facts([[intro.helper ? '이럴 때 좋다' : '잘 잡는 적', intro.good], ['좋은 자리', intro.spot]]), ranks)

  const table = el('div', 'card-sheet-grid')
  const fill = (lv: number): void => table.replaceChildren(...([['인물', `${person} · ${getCharacterIntro(card)}`], ['핵심 활용', role.tip], ...getShopCardInfoRows(card, lv)] as [string, string][])
    .flatMap(([k, v]) => [el('div', 'card-sheet-label', k), el('div', 'card-sheet-val', v)]))
  fill(level)
  table.addEventListener('click', (e) => e.stopPropagation())

  const more = el('button', 'mil-btn soldier-more', '자세한 수치') as HTMLButtonElement
  more.type = 'button'
  more.addEventListener('click', (e) => {
    e.stopPropagation()
    more.textContent = sheet.classList.toggle('more') ? '소개로 돌아가기' : '자세한 수치'
  })

  const foot = el('div', 'soldier-foot')
  foot.append(more, el('p', 'soldier-close', '아무 데나 누르면 닫힙니다'))
  sheet.append(head, brief, table)
  if (growth) sheet.append(growthBox(card, growth, (lv) => {
    const next = levelBadge(lv)
    badge.replaceWith(next)
    badge = next
    badge.classList.add('new')
    fill(lv)
    // 병사 뒤로 금빛이 한 번 차오른다
    act.querySelector('.soldier-glow')?.remove()
    act.prepend(el('i', 'soldier-glow'))
  }))
  sheet.append(foot)
  return sheet
}
