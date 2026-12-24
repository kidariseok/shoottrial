// 처음 들어온 사람의 길을 실제 버튼으로 지나간다(docs/V2-DESIGN.md §6.7). 어긋나면 0이 아닌 값으로 끝난다
// 사용: node scripts/playtest/first-run.mjs [--port 5188] [--chrome 9188] [--size 390x844] [--shots docs/shots/T-138-] [--only 완주,권유]
// 길마다 새 브라우저 저장으로 시작하고, 상관없는 길끼리는 동시에 돈다. 저장을 미리 넣는 길은 옛 저장(폰과 같은 모양, 가짜 이름)을 쓴다
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { page, sleep, start, stop } from './cdp.mjs'

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1] }
const port = Number(arg('port', 5188)), chromePort = Number(arg('chrome', 9188)), shots = arg('shots', null)
const [w, h] = arg('size', '390x844').split('x').map(Number)
const only = arg('only', null)?.split(',')
const t0 = Date.now()

const KEY = 'd2_save_v1'
const OLD = {
  v: 1, name: '시험병', firstRun: false, bestWave: 7, runs: 1,
  unlocked: ['rifle', 'sniper', 'blower', 'cook', 'miner', 'chem', 'medic', 'mortar', 'antitank', 'signal', 'mg', 'engineer'],
  squad: ['rifle', 'sniper', 'blower', 'cook', 'miner', 'chem', 'medic', 'mg'],
  settings: { bgm: true, sfx: true, haptic: true, dmgNumbers: true },
}

const GRAB = `const u=performance.getEntriesByType('resource').map(e=>e.name).find(n=>n.includes('/src/main.ts'))||'/src/main.ts';const G=(await import(u)).game;window.__G=G;const S=G.scene.getScene('battle');`
const VIS = `const vis=(q)=>[...document.querySelectorAll(q)].find((e)=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('.hidden')});`

async function walker(name) {
  const p = await page({ port, chromePort, path: '/?scene=lobby&seed=7', w, h, waitBattle: false })
  const log = []
  const fail = (m) => { throw new Error(`[${name}] ${m}\n   지나온 길: ${log.join(' → ') || '없음'}`) }
  const get = (expr) => p.ev(`${GRAB}${VIS}return (${expr})`)
  const until = async (what, expr, ms = 8000) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(60)) if (await get(expr).catch(() => false)) return void log.push(what)
    fail(`"${what}"이(가) ${ms / 1000}초 안에 나오지 않았다`)
  }
  const seen = (q) => get(`!!vis(${JSON.stringify(q)})`)
  const text = (q) => get(`vis(${JSON.stringify(q)})?.textContent??''`)
  // 화면에서 그 자리를 실제로 누를 수 있는지(다른 것에 가리지 않았는지)까지 본다
  const click = async (q, what = q) => {
    const at = await get(`(()=>{const e=vis(${JSON.stringify(q)});if(!e)return null;const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;const top=document.elementFromPoint(x,y);return {x,y,ok:e===top||e.contains(top),by:top?.className}})()`)
    if (!at) fail(`누를 "${what}"이(가) 없다`)
    if (!at.ok) fail(`"${what}"이(가) 다른 것(${at.by})에 가려 있다`)
    await p.tap(at.x, at.y)
  }
  // 캔버스 안 월드 좌표 -> 화면 좌표(카메라가 올라간 만큼 뺀다)
  const canvas = (wx, wy, scene = 'battle') => get(`(()=>{const r=G.canvas.getBoundingClientRect(),c=G.scene.getScene('${scene}').cameras.main;return {x:r.left+(${wx})*r.width/G.scale.width,y:r.top+((${wy})-c.scrollY)*r.height/G.scale.height}})()`)
  const drag = async (a, b) => {
    const m = (type, q) => p.send('Input.dispatchMouseEvent', { type, x: q.x, y: q.y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 })
    await p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...a })
    await m('mousePressed', a)
    for (let k = 1; k <= 6; k++) { await m('mouseMoved', { x: a.x + (b.x - a.x) * k / 6, y: a.y + (b.y - a.y) * k / 6 }); await sleep(25) }
    await m('mouseReleased', b)
  }
  const saved = () => get(`JSON.parse(localStorage.getItem('${KEY}')??'null')`)
  const shot = async (id) => { if (shots) await p.shot(`${shots}${id}.png`) }
  const deployTap = async () => {
    const at = await canvas('G.scale.width-110', `G.scale.height-(Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sa-bottom'))||0)*720/innerWidth-56`, 'walk')
    await sleep(250)
    await p.tap(at.x, at.y)
  }
  return { p, name, log, fail, get, until, seen, text, click, canvas, drag, saved, shot, deployTap }
}

