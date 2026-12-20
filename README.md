# LOGOCOCO v5

LOGOTOPIAのロゴマーケットプレイス。GitHub Pagesで公開する静的フロントエンドです。

## v5の変更点
- カラーの選択肢に「その他」を追加。
- 商品詳細の「キープ」を押しても一覧へ移動せず、商品詳細ページに留まるよう変更。
- ヘッダー右端に常時表示される「出品管理」ボタンを削除。ログイン中のみアカウントナビ内に出品管理を表示。
- 画像の順序変更を上下ボタン式からドラッグ＆ドロップ式に変更。PCではドラッグ、タッチ端末では画像を押したまま移動して並べ替え。
- 商品一覧は画面復帰時と30秒ごとに商品情報を再取得し、手動更新なしでも新規出品などを反映。
- 出品管理画面から閲覧数の表示を削除。
- 出品管理ではSOLD OUT商品を常に最上部に表示。

## 継続仕様
- メイン画像1枚必須、サブ画像最大7枚・任意。
- サブ画像は複数回に分けて追加選択可能。
- SOLD OUT商品は編集不可、削除可能。

## 公開
GitHub Pagesで `main` ブランチのルートを公開します。Supabase接続設定は `assets/config.js` にあります。ブラウザ公開用のpublishable/anon keyのみを設定してください。Secret/service_role keyは絶対に置かないでください。


## LOGOCOCO v6
- 公式SVGロゴをヘッダーに反映。
- ログイン／出品管理ボタンをピンク、ログアウトを白に統一。
- 新規出品フォーム・ログイン・出品管理を表示中は商品一覧の自動更新を停止。30秒更新は一覧／キープ一覧のみ。
- SOLD OUT商品を独立した最上部セクションに分離。
- 新規出品時の登録／画像保存エラーをコンソールに詳細出力し、画像保存失敗時は新規商品レコードをロールバック。


## v17
- Added a dedicated mobile hero composition. On screens up to 620px, the desktop-wide artwork is replaced by readable HTML typography, a logo-collage crop, and a full-width search CTA.
- Desktop hero artwork and its button-only search link remain unchanged.
- Existing product, seller, authentication, and Supabase behavior is retained from v16.


## LOGOCOCO v18
- PC版メインビジュアルを、ユーザー提供の最新画像 `メインビジュアル(1).jpg` に差し替え。画像データは色調整せず、そのまま使用。
- スマートフォン版のロゴコラージュも、同じ提供画像のロゴ面から切り出して作成。別デザインの画像や別色の文字は使用しない。
- スマートフォン版の見出し・ボタンはHTMLで読みやすいサイズを維持し、ブランドピンクは `#E50051` を使用。
- PC版の「ロゴを探す」は画像内ボタン部分だけをリンク領域として維持。スマートフォン版は独立した検索ボタン。
- 商品・出品管理・認証・Supabase処理はv17から引き継ぎ。


## LOGOCOCO v19
- ログイン画面を出品者向けに明確化。「いるところ」と共通アカウントでログインすることを説明。
- 新規登録ボタンを追加し、「いるところ」のデザイナー登録ページへ誘導。
- 購入者・出品者・機能に分けたFAQページを追加。
- フッターとログイン画面からFAQへ移動できるように変更。
- 商品閲覧・購入相談に会員登録やログインは不要であることを明記。


## v26
- 修正: サブ画像プレビュー要素の `draggable` が `false` になっており、PCのHTML Drag and Dropが開始できなかった問題を修正。`draggable="true"` に変更。
- キャッシュ対策: CSS/JSの参照クエリを `v=26` に更新。
