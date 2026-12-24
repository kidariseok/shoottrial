// 내 관물대(T-142, docs/V2-DESIGN.md §6.9): 문을 활짝 연 관물대를 정면에서 바라본다. 자리를 누르면 아래에서 고르는 판이 올라온다
// 그림은 모두 SVG다. 자리와 크기는 data-locker.ts에 있어 나중에 그림 파일로 바꿔도 좌표가 그대로다
import { playSfx } from '../audio'
import { CAREER, MEDALS, MEDAL_KEYS, type MedalId } from '../data-career'
import { careerRank, careerTitle, dDay, daysLeft, frontsDone, hasMedal, servedRatio } from '../career'
import { freshMedals, howToGet, isItem, isMedal, ITEMS, ITEM_KEYS, lockerOf, markMedals, ownsItem, place, SLOTS, SLOT_KEYS, type ItemId, type SlotId } from '../data-locker'
import { hapticSelection } from '../platform'
import { closePanel, getLobbySave, openStage, updateSave } from './lobby'
import { dischargeButton } from './ending'
import { medalIcon } from './medal'
import { rankBarRects, RANK_LOOKS, sanitizeRookieName, starPoints } from './helpers'

const INK = '#12161a'
// 물건 그림. 64×64, 바닥이 y=62에 닿는다. 사진은 70×84
export const ITEM_ART: Record<ItemId, string> = {
  canteen: `<path d="M14 26q0-10 12-10h12q12 0 12 10v24q0 12-18 12T14 50z" fill="#5d6b3a"/><path d="M18 27q0-7 8-7h4v38q-12-1-12-9z" fill="#7d8d50"/><rect x="25" y="6" width="14" height="10" rx="2" fill="#2f3a22"/><path d="M39 10q10 0 11 12" fill="none"/><path d="M14 36h36M14 44h36" stroke="#3d4826"/><path d="M38 52l6-4" stroke="#3d4826"/>`,
  torch: `<path d="M20 28h24l-4 8v24H24V36z" fill="#59663a"/><path d="M18 16h28v12H18z" fill="#3b4528"/><path d="M20 10h24v6H20z" fill="#ffe9a6"/><rect x="29" y="40" width="6" height="8" rx="2" fill="#c0563f"/><path d="M24 54h16" stroke="#39432a"/><path d="M22 6l-4-4M32 5V0M42 6l4-4" stroke="#ffe9a6"/>`,
  letters: `<path d="M8 40h42v20H8z" fill="#d8c9a3"/><path d="M12 30h42v22H12z" fill="#efe4c6"/><path d="M12 30l21 13 21-13" fill="none"/><path d="M8 40h4M30 30v30M8 52h46" stroke="#8b4f3a"/><circle cx="46" cy="36" r="4" fill="#b5523f"/>`,
  mug: `<path d="M12 24h32v32q0 6-6 6H18q-6 0-6-6z" fill="#dfe3e0"/><path d="M44 30h6q8 0 8 9t-8 9h-6" fill="none" stroke-width="6"/><path d="M44 30h6q8 0 8 9t-8 9h-6" fill="none" stroke="#dfe3e0" stroke-width="2.5"/><path d="M12 32h32v8H12z" fill="#5d6b3a"/><path d="M20 18q-4-5 0-9M30 18q-4-5 0-9" fill="none" stroke="#aeb6b8"/>`,
  home: `<path d="M4 4h62v76H4z" fill="#f2ead2"/><path d="M10 10h50v52H10z" fill="#9cc3d6"/><path d="M10 46h50v16H10z" fill="#7f9a5a"/><path d="M14 46V32l12-9 12 9v14z" fill="#d9a66a"/><path d="M12 33l14-11 14 11" fill="none"/><circle cx="37" cy="42" r="5" fill="#f0c9a0"/><path d="M31 62q0-14 6-14t6 14z" fill="#b5523f"/><circle cx="50" cy="39" r="5" fill="#f0c9a0"/><path d="M43 62q0-17 7-17t7 17z" fill="#4b5f86"/><path d="M18 72h34" stroke="#a89c7c"/>`,
  sign: `<path d="M29 34h6v28h-6z" fill="#6b4c2e"/><path d="M6 12h52v24H6z" fill="#3f5231"/><path d="M10 16h44v16H10z" fill="none" stroke="#e8d9a0" stroke-width="1.5"/><text x="32" y="28.500" font-size="12" font-weight="800" text-anchor="middle" fill="#fff3c4" stroke="none">위병소</text><path d="M20 62h24" stroke-width="4"/>`,
  globe: `<path d="M12 50h40l4 12H8z" fill="#6b4c2e"/><circle cx="32" cy="30" r="23" fill="#7fa6c4"/><path d="M11 38l12-15 8 9 7-12 14 19q-6 13-20 13T11 38z" fill="#eef5f8"/><path d="M36 38v-9l-5 9z" fill="#3f6b4a"/><g fill="#fff" stroke="none"><circle cx="20" cy="17" r="2"/><circle cx="32" cy="13" r="2"/><circle cx="43" cy="19" r="2"/><circle cx="26" cy="25" r="1.500"/><circle cx="46" cy="29" r="1.500"/></g><path d="M17 20q4-8 12-9" fill="none" stroke="#fff" opacity=".7"/>`,
  compass: `<circle cx="32" cy="38" r="24" fill="#a47c34"/><circle cx="32" cy="38" r="18" fill="#f1ead3"/><path d="M32 23l5 15h-10z" fill="#b5523f"/><path d="M32 53l5-15h-10z" fill="#46566a"/><path d="M26 8h12v7H26z" fill="#a47c34"/><path d="M32 22v3M32 51v3M16 38h3M45 38h3" stroke-width="2"/>`,
  wire: `<path d="M6 54h52v8H6z" fill="#6b4c2e"/><path d="M12 54V18M52 54V18M12 18l40 34M52 18L12 52M12 18h40M32 18l20 17-20 18-20-18z" fill="none" stroke="#a9b3b8" stroke-width="3.500"/><path d="M12 18l40 34M52 18L12 52" stroke="#5f696e" stroke-width="1"/><path d="M20 58h24" stroke="#e8c35a"/>`,
  news: `<path d="M4 6h62v72H4z" fill="#e9e2cf"/><text x="35" y="24" font-size="17" font-weight="900" text-anchor="middle" fill="#1b2126" stroke="none">종 전</text><path d="M9 29h52" stroke-width="2"/><path d="M10 34h28v24H10z" fill="#93a6ad"/><path d="M12 58q4-14 8-10t6-3 10 13z" fill="#4c5a42"/><path d="M43 36h18M43 42h18M43 48h18M43 54h14M10 64h51M10 70h44" stroke="#8d8672" stroke-width="2"/>`,
  apc: `<path d="M8 34h44l6 12v8H4v-8z" fill="#59663a"/><path d="M18 24h22l4 10H14z" fill="#6f7f48"/><path d="M40 28h20" stroke-width="4"/><path d="M12 38h36" stroke="#8c9c60"/><g fill="#23292d"><circle cx="13" cy="55" r="7"/><circle cx="26" cy="55" r="7"/><circle cx="39" cy="55" r="7"/><circle cx="51" cy="55" r="7"/></g><g fill="#8a949a" stroke="none"><circle cx="13" cy="55" r="2.500"/><circle cx="26" cy="55" r="2.500"/><circle cx="39" cy="55" r="2.500"/><circle cx="51" cy="55" r="2.500"/></g>`,
  ladle: `<path d="M44 4q8 0 8 7" fill="none" stroke-width="7"/><path d="M44 4q8 0 8 7" fill="none" stroke="#d6dcde" stroke-width="3"/><path d="M44 5L28 42" stroke-width="8"/><path d="M44 5L28 42" stroke="#d6dcde" stroke-width="4"/><path d="M6 40h34q0 22-17 22T6 40z" fill="#b6bfc3"/><path d="M11 44h10q0 9 5 13-13-1-15-13z" fill="#eef2f3" stroke="none"/>`,
  kitchen: `<path d="M4 4h62v76H4z" fill="#f2ead2"/><path d="M10 10h50v52H10z" fill="#c9a877"/><path d="M10 14h50v6H10z" fill="#8c6a42"/><circle cx="35" cy="37" r="10" fill="#f0c9a0"/><path d="M24 32q-3-13 11-13t11 13z" fill="#fff"/><path d="M31 41q4 5 8 0" fill="none"/><path d="M31 36v1M39 36v1"/><path d="M20 62q0-15 15-15t15 15z" fill="#fff"/><path d="M18 72h34" stroke="#a89c7c"/>`,
  snack: `<path d="M8 28l6-12h36l6 12v34H8z" fill="#8f3f34"/><path d="M8 28h48v34H8z" fill="#a94b3c"/><path d="M8 40h48v12H8z" fill="#f2e3bd"/><circle cx="22" cy="46" r="8" fill="#5a3822"/><circle cx="39" cy="46" r="8" fill="#5a3822"/><path d="M17 45q5-4 10 0M34 45q5-4 10 0" fill="none" stroke="#c79a6b"/><path d="M14 34h24" stroke="#ffd98a"/>`,
  bear: `<circle cx="18" cy="13" r="7" fill="#a87444"/><circle cx="46" cy="13" r="7" fill="#a87444"/><circle cx="32" cy="22" r="17" fill="#bd8650"/><path d="M14 62q-3-24 18-24t18 24z" fill="#bd8650"/><ellipse cx="32" cy="28" rx="8" ry="6" fill="#ecd0a6"/><path d="M29 26h6l-3 3z" fill="${INK}"/><circle cx="25" cy="20" r="2" fill="${INK}"/><circle cx="39" cy="20" r="2" fill="${INK}"/><ellipse cx="32" cy="53" rx="9" ry="8" fill="#ecd0a6"/><path d="M22 39h20l-10 6z" fill="#5d6b3a"/>`,
  plant: `<path d="M16 42h32l-4 20H20z" fill="#b0623c"/><path d="M14 38h36v7H14z" fill="#c97a4e"/><path d="M32 38V18" stroke="#3f6b35"/><path d="M32 30q-18 0-19-15 17-1 19 15z" fill="#5f9a4a"/><path d="M32 24q2-18 18-17 1 17-18 17z" fill="#79b45c"/><path d="M32 20q-8-7-3-16 10 5 3 16z" fill="#8cc46c"/>`,
  puppy: `<path d="M4 4h62v76H4z" fill="#f2ead2"/><path d="M10 10h50v52H10z" fill="#a9c48a"/><path d="M20 62q-2-20 15-20t15 20z" fill="#fff6e4"/><path d="M20 24l3 18-10-6zM50 24l-3 18 10-6z" fill="#b98a55"/><circle cx="35" cy="34" r="14" fill="#fff6e4"/><circle cx="30" cy="32" r="2" fill="${INK}"/><circle cx="40" cy="32" r="2" fill="${INK}"/><path d="M32 37h6l-3 3zM35 40v3M31 45q4 3 8 0" fill="${INK}"/><path d="M34 45h4v5h-4z" fill="#d9808a"/><path d="M18 72h34" stroke="#a89c7c"/>`,
  radio: `<path d="M14 20L44 4" stroke="#a9b3b8"/><path d="M4 20h56v42H4z" fill="#7a4a2c"/><path d="M8 24h48v34H8z" fill="#96603a"/><circle cx="21" cy="43" r="11" fill="#2a2320"/><g stroke="#6b5a4c" stroke-width="1.500"><path d="M13 39h16M11 43h20M13 47h16"/></g><path d="M36 30h17v10H36z" fill="#ffe3a0"/><path d="M45 30v10" stroke="#b5523f" stroke-width="2"/><circle cx="40" cy="50" r="4" fill="#e8c35a"/><circle cx="51" cy="50" r="4" fill="#e8c35a"/>`,
  tag: `<path d="M8 4q24 34 48 0" fill="none" stroke="#e8c35a" stroke-dasharray="2 3"/><rect x="14" y="22" width="22" height="36" rx="9" transform="rotate(10 25 40)" fill="#c9972e"/><rect x="28" y="24" width="22" height="36" rx="9" transform="rotate(-8 39 42)" fill="#f0c95e"/><circle cx="37" cy="29" r="2.500" fill="${INK}"/><path d="M33 40l12-2M34 46l12-2M35 52l8-1" stroke="#9a7320" stroke-width="2"/>`,
}

