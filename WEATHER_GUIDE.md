# 九州たんけんダーツ｜現在の天気を追加した場所

ダーツで場所が決まると、詳細画面の「行き先周辺の現在の天気」に、たとえば「晴天 ／ 18℃」と表示します。前回課題のZIPを土台にしたMacでの実演版です。

## 1. Macでの開き方

1. ZIPを展開し、VS Codeの「フォルダーを開く」で `KYUSHU_TANKEN_Current_Weather` を開きます。
2. VS Codeの「ターミナル」から「新しいターミナル」を開きます。Node.js 22.9以上で、フォルダの直下から操作します。
3. 最初の一度だけ、`cp -n .env.example .env` を実行します。VS Codeで作成された `.env` を開き、`YOUR_OPENWEATHER_API_KEY` を自分のOpenWeatherキーに置き換えて保存します。
4. ターミナルで `node --env-file=.env server.mjs` を実行します。
5. ブラウザで [http://127.0.0.1:3000/](http://127.0.0.1:3000/) を開き、ダーツを投げます。結果画面の地図の手前に天気が表示されます。

起動後は同じターミナルを開いたまま使います。終了するときは Control+C を押します。起動時に「すでに使用中」と出たら、3000番で開いている前のアプリを停止してから起動します。既存の公開ページを提出先として使い、天気の実演では上のMac用URLを画面共有できます。

## 2. 前回のコードと見比べる

VS Codeの全体検索（Macでは Command+Shift+F）で **前回から追加** と入力すると、実行に関わる追加箇所を追えます。W番号は下の表と対応します。

| 場所 | 前回のフォルダ | 今回追加した理由 |
|---|---|---|
| `index.html` W01 | `style.css` を読み込む | その直後で `weather.css` を読み込み、天気カードの見た目を設定する |
| `index.html` W02 | 同伴情報の下に地図へのリンクがある | 同伴情報と地図の間に、現在の天気と気温を表示する欄を置く |
| `index.html` W03 | 末尾で `script.js` と `notes.js` を読み込む | 末尾にAxios本体と `weather.js` の読み込みを足し、ブラウザで天気の処理を動かす |
| `script.js` 192〜195行付近 | 場所IDを含む `tanken-place` をすでに発行する | 既存の通知を天気機能でも受け取れるため、変更なし |
| `weather.js` W04 | なし | 場所IDをMacのサーバーに渡し、返った天気を `weather-status` に表示する |
| `weather.css` W05 | なし | 天気カードの背景色・余白・文字サイズを設定する |
| `server.mjs` W06 | なし | ブラウザにアプリの画面を配信し、`/api/weather` の依頼を天気処理に渡す |
| `server/weather-api.mjs` W07 | なし | 座標と秘密のキーでOpenWeatherに現在の天気を問い合わせる |
| `server/weather-locations.json` | `places.json` に施設名と場所IDなどがある | 既存の天気版から35件の座標を再利用。場所IDで座標を引けるようにする |
| `vendor/` | なし | Axios（アクシオス）とライセンスを同梱する |
| `.env.example` W08 / `.gitignore` W09 | なし | キーの設定見本を置き、実際のキーを入れる `.env` をGitの対象から外す |

`notes.js`、`photo.js`、Firebaseの設定やルール、元の `places.json` と `style.css` は前回ZIPの内容を引き継いでいます。座標JSONとAxios本体はデータや配布ファイルなので、追加の印は表で確認できます。

## 3. ダーツを投げてから、天気が出るまで

```mermaid
sequenceDiagram
    participant U as 利用者
    participant B as ブラウザ
    participant S as Macのサーバー
    participant O as OpenWeather
    U->>B: ① ダーツを投げる
    Note over B: ② script.js が場所を選び、weather.js が場所IDを受け取る
    B->>S: ③ Axiosで場所IDを送る
    Note over S: ④ 座標一覧と .env を読む
    S->>O: ⑤ 緯度・経度とAPIキーで現在の天気を聞く
    O-->>S: ⑥ 現在の天気を返す
    S-->>B: ⑦ 天気と気温を返す
    B-->>U: ⑧ 結果画面の天気欄に表示する
```

たとえば海の中道海浜公園が当たると、`script.js` が `uminonakamichi` という場所IDを通知します。W04の `event.detail.id` が場所IDを読み、`axios.get("/api/weather", ...)` がMacへ送ります。W07の `locations[placeId]` が場所IDから緯度・経度を取り出します。OpenWeatherから戻った天気と気温を、W04の `weatherStatus.textContent` がW02の `id="weather-status"` に表示します。

OpenWeatherへの通信は、1回の表示につき現在の天気を取得する1回です。施設ごとの座標を都度検索する処理はなく、35件の座標一覧をMac上で引きます。施設によっては周辺の代表地点を使い、画面に表示します。探検ノートの読み書きは、引き続き `notes.js` とFirestoreが担当します。

## 4. APIキーが入る場所

`.env` はMacのサーバーが起動時に読む設定ファイルです。ブラウザが送るのは場所IDです。APIキーを付けるのはMacからOpenWeatherへのリクエストです。W06がブラウザに配るファイルを限定し、`.env` へのアクセスには404を返します。

- OpenWeatherのキーは実際に起動するフォルダの `.env` に入力します。
- 公開URLで他の人にも天気を表示する場合は、公開ページから接続できるサーバーが必要です。
- ローカルURLとGitHub Pagesではブラウザの保存先が異なるため、行きたいリストなどの内容は別々に表示されます。

参考　[OpenWeatherの現在の天気API](https://openweathermap.org/api/current)

前回ZIPのFirebase設定は同梱のままです。探検ノートも実演する場合は、前回動作確認した作業フォルダから `firebase-config.js` を引き継いでください。天気の表示はFirebase設定が空でも試せます。
