// CDP 도우미: Chrome headless + vite 를 띄우고 정리한다
import { spawn } from 'node:child_process'
const procs = []
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const up = async (u) => { try { return (await fetch(u)).ok } catch { return false } }
export { sleep }
export async function start({ dir, port, chromePort, profile, args = [] }) {
  if (!(await up(`http://localhost:${port}/`))) {
    procs.push(spawn('node_modules/.bin/vite', ['--port', String(port), '--strictPort'], { cwd: dir, stdio: 'ignore' }))
    for (let k = 0; k < 100 && !(await up(`http://localhost:${port}/`)); k++) await sleep(200)
  }
  procs.push(spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${chromePort}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', ...args, 'about:blank'], { stdio: 'ignore' }))
  for (let k = 0; k < 100 && !(await up(`http://localhost:${chromePort}/json/version`)); k++) await sleep(200)
}
export function stop() { for (const p of procs) p.kill() }
process.on('exit', stop)
process.on('SIGINT', () => process.exit(130))
process.on('SIGTERM', () => process.exit(143))
function connect(url) {
  const ws = new WebSocket(url); const pend = new Map(); const errors = []; let id = 0
  const ready = new Promise((r) => (ws.onopen = r))
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data)
    if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id) }
    else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text)
    else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push('console.error: ' + d.params.args.map((a) => a.value ?? a.description).join(' '))
  }
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, (d) => (d.error ? rej(new Error(JSON.stringify(d.error))) : res(d.result))); ws.send(JSON.stringify({ id: i, method, params })) })
  return { ready, send, errors, close: () => ws.close() }
}
export async function page({ port, chromePort, path, w = 393, h = 852, dpr = 1, mobile = false, sa, waitBattle = true }) {
  const v = await (await fetch(`http://localhost:${chromePort}/json/version`)).json()
  const b = connect(v.webSocketDebuggerUrl); await b.ready
  const { browserContextId } = await b.send('Target.createBrowserContext')
  const { targetId } = await b.send('Target.createTarget', { url: 'about:blank', browserContextId })
  const c = connect(`ws://localhost:${chromePort}/devtools/page/${targetId}`); await c.ready
  await c.send('Runtime.enable'); await c.send('Page.enable')
  await c.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile })
  if (mobile) await c.send('Emulation.setTouchEmulationEnabled', { enabled: true })
  if (sa) await c.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: sa[0], bottom: sa[1] } }).catch(() => {})
  await c.send('Page.navigate', { url: `http://localhost:${port}${path}` })
  const ev = async (expr) => {
    const r = await c.send('Runtime.evaluate', { expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
    return r.result.value
  }
  // 다 열리기 전에 main.ts를 먼저 부르면 게임이 엉켜 답이 오지 않는다(컴퓨터가 바쁠 때)
  const grab = `if(document.readyState!=='complete')return false;const u=performance.getEntriesByType('resource').map(e=>e.name).find(n=>n.includes('/src/main.ts'))||'/src/main.ts';const m=await import(u);window.__G=m.game;`
  let ok = false
  for (let k = 0; k < 200 && !ok; k++) {
    try { ok = await ev(grab + (waitBattle ? `const s=m.game&&m.game.scene.getScene('battle');window.__S=s;return !!(s&&s.ready&&s.board)` : `return !!m.game||!!document.querySelector('#ui')`)) } catch {}
    if (!ok) await sleep(100)
  }
  if (!ok) throw new Error('준비 안 됨 ' + path)
  const shot = async (file) => { const { data } = await c.send('Page.captureScreenshot', { format: 'png' }); (await import('node:fs')).writeFileSync(file, Buffer.from(data, 'base64')) }
  const tap = async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await c.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }) }
  return { ev, send: c.send, errors: c.errors, shot, tap, close: async () => { await b.send('Target.closeTarget', { targetId }).catch(() => {}); await b.send('Target.disposeBrowserContext', { browserContextId }).catch(() => {}); c.close(); b.close() } }
}
