// docs/ART.md §4 에셋 계약 표 및 런타임 플레이스홀더 생성기
import type { Scene } from 'phaser'

export interface AssetContract {
  key: string
  w: number
  h: number
  frames: number
  maxFrames?: number
  color: string
  label: string
}

export const CARDS = ['rifle', 'sniper', 'blower', 'cook', 'miner', 'chem', 'medic', 'mortar', 'antitank', 'signal', 'mg', 'engineer'] as const

function makeAllyContracts(): AssetContract[] {
  const contracts: AssetContract[] = []
  for (const c of CARDS) {
    contracts.push(
      { key: `ally_${c}_idle`, w: 128, h: 128, frames: 2, color: '#4b5320', label: `ally_${c}_idle` },
      { key: `ally_${c}_attack`, w: 128, h: 128, frames: 3, color: '#606b29', label: `ally_${c}_attack` },
      { key: `ally_${c}_hit`, w: 128, h: 128, frames: 1, color: '#e0e0e0', label: `ally_${c}_hit` },
      { key: `ally_${c}_down`, w: 128, h: 128, frames: 1, color: '#707070', label: `ally_${c}_down` },
      { key: `ally_${c}_promote`, w: 128, h: 128, frames: 4, color: '#c9b56c', label: `ally_${c}_promote` },
      { key: `ally_${c}_vet_idle`, w: 128, h: 128, frames: 2, color: '#4b5320', label: `ally_${c}_vet_idle` },
      { key: `ally_${c}_vet_attack`, w: 128, h: 128, frames: 3, color: '#606b29', label: `ally_${c}_vet_attack` },
      { key: `ally_${c}_vet_hit`, w: 128, h: 128, frames: 1, color: '#e0e0e0', label: `ally_${c}_vet_hit` },
      { key: `ally_${c}_vet_down`, w: 128, h: 128, frames: 1, color: '#707070', label: `ally_${c}_vet_down` },
      { key: `ally_${c}_vet_promote`, w: 128, h: 128, frames: 4, color: '#c9b56c', label: `ally_${c}_vet_promote` },
      { key: `card_${c}`, w: 256, h: 320, frames: 1, color: '#2b3e50', label: `card_${c}` },
      { key: `icon_${c}`, w: 64, h: 64, frames: 1, color: '#3a536b', label: `icon_${c}` },
    )
  }
  return contracts
}

