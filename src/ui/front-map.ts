// 전선 지도(docs/V2-DESIGN.md §6.9): 어디까지 왔고 다음에 어디로 가는지 보고, 나갈 전선을 고른다
// 땅은 모두 상상으로 그린다. 실제 지도·지명을 본뜨지 않는다
import { dDay, elitesOf, frontDone, frontOf, frontOpen, frontsDone, heldOf, proofText } from '../career'
import { CAREER, ELITES, FRONTS } from '../data-career'
import type { Save } from '../save'
import { eliteIcon } from './medal'

export type FrontState = { done: boolean; here: boolean; open: boolean; label: string }
export function frontState(s: Save, i: number): FrontState {
  const done = frontDone(s, i)
  const open = frontOpen(s, i)
  const here = i === frontOf(s)
  return { done, open, here, label: here ? '지금 여기' : done ? '완료' : open ? '갈 수 있음' : i <= frontsDone(s) ? '준비 중' : '잠김' }
}

// over: 길이 그림 위로 지나간다(없으면 문·다리·철책이 길을 가로지른다)
// ---- 땅 그림: 한 칸 360×176. 진격로가 아래 (x0)에서 들어와 위 (x1)로 나간다. 위 칸의 x0는 아래 칸의 x1이다 ----
type Land = { over?: true; land: string; ground: [string, string]; x0: number; x1: number; art: string }
const many = (n: number, f: (i: number) => string): string => Array.from({ length: n }, (_, i) => f(i)).join('')
const pine = (x: number, y: number, k: number, c: string): string => `<path d="M${x} ${y - 22 * k}L${x + 8 * k} ${y - 8 * k}H${x + 4 * k}L${x + 10 * k} ${y}H${x - 10 * k}L${x - 4 * k} ${y - 8 * k}H${x - 8 * k}Z" fill="${c}"/>`
const LANDS: readonly Land[] = [
  {
    land: '깊은 밤 · 부대 정문', ground: ['#1d2f33', '#121c1c'], x0: 262, x1: 286,
    art: `${many(9, (i) => pine(14 + i * 24, 34 + (i % 3) * 7, 0.9 + (i % 2) * 0.3, '#16282a'))}
<path d="M196 88H246V120H196ZM298 88H360V120H298Z" fill="#4b5a55"/><path d="M196 88H246V94H196ZM298 88H360V94H298Z" fill="#6f8078"/>
<path d="M240 66H256V122H240ZM292 66H308V122H292Z" fill="#8a927f"/><path d="M237 60H259V68H237ZM289 60H311V68H289Z" fill="#c2bd9a"/>
<path d="M256 104L292 98V103L256 109Z" fill="#e8c35a"/><path d="M264 102.700L270 101.700V106.700L264 107.700ZM278 100.300L284 99.300V104.300L278 105.300Z" fill="#23282c"/>
<circle cx="248" cy="74" r="3.500" fill="#ffe9a6"/><circle cx="300" cy="74" r="3.500" fill="#ffe9a6"/><path d="M248 74L222 132H274ZM300 74L274 132H326Z" fill="#ffe9a6" opacity=".16"/>`,
  },
  {
    over: true, land: '함박눈 · 눈 덮인 능선', ground: ['#5e7c93', '#31485a'], x0: 286, x1: 246,
    art: `<path d="M0 118L52 74L88 96L132 56L170 84L214 24L246 60L280 8L360 82V150H0Z" fill="#87a3b6"/><path d="M52 74L68 84L58 90L50 84L38 86ZM132 56L150 70L138 78L128 70L114 73ZM214 24L238 51L226 62L215 50L203 61L192 54ZM280 8L316 41L302 51L287 36L273 52L256 43Z" fill="#f4fafd"/><path d="M280 8L360 82V150H318ZM214 24L246 60L236 130Z" fill="#617f94" opacity=".5"/><path d="M0 116C70 98 130 126 200 112S310 104 360 120V176H0Z" fill="#c3d5e0"/><path d="M0 138C80 122 150 146 230 134S330 130 360 140V176H0Z" fill="#a9c0ce"/>
${pine(204, 130, 1.1, '#2c4656')}${pine(222, 138, 0.9, '#2c4656')}${pine(350, 150, 1, '#2c4656')}<path d="M291 114H323V130H291Z" fill="#3b4b50"/><path d="M287 109H327V116H287Z" fill="#eaf3f7"/><path d="M297 119H317V124H297Z" fill="#ffe1a0"/>
${many(34, (i) => `<circle cx="${(i * 67) % 360}" cy="${(i * 41) % 172}" r="${1 + (i % 3) * 0.6}" fill="#fff" opacity="${0.45 + (i % 4) * 0.13}"/>`)}`,
  },
  {
    land: '비와 물안개 · 강가', ground: ['#2f5254', '#1c3436'], x0: 246, x1: 284,
    art: `<path d="M0 62C90 44 150 84 220 66S320 48 360 62V122C300 108 270 132 200 120S80 106 0 124Z" fill="#3f7f8f"/><path d="M0 72C90 54 150 94 220 76S320 58 360 72M0 104C80 90 150 112 214 108S310 96 360 108" fill="none" stroke="#a5d3d8" stroke-opacity=".5" stroke-width="2" stroke-dasharray="26 14"/>
<path d="M238 48H288V128H238Z" fill="#8d9a98"/><path d="M238 48H244V128H238ZM282 48H288V128H282Z" fill="#cdd6d2"/><path d="M233 58H249V66H233ZM277 58H293V66H277ZM233 108H249V116H233ZM277 108H293V116H277Z" fill="#5d6b6b"/>
<path d="M0 44C70 34 120 56 190 44S310 36 360 46V60C300 50 250 66 190 58S70 50 0 60Z" fill="#dbe9e8" opacity=".28"/>${many(30, (i) => `<path d="M${(i * 53) % 370} ${(i * 37) % 170}l-3 11" stroke="#d6ecee" stroke-opacity=".45" stroke-width="1.200"/>`)}`,
  },
  {
    land: '늦은 오후 · 끊어진 철책', ground: ['#6d6440', '#3d3a28'], x0: 284, x1: 250,
    art: `<path d="M0 40C80 22 140 46 210 30S320 20 360 34V0H0Z" fill="#8b7d4c" opacity=".6"/>
${many(13, (i) => { const x = 8 + i * 29; return x > 240 && x < 300 ? '' : `<path d="M${x} 62H${x + 4}V104H${x}ZM${x + 2} 62L${x + 9} 53" stroke="#d8cfa6" stroke-width="2" fill="#d8cfa6"/>` })}
<path d="M0 70H242M0 80H238M0 90H244M302 70H360M298 80H360M304 90H360" stroke="#c9c09a" stroke-width="1.300"/><path d="M0 56C8 48 16 64 24 56S40 48 48 56S64 64 72 56S88 48 96 56S112 64 120 56S136 48 144 56S160 64 168 56S184 48 192 56S208 64 216 56S232 48 240 58M304 58C312 48 320 64 328 56S344 48 360 56" fill="none" stroke="#e9e0b8" stroke-width="1.500"/>
<path d="M322 96H346V126H322Z" fill="#4c4a34"/><path d="M317 88H351V97H317Z" fill="#7d7650"/><path d="M326 101H342V108H326Z" fill="#ffe1a0"/><path d="M196 122L206 108L216 122ZM210 126L220 112L230 126Z" fill="#8c8460"/>`,
  },
  {
    over: true, land: '동트는 새벽 · 너른 들', ground: ['#a99a62', '#5d6440'], x0: 250, x1: 264,
    art: `<path d="M0 0H360V74H0Z" fill="#33506b"/><path d="M0 28H360V74H0Z" fill="#8a8c8a"/><path d="M0 46H360V74H0Z" fill="#e2c581"/><circle cx="264" cy="70" r="44" fill="#ffe9a6" opacity=".35"/><circle cx="264" cy="70" r="25" fill="#fff3c9"/>
<path d="M0 70C60 56 110 74 180 66S300 60 360 72V96H0Z" fill="#7c7f4e"/><path d="M0 82C80 72 160 90 240 80S330 76 360 84V110H0Z" fill="#8d8a52"/>${many(26, (i) => `<path d="M${(i * 47) % 360} ${108 + ((i * 29) % 60)}q2 -9 5 -11M${(i * 47) % 360} ${108 + ((i * 29) % 60)}q-1 -8 -4 -10" stroke="#d9c987" stroke-width="1.300" fill="none"/>`)}`,
  },
]

