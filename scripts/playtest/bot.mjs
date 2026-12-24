// 자동 플레이 봇: 헤드리스 Chrome으로 여러 판을 빠르게 돌려 승률·패배 양상을 잰다(docs/V2-DESIGN.md §8)
// 사용: node scripts/playtest/bot.mjs <저장소 경로> <vite 포트> <chrome 포트> <chrome 프로필 폴더> <결과.json> <시드 수> <조건.json> <동시 판 수>
// 조건: [{ "name": "숙련", "mode": "smart"|"first", "support": true, "unlocked": ["rifle", ...], "patch": "D.ECONOMY.baseIncome=7;" }]  (D = src/data.ts)
// 선택 필드: "noCommands": true(전술 명령 안 씀), "noCover": true(엄폐물을 세우지 않음), "randomOrders": true(작전 카드 무작위), "cap": {"mg": 2}(카드별 최대 인원, 한 장으로 진급하는 때는 예외), "base": {"mg": 4.4}(카드별 구매 우선순위), "orders": ["ap"](처음부터 가짐), "seedFrom": 97(첫 시드, 기본 1)
// "front": "hill"(그 전선에서 싸운다. 없으면 위병소 "gate"). 저장된 전선은 쓰지 않는다
// "squad": ["rifle", "mg", ...]: unlocked가 8종을 넘으면 데려갈 8종을 꼭 적는다. 적은 목록과 실제 편성이 다르면 그 판은 오류(무효)로 센다
// "level": 3(모든 병과의 레벨. 없으면 1)
// "elite": "commando"(데려갈 정예. 둘째 웨이브부터 보급이 되는 첫 준비 단계에 부른다. 없으면 정예 없이)
// patch는 아래 KEEP 목록의 값만 판마다 되돌린다. 다른 값을 바꾸면 다음 조건으로 샌다. S = src/stages.ts(STAGES의 웨이브와 엄폐물은 되돌린다)
import { start, stop, page } from './cdp.mjs'
import { writeFileSync } from 'node:fs'
const [dir, port, chromePort, profile, out, seedsN, casesFile, workers] = process.argv.slice(2)
import { readFileSync } from 'node:fs'
async function run(o) {
  const D = await import('/src/data.ts'); const { refill } = await import('/src/battle/shop.ts'); const { collectAllies } = await import('/src/battle/units.ts'); const { buyPromotes } = await import('/src/rules.ts')
  const { CARDS, LAYOUT, RANKS, SPECIALTIES } = D
  const s = window.__S, C = LAYOUT.cols, R = LAYOUT.deployRows
  delete s.unlockNext
  // 앞 판의 결과 저장이 늦게 써져 해금·편성이 다음 판으로 새지 않게 매판 다시 정한다. 게임처럼 CARD_KEYS 순서로 두어야 같은 시드에서 상점이 같다
  const { squadPool } = await import('/src/squad.ts')
  const list = o.unlocked ?? (await import('/src/save.ts')).defaultSave().unlocked
  if (o.unlocked) s.unlockNext = () => {} // 카드 목록을 정한 조건에는 5웨이브 해금이 새 카드를 섞지 않는다
  s.unlocked = D.CARD_KEYS.filter((k) => list.includes(k)); s.squad = squadPool(s.unlocked, o.squad)
  const want = o.squad ?? list, lost = want.filter((k) => !s.squad.includes(k)), extra = s.squad.filter((k) => !want.includes(k))
  if (lost.length || extra.length) throw new Error(`편성이 조건과 다르다(최대 ${D.SQUAD.size}종, squad로 고른다). 빠짐: ${lost} / 더해짐: ${extra}`)
  s.sv.unlocked = s.unlocked; s.sv.squad = s.squad; s.pool = s.squad; refill(s.store, s.pool); s.syncShop()
  let rs = o.seed * 7 + 1; const rnd = () => { rs = (rs * 1103515245 + 12345) & 0x7fffffff; return rs / 0x7fffffff }
  const SPEC = { rifle: 'A', sniper: 'B', blower: 'A', cook: 'A', miner: 'A', chem: 'A', medic: 'A', mortar: 'A', antitank: 'A', signal: 'A', mg: 'A', engineer: 'A' }
  const pick = () => {
    let g = 0
    while (s.selecting && g++ < 40) {
      const u = s.selectionUnit; const want = o.mode === 'smart' ? SPEC[u.card] : rnd() < 0.5 ? 'A' : 'B'
      const btns = [...document.querySelectorAll('.specialty-option')]
      if (!btns.length) throw new Error('특기 버튼 없음')
      btns[want === 'A' ? 0 : 1].click()
    }
  }
  const units = () => s.board.units()
  const left = () => s.lineUsed.filter((u) => !u).length // 남은 저지선(T-136: 위병소 HP 대신)
  const merges = () => { for (;;) { const us = units(); let did = false
    for (let a = 0; a < us.length && !did; a++) for (let b = a + 1; b < us.length && !did; b++) {
      const x = us[a], y = us[b]
      if (x.unit.card !== y.unit.card || x.unit.rank >= RANKS.max || y.unit.rank >= RANKS.max) continue // 계급이 달라도 겹친다(T-136)
      const [k, g] = x.zone === 'deploy' || y.zone !== 'deploy' ? [x, y] : [y, x]
      s.board.stack(k.zone, k.i, { zone: g.zone, i: g.i }); pick(); did = true }
    if (!did) return } }
  const colOrder = [2, 1, 3, 0, 4]
  const rowsFor = (c) => c === 'commando' ? [1, 0, 2] : c === 'shingung' ? [1, 2, 0] : c === 'k9' ? [2, 1, 0] : c === 'ugv' ? [0, 1, 2] : o.mode !== 'smart' ? [2, 1, 0] : c === 'blower' ? [0, 1, 2] : ['rifle', 'antitank', 'miner', 'chem', 'mg', 'engineer'].includes(c) ? [1, 0, 2] : [2, 1, 0]
  const place = () => { for (const b of units().filter((u) => u.zone === 'bench')) { let done = false
    for (const r of rowsFor(b.unit.card)) { for (const c of (o.mode === 'smart' ? colOrder : [0, 1, 2, 3, 4])) { const i = r * C + c
      if (units().some((u) => u.zone === 'deploy' && u.i === i)) continue
      s.board.move({ zone: 'bench', i: b.i }, { zone: 'deploy', i }); done = true; break } if (done) break } } }
  const count = (c) => units().filter((u) => u.unit.card === c).length
  const score = (c) => { // 똑똑한 봇: 역할을 섞고 합성 가능한 카드를 우선
    if (o.mode !== 'smart') return -CARDS[c].cost
    const base = { rifle: 5, sniper: 6, blower: 5, cook: 4.5, mortar: 6, antitank: 5.8, medic: 2.5, signal: 3, miner: 2, chem: 2, mg: 4.9, engineer: 4.5, ...o.base }[c]
    const cap = { cook: 2, medic: 1, signal: 1, chem: 1, miner: 1, engineer: 1, ...o.cap }[c]
    const up = buyPromotes(c, units()) !== null, stack = units().some((u) => u.unit.card === c && u.unit.rank < RANKS.max) // 한 장이면 진급하는가, 겹칠 곳이 있는가
    if (cap && count(c) >= cap && !up) return -99 // 정원이 찬 보직은 바로 진급할 때만 더 산다(상병까지)
    return base + (up ? 2 : stack ? 1 : 0) - count(c) * 0.3 }
  const buyAll = () => { let any = false; for (let g = 0; g < 40; g++) { let best = -1
    s.store.offers.forEach((c, i) => { if (c && CARDS[c].cost <= spare() && score(c) > -50 && (best < 0 || score(c) > score(s.store.offers[best]))) best = i })
    if (best < 0) return any
    const before = s.supply; s.buy(best); pick(); if (s.supply === before) return any; any = true; merges(); place() } return any }
  const smart = o.mode === 'smart'
  const RANK = ['promote', 'kit', 'plates', 'doctrine', 'rapid', 'fortify', 'ap', 'trench', 'he', 'crit', 'liaison', 'hq', 'convoy', 'tower', 'grenades', 'wire', 'minefield']
  s.showOrders = () => {} // 선택창을 띄우지 않는다. 화면 구현이 먼저 골라 버리면 봇의 선택이 무시된다
  const orders = () => {
    const offers = s.orderOffers ?? []; if (!offers.length || offers.done) return
    const want = smart && !o.randomOrders ? [...offers].sort((a, b) => RANK.indexOf(a) - RANK.indexOf(b))[0] : offers[Math.floor(rnd() * offers.length)]
    if (s.ordering) s.pickOrder(want)
    offers.done = true; pick() }
  const covers = () => { // 숙련 봇은 아군이 선 열의 맨 앞칸에 모래주머니를 둔다
    if (!smart || o.noCover) return
    const front = {}; for (const d of s.board.deployed()) front[d.col] = Math.min(front[d.col] ?? 9, d.row)
    for (const c of colOrder) { if (front[c] === undefined || spare() < 2) continue
      const have = s.covers.list.some((k) => k.kind === 'sandbag' && k.col === c && k.row <= front[c] && front[c] - k.row <= 1 && k.hp > 0)
      if (!have) s.build(c, front[c]) } }
  const sidestep = () => { // 숙련 봇은 정찰 보고에서 전차가 오는 열을 보고 총 쏘는 병사를 옆 열로 옮긴다(정면은 총알이 튕긴다)
    const bad = new Set(s.plan.filter((ev) => ev.type === 'tank').map((ev) => ev.col)); if (!smart || !bad.size) return
    for (const d of units().filter((u) => u.zone === 'deploy' && ['rifle', 'mg', 'sniper'].includes(u.unit.card) && bad.has(u.i % C))) {
      const r = Math.floor(d.i / C), c = d.i % C
      const to = [0, 1, 2, 3, 4].filter((k) => !bad.has(k) && !units().some((u) => u.zone === 'deploy' && u.i === r * C + k)).sort((a, b) => Math.abs(a - c) - Math.abs(b - c))[0]
      if (to !== undefined) s.board.move({ zone: 'deploy', i: d.i }, { zone: 'deploy', i: r * C + to }) } }
  const command = () => { // 전투 중 조작. 사람처럼 0.5초에 한 번만 판단한다
    if (o.noCommands || s.phase !== 'fight' || steps % 5) return
    if (!smart) { // 초행자: 평균 5초에 한 번, 켜져 있는 버튼 아무거나 누른다
      if (rnd() > 0.1 || !s.enemies.length) return
      const e = s.enemies[Math.floor(rnd() * s.enemies.length)], k = Math.floor(rnd() * 4)
      if (k === 0) s.focusEnemy(e); else if (k === 1) s.takeCover(); else if (k === 2) s.throwGrenade(e.col, e.y); else if (s.support > 0 && s.picking <= 0) { s.fireSupport(); s.pickColumn(e.col) }
      return }
    const live = s.enemies.filter((e) => e.hp > 0 && !e.gone)
    const aims = live.filter((e) => e.aim)
    const threat = aims.find((e) => e.type === 'rpg') ?? aims.find((e) => e.type === 'drone') ?? aims[0] // 예고가 뜬 적을 찍어 끊는다
    const sneak = live.find((e) => e.hidden && e.y >= 1) // 숨은 침투조의 윤곽을 누른다. 집중 사격이 준비되지 않았어도 드러난다
    if (threat && s.focusCd <= 0) s.focusEnemy(threat); else if (sneak) s.focusEnemy(sneak)
    let best = null, n = 0
    for (const e of live) { const k = live.filter((x) => Math.hypot(x.col - e.col, x.y - e.y) <= 1.3).reduce((m, x) => m + (x.type === 'rpg' ? 2 : 1), 0); if (k > n) { n = k; best = e } }
    if (best && n >= 4) { const before = s.command; s.throwGrenade(best.col, best.y); if (s.command < before) return }
    if (aims.length >= 2 && s.rockets.length + aims.filter((e) => e.type === 'rpg').length >= 2) s.takeCover() }
  let called // 정예를 부른 웨이브
  const spare = () => s.supply - (o.elite && !called && s.wave > 1 ? Math.max(0, CARDS[o.elite].cost - D.ECONOMY.baseIncome - D.ECONOMY.earlyBonus) : 0) // 첫 웨이브에는 다 쓰고, 둘째부터는 다음 준비 단계에 정예를 부를 몫을 남긴다
  const callElite = () => { // 사람처럼 첫 웨이브는 병사로 막고, 그 뒤 살 수 있게 되는 첫 준비 단계에 부른다. 등장 장면은 시간을 흘려 끝낸다
    if (!o.elite || !s.elite || s.wave < 2 || s.supply < CARDS[o.elite].cost) return
    called = s.wave
    s.callElite(); for (let k = 0; k < 50 && s.entering > 0; k++) s.update(0, 100)
    if (!units().some((u) => u.unit.card === o.elite)) throw new Error('정예가 나오지 않음'); place() }
  const prep = () => {
    orders()
    if (o.ads && s.store.supplyAdsLeft > 0) s.adSupply()
    callElite()
    if (s.wave > 1) covers() // 카드를 사기 전에 무너진 엄폐부터 다시 세운다
    for (let k = 0; k < 20; k++) { const bought = buyAll(); merges(); place(); merges(); if (!bought) { if (o.mode === 'smart' && spare() >= 3 && k < 12) { s.reroll(); continue } break } }
    sidestep()
    covers()
    for (let r = 0; r < LAYOUT.mineRows; r++) for (const c of colOrder) if (s.board.tokens() > 0) s.board.bury(c, r)
    s.go() }
  // 제압 횟수, 예고 시작, 아군이 엄폐 뒤에 있던 비율 / 폭약 설치 시작·폭발, 거치 시작·완료, 아군이 늦춰진 초(10분의 1), 부서진 모래주머니, 새 적을 쓰러뜨린 수, 빨라진 적의 비율 / 수리량, 다시 세운 수
  const seen = { supp: 0, aim: 0, ally: 0, cov: 0, plant: 0, boom: 0, setup: 0, lane: 0, pin: 0, broke: 0, killed: {}, foe: 0, fast: 0, fix: 0, rebuilt: 0, shield: 0 }
  // 로켓병·지정사수의 조준: start 시작, fired 쏨, counter 저지, stop 제압·기절·밀림, died 쓰러짐, gone 표적이 사라짐, lost 표적이 멀쩡한데 스스로 놓침(flick: 그중 0.12초 안), burst 한 명이 30초에 시작한 최대 횟수
  const AIMERS = ['rpg', 'marksman'], aims = { start: 0, fired: 0, counter: 0, stop: 0, died: 0, gone: 0, lost: 0, flick: 0, burst: 0 }
  const endAim = (e, why) => { aims[why]++; if (why === 'lost' && s.clock - e.__from <= 0.12) aims.flick++; e.__from = undefined }
  const trackAims = (list) => { const live = new Set(collectAllies(s.board).filter((a) => a.combat.alive).map((a) => a.unit))
    for (const e of list) { if (!AIMERS.includes(e.type)) continue
      if (e.__from !== undefined && !e.aim) endAim(e, e.hp <= 0 || e.gone ? 'died' : e.supp.left > 0 || e.stun > 0 || e.knockLeft > 0 ? 'stop' : e.target ? 'fired' : live.has(e.__at) ? 'lost' : 'gone')
      if (e.aim && e.__from === undefined) { aims.start++; e.__from = s.clock; e.__starts = [...(e.__starts ?? []).filter((t) => s.clock - t <= 30), s.clock]; aims.burst = Math.max(aims.burst, e.__starts.length) }
      e.__at = e.target } }
  let bags = new Map()
  const waves = []; let cur = null, steps = 0, revived = 0
  while (!s.result && steps < 30000) {
    if (s.selecting) { pick(); continue }
    if (s.ordering) { orders(); continue }
    { const held = s.phase === 'fight' ? s.enemies.filter((e) => AIMERS.includes(e.type) && e.aim) : []; command(); for (const e of held) if (!e.aim) endAim(e, 'counter') } // 명령이 끊은 조준 = 저지
    if (s.modal) { const btn = [...document.querySelectorAll('.ui-modal-backdrop:not(.hidden) .modal-actions button')]
      if (o.ads && !revived) { revived = 1; s.revive(); document.querySelectorAll('.ui-modal-backdrop:not(.hidden)').forEach((e) => e.classList.add('hidden')); continue }
      btn[1].click(); continue }
    if (s.phase === 'prep') { if (cur) waves.push(cur); bags = new Map() /* 웨이브 사이 복구는 세지 않는다 */; prep(); cur = { w: s.wave, left0: left(), units: s.board.deployed().length, sec: 0 }; continue }
    if (o.support && s.phase === 'fight' && s.support > 0 && s.picking <= 0) { // 웨이브마다 K9 포격(T-136): 열 하나에 적이 쌓이면 쏘고, 더 모을 수 없거나 마지막 웨이브면 덜 쌓여도 쏜다. 장갑차가 나올 웨이브면 나올 때까지 아껴 장갑차 열에 쏜다
      const by = [0, 0, 0, 0, 0]; for (const e of s.enemies) if (e.hp > 0) by[e.col] += e.type === 'boss' || e.type === 'tank' ? 4 : 1
      const heavy = (t) => t === 'boss' || t === 'tank', boss = s.enemies.find((e) => heavy(e.type) && e.hp > 0 && !e.gone) ?? s.enemies.find((e) => e.type === 'post' && e.hp > 0) /* 적 초소도 포격으로 부순다 */, hold = !boss && s.plan.slice(s.nextIdx).some((ev) => heavy(ev.type)), c = boss ? boss.col : by.indexOf(Math.max(...by)); if (!hold && by[c] >= (s.supportBase >= D.SUPPORT.max || s.wave === 10 ? 3 : 4)) { s.fireSupport(); s.pickColumn(c) } }
    const pre = s.phase === 'fight' ? s.enemies.filter((e) => e.hp > 0 && !e.gone).map((e) => [e, e.hp]) : []; s.update(0, 100); steps++; if (pre.length) trackAims([...new Set([...pre.map(([e]) => e), ...s.enemies])]); if (cur) for (const [e] of pre) if (e.gone && e.hp > 0) { cur.leak ??= {}; cur.leak[e.type] = (cur.leak[e.type] ?? 0) + 1; if (e.type === 'boss') (cur.boss ??= []).push([+e.y.toFixed(1), +(e.hp / e.maxHp).toFixed(2), +s.clock.toFixed(1)]) /* 장갑차가 나간 자리·남은 HP 비율·시각 */; if (e.y >= D.GRID.lineY) { cur.reach ??= {}; cur.reach[e.type] = (cur.reach[e.type] ?? 0) + 1 } }
    if (s.phase === 'fight') { cur.sec = +s.clock.toFixed(1); cur.left = left(); { const A = collectAllies(s.board); const n = A.length, al = A.filter((x) => x.combat.alive).length; if (n) { cur.n = n; cur.alive = al; if (cur.half === undefined && al <= n / 2) cur.half = +s.clock.toFixed(1); if (cur.wipe === undefined && al === 0) cur.wipe = +s.clock.toFixed(1) } cur.foes = s.enemies.filter((e) => e.hp > 0 && !e.gone).length } cur.lines = s.lineUsed.filter(Boolean).length }
    if (s.phase === 'fight') { for (const e of s.enemies) { if (e.supp.left > 0 && !e.__sup) { seen.supp++; if (e.type === 'shield') seen.shield++ } e.__sup = e.supp.left > 0; if (e.aim && !e.__aim) { seen.aim++; if (e.type === 'sapper') seen.plant++; if (e.type === 'mgteam') seen.setup++ } e.__aim = !!e.aim
        if (e.planted && !e.__boom) { e.__boom = true; seen.boom++ } if (e.lane != null && e.__lane == null) seen.lane++; e.__lane = e.lane
        seen.foe++; if (e.view.getData('hasteMark')?.visible) seen.fast++ }
      for (const [e] of pre) if (e.hp <= 0 && ['mgteam', 'sapper', 'commander'].includes(e.type)) seen.killed[e.type] = (seen.killed[e.type] ?? 0) + 1
      for (const a of collectAllies(s.board)) if (a.combat.alive && a.combat.pinned > 0) seen.pin++
      { const now = new Map(s.covers.list.filter((c) => c.kind === 'sandbag').map((c) => [c, c.hp])); for (const [c, hp] of now) { const was = bags.get(c); if (was > 0 && hp <= 0) seen.broke++; if (was <= 0 && hp > 0) seen.rebuilt++; else if (was > 0 && hp > was) seen.fix += hp - was } bags = now }
      if (steps % 10 === 0) for (const a of collectAllies(s.board)) if (a.combat.alive) { seen.ally++; if (s.covers.list.some((c) => c.kind === 'sandbag' && c.hp > 0 && c.col === a.col && a.y > c.y && a.y - c.y <= 1.51)) seen.cov++ } }
    if (steps % 200 === 0) for (const ch of [...s.children.list]) if (ch.type === 'Container' && !ch.getData('slot') && !s.enemies.some((e) => e.view === ch) && ch.getData('base')) ch.destroy()
    if (s.phase === 'fight' && s.clock - (s.surgeAt ?? 0) > 240) /* 총공세는 파도마다 잰다 */ return { result: 'stall', wave: s.wave, sec: s.wallSec, waves, seed: o.seed }
  }
  if (cur) waves.push(cur)
  const buys = {}, cmds = {}; for (const e of s.runEvents) { if (e.e === 'card_buy') buys[e.card] = (buys[e.card] ?? 0) + 1; if (e.e === 'command') cmds[e.kind] = (cmds[e.kind] ?? 0) + 1 }
  const team = s.board.units().map((u) => `${u.unit.card}${u.unit.rank}`).sort()
  return { result: s.result, wave: s.wave, sec: Math.round(s.wallSec), kills: s.kills, left: left(), revived, seen, aims, buys, cmds, orders: s.orders, team, waves, seed: o.seed, called }
}