// 정예 다섯(V2-DESIGN §6.9): 큰 초상 하나와 전투 동작 넷. 차량(k9·ugv)은 칸보다 크게 그린다. scripts/assets.mjs가 글자 그대로 읽으므로 한 줄씩 적는다
const ELITE_CONTRACTS: AssetContract[] = [
  { key: 'elite_commando', w: 512, h: 640, frames: 1, color: '#6b5320', label: 'elite_commando' },
  { key: 'ally_commando_idle', w: 128, h: 128, frames: 2, color: '#8a6d2c', label: 'ally_commando_idle' },
  { key: 'ally_commando_attack', w: 128, h: 128, frames: 3, color: '#8a6d2c', label: 'ally_commando_attack' },
  { key: 'ally_commando_hit', w: 128, h: 128, frames: 1, color: '#8a6d2c', label: 'ally_commando_hit' },
  { key: 'ally_commando_down', w: 128, h: 128, frames: 1, color: '#8a6d2c', label: 'ally_commando_down' },
  { key: 'elite_shingung', w: 512, h: 640, frames: 1, color: '#6b5320', label: 'elite_shingung' },
  { key: 'ally_shingung_idle', w: 128, h: 128, frames: 2, color: '#8a6d2c', label: 'ally_shingung_idle' },
  { key: 'ally_shingung_attack', w: 128, h: 128, frames: 3, color: '#8a6d2c', label: 'ally_shingung_attack' },
  { key: 'ally_shingung_hit', w: 128, h: 128, frames: 1, color: '#8a6d2c', label: 'ally_shingung_hit' },
  { key: 'ally_shingung_down', w: 128, h: 128, frames: 1, color: '#8a6d2c', label: 'ally_shingung_down' },
  { key: 'elite_k9', w: 512, h: 640, frames: 1, color: '#6b5320', label: 'elite_k9' },
  { key: 'ally_k9_idle', w: 192, h: 192, frames: 2, color: '#8a6d2c', label: 'ally_k9_idle' },
  { key: 'ally_k9_attack', w: 192, h: 192, frames: 3, color: '#8a6d2c', label: 'ally_k9_attack' },
  { key: 'ally_k9_hit', w: 192, h: 192, frames: 1, color: '#8a6d2c', label: 'ally_k9_hit' },
  { key: 'ally_k9_down', w: 192, h: 192, frames: 1, color: '#8a6d2c', label: 'ally_k9_down' },
  { key: 'elite_ugv', w: 512, h: 640, frames: 1, color: '#6b5320', label: 'elite_ugv' },
  { key: 'ally_ugv_idle', w: 192, h: 192, frames: 2, color: '#8a6d2c', label: 'ally_ugv_idle' },
  { key: 'ally_ugv_attack', w: 192, h: 192, frames: 3, color: '#8a6d2c', label: 'ally_ugv_attack' },
  { key: 'ally_ugv_hit', w: 192, h: 192, frames: 1, color: '#8a6d2c', label: 'ally_ugv_hit' },
  { key: 'ally_ugv_down', w: 192, h: 192, frames: 1, color: '#8a6d2c', label: 'ally_ugv_down' },
  { key: 'elite_heli', w: 512, h: 640, frames: 1, color: '#6b5320', label: 'elite_heli' },
  { key: 'ally_heli_idle', w: 128, h: 128, frames: 2, color: '#8a6d2c', label: 'ally_heli_idle' },
  { key: 'ally_heli_attack', w: 128, h: 128, frames: 3, color: '#8a6d2c', label: 'ally_heli_attack' },
  { key: 'ally_heli_hit', w: 128, h: 128, frames: 1, color: '#8a6d2c', label: 'ally_heli_hit' },
  { key: 'ally_heli_down', w: 128, h: 128, frames: 1, color: '#8a6d2c', label: 'ally_heli_down' },
]

