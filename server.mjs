// 【前回から追加 W06】Mac専用の入口。画面ファイルを配り、天気の依頼を受け取る。
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { handleWeather } from "./server/weather-api.mjs";

const publicFiles = new Set([
  "index.html", "style.css", "script.js", "places.json",
  "notes.js", "photo.js", "firebase-config.js",
  "weather.js", "weather.css", "vendor/axios.min.js", "vendor/axios-LICENSE.txt"
]);
const contentTypes = {
  html: "text/html; charset=utf-8", css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8", json: "application/json; charset=utf-8",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp",
  txt: "text/plain; charset=utf-8"
};

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://127.0.0.1:3000");
    if (req.method !== "GET") {
      res.writeHead(405).end();
      return;
    }
    if (url.pathname === "/api/weather") {
      const response = await handleWeather(url.searchParams.get("place"));
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(await response.text());
      return;
    }

    // 配信対象を明示して .env やサーバーのコードをMacの中に保つ。
    const file = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
    if (!publicFiles.has(file) && !/^images\/[\w-]+\.(?:png|jpe?g|webp)$/.test(file)) {
      res.writeHead(404).end();
      return;
    }
    const body = await readFile(new URL(file, import.meta.url));
    res.writeHead(200, { "Content-Type": contentTypes[file.split(".").at(-1)] });
    res.end(body);
  } catch (error) {
    res.writeHead(error.code === "ENOENT" ? 404 : 500).end();
  }
}).listen(3000, "127.0.0.1", () => {
  console.log("九州たんけんダーツ → http://127.0.0.1:3000/");
});
