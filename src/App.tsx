import { useState } from 'react'
import { Budgie } from './components/Budgie'
import { ChecklistScreen } from './components/ChecklistScreen'
import { SettingsScreen } from './components/SettingsScreen'
import { useAppState } from './hooks/useAppState'
import {
  addGroup,
  addItem,
  deleteGroup,
  deleteItem,
  moveGroup,
  moveItem,
  moveItemToGroup,
  renameGroup,
  renameItem,
  setGroupChecked,
  setResetTime,
  toggleItem,
  uncheckAll,
} from './lib/actions'

type Tab = 'check' | 'settings'

export default function App() {
  const { state, now, cycleStart, update, recovered } = useAppState()
  const [tab, setTab] = useState<Tab>('check')

  return (
    <div className="app">
      <header className="app-header">
        <Budgie className="app-mascot" />
        <h1 className="app-title">窓閉めチェック</h1>
        <button
          type="button"
          className="tab-btn"
          onClick={() => setTab(tab === 'check' ? 'settings' : 'check')}
        >
          {tab === 'check' ? '設定' : '閉じる'}
        </button>
      </header>

      {recovered && (
        <p className="notice">
          保存データを読み込めなかったため、初期状態で開いています。元のデータは
          madoqime:corrupt-backup に残してあります。
        </p>
      )}

      {tab === 'check' ? (
        <ChecklistScreen
          state={state}
          now={now}
          cycleStart={cycleStart}
          onToggleItem={(itemId) =>
            update((s) => toggleItem(s, itemId, Date.now(), cycleStart))
          }
          onSetGroupChecked={(groupId, checked) =>
            update((s) => setGroupChecked(s, groupId, checked, Date.now()))
          }
        />
      ) : (
        <SettingsScreen
          state={state}
          now={now}
          onSetResetTime={(minutes) =>
            update((s) => setResetTime(s, minutes, new Date()))
          }
          onAddGroup={(name) => update((s) => addGroup(s, name))}
          onRenameGroup={(groupId, name) =>
            update((s) => renameGroup(s, groupId, name))
          }
          onDeleteGroup={(groupId) => update((s) => deleteGroup(s, groupId))}
          onMoveGroup={(groupId, delta) =>
            update((s) => moveGroup(s, groupId, delta))
          }
          onAddItem={(groupId, label) => update((s) => addItem(s, groupId, label))}
          onRenameItem={(itemId, label) =>
            update((s) => renameItem(s, itemId, label))
          }
          onDeleteItem={(itemId) => update((s) => deleteItem(s, itemId))}
          onMoveItem={(itemId, delta) => update((s) => moveItem(s, itemId, delta))}
          onMoveItemToGroup={(itemId, groupId) =>
            update((s) => moveItemToGroup(s, itemId, groupId))
          }
          onUncheckAll={() => update(uncheckAll)}
        />
      )}
    </div>
  )
}