const LOBBY = `G.scene.isActive('walk')&&!G.scene.isActive('battle')`
const TRAINING = `G.scene.isActive('battle')&&S.ready&&S.training&&!!vis('.ui-training-skip')`
const FIGHT = `G.scene.isActive('battle')&&S.ready&&!S.training`
const step = (id) => `S.training&&S.trainingId==='${id}'&&!!vis('.ui-coach')`

async function toBriefing(t) {
  await t.until('시작 화면', `!!vis('.web-start')`)
  await t.click('.web-start', '게임 시작')
  await t.until('이름 화면', `!!vis('.first-run-confirm-btn')`)
  await t.click('.first-run-confirm-btn', '이름 확인')
  await t.until('브리핑 1', `!!vis('.briefing-stage.cut-1')`)
}

// 훈련의 단계마다 시키는 대로 한다
async function doTraining(t) {
  const unit = async (zone, k = 0) => t.get(`(()=>{const c=S.children.list.filter(o=>o.getData&&o.getData('slot')?.unit&&o.getData('slot').zone==='${zone}')[${k}];return c&&{x:c.x,y:c.y}})()`)
  const at = async (q) => t.canvas(q.x, q.y)
  const cell = async (col, y) => { const q = await t.get(`S.board.toScreen(${col},${y})`); return at(q) }
  const say = async (n, id, more = '') => {
    await t.until(`훈련 ${n} ${id}`, step(id) + more, 15000)
    if (!(await t.seen('.ui-training-skip'))) t.fail(`${n}단계에 "건너뛰기"가 없다`)
    await sleep(350)
    await t.shot(`step${String(n).padStart(2, '0')}-${id}`)
  }
  await say(1, 'buy')
  await t.click('.shop-btn-go', '전투 투입(아직 눌러도 안 됨)')
  if (await t.get(`S.phase!=='prep'`)) t.fail('사기 단계에서 전투가 시작됐다')
  await t.click('.shop-card[data-card="rifle"] .shop-card-portrait', '소총수 카드')
  await say(2, 'place')
  await t.drag(await at(await unit('bench')), await cell(1, 4.5))
  await say(3, 'again')
  await t.click('.shop-card[data-card="rifle"] .shop-card-portrait', '소총수 카드')
  await say(3, 'merge')
  await sleep(200)
  await t.drag(await at(await unit('bench')), await at(await unit('deploy')))
  await t.until('특기 선택', `!!vis('.specialty-option')`)
  await t.click('.specialty-option', '특기')
  await say(4, 'go')
  await t.click('.shop-btn-go', '전투 투입')
  await say(5, 'counter')
  const foe = await t.get(`(()=>{const e=S.enemies.find(e=>e.aim);return {x:e.view.x,y:e.view.y}})()`)
  { const q = await at(foe); await t.p.tap(q.x, q.y) }
  await say(6, 'cover')
  await t.click('.cmd-btn:nth-child(1)', '전원 엄폐')
  await say(7, 'grenade')
  await t.click('.cmd-btn:nth-child(2)', '수류탄')
  await t.until('던질 곳 고르기', `S.aiming==='grenade'`)
  { const q = await cell(2, 1.8); await t.p.tap(q.x, q.y) }
  await say(8, 'support')
  await t.click('.cmd-btn:nth-child(3)', 'K9 포격')
  await t.until('열 고르기', `S.picking>0`)
  { const q = await cell(2, 2); await t.p.tap(q.x, q.y) }
  await say(9, 'line', `&&!!vis('.coach-confirm')`)
  if (await t.get(`S.lineUsed.filter(Boolean).length!==1`)) t.fail('저지선이 한 칸만 터져야 한다')
  await t.click('.coach-confirm', '저지선 확인')
  await say(10, 'down', `&&!!vis('.coach-confirm')`)
  await t.click('.coach-confirm', '부상 확인')
  await t.until('훈련 끝 화면', `!!vis('.training-end-btn')`)
  await t.shot('end')
  await t.click('.training-end-btn', '생활관으로')
}

