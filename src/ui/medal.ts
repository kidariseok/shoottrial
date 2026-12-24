// 훈장 그림(결과 화면·관물대·전역증이 함께 쓴다). 모두 가상 훈장이다: 실제 훈장·국기·부대 마크를 본뜨지 않는다
// 그림 파일 없이 SVG로 그린다. 나중에 그림으로 바꾸면 medalIcon 안만 고친다. 전투 중에는 쓰지 않는다(결과 창·관물대의 DOM에만)
import { fetchAvailableAssets } from '../assets'
import { MEDALS, type EliteId, type MedalId } from '../data-career'

type Metal = 'bronze' | 'iron' | 'silver' | 'gold' | 'royal' | 'off'
// 어두운 가장자리, 그늘, 바탕, 밝은 면, 반짝임
const METALS: Record<Metal, readonly [string, string, string, string, string]> = {
  bronze: ['#3b1f0e', '#7a4520', '#b06e37', '#dca266', '#ffe2b8'],
  iron: ['#1d2730', '#4a5a68', '#7f92a1', '#b4c4cf', '#eef6fb'],
  silver: ['#2b3036', '#767f88', '#b3bcc4', '#e2e8ec', '#ffffff'],
  gold: ['#4a2f05', '#94680f', '#d6a42c', '#f6d873', '#fff8d6'],
  royal: ['#4d2c00', '#a87206', '#efb92f', '#ffe98c', '#fffdf0'],
  off: ['#0a0d11', '#1a2128', '#232c34', '#2f3a44', '#465360'],
}
type Look = {
  metal: Metal
  ribbon: readonly string[] // 왼쪽 끝에서 가운데까지의 줄무늬. 오른쪽은 거울처럼 되풀이한다
  body: string // 훈장 몸. 가운데는 (48, 80)
  under?: string // 몸 뒤의 빛살이나 별
  enamel?: string // 가운데 판의 색
  disc?: number // 가운데 판의 반지름
  wreath?: boolean
  bar?: boolean // 리본 위의 금속 막대
  emblem: string // 돋을새김
  fine?: string // 돋을새김 위의 가는 선(파인 자국)
}

const P = (deg: number, r: number, x = 48, y = 80): string => `${(x + r * Math.sin((deg * Math.PI) / 180)).toFixed(1)} ${(y - r * Math.cos((deg * Math.PI) / 180)).toFixed(1)}`
const star = (n: number, out: number, inn: number, x = 48, y = 80): string =>
  `M${Array.from({ length: n * 2 }, (_, i) => P((i * 180) / n, i % 2 ? inn : out, x, y)).join('L')}Z`
