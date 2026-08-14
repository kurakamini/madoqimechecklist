export type Group = {
  id: string
  name: string
  order: number
}

export type Item = {
  id: string
  groupId: string
  label: string
  order: number
  /** チェックした時刻のエポックms。未チェックは null。boolean では持たない（cycle.ts 参照）。 */
  checkedAt: number | null
}

export type Settings = {
  /** 0時からの分数。05:00 → 300 */
  resetTimeMinutes: number
}

export type AppState = {
  version: 1
  settings: Settings
  groups: Group[]
  items: Item[]
}

export const CURRENT_VERSION = 1 as const
