// Games: the Ultimate Game Stash library with real cover art, played in a sandboxed frame.
(function () {
  const { store, $, $$, esc, toast, pageHooks, settings, onSettings } = window.TB;
  const CFG = window.TB_CONFIG;
  const PAGE_SIZE = 96;
  const COVER_BASE = "https://raw.githubusercontent.com/gn-math/covers/main/";

  let games = [], byId = new Map();
  let favs = new Set(store.get("favs", []));
  let filter = "popular", shown = PAGE_SIZE, filtered = [];
  let current = null;
  const htmlCache = new Map();

  /* Play history: how often and how long each game was played. */
  let plays = store.get("plays", {});
  const playsOf = (id) => plays[id]?.n || 0;
  const fmtTime = (s) => s < 60 ? "under a minute" : s < 3600 ? Math.round(s / 60) + " min" : (s / 3600).toFixed(1).replace(/\.0$/, "") + " h";
  let sessionStart = 0;
  function endSession() {
    if (!current || current.app || !sessionStart) return;
    const secs = Math.round((Date.now() - sessionStart) / 1000);
    sessionStart = 0;
    const p = plays[current.id] || { n: 0, s: 0 };
    p.s += Math.min(secs, 6 * 3600);
    plays[current.id] = p;
    store.set("plays", plays);
  }
  function statText(id) {
    const p = plays[id];
    if (!p?.n) return "First play";
    return `Played ${p.n === 1 ? "once" : p.n + " times"}` + (p.s >= 60 ? ` · ${fmtTime(p.s)}` : "");
  }

  const coverUrl = (g) => (g && g.c ? COVER_BASE + g.c : null);
  const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

  /* ---------- Data ---------- */
  function prettify(id) {
    let s = id.replace(/^cl/i, "").replace(/\.html?$/, "").replace(/[_-]/g, " ");
    s = s.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/([a-zA-Z])(\d)/g, "$1 $2");
    return s.replace(/\b\w/g, c => c.toUpperCase()).trim();
  }
  let loading = null;
  function load() {
    return loading ||= fetch("games.json").then(r => r.json()).then(list => {
      games = list;
      byId = new Map(games.map(g => [g.id, g]));
      render();
      renderFeatured();
      refreshFromStash();
    });
  }
  // Pick up games added to the stash since games.json was made.
  async function refreshFromStash() {
    try {
      const src = await fetch(CFG.GAME_LIST_URL, { cache: "no-store" }).then(r => r.text());
      const list = src.split("function generateAllSections")[0].match(/"(cl[^"]+)"/g) || [];
      const bad = /epstein|douche|hitler|nazi|porn|hentai|nsfw|sex|xxx|boob|strip|kimjong|diddy|nigg|fuck|shit|bitch|dumbass|badass|drug|weed|stoner|rule34|\(\d\)$/i;
      let added = 0;
      for (const q of list) {
        const id = q.slice(1, -1);
        if (id === "cl?" || byId.has(id) || bad.test(id)) continue;
        const g = { id, name: prettify(id) };
        games.push(g); byId.set(id, g); added++;
      }
      if (added) render();
    } catch {}
  }
  function search(text, limit) {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const hits = games.filter(g => { const h = g.name.toLowerCase(); return words.every(w => h.includes(w)); });
    const first = words[0];
    hits.sort((a, b) =>
      (b.name.toLowerCase().startsWith(first) - a.name.toLowerCase().startsWith(first)) ||
      ((a.hot || 9999) - (b.hot || 9999)) || (!!b.c - !!a.c) || a.name.length - b.name.length);
    return hits.slice(0, limit);
  }

  /* ---------- Cards ---------- */
  function cardHtml(g, i) {
    const cover = settings.covers ? coverUrl(g) : null;
    const fav = `<button class="fav ${favs.has(g.id) ? "on" : ""}" data-fav="${esc(g.id)}" title="Favorite"><i class="fa-solid fa-heart"></i></button>`;
    if (cover) {
      return `<div class="card glass" role="button" tabindex="0" data-id="${esc(g.id)}" title="${esc(g.name)}${playsOf(g.id) ? " · played " + playsOf(g.id) + "×" : ""}" style="--i:${i}">
        ${fav}<img src="${cover}" alt="" loading="lazy" onload="this.classList.add('loaded')"><span class="label">${esc(g.name)}</span></div>`;
    }
    return `<div class="card glass text" role="button" tabindex="0" data-id="${esc(g.id)}" title="${esc(g.name)}" style="--i:${i}">
      ${fav}<div class="title">${esc(g.name)}</div><div class="sub">${playsOf(g.id) ? "Played " + playsOf(g.id) + "×" : "Play"}</div></div>`;
  }

  function sorted() {
    const words = $("#gameSearch").value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let list = words.length ? games.filter(g => { const h = (g.name + " " + g.id).toLowerCase(); return words.every(w => h.includes(w)); }) : games.slice();
    const byName = (a, b) => a.name.localeCompare(b.name);
    if (filter === "favs") list = list.filter(g => favs.has(g.id)).sort(byName);
    else if (filter === "art") list = list.filter(g => g.c).sort((a, b) => (a.hot || 9999) - (b.hot || 9999) || byName(a, b));
    else if (filter === "az") list.sort(byName);
    else if (filter === "most") {
      list = list.filter(g => playsOf(g.id)).sort((a, b) => playsOf(b.id) - playsOf(a.id) || (plays[b.id].s || 0) - (plays[a.id].s || 0) || byName(a, b));
    } else if (filter === "recent") {
      const idx = new Map(store.get("recent", []).map((id, i) => [id, i]));
      list = list.filter(g => idx.has(g.id)).sort((a, b) => idx.get(a.id) - idx.get(b.id));
    } else list.sort((a, b) => (a.hot || 9999) - (b.hot || 9999) || (!!b.c - !!a.c) || byName(a, b));
    return list;
  }

  function render() {
    filtered = sorted();
    const grid = $("#gameGrid");
    const empty = { favs: "No favorites yet. Tap the heart on any game.", recent: "Games you play show up here.", most: "Play a few games and your most played show up here." }[filter] || "No games match that search.";
    grid.innerHTML = filtered.slice(0, shown).map((g, i) => cardHtml(g, i % PAGE_SIZE)).join("") || `<div class="empty">${empty}</div>`;
    $("#gameCount").textContent = `${games.length.toLocaleString()} games · ${games.filter(g => g.c).length} with cover art`;
    $("#loadMore").hidden = filtered.length <= shown;
  }

  function renderFeatured() {
    const day = Math.floor(Date.now() / 86400000);
    const pool = games.filter(g => g.hot && g.c);
    const pick = pool.map(g => [hash(g.id + day), g]).sort((a, b) => a[0] - b[0]).slice(0, 12).map(x => x[1]);
    $("#featuredRow").innerHTML = pick.map(g =>
      `<button class="feat glass" data-id="${esc(g.id)}"><img src="${coverUrl(g)}" alt="" loading="lazy">
        <span class="cap glass"><b>${esc(g.name)}</b><span class="play"><i class="fa-solid fa-play"></i></span></span></button>`).join("");
    $(".featured").hidden = !settings.covers || !pick.length;
  }

  function onGridClick(e) {
    const favBtn = e.target.closest("[data-fav]");
    if (favBtn) { e.stopPropagation(); toggleFav(favBtn.dataset.fav); return; }
    const tile = e.target.closest("[data-id]");
    if (tile) open(tile.dataset.id);
  }
  $("#gameGrid").addEventListener("click", onGridClick);
  $("#featuredRow").addEventListener("click", onGridClick);
  $("#gameGrid").addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.dataset.id) open(e.target.dataset.id); });

  function toggleFav(id) {
    favs.has(id) ? favs.delete(id) : favs.add(id);
    store.set("favs", [...favs]);
    $$(`[data-fav="${CSS.escape(id)}"]`).forEach(b => b.classList.toggle("on", favs.has(id)));
    if (current?.id === id) $("#gFav").classList.toggle("on", favs.has(id));
    if (filter === "favs") render();
  }

  let searchTimer;
  $("#gameSearch").addEventListener("input", () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { shown = PAGE_SIZE; render(); }, 120); });
  $("#gameChips").addEventListener("click", (e) => {
    const c = e.target.closest("[data-f]");
    if (!c) return;
    filter = c.dataset.f;
    $$("#gameChips .chip").forEach(x => x.classList.toggle("on", x === c));
    shown = PAGE_SIZE; render();
  });
  $("#loadMore").addEventListener("click", () => {
    const start = shown;
    shown += PAGE_SIZE;
    $("#gameGrid").insertAdjacentHTML("beforeend", filtered.slice(start, shown).map((g, i) => cardHtml(g, i)).join(""));
    $("#loadMore").hidden = filtered.length <= shown;
  });
  async function random() {
    await load();
    const pool = filtered.length ? filtered : games;
    if (pool.length) open(pool[Math.floor(Math.random() * pool.length)].id);
  }
  $("#randomGame").addEventListener("click", random);

  /* ---------- Cleaning game files ---------- */
  const AD_RE = /googlesyndication|adsbygoogle|doubleclick|googletagmanager|google-analytics|googleadservices|imasdk\.googleapis|adinplay|cpmstar|propellerads|popads|adsterra|amazon-adsystem|taboola|outbrain|hotjar|clarity\.ms|umami|statcounter|histats|cloudflareinsights/i;
  const SHIM = `<script>(function(){
    var noop=function(){};
    window.adsbygoogle={push:noop,loaded:true};
    window.gtag=noop; window.dataLayer=[]; window.ga=noop;
    var bad=${AD_RE.toString()};
    var f=window.fetch; if(f) window.fetch=function(u,o){try{if(bad.test(String(u&&u.url||u)))return Promise.resolve(new Response("",{status:204}));}catch(e){} return f.apply(this,arguments);};
    var xo=XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open=function(m,u){if(bad.test(String(u)))u="data:text/plain,";return xo.apply(this,[m,u].concat([].slice.call(arguments,2)));};
    if(navigator.sendBeacon) navigator.sendBeacon=function(){return true;};
  })();<\/script>`;
  const NO_POPUPS = `<script>window.open=function(){return null;};<\/script>`;

  function cleanGame(html) {
    let shim = "";
    if (settings.gameAds) {
      html = html.replace(/<script\b[^>]*\bsrc\s*=\s*["'][^"']*["'][^>]*>\s*<\/script>/gi, tag => AD_RE.test(tag) ? "" : tag);
      html = html.replace(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi, (tag, body) =>
        body.length < 3000 && /adsbygoogle|gtag\(|dataLayer|googletagmanager|google-analytics/.test(body) ? "" : tag);
      html = html.replace(/<ins\b[^>]*adsbygoogle[\s\S]*?<\/ins>/gi, "");
      html = html.replace(/<link\b[^>]*>/gi, tag => AD_RE.test(tag) ? "" : tag);
      shim += SHIM;
    }
    if (settings.gamePopups) shim += NO_POPUPS;
    if (!shim) return html;
    if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, m => m + shim);
    if (/<html[^>]*>/i.test(html)) return html.replace(/<html[^>]*>/i, m => m + shim);
    if (/<!doctype[^>]*>/i.test(html)) return html.replace(/<!doctype[^>]*>/i, m => m + shim);
    return shim + html;
  }

  async function fetchGame(id) {
    if (htmlCache.has(id)) return htmlCache.get(id);
    const file = encodeURIComponent(/\.\w+$/.test(id) ? id : id + ".html");
    let lastErr;
    for (const base of CFG.GAME_FILE_URLS) {
      try {
        const r = await fetch(base + file);
        if (!r.ok) throw new Error(r.status);
        const text = await r.text();
        if (text.length < 50) throw new Error("empty");
        htmlCache.set(id, text);
        return text;
      } catch (e) { lastErr = e; }
    }
    throw lastErr;
  }

  /* ---------- Player ---------- */
  const player = $("#player"), frame = $("#gFrame");
  const SANDBOX = "allow-scripts allow-same-origin allow-pointer-lock allow-forms allow-modals allow-downloads allow-orientation-lock";

  let pushedHash = false;   // false when the player was opened from a link, so there's no entry to go back to
  function showPlayer(hash) {
    endSession();
    frame.onload = null;
    player.classList.add("open");
    document.body.classList.add("playing");
    $("#gLoading").classList.remove("hide");
    frame.srcdoc = "<body style='background:#000'></body>";
    if (location.hash !== hash) {
      if (/^#(play|app)\//.test(location.hash)) history.replaceState(null, "", hash);
      else { history.pushState(null, "", hash); pushedHash = true; }
    }
  }

  async function open(id, restart) {
    if (settings.gameFullscreen && !restart) $(".stage").requestFullscreen?.().catch(() => {});
    showPlayer("#play/" + encodeURIComponent(id));
    frame.sandbox = SANDBOX + (settings.gamePopups ? "" : " allow-popups allow-popups-to-escape-sandbox");
    await load().catch(() => {});
    const g = byId.get(id) || { id, name: prettify(id) };
    current = g;
    $("#gName").textContent = g.name;
    $("#gFav").hidden = $("#gStat").hidden = false;
    $("#gFav").classList.toggle("on", favs.has(id));
    $("#gStat").textContent = statText(id);

    store.set("recent", [id, ...store.get("recent", []).filter(x => x !== id)].slice(0, 40));
    if (!restart) {
      const p = plays[id] || { n: 0, s: 0 };
      p.n++;
      plays[id] = p;
      store.set("plays", plays);
    }
    sessionStart = Date.now();
    if (filter === "most" || filter === "recent") render();

    try {
      const html = await fetchGame(id);
      if (current !== g) return;
      frame.onload = () => { $("#gLoading").classList.add("hide"); frame.focus(); };
      frame.srcdoc = cleanGame(html);
    } catch {
      if (current !== g) return;
      $("#gLoading").classList.add("hide");
      frame.srcdoc = `<body style="margin:0;height:100vh;display:grid;place-items:center;background:#000;color:#9ab;font:15px system-ui;text-align:center">
        <div><b style="color:#fff;font-size:18px">This game couldn't load</b><p>Check your internet connection and press restart.</p></div></body>`;
    }
  }

  // Custom HTML apps share the player. They get no same-origin access; their saved data
  // goes through postMessage (see apps.js).
  function openApp(app, html) {
    if (current?.app?.id === app.id && player.classList.contains("open")) { frame.srcdoc = html; return; }
    showPlayer("#app/" + encodeURIComponent(app.id));
    current = { id: app.id, name: app.name, app };
    frame.sandbox = "allow-scripts allow-forms allow-modals allow-downloads allow-pointer-lock";
    $("#gName").textContent = app.name;
    $("#gFav").hidden = $("#gStat").hidden = true;
    frame.onload = () => { $("#gLoading").classList.add("hide"); frame.focus(); };
    frame.srcdoc = html;
  }

  function close(fromHistory) {
    if (!player.classList.contains("open")) return;
    endSession();
    player.classList.remove("open");
    document.body.classList.remove("playing");
    frame.blur(); window.focus();       // give the keyboard back to Turtlebrowse
    current = null;
    setTimeout(() => { if (!current) frame.srcdoc = ""; }, 300);
    if (document.fullscreenElement) document.exitFullscreen();
    if (!fromHistory && /^#(play|app)\//.test(location.hash)) {
      if (pushedHash) history.back();
      else history.replaceState(null, "", location.pathname + location.search);
    }
    pushedHash = false;
    if (filter === "most") render();
  }

  $("#gBack").addEventListener("click", () => close(false));
  $("#gFav").addEventListener("click", () => current && toggleFav(current.id));
  $("#gReload").addEventListener("click", () => {
    if (!current) return;
    if (current.app) window.TB.apps?.open(current.app.id);
    else { endSession(); open(current.id, true); }
  });
  $("#gFull").addEventListener("click", () => $(".stage").requestFullscreen?.());
  $("#gDownload").addEventListener("click", async () => {
    if (!current) return;
    try {
      const a = document.createElement("a");
      const html = current.app ? window.TB.apps.html(current.app) : cleanGame(await fetchGame(current.id));
      a.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
      a.download = current.name.replace(/[^\w .-]/g, "") + ".html";
      a.click();
      toast("Saved " + a.download);
    } catch { toast("Couldn't download that game"); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !document.fullscreenElement && !document.querySelector(".modal-bg.show")) close(false);
  });
  addEventListener("popstate", () => { if (!/^#(play|app)\//.test(location.hash)) close(true); });
  addEventListener("pagehide", endSession);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) endSession();
    else if (current && !current.app && player.classList.contains("open")) sessionStart = Date.now();
  });
  function openFromHash() {
    if (!location.hash.startsWith("#play/")) return;
    const id = decodeURIComponent(location.hash.slice(6));
    if (current?.id === id) return;
    window.TB.go("games");
    open(id);
  }
  addEventListener("hashchange", openFromHash);
  addEventListener("DOMContentLoaded", openFromHash);

  onSettings((key) => { if (key === "covers" && games.length) { render(); renderFeatured(); } });
  pageHooks.games = () => { load(); };

  window.TB.games = { load, open, openApp, close, random, search, coverUrl, count: () => games.length, byId: (id) => byId.get(id) };
  load();
})();