let serial = 0
// 전선 한 곳의 풍경. 결과 화면의 "다음 전선"도 쓴다
export function frontScene(i: number): HTMLElement {
  const { over, ground, x0, x1, art } = LANDS[i]!
  const id = `fl${++serial}`
  const top = i === FRONTS.length - 1 ? 84 : 0 // 마지막 길은 해가 뜨는 곳에서 끝난다
  const road = `M${x0} 176C${x0} 140 ${x1} 130 ${x1} ${top}`
  const box = document.createElement('div')
  box.className = 'front-scene'
  box.innerHTML = `<svg viewBox="0 0 360 176" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ground[0]}"/><stop offset="1" stop-color="${ground[1]}"/></linearGradient></defs><rect width="360" height="176" fill="url(#${id})"/>${over ? art : ''}<path d="${road}" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="30"/><path d="${road}" fill="none" stroke="#9c8f6c" stroke-width="24"/>${over ? '' : art}<path d="${road}" fill="none" stroke="#f3e6bb" stroke-opacity=".75" stroke-width="2.500" stroke-dasharray="9 9"/></svg>`
  return box
}

const el = (tag: string, cls: string, text = ''): HTMLElement => {
  const e = document.createElement(tag)
  e.className = cls
  e.textContent = text
  return e
}

