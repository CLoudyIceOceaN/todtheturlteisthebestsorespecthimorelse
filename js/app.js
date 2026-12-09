// Turtlebrowse shell: settings, appearance, battery saver, sidebar, navigation, boot screen,
// Ctrl+K search and the Settings page.

const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem("tb:" + key); return v == null ? fallback : JSON.parse(v); }
    catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem("tb:" + key, JSON.stringify(value)); } catch {}
  },
};
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove("show"), 2600);
}

/* ---------- Settings ---------- */
const DEFAULT_WORDS = ["Ready to play?", "Explore the web.", "Build your own app.", "Learn something new.", "Solve today's riddle."];
const DEFAULTS = {
  safeSearch: true, adblock: true, engine: "duckduckgo",
  gameAds: true, gamePopups: true, covers: true, gameFullscreen: false,
  accent: "#5ef59b", glass: 24, tint: "clear", motion: "full", wallMotion: true, scale: "1", font: "sora",
  wallpaper: "lagoon", wallpaperUrl: "",
  railExpand: true, railHidden: false, railHideBrowser: false,
  saver: "auto",
  bootScreen: true, startPage: "last", confirmClose: false,
  home: { doodle: true, clock: true, words: true, daily: true, stats: false, clock24: "24", seconds: false, name: "", wordList: DEFAULT_WORDS },
};
const saved = store.get("settings", {});
const settings = { ...DEFAULTS, ...saved };
settings.home = { ...DEFAULTS.home, ...(saved.home || {}) };
const listeners = [];

function setSetting(key, value) {
  settings[key] = value;
  store.set("settings", settings);
  applyAppearance();
  syncControls();
  listeners.forEach(fn => fn(key, value));
}
function setHome(key, value) { setSetting("home", { ...settings.home, [key]: value }); }
const onSettings = (fn) => listeners.push(fn);

/* ---------- Battery ---------- */
const battery = { supported: false, level: 1, charging: true };
const batteryListeners = [];
const onBattery = (fn) => batteryListeners.push(fn);
if (navigator.getBattery) {
  navigator.getBattery().then(b => {
    const update = () => {
      Object.assign(battery, { supported: true, level: b.level, charging: b.charging });
      applyAppearance();
      batteryListeners.forEach(fn => fn(battery));
    };
    update();
    b.addEventListener("levelchange", update);
    b.addEventListener("chargingchange", update);
  }).catch(() => {});
}
function saverOn() {
  if (settings.saver === "on") return true;
  if (settings.saver === "off") return false;
  return slowDevice || (battery.supported && !battery.charging && battery.level < 0.3);
}
// Old Chromebooks and other low-power computers: few CPU cores or little memory.
const slowDevice = (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency || 8) <= 4;

/* ---------- Appearance ---------- */
const ACCENTS = ["#5ef59b", "#4fd8c8", "#6ecbff", "#9b8cff", "#ff8fb3", "#ff9a6b", "#ffd166", "#eef3f1"];
let currentPage = null;

function applyAppearance() {
  const root = document.documentElement.style;
  const n = parseInt(settings.accent.slice(1), 16);
  root.setProperty("--accent", settings.accent);
  root.setProperty("--accent-rgb", `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`);
  root.setProperty("--glass-blur", settings.glass + "px");
  root.zoom = settings.scale === "1" ? "" : settings.scale;
  const body = document.body;
  Object.assign(body.dataset, { wall: settings.wallpaper, motion: settings.motion, font: settings.font, tint: settings.tint });
  body.classList.toggle("wall-still", !settings.wallMotion);
  body.classList.toggle("saver", saverOn());
  body.classList.toggle("rail-expand", settings.railExpand);
  body.classList.toggle("rail-hidden", railHidden());
  const img = $("#wallImg");
  if (settings.wallpaper === "custom" && settings.wallpaperUrl) {
    img.style.backgroundImage = `url("${settings.wallpaperUrl.replace(/["\\]/g, "")}")`;
    img.classList.add("on");
  } else img.classList.remove("on");
  paintRailHide();
  paintSaver();
}
const railHidden = () => settings.railHidden || (settings.railHideBrowser && currentPage === "browser");
const animating = () => !document.hidden && !saverOn() && settings.motion !== "reduced";