const CASES = JSON.parse(readFileSync(casesFile, 'utf8'))
await start({ dir, port: +port, chromePort: +chromePort, profile })
const jobs = CASES.flatMap((c, ci) => Array.from({ length: +seedsN }, (_, i) => ({ ci, seed: (c.seedFrom ?? 1) + i }))); const res = CASES.map(() => [])
// 페이지를 재사용한다: 저장소를 비우고 시드를 바꿔 씬만 다시 시작. 수치 변경(patch)은 판마다 원래 값으로 되돌린 뒤 적용
const reset = async (o) => { const D = await import('/src/data.ts'); const dbg = (await import('/src/debug.ts')).debug
  const S = await import('/src/stages.ts')
  const KEEP = ['ECONOMY', 'ENEMY_COMBAT', 'ENEMIES', 'CARDS', 'COVER', 'AIM', 'ROCKET', 'SUPPRESS', 'DOWN', 'COMMAND', 'SUPPORT', 'BATTLE', 'GAS', 'PIN', 'SAPPER', 'COMMANDER', 'MG', 'ENGINEER', 'BRANCH_FX', 'SPECIALTIES', 'RANKS', 'NEW_CARDS', 'REWARD', 'ABILITY', 'MINES', 'AIR', 'HIDE', 'LOB', 'TANK', 'ELITE', 'POST', 'SURGE', 'ADVANCE']
  window.__O ??= JSON.stringify(Object.fromEntries(KEEP.map((k) => [k, D[k]])))
  const back = (to, from) => { for (const k in from) if (from[k] && typeof from[k] === 'object' && !Array.isArray(from[k])) back(to[k], from[k]); else to[k] = from[k] }
  back(D, JSON.parse(window.__O))
  window.__W ??= JSON.stringify(S.STAGES); JSON.parse(window.__W).forEach((st, i) => { S.STAGES[i].lanes = st.lanes; st.waves.forEach((w, k) => Object.assign(S.STAGES[i].waves[k], w)); st.surges?.forEach((w, k) => Object.assign(S.STAGES[i].surges[k], w)); S.STAGES[i].rubble.splice(0, 99, ...st.rubble) })
  dbg.orders = o.orders
  dbg.elite = o.elite ?? 'none' // 저장된 정예를 쓰지 않는다
  dbg.level = o.level // 없으면 저장된 레벨(매판 저장을 비우므로 1)
  dbg.front = o.front ?? 'gate' // 이긴 판의 저장이 다음 판의 전선을 바꾸지 않게 매판 정한다
  if (o.patch) new Function('D', 'S', o.patch)(D, S)
  localStorage.clear(); const s = window.__S; window.__N = (window.__N ?? 0) + 1; dbg.seed = o.seed * 100003 - window.__N * D.RUN.reseedStep; /* 씬이 재시작 횟수만큼 시드를 옮기므로 되돌린다: 같은 시드면 어느 페이지에서든 같은 판이다 */ s.ready = false; s.scene.resume(); s.scene.restart()
  for (let k = 0; k < 4000; k++) { await new Promise((r) => setTimeout(r, 10)); if (s.ready && !s.result && s.board) break }
  if (!s.ready) throw new Error('재시작 실패 ' + JSON.stringify({ status: s.scene.settings.status, paused: s.paused, result: s.result, hidden: document.hidden, frame: s.game.loop.frame })); s.game.scene.pause('battle') }
