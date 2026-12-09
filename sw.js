// Turtlebrowse service worker: runs the Scramjet proxy, blocks ads/trackers,
// keeps adult and gambling sites out, and forces SafeSearch (both switchable in Settings except the site block).

const BASE = self.location.pathname.replace(/[^/]*$/, "");
const PREFIX = BASE + "scramjet/";

const SCRAM_URL = BASE + "vendor/scram/scramjet.all.js?v=16";
importScripts(SCRAM_URL);

const { ScramjetServiceWorker } = $scramjetLoadWorker();
const scramjet = new ScramjetServiceWorker();

/* Settings sent by the page, kept in Cache Storage so they survive the worker restarting. */
let settings = { safeSearch: true, adblock: true };
const SETTINGS_KEY = BASE + "__tb_settings";
const settingsReady = caches.open("tb-settings")
  .then(c => c.match(SETTINGS_KEY))
  .then(r => r && r.json())
  .then(s => { if (s) settings = { ...settings, ...s }; })
  .catch(() => {});

self.addEventListener("message", ({ data }) => {
  // A page clicked <a download="name">: remember the name for the request that follows.
  if (data && data.type === "tb-dlname" && typeof data.url === "string" && typeof data.name === "string") {
    dlNames.set(data.url, { name: data.name.slice(0, 200), t: Date.now() });
    return;
  }
  if (!data || data.type !== "tb-settings") return;
  settings = { safeSearch: data.safeSearch !== false, adblock: data.adblock !== false };
  caches.open("tb-settings").then(c => c.put(SETTINGS_KEY, new Response(JSON.stringify(settings)))).catch(() => {});
});

const AD_HOSTS = [
  "googlesyndication.com", "googleadservices.com", "doubleclick.net", "adnxs.com",
  "amazon-adsystem.com", "rubiconproject.com", "pubmatic.com", "criteo.com", "openx.net",
  "taboola.com", "outbrain.com", "moatads.com", "casalemedia.com", "adsafeprotected.com",
  "scorecardresearch.com", "quantserve.com", "krxd.net", "demdex.net", "advertising.com",
  "adinplay.com", "cpmstar.com", "propellerads.com", "popads.net", "adsterra.com",
  "imasdk.googleapis.com", "google-analytics.com", "googletagmanager.com", "hotjar.com",
  "unityads.unity3d.com", "media.net", "33across.com", "sharethrough.com", "teads.tv",
  "liadm.com", "kargo.com", "nexx360.io", "smartadserver.com", "adsrvr.org", "id5-sync.com", "privacymanager.io",
];
const AD_PATHS = ["facebook.com/tr", "youtube.com/api/stats/ads", "youtube.com/pagead", "youtube.com/get_midroll"];

// Never allowed, whatever the settings say. Matched against the host name.
const BLOCK_HOST_WORDS = [
  "porn", "xxx", "hentai", "nsfw", "xvideos", "xnxx", "xhamster", "redtube", "youporn",
  "onlyfans", "brazzers", "chaturbate", "stripchat", "rule34", "e621", "spankbang",
  "livejasmin", "camsoda", "bongacams", "fansly", "erome", "motherless", "nhentai",
  "casino", "bet365", "draftkings", "fanduel", "pokerstars", "roobet", "stake.com",
  "stake.us", "betway", "bovada", "williamhill", "888casino", "omegle", "ome.tv",
  "chatroulette", "thepiratebay", "1337x",
];

// Turtlebrowse's own files. Anything else on our address requested by a proxied page is a leak.
const OWN = ["", "index.html", "js/", "css/", "vendor/", "img/", "games.json", "sw.js", "favicon.ico", "README.md"];
function leakedTarget(url, request) {
  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return null;
  const rest = url.pathname.slice(BASE.length);
  if (rest.startsWith("scramjet/") || OWN.some(p => p === "" ? rest === "" : rest === p || (p.endsWith("/") && rest.startsWith(p)))) return null;
  const ref = request.referrer;
  if (!ref || !ref.startsWith(self.location.origin + PREFIX)) return null;
  const page = realUrl(new URL(ref));
  if (!page || !/^https?:$/.test(page.protocol)) return null;
  return page.origin + "/" + rest + url.search;
}

