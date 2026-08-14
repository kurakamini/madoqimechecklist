import { describe, expect, it } from 'vitest'
import {
  addGroup,
  addItem,
  countChecked,
  deleteGroup,
  deleteItem,
  itemsInGroup,
  moveGroup,
  moveItem,
  moveItemToGroup,
  renameGroup,
  renameItem,
  setGroupChecked,
  setResetTime,
  sortedGroups,
  toggleItem,
  uncheckAll,
} from './actions'
import { getCycleStart, isChecked } from './cycle'
import { validateState } from './storage'
import type { AppState } from './types'

const at = (y: number, m: number, d: number, h = 0, min = 0) =>
  new Date(y, m - 1, d, h, min)

const RESET_5AM = 5 * 60

function base(): AppState {
  return {
    version: 1,
    settings: { resetTimeMinutes: RESET_5AM },
    groups: [
      { id: 'g1', name: '1階', order: 0 },
      { id: 'g2', name: '2階', order: 1 },
    ],
    items: [
      { id: 'i1', groupId: 'g1', label: 'リビング', order: 0, checkedAt: null },
      { id: 'i2', groupId: 'g1', label: 'キッチン', order: 1, checkedAt: null },
      { id: 'i3', groupId: 'g2', label: '寝室', order: 0, checkedAt: null },
    ],
  }
}

const labels = (state: AppState, groupId: string) =>
  itemsInGroup(state, groupId).map((i) => i.label)

describe('グループ操作', () => {
  it('追加・リネームができ、空文字は無視される', () => {
    let state = addGroup(base(), '  浴室  ')
    expect(sortedGroups(state).map((g) => g.name)).toEqual(['1階', '2階', '浴室'])

    state = renameGroup(state, 'g1', '一階')
    expect(sortedGroups(state)[0].name).toBe('一階')

    expect(addGroup(state, '   ')).toBe(state)
    expect(renameGroup(state, 'g1', '  ')).toBe(state)
  })

  it('削除すると配下の項目も消える', () => {
    const state = deleteGroup(base(), 'g1')
    expect(state.groups.map((g) => g.id)).toEqual(['g2'])
    expect(state.items.map((i) => i.id)).toEqual(['i3'])
  })

  it('最後の部屋を削除しても追加先が残る', () => {
    let state = deleteGroup(base(), 'g1')
    state = deleteGroup(state, 'g2')

    expect(state.groups).toHaveLength(1)
    expect(state.items).toEqual([])
    expect(validateState(state)).not.toBeNull()
  })

  it('並べ替えができ、端では何も起きない', () => {
    const state = moveGroup(base(), 'g2', -1)
    expect(sortedGroups(state).map((g) => g.id)).toEqual(['g2', 'g1'])

    const unchanged = base()
    expect(moveGroup(unchanged, 'g1', -1)).toBe(unchanged)
    expect(moveGroup(unchanged, 'g2', 1)).toBe(unchanged)
  })
})

describe('項目操作', () => {
  it('追加は末尾に入り、空文字と存在しない部屋は無視される', () => {
    const state = addItem(base(), 'g1', ' 洗面所 ')
    expect(labels(state, 'g1')).toEqual(['リビング', 'キッチン', '洗面所'])

    const unchanged = base()
    expect(addItem(unchanged, 'g1', '  ')).toBe(unchanged)
    expect(addItem(unchanged, 'missing', '窓')).toBe(unchanged)
  })

  it('リネームと削除', () => {
    let state = renameItem(base(), 'i1', '居間')
    expect(state.items.find((i) => i.id === 'i1')?.label).toBe('居間')

    state = deleteItem(state, 'i1')
    expect(state.items.map((i) => i.id)).toEqual(['i2', 'i3'])
  })

  it('別の部屋へ移すと移動先の末尾に入る', () => {
    const state = moveItemToGroup(base(), 'i1', 'g2')
    expect(labels(state, 'g1')).toEqual(['キッチン'])
    expect(labels(state, 'g2')).toEqual(['寝室', 'リビング'])
    expect(validateState(state)).not.toBeNull()
  })

  it('同じ部屋の中だけで並べ替わる', () => {
    const state = moveItem(base(), 'i2', -1)
    expect(labels(state, 'g1')).toEqual(['キッチン', 'リビング'])
    expect(labels(state, 'g2')).toEqual(['寝室'])

    const unchanged = base()
    // 他の部屋があっても、その部屋の端を越えては動かない。
    expect(moveItem(unchanged, 'i3', 1)).toBe(unchanged)
  })
})