const span = CAREER.waves * CAREER.dayPerWave + CAREER.dayPerFront // 전선 하나에 줄어드는 날

// 창 안에 넣을 내용. 갈 수 있는 전선을 고르면 pick을 부른다(저장과 다음 화면은 부르는 쪽이 한다)
export function frontMapBody(s: Save, pick: (front: number) => void): HTMLElement {
  const box = el('div', 'front-map')
  const held = heldOf(s)
  const proven = elitesOf(s)
  let now: HTMLElement | null = null
  FRONTS.forEach((f, i) => {
    const st = frontState(s, i)
    const elite = ELITES[i]!
    const b = document.createElement('button')
    b.type = 'button'
    b.className = `front-band${st.done ? ' done' : ''}${st.here ? ' here' : ''}${st.open ? '' : ' shut'}`
    b.disabled = !st.open
    if (st.here) {
      b.setAttribute('aria-current', 'location')
      now = b
    }
    b.addEventListener('click', () => pick(i))
    const chips = el('div', 'front-chips')
    chips.append(el('span', 'front-chip', st.label))
    if (st.here && st.done) chips.append(el('span', 'front-chip', '완료'))
    const waves = el('div', 'front-waves')
    for (let w = 0; w < CAREER.waves; w++) waves.append(el('span', w < held[i]! ? 'on' : ''))
    const info = el('div', 'front-info')
    info.append(chips, el('strong', 'front-name', f.name), el('span', 'front-land', LANDS[i]!.land), el('span', 'front-days', `${dDay(CAREER.days - i * span)} → ${dDay(CAREER.days - (i + 1) * span)}`), waves, el('span', 'front-held', `막아 낸 웨이브 ${held[i]} / ${CAREER.waves}`))
    const got = proven.includes(elite.id)
    const proof = el('div', `front-elite${got ? ' got' : ''}`)
    const words = el('div', '')
    words.append(el('b', '', `정예 ${elite.name}`), el('span', '', got ? '증명했습니다' : `${proofText(elite.lines)} 승리`))
    proof.append(eliteIcon(elite.id, got), words)
    b.append(frontScene(i), info, proof)
    if (st.done) b.append(el('span', 'front-flag'))
    if (st.here) b.append(el('span', 'front-pin'))
    box.append(b)
  })
  // 위가 완충지대다. 읽는 순서(위병소부터)는 그대로 두고 CSS가 아래에서 위로 쌓는다. 창에 붙은 뒤에 지금 전선이 보이게 민다
  // scrollIntoView는 바깥 창까지 밀어 버려서, 넘치는 가장 가까운 창만 민다
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => {
    let win = box.parentElement
    while (win && win.scrollHeight <= win.clientHeight + 1) win = win.parentElement
    if (!win || !now) return
    const [w, n] = [win.getBoundingClientRect(), now.getBoundingClientRect()]
    win.scrollTop += n.top + n.height / 2 - (w.top + w.height / 2)
  })
  return box
}