const circle = (r: number, x = 48, y = 80): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`
const poly = (n: number, r: number, turn = 0): string => `M${Array.from({ length: n }, (_, i) => P(turn + (i * 360) / n, r)).join('L')}Z`
// 가장자리가 물결치는 메달
const scallop = (n: number, r: number): string => `M${P(0, r)}${Array.from({ length: n }, (_, i) => `Q${P(((i + 0.5) * 360) / n, r * 1.16)} ${P(((i + 1) * 360) / n, r)}`).join('')}Z`

const SHIELD = 'M48 50C56 56 66 58 75 57C77 84 66 101 48 110C30 101 19 84 21 57C30 58 40 56 48 50Z'
const helmet = (x: number, y: number, k: number): string =>
  `M${x - 9 * k} ${y}C${x - 9 * k} ${y - 13 * k} ${x + 9 * k} ${y - 13 * k} ${x + 9 * k} ${y}L${x + 11 * k} ${y + 2.4 * k}H${x - 11 * k}ZM${x - 5.5 * k} ${y + 3.6 * k}H${x + 5.5 * k}C${x + 5.5 * k} ${y + 11 * k} ${x - 5.5 * k} ${y + 11 * k} ${x - 5.5 * k} ${y + 3.6 * k}Z`

const LOOKS: Record<MedalId, Look> = {
  // ---- 전선 훈장: 청동 → 쇠 → 은 → 금 → 찬란한 금. 갈수록 크고 겹이 많다 ----
  gate: {
    metal: 'bronze', ribbon: ['#2f4a2c', '#2f4a2c', '#c9b27a', '#2f4a2c'],
    body: scallop(12, 24), disc: 18, enamel: '#24382a',
    emblem: 'M33.5 94V70H36V66.5H39V70H41V66.5H44V70.5H52V66.5H55V70H57V66.5H60V70H62.5V94H56V84A8 8 0 0 0 40 84V94ZM42 86H54V88.6H42ZM42 90.5H54V93.1H42Z', fine: 'M36 75H42M54 75H60M45 75H51M36 80H39M57 80H60',
  },
  hill: {
    metal: 'iron', ribbon: ['#dfe8ee', '#4f7391', '#4f7391', '#dfe8ee'], bar: true,
    under: star(6, 31, 20), body: poly(6, 25, 30), disc: 18, enamel: '#24425a',
    emblem: 'M32 91L43 73L48 80L54 69L64 91Z', fine: 'M43 73L39.6 79L42.4 77.6L44.4 80L46 77.4M54 69L49.8 77.2L53 75.4L55.4 78.6L57.8 76.2',
  },
  bridge: {
    metal: 'silver', ribbon: ['#1f3d4a', '#8fb7bd', '#1f3d4a', '#e8efe9'], bar: true, wreath: true,
    under: star(8, 31, 22), body: circle(23.5), disc: 17.5, enamel: '#1d4650',
    emblem: 'M33 78H63V82H33ZM36 82C37 92 45 92 46 82H50C51 92 59 92 60 82H63V90H33V82ZM40 78V70H42V78ZM54 78V70H56V78Z', fine: 'M34 78C38 77 40 73 41 70.5C44 76 52 76 55 70.5C56 73 58 77 62 78M33 94C37 92 40 96 44 94S52 96 56 94S61 95 63 94',
  },
  fence: {
    metal: 'gold', ribbon: ['#3d2f12', '#e0bd58', '#26343f', '#26343f', '#e0bd58'], bar: true, wreath: true,
    under: star(16, 34, 24), body: star(8, 29, 23), disc: 18, enamel: '#20303c',
    emblem: 'M48 67L61 80H54.5V93H41.5V80H35Z', fine: 'M32 84H40M56 84H64M32 89H40M56 89H64M36 80V94M60 80V94',
  },
  buffer: {
    metal: 'royal', ribbon: ['#f3e4b0', '#c8982a', '#f7f3e6', '#3c6a86', '#f7f3e6'], bar: true, wreath: true,
    under: star(24, 37, 25), body: star(12, 30, 25), disc: 19.5, enamel: '#2f6d93',
    // 전쟁이 끝난 자리의 철모에서 새싹이 돋는다. 뜨는 해와 빛살은 욱일 무늬로 읽힐 수 있어 쓰지 않는다
    emblem: 'M34.5 92C34.5 77 61.5 77 61.5 92L64.5 95.5H31.5ZM47 81V72H49V81ZM47.6 74C40 75 35.5 70.5 35 64.500C42 64 47.6 67.5 47.6 74ZM48.4 72C48.4 65.5 53.5 62 61 62.500C60.5 69 55.5 72.5 48.4 72Z', fine: 'M36 90.5H60',
  },
  // ---- 업적 훈장: 무엇으로 받았는지 모양으로 말한다 ----
  first: {
    metal: 'bronze', ribbon: ['#5b5436', '#d8c790', '#5b5436'],
    body: circle(25), disc: 19, enamel: '#3a2a1a',
    emblem: 'M40.5 93V77C40.5 72 42.5 68 44.2 65.5C46 68 48 72 48 77V93ZM39.8 94.4H48.7V97H39.8ZM51.5 93V81.5C51.5 78 53 75 54.3 73C55.6 75 57.1 78 57.1 81.5V93ZM50.8 94.4H57.8V97H50.8Z', fine: 'M40.5 79H48M51.5 83.5H57.1',
  },
  intact: {
    metal: 'silver', ribbon: ['#2b333b', '#9fb0bd', '#2b333b', '#2b333b'],
    body: SHIELD,
    emblem: 'M29 64H46.4V71H29ZM49.6 64H67V71H49.6ZM31 74H39V81H31ZM42 74H54V81H42ZM57 74H65V81H57ZM34 84H46.4V91H34ZM49.6 84H62V91H49.6ZM41 94H55V99.5L48 103L41 99.5Z',
  },
  comeback: {
    metal: 'gold', ribbon: ['#1f3140', '#1f3140', '#e6d9a8', '#4c8a87'],
    body: scallop(8, 23.5), disc: 18, enamel: '#1f4a50',
    emblem: 'M32.5 71H39.5L45.5 84.5L54 71.5L49.5 68.8L64 63.5L63.8 78.5L59.7 75.2L46 96Z',
  },
  counter: {
    metal: 'iron', ribbon: ['#23282c', '#d9a93a', '#23282c', '#23282c'],
    body: circle(25), disc: 20, enamel: '#4c4414',
    emblem: 'M47 60.5H49V73H47ZM47 87H49V99.5H47ZM28.5 79H41V81H28.5ZM55 79H67.500V81H55ZM48 66.500A13.5 13.5 0 1 0 48 93.500A13.5 13.5 0 1 0 48 66.500ZM48 69A11 11 0 1 1 48 91A11 11 0 1 1 48 69Z', fine: 'M48 78.200V81.800M46.2 80H49.8',
  },
  veteran: {
    metal: 'gold', ribbon: ['#40502a', '#d9c98f', '#40502a', '#d9c98f', '#40502a'],
    body: 'M48 51L73 62V92L48 109L23 92V62Z',
    emblem: `${star(5, 5, 2.1, 48, 60)}${helmet(48, 77, 0.86)}${helmet(35.5, 93, 0.86)}${helmet(60.5, 93, 0.86)}`,
  },
  armor: {
    metal: 'iron', ribbon: ['#5c4a2a', '#23282c', '#c8b27a', '#23282c'],
    body: star(12, 28, 24), disc: 20.5, enamel: '#2c2f26',
    emblem: 'M31 80L36 74.500H44L45.5 70H54L55.5 74.500H60L65 80V85H31ZM54.5 71.400H66V73.200H55ZM32.5 87A3.3 3.3 0 1 0 39.1 87A3.3 3.3 0 1 0 32.5 87ZM40.5 87A3.3 3.3 0 1 0 47.1 87A3.3 3.3 0 1 0 40.5 87ZM48.9 87A3.3 3.3 0 1 0 55.5 87A3.3 3.3 0 1 0 48.9 87ZM56.9 87A3.3 3.3 0 1 0 63.5 87A3.3 3.3 0 1 0 56.9 87Z',
    fine: 'M50 64L46.5 73L51 76L45 84L49 87L46 95',
  },
  gunner: {
    metal: 'bronze', ribbon: ['#2c3a4a', '#d99f45', '#d99f45', '#2c3a4a'],
    under: star(10, 32, 15), body: circle(21.5), disc: 16.5, enamel: '#2a2f38',
    emblem: 'M43 91V77C43 71 45.6 66.5 48 63.500C50.4 66.5 53 71 53 77V91ZM41.8 92.500H54.200V95.500H41.800Z', fine: 'M43 78H53M43 87.500H53M37 74L34.5 71M59 74L61.5 71M36 82H33M60 82H63',
  },
  all: {
    metal: 'silver', ribbon: ['#334a3a', '#4c6f8a', '#c9a24a', '#8a8473', '#dcd6c4'],
    body: scallop(12, 25), disc: 20, enamel: '#283447',
    emblem: `${Array.from({ length: 12 }, (_, i) => { const [x, y] = P(i * 30, 15.6).split(' ').map(Number) as [number, number]; return circle(2.3, x, y) }).join('')}${star(5, 9.5, 4)}`,
  },
  mess: {
    metal: 'bronze', ribbon: ['#e9e2cf', '#b98a4a', '#e9e2cf', '#7a5a34'],
    body: 'M48 55C66 55 75 66 75 80S66 105 48 105S21 94 21 80S30 55 48 55Z', disc: 19.5, enamel: '#4a3320',
    emblem: 'M33.5 83H62.500C62.5 92 57 97 48 97S33.5 92 33.5 83ZM32 80H64V82H32ZM59.5 63.500L62 65L53.5 79H50.500Z', fine: 'M40 76C38 73 42 71 40 67.500M46 76C44 73 48 71 46 67.5',
  },
}

let serial = 0 // 그러데이션 id. 숨은 창의 같은 훈장을 가리키지 않게 그림마다 다르게 붙인다

export function medalSvg(id: MedalId, got: boolean): string {
  const u = `md${++serial}`
  const l = LOOKS[id]
  const [edge, dark, base, light, shine] = METALS[got ? l.metal : 'off']
  const enamel = got ? l.enamel : '#12171c'
  const cols = [...l.ribbon, ...[...l.ribbon].reverse().slice(1)]
  const w = 34 / cols.length
  const stripes = cols.map((c, i) => `<rect x="${(31 + i * w).toFixed(2)}" y="2" width="${(w + 0.2).toFixed(2)}" height="44" fill="${got ? c : i % 2 ? '#1a2027' : '#141a20'}"/>`).join('')
  const fill = (d: string, f: string, more = ''): string => `<path d="${d}" fill="${f}" ${more}/>`
  // 두께(아래로 밀린 어두운 판) → 금속 면 → 안쪽 빛 테두리
  const plate = (d: string): string =>
    `<g transform="translate(0 2)">${fill(d, edge)}</g>${fill(d, `url(#${u}m)`, `stroke="${edge}" stroke-width="1.1" stroke-linejoin="round"`)}${fill(d, 'none', `stroke="url(#${u}r)" stroke-width="1.5" stroke-linejoin="round" transform="translate(48 80) scale(.945) translate(-48 -80)"`)}`
  const leaf = (deg: number, side: number): string => {
    const [x, y] = P(180 + side * deg, 28.5).split(' ')
    return `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="5.2" transform="rotate(${180 + side * (deg + 62)} ${x} ${y})" fill="url(#${u}m)" stroke="${edge}" stroke-width=".7"/>`
  }
  const wreath = l.wreath ? [14, 32, 50, 68, 86, 104, 122].map((d) => leaf(d, 1) + leaf(d, -1)).join('') : ''
  const relief = `<g transform="translate(0 1.3)">${fill(l.emblem, edge, 'opacity=".85" fill-rule="evenodd"')}</g><g transform="translate(0 -.7)">${fill(l.emblem, shine, 'fill-rule="evenodd"')}</g>${fill(l.emblem, `url(#${u}e)`, 'fill-rule="evenodd"')}`
  return `<svg viewBox="0 0 96 120" aria-hidden="true"><defs>
