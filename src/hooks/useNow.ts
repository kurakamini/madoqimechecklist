import { useEffect, useState } from 'react'

/**
 * 現在時刻を返し、定期的・復帰時に取り直す。
 *
 * サイクル境界は「今の時刻」から毎回導出しているので、時刻を更新しないと
 * 開きっぱなしのタブが古い状態を表示し続ける。夜に開いて朝また見る使い方を
 * されるアプリなので、これは実際に踏む。
 */
export function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const tick = () => setNow(Date.now())

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') tick()
    }

    const id = window.setInterval(tick, intervalMs)
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('focus', tick)
    // iOS の bfcache から戻った場合は focus が来ないことがある。
    window.addEventListener('pageshow', tick)

    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('focus', tick)
      window.removeEventListener('pageshow', tick)
    }
  }, [intervalMs])

  return now
}
