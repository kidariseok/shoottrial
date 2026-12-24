// 전쟁이 끝나는 날(T-148): 종전 방송 → 전역 신고 → 전역증. 이 게임을 끝까지 한 사람이 받는 단 한 번의 장면이다
// 하늘·산·생활관은 CSS와 SVG다. 증서는 가상의 것이다. 실제 증서·부대·기관의 문양과 문구를 본뜨지 않는다
import './ending.css'
import { playBgm, playSfx } from '../audio'
import { loadRuns } from '../battle/persist'
import type { CardKey } from '../data'
import { ELITES, FRONTS } from '../data-career'
import { TALKERS, type Talker } from '../data-talk'
import { dischargeOf, endingDue, farewell, leftText, matesOf } from '../ending'
import { hapticImpact, hapticNotification } from '../platform'
import type { Save } from '../save'
import { frontScene } from './front-map'
import { getCardName, getCharacterName, sanitizeRookieName } from './helpers'
import { getLobbySave, updateSave } from './lobby'
import { eliteIcon, medalIcon } from './medal'

const BROADCAST = [
  '…여기는 전선 방송. 모든 전선에 알린다.',
  '현 시각, 총성이 멎었다. 전 장병은 사격을 중지하라.',
  '반복한다. 사격을 중지하라. 전쟁이 끝났다.',
  '긴 밤을 버텨 준 모든 전우에게. 지켜 줘서 고맙다.',
  '이제, 집으로 돌아가라.',
]
const LINE_MS = 3800
const GUARD_MS = 350 // 앞 화면에서 누르던 손가락이 첫 줄을 넘기지 않게 한다

const el = (tag: string, cls: string, ...inside: (Node | string)[]): HTMLElement => {
  const e = document.createElement(tag)
  e.className = cls
  e.append(...inside)
  return e
}
const button = (cls: string, text: string, onClick: () => void): HTMLElement => {
  const b = el('button', cls, text)
  b.setAttribute('type', 'button')
  b.addEventListener('click', (e) => {
    e.stopPropagation()
    onClick()
  })
  return b
}
const picture = (cls: string, card: CardKey): HTMLElement => {
  const img = el('img', cls) as HTMLImageElement
  img.alt = ''
  img.src = `/assets/card_${card}.png`
  img.addEventListener('error', () => img.remove(), { once: true })
  return img
}
const many = (n: number, f: (i: number) => string): string => Array.from({ length: n }, (_, i) => f(i)).join('')