function paintSaver() {
  const el = $("#saverState");
  if (!el) return;
  const on = saverOn();
  const why = settings.saver === "auto"
    ? slowDevice ? " (auto, slower computer)" : (battery.supported ? ` (auto, ${Math.round(battery.level * 100)}%${battery.charging ? ", charging" : ""})` : " (auto, no battery info)")
    : "";
  el.textContent = (on ? "On" : "Off") + why;
  el.classList.toggle("on", on);
}

function renderSwatches(el) {
  el.innerHTML = ACCENTS.map(c => `<button class="swatch${c === settings.accent ? " on" : ""}" style="background:${c};color:${c}" data-c="${c}" title="${c}"></button>`).join("");
}
function renderAllSwatches() { $$("#swatches, #swatches2").forEach(renderSwatches); }
$$("#swatches, #swatches2").forEach(el => el.addEventListener("click", (e) => {
  const s = e.target.closest(".swatch");
  if (s) { setSetting("accent", s.dataset.c); renderAllSwatches(); }
}));

/* ---------- Settings page controls ---------- */
function bindSeg(el, get, set) {
  el._paint = () => $$("button", el).forEach(b => b.classList.toggle("on", b.dataset.v === String(get())));
  $$("button", el).forEach(b => b.addEventListener("click", () => { set(b.dataset.v); el._paint(); }));
  el._paint();
}
function syncControls() {
  $$("[data-set]").forEach(el => {
    const v = settings[el.dataset.set];
    if (el.type === "checkbox") el.checked = !!v;
    else if (document.activeElement !== el) el.value = v;
  });
  $$("[data-seg]").forEach(el => el._paint?.());
}
$$("[data-set]").forEach(el => {
  const key = el.dataset.set;
  el.addEventListener(el.type === "range" ? "input" : "change", () => {
    setSetting(key, el.type === "checkbox" ? el.checked : el.type === "range" ? Number(el.value) : el.value);
  });
});
$$("[data-seg]").forEach(el => bindSeg(el, () => settings[el.dataset.seg], v => setSetting(el.dataset.seg, v)));

// Find a setting: hides options that don't match. A matching panel title shows the whole panel.
$("#setSearch").addEventListener("input", (e) => {
  const q = e.target.value.trim().toLowerCase();
  $$("#settingsGrid .panel").forEach(panel => {
    const titleHit = !q || $("h3", panel).textContent.toLowerCase().includes(q);
    let any = titleHit;
    $$(".opt", panel).forEach(opt => {
      const hit = titleHit || opt.textContent.toLowerCase().includes(q);
      opt.classList.toggle("no-match", !hit);
      any ||= hit;
    });
    panel.classList.toggle("no-match", !any);
  });
});

/* ---------- Navigation ---------- */
const pageHooks = {};
function moveIndicator() {
  const btn = $(`#railItems > .rail-btn[data-page="${currentPage}"]`);
  const ind = $("#railIndicator");
  if (!btn) { ind.style.opacity = 0; return; }
  ind.style.opacity = 1;
  ind.style.transform = `translate(${btn.offsetLeft}px, ${btn.offsetTop}px)`;
  ind.style.height = btn.offsetHeight + "px";
  if (innerWidth <= 760) ind.style.width = btn.offsetWidth + "px";
  else ind.style.width = "";
}
function go(page) {
  if (!document.getElementById(page) || !$(`#${page}`).classList.contains("page")) page = "home";
  if (page === currentPage) { pageHooks[page]?.(); return; }
  currentPage = page;
  document.body.dataset.page = page;
  $$(".page").forEach(p => p.classList.toggle("active", p.id === page));
  $$(".rail-btn[data-page]").forEach(b => b.classList.toggle("active", b.dataset.page === page));
  applyAppearance();
  moveIndicator();
  store.set("page", page);
  pageHooks[page]?.();
}
$$("[data-page]").forEach(b => b.addEventListener("click", () => go(b.dataset.page)));
addEventListener("resize", moveIndicator);