const ENEMY_CONTRACTS: AssetContract[] = [
  { key: 'enemy_inf_walk', w: 128, h: 128, frames: 2, color: '#8b0000', label: 'enemy_inf_walk' },
  { key: 'enemy_inf_attack', w: 128, h: 128, frames: 2, color: '#a52a2a', label: 'enemy_inf_attack' },
  { key: 'enemy_inf_hit', w: 128, h: 128, frames: 2, color: '#e0e0e0', label: 'enemy_inf_hit' },
  { key: 'enemy_inf_down', w: 128, h: 128, frames: 1, color: '#696969', label: 'enemy_inf_down' },
  { key: 'enemy_dog_run', w: 128, h: 128, frames: 2, color: '#8b4513', label: 'enemy_dog_run' },
  { key: 'enemy_dog_bite', w: 128, h: 128, frames: 2, color: '#a0522d', label: 'enemy_dog_bite' },
  { key: 'enemy_dog_hit', w: 128, h: 128, frames: 2, color: '#e0e0e0', label: 'enemy_dog_hit' },
  { key: 'enemy_dog_down', w: 128, h: 128, frames: 1, color: '#696969', label: 'enemy_dog_down' },
  { key: 'enemy_rpg_walk', w: 128, h: 128, frames: 2, color: '#b22222', label: 'enemy_rpg_walk' },
  { key: 'enemy_rpg_fire', w: 128, h: 128, frames: 2, color: '#cd5c5c', label: 'enemy_rpg_fire' },
  { key: 'enemy_rpg_hit', w: 128, h: 128, frames: 2, color: '#e0e0e0', label: 'enemy_rpg_hit' },
  { key: 'enemy_rpg_down', w: 128, h: 128, frames: 1, color: '#696969', label: 'enemy_rpg_down' },
  { key: 'enemy_assault_walk', w: 128, h: 128, frames: 2, color: '#7a3b1e', label: 'enemy_assault_walk' },
  { key: 'enemy_assault_attack', w: 128, h: 128, frames: 2, color: '#96502c', label: 'enemy_assault_attack' },
  { key: 'enemy_assault_hit', w: 128, h: 128, frames: 1, color: '#e0e0e0', label: 'enemy_assault_hit' },
  { key: 'enemy_assault_down', w: 128, h: 128, frames: 1, color: '#696969', label: 'enemy_assault_down' },
  { key: 'enemy_shield_walk', w: 128, h: 128, frames: 2, color: '#4a4f5c', label: 'enemy_shield_walk' },
  { key: 'enemy_shield_attack', w: 128, h: 128, frames: 2, color: '#5f6677', label: 'enemy_shield_attack' },
  { key: 'enemy_shield_hit', w: 128, h: 128, frames: 1, color: '#e0e0e0', label: 'enemy_shield_hit' },
  { key: 'enemy_shield_down', w: 128, h: 128, frames: 1, color: '#696969', label: 'enemy_shield_down' },
  { key: 'enemy_marksman_walk', w: 128, h: 128, frames: 2, color: '#5a5a32', label: 'enemy_marksman_walk' },
  { key: 'enemy_marksman_attack', w: 128, h: 128, frames: 2, color: '#6f6f40', label: 'enemy_marksman_attack' },
  { key: 'enemy_marksman_hit', w: 128, h: 128, frames: 1, color: '#e0e0e0', label: 'enemy_marksman_hit' },
  { key: 'enemy_marksman_down', w: 128, h: 128, frames: 1, color: '#696969', label: 'enemy_marksman_down' },
  { key: 'enemy_mgteam_walk', w: 128, h: 128, frames: 2, color: '#5c5a48', label: 'enemy_mgteam_walk' },
  { key: 'enemy_mgteam_attack', w: 128, h: 128, frames: 2, color: '#706d58', label: 'enemy_mgteam_attack' },
  { key: 'enemy_mgteam_hit', w: 128, h: 128, frames: 1, color: '#e0e0e0', label: 'enemy_mgteam_hit' },
  { key: 'enemy_mgteam_down', w: 128, h: 128, frames: 1, color: '#696969', label: 'enemy_mgteam_down' },
  { key: 'enemy_sapper_walk', w: 128, h: 128, frames: 2, color: '#8a7a4a', label: 'enemy_sapper_walk' },
  { key: 'enemy_sapper_attack', w: 128, h: 128, frames: 2, color: '#9c8c5c', label: 'enemy_sapper_attack' },
  { key: 'enemy_sapper_hit', w: 128, h: 128, frames: 1, color: '#e0e0e0', label: 'enemy_sapper_hit' },
  { key: 'enemy_sapper_down', w: 128, h: 128, frames: 1, color: '#696969', label: 'enemy_sapper_down' },
  { key: 'enemy_commander_walk', w: 128, h: 128, frames: 2, color: '#5a4f78', label: 'enemy_commander_walk' },
  { key: 'enemy_commander_attack', w: 128, h: 128, frames: 2, color: '#6e628f', label: 'enemy_commander_attack' },
  { key: 'enemy_commander_hit', w: 128, h: 128, frames: 1, color: '#e0e0e0', label: 'enemy_commander_hit' },
  { key: 'enemy_commander_down', w: 128, h: 128, frames: 1, color: '#696969', label: 'enemy_commander_down' },
  { key: 'boss_apc_hull', w: 256, h: 256, frames: 1, color: '#4a5d4e', label: 'boss_apc_hull' },
  { key: 'boss_apc_turret', w: 128, h: 128, frames: 1, color: '#3b493e', label: 'boss_apc_turret' },
  { key: 'enemy_drone_walk', w: 128, h: 128, frames: 2, color: '#5b6470', label: 'enemy_drone_walk' },
  { key: 'enemy_drone_attack', w: 128, h: 128, frames: 2, color: '#5b6470', label: 'enemy_drone_attack' },
  { key: 'enemy_drone_hit', w: 128, h: 128, frames: 1, color: '#e0e0e0', label: 'enemy_drone_hit' },
  { key: 'enemy_drone_down', w: 128, h: 128, frames: 1, color: '#696969', label: 'enemy_drone_down' },
  { key: 'enemy_infiltrator_walk', w: 128, h: 128, frames: 2, color: '#5c6440', label: 'enemy_infiltrator_walk' },
  { key: 'enemy_infiltrator_attack', w: 128, h: 128, frames: 2, color: '#5c6440', label: 'enemy_infiltrator_attack' },
  { key: 'enemy_infiltrator_hit', w: 128, h: 128, frames: 1, color: '#e0e0e0', label: 'enemy_infiltrator_hit' },
  { key: 'enemy_infiltrator_down', w: 128, h: 128, frames: 1, color: '#696969', label: 'enemy_infiltrator_down' },
  { key: 'enemy_mortarteam_walk', w: 128, h: 128, frames: 2, color: '#6a5f44', label: 'enemy_mortarteam_walk' },
  { key: 'enemy_mortarteam_attack', w: 128, h: 128, frames: 2, color: '#6a5f44', label: 'enemy_mortarteam_attack' },
  { key: 'enemy_mortarteam_hit', w: 128, h: 128, frames: 1, color: '#e0e0e0', label: 'enemy_mortarteam_hit' },
  { key: 'enemy_mortarteam_down', w: 128, h: 128, frames: 1, color: '#696969', label: 'enemy_mortarteam_down' },
  { key: 'boss_tank_hull', w: 256, h: 256, frames: 1, color: '#5a5138', label: 'boss_tank_hull' },
  { key: 'boss_tank_turret', w: 128, h: 128, frames: 1, color: '#473f2b', label: 'boss_tank_turret' },
  { key: 'boss_post', w: 256, h: 256, frames: 2, color: '#6d5b3a', label: 'boss_post' }, // 온전·부서짐
]