await Promise.all(Array.from({ length: +workers }, async () => { let p
  while (jobs.length) { const j = jobs.shift(); const o = { ...CASES[j.ci], seed: j.seed }
    try { p ??= await page({ port, chromePort, path: '/?scene=battle&fx=low&coach=0', w: 360, h: 780 }); await p.ev(`await (${reset.toString()})(${JSON.stringify(o)})`)
      const r = await p.ev(`return await (${run.toString()})(${JSON.stringify(o)})`); if (p.errors.length) r.errors = p.errors.splice(0, 3); res[j.ci].push(r) }
    catch (e) { res[j.ci].push({ result: 'error', wave: 0, seed: j.seed, err: [String(e).slice(0, 300), ...(p?.errors ?? []).slice(0, 2)].join(' | ') }); await p?.close(); p = undefined } }
  await p?.close() }))
const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1]
CASES.forEach((c, i) => { const bad = res[i].filter((r) => r.result === 'error'), rs = res[i].filter((r) => r.result !== 'error'); { const L = rs.filter((r) => r.waves?.length && r.result !== 'win').map((r) => r.waves[r.waves.length - 1]); const q = (k) => med(L.map((l) => l[k]).filter((v) => v !== undefined)); if (L.length) console.log(`   패배 웨이브: 아군 ${q('n')}명 중 끝에 ${q('alive')}명 생존, 절반 쓰러진 시각 ${q('half')}초(${L.filter((l) => l.half !== undefined).length}/${L.length}판), 전멸 ${q('wipe')}초(${L.filter((l) => l.wipe !== undefined).length}/${L.length}판), 끝 ${q('sec')}초, 남은 적 ${q('foes')}, 돌파 ${JSON.stringify(L.reduce((m, l) => { for (const k in l.leak ?? {}) m[k] = (m[k] ?? 0) + l.leak[k]; return m }, {}))}`) } const d = {}; for (const r of rs) d[r.wave] = (d[r.wave] ?? 0) + 1; const er = bad[0] ?? rs.find((r) => r.errors)
  console.log(`${c.name}: 승리 ${rs.filter((r) => r.result === 'win').length}/${rs.length}, 중앙 ${med(rs.map((r) => r.wave))}웨이브 ${JSON.stringify(d)}, 전투 ${(med(rs.map((r) => r.sec ?? 0)) / 60).toFixed(1)}분, 교착 ${rs.filter((r) => r.result === 'stall').length}, 명령/판 ${JSON.stringify(Object.fromEntries(['focus', 'cover', 'grenade', 'build'].map((k) => [k, +(rs.reduce((m, r) => m + (r.cmds?.[k] ?? 0), 0) / rs.length).toFixed(1)])))}${bad.length ? `, 무효 ${bad.length}판` : ''}${er ? ', 오류 ' + (er.err ?? er.errors[0]) : ''}`) })
