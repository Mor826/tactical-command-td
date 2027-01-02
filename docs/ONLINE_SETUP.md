# オンライン機能セットアップ手順（GA4 ＆ オンライン司令官番付）

`src/engine/Online.js` の先頭にある `ONLINE_CONFIG` に ID と URL を設定するだけで、Google Analytics 4 計測と Google スプレッドシート製オンラインランキングが即稼働します（URL未設定のままでもエラーゼロでローカルランキングが動作します）。

---

## 1. Google Analytics 4（GA4）の設定
- 初期設定として TD 専用ストリームの測定 ID（`G-CEKQ2XGWMY`）を設定済みです（変更したい場合は `src/engine/Online.js` の `GA4_MEASUREMENT_ID` を差し替えてください）。

### 送信されるカスタムイベント
- `game_start`：ニューゲーム／クイックスタート開始時（`mode`, `difficulty`）
- `stage_clear` / `stage_fail`：各作戦終了時（`stage_id`, `rank`, `score`, `difficulty`）
- `campaign_clear`：全15ステージ制圧時（`difficulty`, `final_score`, `sorties`, `ng_plus_cycle`）
- `ranking_submit`：スコア登録時（`online`, `score`, `difficulty`）
- `worldline_link_click`：姉妹作リンク（`taisei_ringi` / `cic`）クリック時（`target`, `source`）

---

## 2. オンライン司令官番付（Google Apps Script）の設定
1. 新規 Google スプレッドシートを作成します（例：シート名「TacticalCommand_TD_Ranking」）。
2. メニュー「拡張機能」→「Apps Script」を開きます。
3. デフォルトのコードを全削除し、`docs/gas_ranking_script.gs` の中身を丸ごと貼り付けて保存します。
4. 右上「デプロイ」→「新しいデプロイ」→ 種類「ウェブアプリ」を選択します。
   - **次のユーザーとして実行**：自分
   - **アクセスできるユーザー**：全員
5. 発行された「ウェブアプリ URL（`https://script.google.com/macros/s/.../exec`）」を `src/engine/Online.js` の `RANKING_API_URL` に貼り付けて GitHub Pages へアップロードすれば完了です！
