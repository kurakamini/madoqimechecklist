# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## プロジェクト概要

家の窓の閉め忘れを防ぐためのチェックリストアプリ。

- チェック対象（窓・鍵など）をユーザーが自分で追加・編集・削除できる
- 項目は部屋ごとにグループ分けする
- チェック状態は **毎日決まった時刻に自動でリセット** される（初期値 05:00、設定で変更可能）
- 個人／家族が自分の端末で使う想定。サーバー・アカウント・同期は持たない

React + TypeScript + Vite の PWA。データは端末の `localStorage` にのみ保存する。

## コマンド

```bash
npm run dev                    # 開発サーバー（http://localhost:5173/madoqimechecklist/）
npm run build                  # tsc -b && vite build
npm run preview                # ビルド結果をローカル確認
npm run lint                   # ESLint
npm test                       # Vitest（watch）
npx vitest run                 # Vitest（1回だけ実行 / CI向け）
npx vitest run src/lib/cycle.test.ts     # 単一ファイル
npx vitest run -t "日付をまたい"          # テスト名で絞り込み
```

`base` が `/madoqimechecklist/` なので、dev サーバーもルートではなくこのパスで開く。

## 設計の中核: リセットを「保存」せず「導出」する

このアプリで一番間違えやすいのがリセット処理。**「毎日◯時にチェックを全部falseに書き戻す」という実装をしてはいけない。** アプリが起動していない時刻（例: 早朝5時）にはそのジョブが走らないため、必ず壊れる。

代わりに `src/lib/cycle.ts` のモデルを使う:

1. チェック状態は boolean ではなく **`checkedAt: number | null`（チェックした時刻のエポックms）** で保持する
2. `getCycleStart(now, resetTimeMinutes)` が **現在のサイクル開始時刻** を返す
   - 例: リセット 05:00、現在 8/14 02:00 → `cycleStart` は 8/13 05:00
   - 例: リセット 05:00、現在 8/14 09:00 → `cycleStart` は 8/14 05:00
3. 「今チェック済みか」は `isChecked(item, cycleStart)` で毎回導出する

永続化されるのは「いつ押したか」だけで、リセットという書き込みは存在しない。アプリを何日開かなくても、次に開いた瞬間に正しい状態が出る。

### 派生する注意点

- **時刻計算はローカルタイムゾーンで、日付コンポーネント演算で行う。** UTCで日付を切ると日本時間の深夜帯でずれる。前日を求めるのに `-86_400_000` を使うとDSTのある地域で1時間ずれるので、`new Date(y, m, d - 1, ...)` で作り直す（`atMinutes()` がこれをやっている）。
- **開きっぱなしのタブが腐る。** `cycleStart` はレンダー時の現在時刻に依存するので、タブを開いたまま日付をまたぐと表示が古くなる。`useNow()` が `visibilitychange` / `focus` / `pageshow` と60秒タイマーで時刻を取り直している。窓閉めアプリは「夜開いて朝また見る」使い方をされるため、これは実際に踏むバグ。
- **リセット時刻の変更は過去を封じる。** 新しい `cycleStart` が過去へ動くと、「昨日の分」として非表示だったチェックが済みとして復活して見える。`setResetTime()` は旧 `cycleStart` より前の `checkedAt` を落としてこれを防ぐ（落ちるのは元々表示されていなかったものだけ）。

`src/lib/cycle.test.ts` と `actions.test.ts` の `setResetTime` セクションがこれらを固定している。時刻まわりを触るときは必ずここを確認する。

## コード構成

ロジックはすべて UI から切り離した純粋関数に置き、そこをテストする。React 側にはロジックを書かない。

- `src/lib/cycle.ts` — サイクル境界の計算とチェック済み判定。最重要
- `src/lib/storage.ts` — `localStorage` の読み書きとバリデーション
- `src/lib/actions.ts` — `(state, args) => state` の状態遷移。部屋／項目のCRUD、並べ替え、チェック操作
- `src/hooks/useAppState.ts` — 状態の保持・永続化・`cycleStart` の導出
- `src/hooks/useNow.ts` — 現在時刻の再評価
- `src/components/` — 表示のみ

## データ

`localStorage` のキー `madoqime:v1` に単一JSONで保存する。部屋と項目はネストせず `groupId` で参照するフラット配列（並べ替えと部屋移動が単純になる）。

```ts
type AppState = {
  version: 1
  settings: { resetTimeMinutes: number }          // 0時からの分数。05:00 → 300
  groups: { id: string; name: string; order: number }[]
  items: {
    id: string
    groupId: string
    label: string
    order: number
    checkedAt: number | null
  }[]
}
```

守るべき不変条件:

- **`version` を必ず持たせる。** 項目をユーザーが育てていくアプリなので、後方互換を壊すと利用者のリストが消える。スキーマを変えるときはバージョンを上げてマイグレーションを書く
- **部屋は常に1つ以上ある。** 0件だと項目の追加先がなくなる。`deleteGroup` は最後の1件を消したとき空の「未分類」を作り直す
- **項目の `groupId` は必ず実在する部屋を指す。** 迷子の項目は表示できないので `validateState` が弾く
- 読み込み時は必ず検証し、壊れていたら初期状態にフォールバックする。その際 **元データを `madoqime:corrupt-backup` に退避してから** 上書きする（黙って消さない）

## UI 方針

夜間に片手のスマホで数秒で終える操作が主用途。

- タップ対象は大きく、チェックは1タップで完結させる（確認ダイアログを挟まない）
- 「全部チェック済みか」がひと目で分かる表示を最上部に置く
- 設定画面は通常操作から分離し、誤操作でリストを壊さないようにする。削除は取り消せないので確認を挟む
- スタイルは `src/styles.css` の素のCSSのみ。UIライブラリは入れない

## デプロイ

`main` への push で `.github/workflows/deploy.yml` が lint → test → build を回し、GitHub Pages へ公開する。リポジトリ側で Settings → Pages → Source を "GitHub Actions" にしておく必要がある。

`vite.config.ts` の `base` は公開URLのサブパスと一致していなければならない。リポジトリ名を変えた場合は `base` と manifest の `start_url` / `scope` も合わせて直す。
