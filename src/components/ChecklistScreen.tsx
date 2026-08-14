import { countChecked, itemsInGroup, sortedGroups } from '../lib/actions'
import { getNextReset, isChecked } from '../lib/cycle'
import type { AppState, Item } from '../lib/types'
import { Budgie } from './Budgie'

type Props = {
  state: AppState
  now: number
  cycleStart: number
  onToggleItem: (itemId: string) => void
  onSetGroupChecked: (groupId: string, checked: boolean) => void
}

export function ChecklistScreen({
  state,
  now,
  cycleStart,
  onToggleItem,
  onSetGroupChecked,
}: Props) {
  const groups = sortedGroups(state)
  const total = countChecked(state.items, cycleStart)
  const allDone = total.total > 0 && total.done === total.total

  return (
    <div className="screen">
      <section className={`summary ${allDone ? 'summary--done' : ''}`}>
        {total.total === 0 ? (
          <>
            <Budgie className="summary-mascot" />
            <p className="summary-empty">
              まだ項目がありません。設定から窓を追加してください。
            </p>
          </>
        ) : (
          <>
            <p className="summary-count">
              <strong>{total.done}</strong>
              <span className="summary-slash">/</span>
              {total.total}
            </p>
            <p className="summary-label">
              {allDone ? '全部閉まっています' : `残り ${total.total - total.done} か所`}
            </p>
            <div
              className="summary-bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={total.total}
              aria-valuenow={total.done}
              aria-label="チェック済みの数"
            >
              <div
                className="summary-bar-fill"
                style={{ width: `${(total.done / total.total) * 100}%` }}
              />
            </div>
          </>
        )}
      </section>

      {groups.map((group) => {
        const items = itemsInGroup(state, group.id)
        const count = countChecked(items, cycleStart)
        const groupDone = count.total > 0 && count.done === count.total

        return (
          <section className="group" key={group.id}>
            <div className="group-header">
              <h2 className="group-name">{group.name}</h2>
              <span
                className={`group-count ${groupDone ? 'group-count--done' : ''}`}
              >
                {count.done}/{count.total}
              </span>
              {count.total > 0 && (
                <button
                  type="button"
                  className="group-bulk"
                  onClick={() => onSetGroupChecked(group.id, !groupDone)}
                >
                  {groupDone ? '解除' : '全部'}
                </button>
              )}
            </div>

            {items.length === 0 ? (
              <p className="group-empty">項目なし</p>
            ) : (
              <ul className="items">
                {items.map((item) => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    checked={isChecked(item, cycleStart)}
                    onToggle={() => onToggleItem(item.id)}
                  />
                ))}
              </ul>
            )}
          </section>
        )
      })}

      <p className="next-reset">
        次のリセット: {formatNextReset(now, state.settings.resetTimeMinutes)}
      </p>
    </div>
  )
}

function ItemRow({
  item,
  checked,
  onToggle,
}: {
  item: Item
  checked: boolean
  onToggle: () => void
}) {
  return (
    <li>
      <button
        type="button"
        className={`item ${checked ? 'item--checked' : ''}`}
        onClick={onToggle}
        aria-pressed={checked}
      >
        <span className="item-box" aria-hidden="true">
          {checked ? '✓' : ''}
        </span>
        <span className="item-label">{item.label}</span>
      </button>
    </li>
  )
}

function formatNextReset(now: number, resetTimeMinutes: number): string {
  const next = new Date(getNextReset(new Date(now), resetTimeMinutes))
  const today = new Date(now)
  const isTomorrow = next.getDate() !== today.getDate()
  const time = `${next.getHours()}:${String(next.getMinutes()).padStart(2, '0')}`
  return `${isTomorrow ? '明日' : '今日'} ${time}`
}