/* ---------- Sidebar: hide, peek, toggle ---------- */
const rail = $("#rail");
function toggleRail() {
  setSetting("railHidden", !railHidden());
  if (!settings.railHidden && settings.railHideBrowser && currentPage === "browser") setSetting("railHideBrowser", false);
  rail.classList.remove("peek");
  toast(settings.railHidden ? "Sidebar hidden. Point at the left edge or press Alt Z." : "Sidebar is back");
}
function paintRailHide() {
  const hidden = document.body.classList.contains("rail-hidden");
  const btn = $("#railHide");
  $("i", btn).className = "fa-solid " + (hidden ? "fa-thumbtack" : "fa-angles-left");
  $(".lbl", btn).textContent = hidden ? "Keep sidebar open" : "Hide sidebar";
}
$("#railHide").addEventListener("click", toggleRail);
$("#railEdge").addEventListener("mouseenter", () => rail.classList.add("peek"));
$("#railEdge").addEventListener("click", () => rail.classList.add("peek"));
rail.addEventListener("mouseleave", () => rail.classList.remove("peek"));
rail.addEventListener("click", (e) => { if (e.target.closest(".rail-btn:not(#railHide)")) rail.classList.remove("peek"); });

/* ---------- Fullscreen ---------- */
function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.();
  else document.documentElement.requestFullscreen?.().catch(() => toast("Fullscreen isn't allowed here"));
}
$("#fullBtn").addEventListener("click", toggleFullscreen);
document.addEventListener("fullscreenchange", () => {
  const full = document.fullscreenElement === document.documentElement;
  $("#fullBtn i").className = "fa-solid " + (full ? "fa-compress" : "fa-expand");
  $("#fullBtn .lbl").textContent = full ? "Exit fullscreen" : "Fullscreen";
});

/* ---------- Keyboard ---------- */
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.code === "KeyK") { e.preventDefault(); togglePalette(); return; }
  if (!e.altKey || e.ctrlKey || e.metaKey) return;
  const key = (e.code || "").replace("Key", "").toLowerCase();
  const page = { h: "home", g: "games", b: "browser", a: "apps", x: "addons", s: "settings" }[key];
  if (page) { e.preventDefault(); go(page); }
  else if (key === "z") { e.preventDefault(); toggleRail(); }
  else if (key === "f") { e.preventDefault(); toggleFullscreen(); }
});

/* Pointer-following light on glass. */
document.addEventListener("pointermove", (e) => {
  if (document.body.classList.contains("saver")) return;
  const el = e.target.closest?.(".sheen, .glass-tile, .card, .feat");
  if (!el) return;
  const r = el.getBoundingClientRect();
  el.style.setProperty("--mx", e.clientX - r.left + "px");
  el.style.setProperty("--my", e.clientY - r.top + "px");
}, { passive: true });

/* Pause every animation while the tab is in the background. */
const visibilityListeners = [];
document.addEventListener("visibilitychange", () => {
  document.body.classList.toggle("paused", document.hidden);
  visibilityListeners.forEach(fn => fn(!document.hidden));
});

addEventListener("beforeunload", (e) => { if (settings.confirmClose) { e.preventDefault(); e.returnValue = ""; } });

