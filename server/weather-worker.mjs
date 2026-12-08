import { handleWeather } from "./weather-api.mjs";
import locations from "./weather-locations.json" with { type: "json" };

const publicOrigin = "https://kojishiki.github.io";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/weather") return new Response("Not found", { status: 404 });

    // GitHub Pagesから届いた場合だけ、ブラウザに応答の読み取りを許可する。
    const origin = request.headers.get("Origin");
    if (origin && origin !== publicOrigin && origin !== url.origin) {
      return new Response("Forbidden", { status: 403 });
    }

    const response = await handleWeather(request, env, locations, fetch, {
      allowedOrigin: publicOrigin,
      sharePending: false
    });
    const headers = new Headers(response.headers);
    headers.set("Vary", "Origin");
    if (origin === publicOrigin) headers.set("Access-Control-Allow-Origin", publicOrigin);
    return new Response(response.body, { status: response.status, headers });
  }
};