const svg = (w: number, h: number, body: string, cls = ''): string =>
  `<svg class="${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true" stroke="${INK}" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round" fill="none">${body}</svg>`
export const itemSvg = (id: ItemId): string => (ITEMS[id].kind === 'photo' ? svg(70, 84, ITEM_ART[id]) : svg(64, 64, ITEM_ART[id]))

// 계급장. 상단(Phaser)과 같은 표(RANK_LOOKS)로 그린다
function rankArt(done: number): string {
  const r = RANK_LOOKS[done]!
  const pts = starPoints(24, 14, 7.5).map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  return `<path d="M4 4h40v36L24 53 4 40z" fill="${r.plate}" stroke="${r.edge}" stroke-width="3"/>`
    + rankBarRects(r).map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${r.mark}" stroke="none"/>`).join('')
    + (r.star ? `<polygon points="${pts}" fill="${r.mark}" stroke="none"/>` : '')
}
export const rankSvg = (done: number): string => svg(48, 56, rankArt(done), 'rank-svg')

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

// 전투복 170×200. 무늬는 네모 조각이라 화면의 도트 그림과 어울린다
// legs: 웃옷 아래로 보이는 바지 길이
function uniform(name: string, done: number, legs: number): string {
  const body = 'M62 14L30 26 8 60 0 128l28 6 8-46 4 106h90l4-106 8 46 28-6-8-68-22-34-32-12-14 10H76z'
  return `<defs><pattern id="camo" width="44" height="40" patternUnits="userSpaceOnUse" stroke="none"><rect width="44" height="40" fill="#66734a"/>
    <path d="M0 0h12v4h6v6H8v5H0zM26 8h12v4h6v9H32v-4h-6zM8 26h14v5h-5v6H4v-6h4zM32 30h9v7H28v-4h4z" fill="#475634"/>
    <path d="M18 0h9v5h-9zM2 18h9v5H2zM24 22h6v6h-6zM40 0h4v6h-4z" fill="#8a9160"/><path d="M14 12h6v5h-6zM38 24h6v4h-6zM18 34h7v6h-7z" fill="#33402a"/></pattern></defs>
    <path d="M85 -14q9 0 9 8 0 5-9 9v9" stroke="#b9c2c6" stroke-width="3.500"/><path d="M40 24L85 10l45 14" stroke="#8b6a42" stroke-width="6"/>
    ${legs > 60 ? `<path d="M46 180h78l-4 ${legs + 14}H90l-5-${legs * 0.7}-5 ${legs * 0.7}H50z" fill="url(#camo)" stroke-width="3"/><path d="M46 180h78l-1 26H47z" fill="#000" opacity=".35" stroke="none"/>` : ''}
    <path d="${body}" fill="url(#camo)" stroke-width="3"/>
    <path d="M36 88l4 106M134 88l-4 106M30 26l10 62M140 26l-10 62" stroke-width="2" opacity=".55"/>
    <path d="M62 14l14 10h18l14-10 6 14-20 16-9-10-9 10-20-16z" fill="#56633c"/><path d="M85 36v158" stroke-width="2"/>
    <g fill="#232a1b" stroke="none"><circle cx="85" cy="70" r="2.500"/><circle cx="85" cy="100" r="2.500"/><circle cx="85" cy="130" r="2.500"/><circle cx="85" cy="160" r="2.500"/></g>
    <g fill="#5f6c43" stroke-width="2"><path d="M44 84h32v32H44zM94 84h32v32H94z"/><path d="M44 84h32v10l-16 5-16-5zM94 84h32v10l-16 5-16-5z"/><path d="M46 142h28v36H46zM96 142h28v36H96z"/></g>
    <rect x="41" y="66" width="38" height="14" rx="1.500" fill="#1f2718" stroke-width="1.500"/><text x="60" y="77" font-size="${name.length > 4 ? 6.5 : 10.5}" font-weight="800" text-anchor="middle" fill="#f3ead0" stroke="none">${esc(name)}</text>
    <g transform="translate(96 44) scale(.62)">${rankArt(done)}</g>`
}