/* ---------- Search everything (Ctrl K) ---------- */
const PAGES = [
  { label: "Home", icon: "fa-solid fa-house", page: "home", hint: "Alt H" },
  { label: "Games", icon: "fa-solid fa-gamepad", page: "games", hint: "Alt G" },
  { label: "Browser", icon: "fa-solid fa-globe", page: "browser", hint: "Alt B" },
  { label: "Apps", icon: "fa-solid fa-shapes", page: "apps", hint: "Alt A" },
  { label: "Add-ons", icon: "fa-solid fa-puzzle-piece", page: "addons", hint: "Alt X" },
  { label: "Settings", icon: "fa-solid fa-gear", page: "settings", hint: "Alt S" },
];
function actions() {
  const saver = saverOn();
  return [
    { label: railHidden() ? "Show the sidebar" : "Hide the sidebar", icon: "fa-solid fa-table-columns", hint: "Alt Z", run: toggleRail },
    { label: document.fullscreenElement ? "Exit fullscreen" : "Fullscreen", icon: "fa-solid fa-expand", hint: "Alt F", run: toggleFullscreen },
    { label: saver ? "Turn battery saver off" : "Turn battery saver on", icon: "fa-solid fa-battery-half", run: () => { setSetting("saver", saver ? "off" : "on"); toast("Battery saver " + (saver ? "off" : "on")); } },
    { label: "Surprise me with a game", icon: "fa-solid fa-shuffle", run: () => { go("games"); window.TB.games?.random(); } },
    { label: "Customize the home screen", icon: "fa-solid fa-sliders", run: () => { go("home"); window.TB.home?.openDrawer(); } },
    { label: "New app", icon: "fa-solid fa-plus", run: () => { go("apps"); window.TB.apps?.edit(); } },
    { label: "Make an add-on", icon: "fa-solid fa-puzzle-piece", run: () => { go("addons"); window.TB.addons?.edit(); } },
  ];
}
function settingItems() {
  return $$("#settingsGrid .opt").map(opt => {
    const b = $("b", opt);
    const panel = opt.closest(".panel");
    return b && { label: b.textContent, icon: $("h3 i", panel).className, hint: $("h3", panel).textContent.trim(), el: opt };
  }).filter(Boolean);
}
const match = (text, words) => { const t = text.toLowerCase(); return words.every(w => t.includes(w)); };