<linearGradient id="${u}m" gradientUnits="userSpaceOnUse" x1="24" y1="50" x2="74" y2="112"><stop offset="0" stop-color="${light}"/><stop offset=".2" stop-color="${base}"/><stop offset=".38" stop-color="${shine}"/><stop offset=".5" stop-color="${base}"/><stop offset=".78" stop-color="${dark}"/><stop offset="1" stop-color="${light}"/></linearGradient>
<linearGradient id="${u}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shine}"/><stop offset=".5" stop-color="${base}" stop-opacity=".2"/><stop offset="1" stop-color="${edge}"/></linearGradient>
<linearGradient id="${u}e" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="${shine}"/><stop offset=".45" stop-color="${light}"/><stop offset="1" stop-color="${base}"/></linearGradient>
<radialGradient id="${u}g" cx=".36" cy=".26" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>
<linearGradient id="${u}f" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset=".22" stop-color="#fff" stop-opacity=".13"/><stop offset=".5" stop-color="#000" stop-opacity=".1"/><stop offset=".76" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".46"/></linearGradient>
<pattern id="${u}w" width="2" height="1.6" patternUnits="userSpaceOnUse"><path d="M0 .4H2" stroke="#000" stroke-opacity=".2" stroke-width=".6"/></pattern>
<clipPath id="${u}c"><path d="M31 3H65V34L48 46L31 34Z"/></clipPath></defs>
<ellipse cx="48" cy="115" rx="21" ry="3" fill="#000" opacity=".28"/>
<g clip-path="url(#${u}c)">${stripes}<rect x="31" y="2" width="34" height="46" fill="url(#${u}w)"/><rect x="31" y="2" width="34" height="46" fill="url(#${u}f)"/><path d="M31 34L48 46L65 34V28L48 40L31 28Z" fill="#000" opacity=".25"/></g>
<path d="M31 3H65V34L48 46L31 34Z" fill="none" stroke="#000" stroke-opacity=".55" stroke-width=".9"/>
<rect x="29" y="1.5" width="38" height="5" rx="1.5" fill="url(#${u}m)" stroke="${edge}" stroke-width=".9"/>
${l.bar ? `<rect x="29.5" y="17" width="37" height="5.5" rx="1.2" fill="url(#${u}m)" stroke="${edge}" stroke-width=".9"/><path d="${star(5, 2.4, 1, 48, 19.8)}" fill="${edge}"/>` : ''}
<circle cx="48" cy="48" r="4.6" fill="none" stroke="${edge}" stroke-width="3.4"/><circle cx="48" cy="48" r="4.6" fill="none" stroke="url(#${u}m)" stroke-width="2"/>
${l.under ? plate(l.under) : ''}${wreath}${plate(l.body)}
${l.disc ? `<circle cx="48" cy="80" r="${l.disc}" fill="${enamel}" stroke="${edge}" stroke-width="1.2"/><circle cx="48" cy="80" r="${l.disc}" fill="url(#${u}g)"/><circle cx="48" cy="80" r="${l.disc - 1.6}" fill="none" stroke="${base}" stroke-width=".9" stroke-dasharray="1 1.3" opacity=".8"/>` : ''}
${relief}${l.fine ? `<path d="${l.fine}" fill="none" stroke="${l.disc && id !== 'hill' && id !== 'armor' && id !== 'first' && id !== 'gunner' && id !== 'gate' && id !== 'buffer' ? light : edge}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
</svg>`
}

