// 【天気追加 W14】日付は端末の設定に関係なく日本時間で扱う。
export function dateKey(seconds) {
  return new Date(seconds * 1000 + 9 * 3600000).toISOString().slice(0, 10);
}

export function clock(seconds) {
  return new Intl.DateTimeFormat("ja-JP", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Tokyo" }).format(new Date(seconds * 1000));
}

export function dateLabel(key) {
  return new Intl.DateTimeFormat("ja-JP", { month: "numeric", day: "numeric", weekday: "short", timeZone: "Asia/Tokyo" }).format(new Date(key + "T12:00:00+09:00"));
}

// 日別予報APIではなく、3時間ごとの予報を日本の日付ごとにまとめる。
export function groupForecast(forecast, nowSeconds = Date.now() / 1000) {
  const groups = new Map();
  for (const item of forecast.filter(item => item.at >= nowSeconds).sort((a, b) => a.at - b.at)) {
    const key = dateKey(item.at);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return [...groups].map(([date, items]) => ({
    date, items,
    min: Math.min(...items.map(item => item.temperature)),
    max: Math.max(...items.map(item => item.temperature)),
    // その日の代表表示は正午に一番近い予報を使う。
    representative: [...items].sort((a, b) => Math.abs(a.at - Date.parse(date + "T12:00:00+09:00") / 1000) - Math.abs(b.at - Date.parse(date + "T12:00:00+09:00") / 1000))[0]
  }));
}

export function weatherSymbol(code, icon = "") {
  if (code >= 200 && code < 300) return "⛈️";
  if (code >= 300 && code < 600) return "🌧️";
  if (code >= 600 && code < 700) return "❄️";
  if (code >= 700 && code < 800) return "🌫️";
  if (code === 800) return icon.endsWith("n") ? "🌙" : "☀️";
  return "☁️";
}