// Same address format as the proxy's codec in proxy.js: "/" stays readable.
const encodeTarget = (u) => encodeURIComponent(u).replace(/%2F/g, "/");
function realUrl(url) {
  if (!url.pathname.startsWith(PREFIX)) return null;
  try { return new URL(decodeURIComponent(url.pathname.slice(PREFIX.length)) + url.search + url.hash); }
  catch { return null; }
}
const isAd = (u) => AD_HOSTS.some(w => u.hostname === w || u.hostname.endsWith("." + w)) || AD_PATHS.some(p => (u.hostname + u.pathname).includes(p));
const isBlocked = (u) => BLOCK_HOST_WORDS.some(w => u.hostname.includes(w));

function forceSafeSearch(u) {
  const h = u.hostname.replace(/^www\./, "");
  const set = (k, v) => { if (u.searchParams.get(k) !== v) { u.searchParams.set(k, v); return true; } return false; };
  if (/^google\.[a-z.]+$/.test(h) && u.pathname.startsWith("/search")) return set("safe", "active");
  if (h === "bing.com" && u.pathname.startsWith("/search")) return set("adlt", "strict");
  if (h.endsWith("duckduckgo.com")) return set("kp", "1");
  if (h === "search.brave.com") return set("safesearch", "strict");
  if (h.endsWith("search.yahoo.com")) return set("vm", "r");
  return false;
}

function blockedPage(host) {
  const html = `<!doctype html><meta charset="utf-8"><title>Blocked</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(circle at 30% 20%,#0d3b33,#020a0b 70%);color:#e8f3ef;font:15px system-ui,sans-serif;text-align:center">
<div style="padding:36px 40px;border-radius:26px;background:rgba(255,255,255,.07);box-shadow:inset 0 1px 0 rgba(255,255,255,.25),0 20px 60px rgba(0,0,0,.4);backdrop-filter:blur(20px)">
<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#5ef59b" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="12" rx="8.6" ry="9.6"/><path d="M12 7.6l3.3 2.1v4.4L12 16.3l-3.3-2.2V9.7z"/><path d="M12 7.6V2.4M15.3 9.7l4.6-2.4M15.3 14.1l4.6 2.5M12 16.3v5.3M8.7 14.1l-4.6 2.5M8.7 9.7L4.1 7.3"/></svg>
<h1 style="font-size:22px;margin:14px 0 6px">This site is blocked</h1>
<p style="color:#9fb5ad;margin:0">${host.replace(/[<>&"]/g, "")} isn't allowed on Turtlebrowse.</p></div></body>`;
  return new Response(html, { status: 403, headers: { "content-type": "text/html; charset=utf-8" } });
}

