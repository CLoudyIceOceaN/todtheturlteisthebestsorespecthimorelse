// Browser: tabs on Scramjet + bare-mux + Epoxy over a Wisp server.
(function () {
  const { store, $, $$, esc, go, toast, pageHooks, settings, setSetting, onSettings } = window.TB;
  const CFG = window.TB_CONFIG;
  const BASE = location.pathname.replace(/[^/]*$/, "");
  /* ---------- Search and addresses ---------- */
  const ENGINES = {
    duckduckgo: { name: "DuckDuckGo", icon: "fa-solid fa-magnifying-glass", url: "https://duckduckgo.com/?q=%s", safe: "&kp=1" },
    google: { name: "Google", icon: "fa-brands fa-google", url: "https://www.google.com/search?q=%s", safe: "&safe=active" },
    bing: { name: "Bing", icon: "fa-brands fa-microsoft", url: "https://www.bing.com/search?q=%s", safe: "&adlt=strict" },
    brave: { name: "Brave", icon: "fa-brands fa-brave", url: "https://search.brave.com/search?q=%s", safe: "&safesearch=strict" },
  };
  const engine = () => ENGINES[settings.engine] || ENGINES.duckduckgo;
  const searchUrl = (q) => engine().url.replace("%s", encodeURIComponent(q)) + (settings.safeSearch ? engine().safe : "");
  const looksLikeUrl = (s) => /^https?:\/\//i.test(s.trim()) || /^[\w-]+(\.[\w-]+)+(:\d+)?(\/\S*)?$/.test(s.trim());
  function toUrl(input) {
    const s = input.trim();
    if (!s) return null;
    if (/^https?:\/\//i.test(s)) return s;
    if (looksLikeUrl(s)) return "https://" + s;
    return searchUrl(s);
  }
  function paintEngine() {
    const e = engine();
    $("#ntpEngine").innerHTML = `<i class="${e.icon}"></i>`;
    $("#ntpEngine").title = "Searching with " + e.name + (settings.safeSearch ? " (SafeSearch on)" : "");
    $("#ntpQuery").placeholder = `Search ${e.name} or type a web address`;
  }
  // Click the engine icon to switch engines.
  $("#ntpEngine").style.cursor = "pointer";
  $("#ntpEngine").addEventListener("click", () => {
    const keys = Object.keys(ENGINES);
    setSetting("engine", keys[(keys.indexOf(settings.engine) + 1) % keys.length]);
    toast("Searching with " + engine().name);
  });

  /* ---------- New tab shortcuts: your most visited sites, topped up with a few defaults ---------- */
  const DEFAULT_SHORTCUTS = [
    { name: "Wikipedia", url: "https://en.wikipedia.org" },
    { name: "Scratch", url: "https://scratch.mit.edu" },
    { name: "Khan Academy", url: "https://www.khanacademy.org" },
    { name: "Desmos", url: "https://www.desmos.com/calculator" },
    { name: "Coolmath", url: "https://www.coolmathgames.com" },
    { name: "GitHub", url: "https://github.com" },
    { name: "NASA", url: "https://www.nasa.gov" },
    { name: "Duolingo", url: "https://www.duolingo.com" },
  ];
  const SITE_ICONS = [
    [/wikipedia/, "fa-brands fa-wikipedia-w"], [/youtube/, "fa-brands fa-youtube"], [/scratch\.mit/, "fa-solid fa-cat"],
    [/khanacademy/, "fa-solid fa-graduation-cap"], [/coolmath/, "fa-solid fa-calculator"], [/desmos/, "fa-solid fa-chart-line"],
    [/github/, "fa-brands fa-github"], [/google\./, "fa-brands fa-google"], [/duckduckgo/, "fa-solid fa-magnifying-glass"],
    [/reddit/, "fa-brands fa-reddit-alien"], [/duolingo/, "fa-solid fa-language"], [/nasa\.gov/, "fa-solid fa-rocket"],
  ];
  const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } };
  function siteIcon(url) {
    const host = hostOf(url);
    const hit = SITE_ICONS.find(([re]) => re.test(host));
    if (hit) return `<i class="${hit[1]}"></i>`;
    return `<img class="fav" src="https://icons.duckduckgo.com/ip3/${esc(host)}.ico" alt="" data-letter="${esc((host[0] || "?").toUpperCase())}">`;
  }
  let visits = store.get("visits", {});
  let hiddenSites = store.get("hiddenSites", []);
  function recordVisit(url, title) {
    const host = hostOf(url);
    if (!host || /duckduckgo|google\.|bing\.|search\.brave/.test(host) && /[?&]q=/.test(url)) return;
    const v = visits[host] || { n: 0, url: new URL(url).origin, name: host };
    v.n++;
    if (title) v.name = title.split(/ [-|–—·] /)[0].slice(0, 24);
    visits[host] = v;
    store.set("visits", visits);
  }
  function shortcuts() {
    const seen = new Set(hiddenSites);
    const out = [];
    const add = (s) => { const h = hostOf(s.url); if (h && !seen.has(h)) { seen.add(h); out.push(s); } };
    Object.values(visits).filter(v => v.n >= 2).sort((a, b) => b.n - a.n).forEach(add);
    DEFAULT_SHORTCUTS.forEach(add);
    return out.slice(0, 8);
  }
  function renderShortcuts() {
    const list = shortcuts();
    $("#ntpDial").innerHTML = list.map((s, i) => `<div class="dial-item" style="--i:${i}">
      <button class="glass-tile sheen" data-url="${esc(s.url)}" title="${esc(s.url)}">${siteIcon(s.url)}</button>
      <span class="dial-label">${esc(s.name)}</span>
      <button class="dial-x" data-hide="${esc(hostOf(s.url))}" title="Remove"><i class="fa-solid fa-xmark"></i></button></div>`).join("");
    $$("#ntpDial img.fav").forEach(img => img.addEventListener("error", () => {
      img.replaceWith(Object.assign(document.createElement("span"), { className: "letter", textContent: img.dataset.letter }));
    }, { once: true }));
  }
  $("#ntpDial").addEventListener("click", (e) => {
    const hide = e.target.closest("[data-hide]");
    if (hide) {
      hiddenSites.push(hide.dataset.hide);
      store.set("hiddenSites", hiddenSites);
      renderShortcuts();
      return;
    }
    const b = e.target.closest("[data-url]");
    if (b) navigate(b.dataset.url);
  });

  const BLOCK_WORDS = ["porn", "xxx", "hentai", "nsfw", "xvideos", "xnxx", "xhamster", "onlyfans", "rule34", "casino", "bet365", "stake.com", "omegle", "chatroulette"];

  /* ---------- Wisp servers ---------- */
  let servers = store.get("servers", CFG.WISP_SERVERS);
  let activeServer = store.get("server", null);
  const latency = {};

  function pingServer(url) {
    return new Promise((resolve) => {
      const start = performance.now();
      let ws;
      const done = (ok) => { clearTimeout(t); try { ws && ws.close(); } catch {} latency[url] = ok ? Math.round(performance.now() - start) : -1; resolve(latency[url]); };
      const t = setTimeout(() => done(false), 4000);
      try { ws = new WebSocket(url); ws.onopen = () => done(true); ws.onerror = () => done(false); }
      catch { done(false); }
    });
  }
  async function pickFastest() {
    await Promise.all(servers.map(s => pingServer(s.url)));
    renderServers();
    if (activeServer && latency[activeServer] >= 0) return activeServer;
    const ok = servers.filter(s => latency[s.url] >= 0).sort((a, b) => latency[a.url] - latency[b.url]);
    return ok[0]?.url || null;
  }
  function renderServers() {
    const el = $("#serverList");
    el.innerHTML = servers.map((s, i) => {
      const ms = latency[s.url];
      return `<div class="server${s.url === currentWisp ? " on" : ""}" data-i="${i}">
        <span class="dot ${ms == null ? "" : ms >= 0 ? "ok" : "bad"}"></span>
        <div class="meta"><b>${esc(s.name)}</b><div>${esc(s.url)}</div></div>
        <span class="ms">${ms == null ? "" : ms >= 0 ? ms + " ms" : "offline"}</span>
        ${i >= CFG.WISP_SERVERS.length ? '<button class="rm" title="Remove"><i class="fa-solid fa-xmark"></i></button>' : ""}</div>`;
    }).join("");
  }
  $("#serverList").addEventListener("click", (e) => {
    const row = e.target.closest(".server");
    if (!row) return;
    const s = servers[+row.dataset.i];
    if (e.target.closest(".rm")) { servers.splice(+row.dataset.i, 1); store.set("servers", servers); renderServers(); return; }
    activeServer = s.url;
    store.set("server", s.url);
    if (booted) setTransport(s.url).then(() => toast("Switched to " + s.name));
    renderServers();
  });
  $("#serverAddBtn").addEventListener("click", () => {
    const url = $("#serverAdd").value.trim();
    if (!/^wss?:\/\//.test(url)) return toast("Server addresses start with wss://");
    servers.push({ name: "Custom", url });
    store.set("servers", servers);
    $("#serverAdd").value = "";
    pingServer(url).then(renderServers);
  });
  $("#serverTest").addEventListener("click", async () => { await Promise.all(servers.map(s => pingServer(s.url))); renderServers(); });

  /* ---------- Safety settings → service worker ---------- */
  function pushSettings() {
    const msg = { type: "tb-settings", safeSearch: settings.safeSearch, adblock: settings.adblock };
    navigator.serviceWorker?.controller?.postMessage(msg);
    navigator.serviceWorker?.getRegistration(BASE).then(r => r?.active?.postMessage(msg)).catch(() => {});
    const on = settings.safeSearch && settings.adblock;
    $("#shield").classList.toggle("off", !settings.safeSearch && !settings.adblock);
    $("#shieldText").textContent = on ? "Protected" : settings.safeSearch ? "SafeSearch" : settings.adblock ? "Ad blocker" : "Basic";
  }
  onSettings((key) => {
    if (key === "safeSearch" || key === "adblock") pushSettings();
    if (key === "engine" || key === "safeSearch") paintEngine();
    if (key === "engine" && settings.engine === "google") toast("Heads up: Google often asks the shared proxy servers for a CAPTCHA. Brave works best.");
  });
  $("#shield").addEventListener("click", () => go("settings"));

  /* ---------- Repair: throw away the proxy's service worker and database, then reload ---------- */
  async function repairProxy() {
    toast("Repairing the browser…");
    try { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch {}
    await new Promise(res => { const q = indexedDB.deleteDatabase("$scramjet"); q.onsuccess = q.onerror = q.onblocked = res; setTimeout(res, 2000); });
    store.set("page", "browser");
    location.reload();
  }
  addEventListener("message", (e) => {
    // Proxied sites share this origin, so ask first rather than trusting the message.
    if (e.data?.type === "tb-repair-proxy" && e.origin === location.origin &&
        confirm("Repair the browser? Open tabs close; games, apps and settings stay.")) repairProxy();
  });
  $("#serverTest").insertAdjacentHTML("afterend", ` <button class="btn glass" id="repairProxy"><i class="fa-solid fa-screwdriver-wrench"></i> Repair browser</button>`);
  $("#repairProxy").addEventListener("click", () => { if (confirm("Reset the browser part of Turtlebrowse? Open tabs close; games, apps and settings stay.")) repairProxy(); });

  /* ---------- Boot ---------- */
  let booted = false, booting = null, scramjet, connection, currentWisp = null;
  let readyResolve;
  const readyPromise = new Promise(r => { readyResolve = r; });
  const pending = [];

  function step(name, state) {
    const li = $(`#bootSteps [data-s="${name}"]`);
    li.className = state;
    li.querySelector("i").className = state === "done" ? "fa-solid fa-circle-check" : state === "fail" ? "fa-solid fa-circle-xmark" : "fa-regular fa-circle";
  }
  function bootError(html) {
    $("#bootErr").innerHTML = html;
    $("#bootErr").classList.add("show");
    $("#bootSpin").style.display = "none";
  }
  async function setTransport(wisp) {
    await connection.setTransport(BASE + "vendor/epoxy/index.mjs?v=2", [{ wisp }]);
    currentWisp = wisp;
    renderServers();
  }

  async function boot() {
    if (!("serviceWorker" in navigator) || !window.isSecureContext) {
      step("engine", "fail");
      return bootError("<b>The browser needs HTTPS.</b><br>Open Turtlebrowse from an https:// address.");
    }
    try {
      const { ScramjetController } = $scramjetLoadController();
      scramjet = new ScramjetController({
        prefix: BASE + "scramjet/",
        // Keep "/" readable in proxied addresses. Sites' import maps use folder entries ending in "/",
        // which only match if the proxied address ends in "/" too (CrazyGames needs this).
        codec: {
          encode: (u) => u ? encodeURIComponent(u).replace(/%2F/g, "/") : u,
          decode: (u) => u ? decodeURIComponent(u) : u,
        },
        files: {
          wasm: BASE + "vendor/scram/scramjet.wasm.wasm",
          all: BASE + "vendor/scram/scramjet.all.js?v=16",
          sync: BASE + "vendor/scram/scramjet.sync.js",
        },
      });
      await scramjet.init();
      step("engine", "done");
    } catch (e) {
      // A half-made proxy database (e.g. left by another site on this address) breaks the engine. Clear it once.
      if (/object stores? was not found|NotFoundError/i.test(String(e)) && !sessionStorage.getItem("tb-repaired")) {
        sessionStorage.setItem("tb-repaired", "1");
        for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
        await new Promise(res => { const q = indexedDB.deleteDatabase("$scramjet"); q.onsuccess = q.onerror = q.onblocked = res; });
        return location.reload();
      }
      step("engine", "fail");
      return bootError("The proxy engine didn't load: " + esc(e.message));
    }
    try {
      await navigator.serviceWorker.register(BASE + "sw.js", { scope: BASE });
      await navigator.serviceWorker.ready;
      pushSettings();
      step("sw", "done");
    } catch (e) {
      step("sw", "fail");
      return bootError("Couldn't start the service worker: " + esc(e.message));
    }
    const wisp = await pickFastest();
    if (!wisp) {
      step("server", "fail");
      return bootError("<b>No proxy server answered.</b><br>Your network might block them. Add your own server in Settings.");
    }
    step("server", "done");
    try {
      connection = new BareMux.BareMuxConnection(BASE + "vendor/baremux/worker.js");
      await setTransport(wisp);
      step("transport", "done");
    } catch (e) {
      step("transport", "fail");
      return bootError("Couldn't connect: " + esc(e.message));
    }
    booted = true;
    readyResolve(true);
    $("#boot").classList.add("hidden");
    if (!tabs.length) newTab();
    while (pending.length) navigate(pending.shift(), true);
  }

  /* ---------- Tabs ---------- */
  const tabs = [];
  let active = null;
  const blocked = (url) => { try { const h = new URL(url).hostname; return BLOCK_WORDS.some(w => h.includes(w)); } catch { return false; } };
  const favicon = (url) => { try { return `https://icons.duckduckgo.com/ip3/${new URL(url).hostname}.ico`; } catch { return ""; } };

  function newTab(after) {
    const el = document.createElement("div");
    el.className = "tab";
    el.innerHTML = `<i class="fa-solid fa-globe"></i><span class="t">New tab</span><button class="x" title="Close"><i class="fa-solid fa-xmark"></i></button>`;
    const tab = { el, sj: null, url: "", title: "New tab", pinned: false };
    if (after && tabs.includes(after) && !after.pinned) {
      after.el.after(el);
      tabs.splice(tabs.indexOf(after) + 1, 0, tab);
    } else {
      $("#tabs").insertBefore(el, $("#newTab"));
      tabs.push(tab);
    }
    el.addEventListener("click", (e) => { if (e.target.closest(".x")) closeTab(tab); else selectTab(tab); });
    el.addEventListener("auxclick", (e) => { if (e.button === 1 && !tab.pinned) closeTab(tab); });
    el.addEventListener("contextmenu", (e) => { e.preventDefault(); tabMenu(tab, e.clientX, e.clientY); });
    selectTab(tab);
    return tab;
  }

  // Right-click a tab, like Opera's tab menu.
  function tabMenu(tab, x, y) {
    const others = tabs.filter(t => t !== tab && !t.pinned);
    TB.menu(x, y, [
      { label: "New tab", icon: "fa-solid fa-plus", hint: "Alt T", run: () => newTab(tab) },
      { label: "Duplicate", icon: "fa-regular fa-clone", disabled: !tab.url, run: () => { const t = newTab(tab); go2(t, tab.url); } },
      { label: "Reload", icon: "fa-solid fa-rotate-right", disabled: !tab.url, run: () => tab.sj?.reload() },
      { label: tab.pinned ? "Unpin" : "Pin", icon: "fa-solid fa-thumbtack", run: () => pinTab(tab, !tab.pinned) },
      { label: isBookmarked(tab.url) ? "Remove bookmark" : "Bookmark", icon: "fa-regular fa-star", disabled: !tab.url, run: () => toggleBookmark(tab) },
      { sep: true },
      { label: "Close other tabs", icon: "fa-solid fa-xmark", disabled: !others.length, run: () => others.forEach(closeTab) },
      { label: "Reopen closed tab", icon: "fa-solid fa-clock-rotate-left", hint: "Alt Shift T", disabled: !closed.length, run: reopenTab },
      { label: "Close", icon: "fa-solid fa-xmark", danger: true, run: () => closeTab(tab) },
    ]);
  }
  function pinTab(tab, on) {
    tab.pinned = on;
    tab.el.classList.toggle("pinned", on);
    // Pinned tabs sit together on the left.
    tabs.splice(tabs.indexOf(tab), 1);
    const lastPinned = tabs.filter(t => t.pinned).length;
    tabs.splice(lastPinned, 0, tab);
    const before = tabs[lastPinned + 1]?.el || $("#newTab");
    $("#tabs").insertBefore(tab.el, before);
  }
  function go2(tab, url) { selectTab(tab); navigate(url); }
  const closed = [];
  function reopenTab() {
    const c = closed.pop();
    if (!c) return toast("No closed tabs to bring back");
    const t = newTab();
    navigate(c.url);
    return t;
  }

  function ensureFrame(tab) {
    if (tab.sj) return tab.sj;
    const sj = scramjet.createFrame();
    sj.frame.setAttribute("allow", "fullscreen; autoplay; clipboard-write; encrypted-media; picture-in-picture");
    $("#views").appendChild(sj.frame);
    // App links (roblox-player:, steam:, zoommtg: ...) open from the main window, where Chrome
    // shows its usual "Open Roblox?" prompt without frame restrictions.
    sj.addEventListener("navigate", (e) => {
      const url = String(e.url || "").trim();
      if (!isAppLink(url)) return;
      e.preventDefault();
      openAppLink(url);
    });
    sj.addEventListener("urlchange", (e) => {
      tab.url = realUrl(e.url);
      setIcon(tab);
      if (tab === active && document.activeElement !== $("#pUrl")) $("#pUrl").value = tab.url;
      if (tab === active) paintStar();
    });
    // As soon as a page's document is ready (not after every image): title, history, add-ons.
    let readyWin = null;
    const pageReady = () => {
      let win = null;
      try { win = sj.frame.contentWindow; } catch { return; }
      if (!win || win === readyWin) return;
      readyWin = win;
      let title = "";
      try { title = win.document.title || ""; if (title) setTitle(tab, title); } catch {}
      try { tab.url = realUrl(sj.url); if (tab === active) $("#pUrl").value = tab.url; } catch {}
      if (!tab.url) return;
      recordVisit(tab.url, title);
      addHistory(tab.url, title || tab.title);
      if (tab === active) paintStar();
      loadHooks.forEach(fn => { try { fn(win, tab.url); } catch (e) { console.warn("Page hook failed", e); } });
    };
    const onContext = (e) => {
      const win = e.window;
      if (!win?.document) return;
      if (win.document.readyState === "loading") win.addEventListener("DOMContentLoaded", pageReady, { once: true });
      else pageReady();
    };
    sj.addEventListener("contextInit", onContext);
    sj.frame.addEventListener("contextInit", onContext);
    sj.frame.addEventListener("load", () => {
      setProgress(100);
      pageReady();
      try { const t = sj.frame.contentDocument?.title; if (t) { setTitle(tab, t); if (tab.url) addHistory(tab.url, t); } } catch {}
    });
    tab.sj = sj;
    return sj;
  }
  const isAppLink = (u) => /^(?!(https?|wss?|blob|data|javascript|about|mailto|file):)[a-z][a-z0-9+.-]{2,}:/i.test(u);
  function openAppLink(url) {
    const app = url.split(":")[0].replace(/-player$/, "");
    toast(`Opening ${app.charAt(0).toUpperCase() + app.slice(1)}… If nothing happens, the app isn't installed on this computer.`);
    location.href = url;
  }
  // Turn a proxied address back into the real one for the address bar.
  function realUrl(u) {
    u = String(u || "");
    const pre = location.origin + BASE + "scramjet/";
    for (let i = 0; i < 5 && u.startsWith(pre); i++) { try { u = scramjet.decodeUrl(u); } catch { break; } }
    return u;
  }
  function setTitle(tab, title) { tab.title = title; tab.el.querySelector(".t").textContent = title; tab.el.title = title; }
  function setIcon(tab) {
    const old = tab.el.firstElementChild;
    if (!tab.url) { old.outerHTML = `<i class="fa-solid fa-globe"></i>`; return; }
    const src = favicon(tab.url);
    if (old.tagName === "IMG" && old.src === src) return;
    const img = new Image();
    img.src = src; img.alt = "";
    img.onerror = () => img.replaceWith(Object.assign(document.createElement("i"), { className: "fa-solid fa-globe" }));
    old.replaceWith(img);
  }

  function selectTab(tab) {
    active = tab;
    paintCfBar();
    tabs.forEach(t => {
      t.el.classList.toggle("active", t === tab);
      t.sj?.frame.classList.toggle("active", t === tab && !!t.url);
    });
    if (!tab.url) renderShortcuts();
    $("#ntp").classList.toggle("active", !tab.url);
    $("#views").classList.toggle("ntp-on", !tab.url);
    $("#pUrl").value = tab.url || "";
    paintStar();
    if (!tab.url) { renderNtpBookmarks(); setTimeout(() => $("#ntpQuery").focus(), 60); }
  }
  function closeTab(tab) {
    const i = tabs.indexOf(tab);
    if (i < 0) return;
    if (tab.url) { closed.push({ url: tab.url, title: tab.title }); if (closed.length > 20) closed.shift(); }
    tabs.splice(i, 1);
    tab.el.remove();
    tab.sj?.frame.remove();
    if (!tabs.length) newTab();
    else if (active === tab) selectTab(tabs[Math.max(0, i - 1)]);
  }

  function navigate(input, inNewTab) {
    const url = toUrl(input);
    if (!url) return;
    if (blocked(url)) { toast("That site is blocked on Turtlebrowse"); return; }
    if (inNewTab && active?.url) newTab();
    if (!active) newTab();
    const sj = ensureFrame(active);
    active.url = url;
    setTitle(active, new URL(url).hostname.replace(/^www\./, ""));
    setIcon(active);
    $("#pUrl").value = url;
    $("#ntp").classList.remove("active");
    $("#views").classList.remove("ntp-on");
    sj.frame.classList.add("active");
    setProgress(25);
    sj.go(url);
  }

  /* ---------- Bookmarks and history ---------- */
  let bookmarks = store.get("bookmarks", []);
  let history = store.get("history", []);
  const sameUrl = (a, b) => a && b && a.replace(/\/$/, "") === b.replace(/\/$/, "");
  const isBookmarked = (url) => bookmarks.some(b => sameUrl(b.url, url));
  const bmListeners = [];
  function saveBookmarks() { store.set("bookmarks", bookmarks); renderNtpBookmarks(); paintStar(); bmListeners.forEach(fn => fn()); }
  function toggleBookmark(tab = active) {
    if (!tab?.url) return;
    if (isBookmarked(tab.url)) { bookmarks = bookmarks.filter(b => !sameUrl(b.url, tab.url)); toast("Bookmark removed"); }
    else { bookmarks.unshift({ url: tab.url, title: (tab.title || hostOf(tab.url)).slice(0, 80), t: Date.now() }); toast("Bookmarked"); }
    saveBookmarks();
  }
  function paintStar() {
    const on = !!active?.url && isBookmarked(active.url);
    $("#pStar").classList.toggle("on", on);
    $("#pStar i").className = (on ? "fa-solid" : "fa-regular") + " fa-star";
    $("#pStar").disabled = !active?.url;
  }
  function renderNtpBookmarks() {
    const el = $("#ntpBookmarks");
    el.hidden = !bookmarks.length;
    el.innerHTML = bookmarks.slice(0, 12).map(b => `<button class="bm-chip glass sheen" data-url="${esc(b.url)}" title="${esc(b.url)}">
      <img src="${esc(favicon(b.url))}" alt="" onerror="this.remove()"><span>${esc(b.title)}</span></button>`).join("");
  }
  $("#ntpBookmarks").addEventListener("click", (e) => { const b = e.target.closest("[data-url]"); if (b) navigate(b.dataset.url); });
  $("#pStar").addEventListener("click", () => toggleBookmark());
  function addHistory(url, title) {
    if (history[0] && sameUrl(history[0].url, url)) { history[0].title = title || history[0].title; }
    else history.unshift({ url, title: (title || hostOf(url)).slice(0, 80), t: Date.now() });
    if (history.length > 400) history.length = 400;
    store.set("history", history);
    bmListeners.forEach(fn => fn());
  }
  const loadHooks = [];

  /* ---------- Downloads ---------- */
  // The service worker hands files to the real browser (they land in the Downloads folder)
  // and reports progress here.
  let downloads = store.get("downloads", []).filter(d => d.state !== "start" && d.state !== "progress");
  const fmtSize = (n) => !n ? "" : n < 1024 ? n + " B" : n < 1048576 ? (n / 1024).toFixed(0) + " KB" : n < 1073741824 ? (n / 1048576).toFixed(1) + " MB" : (n / 1073741824).toFixed(2) + " GB";
  function saveDownloads() { store.set("downloads", downloads.slice(0, 40)); }
  navigator.serviceWorker?.addEventListener("message", ({ data }) => {
    if (data?.type === "tb-open-app" && isAppLink(String(data.url || ""))) return openAppLink(data.url);
    if (!data || data.type !== "tb-download") return;
    let d = downloads.find(x => x.id === data.id);
    if (!d) { d = { id: data.id, t: Date.now() }; downloads.unshift(d); }
    Object.assign(d, { name: data.name, url: data.url, total: data.total, got: data.got, state: data.state });
    if (data.state === "start") toast(`Downloading ${data.name}. It goes to your Downloads folder.`);
    if (data.state === "done") toast(`${data.name} downloaded`);
    if (data.state === "failed") toast(`${data.name} didn't finish downloading`);
    if (data.state !== "progress") saveDownloads();
    paintDownloads();
  });
  function paintDownloads() {
    const btn = $("#pDl");
    const live = downloads.filter(d => d.state === "start" || d.state === "progress");
    btn.hidden = !downloads.length;
    const pct = live.length ? Math.round(100 * live.reduce((a, d) => a + (d.total ? d.got / d.total : 0), 0) / live.length) : 100;
    btn.style.setProperty("--p", pct);
    btn.classList.toggle("busy", live.length > 0);
    if (!$("#dlPop").hidden) renderDlPop();
  }
  function renderDlPop() {
    $("#dlList").innerHTML = downloads.slice(0, 20).map(d => {
      const live = d.state === "start" || d.state === "progress";
      const pct = d.total ? Math.min(100, Math.round(100 * d.got / d.total)) : 0;
      const status = live ? `${fmtSize(d.got)}${d.total ? " of " + fmtSize(d.total) : ""}`
        : d.state === "done" ? `${fmtSize(d.got || d.total)} · In your Downloads folder` : d.state === "cancelled" ? "Cancelled" : "Didn't finish";
      return `<div class="dl-item${live ? " live" : ""}" data-id="${esc(d.id)}">
        <i class="fa-solid ${d.state === "done" ? "fa-file-arrow-down" : live ? "fa-spinner fa-spin-pulse" : "fa-circle-exclamation"}"></i>
        <div><b title="${esc(d.name)}">${esc(d.name)}</b><small>${esc(status)}</small>${live && d.total ? `<span class="dl-bar"><span style="width:${pct}%"></span></span>` : ""}</div>
        ${!live ? `<button class="icon-btn sm" data-again title="Download again"><i class="fa-solid fa-rotate-right"></i></button>` : ""}</div>`;
    }).join("") || `<p class="sp-empty">No downloads yet.</p>`;
  }
  $("#pDl").addEventListener("click", (e) => {
    e.stopPropagation();
    const pop = $("#dlPop");
    pop.hidden = !pop.hidden;
    if (!pop.hidden) renderDlPop();
  });
  $("#dlPop").addEventListener("click", (e) => {
    e.stopPropagation();
    if (e.target.closest("#dlClear")) { downloads = downloads.filter(d => d.state === "start" || d.state === "progress"); saveDownloads(); paintDownloads(); renderDlPop(); return; }
    const again = e.target.closest("[data-again]");
    if (again) { const d = downloads.find(x => x.id === again.closest("[data-id]").dataset.id); if (d) startDownload(d.url); }
  });
  document.addEventListener("click", () => { $("#dlPop").hidden = true; });
  // Download a link through the proxy without leaving the page.
  function startDownload(url) {
    const f = document.createElement("iframe");
    f.hidden = true;
    f.src = scramjet.encodeUrl(url);
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 120000);
  }
  // <a download="name"> keeps its file name: tell the worker before the request goes out.
  const nativeHref = Object.getOwnPropertyDescriptor(HTMLAnchorElement.prototype, "href").get;
  loadHooks.push((win) => {
    win.document.addEventListener("click", (e) => {
      const a = e.target?.closest?.("a[download]");
      if (!a) return;
      const name = a.getAttribute("download") || "";
      let url = "";
      try { url = nativeHref.call(a); } catch {}
      if (name && url) navigator.serviceWorker?.controller?.postMessage({ type: "tb-dlname", url, name });
    }, true);
  });
  paintDownloads();

  // Cloudflare's "verify you are human" check spots the proxy and never finishes. Rather than
  // leave the page spinning, say so and offer to open the real site in a normal Chrome tab.
  const cfStuck = new WeakMap();   // tab -> url that is stuck on a check
  function cfCheckOnPage(win) {
    const d = win.document;
    if (/^(just a moment|attention required|checking your browser|one moment)/i.test(d.title || "")) return true;
    if (d.querySelector("#challenge-form, #challenge-stage, .cf-browser-verification")) return true;
    const fields = [...d.querySelectorAll('input[name="cf-turnstile-response"]')];
    return fields.length > 0 && fields.every(f => !f.value);
  }
  function paintCfBar() {
    const bar = $("#cfBar");
    const url = active && cfStuck.get(active);
    bar.hidden = !(url && url === active.url);
  }
  loadHooks.push((win, url) => {
    const tab = tabs.find(t => { try { return t.sj?.frame.contentWindow === win; } catch { return false; } });
    if (!tab) return;
    cfStuck.delete(tab); paintCfBar();
    setTimeout(() => {
      try {
        if (tab.sj.frame.contentWindow !== win || !cfCheckOnPage(win)) return;
      } catch { return; }
      cfStuck.set(tab, tab.url); paintCfBar();
    }, 12000);
  });
  $("#cfOpen").addEventListener("click", () => { if (active?.url) window.open(active.url, "_blank", "noopener"); });
  $("#cfHide").addEventListener("click", () => { if (active) cfStuck.delete(active); paintCfBar(); });

  // Tab shortcuts while the browser is open (Ctrl+T and Ctrl+W belong to the real browser).
  document.addEventListener("keydown", (e) => {
    if (TB.page() !== "browser" || !e.altKey || e.ctrlKey || e.metaKey || !booted) return;
    if (e.code === "KeyT" && e.shiftKey) { e.preventDefault(); reopenTab(); }
    else if (e.code === "KeyT") { e.preventDefault(); newTab(active); }
    else if (e.code === "KeyW" && !e.shiftKey) { e.preventDefault(); if (active && !active.pinned) closeTab(active); }
    else if (e.code === "KeyD" && !e.shiftKey) { e.preventDefault(); toggleBookmark(); }
  });

  let progTimer;
  function setProgress(p) {
    const bar = $("#pProgress");
    clearTimeout(progTimer);
    bar.style.opacity = 1;
    bar.style.width = p + "%";
    if (p >= 100) progTimer = setTimeout(() => { bar.style.opacity = 0; bar.style.width = "0"; }, 400);
    else progTimer = setTimeout(() => setProgress(Math.min(90, p + 12)), 450);
  }

  $("#newTab").addEventListener("click", () => newTab());
  $("#pUrl").addEventListener("keydown", (e) => { if (e.key === "Enter") { navigate(e.target.value); e.target.blur(); } });
  $("#pUrl").addEventListener("focus", (e) => e.target.select());
  $("#ntpSearch").addEventListener("submit", (e) => { e.preventDefault(); navigate($("#ntpQuery").value); $("#ntpQuery").value = ""; });
  $("#pBack").addEventListener("click", () => active?.sj?.back());
  $("#pFwd").addEventListener("click", () => active?.sj?.forward());
  $("#pReload").addEventListener("click", () => { if (active?.sj && active.url) { setProgress(25); active.sj.reload(); } });
  $("#pFull").addEventListener("click", () => $("#views").requestFullscreen?.());

  renderServers();
  pushSettings();
  paintEngine();
  renderShortcuts();
  renderNtpBookmarks();
  paintStar();
  pageHooks.browser = () => { if (!booting) booting = boot(); };
  pageHooks.settings = () => { if (!Object.keys(latency).length) $("#serverTest").click(); };

  window.TB.browser = {
    toUrl, searchUrl, looksLikeUrl, realUrl,
    open(url) {
      go("browser");
      if (booted) navigate(url, true);
      else pending.push(url);
    },
    // Starts the proxy without switching pages; resolves once proxied addresses work.
    ready() { if (!booting) booting = boot(); return readyPromise; },
    proxied: (url) => scramjet.encodeUrl(url),
    onPageLoad: (fn) => loadHooks.push(fn),
    frames: () => tabs.filter(t => t.sj && t.url).map(t => ({ win: (() => { try { return t.sj.frame.contentWindow; } catch { return null; } })(), url: t.url })),
    bookmarks: () => bookmarks.slice(),
    removeBookmark(url) { bookmarks = bookmarks.filter(b => !sameUrl(b.url, url)); saveBookmarks(); },
    history: () => history.slice(),
    clearHistory() { history = []; store.set("history", history); bmListeners.forEach(fn => fn()); },
    onBookmarks: (fn) => bmListeners.push(fn),
  };
})();