const BOOTS = '<path d="M4 4h16v26l14 8q4 2 4 8v4H4z" fill="#4a4037"/><path d="M4 46h34v6H4z" fill="#1c1a18"/><path d="M8 10h10M8 16h10M8 22h10M10 28h9" stroke="#c4b48f" stroke-width="1.500"/><path d="M26 38q6 2 7 5" stroke="#6b767d" stroke-width="1.500"/>'

// 문을 연 관물대. 폭 360, 높이 H
function cabinet(H: number, name: string, done: number, left: number, ratio: number): string {
  const y = (f: number): number => f * H
  const top = y(0.02), bottom = y(0.968)
  const shelf = y(SLOTS.shelf1.y) + SLOTS.shelf1.h / 2 + 1
  const rackTop = y(SLOTS.rack1.y) - 40, rackBottom = y(SLOTS.rack1.y) + 38
  const ground = y(SLOTS.floor1.y) + SLOTS.floor1.h / 2 + 1
  const room = rackTop - shelf - 26 // 전투복이 걸릴 높이
  const k = Math.min(1.02, room / 208)
  const calH = 118, calY = y(0.055)
  const done10 = Math.floor((CAREER.days - left) / 10)
  const cells = Array.from({ length: 100 }, (_, i) => `<rect x="${17 + (i % 10) * 6}" y="${calY + 60 + Math.floor(i / 10) * 5}" width="5" height="4" fill="${i < done10 ? '#6f8f33' : '#d2c8ab'}"/>`).join('')
  const ringY = Math.min(y(0.74), y(0.86) - 34), R = 27, C = 2 * Math.PI * R
  const vents = (x: number, w: number): string => [0, 1, 2, 3].map((i) => `<path d="M${x} ${y(0.88) + i * 9}h${w}" stroke="#161c20" stroke-width="4"/><path d="M${x} ${y(0.88) + i * 9 + 3}h${w}" stroke="#75828a" stroke-width="1"/>`).join('')
  const door = (flip: boolean): string => `<g${flip ? ' transform="translate(360 0) scale(-1 1)"' : ''}>
      <path d="M90 ${top}L3 1v${H - 2}l87 ${bottom - H + 1}z" fill="url(#door)" stroke-width="3"/><path d="M84 ${top + 7}L10 10v${H - 20}l74 ${bottom - H + 3}z" stroke="#78868d" stroke-width="1.500" opacity=".7"/>
      <path d="M86 ${y(0.12)}v26M86 ${y(0.82)}v26" stroke="#9aa7ad" stroke-width="5"/><path d="M4 2v${H - 4}" stroke="#93a1a8" stroke-width="2"/></g>`
  return svg(360, H, `<defs>
      <linearGradient id="wall" x2="0" y2="1"><stop stop-color="#3a4038"/><stop offset="1" stop-color="#1b2020"/></linearGradient>
      <linearGradient id="door"><stop stop-color="#5d6b70"/><stop offset=".75" stop-color="#46535a"/><stop offset="1" stop-color="#333e44"/></linearGradient>
      <linearGradient id="inner" x2="0" y2="1"><stop stop-color="#38434a"/><stop offset=".5" stop-color="#262f35"/><stop offset="1" stop-color="#1a2126"/></linearGradient>
      <linearGradient id="steel" x2="0" y2="1"><stop stop-color="#94a2a9"/><stop offset="1" stop-color="#4c585e"/></linearGradient>
      <radialGradient id="lamp" cx=".5" cy="0" r=".9"><stop stop-color="#ffe2a0" stop-opacity=".4"/><stop offset="1" stop-color="#ffe2a0" stop-opacity="0"/></radialGradient></defs>
    <rect width="360" height="${H}" fill="url(#wall)" stroke="none"/><rect y="${H - 12}" width="360" height="12" fill="#14181a" stroke="none"/>
    <rect x="88" y="${top}" width="184" height="${bottom - top}" fill="url(#steel)" stroke-width="3"/><rect x="95" y="${top + 7}" width="170" height="${bottom - top - 14}" fill="url(#inner)"/>
    <path d="M137 ${shelf + 8}V${rackTop}M223 ${shelf + 8}V${rackTop}" stroke="#1d252a" stroke-width="2"/><rect x="95" y="${top + 7}" width="170" height="${y(0.5)}" fill="url(#lamp)" stroke="none"/>
    ${door(false)}${door(true)}
    <path d="M95 ${shelf}h170v9H95z" fill="url(#steel)"/><path d="M96 ${shelf + 11}h168v8H96z" fill="#0c1013" opacity=".5" stroke="none"/>
    <path d="M97 ${shelf + 22}h166" stroke="#b9c2c6" stroke-width="5"/><path d="M97 ${shelf + 22}h166" stroke="#fff" stroke-width="1" opacity=".5"/>
    <g transform="translate(${180 - 85 * k} ${shelf + 26 + 6 * k}) scale(${k})">${uniform(name, done, room / k - 208)}</g>
    <path d="M99 ${rackTop}h162v${rackBottom - rackTop - 2}H99z" fill="#33251a"/><path d="M103 ${rackTop + 4}h154v${rackBottom - rackTop - 10}H103z" fill="#22364a" stroke="#c9a24a" stroke-width="1.500"/>
    <path d="M95 ${rackBottom}h170v8H95z" fill="url(#steel)"/>
    <ellipse cx="180" cy="${ground}" rx="80" ry="5" fill="#000" opacity=".4" stroke="none"/><g transform="translate(180 ${ground - 41}) scale(-.78 .78)">${BOOTS}</g><g transform="translate(180 ${ground - 41}) scale(.78)">${BOOTS}</g>
    <path d="M95 ${ground}h170v${bottom - 7 - ground}H95z" fill="url(#steel)"/>
    <g><path d="M11 ${calY}h72v${calH}H11z" fill="#efe6cd"/><path d="M11 ${calY}h72v17H11z" fill="#4b5f2c"/><text x="47" y="${calY + 12.5}" font-size="10.500" font-weight="800" text-anchor="middle" fill="#fff" stroke="none">전역까지</text>
      <text class="cal-day" x="47" y="${calY + 47}" font-size="${left >= 1000 ? 22 : 26}" font-weight="900" textLength="${left >= 1000 ? 64 : left > 0 ? Math.min(62, 15 * dDay(left).length) : 50}" lengthAdjust="spacingAndGlyphs" text-anchor="middle" fill="#1b2126" stroke="none">${dDay(left)}</text><g stroke="none">${cells}</g>
      <circle cx="47" cy="${calY - 1}" r="4" fill="#c9a24a" stroke-width="1.500"/></g>
    <g><circle cx="47" cy="${ringY}" r="${R + 6}" fill="#161c21"/><circle cx="47" cy="${ringY}" r="${R}" stroke="#39454c" stroke-width="8"/>
      <circle cx="47" cy="${ringY}" r="${R}" stroke="#e8c35a" stroke-width="8" stroke-linecap="butt" stroke-dasharray="${C * ratio} ${C}" transform="rotate(-90 47 ${ringY})"/>
      <text x="47" y="${ringY - 3}" font-size="9" font-weight="700" text-anchor="middle" fill="#cfc8b4" stroke="none">복무율</text><text x="47" y="${ringY + 12}" font-size="15" font-weight="900" text-anchor="middle" fill="#fff" stroke="none">${Math.round(ratio * 100)}%</text></g>
    <g><path d="M284 ${y(0.055)}h58v18h-58z" fill="#c9a24a"/><text x="313" y="${y(0.055) + 13}" font-size="11" font-weight="900" text-anchor="middle" fill="#231a06" stroke="none">나의 훈장</text></g>
    ${vents(24, 46)}${vents(290, 46)}`, 'locker-art')
}

