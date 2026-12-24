// 정예 병과의 자리(docs/V2-DESIGN.md §6.9): 편성 맨 위의 금색 자리와, 누르면 화면을 채우는 고르기
import { playSfx } from '../audio'
import { elitesOf, proofText } from '../career'
import { ELITES, FRONTS, type EliteId } from '../data-career'
import type { Save } from '../save'
import { el } from './growth'
import { eliteIcon, elitePortrait } from './medal'

export const eliteAt = (id: EliteId): (typeof ELITES)[number] => ELITES.find((e) => e.id === id)!
const isReady = (id: EliteId): boolean => eliteAt(id).ready
// 증명했고 싸울 수 있는 정예. 하나라도 있으면 편성을 연다
export const usableElites = (s: Pick<Save, 'elites' | 'bestLines'>): EliteId[] => elitesOf(s).filter(isReady)
export const eliteHow = (id: EliteId): string => `${FRONTS[ELITES.findIndex((e) => e.id === id)]!.name}에서 ${proofText(eliteAt(id).lines)} 승리`
// 자리가 비었을 때 욕심낼 정예: 아직 증명하지 못한 첫 번째
export const nextElite = (s: Pick<Save, 'elites' | 'bestLines'>): EliteId | null => ELITES.find((e) => !elitesOf(s).includes(e.id))?.id ?? null

const button = (cls: string, onClick: () => void, ...kids: HTMLElement[]): HTMLButtonElement => {
  const b = el('button', cls) as HTMLButtonElement
  b.type = 'button'
  b.append(...kids)
  b.addEventListener('click', onClick)
  return b
}

// 편성의 자리 하나. going: 데려갈 정예
export function eliteSlot(s: Save, going: EliteId | null, joined: boolean, open: () => void): HTMLElement {
  const usable = usableElites(s)
  const waiting = elitesOf(s).at(-1)
  const lure = going ?? usable.at(-1) ?? waiting ?? nextElite(s) ?? ELITES[0].id
  const state = going ? 'going' : usable.length ? 'left' : waiting ? 'waiting' : 'none'
  const words: Record<typeof state, [string, string, string]> = {
    going: ['정예 동행', eliteAt(lure).name, `${eliteAt(lure).lure}`],
    left: ['정예 자리', '이번에는 두고 갑니다', '누르면 함께 갈 정예를 고릅니다'],
    waiting: ['정예 증명', eliteAt(lure).name, '합류 준비 중입니다. 준비되면 이 자리에 섭니다'],
    none: ['정예 자리', `비어 있음 · ${eliteAt(lure).name}`, `${eliteHow(lure)}하면 함께 갑니다`],
  }
  const [kicker, name, text] = words[state]
  const pic = el('span', 'eslot-pic')
  pic.append(elitePortrait(lure, state === 'going' || state === 'waiting'))
  const info = el('span', 'eslot-text')
  info.append(el('small', '', kicker), el('strong', '', name), el('span', '', text))
  const b = button(`eslot ${state}${joined ? ' joined' : ''}`, open, pic, info, el('span', 'eslot-more', state === 'going' ? '바꾸기' : state === 'left' ? '고르기' : '보기'))
  b.setAttribute('aria-label', `${kicker}: ${name}`)
  return b
}

// 화면을 채우는 고르기. 다섯을 모두 넘겨 볼 수 있고, 데려갈 수 있는 정예에만 "함께 간다"가 있다. 돌려주는 함수로 닫는다
export function eliteStage(host: HTMLElement, s: Save, going: EliteId | null, pick: (id: EliteId | null) => void, onClose: () => void): () => void {
  const layer = el('div', 'result-moment at-elite elite-stage')
  layer.setAttribute('role', 'dialog')
  layer.setAttribute('aria-modal', 'true')
  layer.setAttribute('aria-label', '정예 병과 고르기')
  const mine = elitesOf(s), usable = usableElites(s)
  const close = (): void => { layer.remove(); onClose() }
  const choose = (id: EliteId | null): void => { close(); pick(id) }
  const show = (id: EliteId): void => {
    const e = eliteAt(id)
    const got = mine.includes(id)
    const stage = el('div', 'moment-stage')
    const art = el('div', 'moment-art')
    art.append(elitePortrait(id, got))
    stage.append(el('div', 'moment-rays'), el('div', 'elite-floor'), art)
    const tabs = el('div', 'elite-tabs')
    for (const x of ELITES) {
      const has = mine.includes(x.id)
      const tab = button(`elite-tab${has ? ' got' : ''}`, () => { playSfx('sfx_click'); show(x.id) }, eliteIcon(x.id, has))
      tab.setAttribute('aria-pressed', String(x.id === id))
      tab.setAttribute('aria-label', x.name)
      tabs.append(tab)
    }
    const actions = el('div', 'elite-actions')
    if (e.ready && got) {
      const go = button('mil-btn elite-go', () => choose(id), el('span', '', '함께 간다'))
      actions.append(go)
    } else {
      const why = el('p', 'elite-why')
      why.append(el('b', '', got ? '증명 완료' : '얻는 법'), el('span', '', got ? '합류 준비 중입니다' : eliteHow(id)))
      actions.append(why)
    }
    actions.append(usable.length ? button('mil-btn elite-leave', () => choose(null), el('span', '', '이번에는 두고 간다')) : button('mil-btn elite-leave', close, el('span', '', '편성으로 돌아가기')))
    const shut = button('moment-skip', close, el('span', '', '닫기'))
    layer.classList.toggle('locked', !got)
    layer.replaceChildren(el('div', 'moment-kicker', '정예 병과'), stage, el('div', 'moment-name', e.name), el('div', 'moment-text', `${e.lure}.`), tabs, actions, shut)
  }
  show(going ?? usable.at(-1) ?? mine.at(-1) ?? nextElite(s) ?? ELITES[0].id)
  host.append(layer)
  return close
}
