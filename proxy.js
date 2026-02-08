#!/usr/bin/env node
// ScoreCat Analytics — CORS Proxy Server
// Run this on your computer to enable fetching from ScoreCat's results portal.
// Usage: node proxy.js
// Then in the app, results will be fetched via http://localhost:3001/proxy

const http = require("http");
const https = require("https");
const url = require("url");

const PORT = 3001;
const ALLOWED_ORIGINS = ["http://localhost:8000", "http://localhost:3000", "null", "file://"];

function fetchUrl(targetUrl) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(targetUrl);
    const lib = parsed.protocol === "https:" ? https : http;
    const req = lib.get(targetUrl, { headers: { "User-Agent": "ScoreCatAnalytics/1.0" } }, (res) => {
      // Follow redirects
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return fetchUrl(res.headers.location).then(resolve).catch(reject);
      }
      let body = "";
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => resolve({ status: res.statusCode, body, headers: res.headers }));
    });
    req.on("error", reject);
    req.setTimeout(15000, () => { req.destroy(); reject(new Error("Timeout")); });
  });
}

const server = http.createServer(async (req, res) => {
  // CORS headers
  const origin = req.headers.origin || "";
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsed = url.parse(req.url, true);

  if (parsed.pathname === "/proxy" && parsed.query.url) {
    try {
      const targetUrl = parsed.query.url;
      // Only allow fetching from scorecatonline.com and meetscoresonline.com
      const targetHost = new URL(targetUrl).hostname;
      if (!targetHost.includes("scorecatonline.com") && !targetHost.includes("meetscoresonline.com")) {
        res.writeHead(403, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Only ScoreCat and MeetScoresOnline URLs are allowed" }));
        return;
      }

      console.log(`[proxy] Fetching: ${targetUrl}`);
      const result = await fetchUrl(targetUrl);
      res.writeHead(result.status, { "Content-Type": "text/html; charset=utf-8" });
      res.end(result.body);
    } catch (e) {
      console.error(`[proxy] Error: ${e.message}`);
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: e.message }));
    }
    return;
  }

  if (parsed.pathname === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok", time: new Date().toISOString() }));
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not found. Use /proxy?url=<encoded-url>" }));
});

server.listen(PORT, () => {
  console.log(`ScoreCat CORS Proxy running on http://localhost:${PORT}`);
  console.log(`Usage: http://localhost:${PORT}/proxy?url=https://results.scorecatonline.com/...`);
  console.log(`\nAllowed targets: scorecatonline.com, meetscoresonline.com`);
});
