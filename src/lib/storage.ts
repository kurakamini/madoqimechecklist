import { CURRENT_VERSION, type AppState, type Group, type Item } from './types'

export const STORAGE_KEY = 'madoqime:v1'
/** 壊れたデータを黙って捨てないための退避先。 */
export const CORRUPT_BACKUP_KEY = 'madoqime:corrupt-backup'

export const DEFAULT_RESET_TIME_MINUTES = 5 * 60

export function createInitialState(): AppState {
  return {
    version: CURRENT_VERSION,
    settings: { resetTimeMinutes: DEFAULT_RESET_TIME_MINUTES },
    // グループが0件だと項目を追加できる先がなくなるので、必ず1つ用意しておく。
    groups: [{ id: newId(), name: '未分類', order: 0 }],
    items: [],
  }
}

export type LoadResult = {
  state: AppState
  /** 保存データが読めずに初期状態へフォールバックした場合 true。 */
  recovered: boolean
}

export function load(storage: StorageLike = safeLocalStorage()): LoadResult {
  let raw: string | null = null
  try {
    raw = storage.getItem(STORAGE_KEY)
  } catch {
    return { state: createInitialState(), recovered: false }
  }

  if (raw === null) return { state: createInitialState(), recovered: false }

  const parsed = parseState(raw)
  if (parsed) return { state: parsed, recovered: false }

  // 利用者が育てたリストを黙って上書きしない。復旧できる形で残す。
  try {
    storage.setItem(CORRUPT_BACKUP_KEY, raw)
  } catch {
    /* 退避に失敗しても起動は続ける */
  }
  return { state: createInitialState(), recovered: true }
}

export function save(
  state: AppState,
  storage: StorageLike = safeLocalStorage(),
): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // 容量超過やプライベートモードでも操作自体は続行できるようにする。
  }
}

/** JSON文字列を検証して AppState にする。読めなければ null。 */
export function parseState(raw: string): AppState | null {
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }
  return validateState(data)
}

export function validateState(data: unknown): AppState | null {
  if (!isRecord(data)) return null
  if (data.version !== CURRENT_VERSION) return null

  const settings = data.settings
  if (!isRecord(settings)) return null
  const resetTimeMinutes = settings.resetTimeMinutes
  if (
    typeof resetTimeMinutes !== 'number' ||
    !Number.isFinite(resetTimeMinutes) ||
    resetTimeMinutes < 0 ||
    resetTimeMinutes >= 24 * 60
  ) {
    return null
  }

  if (!Array.isArray(data.groups) || !Array.isArray(data.items)) return null

  const groups: Group[] = []
  for (const raw of data.groups) {
    if (!isRecord(raw)) return null
    if (typeof raw.id !== 'string' || raw.id === '') return null
    if (typeof raw.name !== 'string') return null
    if (typeof raw.order !== 'number' || !Number.isFinite(raw.order)) return null
    groups.push({ id: raw.id, name: raw.name, order: raw.order })
  }

  const groupIds = new Set(groups.map((g) => g.id))
  if (groupIds.size !== groups.length) return null

  const items: Item[] = []
  for (const raw of data.items) {
    if (!isRecord(raw)) return null
    if (typeof raw.id !== 'string' || raw.id === '') return null
    if (typeof raw.groupId !== 'string') return null
    if (typeof raw.label !== 'string') return null
    if (typeof raw.order !== 'number' || !Number.isFinite(raw.order)) return null
    if (
      raw.checkedAt !== null &&
      (typeof raw.checkedAt !== 'number' || !Number.isFinite(raw.checkedAt))
    ) {
      return null
    }
    // 所属先を失った項目は表示できなくなるので不正として扱う。
    if (!groupIds.has(raw.groupId)) return null

    items.push({
      id: raw.id,
      groupId: raw.groupId,
      label: raw.label,
      order: raw.order,
      checkedAt: raw.checkedAt,
    })
  }

  if (new Set(items.map((i) => i.id)).size !== items.length) return null
  // 項目の追加先が必要。
  if (groups.length === 0) return null

  return {
    version: CURRENT_VERSION,
    settings: { resetTimeMinutes },
    groups,
    items,
  }
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

const memoryStorage = (): StorageLike => {
  const map = new Map<string, string>()
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
  }
}

let fallback: StorageLike | null = null

function safeLocalStorage(): StorageLike {
  try {
    if (typeof localStorage !== 'undefined') return localStorage
  } catch {
    /* プライベートモード等でアクセス自体が例外になる場合がある */
  }
  fallback ??= memoryStorage()
  return fallback
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
