import { describe, expect, it } from 'vitest'
import {
  CORRUPT_BACKUP_KEY,
  createInitialState,
  load,
  parseState,
  save,
  STORAGE_KEY,
  validateState,
  type StorageLike,
} from './storage'
import type { AppState } from './types'

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial))
  const storage: StorageLike = {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
  }
  return { storage, map }
}

const validState: AppState = {
  version: 1,
  settings: { resetTimeMinutes: 300 },
  groups: [{ id: 'g1', name: '1階', order: 0 }],
  items: [
    { id: 'i1', groupId: 'g1', label: 'リビングの窓', order: 0, checkedAt: null },
  ],
}

describe('createInitialState', () => {
  it('項目の追加先となる部屋を必ず1つ持つ', () => {
    const state = createInitialState()
    expect(state.groups).toHaveLength(1)
    expect(state.items).toEqual([])
    expect(validateState(state)).not.toBeNull()
  })
})

describe('validateState', () => {
  it('正しい状態を通す', () => {
    expect(validateState(validState)).toEqual(validState)
  })

  it.each([
    ['null', null],
    ['配列', []],
    ['文字列', 'x'],
    ['version 違い', { ...validState, version: 2 }],
    ['settings 欠落', { ...validState, settings: undefined }],
    ['groups 欠落', { ...validState, groups: undefined }],
    ['リセット時刻が範囲外', { ...validState, settings: { resetTimeMinutes: 1440 } }],
    ['リセット時刻が負', { ...validState, settings: { resetTimeMinutes: -1 } }],
    ['部屋が0件', { ...validState, groups: [], items: [] }],
    ['部屋のIDが重複', {
      ...validState,
      groups: [
        { id: 'g1', name: 'a', order: 0 },
        { id: 'g1', name: 'b', order: 1 },
      ],
    }],
    ['項目のIDが重複', {
      ...validState,
      items: [
        { id: 'i1', groupId: 'g1', label: 'a', order: 0, checkedAt: null },
        { id: 'i1', groupId: 'g1', label: 'b', order: 1, checkedAt: null },
      ],
    }],
    ['checkedAt が文字列', {
      ...validState,
      items: [{ id: 'i1', groupId: 'g1', label: 'a', order: 0, checkedAt: 'x' }],
    }],
    ['order 欠落', {
      ...validState,
      items: [{ id: 'i1', groupId: 'g1', label: 'a', checkedAt: null }],
    }],
  ])('%s は弾く', (_name, data) => {
    expect(validateState(data)).toBeNull()
  })

  it('存在しない部屋を指す項目は弾く', () => {
    // 表示できなくなる項目を抱えたまま起動させない。
    expect(
      validateState({
        ...validState,
        items: [
          { id: 'i1', groupId: 'missing', label: 'a', order: 0, checkedAt: null },
        ],
      }),
    ).toBeNull()
  })
})

describe('parseState', () => {
  it('不正なJSONは null', () => {
    expect(parseState('')).toBeNull()
    expect(parseState('{')).toBeNull()
    expect(parseState('123')).toBeNull()
  })
})

describe('load / save', () => {
  it('保存した状態を読み戻せる', () => {
    const { storage } = fakeStorage()
    save(validState, storage)
    expect(load(storage)).toEqual({ state: validState, recovered: false })
  })

  it('未保存なら初期状態を返し、復旧扱いにはしない', () => {
    const { storage } = fakeStorage()
    const result = load(storage)
    expect(result.recovered).toBe(false)
    expect(result.state.items).toEqual([])
  })

  it('壊れたデータは退避してから初期状態にフォールバックする', () => {
    const { storage, map } = fakeStorage({ [STORAGE_KEY]: '{壊れている' })
    const result = load(storage)

    expect(result.recovered).toBe(true)
    expect(result.state.groups).toHaveLength(1)
    expect(map.get(CORRUPT_BACKUP_KEY)).toBe('{壊れている')
  })

  it('保存が例外を投げても操作を止めない', () => {
    const storage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceeded')
      },
    }
    expect(() => save(validState, storage)).not.toThrow()
  })
})
