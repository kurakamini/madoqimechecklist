import { useState } from 'react'
import { itemsInGroup, sortedGroups } from '../lib/actions'
import { formatResetTime, getNextReset, parseResetTime } from '../lib/cycle'
import type { AppState, Group } from '../lib/types'

type Props = {
  state: AppState
  now: number
  onSetResetTime: (minutes: number) => void
  onAddGroup: (name: string) => void
  onRenameGroup: (groupId: string, name: string) => void
  onDeleteGroup: (groupId: string) => void
  onMoveGroup: (groupId: string, delta: number) => void
  onAddItem: (groupId: string, label: string) => void
  onRenameItem: (itemId: string, label: string) => void
  onDeleteItem: (itemId: string) => void
  onMoveItem: (itemId: string, delta: number) => void
  onMoveItemToGroup: (itemId: string, groupId: string) => void
  onUncheckAll: () => void
}

export function SettingsScreen(props: Props) {
  const { state, now } = props
  const groups = sortedGroups(state)
  const nextReset = new Date(getNextReset(new Date(now), state.settings.resetTimeMinutes))

  return (
    <div className="screen">
      <section className="card">
        <h2 className="card-title">リセット時刻</h2>
        <input
          type="time"
          className="time-input"
          value={formatResetTime(state.settings.resetTimeMinutes)}
          onChange={(event) => {
            const minutes = parseResetTime(event.target.value)
            if (minutes !== null) props.onSetResetTime(minutes)
          }}
        />
        <p className="hint">
          毎日この時刻にチェックが外れます。次は
          {nextReset.getMonth() + 1}/{nextReset.getDate()}{' '}
          {nextReset.getHours()}:
          {String(nextReset.getMinutes()).padStart(2, '0')} です。
        </p>
        <p className="hint">
          深夜に窓を閉める場合、0:00 より少し後の時刻にしておくと
          「その日の分」が日付をまたいでも途切れません。
        </p>
      </section>

      {groups.map((group, index) => (
        <GroupEditor
          key={group.id}
          group={group}
          groups={groups}
          items={itemsInGroup(state, group.id)}
          isFirst={index === 0}
          isLast={index === groups.length - 1}
          {...props}
        />
      ))}

      <section className="card">
        <h2 className="card-title">部屋を増やす</h2>
        <AddForm
          label="部屋を追加"
          placeholder="1階 / 寝室 など"
          onSubmit={props.onAddGroup}
        />
      </section>

      <section className="card">
        <h2 className="card-title">その他</h2>
        <button
          type="button"
          className="btn"
          onClick={() => {
            if (confirm('今のチェックをすべて外しますか？')) props.onUncheckAll()
          }}
        >
          今のチェックを全部外す
        </button>
      </section>
    </div>
  )
}

function GroupEditor({
  group,
  groups,
  items,
  isFirst,
  isLast,
  onRenameGroup,
  onDeleteGroup,
  onMoveGroup,
  onAddItem,
  onRenameItem,
  onDeleteItem,
  onMoveItem,
  onMoveItemToGroup,
}: Props & {
  group: Group
  groups: Group[]
  items: ReturnType<typeof itemsInGroup>
  isFirst: boolean
  isLast: boolean
}) {
  return (
    <section className="card">
      <div className="row">
        <EditableText
          value={group.name}
          ariaLabel="部屋の名前"
          onCommit={(name) => onRenameGroup(group.id, name)}
        />
        <button
          type="button"
          className="icon-btn"
          aria-label="部屋を上へ"
          disabled={isFirst}
          onClick={() => onMoveGroup(group.id, -1)}
        >
          ↑
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="部屋を下へ"
          disabled={isLast}
          onClick={() => onMoveGroup(group.id, 1)}
        >
          ↓
        </button>
        <button
          type="button"
          className="icon-btn icon-btn--danger"
          aria-label="部屋を削除"
          onClick={() => {
            const message =
              items.length > 0
                ? `「${group.name}」と、その中の${items.length}件の項目を削除しますか？`
                : `「${group.name}」を削除しますか？`
            if (confirm(message)) onDeleteGroup(group.id)
          }}
        >
          ✕
        </button>
      </div>

      {items.map((item, index) => (
        // 項目名は幅を取るので、操作ボタンは別の行に置く（狭い画面で名前が
        // 切れてどれを編集しているか分からなくなるため）。
        <div className="item-editor" key={item.id}>
          <EditableText
            value={item.label}
            ariaLabel="項目の名前"
            onCommit={(label) => onRenameItem(item.id, label)}
          />
          <div className="item-editor-controls">
            {groups.length > 1 && (
              <select
                className="group-select"
                aria-label="所属する部屋"
                value={group.id}
                onChange={(event) => onMoveItemToGroup(item.id, event.target.value)}
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              className="icon-btn push-right"
              aria-label="項目を上へ"
              disabled={index === 0}
              onClick={() => onMoveItem(item.id, -1)}
            >
              ↑
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="項目を下へ"
              disabled={index === items.length - 1}
              onClick={() => onMoveItem(item.id, 1)}
            >
              ↓
            </button>
            <button
              type="button"
              className="icon-btn icon-btn--danger"
              aria-label="項目を削除"
              onClick={() => {
                if (confirm(`「${item.label}」を削除しますか？`)) onDeleteItem(item.id)
              }}
            >
              ✕
            </button>
          </div>
        </div>
      ))}

      <AddForm
        label="項目を追加"
        placeholder="リビングの窓 など"
        onSubmit={(label) => onAddItem(group.id, label)}
      />
    </section>
  )
}

function AddForm({
  label,
  placeholder,
  onSubmit,
}: {
  label: string
  placeholder: string
  onSubmit: (value: string) => void
}) {
  const [value, setValue] = useState('')

  return (
    <form
      className="add-form"
      onSubmit={(event) => {
        event.preventDefault()
        if (value.trim() === '') return
        onSubmit(value)
        setValue('')
      }}
    >
      <input
        type="text"
        className="text-input"
        value={value}
        placeholder={placeholder}
        aria-label={label}
        onChange={(event) => setValue(event.target.value)}
      />
      <button type="submit" className="btn btn--add" disabled={value.trim() === ''}>
        {label}
      </button>
    </form>
  )
}

/**
 * 入力中は自前の値を持ち、確定時にだけ反映する。状態側は空文字を弾くため、
 * 直接束ねると入力を一度空にできなくなる。
 */
function EditableText({
  value,
  ariaLabel,
  onCommit,
}: {
  value: string
  ariaLabel: string
  onCommit: (value: string) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)

  const commit = () => {
    if (draft === null) return
    if (draft.trim() !== '') onCommit(draft)
    setDraft(null)
  }

  return (
    <input
      type="text"
      className="text-input text-input--inline"
      aria-label={ariaLabel}
      value={draft ?? value}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
        if (event.key === 'Escape') setDraft(null)
      }}
    />
  )
}