// got이 false면 아직 받지 못한 훈장(어두운 윤곽)이다. 크기는 부르는 쪽 CSS가 정한다(기본 96×120)
export function medalIcon(id: MedalId, got = true): HTMLElement {
  const box = document.createElement('div')
  box.className = `medal${got ? '' : ' medal-locked'}`
  box.setAttribute('role', 'img')
  box.setAttribute('aria-label', `${MEDALS[id].name}${got ? '' : ' (아직 받지 못함)'}`)
  box.innerHTML = medalSvg(id, got)
  return box
}

// 정예 병과의 실루엣. sprite가 있으면 그 그림의 첫 장을 본떠 찍고, 없으면 도형으로 그린다. 전용 그림이 생기면 sprite만 채운다
type EliteLook = { sprite: string } | { path: string }
const ELITE_LOOKS: Record<EliteId, EliteLook> = {
  commando: { sprite: 'ally_rifle_vet_idle' },
  shingung: { sprite: 'ally_sniper_vet_idle' },
  k9: { path: 'M4 72L12 60H34L38 46H68L74 60H112L118 68L112 80H12ZM70 49L120 20L122 24L74 56ZM116 17L123 13L127 21L120 25ZM46 40H58V46H46ZM16 84H110C119 84 119 102 110 102H16C7 102 7 84 16 84ZM17 93A5 5 0 1 0 27 93A5 5 0 1 0 17 93ZM37 93A5 5 0 1 0 47 93A5 5 0 1 0 37 93ZM57 93A5 5 0 1 0 67 93A5 5 0 1 0 57 93ZM77 93A5 5 0 1 0 87 93A5 5 0 1 0 77 93ZM98 93A5 5 0 1 0 108 93A5 5 0 1 0 98 93Z' },
  ugv: { path: 'M20 70L30 58H92L102 70L96 78H26ZM46 40H74L80 56H42ZM74 43H116V48H76ZM54 26H66V40H54ZM58 16H62V26H58ZM18 80H104C112 80 112 100 104 100H18C10 100 10 80 18 80ZM22 90A6 6 0 1 0 34 90A6 6 0 1 0 22 90ZM44 90A6 6 0 1 0 56 90A6 6 0 1 0 44 90ZM66 90A6 6 0 1 0 78 90A6 6 0 1 0 66 90ZM88 90A6 6 0 1 0 100 90A6 6 0 1 0 88 90Z' },
  heli: { path: 'M4 34H112V38H62V46H74C90 46 104 56 108 70C102 78 90 80 76 80H56C46 80 42 72 38 64L12 58L6 44H12L20 52L46 54C48 48 52 46 56 46V38H4ZM78 52C90 53 98 60 101 68H80ZM56 84H92V88H56ZM60 80H64V84H60ZM82 80H86V84H82ZM96 78H116V81H96Z' },
}