let palItems = [], palSel = 0;
function buildPalette(q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const groups = [];
  const add = (name, items) => { if (items.length) groups.push([name, items]); };
  if (!words.length) {
    add("Go to", PAGES);
    add("Do", actions());
    const recent = store.get("recent", []).slice(0, 4).map(id => window.TB.games?.byId(id)).filter(Boolean);
    add("Recent games", recent.map(g => ({ label: g.name, game: g })));
    return groups;
  }
  add("Games", (window.TB.games?.search(q, 6) || []).map(g => ({ label: g.name, game: g })));
  add("Apps", (window.TB.apps?.list() || []).filter(a => match(a.name, words)).slice(0, 5)
    .map(a => ({ label: a.name, icon: "fa-solid " + a.icon, color: a.color, hint: a.kind === "url" ? "Website" : "App", run: () => window.TB.apps.open(a.id) })));
  add("Go to", PAGES.filter(p => match(p.label, words)));
  add("Do", actions().filter(a => match(a.label, words)));
  add("Settings", settingItems().filter(s => match(s.label + " " + s.hint, words)).slice(0, 5));
  const looksUrl = window.TB.browser?.looksLikeUrl(q);
  add("Web", [{ label: looksUrl ? q : `Search the web for "${q}"`, icon: looksUrl ? "fa-solid fa-arrow-up-right-from-square" : "fa-solid fa-magnifying-glass", hint: "Browser", run: () => window.TB.browser.open(q) }]);
  return groups;
}
function renderPalette() {
  const groups = buildPalette($("#palInput").value);
  palItems = groups.flatMap(([, items]) => items);
  palSel = Math.min(palSel, Math.max(0, palItems.length - 1));
  let i = 0;
  $("#palList").innerHTML = groups.map(([name, items]) => `<div class="pal-group">${esc(name)}</div>` + items.map(it => {
    const n = i++;
    let thumb;
    if (it.game) {
      const cover = settings.covers && window.TB.games.coverUrl(it.game);
      thumb = cover ? `<img src="${cover}" alt="">` : `<i class="fa-solid fa-gamepad"></i>`;
    } else thumb = `<i class="${esc(it.icon)}"></i>`;
    return `<div class="pal-item${n === palSel ? " on" : ""}" data-n="${n}"><span class="thumb"${it.color ? ` style="--c:${esc(it.color)}"` : ""}>${thumb}</span>${esc(it.label)}<small>${esc(it.hint || (it.game ? "Game" : ""))}</small></div>`;
  }).join("")).join("") || `<div class="pal-empty">Nothing found</div>`;
  $(".pal-item.on")?.scrollIntoView({ block: "nearest" });
}
function runPalette(it) {
  if (!it) return;
  closePalette();
  if (it.game) { go("games"); window.TB.games.open(it.game.id); }
  else if (it.page) go(it.page);
  else if (it.el) {
    go("settings");
    $("#setSearch").value = ""; $("#setSearch").dispatchEvent(new Event("input"));
    setTimeout(() => {
      it.el.scrollIntoView({ block: "center", behavior: "smooth" });
      it.el.animate([{ background: "rgba(var(--accent-rgb), .22)" }, { background: "transparent" }], { duration: 1600, easing: "ease-out" });
    }, 80);
  } else it.run?.();
}
function openPalette() {
  $("#palette").classList.add("show");
  $("#palInput").value = "";
  palSel = 0;
  renderPalette();
  $("#palInput").focus();
}
function closePalette() { $("#palette").classList.remove("show"); $("#palInput").blur(); }
function togglePalette() { $("#palette").classList.contains("show") ? closePalette() : openPalette(); }
$("#paletteBtn").addEventListener("click", openPalette);
$("#palInput").addEventListener("input", () => { palSel = 0; renderPalette(); });
$("#palInput").addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    if (!palItems.length) return;
    palSel = (palSel + (e.key === "ArrowDown" ? 1 : -1) + palItems.length) % palItems.length;
    renderPalette();
  } else if (e.key === "Enter") { e.preventDefault(); runPalette(palItems[palSel]); }
  else if (e.key === "Escape") { e.stopPropagation(); closePalette(); }
});
$("#palList").addEventListener("click", (e) => { const it = e.target.closest("[data-n]"); if (it) runPalette(palItems[+it.dataset.n]); });
$("#palette").addEventListener("click", (e) => { if (e.target.id === "palette") closePalette(); });

/* ---------- Small pop-up menu (tab menu, panel menu) ---------- */
const menuEl = Object.assign(document.createElement("div"), { className: "ctx-menu glass", hidden: true });
document.body.appendChild(menuEl);
let menuItems = [];
function showMenu(x, y, items) {
  menuItems = items;
  menuEl.innerHTML = items.map((it, i) => it.sep ? `<div class="ctx-sep"></div>` :
    `<button data-i="${i}"${it.disabled ? " disabled" : ""}${it.danger ? ' class="danger"' : ""}><i class="${esc(it.icon || "")}"></i><span>${esc(it.label)}</span>${it.hint ? `<small>${esc(it.hint)}</small>` : ""}</button>`).join("");
  menuEl.hidden = false;
  const r = menuEl.getBoundingClientRect();
  menuEl.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + "px";
  menuEl.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + "px";
  $("button:not([disabled])", menuEl)?.focus({ preventScroll: true });
}
const hideMenu = () => { menuEl.hidden = true; };
menuEl.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-i]");
  if (!b) return;
  hideMenu();
  menuItems[+b.dataset.i]?.run?.();
});
document.addEventListener("pointerdown", (e) => { if (!menuEl.hidden && !menuEl.contains(e.target)) hideMenu(); }, true);
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menuEl.hidden) { e.stopPropagation(); hideMenu(); } }, true);
addEventListener("blur", hideMenu);
addEventListener("resize", hideMenu);

