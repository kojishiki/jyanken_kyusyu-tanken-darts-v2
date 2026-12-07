// 【天気追加 W30】自分のPCで動かすサーバー。Node.js 22以上で起動する。
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve, extname } from "node:path";
import { handleWeather } from "./server/weather-api.mjs";
import locations from "./server/weather-locations.json" with { type: "json" };

const root = fileURLToPath(new URL("./public/", import.meta.url));
const port = Number(process.env.PORT || 3000);
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".css": "text/css; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml" };

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    if (url.pathname === "/api/weather") {
      const request = new Request(url, { method: req.method, headers: req.headers });
      const response = await handleWeather(request, process.env, locations);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(await response.text());
      return;
    }
    if (!["GET", "HEAD"].includes(req.method)) { res.writeHead(405); res.end(); return; }
    const path = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    // public内だけを配信。.env、server、教材の元コードは絶対に配信しない。
    if (path.split("/").some(part => part.startsWith(".") || part === "..")) { res.writeHead(404); res.end("Not found"); return; }
    const target = resolve(root, "." + path);
    if (!target.startsWith(root) || !types[extname(target)]) { res.writeHead(404); res.end("Not found"); return; }
    const bytes = await readFile(target);
    res.writeHead(200, { "Content-Type": types[extname(target)], "X-Content-Type-Options": "nosniff", "Cache-Control": "no-cache" });
    res.end(req.method === "HEAD" ? undefined : bytes);
  } catch { res.writeHead(404); res.end("Not found"); }
}).listen(port, "127.0.0.1", () => {
  console.log(`九州たんけんダーツ：http://localhost:${port}`);
  console.log(process.env.OPENWEATHER_API_KEY ? "天気キー：設定あり（値は表示しません）" : "天気キー：未設定。.env.exampleを.envへコピーして設定してください。");
});
