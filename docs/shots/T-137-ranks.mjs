// T-137 확인 도구: 네 계급을 나란히 세워 찍고, 연출을 순간마다 찍고, 병장 그림 연결을 검사하고, 프레임을 잰다. 저장소 뿌리에서 실행한다
//   node docs/shots/T-137-ranks.mjs <ranks|fx|air|promote|art|perf> [저장 폴더(기본 docs/shots)] [저장소 경로(기본 지금 폴더)] [포트(기본 5184)]
// 병장 그림(ally_<카드>_vet_*)이 아직 없으면 화면 안에서만 임시로 칠해 쓴다. 파일은 만들지 않는다
import { start, stop, page, sleep } from '../../scripts/playtest/cdp.mjs'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const [mode = 'ranks', out = 'docs/shots', dir = process.cwd(), portArg = '5184'] = process.argv.slice(2)
const port = Number(portArg)
const chromePort = port + 4000
await start({ dir, port, chromePort, profile: mkdtempSync(join(tmpdir(), 't137-')) })

async function open(query, { dpr = 1, vet = true } = {}) {
  const p = await page({ port, chromePort, path: `/?scene=battle&unlock=all&supply=99&coach=0&seed=3&${query}`, w: 390, h: 844, dpr, mobile: true })
  // 지금 떠 있는 게임과 같은 모듈을 쓴다
  await p.ev(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '게임 시작')?.click()
    window.M = { fx: await import('/src/battle/fx.ts'), v2: await import('/src/battle/fx-v2.ts'), art: await import('/src/battle/art.ts'), D: await import('/src/data.ts'), F: await import('/src/data-fx.ts') }
    window.fill = (rows) => { const s = window.__S; for (const z of ['deploy', 'bench']) for (const u of s.board.units().filter((u) => u.zone === z)) window.drop(z, u.i)
      rows.forEach((r, i) => r && s.board.place('deploy', i, { spec: 'A', name: M.D.CHARACTERS[r[0]].name.replace('{이름}', '김신병'), card: r[0], rank: r[1] })) }
    window.drop = (zone, i) => { const v = window.__S.children.list.find((c) => c.data?.get('slot')?.zone === zone && c.data.get('slot').i === i); const sl = v?.data.get('slot'); if (!sl) return; v.destroy(); sl.unit = null; sl.view = null }
    window.viewAt = (i) => window.__S.children.list.find((c) => c.data?.get('slot')?.zone === 'deploy' && c.data.get('slot').i === i)`)
  if (vet) await p.ev(tempVet)
  await sleep(300)
  return p
}
// 지금 그림에 금빛 테두리와 어두운 조끼 색을 입힌 임시 병장 그림(진짜 그림이 있는 키는 건너뛴다)
const tempVet = `const s = window.__S
  for (const c of M.D.CARD_KEYS) for (const [act, loop] of [['idle', 1], ['attack', 0], ['hit', 0], ['down', 0], ['promote', 0]]) {
    const from = 'ally_' + c + '_' + act, key = 'ally_' + c + '_vet_' + act
    if (M.art.hasArt(key) || !M.art.hasArt(from)) continue
    const img = s.textures.get(from).getSourceImage(), n = img.width / 128
    const t = s.textures.createCanvas(key, img.width, 128), g = t.getContext()
    g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(40,60,110,0.55)'; g.fillRect(0, 0, img.width, 128)
    for (let i = 0; i < n; i++) t.add(i, 0, i * 128, 0, 128, 128)
    t.refresh()
    s.anims.create({ key, frames: Array.from({ length: n }, (_, i) => ({ key, frame: i })), frameRate: loop ? 6 : 12, repeat: loop ? -1 : 0 })
    M.art.art.add(key)
  }`
const freeze = (p) => p.ev(`window.__G.loop.sleep()`)
const done = async (p) => { if (p.errors.length) { console.log('페이지 오류', p.errors); process.exitCode = 1 } await p.close() }

const MODES = {
  // 네 계급(열) × 보직 세 개(행). 두 번째 장은 다친 모습(체력바), 쓰러짐 숫자, "묶임" 글자까지 함께
  async ranks() {
    const p = await open('fx=high')
    for (const [n, cards] of [['a', ['rifle', 'sniper', 'mg']], ['b', ['antitank', 'mortar', 'blower']], ['c', ['cook', 'medic', 'engineer']]]) {
      await p.ev(`window.fill(${JSON.stringify(cards.flatMap((c) => [1, 2, 3, 4, 0].map((r) => (r ? [c, r] : null))))})`)
      await sleep(400)
      await p.shot(join(out, `T-137-ranks-${n}.png`))
    }
    await p.ev(`const U = await import('/src/battle/units.ts'), s = window.__S; const all = U.collectAllies(s.board)
      for (const a of all) { U.damageAlly(s, a, a.row === 2 ? 9999 : 25); a.combat.pinned = 9 }`)
    await sleep(900)
    await p.shot(join(out, 'T-137-ranks-hurt.png'))
    await done(p)
  },
  // 병장 그림 연결 검사. 눈이 아니라 지금 붙어 있는 텍스처 이름으로 본다
  async art() {
    let bad = 0
    const jobs = []
    for (const motion of [1, 0]) for (const vet of [true, false]) jobs.push((async () => {
      const p = await open(`fx=high&motion=${motion}`, { vet })
      const got = JSON.parse(await p.ev(`const s = window.__S, U = await import('/src/battle/units.ts'), wait = (ms) => new Promise((r) => setTimeout(r, ms))
        const key = (i) => window.viewAt(i)?.getData('sprite').texture.key, out = {}
        window.fill([['rifle', 3], ['rifle', 4], ['sniper', 4]]); await wait(150)
        out.corporal = key(0); out.idle = key(1); out.idle2 = key(2)
        M.art.playAct(window.viewAt(1), 'ally_rifle_attack', 1); await wait(120); out.attack = key(1); await wait(900); out.afterAttack = key(1)
        M.art.hitSprite(window.viewAt(1)); await wait(30); out.hit = key(1); await wait(300); out.afterHit = key(1)
        s.board.move({ zone: 'deploy', i: 1 }, { zone: 'deploy', i: 7 }); await wait(300); out.moved = key(7)
        const a = () => U.collectAllies(s.board).find((x) => x.row === 1)
        U.damageAlly(s, a(), 9999); await wait(300); out.down = key(7)
        U.endWave(U.collectAllies(s.board)); await wait(100); out.up = key(7)
        s.board.promote('deploy', 0); out.promoteNow = key(0); document.querySelector('.specialty-option')?.click(); await wait(120); out.promote = key(0); await wait(900); out.afterPromote = key(0)
        M.art.applyRankArt(window.viewAt(0), 'rifle', 3); await wait(60); out.back = key(0)
        M.art.art.delete('ally_rifle_vet_attack'); M.art.playAct(window.viewAt(7), 'ally_rifle_attack', 1); await wait(120); out.lost = key(7)
        return JSON.stringify(out)`))
      const v = vet ? '_vet' : '', m = motion === 1
      const want = { corporal: 'ally_rifle_idle', idle: `ally_rifle${v}_idle`, idle2: `ally_sniper${v}_idle`, attack: `ally_rifle${v}_attack`, afterAttack: `ally_rifle${v}_idle`,
        hit: `ally_rifle${v}_${m ? 'hit' : 'idle'}`, afterHit: `ally_rifle${v}_idle`, moved: `ally_rifle${v}_idle`, down: `ally_rifle${v}_${m ? 'down' : 'idle'}`, up: `ally_rifle${v}_idle`,
        promoteNow: `ally_rifle${v}_idle`, promote: `ally_rifle${v}_${m ? 'promote' : 'idle'}`, afterPromote: `ally_rifle${v}_idle`, back: 'ally_rifle_idle', lost: 'ally_rifle_attack' }
      for (const k of Object.keys(want)) if (got[k] !== want[k]) { bad++; console.log(`다름 motion=${motion} 병장그림=${vet} ${k}: ${got[k]} (기대 ${want[k]})`) }
      console.log(`motion=${motion} 병장그림=${vet}: ${Object.keys(want).length}가지 확인`)
      await done(p)
    })())
    await Promise.all(jobs)
    if (bad) process.exitCode = 1
  },
  // 전후 비교: 9웨이브 전투 위에 병장 15명 몫의 연출을 실제 공격 간격으로 부른다. 전투가 스스로 내는 연출은 그대로 더해진다
  async perf() {
    for (const speed of [1, 2]) for (const rank of [1, 4]) {
      const p = await open(`wave=9&god=1&fx=high&speed=${speed}`)
      const r = await p.ev(`const s = window.__S, G = window.__G, cards = ['rifle', 'sniper', 'mg', 'antitank', 'rifle', 'mg', 'mg', 'mortar', 'rifle', 'mg', 'rifle', 'sniper', 'antitank', 'mortar', 'rifle']
        window.fill(cards.map((c) => [c, 4])); s.startFight()
        const speed = ${speed}, rank = ${rank}, next = cards.map((_, i) => 1000 + i * 37), hot = {}
        let t0 = 0, k9 = 3000, shells = 0
        const stat = { work: [], gap: [], parts: 0, shots: 0, big: 0, objs: 0 }
        const fire = (c, i, now) => {
          const v = window.viewAt(i); if (!v) return
          const foe = s.enemies.filter((e) => e.hp > 0)[i % Math.max(1, s.enemies.length)], x = v.x, y = v.y - 56, tx = foe?.view.x ?? x, ty = foe?.view.y ?? 420
          if (c === 'sniper') M.fx.snipeLine(s, x, y, tx, ty, rank)
          else M.fx.muzzle(s, x, y, rank)
          if (c === 'rifle') for (let k = 0; k < 3; k++) M.v2.bullet(s, x, y, tx, ty, { side: 'ally', kind: 'rifle', rank, delaySec: k * 0.08 })
          if (c === 'mg') M.v2.bullet(s, x, y, tx, ty, { side: 'ally', kind: 'mg', rank })
          if (c === 'antitank') M.v2.missile(s, x, y, tx, ty, 0.6)
          if (c === 'mortar') M.v2.lob(s, x, y, tx, ty, 0.8, 'shell')
        }
        await new Promise((res) => {
          let a = 0, last = 0, begin = 0
          G.events.on('prestep', () => { a = performance.now() })
          G.events.on('postrender', () => {
            const now = performance.now(); begin ||= now; const t = now - begin
            if (t > 1000) { stat.work.push(now - a); if (last) stat.gap.push(now - last) }
            last = now
            cards.forEach((c, i) => { if (t >= next[i]) { next[i] = t + (M.D.CARDS[c].interval * 1000 * 0.8) / speed; fire(c, i, t) } })
            if (t >= k9) { M.v2.howitzer(s, 360, 700, 1); shells++; k9 = t + (shells % 3 ? 300 : 4000) / speed }
            const st = M.fx.stageOf(s)
            stat.parts = Math.max(stat.parts, M.fx.aliveParticles(s)); stat.shots = Math.max(stat.shots, st.shots.getTotalUsed()); stat.big = Math.max(stat.big, st.big.getTotalUsed()); stat.objs = Math.max(stat.objs, s.children.list.length)
            if (t > 8000) res()
          })
        })
        const q = (l, k) => [...l].sort((x, y) => x - y)[Math.floor(l.length * k)], avg = (l) => l.reduce((x, y) => x + y, 0) / l.length
        return JSON.stringify({ speed, rank, fps: +(1000 / avg(stat.gap)).toFixed(1), gap99: +q(stat.gap, 0.99).toFixed(1), workAvg: +avg(stat.work).toFixed(2), work99: +q(stat.work, 0.99).toFixed(2), particles: stat.parts, shots: stat.shots, big: stat.big, objects: stat.objs, wave: s.wave, foes: s.enemies.length })`)
      console.log(r)
      await done(p)
    }
  },
}
await MODES[mode]()
stop()
process.exit()
