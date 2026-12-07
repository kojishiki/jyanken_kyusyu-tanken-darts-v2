# 九州たんけんダーツ｜天気API連携

「今日はどこに行こう？」をダーツで決める、九州のお出かけ先探しアプリです。気分や子ども連れ・ペット連れの条件でスポットを探し、行き先ごとの体験を探検ノートに残せます。

G's ACADEMYの課題として、JavaScript・localStorage・Firebaseを使った前回のアプリに、今回OpenWeatherの天気API連携を追加しました。

## 提出URL

- **アプリの公開URL**：https://kojishiki.github.io/jyanken_kyusyu-tanken-darts-v2/
- **GitHubリポジトリ**：https://github.com/kojishiki/jyanken_kyusyu-tanken-darts-v2

**GitHub Pages版は画面・ダーツ・リスト・探検ノートを体験するための公開版です。天気取得用サーバーは動かないため、天気欄には案内を表示します。実際の天気取得は、自分のMacでAPIキーを設定して発表します。**

公開URLは`public/`内のアプリへ自動的に移動します。

## できること

- 九州7県・各5件、合計35スポットを抽選対象にする
- 気分、子ども連れ、ペット連れの条件で候補を絞る
- ダーツで1か所を決める、または条件に合う場所を一覧で見る
- 「行きたい」「今日の行き先」「行った」をlocalStorageへ保存する
- Googleマップや施設の公式案内を開く
- Firebase Authenticationの匿名ログインとCloud Firestoreで、場所ごとの感想・写真1枚・発見クイズを残す
- **ローカル版**で、行き先の現在の天気と、今から約5日先までの3時間ごとの予報を表示する

子どもやペットの同伴条件は、施設の公式情報をご確認ください。天気は施設周辺の参考情報です。

## 今回追加したこと

### 1. OpenWeatherのAPI連携

通常の無料プランで使える、現在の天気`/data/2.5/weather`と5日先までの3時間ごとの予報`/data/2.5/forecast`を使います。

ブラウザ側は、授業で習った`axios.get()`、`.then()`、`.catch()`、`.finally()`の流れで自分のサーバーへ依頼します。サーバーがOpenWeatherへ問い合わせ、取得した天気だけを返します。Axios本体とMITライセンスは`public/vendor/`に同梱しています。

### 2. APIキーをGitHubに載せない

- 実際のOpenWeatherキーは、自分のPCの`.env`へ設定します。
- `.gitignore`の`.env`と`.env.*`でGitの登録対象から除外します。
- `!.env.example`で、キーの入っていない設定見本だけは登録します。
- HTML・ブラウザ側JSには、OpenWeatherキーの実際の値を書きません。
- サーバーは`.env`を読み込みますが、ブラウザには`public/`内の画面ファイルだけを配信します。

`public/firebase-config.js`は、前回のFirebase課題で使ったクライアント接続設定です。OpenWeatherの秘密のキーとは別のものです。FirebaseのデータアクセスはAuthenticationとFirestoreルールで扱います。

### 3. 前回のコードを生かす

`script.js`が発行している`tanken-place`イベントを、新しい`weather.js`でも受け取ります。元のダーツ・保存リスト・探検ノートの処理を生かして、天気機能をつないでいます。

追加箇所の`【天気追加 W番号】`を検索すると、HTML・JS・サーバーの対応を追えます。GitHub Pages向けの案内表示は`weather.js`のW17です。

## コードの役割

| ファイル | 役割 |
| --- | --- |
| `index.html` | 既存の公開URLから`public/`の画面を開く入口 |
| `public/index.html` | 行き先・同伴情報・天気・地図・探検ノートの表示場所 |
| `public/script.js` | スポット読込、条件の絞り込み、抽選、詳細、保存リスト |
| `public/notes.js` / `public/photo.js` | 探検ノートと写真の処理 |
| `public/places.json` | スポット名簿。抽選対象35件と過去データを保持 |
| `public/weather.js` | Axiosで依頼し、天気カードと日付切替を表示 |
| `public/weather-model.js` | 日本時間への変換と、予報を日付ごとに整理する処理 |
| `public/weather.css` | 天気欄の見た目と動き |
| `server.mjs` | Node.jsで自分のPCのサーバーを起動する入口 |
| `server/weather-api.mjs` | APIキーを使う天気取得、失敗処理、10分キャッシュ |
| `server/weather-locations.json` | 抽選対象35件の天気用の緯度・経度と出典 |
| `.env.example` | 自分用の設定を作るための見本。実際のキーは含まない |
| `.gitignore` | `.env`などをGit登録から外す指定 |

## 自分のPCで天気を動かす

Node.js 22.9以上を用意し、このリポジトリをダウンロードまたはcloneして、フォルダ直下で操作します。

```sh
cp .env.example .env
```

作成した`.env`の`YOUR_OPENWEATHER_API_KEY`だけを、取得済みのOpenWeatherキーに置き換えて保存します。すでに`.env`がある場合はコピーし直さず、その設定を使います。

```text
OPENWEATHER_API_KEY=YOUR_OPENWEATHER_API_KEY
```

```sh
npm start
```

ブラウザで http://localhost:3000 を開き、ダーツを投げます。ローカル実行のための`npm install`は不要です。停止はターミナルでControl+C。キーの設定変更後はサーバーを再起動します。

- Live Serverだけでは、今回の天気取得サーバーは起動しません。
- GitHubから取得したコードには、本物のAPIキーは入っていません。自分のキーの設定が必要です。
- ブラウザのホスト名やポートが変わると、localStorageや匿名ログインは別の保存領域になります。元のデータを消したわけではありません。

## GitHubへ登録する前の確認

Git管理を開始したフォルダで確認します。

```sh
git check-ignore -v .env
git ls-files -- .env
```

1つ目は`.env`に効いている除外ルールを表示します。2つ目は何も表示されないことを確認します。すでにGitへ登録したキーや過去の履歴は、`.gitignore`だけでは消えません。

## 天気表示の読み方

- 予報は「今から約5日分」で、初日と最終日は一部の時間帯です。日本の日付では6つの日付にまたがる場合があります。
- 日付下の気温の幅は、取得した予報時刻の範囲です。一日の最高・最低気温そのものではありません。
- 過ぎた朝の天気は表示せず、今後の予報を表示します。
- DOG GARDENは宮崎市塩路の地域の代表地点、桜島フェリーは航路周辺を使います。
- 位置の出典は各地点のデータと画面内リンクに記載。OpenStreetMap由来の地点には© OpenStreetMap contributorsを表示します。

## 動作確認

```sh
npm test
```

テスト用データで、キー未設定、取得失敗、部分的な成功、キャッシュ、同時取得、日本時間の日付処理などを確認します。実際のAPIキーを必要とするテストではありません。スマホ幅とPC幅で、ダーツ・保存・天気表示の基本操作も確認しています。

## 使用技術

HTML / CSS / JavaScript / Axios / Node.js / OpenWeather / localStorage / Firebase Authentication / Cloud Firestore / GitHub Pages

## 更新履歴

- JavaScript課題：ダーツによる行き先の抽選
- localStorage課題：自分用の行き先リスト
- Firebase課題：探検ノート、写真、発見クイズ
- API課題：OpenWeatherによる天気取得、Axios、APIキーの除外、ローカルサーバー

このリポジトリの既存コミットを引き継いで更新し、これまでの履歴を残しています。