const FX_AND_BOARD_CONTRACTS: AssetContract[] = [
  { key: 'fx_muzzle', w: 32, h: 32, frames: 2, color: '#ffd700', label: 'fx_muzzle' },
  { key: 'fx_wind', w: 128, h: 256, frames: 4, color: '#87ceeb', label: 'fx_wind' },
  { key: 'fx_flame', w: 128, h: 256, frames: 4, color: '#ff4500', label: 'fx_flame' },
  { key: 'fx_explosion', w: 256, h: 256, frames: 6, color: '#ff6347', label: 'fx_explosion' },
  { key: 'fx_heal', w: 128, h: 128, frames: 4, color: '#32cd32', label: 'fx_heal' },
  { key: 'fx_gas', w: 256, h: 256, frames: 4, color: '#7cfc00', label: 'fx_gas' },
  { key: 'mine', w: 64, h: 64, frames: 1, color: '#4682b4', label: 'mine' },
  { key: 'mine_at', w: 64, h: 64, frames: 1, color: '#b0c4de', label: 'mine_at' },
  // 엄폐물 3프레임 = 온전·반파·파괴. 바닥 중앙이 기준점이다 (docs/V2-DESIGN.md §10)
  { key: 'cover_sandbag', w: 128, h: 64, frames: 3, color: '#8a7a55', label: 'cover_sandbag' },
  { key: 'cover_rubble', w: 128, h: 64, frames: 3, color: '#6b6f76', label: 'cover_rubble' },
  { key: 'rank_1', w: 48, h: 48, frames: 1, color: '#a0a0a0', label: 'rank_1' },
  { key: 'rank_2', w: 48, h: 48, frames: 1, color: '#b8b8b8', label: 'rank_2' },
  { key: 'rank_3', w: 48, h: 48, frames: 1, color: '#d0d0d0', label: 'rank_3' },
  { key: 'rank_4', w: 48, h: 48, frames: 1, color: '#ffd700', label: 'rank_4' },
  { key: 'bg_gate', w: 720, h: 1560, frames: 1, color: '#1e252b', label: 'bg_gate' },
  { key: 'bg_hill', w: 720, h: 1560, frames: 1, color: '#33445c', label: 'bg_hill' },
  { key: 'bg_bridge', w: 720, h: 1560, frames: 1, color: '#37566a', label: 'bg_bridge' },
  { key: 'bg_fence', w: 720, h: 1560, frames: 1, color: '#5c5236', label: 'bg_fence' },
  { key: 'bg_buffer', w: 720, h: 1560, frames: 1, color: '#39463a', label: 'bg_buffer' },
  { key: 'bg_barracks', w: 720, h: 1280, frames: 1, color: '#2a2f26', label: 'bg_barracks' },
  { key: 'tile_deploy', w: 128, h: 128, frames: 1, color: '#2e3b2e', label: 'tile_deploy' },
  { key: 'tile_mine', w: 128, h: 128, frames: 1, color: '#3b2e2e', label: 'tile_mine' },
  { key: 'tile_hover', w: 128, h: 128, frames: 1, color: '#3e4e5e', label: 'tile_hover' },
]

