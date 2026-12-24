// T-135: ?scene=sound 소리 확인 화면. 모든 배경음과 효과음을 눌러서 듣는다
import {
  SFX_KEYS, hasSfx, loadSfx, playAmb, playBgm, playSfx, seekToLoop, setSettings, startVoice,
  type AmbKey, type BgmKey, type SfxKey,
} from './audio'
import { BGM, SFX, type LoopKey } from './data-audio'

const BURST = 10
const BURST_MS = 140
const LOOP_PREVIEW_SEC = 4

const CSS = `
.sb { position: absolute; inset: 0; overflow-y: auto; touch-action: pan-y; background: #0b0d12; font-size: 14px;
  padding: 0 calc(var(--sa-right) + 12px) calc(var(--sa-bottom) + 24px) calc(var(--sa-left) + 12px); }
.sb-top { position: sticky; top: 0; z-index: 1; background: #0b0d12; padding: calc(var(--sa-top) + 12px) 0 10px; }
.sb h1 { font-size: 20px; margin: 0 0 4px; }
.sb h2 { font-size: 15px; margin: 18px 0 4px; color: var(--accent-brass); }
.sb p { margin: 0 0 8px; color: var(--text-dim); font-size: 12px; }
.sb-row { display: flex; align-items: center; gap: 6px; padding: 6px 0; border-bottom: 1px solid #232833; }
.sb-name { flex: 1; min-width: 0; }
.sb-name small { display: block; color: var(--text-dim); font-size: 11px; overflow-wrap: anywhere; }
.sb button { min-width: 44px; min-height: 44px; padding: 0 8px; border: 1px solid #3c4433; border-radius: 6px;
  background: #2a3122; color: var(--text-cream); font: inherit; font-weight: 700; cursor: pointer; }
.sb button:active { filter: brightness(1.4); }
.sb button[aria-pressed="true"] { background: #6c5820; }
.sb button:disabled { background: none; border-style: dashed; color: var(--text-dim); font-weight: 400; cursor: default; }
.sb-pan { display: flex; gap: 6px; }
.sb-pan button { flex: 1; }
`

function make<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = ''): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  el.textContent = text
  el.className = cls
  return el
}

function button(text: string, label: string, onTap: () => void): HTMLButtonElement {
  const b = make('button', text)
  b.type = 'button'
  b.setAttribute('aria-label', label)
  b.addEventListener('click', onTap)
  return b
}

function row(name: string, key: string): HTMLDivElement {
  const el = make('div', '', 'sb-row')
  const label = make('div', name, 'sb-name')
  label.append(make('small', key))
  el.append(label)
  el.dataset.key = key
  return el
}

function missing(text = '없음'): HTMLButtonElement {
  const b = button(text, '파일 없음', () => {})
  b.disabled = true
  return b
}

async function hasBgm(key: LoopKey): Promise<boolean> {
  try {
    const res = await fetch(`/assets/${key}.m4a`, { method: 'HEAD' })
    // 개발 서버는 없는 파일에 index.html을 준다
    return res.ok && !(res.headers.get('content-type') ?? '').includes('text/html')
  } catch {
    return false
  }
}

export function startSoundboard(): void {
  const ui = document.getElementById('ui')
  if (!ui) return
  setSettings({ bgm: true, sfx: true }) // 저장된 설정은 건드리지 않고 이 화면에서만 켠다

  let pan = 0
  const playing: Record<'bgm' | 'amb', LoopKey | null> = { bgm: null, amb: null }

  const root = make('div', '', 'sb')
  const top = make('div', '', 'sb-top')
  top.append(make('h1', '소리 확인'), make('p', '눌러서 듣습니다. 눈바람은 배경음과 함께 깔립니다. 위치는 효과음에만 적용됩니다.'))

  const pans = make('div', '', 'sb-pan')
  for (const [text, value] of [['왼쪽', -1], ['가운데', 0], ['오른쪽', 1]] as const) {
    const b = button(text, `${text}에서 듣기`, () => {
      pan = value
      for (const c of pans.children) c.setAttribute('aria-pressed', String(c === b))
    })
    b.setAttribute('aria-pressed', String(value === 0))
    pans.append(b)
  }
  top.append(pans)

  const bgmList = make('section')
  bgmList.append(make('h2', '배경음과 환경음'))
  const bgmButtons = new Map<LoopKey, HTMLButtonElement>()
  const slotOf = (key: LoopKey): 'bgm' | 'amb' => (key.startsWith('amb_') ? 'amb' : 'bgm')
  const toggle = (key: LoopKey, on: boolean): void => {
    const slot = slotOf(key)
    playing[slot] = on ? key : null
    if (slot === 'amb') playAmb(playing.amb as AmbKey | null)
    else playBgm(playing.bgm as BgmKey | null)
    for (const [k, b] of bgmButtons) {
      const now = playing[slotOf(k)] === k
      b.textContent = now ? '멈춤' : '듣기'
      b.setAttribute('aria-pressed', String(now))
    }
  }
  for (const key of Object.keys(BGM) as LoopKey[]) {
    const el = row(BGM[key].name, key)
    bgmList.append(el)
    void hasBgm(key).then((ok) => {
      if (!ok) {
        el.append(missing())
        return
      }
      const play = button('듣기', `${BGM[key].name} 듣기`, () => toggle(key, playing[slotOf(key)] !== key))
      bgmButtons.set(key, play)
      const loop = button('반복 지점', `${BGM[key].name} 반복 지점 듣기`, () => {
        toggle(key, true)
        void seekToLoop(slotOf(key), LOOP_PREVIEW_SEC)
      })
      el.append(play, loop)
    })
  }

  const sfxList = make('section')
  sfxList.append(make('h2', '효과음'))
  // 첫 터치에서는 소리 허가가 막 나는 중이라 한 번 더 해 본다
  const tap = (key: SfxKey, i: number): void => {
    if (!startVoice(key, i, { pan })) setTimeout(() => startVoice(key, i, { pan }), 150)
  }
  void loadSfx().then(() => {
    for (const key of SFX_KEYS) {
      const { name, n, gap } = SFX[key]
      const el = row(name, key)
      const has = Array.from({ length: n }, (_, i) => hasSfx(key, i))
      if (!has.includes(true)) el.append(missing())
      else {
        has.forEach((ok, i) => {
          el.append(ok ? button(String(i + 1), `${name} ${i + 1}번`, () => tap(key, i)) : missing(`${i + 1} 없음`))
        })
        el.append(
          button('연속 10발', `${name} 연속 10발`, () => {
            const every = Math.max(BURST_MS, gap + 10)
            for (let i = 0; i < BURST; i++) setTimeout(() => playSfx(key, { pan }), i * every)
          })
        )
      }
      sfxList.append(el)
    }
  })

  root.append(make('style', CSS), top, bgmList, sfxList)
  ui.append(root)
}
