// 【天気追加 W10】このファイルは全て新規。秘密のAPIキーは入れない。
import { dateKey, clock, dateLabel, groupForecast, weatherSymbol } from "./weather-model.js";

// Cloudflare Workersの公開URLを設定する。ローカル版は同じサーバーに接続する。
const publicWeatherOrigin = "";

const el = id => document.getElementById(id);
let selectedId = "";
let controller;
let serial = 0;
const memory = new Map();

function node(tag, className, text) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (text !== undefined) item.textContent = text;
  return item;
}

// 【W11】script.jsがすでに出している「場所が決まった」イベントを受け取る。
window.addEventListener("tanken-place", event => {
  selectedId = event.detail.id;
  loadWeather(selectedId);
});
el("weather-retry").addEventListener("click", () => loadWeather(selectedId));

// 【W12】ブラウザは自分のサーバーへ場所IDだけを送る。
function loadWeather(id) {
  controller?.abort();
  controller = new AbortController();
  const run = ++serial;
  const section = el("weather-panel");
  section.hidden = false;
  section.setAttribute("aria-busy", "true");
  section.classList.add("weather-loading");
  el("weather-status").textContent = "行き先の天気を読み込んでいます…";
  el("weather-status").classList.remove("weather-error");
  el("weather-content").hidden = true;
  el("weather-retry").hidden = true;
  el("weather-area").textContent = "";

  // 【W17】GitHub PagesからはCloudflare Workersへ問い合わせる。
  const isGitHubPages = window.location.hostname.endsWith(".github.io");
  if (isGitHubPages && !publicWeatherOrigin) {
    el("weather-status").textContent = "公開版の天気サービスは準備中です。";
    section.setAttribute("aria-busy", "false");
    section.classList.remove("weather-loading");
    return;
  }

  function show(data) {
    if (run !== serial) return;
    renderWeather(data);
    el("weather-status").textContent = data.warnings?.join(" ") || "";
    el("weather-retry").hidden = !data.warnings?.length;
    el("weather-content").hidden = false;
  }
  function finish() {
    if (run !== serial) return;
    section.setAttribute("aria-busy", "false");
    section.classList.remove("weather-loading");
  }
  const saved = memory.get(id);
  if (saved && Date.now() - Date.parse(saved.fetchedAt) < 10 * 60000) {
    show(saved);
    finish();
    return;
  }

  // 【W12-A】授業の「const url」「axios.get」「then/catch/finally」と同じ流れ。
  // ここにはAPIキーを書かない。自分のサーバーへ場所IDだけを送る。
  const origin = isGitHubPages ? publicWeatherOrigin : "";
  const url = origin + "/api/weather?place=" + encodeURIComponent(id);
  axios
    .get(url, { signal: controller.signal, timeout: 20000 })
    .then(function (response) {
      if (!(response.headers["content-type"] || "").includes("application/json")) {
        throw new Error("天気サーバーに接続できません。しばらくしてからお試しください。");
      }
      const data = response.data; // 授業のresponseの中に、サーバーから返ったデータがある。
      if (!data || !Array.isArray(data.forecast)) throw new Error("天気データの形式を確認してください。");
      if (run !== serial) return;
      if (!data.warnings?.length) memory.set(id, data);
      show(data);
    })
    .catch(function (error) {
      if (axios.isCancel(error) || run !== serial) return;
      let message = error.response?.data?.error;
      if (!message && error.response && !(error.response.headers["content-type"] || "").includes("application/json")) {
        message = "天気サーバーに接続できません。しばらくしてからお試しください。";
      }
      el("weather-status").textContent = message || error.message || "通信できませんでした。もう一度お試しください。";
      el("weather-status").classList.add("weather-error");
      el("weather-retry").hidden = false;
    })
    .finally(function () {
      finish();
    });
}