export function eliteIcon(id: EliteId, got = true): HTMLElement {
  const box = document.createElement('div')
  box.className = `elite-icon${got ? '' : ' elite-locked'}`
  box.setAttribute('aria-hidden', 'true')
  const look = ELITE_LOOKS[id]
  const mask = 'sprite' in look ? `url(/assets/${look.sprite}.png)` : `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><path fill-rule="evenodd" d="${look.path}"/></svg>`)}")`
  const shape = document.createElement('div')
  shape.className = `elite-shape${'sprite' in look ? ' strip' : ''}`
  shape.style.setProperty('--shape', mask)
  box.append(shape)
  return box
}

// 서 있는 정예: 증명한 사람만 본다. 그림이 있으면 그 그림에 금빛 테를 두르고, 탈것은 같은 도형을 쇠와 금으로 칠한다
export function eliteFigure(id: EliteId): HTMLElement {
  const box = document.createElement('div')
  box.className = 'elite-figure'
  box.setAttribute('aria-hidden', 'true')
  const look = ELITE_LOOKS[id]
  if ('sprite' in look) {
    box.classList.add('strip')
    box.style.backgroundImage = `url(/assets/${look.sprite}.png)`
    return box
  }
  const u = `ef${++serial}`
  box.innerHTML = `<svg viewBox="0 0 128 128"><defs><linearGradient id="${u}" x2="0" y2="1"><stop stop-color="#c3cb8c"/><stop offset=".45" stop-color="#75824a"/><stop offset="1" stop-color="#333c22"/></linearGradient>
<linearGradient id="${u}s" x2="1" y2=".3"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".45" stop-color="#fff6cf" stop-opacity=".5"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
<path d="${look.path}" transform="translate(0 3)" fill="#14170c" fill-rule="evenodd"/><path d="${look.path}" fill="url(#${u})" stroke="#ffe08a" stroke-width="1.6" stroke-linejoin="round" fill-rule="evenodd"/><path d="${look.path}" fill="url(#${u}s)" fill-rule="evenodd"/></svg>`
  return box
}