// Google treats the shared proxy servers as robots and only shows a CAPTCHA. Offer the same search elsewhere.
const isGoogleRobotCheck = (u) => /(^|\.)google\.[a-z.]+$/.test(u.hostname) && u.pathname.startsWith("/sorry/");
function googleBlockedPage(target) {
  let q = "";
  try { q = new URL(target.searchParams.get("continue") || "").searchParams.get("q") || ""; } catch {}
  const enc = encodeURIComponent(q);
  const go = (url) => self.location.origin + PREFIX + encodeTarget(url);
  const strict = settings.safeSearch;
  const engines = [
    ["Brave", "https://search.brave.com/search?q=" + enc + (strict ? "&safesearch=strict" : "")],
    ["Bing", "https://www.bing.com/search?q=" + enc + (strict ? "&adlt=strict" : "")],
    ["DuckDuckGo", "https://duckduckgo.com/?q=" + enc + (strict ? "&kp=1" : "")],
  ];
  const safeQ = q.replace(/[<>&"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));
  const html = `<!doctype html><meta charset="utf-8"><title>Google needs a break</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(circle at 30% 20%,#0d3b33,#020a0b 70%);color:#e8f3ef;font:15px system-ui,sans-serif">
<div style="max-width:520px;padding:32px 36px;border-radius:26px;background:rgba(255,255,255,.07);box-shadow:inset 0 1px 0 rgba(255,255,255,.25),0 20px 60px rgba(0,0,0,.4)">
<h1 style="font-size:21px;margin:0 0 8px">Google won't search through the proxy</h1>
<p style="color:#9fb5ad;margin:0 0 18px;line-height:1.6">Lots of people share the proxy servers, so Google thinks they're robots and asks for a CAPTCHA every time. ${q ? `Search for <b style="color:#e8f3ef">${safeQ}</b> with:` : "Try one of these instead:"}</p>
<div style="display:flex;gap:8px;flex-wrap:wrap">${engines.map(([n, u], i) => `<a href="${go(u)}" style="text-decoration:none;font-weight:700;border-radius:12px;padding:10px 16px;${i ? "background:rgba(255,255,255,.1);color:inherit" : "background:#5ef59b;color:#06200f"}">${n}</a>`).join("")}</div>
<p style="color:#9fb5ad;margin:18px 0 0;font-size:13px">Tip: pick a different search engine in Settings so this doesn't come up again.</p></div></body>`;
  return new Response(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
}

// When a proxied page can't load at all, show why, with a button that resets the proxy.
function errorPage(target, err) {
  const msg = String(err && (err.stack || err.message) || err).slice(0, 1500).replace(/[<>&]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c]));
  const host = target.hostname.replace(/[<>&"]/g, "");
  const html = `<!doctype html><meta charset="utf-8"><title>Couldn't load ${host}</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(circle at 30% 20%,#0d3b33,#020a0b 70%);color:#e8f3ef;font:15px system-ui,sans-serif">
<div style="max-width:560px;padding:32px 36px;border-radius:26px;background:rgba(255,255,255,.07);box-shadow:inset 0 1px 0 rgba(255,255,255,.25),0 20px 60px rgba(0,0,0,.4)">
<h1 style="font-size:21px;margin:0 0 8px">${host} couldn't load</h1>
<p style="color:#9fb5ad;margin:0 0 18px;line-height:1.6">The proxy hit an error. Repairing resets the browser part of Turtlebrowse (your games, apps and settings stay).</p>
<button onclick="parent.postMessage({type:'tb-repair-proxy'},'*')" style="font:inherit;font-weight:700;border:0;border-radius:12px;padding:10px 16px;background:#5ef59b;color:#06200f;cursor:pointer">Repair browser</button>
<button onclick="location.reload()" style="font:inherit;border:0;border-radius:12px;padding:10px 16px;margin-left:6px;background:rgba(255,255,255,.1);color:inherit;cursor:pointer">Try again</button>
<details style="margin-top:18px;color:#9fb5ad"><summary style="cursor:pointer">Details</summary><pre style="white-space:pre-wrap;font-size:12px">${msg}</pre></details></div></body>`;
  return new Response(html, { status: 502, headers: { "content-type": "text/html; charset=utf-8" } });
}
// Every proxied site lives on our one address, so a strict Referrer-Policy (e.g. Poki's "strict-origin")
// would cut the browser's referrer down to just our address and the proxy couldn't tell the real site
// which page asked. Game hosts check that (Poki shows "has moved", CrazyGames' file server blocks).
// Within our address keep the full referrer; the proxy still sends sites only what they'd normally see.
function keepReferrer(res) {
  if (!res.headers.has("referrer-policy")) return res;
  const headers = new Headers(res.headers);
  headers.set("referrer-policy", "same-origin");
  try { return new Response(res.body, { status: res.status, statusText: res.statusText, headers }); }
  catch { return res; }
}
/* Translated-script cache. Scramjet rewrites every script before a page can run it, which is
   the slowest part of loading a site on an old computer. Sites send the same script files on
   every visit, so keep the rewritten copy of files the site itself says can be cached. */
const JS_CACHE = "tb-js-" + SCRAM_URL.split("v=")[1];   // a new Scramjet build starts a fresh cache
const JS_CACHE_MAX = 500, JS_MAX_AGE = 7 * 24 * 3600;
function cacheSeconds(res) {
  const cc = (res.headers.get("cache-control") || "").toLowerCase();
  if (/no-store|no-cache|private/.test(cc)) return 0;
  if (/immutable/.test(cc)) return JS_MAX_AGE;
  const m = cc.match(/(?:s-)?max-age=(\d+)/);
  return m ? Math.min(+m[1], JS_MAX_AGE) : 0;
}
async function cachedScript(request) {
  try {
    const c = await caches.open(JS_CACHE);
    const hit = await c.match(request.url);
    if (!hit) return null;
    if (+hit.headers.get("x-tb-expires") > Date.now()) return hit;
    c.delete(request.url);
  } catch {}
  return null;
}
async function storeScript(request, res) {
  const secs = res.status === 200 ? cacheSeconds(res) : 0;
  if (secs < 600) return res;
  try {
    const body = await res.arrayBuffer();
    const headers = new Headers(res.headers);
    headers.set("x-tb-expires", String(Date.now() + secs * 1000));
    const copy = new Response(body, { status: 200, statusText: res.statusText, headers });
    caches.open(JS_CACHE).then(async c => {
      await c.put(request.url, copy);
      const keys = await c.keys();          // oldest first; keep the cache from growing forever
      for (const k of keys.slice(0, Math.max(0, keys.length - JS_CACHE_MAX))) c.delete(k);
    }).catch(() => {});
    return new Response(body, { status: 200, statusText: res.statusText, headers: res.headers });
  } catch { return res; }
}

const WASM_PATH = BASE + "vendor/scram/scramjet.wasm.wasm";
let wasmJs = null;
async function wasmScript() {
  if (!wasmJs) {
    wasmJs = fetch(WASM_PATH).then(r => r.arrayBuffer()).then(buf => {
      const bytes = new Uint8Array(buf);
      let bin = "";
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      return "if ('document' in self && document.currentScript) document.currentScript.remove();\nself.WASM = '" + btoa(bin) + "';";
    });
    wasmJs.catch(() => { wasmJs = null; });
  }
  return new Response(await wasmJs, { headers: { "content-type": "text/javascript", "cache-control": "no-store" } });
}
/* ---------- Downloads: files go to the computer's Downloads folder, like a normal browser ---------- */
const dlNames = new Map();
// What a browser shows in the tab instead of saving.
const SHOWABLE = /^(text\/|image\/|video\/|audio\/|font\/|application\/(javascript|json|xml|pdf|xhtml\+xml|rss\+xml|atom\+xml|manifest\+json|wasm))/i;
function fileNameFrom(cd) {
  const star = /filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/.exec(cd || "");
  if (star) { try { return decodeURIComponent(star[1].trim().replace(/^"|"$/g, "")); } catch {} }
  const plain = /filename\s*=\s*("([^"]*)"|[^;]+)/i.exec(cd || "");
  return plain ? (plain[2] ?? plain[1]).trim() : "";
}
function downloadName(res, target, request, isPage) {
  const cd = res.headers.get("content-disposition") || "";
  const type = (res.headers.get("content-type") || "").split(";")[0].trim();
  const asked = dlNames.get(request.url);
  for (const [k, v] of dlNames) if (Date.now() - v.t > 30000) dlNames.delete(k);
  const isFile = asked || /^\s*attachment/i.test(cd) || (isPage && res.status === 200 && type && !SHOWABLE.test(type));
  if (!isFile || res.status >= 300) return null;
  dlNames.delete(request.url);
  let name = (asked && asked.name) || fileNameFrom(cd);
  if (!name) { try { name = decodeURIComponent(target.pathname.split("/").filter(Boolean).pop() || ""); } catch {} }
  name = (name || target.hostname + "-download").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").slice(0, 180);
  return name || "download";
}
function trackDownload(res, target, name) {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const total = Number(res.headers.get("content-length")) || 0;
  let got = 0, last = 0;
  const send = (state, extra) => tellClients({ type: "tb-download", id, name, url: target.href, total, got, state, ...extra });
  send("start");
  const headers = new Headers(res.headers);
  headers.set("content-disposition", `attachment; filename="${name.replace(/[^\x20-\x7e]|"/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}`);
  if (!res.body) { send("done"); return new Response(null, { status: res.status, headers }); }
  const reader = res.body.getReader();
  const body = new ReadableStream({
    async pull(ctl) {
      try {
        const { done, value } = await reader.read();
        if (done) { ctl.close(); send("done"); return; }
        got += value.byteLength;
        ctl.enqueue(value);
        if (Date.now() - last > 350) { last = Date.now(); send("progress"); }
      } catch (e) { ctl.error(e); send("failed", { error: String(e && e.message || e) }); }
    },
    cancel(reason) { reader.cancel(reason).catch(() => {}); send("cancelled"); },
  });
  return new Response(body, { status: res.status, statusText: res.statusText, headers });
}

// Links like roblox-player: open a desktop app. A page can't follow them from inside the proxy,
// so the Turtlebrowse window opens them (Chrome then asks "Open Roblox?").
const isAppLink = (u) => /^(?!(https?|wss?|blob|data|javascript|about|mailto|file):)[a-z][a-z0-9+.-]{2,}:/i.test(String(u || "").trim());
async function openAppLink(url) {
  const wins = (await self.clients.matchAll({ type: "window" }))
    .filter(c => c.frameType === "top-level" && !new URL(c.url).pathname.startsWith(PREFIX));
  const win = wins.find(c => c.focused) || wins[0];
  if (win) win.postMessage({ type: "tb-open-app", url });
}

async function tellClients(msg) {
  for (const c of await self.clients.matchAll({ type: "window", includeUncontrolled: true })) c.postMessage(msg);
}

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("tb-js-") && k !== JS_CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  const target = realUrl(url) || url;

  if (settings.adblock && isAd(target)) {
    event.respondWith(new Response(null, { status: 204 }));
    return;
  }
  // A proxied page sometimes asks for one of its own paths on *our* address (e.g. GitHub's
  // search going to /search?q=…). Send it to the same path on the real site instead.
  const leak = leakedTarget(url, event.request);
  if (leak) {
    event.respondWith(Response.redirect(new URL(PREFIX + encodeTarget(leak), self.location.origin).href, 307));
    return;
  }
  // Proxied pages load the rewriter as a <script> that sets self.WASM. Without it, anything a page
  // runs through eval / new Function goes unrewritten (games then can't reach their servers).
  if (url.origin === self.location.origin && url.pathname === WASM_PATH && event.request.destination === "script") {
    event.respondWith(wasmScript());
    return;
  }
  // Everything that isn't proxied (the site itself, game files) goes straight to the network.
  if (url.origin !== self.location.origin || !url.pathname.startsWith(PREFIX)) return;

  event.respondWith((async () => {
    await settingsReady;
    await scramjet.loadConfig();
    if (!scramjet.route(event)) return fetch(event.request);

    const dest = event.request.destination;
    const isPage = event.request.mode === "navigate" || dest === "document" || dest === "iframe";
    if (isBlocked(target)) return isPage ? blockedPage(target.hostname) : new Response(null, { status: 403 });
    if (settings.adblock && isAd(target)) return new Response(null, { status: 204 });
    if (isPage && isGoogleRobotCheck(target)) return googleBlockedPage(target);
    if (isPage && settings.safeSearch && forceSafeSearch(target)) {
      return Response.redirect(new URL(PREFIX + encodeTarget(target.href), self.location.origin).href, 302);
    }
    const isScript = dest === "script" && event.request.method === "GET";
    if (isScript) {
      const hit = await cachedScript(event.request);
      if (hit) return keepReferrer(hit);
    }
    try {
      // A request that never answers would keep this worker busy forever, which also stops
      // Turtlebrowse updates from installing. Give up on the headers after 40 seconds.
      const res = await Promise.race([
        scramjet.fetch(event),
        new Promise((_, reject) => setTimeout(() => reject(new Error("The site took too long to answer.")), 40000)),
      ]);
      const loc = isPage && res.status >= 300 && res.status < 400 && res.headers.get("location");
      if (loc && isAppLink(loc)) {
        openAppLink(loc.trim());
        return new Response(null, { status: 204 }); // the tab stays on the page it was on
      }
      const name = downloadName(res, target, event.request, isPage);
      if (name) return trackDownload(res, target, name);
      if (isScript) return keepReferrer(await storeScript(event.request, res));
      return keepReferrer(res);
    } catch (err) {
      tellClients({ type: "tb-proxy-error", url: target.href, error: String(err && err.message || err) });
      if (isPage) return errorPage(target, err);
      return new Response(null, { status: 502 });
    }
  })().catch(err => {
    // Even the config failed to load: the proxy is wedged. Pages get the repair screen.
    const dest = event.request.destination;
    if (event.request.mode === "navigate" || dest === "document" || dest === "iframe") return errorPage(target, err);
    return new Response(null, { status: 502 });
  }));
});