// ---- 증서 ----
const CREST = `<svg viewBox="0 0 120 56" aria-hidden="true"><g fill="none" stroke="#8a6a1f" stroke-width="2" stroke-linecap="round"><path d="M40 50C22 46 14 32 17 12M80 50C98 46 106 32 103 12"/></g><g fill="#a8842c">${many(6, (i) => {
  const [x, y, r] = [[18, 14, 8], [16, 23, -8], [18, 32, -26], [23, 39, -42], [30, 45, -58], [38, 49, -74]][i]!
  return `<ellipse cx="${x! - 4}" cy="${y}" rx="2.600" ry="6" transform="rotate(${r! - 30} ${x! - 4} ${y})"/><ellipse cx="${124 - x!}" cy="${y}" rx="2.600" ry="6" transform="rotate(${30 - r!} ${124 - x!} ${y})"/>`
})}</g><path d="M36 40C36 26 46 19 60 19S84 26 84 40L90 43V46H30V43Z" fill="#3f4f2a"/><path d="M36 40H84" stroke="#e2c46a" stroke-width="2"/><path d="M60 20V8" stroke="#5f7d2c" stroke-width="2.500"/><path d="M60 11C52 11 48 7 47 2C55 2 60 5 60 11ZM60 11C68 11 72 7 73 2C65 2 60 5 60 11Z" fill="#7fa03a"/></svg>`
const STAMP = '<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="currentColor"><circle cx="50" cy="50" r="46" stroke-width="4"/><circle cx="50" cy="50" r="39" stroke-width="1.500"/></g><g fill="currentColor" text-anchor="middle" font-weight="900"><text x="50" y="49" font-size="29">전역</text><text x="50" y="70" font-size="15">집으로</text></g><path d="M24 76H76" stroke="currentColor" stroke-width="1.500"/></svg>'
const dateText = (t: number): string => {
  const d = new Date(t)
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`
}

// 증서 한 장. 360×590 칸에 그리고 글자 크기 하나(--u)로 통째로 늘리고 줄인다
export function dischargeCard(save: Save): HTMLElement {
  const runs = loadRuns()
  const d = dischargeOf(save, runs, Date.now())
  const name = sanitizeRookieName(save.name)
  const row = (cap: string, value: string): HTMLElement => el('div', 'dc-row', el('span', '', cap), el('b', '', value))
  const crest = el('div', 'dc-crest')
  crest.innerHTML = CREST
  const stamp = el('div', 'dc-stamp')
  stamp.innerHTML = STAMP

  const who = el('div', 'dc-who', el('strong', 'dc-name', name), row('계급', d.rank), row('복무', `${d.days}일`))
  if (d.day !== null) who.append(row('전역', dateText(d.day)))
  const fronts = el('div', 'dc-fronts', ...FRONTS.map((f, i) => el('div', '', frontScene(i), el('span', '', f.name))))
  const tile = (n: number, unit: string, cap: string): HTMLElement => el('div', '', el('b', '', String(n), el('small', '', unit)), el('span', '', cap))
  const tiles = el('div', 'dc-tiles', tile(d.waves, '개', '막아 낸 웨이브'), tile(d.runs, '판', '치른 전투'))
  if (d.wins !== null) tiles.append(tile(d.wins, '판', '이긴 전투'))

  const card = el('article', 'discharge-card',
    el('header', 'dc-head', crest, el('h2', '', '전역증')),
    el('div', 'dc-main', el('div', 'dc-photo', picture('', 'rifle')), who, stamp),
    el('p', 'dc-words', '위 사람은 다섯 전선을 끝까지 지켜 전쟁을 끝냈습니다.', el('br', ''), '이제 집으로 돌아가도 좋습니다.'),
    fronts, tiles)
  if (d.medals.length) {
    const list = el('div', `dc-medals${d.medals.length > 7 ? ' two' : ''}`, ...d.medals.map((id) => medalIcon(id)))
    card.append(el('div', 'dc-box', el('span', 'dc-cap', `받은 훈장 ${d.medals.length}`), list))
  }
  const last = el('div', 'dc-last')
  if (d.elites.length) last.append(el('div', 'dc-box', el('span', 'dc-cap', '증명한 정예'), el('div', `dc-elites n${d.elites.length}`, ...d.elites.map((id) => el('div', '', eliteIcon(id), el('span', '', ELITES.find((e) => e.id === id)!.name))))))
  if (d.mate) last.append(el('div', 'dc-box dc-mate', el('span', 'dc-cap', '가장 많이 함께 이긴 전우'), el('div', '', picture('', d.mate), el('div', '', el('b', '', getCharacterName(d.mate)), el('span', '', getCardName(d.mate))))))
  if (last.childNodes.length) card.append(last)
  card.append(el('footer', 'dc-foot', '이 게임은 허구이며 실제 증서가 아닙니다.'))
  card.setAttribute('aria-label', `${name} 전역증`)
  return card
}

// ---- 장면 ----
let back: (() => void) | null = null // 뒤로가기: 장면이면 증서로, 증서면 닫는다
export function endingBack(): boolean {
  if (!back) return false
  back()
  return true
}
const thump = (save: Save): void => {
  if (save.settings.haptic) void hapticImpact('heavy')
}
function openLayer(cls: string): HTMLElement | null {
  const root = document.getElementById('ui')
  if (!root) return null
  root.querySelector('.ending')?.remove()
  const layer = el('div', cls)
  layer.setAttribute('role', 'dialog')
  layer.setAttribute('aria-modal', 'true')
  root.append(layer)
  return layer
}

// 내 관물대에서 다시 본다
export function openDischarge(save: Save): void {
  const layer = openLayer('ending at-card')
  if (!layer) return
  const close = (): void => {
    back = null
    layer.remove()
  }
  back = close
  layer.append(dischargeCard(save), el('p', 'ending-left', leftText(save)), button('mil-btn action-go ending-go', '닫기', close))
}
// 관물대 머리의 단추. 전역하기 전에는 없다
export const dischargeButton = (save: Save): HTMLElement[] => (save.discharged ? [button('mil-btn locker-close', '전역증', () => openDischarge(save))] : [])

// 전쟁을 끝냈고 아직 전역하지 않았으면 장면을 먼저 보여 주고 간다
export function endingFirst(go: () => void): void {
  const save = getLobbySave()
  if (endingDue(save)) showEnding(save, go, () => updateSave((s) => (endingDue(s) ? { ...s, discharged: (s.discharged ?? 0) + 1, dischargedAt: Date.now() } : s)))
  else go()
}

const RIDGES = [
  'M0 330L34 306L62 318L104 276L140 300L176 262L214 292L250 270L292 304L326 284L360 300V640H0Z',
  'M0 380C40 356 70 366 104 348S170 340 206 360S290 340 360 366V640H0Z',
  'M0 436C60 404 130 430 190 418S310 398 360 420V640H0Z',
]
const POSTS = [[58, 362, 0.8], [306, 350, 0.7], [246, 424, 1.3]] as const
function sky(): string {
  const pine = (x: number, y: number, k: number): string => `<path d="M${x} ${y - 26 * k}l${9 * k} ${15 * k}h${-4 * k}l${7 * k} ${13 * k}h${-24 * k}l${7 * k} ${-13 * k}h${-4 * k}z"/>`
  return `<svg class="ending-land" viewBox="0 0 360 640" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><radialGradient id="enGlow"><stop stop-color="#ffd98a" stop-opacity=".75"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient></defs>
<g class="stars">${many(46, (i) => `<circle cx="${(i * 83) % 360}" cy="${(i * 47) % 270}" r="${0.6 + (i % 3) * 0.4}" opacity="${0.35 + (i % 4) * 0.18}"/>`)}</g>
<g class="clouds"><path d="M-20 214C30 200 60 212 96 206S160 214 190 210C160 222 110 220 80 222S10 224 -20 214ZM200 176C240 164 280 176 316 170S370 178 390 176C360 188 320 184 290 186S230 188 200 176ZM120 256C150 246 200 256 240 250S300 258 330 254C300 266 240 262 210 264S150 266 120 256Z"/></g>
<path class="ridge r1" d="${RIDGES[0]}"/><path class="mist" d="M0 344C60 330 120 350 190 338S310 330 360 344V384C300 372 240 392 170 380S60 376 0 388Z"/>
<path class="ridge r2" d="${RIDGES[1]}"/><path class="ridge r3" d="${RIDGES[2]}"/>
<g class="pines">${many(15, (i) => pine((i * 53) % 372, 440 + ((i * 17) % 22), 0.8 + (i % 3) * 0.25))}</g>
${POSTS.map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})"><circle class="glow" cy="-31" r="34"/><g class="post"><path d="M-13 0L-9 -24H9L13 0H9L6 -20H-6L-9 0ZM-12 -40H12V-24H-12ZM-16 -46H16L12 -40H-12Z"/></g><path class="lamp" d="M-8 -36H8V-28H-8Z"/></g>`).join('')}
<path class="road" d="M150 640C168 560 206 520 190 470S214 432 210 420L216 420C224 440 208 456 214 474S236 560 246 640Z"/>
<g class="birds" fill="none">${[[0, 0], [22, 9], [42, 20], [-20, 12], [-38, 24]].map(([x, y]) => `<path d="M${x! - 7} ${y! - 3}q4 -4 7 2q3 -6 7 -2"/>`).join('')}</g></svg>`
}
// 아침 해가 드는 생활관 안. 창밖은 방송에서 밝아 온 그 하늘이다
const ROOM = `<svg class="ending-room" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
<linearGradient id="enWall" x2="0" y2="1"><stop stop-color="#77805f"/><stop offset="1" stop-color="#4c553f"/></linearGradient><linearGradient id="enSky" x2="0" y2="1"><stop stop-color="#7fb0cf"/><stop offset=".7" stop-color="#ffe3a6"/><stop offset="1" stop-color="#ffd287"/></linearGradient>
<linearGradient id="enFloor" x2="0" y2="1"><stop stop-color="#8d7a55"/><stop offset="1" stop-color="#3c3323"/></linearGradient><linearGradient id="enSun" x2="0" y2="1"><stop stop-color="#fff0bd" stop-opacity=".5"/><stop offset="1" stop-color="#fff0bd" stop-opacity="0"/></linearGradient></defs>
<rect width="360" height="400" fill="url(#enWall)"/><path d="M0 0H360V58H0Z" fill="#3b4333"/><path d="M0 58H360V62H0Z" fill="#a5a67d"/>
<g transform="translate(0 38)"><path d="M56 92H304V252H56Z" fill="#2c3327"/><path d="M62 98H298V246H62Z" fill="url(#enSky)"/><path d="M62 212L96 190L128 206L164 178L204 204L240 186L298 210V246H62Z" fill="#8f9d86"/><path d="M62 228C110 212 170 232 220 220S280 218 298 224V246H62Z" fill="#657753"/>
<path d="M138 98H143V246H138ZM217 98H222V246H217ZM62 144H298V148H62Z" fill="#2c3327"/><path d="M50 252H310V262H50Z" fill="#c4bd93"/></g>
${[0, 314].map((x) => `<path d="M${x} 110H${x + 46}V400H${x}Z" fill="#46553f"/><path d="M${x + 4} 116H${x + 42}V394H${x + 4}Z" fill="#5b6b50"/><path d="M${x + 12} 132H${x + 34}M${x + 12} 139H${x + 34}M${x + 12} 146H${x + 34}" stroke="#2e3a2a" stroke-width="3"/><path d="M${x ? x + 9 : x + 35} 240V262" stroke="#d6cfa8" stroke-width="3"/>`).join('')}
<path d="M0 392H360V640H0Z" fill="url(#enFloor)"/><path d="M0 392H360V400H0Z" fill="#353c2d"/><path d="M0 440H360M0 500H360M0 576H360M180 400V640M96 400L30 640M264 400L330 640" stroke="#2f281b" stroke-opacity=".35" stroke-width="1.500"/>
<path d="M62 284H138L96 560H-40ZM143 284H217L236 560H124ZM222 284H298L400 560H264Z" fill="url(#enSun)"/></svg>`

// done: 다 닫은 뒤 갈 곳. seen: 증서를 받은 순간 한 번(전역했다고 적는다). 견본은 넘기지 않는다
export function showEnding(save: Save, done: () => void, seen: () => void = () => {}, from: 'cast' | 'report' | 'card' = 'cast'): void {
  const layer = openLayer('ending')
  if (!layer) return done()
  const name = sanitizeRookieName(save.name)
  let timer: ReturnType<typeof setTimeout> | undefined
  let tap = (): void => {}
  let tappedAt = Date.now()
  layer.addEventListener('click', () => {
    if (Date.now() - tappedAt < GUARD_MS) return
    tappedAt = Date.now()
    tap()
  })
  const scene = (cls: string, ...inside: HTMLElement[]): void => {
    clearTimeout(timer)
    layer.className = `ending ${cls}`
    layer.replaceChildren(...inside)
  }
  const skip = (): HTMLElement => button('ending-skip', '건너뛰기', card)

  function cast(): void {
    playBgm(null)
    const land = el('div', 'ending-sky')
    land.innerHTML = sky()
    const lines = el('div', 'cast-lines')
    lines.setAttribute('aria-live', 'polite')
    const hint = el('div', 'ending-hint', '눌러서 다음')
    scene('at-cast', land, el('div', 'cast-box', el('div', 'cast-head', '전선 방송'), lines, hint), skip())
    let i = 0
    const next = (): void => {
      clearTimeout(timer)
      const line = BROADCAST[i]
      if (line === undefined) return report()
      lines.append(el('p', i === BROADCAST.length - 1 ? 'last' : '', line))
      layer!.dataset.step = String(i)
      playSfx('sfx_radio', { gain: i ? 0.35 : 1 })
      if (i === 2) playBgm('bgm_result')
      i += 1
      if (i < BROADCAST.length) timer = setTimeout(next, LINE_MS)
      else hint.textContent = '생활관으로 →'
    }
    tap = next
    timer = setTimeout(next, 900)
  }

  function report(): void {
    const room = el('div', 'ending-sky')
    room.innerHTML = ROOM
    const mates = matesOf(loadRuns()).filter((c) => c !== 'cook' && c !== 'sniper').slice(0, 3)
    const man = (cls: string, card: CardKey, label: string): HTMLElement => el('div', `man ${cls}`, picture('', card), el('span', '', label))
    const elites = el('div', 'line-elites', ...dischargeOf(save, [], 0).elites.map((id) => eliteIcon(id)))
    const row = el('div', 'line-back', ...mates.map((c) => man('', c, getCharacterName(c))))
    const front = el('div', 'line-front', man('park', 'cook', TALKERS.park.name), man('lee', 'sniper', TALKERS.lee.name))
    const me = el('div', 'line-me')
    const oath = ['신고합니다!', `병장 ${name}, 전역을 명 받았습니다.`, '이에 신고합니다.']
    const box = el('div', 'say-box', el('div', 'say-who', `병장 ${name}`), ...oath.map((t) => el('p', 'oath', t)))
    box.setAttribute('aria-live', 'polite')
    const hint = el('div', 'ending-hint', '화면을 눌러 신고하세요')
    scene('at-report', room, elites, row, front, me, el('div', 'say', box, hint), skip())
    const say = (who: Talker): void => {
      layer!.dataset.who = who
      box.replaceChildren(el('div', 'say-who', `${TALKERS[who].name} · ${getCardName(who === 'park' ? 'cook' : 'sniper')}`), el('p', 'word', farewell(save, who)))
      hint.textContent = '눌러서 다음'
      playSfx('sfx_click')
    }
    delete layer!.dataset.who
    let i = 0
    tap = () => {
      if (i < oath.length) {
        box.querySelectorAll('.oath')[i]!.classList.add('said')
        front.classList.remove('nod')
        void front.offsetWidth
        front.classList.add('nod')
        playSfx(i === oath.length - 1 ? 'sfx_merge' : 'sfx_order')
        thump(save)
        hint.textContent = i < oath.length - 1 ? '눌러서 다음 말' : '눌러서 다음'
      } else if (i === oath.length) say('park')
      else if (i === oath.length + 1) say('lee')
      else if (i === oath.length + 2) {
        layer!.dataset.who = 'me'
        me.classList.add('turned')
        box.replaceChildren(el('div', 'say-who', `병장 ${name}`), el('p', 'word', '…그동안, 고마웠습니다.'))
        hint.textContent = '전역증 받기 →'
        playSfx('sfx_click')
      } else return card()
      i += 1
    }
  }

  function card(): void {
    playBgm('bgm_result')
    const paper = dischargeCard(save)
    const close = (): void => {
      clearTimeout(timer)
      back = null
      layer!.remove()
      done()
    }
    scene('at-card fresh', el('div', 'ending-kicker', `${dischargeOf(save, [], 0).days}일, 모두 마쳤습니다`), paper, el('p', 'ending-left', leftText(save)), button('mil-btn action-go ending-go', '생활관으로', close))
    tap = () => {}
    back = close
    seen()
    // 도장이 내려앉는 순간(ending.css의 stamp-hit와 같은 때)
    timer = setTimeout(() => {
      paper.classList.add('hit')
      playSfx('sfx_wave_start')
      if (save.settings.haptic) void hapticNotification('success')
    }, 1150)
  }

  back = card
  ;({ cast, report, card })[from]()
}
