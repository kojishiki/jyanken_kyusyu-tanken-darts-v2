// テスト用の天気は架空データ。実際の予報として表示・配布しない。
import test from "node:test";
import assert from "node:assert/strict";
import { handleWeather, selectWeather } from "../server/weather-api.mjs";
import { dateKey, groupForecast } from "../public/weather-model.js";

const secret = "TEST_SECRET_DO_NOT_EXPOSE";
const point = { lat: 33.6, lon: 130.4, label: "テスト地点", source: "https://example.com/source" };
const sample = { dt: 1800000000, main: { temp: 19, feels_like: 18 }, weather: [{ id: 800, description: "テスト用晴れ", icon: "01d" }], wind: { speed: 2 }, pop: 0.2 };
const request = (id, init) => new Request("http://localhost:3000/api/weather?place=" + id, init);
const good = async url => new Response(JSON.stringify(url.pathname.endsWith("forecast") ? { list: [sample] } : sample), { headers: { "Content-Type": "application/json" } });

test("日本時間の午前0時で日付を区切る", () => {
  assert.equal(dateKey(Date.parse("2026-12-07T14:59:00Z") / 1000), "2026-12-07");
  assert.equal(dateKey(Date.parse("2026-12-07T15:00:00Z") / 1000), "2026-12-08");
});

test("予報を並べ替え、過ぎた時刻を除き、日本の日付でまとめる", () => {
  const dt = s => Date.parse(s) / 1000;
  const items = [
    { at: dt("2026-12-07T15:00Z"), temperature: 10 },
    { at: dt("2026-12-07T12:00Z"), temperature: 12 },
    { at: dt("2026-12-07T09:00Z"), temperature: 14 }
  ];
  const groups = groupForecast(items, dt("2026-12-07T10:00Z"));
  assert.deepEqual(groups.map(g => g.date), ["2026-12-07", "2026-12-08"]);
  assert.equal(groups[0].items.length, 1);
  assert.equal(groups[0].max, 12);
});

test("不正なAPIデータは成功として表示しない", () => {
  assert.throws(() => selectWeather({ main: { temp: "19" } }));
});

test("キー未設定は説明付き503で、外部APIへ接続しない", async () => {
  let calls = 0;
  const response = await handleWeather(request("missing-key"), {}, { "missing-key": point }, async () => { calls++; });
  assert.equal(response.status, 503);
  assert.equal(calls, 0);
  assert.equal((await response.json()).code, "KEY_NOT_CONFIGURED");
});

test("登録していない場所を拒否し、自由な中継APIにしない", async () => {
  const response = await handleWeather(request("unknown"), { OPENWEATHER_API_KEY: secret }, {});
  assert.equal(response.status, 404);
});

test("異なるOriginとPOSTを拒否する", async () => {
  assert.equal((await handleWeather(request("origin", { headers: { Origin: "https://elsewhere.example" } }), { OPENWEATHER_API_KEY: secret }, { origin: point })).status, 403);
  assert.equal((await handleWeather(request("method", { method: "POST" }), { OPENWEATHER_API_KEY: secret }, { method: point })).status, 405);
});

test("現在と予報の取得後にキーを返さず、同じ場所は10分キャッシュ", async () => {
  let calls = 0;
  const fetcher = async url => {
    calls++;
    assert.equal(url.hostname, "api.openweathermap.org");
    assert.equal(url.searchParams.get("appid"), secret);
    assert.equal(url.searchParams.get("lat"), "33.6");
    return good(url);
  };
  const config = { OPENWEATHER_API_KEY: secret };
  const locations = { cached: point };
  const response = await handleWeather(request("cached"), config, locations, fetcher);
  const text = await response.text();
  assert.equal(response.status, 200);
  assert.ok(!text.includes(secret));
  assert.equal(JSON.parse(text).forecast.length, 1);
  await handleWeather(request("cached"), config, locations, fetcher);
  assert.equal(calls, 2);
});

test("予報だけ失敗しても現在の天気を残す。失敗をキャッシュしない", async () => {
  let calls = 0;
  const fetcher = async url => { calls++; return url.pathname.endsWith("forecast") ? new Response("error", { status: 500 }) : good(url); };
  const config = { OPENWEATHER_API_KEY: secret };
  const locations = { partial: point };
  const data = await (await handleWeather(request("partial"), config, locations, fetcher)).json();
  assert.equal(data.current.temperature, 19);
  assert.equal(data.forecast.length, 0);
  assert.equal(data.warnings.length, 1);
  await handleWeather(request("partial"), config, locations, fetcher);
  assert.equal(calls, 4);
});

test("外部APIの失敗本文やキーを画面に漏らさない", async () => {
  const response = await handleWeather(request("error"), { OPENWEATHER_API_KEY: secret }, { error: point }, async () => new Response(secret, { status: 401 }));
  assert.equal(response.status, 502);
  assert.ok(!(await response.text()).includes(secret));
});

test("同時に同じ地点を要求しても外部への取得をまとめる", async () => {
  let calls = 0;
  const fetcher = async url => { calls++; await new Promise(resolve => setTimeout(resolve, 5)); return good(url); };
  const locations = { simultaneous: point };
  const config = { OPENWEATHER_API_KEY: secret };
  const results = await Promise.all([handleWeather(request("simultaneous"), config, locations, fetcher), handleWeather(request("simultaneous"), config, locations, fetcher)]);
  assert.ok(results.every(r => r.status === 200));
  assert.equal(calls, 2);
});
