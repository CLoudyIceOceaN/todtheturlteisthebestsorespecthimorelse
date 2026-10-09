// Add-ons: themes (recolor Turtlebrowse), site mods (CSS/JS added to websites in the browser)
// and sidebar panels. Built-in ones come from CATALOG; your own are made in the editor or
// installed from a .json file, and any add-on can be exported to share.
(function () {
  const { store, $, $$, esc, go, toast, pageHooks, settings, setSetting } = window.TB;

  const ICONS = ["fa-puzzle-piece", "fa-palette", "fa-wand-magic-sparkles", "fa-moon", "fa-sun", "fa-fire", "fa-bolt", "fa-leaf",
    "fa-water", "fa-heart", "fa-star", "fa-ghost", "fa-gamepad", "fa-music", "fa-book", "fa-code", "fa-note-sticky", "fa-calculator",
    "fa-globe", "fa-chart-line", "fa-bookmark", "fa-clock-rotate-left", "fa-language", "fa-eye", "fa-text-height", "fa-cookie-bite", "fa-film"];

  /* ---------- What's in the store ---------- */
  const CATALOG = [
    // Themes: accent + the three wallpaper glows + optional CSS for Turtlebrowse itself.
    { id: "gx", kind: "theme", name: "Opera GX", desc: "Red and black, sharper corners. The gamer browser look.", icon: "fa-fire",
      accent: "#fa1e4e", base: "#0a0509", w1: "#c0143c", w2: "#4a0b22", w3: "#ff3b3b",
      css: ".rail,.browser,.panel,.addon-card,.app-card,.side-panel{border-radius:12px!important}.rail-indicator{border-radius:8px}" },
    { id: "neon", kind: "theme", name: "Neon Arcade", desc: "Hot pink and electric blue.", icon: "fa-bolt",
      accent: "#c77dff", base: "#07031a", w1: "#ff2bd6", w2: "#1fb6ff", w3: "#6a2bff" },
    { id: "sakura", kind: "theme", name: "Sakura", desc: "Soft cherry blossom pinks.", icon: "fa-heart",
      accent: "#ff9ec4", base: "#14090f", w1: "#ff7aa8", w2: "#a8467a", w3: "#ffc2d6" },
    { id: "ocean", kind: "theme", name: "Deep Ocean", desc: "Dark blues with a teal glow.", icon: "fa-water",
      accent: "#4fd8e8", base: "#010a14", w1: "#0d5ea8", w2: "#0a2f6b", w3: "#1fc8c8" },
    { id: "ember", kind: "theme", name: "Ember", desc: "Warm orange, like a campfire.", icon: "fa-fire",
      accent: "#ffa45c", base: "#120804", w1: "#e0561f", w2: "#7a2410", w3: "#ffc35c" },
    { id: "terminal", kind: "theme", name: "Terminal", desc: "Green on black with a monospace font.", icon: "fa-code",
      accent: "#39ff7a", base: "#000000", w1: "#0c5a26", w2: "#03250f", w3: "#1aa84a",
      css: ":root{--display:'JetBrains Mono',monospace;--body:'JetBrains Mono',monospace}" },
    { id: "graphite", kind: "theme", name: "Graphite", desc: "Quiet greys, nothing loud.", icon: "fa-moon",
      accent: "#e6ecea", base: "#060708", w1: "#3a4046", w2: "#22272b", w3: "#5a6066" },

    // Site mods run on pages in the browser. match: host names, or * for every site.
    { id: "darkweb", kind: "mod", name: "Dark mode everywhere", desc: "Turns bright websites dark. Pictures and videos keep their colors.", icon: "fa-moon", match: "*",
      css: "html{filter:invert(.9) hue-rotate(180deg)!important;background:#fff!important}img,video,picture,canvas,iframe,embed,object,[style*='background-image']{filter:invert(1) hue-rotate(180deg)!important}" },
    { id: "cookies", kind: "mod", name: "Hide cookie pop-ups", desc: "Hides the most common cookie banners. Nothing gets accepted.", icon: "fa-cookie-bite", match: "*",
      css: "#onetrust-consent-sdk,#onetrust-banner-sdk,.fc-consent-root,#CybotCookiebotDialog,#CybotCookiebotDialogBodyUnderlay,.cc-window,.cookie-banner,#cookie-banner,#cookieConsent,.qc-cmp2-container,[id^='sp_message_container'],.osano-cm-window,#truste-consent-track,.truste_overlay,#usercentrics-root{display:none!important}html,body{overflow:auto!important}" },
    { id: "bigtext", kind: "mod", name: "Bigger text", desc: "Makes reading easier on every site.", icon: "fa-text-height", match: "*",
      css: "html{font-size:112%!important}p,li,dd{line-height:1.7!important}" },
    { id: "calm", kind: "mod", name: "Calm mode", desc: "Stops autoplaying videos and flashy animations.", icon: "fa-leaf", match: "*",
      css: "*,*::before,*::after{animation-duration:0s!important;animation-iteration-count:1!important;transition:none!important;scroll-behavior:auto!important}",
      js: "for (const v of document.querySelectorAll('video')) { v.autoplay = false; v.pause(); }" },
    { id: "ytshorts", kind: "mod", name: "YouTube: hide Shorts", desc: "Removes Shorts shelves and the Shorts button.", icon: "fa-film", match: "youtube.com",
      css: "ytd-reel-shelf-renderer,ytd-rich-shelf-renderer[is-shorts],ytd-guide-entry-renderer:has(a[title='Shorts']),ytd-mini-guide-entry-renderer[aria-label='Shorts'],grid-shelf-view-model,ytm-shorts-lockup-view-model{display:none!important}" },
    { id: "wikiread", kind: "mod", name: "Wikipedia: reading mode", desc: "Hides the menus and makes articles easier to read.", icon: "fa-book", match: "wikipedia.org",
      css: ".vector-header-container,.vector-column-start,#vector-toc-pinned-container,.vector-page-toolbar,#siteNotice,.mw-footer{display:none!important}.mw-page-container{max-width:860px!important;margin:0 auto!important}.mw-body-content{font-size:17px!important;line-height:1.75!important}" },

    // Sidebar panels. builtin = drawn by Turtlebrowse; url = a website in the panel.
    { id: "p-notes", kind: "panel", name: "Notes", desc: "A notepad that's always one click away.", icon: "fa-note-sticky", builtin: "notes" },
    { id: "p-bookmarks", kind: "panel", name: "Bookmarks", desc: "Everything you've starred.", icon: "fa-bookmark", builtin: "bookmarks" },
    { id: "p-history", kind: "panel", name: "History", desc: "Sites you visited in the browser.", icon: "fa-clock-rotate-left", builtin: "history" },
    { id: "p-calc", kind: "panel", name: "Calculator", desc: "Desmos scientific calculator.", icon: "fa-calculator", url: "https://www.desmos.com/scientific" },
    { id: "p-graph", kind: "panel", name: "Graphing", desc: "Desmos graphing calculator.", icon: "fa-chart-line", url: "https://www.desmos.com/calculator" },
    { id: "p-wiki", kind: "panel", name: "Wikipedia", desc: "Look things up without leaving your page.", icon: "fa-book", url: "https://en.m.wikipedia.org" },
    { id: "p-dict", kind: "panel", name: "Dictionary", desc: "Wiktionary, the free dictionary.", icon: "fa-language", url: "https://en.m.wiktionary.org" },
  ];
  const DEFAULT_INSTALLED = ["p-notes", "p-bookmarks", "p-history", "p-calc"];

  /* ---------- Installed add-ons ---------- */
  let installed = store.get("addons", null);
  if (!installed) {
    installed = {};
    DEFAULT_INSTALLED.forEach(id => { installed[id] = { ...CATALOG.find(a => a.id === id), enabled: true }; });
    store.set("addons", installed);
  }
  const listeners = [];
  const changed = () => { store.set("addons", installed); listeners.forEach(fn => fn()); render(); };
  const isInstalled = (id) => !!installed[id];
  const get = (id) => installed[id] || CATALOG.find(a => a.id === id);

  function install(a, quiet) {
    installed[a.id] = { ...a, enabled: true };
    changed();
    if (a.kind === "theme") useTheme(a.id);
    if (a.kind === "mod") applyModEverywhere(installed[a.id]);
    if (!quiet) toast(a.kind === "panel" ? `${a.name} added to the sidebar` : `${a.name} installed`);
  }
  function uninstall(id) {
    const a = installed[id];
    if (!a) return;
    if (store.get("theme", "") === id) useTheme("");
    if (a.kind === "mod") removeModEverywhere(id);
    delete installed[id];
    changed();
    toast(`${a.name} removed`);
  }

  /* ---------- Themes ---------- */
  const themeStyle = document.head.appendChild(document.createElement("style"));
  themeStyle.id = "tbTheme";
  const hexOk = (c) => /^#[0-9a-f]{6}$/i.test(c || "");
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`; };
  function paintTheme() {
    const t = installed[store.get("theme", "")];
    document.body.classList.toggle("has-theme", !!t);
    if (!t) { themeStyle.textContent = ""; return; }
    const v = (c, a, fb) => hexOk(c) ? rgba(c, a) : fb;
    themeStyle.textContent = `body.has-theme.has-theme{--wall-base:${hexOk(t.base) ? t.base : "#05080a"};--w1:${v(t.w1, .5, "transparent")};--w2:${v(t.w2, .45, "transparent")};--w3:${v(t.w3, .35, "transparent")}}\n${t.css || ""}`;
  }
  function useTheme(id) {
    const prev = store.get("theme", "");
    if (!prev) store.set("accentBeforeTheme", settings.accent);
    store.set("theme", id);
    const t = installed[id];
    if (t && hexOk(t.accent)) setSetting("accent", t.accent);
    else if (!id) setSetting("accent", store.get("accentBeforeTheme", window.TB.DEFAULTS.accent));
    window.TB.renderAllSwatches();
    paintTheme();
    render();
  }

  /* ---------- Site mods ---------- */
  const hostMatches = (match, url) => {
    let host = "";
    try { host = new URL(url).hostname.replace(/^www\./, ""); } catch { return false; }
    return String(match || "*").split(/[\s,]+/).filter(Boolean).some(m => {
      m = m.replace(/^https?:\/\//, "").replace(/^\*\.?/, "").replace(/^www\./, "").replace(/\/.*$/, "");
      return !m || host === m || host.endsWith("." + m);
    });
  };
  function applyMod(win, url, mod) {
    if (!mod.enabled || !hostMatches(mod.match, url)) return;
    const doc = win.document;
    if (!doc?.documentElement || doc.querySelector(`style[data-tb-mod="${mod.id}"]`)) return;
    if (mod.css) {
      const st = doc.createElement("style");
      st.setAttribute("data-tb-mod", mod.id);
      st.textContent = mod.css;
      (doc.head || doc.documentElement).appendChild(st);
    }
    if (mod.js) {
      // Function from the page's own window, so the proxy rewrites it like the page's code.
      try { new win.Function(mod.js)(); } catch (e) { console.warn(`Add-on "${mod.name}" failed:`, e); }
    }
  }
  const mods = () => Object.values(installed).filter(a => a.kind === "mod" && a.enabled);
  function applyModEverywhere(mod) { window.TB.browser.frames().forEach(f => { try { f.win && applyMod(f.win, f.url, mod); } catch {} }); }
  function removeModEverywhere(id) {
    window.TB.browser.frames().forEach(f => { try { f.win.document.querySelectorAll(`style[data-tb-mod="${id}"]`).forEach(s => s.remove()); } catch {} });
  }
  window.TB.browser.onPageLoad((win, url) => mods().forEach(m => applyMod(win, url, m)));
  function toggleMod(id) {
    const m = installed[id];
    m.enabled = !m.enabled;
    changed();
    if (m.enabled) applyModEverywhere(m);
    else { removeModEverywhere(id); if (m.js) toast("Turned off. Reload open pages to undo its script."); }
  }

  /* ---------- Store page ---------- */
  let filter = "all";
  const KIND = { theme: "Theme", mod: "Site mod", panel: "Sidebar panel" };
  function card(a, i) {
    const on = isInstalled(a.id);
    const inst = installed[a.id];
    const themeOn = a.kind === "theme" && store.get("theme", "") === a.id;
    let actions = "";
    if (!on) actions = `<button class="btn primary sm" data-act="install">${a.kind === "panel" ? "Add to sidebar" : "Install"}</button>`;
    else if (a.kind === "theme") actions = themeOn ? `<button class="btn glass sm on" data-act="untheme">In use</button>` : `<button class="btn primary sm" data-act="theme">Use</button>`;
    else if (a.kind === "mod") actions = `<label class="toggle sm" title="${inst.enabled ? "On" : "Off"}"><input type="checkbox" data-act="toggle"${inst.enabled ? " checked" : ""}><span class="track"></span><span class="knob"></span></label>`;
    else actions = `<button class="btn glass sm" data-act="open">Open</button>`;
    const extra = on ? `<button class="icon-btn sm" data-act="more" title="More"><i class="fa-solid fa-ellipsis"></i></button>` : "";
    const swatch = a.kind === "theme" ? `<span class="theme-dots">${[a.accent, a.w1, a.w2, a.w3].filter(hexOk).map(c => `<i style="background:${c}"></i>`).join("")}</span>` : "";
    const where = a.kind === "mod" ? `<small class="where">${a.match === "*" || !a.match ? "Every site" : esc(a.match)}</small>` : "";
    return `<div class="addon-card glass sheen${on ? " installed" : ""}" data-id="${esc(a.id)}" style="--i:${i}">
      <span class="glass-tile" style="--c:${esc(hexOk(a.accent) ? a.accent : "var(--accent)")}"><i class="fa-solid ${esc(a.icon || "fa-puzzle-piece")}"></i></span>
      <div class="ad-text"><b>${esc(a.name)}</b><span class="kind">${KIND[a.kind]}${a.custom ? " · Yours" : ""}</span><p>${esc(a.desc || "")}</p>${where}${swatch}</div>
      <div class="ad-actions">${actions}${extra}</div></div>`;
  }
  function render() {
    const all = [...CATALOG.map(a => installed[a.id] ? { ...a, ...installed[a.id] } : a), ...Object.values(installed).filter(a => a.custom)];
    const list = all.filter(a => filter === "all" ? true : filter === "installed" ? isInstalled(a.id) : a.kind === filter);
    $("#addonGrid").innerHTML = list.map(card).join("") || `<p class="sub-note">Nothing here yet.</p>`;
  }
  $("#addonTabs").addEventListener("click", (e) => {
    const c = e.target.closest("[data-k]");
    if (!c) return;
    filter = c.dataset.k;
    $$("#addonTabs .chip").forEach(b => b.classList.toggle("on", b === c));
    render();
  });
  $("#addonGrid").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    const id = btn.closest("[data-id]").dataset.id;
    const a = get(id);
    const act = btn.dataset.act;
    if (act === "install") install(CATALOG.find(x => x.id === id) || a);
    else if (act === "theme") { useTheme(id); toast(`${a.name} theme on`); }
    else if (act === "untheme") { useTheme(""); toast("Back to your own colors"); }
    else if (act === "open") window.TB.panels?.open(id);
    else if (act === "more") {
      const r = btn.getBoundingClientRect();
      window.TB.menu(r.left, r.bottom + 6, [
        ...(installed[id].custom ? [{ label: "Edit", icon: "fa-solid fa-pen", run: () => edit(id) }] : []),
        { label: "Export to a file", icon: "fa-solid fa-file-export", run: () => exportAddon(id) },
        { sep: true },
        { label: a.kind === "panel" ? "Remove from sidebar" : "Uninstall", icon: "fa-solid fa-trash", danger: true, run: () => uninstall(id) },
      ]);
    }
  });
  $("#addonGrid").addEventListener("change", (e) => {
    if (e.target.dataset.act === "toggle") toggleMod(e.target.closest("[data-id]").dataset.id);
  });

  /* ---------- Export and import ---------- */
  const FIELDS = {
    theme: ["accent", "base", "w1", "w2", "w3", "css"],
    mod: ["match", "css", "js"],
    panel: ["url"],
  };
  function exportAddon(id) {
    const a = installed[id];
    const out = { turtlebrowseAddon: 1, kind: a.kind, name: a.name, desc: a.desc || "", icon: a.icon };
    FIELDS[a.kind].forEach(f => { if (a[f]) out[f] = a[f]; });
    if (a.builtin) out.builtin = a.builtin;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: "application/json" }));
    link.download = a.name.replace(/[^\w -]+/g, "").trim().replace(/\s+/g, "-").toLowerCase() + ".turtlebrowse.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  }
  // Only known fields, only strings, sensible lengths. Anything else in the file is ignored.
  function clean(raw) {
    if (!raw || typeof raw !== "object" || !FIELDS[raw.kind]) throw new Error("That file isn't a Turtlebrowse add-on.");
    const str = (v, max) => typeof v === "string" ? v.slice(0, max) : "";
    const a = {
      id: "c-" + Math.random().toString(36).slice(2, 10), custom: true, kind: raw.kind,
      name: str(raw.name, 32).trim() || "Untitled add-on", desc: str(raw.desc, 90),
      icon: ICONS.includes(raw.icon) ? raw.icon : "fa-puzzle-piece",
    };
    FIELDS[raw.kind].forEach(f => { const v = str(raw[f], 20000); if (v) a[f] = v; });
    if (a.kind === "theme") ["accent", "base", "w1", "w2", "w3"].forEach(f => { if (a[f] && !hexOk(a[f])) delete a[f]; });
    if (a.kind === "panel") {
      if (["notes", "bookmarks", "history"].includes(raw.builtin)) a.builtin = raw.builtin;
      else if (!a.url || !window.TB.browser.looksLikeUrl(a.url)) throw new Error("Give the panel a web address, like desmos.com/calculator.");
      else a.url = window.TB.browser.toUrl(a.url);
    }
    return a;
  }
  $("#addonFile").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      if (file.size > 200000) throw new Error("That file is too big for an add-on.");
      const a = clean(JSON.parse(await file.text()));
      if (a.kind === "mod" && a.js && !confirm(`"${a.name}" runs its own code on ${a.match === "*" || !a.match ? "every website" : a.match} you open in the browser.\n\nOnly install it if you trust where it came from. Install?`)) return;
      install(a);
    } catch (err) { toast(err instanceof SyntaxError ? "That file isn't a Turtlebrowse add-on." : err.message); }
  });

  /* ---------- Make your own ---------- */
  let draft = null;
  function paintKind() {
    $$("#addonKind button").forEach(b => b.classList.toggle("on", b.dataset.v === draft.kind));
    $$("#addonForm [data-for]").forEach(el => el.hidden = el.dataset.for !== draft.kind);
  }
  function paintIcons() {
    $("#adIcons").innerHTML = ICONS.map(i => `<button type="button" class="${i === draft.icon ? "on" : ""}" data-icon="${i}"><i class="fa-solid ${i}"></i></button>`).join("");
  }
  function edit(id) {
    const a = id ? installed[id] : null;
    draft = a ? { ...a } : { kind: filter === "mod" || filter === "panel" ? filter : "theme", icon: "fa-puzzle-piece", match: "*" };
    $("#addonFormTitle").textContent = a ? "Edit add-on" : "Make an add-on";
    $("#adSave").textContent = a ? "Save" : "Install";
    $("#adDelete").hidden = !a;
    $("#adName").value = draft.name || "";
    $("#adDesc").value = draft.desc || "";
    $("#adAccent").value = hexOk(draft.accent) ? draft.accent : settings.accent;
    $("#adBase").value = hexOk(draft.base) ? draft.base : "#05080a";
    $("#adW1").value = hexOk(draft.w1) ? draft.w1 : "#12a882";
    $("#adW2").value = hexOk(draft.w2) ? draft.w2 : "#1e6ebe";
    $("#adW3").value = hexOk(draft.w3) ? draft.w3 : "#50dcaa";
    $("#adThemeCss").value = draft.kind === "theme" ? draft.css || "" : "";
    $("#adMatch").value = draft.match || "*";
    $("#adCss").value = draft.kind === "mod" ? draft.css || "" : "";
    $("#adJs").value = draft.js || "";
    $("#adUrl").value = draft.url || "";
    paintKind();
    paintIcons();
    $("#addonModal").classList.add("show");
    setTimeout(() => $("#adName").focus(), 50);
  }
  const closeEditor = () => $("#addonModal").classList.remove("show");
  $("#addonKind").addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b && !installed[draft.id]) { draft.kind = b.dataset.v; paintKind(); } });
  $("#adIcons").addEventListener("click", (e) => { const b = e.target.closest("[data-icon]"); if (b) { draft.icon = b.dataset.icon; paintIcons(); } });
  // Live preview while picking theme colors.
  ["#adAccent", "#adBase", "#adW1", "#adW2", "#adW3"].forEach(sel => $(sel).addEventListener("input", () => {
    if (draft.kind !== "theme") return;
    themeStyle.textContent = `body.preview-theme{--wall-base:${$("#adBase").value};--w1:${rgba($("#adW1").value, .5)};--w2:${rgba($("#adW2").value, .45)};--w3:${rgba($("#adW3").value, .35)};--accent:${$("#adAccent").value}}`;
    document.body.classList.add("preview-theme");
  }));
  function endPreview() { document.body.classList.remove("preview-theme"); paintTheme(); }
  $("#adCancel").addEventListener("click", () => { closeEditor(); endPreview(); });
  $("#addonModal").addEventListener("click", (e) => { if (e.target.id === "addonModal") { closeEditor(); endPreview(); } });
  $("#adDelete").addEventListener("click", () => { if (confirm(`Uninstall "${draft.name}"?`)) { closeEditor(); endPreview(); uninstall(draft.id); } });
  $("#addonForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const raw = { kind: draft.kind, name: $("#adName").value, desc: $("#adDesc").value, icon: draft.icon };
    if (draft.kind === "theme") Object.assign(raw, { accent: $("#adAccent").value, base: $("#adBase").value, w1: $("#adW1").value, w2: $("#adW2").value, w3: $("#adW3").value, css: $("#adThemeCss").value });
    if (draft.kind === "mod") Object.assign(raw, { match: $("#adMatch").value.trim() || "*", css: $("#adCss").value, js: $("#adJs").value });
    if (draft.kind === "panel") Object.assign(raw, { url: $("#adUrl").value.trim() });
    let a;
    try { a = clean(raw); } catch (err) { toast(err.message); return; }
    if (a.kind === "mod" && !a.css && !a.js) { toast("Add some CSS or JavaScript for the mod to do something."); return; }
    const existing = installed[draft.id];
    if (existing) {
      a.id = existing.id;
      a.enabled = existing.enabled;
      if (a.kind === "mod") removeModEverywhere(a.id);
      installed[a.id] = a;
      changed();
      if (a.kind === "mod" && a.enabled) applyModEverywhere(a);
      toast("Saved");
    } else install(a);
    closeEditor();
    document.body.classList.remove("preview-theme");
    if (store.get("theme", "") === a.id) useTheme(a.id); else paintTheme();
  });
  $("#addonNew").addEventListener("click", () => edit());

  pageHooks.addons = render;
  paintTheme();
  render();

  window.TB.addons = {
    list: (kind) => Object.values(installed).filter(a => !kind || a.kind === kind),
    get: (id) => installed[id],
    onChange: (fn) => listeners.push(fn),
    uninstall, edit, exportAddon,
  };
})();
