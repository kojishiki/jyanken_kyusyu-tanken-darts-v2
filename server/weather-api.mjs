// 【前回から追加 W07】場所IDで座標を引き、OpenWeatherから現在の天気を取得する。
import locations from "./weather-locations.json" with { type: "json" };

export async function handleWeather(placeId, apiKey = process.env.OPENWEATHER_API_KEY, fetchWeather = fetch) {
  if (!placeId || !Object.hasOwn(locations, placeId)) {
    return Response.json({ error: "この行き先の天気用座標が登録されていません。" }, { status: 404 });
  }
  if (!apiKey || apiKey === "YOUR_OPENWEATHER_API_KEY") {
    return Response.json({ error: ".env にOpenWeatherのAPIキーを設定して、サーバーを起動し直してください。" }, { status: 503 });
  }

  const { lat, lon, source, sourceLabel, approximate } = locations[placeId];
  const url = new URL("https://api.openweathermap.org/data/2.5/weather");
  url.search = new URLSearchParams({ lat, lon, appid: apiKey, units: "metric", lang: "ja" });

  try {
    const response = await fetchWeather(url, { signal: AbortSignal.timeout(8000) });
    if (response.status === 401) {
      return Response.json({ error: "OpenWeatherのAPIキーが有効か確認してください。" }, { status: 502 });
    }
    if (!response.ok) throw new Error("OpenWeather request failed");
    const data = await response.json();
    const description = data.weather?.[0]?.description;
    const temperature = data.main?.temp;
    if (typeof description !== "string" || !Number.isFinite(temperature)) {
      throw new Error("Invalid weather response");
    }

    // 画面で使う情報だけを返す。APIキーや問い合わせURLはMacの中に保つ。
    return Response.json({ description, temperature, source, sourceLabel, approximate }, {
      headers: { "Cache-Control": "no-store" }
    });
  } catch {
    return Response.json({ error: "OpenWeatherから天気を取得できませんでした。少し待ってお試しください。" }, { status: 502 });
  }
}