const el = (tag: string, cls: string, text?: string): HTMLElement => {
  const e = document.createElement(tag)
  e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}
const button = (cls: string, text: string, onClick: () => void): HTMLButtonElement => {
  const b = el('button', cls, text) as HTMLButtonElement
  b.type = 'button'
  b.addEventListener('click', onClick)
  return b
}
const art = (id: string, got = true): HTMLElement => {
  const box = el('span', `locker-thing${got ? '' : ' locked'}`)
  if (isMedal(id)) box.append(medalIcon(id, got))
  else if (isItem(id)) box.innerHTML = itemSvg(id)
  return box
}
const nameOf = (id: string): string => (isMedal(id) ? MEDALS[id].name : isItem(id) ? ITEMS[id].name : '')
const has = (id: string): boolean => (isMedal(id) ? hasMedal(getLobbySave(), id) : isItem(id) && ownsItem(getLobbySave(), id))
const tick = (): void => {
  playSfx('sfx_click')
  if (getLobbySave().settings.haptic) void hapticSelection()
}

export function openLocker(): void {
  const root = openStage('mode-locker')
  if (!root) return
  let open: SlotId | null = null // 고르는 판이 열린 자리
  let picked: string | null = null // 판 위쪽에 자세히 보이는 것

  const head = el('header', 'locker-head')
  const stage = el('div', 'locker-stage')
  const sheet = el('section', 'locker-sheet')
  root.append(head, stage, sheet)

  const select = (slot: SlotId | null): void => {
    open = slot
    picked = slot ? lockerOf(getLobbySave())[slot] ?? null : null
    tick()
    paint()
  }

  function paintHead(): void {
    const s = getLobbySave()
    const done = frontsDone(s)
    head.style.setProperty('--edge', RANK_LOOKS[done]!.edge)
    const mark = el('span', 'locker-rank')
    mark.innerHTML = rankSvg(done)
    const who = el('div', 'locker-who')
    who.append(el('strong', '', `${careerRank(s)} ${sanitizeRookieName(s.name)}`), el('span', '', careerTitle(s)))
    head.replaceChildren(mark, who, ...dischargeButton(s), button('mil-btn locker-close', '닫기', () => closePanel()))
  }

  function paintStage(): void {
    const s = getLobbySave()
    const { clientWidth: w, clientHeight: h } = stage
    const k = Math.min(w / 360, h / 520) // 화면 1단위의 px. 넓은 화면에서는 가운데에 둔다
    const H = h / k
    const x0 = (w - 360 * k) / 2
    stage.innerHTML = cabinet(H, sanitizeRookieName(s.name), frontsDone(s), daysLeft(s), servedRatio(s))
    const picture = stage.firstElementChild as SVGElement
    picture.setAttribute('width', String(360 * k))
    picture.setAttribute('height', String(h))
    const placed = lockerOf(s)
    const fresh = freshMedals(s)
    for (const id of SLOT_KEYS) {
      const { kind, name, x, y, w: sw, h: sh } = SLOTS[id]
      const thing = placed[id]
      const b = button(`locker-slot ${kind}${thing ? '' : ' empty'}${open === id ? ' on' : ''}`, '', () => select(id))
      b.dataset.slot = id
      b.setAttribute('aria-label', `${name}: ${thing ? nameOf(thing) : '비어 있음'}`)
      Object.assign(b.style, { left: `${x0 + (x - sw / 2) * k}px`, top: `${y * h - (sh / 2) * k}px`, width: `${sw * k}px`, height: `${sh * k}px` })
      b.append(thing ? art(thing) : el('span', 'locker-plus', '+'))
      if (thing ? fresh.includes(thing as MedalId) : kind === 'medal' && fresh.length > 0) b.append(el('i', 'locker-new', '새'))
      stage.append(b)
    }
    // 고르는 판이 가리는 자리는 관물대를 끌어올려 보이게 한다
    const under = open ? SLOTS[open].y * h + (SLOTS[open].h / 2) * k + 14 - (h - sheet.offsetHeight) : 0
    stage.style.transform = under > 0 ? `translateY(${-under}px)` : ''
  }

  function detail(slot: SlotId): HTMLElement {
    const s = getLobbySave()
    const box = el('div', 'locker-detail')
    if (!picked) {
      box.append(el('p', 'locker-hint', SLOTS[slot].kind === 'medal' ? '걸어 둘 훈장을 고르세요.' : SLOTS[slot].kind === 'photo' ? '붙여 둘 사진을 고르세요.' : '올려 둘 물건을 고르세요.'))
      return box
    }
    const id = picked
    const got = has(id)
    const text = el('div', 'locker-detail-text')
    text.append(el('strong', '', nameOf(id)))
    const actions = el('div', 'locker-actions')
    if (isMedal(id)) {
      text.append(el('p', '', got ? `${MEDALS[id].how}.` : `아직 받지 못했습니다. 받는 법: ${MEDALS[id].how}.`))
      if (got) {
        const day = s.medals![id]!
        text.append(el('p', 'locker-day', `받은 날 ${day > 0 ? dDay(day) : '전역하던 날'} · 호칭 "${MEDALS[id].title}"`))
        const on = s.badge === id
        const b = button(`mil-btn${on ? '' : ' action-go'} locker-badge`, on ? '호칭 떼기' : '호칭으로 달기', () => {
          updateSave(({ badge: _old, ...rest }) => (on ? rest : { ...rest, badge: id }))
          tick()
          paint()
        })
        actions.append(b)
      }
    } else if (isItem(id)) text.append(el('p', '', ITEMS[id].about), ...(got ? [] : [el('p', 'locker-day', howToGet(id))]))
    if (lockerOf(s)[slot] === id) {
      actions.append(button('mil-btn locker-off', '빼기', () => {
        updateSave((x) => place(x, slot, null))
        picked = null
        tick()
        paint()
      }))
    }
    box.append(art(id, got), text, ...(actions.childElementCount ? [actions] : []))
    return box
  }

  function paintSheet(): void {
    sheet.classList.toggle('open', open !== null)
    if (!open) return void sheet.replaceChildren()
    const slot = open
    const s = getLobbySave()
    const { kind, name } = SLOTS[slot]
    const placed = lockerOf(s)
    const fresh = freshMedals(s)
    const all: string[] = kind === 'medal' ? [...MEDAL_KEYS] : ITEM_KEYS.filter((id) => ITEMS[id].kind === kind)
    all.sort((a, b) => Number(has(b)) - Number(has(a)))
    const list = el('div', 'locker-list')
    for (const id of all) {
      const got = has(id)
      const b = button(`locker-pick${got ? '' : ' locked'}`, '', () => {
        if (got && placed[slot] !== id) updateSave((x) => place(x, slot, id))
        if (isMedal(id) && fresh.includes(id)) updateSave((x) => markMedals(x, [id]))
        picked = id
        tick()
        paint()
      })
      b.dataset.id = id
      b.setAttribute('aria-pressed', String(placed[slot] === id))
      b.append(art(id, got), el('span', 'locker-pick-name', nameOf(id)))
      if (fresh.includes(id as MedalId)) b.append(el('i', 'locker-new', '새'))
      list.append(b)
    }
    const bar = el('div', 'locker-sheet-head')
    bar.append(el('strong', '', name), el('span', '', `${all.filter(has).length} / ${all.length}`), button('mil-btn', '완료', () => select(null)))
    const scroll = sheet.querySelector('.locker-list')?.scrollTop ?? 0
    sheet.replaceChildren(bar, detail(slot), list)
    list.scrollTop = scroll
  }

  function paint(): void {
    if (picked && isMedal(picked) && freshMedals(getLobbySave()).includes(picked)) {
      const id = picked
      updateSave((s) => markMedals(s, [id]))
    }
    paintHead()
    paintSheet()
    paintStage()
  }
  stage.addEventListener('click', (e) => {
    if (open && !(e.target as Element).closest('.locker-slot')) select(null)
  })
  // 화면 크기가 바뀌면 다시 그린다. 창을 닫으면 뿌리가 빠지므로 그때 그만 본다
  const watch = new ResizeObserver(() => (root.isConnected ? paintStage() : watch.disconnect()))
  watch.observe(stage)
  paint()
}