CASES.forEach((c, i) => { const rs = res[i].filter((r) => r.seen); if (!rs.length) return; const avg = (f) => +(rs.reduce((m, r) => m + (f(r) ?? 0), 0) / rs.length).toFixed(1)
  const sum = (k) => { const m = {}; for (const r of rs) for (const x in r[k]) m[x] = (m[x] ?? 0) + r[k][x]; return JSON.stringify(m) }
  console.log(`   [${c.name}] 판당: 폭약 설치 ${avg((r) => r.seen.plant)}·폭발 ${avg((r) => r.seen.boom)}, 거치 시작 ${avg((r) => r.seen.setup)}·완료 ${avg((r) => r.seen.lane)}, 묶인 초 ${avg((r) => r.seen.pin / 10)}, 부서진 모래주머니 ${avg((r) => r.seen.broke)}, 처치 기관총조 ${avg((r) => r.seen.killed.mgteam)}·폭파조 ${avg((r) => r.seen.killed.sapper)}·지휘관 ${avg((r) => r.seen.killed.commander)}, 빨라진 적 ${avg((r) => (100 * r.seen.fast) / Math.max(1, r.seen.foe))}%, 제압 ${avg((r) => r.seen.supp)} (방패병 ${avg((r) => r.seen.shield)}), 수리 ${avg((r) => r.seen.fix)}·재건 ${avg((r) => r.seen.rebuilt)}, 평균 웨이브 ${avg((r) => r.wave)}, 구매 합 ${sum('buys')}`) })
