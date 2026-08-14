import { useCallback, useEffect, useMemo, useState } from 'react'
import { getCycleStart } from '../lib/cycle'
import { load, save } from '../lib/storage'
import type { AppState } from '../lib/types'
import { useNow } from './useNow'

export type AppStore = {
  state: AppState
  /** 現在時刻（エポックms）。定期的・復帰時に更新される。 */
  now: number
  /** 現在のサイクル開始時刻。チェック済み判定はすべてこれとの比較で決まる。 */
  cycleStart: number
  update: (fn: (state: AppState) => AppState) => void
  /** 保存データが壊れていて初期状態に戻った場合 true。 */
  recovered: boolean
}

export function useAppState(): AppStore {
  // load() は初回レンダーで一度だけ走らせる。
  const [initial] = useState(() => load())
  const [state, setState] = useState<AppState>(initial.state)
  const now = useNow()

  useEffect(() => {
    save(state)
  }, [state])

  const update = useCallback((fn: (state: AppState) => AppState) => {
    setState((current) => fn(current))
  }, [])

  const cycleStart = useMemo(
    () => getCycleStart(new Date(now), state.settings.resetTimeMinutes),
    [now, state.settings.resetTimeMinutes],
  )

  return {
    state,
    now,
    cycleStart,
    update,
    recovered: initial.recovered,
  }
}
