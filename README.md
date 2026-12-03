# 九州たんけんダーツ｜Firebaseコードマップ

「今日はどこに行こう？」

九州の行き先を、ダーツや条件検索で見つけるWebアプリです。
G's ACADEMYのFirebase課題として、前回のJavaScript課題で作ったアプリに、探検ノートと新しいスポット情報を追加しました。

## 公開ページ

[九州たんけんダーツを遊ぶ](https://kojishiki.github.io/jyanken_kyusyu-tanken-darts-v2/)

## できること

- 九州7県・35スポットから、気分や子ども連れ・ペット連れなどの条件で行き先を探す
- ダーツで1か所を決める、または条件に合う場所を一覧で見る
- 「行きたい」「今日の行き先」「行った」を自分用のリストに保存する
- 場所ごとの探検ノートに、感想・写真1枚・発見クイズ最大3問を投稿する

子どもやペットの同伴条件は変わることがあるため、訪問前に施設の公式情報をご確認ください。

## 今回追加した仕組み

- `places.json` からスポット情報を読み込み、選んだ条件に合う場所を表示します。
- 自分用のリストは、ブラウザの `localStorage` に保存します。
- 探検ノートは、Firebase Authenticationの匿名ログインを使い、場所ごとにCloud Firestoreへ保存します。

## 使用技術

HTML / CSS / JavaScript / Firebase Authentication / Cloud Firestore / GitHub Pages