// Phaser 화면용: 금빛(got) 또는 빈 실루엣을 캔버스에 그린다. sprite는 이미 읽은 그림을 받는다
export const eliteSprite = (id: EliteId): string | null => { const l = ELITE_LOOKS[id]; return 'sprite' in l ? l.sprite : null }
export function drawElite(c: CanvasRenderingContext2D, id: EliteId, got: boolean, sheet: CanvasImageSource | null): void {
  const look = ELITE_LOOKS[id]
  if ('sprite' in look) { if (sheet) c.drawImage(sheet, 0, 0, 128, 128, 0, 0, 128, 128) } else c.fill(new Path2D(look.path), 'evenodd')
  const g = c.createLinearGradient(0, 10, 60, 118)
  for (const [at, color] of got ? [[0, '#fff6cf'], [0.4, '#f0c851'], [0.75, '#b27b17'], [1, '#ffe27a']] as const : [[0, '#4a4532'], [1, '#2c2a20']] as const) g.addColorStop(at, color)
  c.globalCompositeOperation = 'source-in'
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  c.globalCompositeOperation = 'source-over'
}

// 정예의 큰 모습(편성 자리·고르는 화면·도감·증명 장면). 초상 파일 elite_<id>가 목록(index.json)에 있으면 그것을, 없으면 지금 그림을 쓴다
let listed: Promise<readonly string[]> | null = null
export function elitePortrait(id: EliteId, got: boolean): HTMLElement {
  const box = document.createElement('div')
  box.className = `elite-portrait${got ? '' : ' locked'}`
  box.setAttribute('aria-hidden', 'true')
  box.append(got ? eliteFigure(id) : eliteIcon(id, false))
  listed ??= fetchAvailableAssets().catch(() => [])
  void listed.then((keys) => {
    if (!keys.includes(`elite_${id}`)) return
    const img = document.createElement('img')
    img.alt = ''
    img.addEventListener('load', () => box.replaceChildren(img), { once: true }) // 읽지 못하면 지금 그림이 남는다
    img.src = `/assets/elite_${id}.png`
  })
  return box
}
