import { describe, expect, it } from 'vitest'
import {
  formatResetTime,
  getCycleStart,
  getNextReset,
  isChecked,
  parseResetTime,
} from './cycle'
import type { Item } from './types'

const at = (
  y: number,
  m: number,
  d: number,
  h = 0,
  min = 0,
  s = 0,
) => new Date(y, m - 1, d, h, min, s)

const RESET_5AM = 5 * 60

describe('getCycleStart', () => {
  it('リセット時刻の直前は前日のサイクルのまま', () => {
    expect(getCycleStart(at(2026, 8, 14, 4, 59, 59), RESET_5AM)).toBe(
      at(2026, 8, 13, 5).getTime(),
    )
  })

  it('リセット時刻ちょうどで新しいサイクルに切り替わる', () => {
    expect(getCycleStart(at(2026, 8, 14, 5, 0, 0), RESET_5AM)).toBe(
      at(2026, 8, 14, 5).getTime(),
    )
  })

  it('リセット時刻の後は当日のサイクル', () => {
    expect(getCycleStart(at(2026, 8, 14, 9), RESET_5AM)).toBe(
      at(2026, 8, 14, 5).getTime(),
    )
  })

  it('深夜は日付をまたいでも前日のサイクルに属する', () => {
    // 窓を閉めるのは深夜になりがちなので、この挙動が本命のユースケース。
    const before = getCycleStart(at(2026, 8, 13, 23, 30), RESET_5AM)
    const after = getCycleStart(at(2026, 8, 14, 1, 30), RESET_5AM)
    expect(after).toBe(before)
  })

  it('月をまたぐ', () => {
    expect(getCycleStart(at(2026, 9, 1, 2), RESET_5AM)).toBe(
      at(2026, 8, 31, 5).getTime(),
    )
  })

  it('年をまたぐ', () => {
    expect(getCycleStart(at(2027, 1, 1, 3), RESET_5AM)).toBe(
      at(2026, 12, 31, 5).getTime(),
    )
  })

  it('リセット 00:00 なら日付の切り替わりと一致する', () => {
    expect(getCycleStart(at(2026, 8, 14, 0, 0, 0), 0)).toBe(
      at(2026, 8, 14).getTime(),
    )
    expect(getCycleStart(at(2026, 8, 14, 23, 59), 0)).toBe(
      at(2026, 8, 14).getTime(),
    )
  })

  it('範囲外や不正な分数でも落ちない', () => {
    expect(getCycleStart(at(2026, 8, 14, 12), 24 * 60)).toBe(
      at(2026, 8, 14).getTime(),
    )
    // -60 は 23:00 に正規化される。12:00 はその前なので前日のサイクル。
    expect(getCycleStart(at(2026, 8, 14, 12), -60)).toBe(
      at(2026, 8, 13, 23).getTime(),
    )
    expect(getCycleStart(at(2026, 8, 14, 12), Number.NaN)).toBe(
      at(2026, 8, 14).getTime(),
    )
  })
})

describe('getNextReset', () => {
  it('リセット前なら当日、リセット後なら翌日を指す', () => {
    expect(getNextReset(at(2026, 8, 14, 2), RESET_5AM)).toBe(
      at(2026, 8, 14, 5).getTime(),
    )
    expect(getNextReset(at(2026, 8, 14, 9), RESET_5AM)).toBe(
      at(2026, 8, 15, 5).getTime(),
    )
  })
})

describe('isChecked', () => {
  const item = (checkedAt: number | null): Item => ({
    id: 'i1',
    groupId: 'g1',
    label: '窓',
    order: 0,
    checkedAt,
  })

  const cycleStart = at(2026, 8, 14, 5).getTime()

  it('未チェックは false', () => {
    expect(isChecked(item(null), cycleStart)).toBe(false)
  })

  it('サイクル開始より前のチェックは持ち越さない', () => {
    expect(isChecked(item(at(2026, 8, 14, 4, 59).getTime()), cycleStart)).toBe(
      false,
    )
  })

  it('サイクル開始ちょうどと以降のチェックは有効', () => {
    expect(isChecked(item(cycleStart), cycleStart)).toBe(true)
    expect(isChecked(item(at(2026, 8, 14, 23).getTime()), cycleStart)).toBe(true)
  })

  it('何日も開かなくても、次に開いた時点で自動的に外れている', () => {
    const checkedLongAgo = item(at(2026, 8, 1, 22).getTime())
    const now = at(2026, 8, 14, 21)
    expect(isChecked(checkedLongAgo, getCycleStart(now, RESET_5AM))).toBe(false)
  })
})

describe('formatResetTime / parseResetTime', () => {
  it('往復して同じ値になる', () => {
    for (const minutes of [0, 5, 300, 22 * 60 + 30, 23 * 60 + 59]) {
      expect(parseResetTime(formatResetTime(minutes))).toBe(minutes)
    }
  })

  it('不正な入力は null', () => {
    expect(parseResetTime('')).toBeNull()
    expect(parseResetTime('5')).toBeNull()
    expect(parseResetTime('24:00')).toBeNull()
    expect(parseResetTime('12:60')).toBeNull()
    expect(parseResetTime('あ:い')).toBeNull()
  })
})