describe('チェック', () => {
  const now = at(2026, 8, 14, 23)
  const cycleStart = getCycleStart(now, RESET_5AM)

  it('トグルでチェックと解除ができる', () => {
    let state = toggleItem(base(), 'i1', now.getTime(), cycleStart)
    expect(isChecked(state.items[0], cycleStart)).toBe(true)

    state = toggleItem(state, 'i1', now.getTime(), cycleStart)
    expect(state.items[0].checkedAt).toBeNull()
  })

  it('前サイクルのチェックが残っている項目はトグルで「済み」になる', () => {
    // 表示上は未チェックなので、押したらチェックが付くのが期待動作。
    const stale = base()
    stale.items[0].checkedAt = at(2026, 8, 10, 22).getTime()

    const state = toggleItem(stale, 'i1', now.getTime(), cycleStart)
    expect(isChecked(state.items[0], cycleStart)).toBe(true)
  })

  it('部屋の一括チェックと解除', () => {
    let state = setGroupChecked(base(), 'g1', true, now.getTime())
    expect(countChecked(itemsInGroup(state, 'g1'), cycleStart)).toEqual({
      done: 2,
      total: 2,
    })
    expect(countChecked(itemsInGroup(state, 'g2'), cycleStart)).toEqual({
      done: 0,
      total: 1,
    })

    state = setGroupChecked(state, 'g1', false, now.getTime())
    expect(countChecked(itemsInGroup(state, 'g1'), cycleStart).done).toBe(0)
  })

  it('全部外す', () => {
    const state = uncheckAll(setGroupChecked(base(), 'g1', true, now.getTime()))
    expect(state.items.every((i) => i.checkedAt === null)).toBe(true)
  })
})

describe('setResetTime', () => {
  it('リセット時刻を更新する', () => {
    const state = setResetTime(base(), 22 * 60, at(2026, 8, 14, 12))
    expect(state.settings.resetTimeMinutes).toBe(22 * 60)
  })

  it('範囲外の値は無視する', () => {
    const unchanged = base()
    expect(setResetTime(unchanged, -1, at(2026, 8, 14, 12))).toBe(unchanged)
    expect(setResetTime(unchanged, 24 * 60, at(2026, 8, 14, 12))).toBe(unchanged)
    expect(setResetTime(unchanged, Number.NaN, at(2026, 8, 14, 12))).toBe(unchanged)
  })

  it('サイクル開始が過去へ動いても、昨日のチェックは復活しない', () => {
    // リセット 05:00・現在 8/14 09:00 → サイクル開始は 8/14 05:00。
    // 8/13 23:00 のチェックは「昨日の分」として非表示になっている。
    const now = at(2026, 8, 14, 9)
    const state = base()
    state.items[0].checkedAt = at(2026, 8, 13, 23).getTime()
    expect(isChecked(state.items[0], getCycleStart(now, RESET_5AM))).toBe(false)

    // リセットを 22:00 に変えるとサイクル開始は 8/13 22:00 まで戻る。
    const next = setResetTime(state, 22 * 60, now)
    expect(getCycleStart(now, 22 * 60)).toBeLessThan(
      getCycleStart(now, RESET_5AM),
    )
    expect(next.items[0].checkedAt).toBeNull()
    expect(isChecked(next.items[0], getCycleStart(now, 22 * 60))).toBe(false)
  })

  it('現サイクル中のチェックは時刻変更で失われない', () => {
    const now = at(2026, 8, 14, 9)
    const state = base()
    state.items[0].checkedAt = at(2026, 8, 14, 8).getTime()

    const next = setResetTime(state, 22 * 60, now)
    expect(next.items[0].checkedAt).toBe(state.items[0].checkedAt)
  })

  it('サイクル開始が先へ動く場合はそのまま（境界比較だけで自然に外れる）', () => {
    const now = at(2026, 8, 14, 12)
    const state = base()
    state.items[0].checkedAt = at(2026, 8, 14, 6).getTime()

    const next = setResetTime(state, 10 * 60, now)
    expect(next.items[0].checkedAt).toBe(state.items[0].checkedAt)
    expect(isChecked(next.items[0], getCycleStart(now, 10 * 60))).toBe(false)
  })
})
