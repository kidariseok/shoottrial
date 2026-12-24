import { describe, it, expect } from 'vitest'
import { ASSET_CONTRACTS, CARDS } from '../src/assets'

describe('에셋 계약 표 (docs/ART.md §4)', () => {
  it('계약 표에 중복 키가 없다', () => {
    const keys = ASSET_CONTRACTS.map((c) => c.key)
    const set = new Set(keys)
    expect(set.size).toBe(keys.length)
  })

  it('모든 아군 카드의 7개 키가 모두 존재한다', () => {
    const keys = new Set(ASSET_CONTRACTS.map((c) => c.key))
    for (const card of CARDS) {
      expect(keys.has(`ally_${card}_idle`)).toBe(true)
      expect(keys.has(`ally_${card}_attack`)).toBe(true)
      expect(keys.has(`ally_${card}_hit`)).toBe(true)
      expect(keys.has(`ally_${card}_down`)).toBe(true)
      expect(keys.has(`ally_${card}_promote`)).toBe(true)
      expect(keys.has(`card_${card}`)).toBe(true)
      expect(keys.has(`icon_${card}`)).toBe(true)
    }
  })

  it('병장 12종은 동작별 프레임 수가 고정이다', () => {
    const byKey = new Map(ASSET_CONTRACTS.map((c) => [c.key, c]))
    for (const card of CARDS) {
      for (const [action, frames] of Object.entries({ idle: 2, attack: 3, hit: 1, down: 1, promote: 4 })) {
        expect(byKey.get(`ally_${card}_vet_${action}`)).toMatchObject({ w: 128, h: 128, frames, maxFrames: frames })
      }
    }
  })

  it('적 키가 모두 존재한다', () => {
    const keys = new Set(ASSET_CONTRACTS.map((c) => c.key))
    const expectedEnemies = [
      'enemy_inf_walk',
      'enemy_inf_attack',
      'enemy_inf_down',
      'enemy_inf_hit',
      'enemy_dog_hit',
      'enemy_rpg_hit',
      'enemy_dog_run',
      'enemy_dog_bite',
      'enemy_dog_down',
      'enemy_rpg_walk',
      'enemy_rpg_fire',
      'enemy_rpg_down',
      ...['mgteam', 'sapper', 'commander'].flatMap((id) => ['walk', 'attack', 'hit', 'down'].map((s) => `enemy_${id}_${s}`)),
      'boss_apc_hull',
      'boss_apc_turret',
    ]
    for (const k of expectedEnemies) {
      expect(keys.has(k)).toBe(true)
    }
  })

  it('v2 적 3종의 4개 동작과 엄폐물 2종이 약속한 크기로 존재한다 (docs/V2-DESIGN.md §10)', () => {
    const byKey = new Map(ASSET_CONTRACTS.map((c) => [c.key, c]))
    for (const unit of ['assault', 'shield', 'marksman']) {
      for (const act of ['walk', 'attack', 'hit', 'down']) {
        expect(byKey.get(`enemy_${unit}_${act}`)).toMatchObject({ w: 128, h: 128 })
      }
    }
    for (const key of ['cover_sandbag', 'cover_rubble']) {
      expect(byKey.get(key)).toMatchObject({ w: 128, h: 64, frames: 3, maxFrames: 3 })
    }
  })

  it('이펙트·판·UI 16종이 모두 존재한다', () => {
    const keys = new Set(ASSET_CONTRACTS.map((c) => c.key))
    const expectedOthers = [
      'fx_muzzle',
      'fx_wind',
      'fx_flame',
      'fx_explosion',
      'fx_heal',
      'fx_gas',
      'mine',
      'mine_at',
      'rank_1',
      'rank_2',
      'rank_3',
      'rank_4',
      'bg_gate',
      'tile_deploy',
      'tile_mine',
      'tile_hover',
    ]
    for (const k of expectedOthers) {
      expect(keys.has(k)).toBe(true)
    }
  })

  it('총 키 개수가 214개이고 모든 규격(w, h, frames)이 유효하다', () => {
    expect(ASSET_CONTRACTS.length).toBe(214)
    for (const item of ASSET_CONTRACTS) {
      expect(item.w).toBeGreaterThan(0)
      expect(item.h).toBeGreaterThan(0)
      expect(item.frames).toBeGreaterThan(0)
      expect(item.label.length).toBeGreaterThan(0)
    }
  })
})
