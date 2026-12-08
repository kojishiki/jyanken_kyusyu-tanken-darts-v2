// 【天気追加 W20】サーバー専用。ブラウザには配信しないファイル。
// 公開側から受け取るのは場所IDだけ。位置とAPIキーはサーバーで選ぶ。
const TEN_MINUTES = 10 * 60 * 1000;
const cache = new Map();
const pending = new Map();
let requestTimes = [];

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

// 【W21】OpenWeatherの生データから、画面で使う項目だけを取り出す。
export function selectWeather(raw) {
  const item = raw.weather?.[0];
  if (!Number.isFinite(raw.dt) || !Number.isFinite(raw.main?.temp) || !item) {
    throw new Error("INVALID_WEATHER");
  }
  return {
    at: raw.dt,
    temperature: raw.main.temp,
    feelsLike: Number.isFinite(raw.main.feels_like) ? raw.main.feels_like : null,
    description: String(item.description || "天気情報"),
    code: Number(item.id),
    icon: /^\d{2}[dn]$/.test(item.icon) ? item.icon : "",
    wind: Number.isFinite(raw.wind?.speed) ? raw.wind.speed : null,
    rainProbability: Number.isFinite(raw.pop) ? Math.max(0, Math.min(1, raw.pop)) : null
  };
}

// 【W22】秘密のキーを付けるのはこの関数だけ。接続先は固定する。
async function callOpenWeather(endpoint, location, apiKey, fetcher) {
  const url = new URL(`https://api.openweathermap.org/data/2.5/${endpoint}`);
  url.search = new URLSearchParams({
    lat: String(location.lat), lon: String(location.lon),
    appid: apiKey, units: "metric", lang: "ja"
  });
  const response = await fetcher(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(response.status === 401 ? "INVALID_KEY" : response.status === 429 ? "UPSTREAM_LIMIT" : "UPSTREAM_ERROR");
  return response.json();
}

// 【W23】現在の天気と5日先までの予報を取得。片方だけ失敗した場合も残りを使う。
async function obtain(location, apiKey, fetcher) {
  const results = await Promise.allSettled([
    callOpenWeather("weather", location, apiKey, fetcher).then(selectWeather),
    callOpenWeather("forecast", location, apiKey, fetcher).then(raw => {
      if (!Array.isArray(raw.list) || !raw.list.length) throw new Error("INVALID_FORECAST");
      return raw.list.map(selectWeather).sort((a, b) => a.at - b.at);
    })
  ]);
  const current = results[0].status === "fulfilled" ? results[0].value : null;
  const forecast = results[1].status === "fulfilled" ? results[1].value : [];
  if (!current && !forecast.length) {
    const invalid = results.some(r => r.status === "rejected" && r.reason?.message === "INVALID_KEY");
    throw new Error(invalid ? "INVALID_KEY" : "WEATHER_UNAVAILABLE");
  }
  return {
    current, forecast, fetchedAt: new Date().toISOString(),
    location: { label: location.label, source: location.source, sourceLabel: location.sourceLabel, approximate: Boolean(location.approximate) },
    warnings: [!current && "現在の天気を取得できませんでした。", !forecast.length && "予報を取得できませんでした。"].filter(Boolean)
  };
}

// 【W24】画面の /api/weather?place=uminonakamichi がここに届く。
export async function handleWeather(request, env, locations, fetcher = fetch, { allowedOrigin, sharePending = true } = {}) {
  const url = new URL(request.url);
  if (request.method !== "GET") return json({ error: "GETでアクセスしてください。" }, 405);
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin && origin !== allowedOrigin) return json({ error: "このサイトから利用してください。" }, 403);
  const id = url.searchParams.get("place");
  if (!id || !Object.hasOwn(locations, id)) return json({ error: "この場所の天気の位置情報がありません。" }, 404);
  if (!env.OPENWEATHER_API_KEY || env.OPENWEATHER_API_KEY === "YOUR_OPENWEATHER_API_KEY") {
    return json({ error: "天気のAPIキーが未設定です。", code: "KEY_NOT_CONFIGURED" }, 503);
  }
  const saved = cache.get(id);
  if (saved && Date.now() - saved.time < TEN_MINUTES) return json(saved.value);
  if (sharePending && pending.has(id)) {
    try { return json(await pending.get(id)); }
    catch { return json({ error: "天気を取得できませんでした。少し待って、もう一度お試しください。" }, 502); }
  }
  requestTimes = requestTimes.filter(time => Date.now() - time < 60000);
  if (requestTimes.length >= 20) return json({ error: "天気の読み込みが集中しています。１分ほど待ってお試しください。" }, 429);
  requestTimes.push(Date.now());
  const job = obtain(locations[id], env.OPENWEATHER_API_KEY, fetcher);
  if (sharePending) pending.set(id, job);
  try {
    const value = await job;
    // 片方失敗時の再試行を妨げないよう、完全取得のみ10分保存。
    if (!value.warnings.length) cache.set(id, { value, time: Date.now() });
    return json(value);
  } catch (error) {
    const message = error.message === "INVALID_KEY"
      ? "OpenWeatherのキーを確認してください。新しいキーは有効になるまで時間がかかる場合があります。"
      : "天気を取得できませんでした。通信状況を確認して、もう一度お試しください。";
    return json({ error: message }, 502);
  } finally { if (sharePending) pending.delete(id); }
}
