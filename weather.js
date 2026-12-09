// 【前回から追加 W04】ブラウザ側。場所IDを受け取り、戻ってきた天気を画面に入れる。
const weatherCard = document.getElementById("current-weather");
const weatherStatus = document.getElementById("weather-status");
const weatherSource = document.getElementById("weather-source");
let activeRequest;

window.addEventListener("tanken-place", async (event) => {
  // ダーツを続けて投げたときは、前の場所の通信を止める。
  activeRequest?.abort();
  const request = new AbortController();
  activeRequest = request;
  weatherCard.hidden = false;
  weatherSource.hidden = true;

  // GitHub Pagesなどでは、Macの天気サーバーの起動方法を案内する。
  if (!["localhost", "127.0.0.1"].includes(location.hostname) || location.port !== "3000") {
    weatherStatus.textContent = "現在の天気はMacの実演版で表示します。";
    return;
  }

  weatherStatus.textContent = "現在の天気を読み込んでいます…";
  try {
    const response = await axios.get("/api/weather", {
      params: { place: event.detail.id },
      signal: request.signal,
      timeout: 12000
    });
    if (activeRequest !== request) return;

    const { description, temperature, source, sourceLabel, approximate } = response.data;
    weatherStatus.textContent = description + " ／ " + Math.round(temperature) + "℃"
      + (approximate ? "（地域の代表地点）" : "");
    if (source) {
      weatherSource.href = source;
      weatherSource.textContent = sourceLabel || "地点の出典";
      weatherSource.hidden = false;
    }
  } catch (error) {
    if (activeRequest !== request || request.signal.aborted) return;
    const message = error.response?.data?.error;
    weatherStatus.textContent = typeof message === "string"
      ? message
      : "天気を取得できませんでした。接続を確認し、行き先をもう一度開いてください。";
  }
});
