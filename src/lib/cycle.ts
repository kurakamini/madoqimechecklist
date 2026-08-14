import type { Item } from './types'

export const MINUTES_PER_DAY = 24 * 60

/**
 * 現在のサイクル（＝「今日の分」）の開始時刻を返す。
 *
 * リセットは「決まった時刻に全チェックを消す書き込み」ではなく、この境界との
 * 比較で導出する。アプリが起動していない時刻にジョブは走らないため、書き込み
 * 方式では必ず壊れる。
 *
 * 例: リセット 05:00 のとき
 *   8/14 02:00 時点 → 8/13 05:00（まだ「13日の分」）
 *   8/14 09:00 時点 → 8/14 05:00（「14日の分」に切り替わっている）
 */
export function getCycleStart(now: Date, resetTimeMinutes: number): number {
  const minutes = normalizeResetTime(resetTimeMinutes)
  const todayReset = atMinutes(now, 0, minutes)

  if (now.getTime() >= todayReset) return todayReset

  // まだ今日のリセット時刻前なので、サイクルは前日ぶんが継続している。
  // 86_400_000 の減算ではなく日付コンポーネントを1日戻す（DSTのある地域で
  // 1時間ずれるのを避けるため）。
  return atMinutes(now, -1, minutes)
}

/** 次にリセットされる時刻。設定画面での案内に使う。 */
export function getNextReset(now: Date, resetTimeMinutes: number): number {
  const minutes = normalizeResetTime(resetTimeMinutes)
  const todayReset = atMinutes(now, 0, minutes)

  if (now.getTime() < todayReset) return todayReset
  return atMinutes(now, 1, minutes)
}

/** 項目が「今のサイクルで」チェック済みか。永続化された boolean は存在しない。 */
export function isChecked(item: Item, cycleStart: number): boolean {
  return item.checkedAt !== null && item.checkedAt >= cycleStart
}

/** 分数を "HH:MM" に。 */
export function formatResetTime(resetTimeMinutes: number): string {
  const minutes = normalizeResetTime(resetTimeMinutes)
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** "HH:MM" を分数に。解釈できなければ null。 */
export function parseResetTime(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim())
  if (!match) return null

  const h = Number(match[1])
  const m = Number(match[2])
  if (h > 23 || m > 59) return null

  return h * 60 + m
}

function normalizeResetTime(resetTimeMinutes: number): number {
  if (!Number.isFinite(resetTimeMinutes)) return 0
  const rounded = Math.floor(resetTimeMinutes)
  return ((rounded % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
}

/**
 * now のローカル日付から dayOffset 日ずらした日の 00:00 に minutes 分足した時刻。
 * Date コンストラクタは日の繰り上がり・繰り下がりを自分で処理するため、月末・
 * 年末をまたいでも成立する。
 */
function atMinutes(now: Date, dayOffset: number, minutes: number): number {
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + dayOffset,
    0,
    minutes,
    0,
    0,
  ).getTime()
}