const LOBBY_ART_CONTRACTS: AssetContract[] = [
  { key: 'brief_1', w: 720, h: 1280, frames: 1, color: '#222222', label: 'brief_1' },
  { key: 'brief_2', w: 720, h: 1280, frames: 1, color: '#222222', label: 'brief_2' },
  { key: 'brief_3', w: 720, h: 1280, frames: 1, color: '#222222', label: 'brief_3' },
  { key: 'brief_4', w: 720, h: 1280, frames: 1, color: '#222222', label: 'brief_4' },
  { key: 'walk_rook_walk_n', w: 128, h: 128, frames: 6, color: '#4b5320', label: 'walk_rook_walk_n' },
  { key: 'walk_rook_walk_e', w: 128, h: 128, frames: 6, color: '#4b5320', label: 'walk_rook_walk_e' },
  { key: 'walk_rook_walk_s', w: 128, h: 128, frames: 6, color: '#4b5320', label: 'walk_rook_walk_s' },
  { key: 'walk_rook_walk_w', w: 128, h: 128, frames: 6, color: '#4b5320', label: 'walk_rook_walk_w' },
  { key: 'walk_rook_idle', w: 128, h: 128, frames: 8, color: '#4b5320', label: 'walk_rook_idle' },
  { key: 'walk_lee_idle', w: 128, h: 128, frames: 8, color: '#4b5320', label: 'walk_lee_idle' },
  { key: 'walk_park_idle', w: 128, h: 128, frames: 8, color: '#4b5320', label: 'walk_park_idle' },
  { key: 'walk_lee_sit', w: 128, h: 128, frames: 8, color: '#4b5320', label: 'walk_lee_sit' },
  { key: 'walk_park_sit', w: 128, h: 128, frames: 8, color: '#4b5320', label: 'walk_park_sit' },
]

// 처리 도구의 getMaxFrames와 같은 상한. 단일 정적 그림은 기존 최소치를 유지한다.
export function maxAssetFrames(key: string, minimum: number): number {
  if (key.includes('_vet_')) return minimum
  if (/^ally_.*_(idle|attack)$/.test(key)) return 6
  if (/^(ally|enemy)_.*_hit$/.test(key)) return 3
  if (/^ally_.*_(down|promote)$/.test(key)) return 4
  if (/^enemy_.*_(walk|run)$/.test(key)) return 8
  if (/^enemy_.*_(attack|bite|fire|down)$/.test(key)) return 5
  return key === 'boss_apc_hull' ? 2 : minimum
}