/* ---------- Your data ---------- */
$("#exportCfg").addEventListener("click", () => {
  const data = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k.startsWith("tb:")) data[k] = localStorage.getItem(k);
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  a.download = "turtlebrowse-backup.json";
  a.click();
});
$("#importCfg").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    Object.entries(data).forEach(([k, v]) => { if (k.startsWith("tb:")) localStorage.setItem(k, v); });
    location.reload();
  } catch { toast("That file isn't a Turtlebrowse backup."); }
});
$("#resetSettings").addEventListener("click", () => {
  if (!confirm("Put every setting back to normal? Your favorites, apps and play history stay.")) return;
  store.set("settings", {});
  location.reload();
});
$("#wipeCfg").addEventListener("click", () => {
  if (!confirm("Erase everything: settings, favorites, apps and play history?")) return;
  Object.keys(localStorage).filter(k => k.startsWith("tb:")).forEach(k => localStorage.removeItem(k));
  location.reload();
});

/* ---------- Welcome ---------- */
function maybeWelcome() {
  if (!store.get("welcomed3", false)) setTimeout(() => $("#welcome").classList.add("show"), 300);
}
$("#welcomeOk").addEventListener("click", () => {
  $("#welcome").classList.remove("show");
  store.set("welcomed3", true);
});

/* ---------- Escape closes whatever is on top ---------- */
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if ($("#palette").classList.contains("show")) closePalette();
  else if ($("#welcome").classList.contains("show")) $("#welcomeOk").click();
});

/* ---------- Boot screen ---------- */
function runBootScreen() {
  const screen = $("#bootScreen"), btn = $("#bootBtn"), log = $("#bootLog");
  screen.hidden = false;
  setTimeout(() => btn.focus(), 50);
  let started = false;
  const wait = (ms) => new Promise(r => setTimeout(r, settings.motion === "reduced" ? 0 : ms));
  async function line(text, work) {
    const row = document.createElement("div");
    row.textContent = text + " ";
    log.appendChild(row);
    let result = "ok";
    try { result = (await Promise.race([work ? work() : wait(160), wait(2500).then(() => "skipped")])) || "ok"; }
    catch { result = "skipped"; }
    const s = document.createElement("span");
    s.className = "ok";
    s.textContent = result;
    row.appendChild(s);
  }
  async function boot() {
    if (started) return;
    started = true;
    btn.classList.add("pressed");
    $(".boot-foot", screen).hidden = true;
    await line("Loading settings ......");
    await line("Loading games .........", () => window.TB.games?.load().then(() => window.TB.games.count().toLocaleString() + " games"));
    await line("Loading apps ..........", async () => { const n = window.TB.apps?.list().length || 0; return n === 1 ? "1 app" : n + " apps"; });
    await line("Checking battery ......", async () => battery.supported ? Math.round(battery.level * 100) + "%" + (saverOn() ? ", saver on" : "") : "ok");
    await line("Starting home screen ..");
    await wait(250);
    screen.classList.add("leaving");
    document.body.classList.add("just-booted");
    removeEventListener("keydown", onKey, true);
    setTimeout(() => { screen.hidden = true; screen.classList.remove("leaving"); maybeWelcome(); }, 700);
  }
  function onKey(e) {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); boot(); }
  }
  btn.addEventListener("click", boot);
  addEventListener("keydown", onKey, true);
}

window.TB = {
  store, $, $$, esc, go, toast, pageHooks, menu: showMenu, settings, setSetting, setHome, onSettings, bindSeg, renderAllSwatches,
  battery, onBattery, saverOn, animating, onVisibility: (fn) => visibilityListeners.push(fn),
  page: () => currentPage, DEFAULTS,
};

applyAppearance();
renderAllSwatches();
syncControls();
addEventListener("DOMContentLoaded", () => {
  const start = settings.startPage === "last" ? store.get("page", "home") : settings.startPage;
  go(start);
  if (settings.bootScreen) runBootScreen();
  else maybeWelcome();
});
