// Sidebar panels, like Opera's: a site or tool that opens beside whatever page you're on.
// Which panels exist comes from add-ons (kind "panel"); each keeps its page while you switch.
(function () {
  const { store, $, $$, esc, go, toast } = window.TB;
  const addons = window.TB.addons;
  const browser = window.TB.browser;

  let openId = null;
  const bodies = {};          // panel id -> element kept alive while you switch panels
  const MIN_W = 280, MAX_W = 640;
  let width = Math.min(MAX_W, Math.max(MIN_W, store.get("panelW", 360)));
  document.body.style.setProperty("--panel-w", width + "px");

  /* ---------- Rail buttons ---------- */
  function renderRail() {
    const panels = addons.list("panel");
    $("#railPanels").innerHTML = panels.map(p =>
      `<button class="rail-btn panel-btn${p.id === openId ? " panel-on" : ""}" data-panel="${esc(p.id)}" title="${esc(p.name)}"><i class="fa-solid ${esc(p.icon || "fa-globe")}"></i><span class="lbl">${esc(p.name)}</span></button>`).join("") +
      `<button class="rail-btn panel-add" title="Add a sidebar panel"><i class="fa-solid fa-plus"></i><span class="lbl">Add panel</span></button>`;
    if (openId && !addons.get(openId)) close();
  }
  $("#railPanels").addEventListener("click", (e) => {
    if (e.target.closest(".panel-add")) { go("addons"); document.querySelector('#addonTabs [data-k="panel"]')?.click(); return; }
    const b = e.target.closest("[data-panel]");
    if (b) toggle(b.dataset.panel);
  });
  $("#railPanels").addEventListener("contextmenu", (e) => {
    const b = e.target.closest("[data-panel]");
    if (!b) return;
    e.preventDefault();
    const p = addons.get(b.dataset.panel);
    window.TB.menu(e.clientX, e.clientY, [
      { label: openId === p.id ? "Close panel" : "Open panel", icon: "fa-solid fa-table-columns", run: () => toggle(p.id) },
      { label: "Open in a browser tab", icon: "fa-solid fa-arrow-up-right-from-square", disabled: !p.url, run: () => browser.open(p.url) },
      { sep: true },
      { label: "Remove from sidebar", icon: "fa-solid fa-trash", danger: true, run: () => addons.uninstall(p.id) },
    ]);
  });

  /* ---------- Open and close ---------- */
  function toggle(id) { openId === id ? close() : open(id); }
  function open(id) {
    const p = addons.get(id);
    if (!p) return;
    openId = id;
    store.set("lastPanel", id);
    $("#sidePanel").hidden = false;
    document.body.classList.add("panel-open");
    $("#spTitle").textContent = p.name;
    $("#spIcon").innerHTML = `<i class="fa-solid ${esc(p.icon || "fa-globe")}"></i>`;
    $("#spOpen").hidden = !p.url;
    $("#spReload").hidden = !p.url;
    Object.entries(bodies).forEach(([k, el]) => { el.hidden = k !== id; });
    if (!bodies[id]) bodies[id] = build(p);
    else if (p.builtin) refresh[p.builtin]?.(bodies[id]);
    renderRail();
  }
  function close() {
    openId = null;
    $("#sidePanel").hidden = true;
    document.body.classList.remove("panel-open");
    renderRail();
  }
  $("#spClose").addEventListener("click", close);
  $("#spOpen").addEventListener("click", () => { const p = addons.get(openId); if (p?.url) browser.open(p.url); });
  $("#spReload").addEventListener("click", () => { const f = bodies[openId]?.querySelector("iframe"); if (f) { try { f.contentWindow.location.reload(); } catch { f.src = f.src; } } });

  function build(p) {
    const el = document.createElement("div");
    el.className = "sp-view";
    $("#spBody").appendChild(el);
    if (p.builtin) { el.innerHTML = TEMPLATES[p.builtin] || ""; setup[p.builtin]?.(el); refresh[p.builtin]?.(el); }
    else web(el, p.url);
    return el;
  }

  // A website in the panel goes through the proxy like the browser.
  function web(el, url) {
    el.innerHTML = `<div class="sp-wait"><div class="spinner"></div>Starting the browser…</div>`;
    browser.ready().then(() => {
      const f = document.createElement("iframe");
      f.setAttribute("allow", "fullscreen; autoplay; clipboard-write");
      f.src = browser.proxied(url);
      el.innerHTML = "";
      el.appendChild(f);
    });
  }

  /* ---------- Built-in panels ---------- */
  const TEMPLATES = {
    notes: `<textarea class="sp-notes" placeholder="Type anything. It saves by itself." spellcheck="true"></textarea><div class="sp-foot"><span class="sp-saved"></span><button class="btn glass sm" data-dl><i class="fa-solid fa-download"></i> Save as file</button></div>`,
    bookmarks: `<div class="sp-list"></div>`,
    history: `<div class="sp-tools"><input class="field" placeholder="Search history" data-q><button class="btn glass sm danger" data-clear>Clear</button></div><div class="sp-list"></div>`,
  };
  const setup = {
    notes(el) {
      const ta = $("textarea", el);
      ta.value = store.get("notes", "");
      let t;
      ta.addEventListener("input", () => {
        clearTimeout(t);
        t = setTimeout(() => { store.set("notes", ta.value); $(".sp-saved", el).textContent = "Saved"; setTimeout(() => $(".sp-saved", el).textContent = "", 1200); }, 300);
      });
      $("[data-dl]", el).addEventListener("click", () => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([ta.value], { type: "text/plain" }));
        a.download = "notes.txt";
        a.click();
      });
    },
    bookmarks(el) {
      el.addEventListener("click", (e) => {
        const rm = e.target.closest("[data-rm]");
        if (rm) { browser.removeBookmark(rm.dataset.rm); return; }
        const it = e.target.closest("[data-url]");
        if (it) browser.open(it.dataset.url);
      });
    },
    history(el) {
      $("[data-q]", el).addEventListener("input", () => refresh.history(el));
      $("[data-clear]", el).addEventListener("click", () => { if (confirm("Clear your browsing history?")) browser.clearHistory(); });
      el.addEventListener("click", (e) => { const it = e.target.closest("[data-url]"); if (it) browser.open(it.dataset.url); });
    },
  };
  const fav = (url) => { try { return `https://icons.duckduckgo.com/ip3/${new URL(url).hostname}.ico`; } catch { return ""; } };
  const host = (url) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };
  const row = (it, extra = "") => `<div class="sp-item" data-url="${esc(it.url)}" title="${esc(it.url)}"><img src="${esc(fav(it.url))}" alt="" onerror="this.style.visibility='hidden'"><div><b>${esc(it.title || host(it.url))}</b><small>${esc(host(it.url))}</small></div>${extra}</div>`;
  const refresh = {
    bookmarks(el) {
      const list = browser.bookmarks();
      $(".sp-list", el).innerHTML = list.map(b => row(b, `<button class="icon-btn sm" data-rm="${esc(b.url)}" title="Remove"><i class="fa-solid fa-xmark"></i></button>`)).join("")
        || `<p class="sp-empty"><i class="fa-regular fa-star"></i>Star a page in the browser (or press Alt D) and it shows up here.</p>`;
    },
    history(el) {
      const q = $("[data-q]", el).value.trim().toLowerCase();
      const list = browser.history().filter(h => !q || (h.title + " " + h.url).toLowerCase().includes(q)).slice(0, 150);
      const day = (t) => { const d = new Date(t), now = new Date(); const y = new Date(now - 864e5); return d.toDateString() === now.toDateString() ? "Today" : d.toDateString() === y.toDateString() ? "Yesterday" : d.toLocaleDateString(undefined, { month: "short", day: "numeric" }); };
      let last = "";
      $(".sp-list", el).innerHTML = list.map(h => { const d = day(h.t); const head = d !== last ? `<div class="sp-day">${d}</div>` : ""; last = d; return head + row(h); }).join("")
        || `<p class="sp-empty"><i class="fa-solid fa-clock-rotate-left"></i>${q ? "No matches." : "Sites you visit in the browser show up here."}</p>`;
    },
  };
  browser.onBookmarks(() => {
    ["bookmarks", "history"].forEach(k => { const id = Object.keys(bodies).find(i => addons.get(i)?.builtin === k); if (id) refresh[k](bodies[id]); });
  });

  /* ---------- Resize by dragging the edge ---------- */
  $("#spResize").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    const startX = e.clientX, startW = width;
    document.body.classList.add("panel-resizing");
    const move = (ev) => {
      width = Math.min(MAX_W, Math.max(MIN_W, startW + ev.clientX - startX));
      document.body.style.setProperty("--panel-w", width + "px");
    };
    const up = () => {
      document.body.classList.remove("panel-resizing");
      store.set("panelW", width);
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
  });

  // Alt P opens or closes the last panel.
  document.addEventListener("keydown", (e) => {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.code !== "KeyP") return;
    e.preventDefault();
    if (openId) close();
    else { const last = store.get("lastPanel", "") || addons.list("panel")[0]?.id; if (last) open(last); }
  });
  addons.onChange(renderRail);
  renderRail();

  window.TB.panels = { open, close, toggle };
})();