export const ASSET_CONTRACTS: AssetContract[] = [
  ...makeAllyContracts(),
  ...ELITE_CONTRACTS,
  ...ENEMY_CONTRACTS,
  ...FX_AND_BOARD_CONTRACTS,
  ...LOBBY_ART_CONTRACTS,
].map((c) => ({ ...c, maxFrames: maxAssetFrames(c.key, c.frames) }))

export const invalidTextures = new Set<string>()

export function createPlaceholderTexture(scene: Scene, contract: AssetContract): void {
  if (scene.textures.exists(contract.key)) {
    return
  }

  const canvas = document.createElement('canvas')
  const totalW = contract.w * contract.frames
  canvas.width = totalW
  canvas.height = contract.h

  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.fillStyle = contract.color
  ctx.fillRect(0, 0, totalW, contract.h)

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)'
  ctx.lineWidth = 1

  const fontSize = Math.max(9, Math.min(13, Math.floor(contract.h / 7)))
  ctx.font = `${fontSize}px sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  for (let f = 0; f < contract.frames; f++) {
    const fx = f * contract.w
    ctx.strokeRect(fx + 0.5, 0.5, contract.w - 1, contract.h - 1)

    ctx.fillStyle = '#ffffff'
    const midY = contract.frames > 1 ? contract.h / 2 - 8 : contract.h / 2
    ctx.fillText(contract.label, fx + contract.w / 2, midY)

    if (contract.frames > 1) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'
      ctx.fillText(`(${f + 1}/${contract.frames})`, fx + contract.w / 2, contract.h / 2 + 10)
    }
  }

  const tex = scene.textures.addCanvas(contract.key, canvas)
  if (tex) {
    for (let f = 0; f < contract.frames; f++) {
      tex.add(f, 0, f * contract.w, 0, contract.w, contract.h)
    }
  }
}

export async function fetchAvailableAssets(): Promise<string[]> {
  try {
    const res = await fetch('/assets/index.json')
    if (!res.ok) return []
    const json = await res.json()
    if (Array.isArray(json)) return json
    return []
  } catch {
    return []
  }
}

export function validateLoadedTexture(scene: Scene, contract: AssetContract): boolean {
  const tex = scene.textures.get(contract.key)
  if (!tex) return false
  const src = tex.getSourceImage()
  if (!src) return false

  const w = src.width
  const h = src.height

  let valid = true
  if (h !== contract.h) {
    console.warn(`[Assets] ${contract.key} height mismatch: expected ${contract.h}, got ${h}`)
    valid = false
  }
  if (w % contract.w !== 0 || w < contract.w * contract.frames || w > contract.w * (contract.maxFrames ?? contract.frames)) {
    console.warn(`[Assets] ${contract.key} width mismatch: expected multiple of ${contract.w} (min ${contract.w * contract.frames}), got ${w}`)
    valid = false
  }

  if (!valid) {
    invalidTextures.add(contract.key)
  }
  return valid
}

export async function loadOrGenerateAssets(scene: Scene): Promise<void> {
  const available = await fetchAvailableAssets()
  const availableSet = new Set(available)

  const toLoad: AssetContract[] = []
  for (const contract of ASSET_CONTRACTS) {
    if (availableSet.has(contract.key)) {
      toLoad.push(contract)
    } else {
      createPlaceholderTexture(scene, contract)
    }
  }

  if (toLoad.length > 0) {
    for (const item of toLoad) {
      scene.load.image(item.key, `/assets/${item.key}.png`)
    }

    await new Promise<void>((resolve) => {
      scene.load.once('complete', () => {
        for (const item of toLoad) {
          validateLoadedTexture(scene, item)
        }
        resolve()
      })
      scene.load.start()
    })
  }
}
