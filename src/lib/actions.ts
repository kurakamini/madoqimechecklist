import { getCycleStart, isChecked, MINUTES_PER_DAY } from './cycle'
import { newId } from './storage'
import type { AppState, Group, Item } from './types'

/* ---------- 参照用 ---------- */

export function sortedGroups(state: AppState): Group[] {
  return [...state.groups].sort((a, b) => a.order - b.order)
}

export function itemsInGroup(state: AppState, groupId: string): Item[] {
  return state.items
    .filter((i) => i.groupId === groupId)
    .sort((a, b) => a.order - b.order)
}

export function countChecked(items: Item[], cycleStart: number) {
  const done = items.filter((i) => isChecked(i, cycleStart)).length
  return { done, total: items.length }
}

/* ---------- グループ ---------- */

export function addGroup(state: AppState, name: string): AppState {
  const trimmed = name.trim()
  if (trimmed === '') return state

  const order = nextOrder(state.groups)
  return {
    ...state,
    groups: [...state.groups, { id: newId(), name: trimmed, order }],
  }
}

export function renameGroup(
  state: AppState,
  groupId: string,
  name: string,
): AppState {
  const trimmed = name.trim()
  if (trimmed === '') return state

  return {
    ...state,
    groups: state.groups.map((g) =>
      g.id === groupId ? { ...g, name: trimmed } : g,
    ),
  }
}

/** 部屋を削除すると配下の項目も消える。UI 側で確認を取ること。 */
export function deleteGroup(state: AppState, groupId: string): AppState {
  const groups = state.groups.filter((g) => g.id !== groupId)

  // 項目の追加先が必ず1つは要るので、最後の1件を消した場合は空の部屋を作り直す。
  if (groups.length === 0) {
    return {
      ...state,
      groups: [{ id: newId(), name: '未分類', order: 0 }],
      items: [],
    }
  }

  return {
    ...state,
    groups: reindex(groups),
    items: state.items.filter((i) => i.groupId !== groupId),
  }
}

/** delta = -1 で上へ、+1 で下へ。 */
export function moveGroup(
  state: AppState,
  groupId: string,
  delta: number,
): AppState {
  const moved = moveWithin(sortedGroups(state), groupId, delta)
  return moved ? { ...state, groups: moved } : state
}

/* ---------- 項目 ---------- */

export function addItem(
  state: AppState,
  groupId: string,
  label: string,
): AppState {
  const trimmed = label.trim()
  if (trimmed === '') return state
  if (!state.groups.some((g) => g.id === groupId)) return state

  const order = nextOrder(itemsInGroup(state, groupId))
  return {
    ...state,
    items: [
      ...state.items,
      { id: newId(), groupId, label: trimmed, order, checkedAt: null },
    ],
  }
}

export function renameItem(
  state: AppState,
  itemId: string,
  label: string,
): AppState {
  const trimmed = label.trim()
  if (trimmed === '') return state

  return {
    ...state,
    items: state.items.map((i) =>
      i.id === itemId ? { ...i, label: trimmed } : i,
    ),
  }
}

export function deleteItem(state: AppState, itemId: string): AppState {
  return { ...state, items: state.items.filter((i) => i.id !== itemId) }
}

export function moveItemToGroup(
  state: AppState,
  itemId: string,
  groupId: string,
): AppState {
  const item = state.items.find((i) => i.id === itemId)
  if (!item || item.groupId === groupId) return state
  if (!state.groups.some((g) => g.id === groupId)) return state

  const order = nextOrder(itemsInGroup(state, groupId))
  return {
    ...state,
    items: state.items.map((i) =>
      i.id === itemId ? { ...i, groupId, order } : i,
    ),
  }
}

/** 同じ部屋の中で並べ替える。delta = -1 で上へ、+1 で下へ。 */
export function moveItem(
  state: AppState,
  itemId: string,
  delta: number,
): AppState {
  const item = state.items.find((i) => i.id === itemId)
  if (!item) return state

  const moved = moveWithin(itemsInGroup(state, item.groupId), itemId, delta)
  if (!moved) return state

  const byId = new Map(moved.map((i) => [i.id, i]))
  return {
    ...state,
    items: state.items.map((i) => byId.get(i.id) ?? i),
  }
}

/* ---------- チェック ---------- */

export function toggleItem(
  state: AppState,
  itemId: string,
  now: number,
  cycleStart: number,
): AppState {
  return {
    ...state,
    items: state.items.map((i) =>
      i.id === itemId
        ? { ...i, checkedAt: isChecked(i, cycleStart) ? null : now }
        : i,
    ),
  }
}

/** 部屋をまとめてチェック／解除する。 */
export function setGroupChecked(
  state: AppState,
  groupId: string,
  checked: boolean,
  now: number,
): AppState {
  return {
    ...state,
    items: state.items.map((i) =>
      i.groupId === groupId ? { ...i, checkedAt: checked ? now : null } : i,
    ),
  }
}

/** 手動で全部外す。 */
export function uncheckAll(state: AppState): AppState {
  return {
    ...state,
    items: state.items.map((i) => (i.checkedAt === null ? i : { ...i, checkedAt: null })),
  }
}

/* ---------- 設定 ---------- */

/**
 * リセット時刻を変更する。
 *
 * 新しいサイクル開始が過去へ動くと、「昨日の分」として非表示になっていた
 * チェックが済みとして復活して見える。これを防ぐため、旧サイクル開始より前の
 * チェックは変更時に落とす。落ちるのは元々表示されていなかったものだけ。
 */
export function setResetTime(
  state: AppState,
  resetTimeMinutes: number,
  now: Date,
): AppState {
  if (!Number.isFinite(resetTimeMinutes)) return state

  const minutes = Math.floor(resetTimeMinutes)
  if (minutes < 0 || minutes >= MINUTES_PER_DAY) return state

  const previousCycleStart = getCycleStart(now, state.settings.resetTimeMinutes)
  const nextCycleStart = getCycleStart(now, minutes)

  const items =
    nextCycleStart < previousCycleStart
      ? state.items.map((i) =>
          i.checkedAt !== null && i.checkedAt < previousCycleStart
            ? { ...i, checkedAt: null }
            : i,
        )
      : state.items

  return { ...state, settings: { resetTimeMinutes: minutes }, items }
}

/* ---------- 内部 ---------- */

function nextOrder(entries: { order: number }[]): number {
  return entries.reduce((max, e) => Math.max(max, e.order + 1), 0)
}

function reindex<T extends { order: number }>(entries: T[]): T[] {
  return [...entries]
    .sort((a, b) => a.order - b.order)
    .map((e, index) => ({ ...e, order: index }))
}

/** 並び替え済み配列の中で1つ動かし、order を振り直して返す。動かせなければ null。 */
function moveWithin<T extends { id: string; order: number }>(
  ordered: T[],
  id: string,
  delta: number,
): T[] | null {
  const from = ordered.findIndex((e) => e.id === id)
  if (from === -1) return null

  const to = from + delta
  if (to < 0 || to >= ordered.length) return null

  const next = [...ordered]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next.map((e, index) => ({ ...e, order: index }))
}