const PATHS = {
  // 새 저장: 훈련을 끝까지 하고 첫 전투로. 말풍선은 없고 소개는 병사마다 한 번
  async 완주(t) {
    await toBriefing(t)
    for (let k = 2; k <= 4; k++) {
      await t.click('.briefing-tap-hint', '다음 장면')
      await t.until(`브리핑 ${k}`, `!!vis('.briefing-stage.cut-${k}')`)
    }
    await t.click('.briefing-tap-hint', '브리핑 끝')
    await t.until('훈련 시작', TRAINING)
    const before = await t.saved()
    await doTraining(t)
    await t.until('생활관', LOBBY)
    const after = await t.saved()
    if (after.training !== 'done') t.fail(`훈련을 끝냈는데 저장이 ${after.training}이다`)
    for (const k of ['name', 'bestWave', 'runs', 'unlocked', 'squad', 'seen', 'met']) if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) t.fail(`훈련이 저장의 ${k}을(를) 바꿨다`)
    if (await t.get(`localStorage.getItem('d2_playlog')!==null`)) t.fail('훈련이 판 기록에 남았다')
    if (await t.seen('.training-offer')) t.fail('훈련을 끝낸 사람에게 또 권했다')
    await t.deployTap()
    await t.until('첫 전투', FIGHT)
    await sleep(500)
    if (await t.seen('.ui-coach')) t.fail('훈련을 끝낸 사람에게 말풍선이 떴다')
    // 처음 사는 병사만 소개한다
    const first = await t.get(`S.store.offers[0]`)
    await t.click('.shop-card .shop-card-portrait', '첫 카드')
    await t.until('병사 소개', `!!vis('.soldier-card')`)
    const left = await t.get('S.prepLeft')
    await sleep(500)
    if ((await t.get('S.prepLeft')) !== left) t.fail('소개가 떠 있는데 준비 시간이 줄었다')
    await t.shot('intro-first')
    await t.click('.soldier-card .soldier-act', '소개 닫기(아무 데나)')
    await t.until('소개 닫힘', `!vis('.soldier-card')&&S.prepLeft<${left}`)
    if (JSON.stringify((await t.saved()).met) !== JSON.stringify([first])) t.fail('소개한 병사가 저장되지 않았다')
    await t.get(`(S.store.offers[1]='${first}',S.supply=9,S.syncShop(),true)`)
    await t.click('.shop-card:nth-child(2) .shop-card-portrait', '같은 병사 카드')
    await sleep(300)
    if (await t.seen('.soldier-card')) t.fail('같은 병사를 두 번 소개했다')
  },
  // 브리핑과 훈련을 건너뛰면 첫 전투에서 말풍선이 뜬다
  async 건너뛰기(t) {
    await toBriefing(t)
    await t.click('.briefing-skip-btn', '브리핑 건너뛰기')
    await t.until('훈련 시작', TRAINING)
    await t.click('.ui-training-skip', '훈련 건너뛰기')
    await t.until('생활관', LOBBY)
    if ((await t.saved()).training !== 'skipped') t.fail('건너뛴 것이 저장되지 않았다')
    if (await t.seen('.training-offer')) t.fail('방금 건너뛴 사람에게 또 권했다')
    await t.deployTap()
    await t.until('첫 전투', FIGHT)
    await t.until('첫 전투 말풍선', `!!vis('.ui-coach')&&S.coaching==='buy'`)
    await t.shot('skip-coach')
  },
  // 이미 플레이한 저장: 한 번 권하고 "나중에"면 다시 묻지 않는다
  async 권유(t) {
    await oldSave(t)
    await t.until('훈련 권유', `!!vis('.training-offer')`)
    await sleep(300)
    await t.shot('offer')
    await t.click('.training-offer-later', '나중에')
    await t.until('권유 닫힘', `!vis('.training-offer')`)
    await reload(t)
    await t.until('생활관', LOBBY)
    await sleep(700)
    if (await t.seen('.training-offer')) t.fail('"나중에"를 고른 뒤 또 권했다')
    const s = await t.saved()
    for (const k of Object.keys(OLD)) if (JSON.stringify(s[k]) !== JSON.stringify(OLD[k])) t.fail(`옛 저장의 ${k}이(가) 바뀌었다: ${JSON.stringify(s[k])}`)
  },
  // 권유에서 "훈련하기" → 뒤로가기의 "포기"로 나와도 기록은 그대로다. 게시판에서 다시 할 수 있다
  async 다시하기(t) {
    await oldSave(t)
    await t.until('훈련 권유', `!!vis('.training-offer')`)
    await t.click('.training-offer-go', '훈련하기')
    await t.until('훈련 시작', TRAINING)
    await t.click('.hud-pause-btn', '일시정지')
    await t.click('.ui-modal-card .modal-actions .mil-btn:nth-child(2)', '포기')
    await t.until('생활관', LOBBY)
    const s = await t.saved()
    for (const k of Object.keys(OLD)) if (JSON.stringify(s[k]) !== JSON.stringify(OLD[k])) t.fail(`옛 저장의 ${k}이(가) 바뀌었다: ${JSON.stringify(s[k])}`)
    if (await t.get(`localStorage.getItem('d2_playlog')!==null`)) t.fail('훈련이 판 기록에 남았다')
    await t.p.ev(`(await import('/src/ui/lobby.ts')).openPanel('board')`)
    await t.click('.lobby-retrain-btn', '훈련 다시 하기')
    await t.until('게시판에서 훈련', TRAINING)
    await t.click('.ui-training-skip', '훈련 건너뛰기')
    await t.until('생활관', LOBBY)
    await t.deployTap()
    await t.until('편성 화면', `!!vis('.squad-go')`)
    await t.click('.squad-go', '이대로 출전')
    await t.until('훈련 뒤의 진짜 전투', FIGHT)
  },
}
async function reload(t) {
  await t.p.send('Page.reload')
  await sleep(500)
  await t.until('시작 화면', `!!vis('.web-start')`)
  await t.click('.web-start', '게임 시작')
}
async function oldSave(t) {
  await t.until('시작 화면', `!!vis('.web-start')`)
  await t.get(`(localStorage.setItem('${KEY}',${JSON.stringify(JSON.stringify(OLD))}),true)`)
  await reload(t)
}

await start({ dir: process.cwd(), port, chromePort, profile: mkdtempSync(join(tmpdir(), 'd2-first-run-')) })
const names = Object.keys(PATHS).filter((n) => !only || only.includes(n))
const results = await Promise.all(names.map(async (n) => {
  let t
  try {
    t = await walker(n)
    await PATHS[n](t)
    if (t.p.errors.length) throw new Error(`[${n}] 콘솔 오류: ${t.p.errors.join(' / ')}`)
    console.log(`통과 ${n}: ${t.log.join(' → ')}`)
    return true
  } catch (e) {
    console.log(`실패 ${e.message}`)
    if (shots && t) await t.p.shot(join(tmpdir(), `first-run-fail-${n}.png`)).catch(() => {})
    return false
  } finally { await t?.p.close().catch(() => {}) }
}))
stop()
console.log(`${results.filter(Boolean).length}/${names.length} 통과, ${((Date.now() - t0) / 1000).toFixed(1)}초`)
process.exit(results.every(Boolean) ? 0 : 1)