// 【W13】返ってきたJSONを、index.htmlの天気欄へ表示する。
function renderWeather(data) {
  el("weather-area").textContent = data.location.label + (data.location.approximate ? "周辺の天気（地域の代表地点）" : "周辺の天気");
  const current = el("weather-current");
  current.replaceChildren();
  if (data.current) {
    const item = data.current;
    const symbol = node("span", "weather-symbol", weatherSymbol(item.code, item.icon));
    symbol.setAttribute("aria-hidden", "true");
    const copy = node("div", "weather-current-copy");
    copy.append(node("p", "weather-eyebrow", "いまの天気"), node("p", "weather-temperature", Math.round(item.temperature) + "°"), node("p", "weather-description", item.description));
    const facts = node("div", "weather-facts");
    if (item.feelsLike !== null) facts.append(node("span", "", "体感 " + Math.round(item.feelsLike) + "℃"));
    if (item.wind !== null) facts.append(node("span", "", "風速 " + item.wind.toFixed(1) + "m/s"));
    facts.append(node("span", "", "観測時刻 " + clock(item.at)));
    current.append(symbol, copy, facts);
  } else current.append(node("p", "", "現在の天気は取得できませんでした。予報をご覧ください。"));

  // 【W14】予報を日本の日付ごとに整理し、日付ボタンを作る。
  const groups = groupForecast(data.forecast);
  const tabs = el("weather-days");
  tabs.replaceChildren();
  const today = dateKey(Date.now() / 1000);
  el("weather-forecast-empty").hidden = groups.length > 0;
  el("weather-forecast-section").hidden = !groups.length;
  const buttons = groups.map((group, index) => {
    const button = node("button", "weather-day");
    button.type = "button";
    button.id = "weather-day-" + index;
    button.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-controls", "weather-hours");
    button.append(
      node("span", "weather-day-date", group.date === today ? "今日" : dateLabel(group.date)),
      node("span", "weather-day-symbol", weatherSymbol(group.representative.code, group.representative.icon)),
      node("span", "weather-day-range", Math.round(group.min) + "〜" + Math.round(group.max) + "℃")
    );
    button.addEventListener("click", () => selectDay(group, index));
    tabs.append(button);
    return button;
  });

  // 【W15】日付を押すと、APIを呼び直さず、その日の予報カードだけ切り替える。
  function selectDay(group, index) {
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
    el("weather-hours-title").textContent = (group.date === today ? "今日これから" : dateLabel(group.date)) + "の３時間ごとの予報";
    const hours = el("weather-hours");
    hours.replaceChildren();
    for (const item of group.items) {
      const card = node("li", "weather-hour");
      const chance = item.rainProbability === null ? "降水確率 —" : "降水確率 " + Math.round(item.rainProbability * 100) + "%";
      card.append(node("p", "weather-hour-time", clock(item.at)), node("span", "weather-hour-symbol", weatherSymbol(item.code, item.icon)), node("p", "weather-hour-description", item.description), node("strong", "", Math.round(item.temperature) + "℃"), node("p", "weather-rain", chance));
      hours.append(card);
    }
    hours.scrollLeft = 0;
  }
  if (groups.length) selectDay(groups.find(g => g.date === today) || groups[0], Math.max(0, groups.findIndex(g => g.date === today)));
  el("weather-updated").textContent = "取得時刻 " + dateLabel(dateKey(Date.parse(data.fetchedAt) / 1000)) + " " + clock(Date.parse(data.fetchedAt) / 1000) + "（日本時間）";
  const source = el("weather-location-source");
  source.hidden = !data.location.source;
  if (data.location.source) {
    source.href = data.location.source;
    source.textContent = data.location.sourceLabel?.includes("OpenStreetMap") ? "位置情報：© OpenStreetMap contributors" : "天気に使っている地点の出典";
  }
}

// 【W16】動きを減らす設定。天気と元のダーツの操作は引き続き使える。
const motion = el("weather-motion");
motion.addEventListener("click", () => {
  const stopped = document.body.classList.toggle("weather-motion-off");
  motion.setAttribute("aria-pressed", String(stopped));
  motion.textContent = stopped ? "動きを再開" : "動きを停止";
});