CASES.forEach((c, i) => { const rs = res[i].filter((r) => r.aims); if (rs.length) console.log(`   [${c.name}] 조준/판(로켓병·지정사수): ${Object.keys(rs[0].aims).filter((k) => k !== 'burst').map((k) => `${k} ${(rs.reduce((m, r) => m + r.aims[k], 0) / rs.length).toFixed(1)}`).join(', ')}, 한 명 30초 최대 ${Math.max(...rs.map((r) => r.aims.burst))}`) })
// §6.6 목표 지표: 병장이 나온 판, 10웨이브에 간 판 중 장갑차가 방어선에 직접 닿은 판(닿음)과 저지선에 쓸려 나간 것까지 센 판(빠짐)
CASES.forEach((c, i) => { const rs = res[i].filter((r) => r.waves), last = rs.filter((r) => r.wave === 10), hit = (k) => last.filter((r) => r.waves.some((w) => w.w === 10 && w[k]?.boss)).length
  if (rs.length) console.log(`   [${c.name}] 병장이 나온 판 ${rs.filter((r) => r.team?.some((t) => t.endsWith('4'))).length}/${rs.length}, 10웨이브 장갑차 닿음 ${hit('reach')}/${last.length}·빠짐 ${hit('leak')}/${last.length}, 이긴 판이 쓴 저지선 ${JSON.stringify(rs.filter((r) => r.result === 'win').reduce((m, r) => { const n = Math.max(0, ...r.waves.map((w) => w.lines ?? 0)); m[n] = (m[n] ?? 0) + 1; return m }, {}))}`) })
writeFileSync(out, JSON.stringify(CASES.map((c, i) => ({ ...c, runs: res[i] })), null, 1)); stop(); setTimeout(() => process.exit(0), 200)
