// Apps: your own websites or HTML tools, with an icon and color, optionally pinned to the sidebar.
// Websites open in the Browser. HTML apps run in the player in a sandbox without access to
// Turtlebrowse's storage; they save through tbSave(key, value) and read back from tbData.
(function () {
  const { store, $, $$, esc, go, toast, pageHooks } = window.TB;

  const ICONS = ["fa-star", "fa-note-sticky", "fa-calculator", "fa-stopwatch", "fa-paintbrush", "fa-music", "fa-book", "fa-code",
    "fa-globe", "fa-flask", "fa-rocket", "fa-heart", "fa-gamepad", "fa-camera", "fa-chart-line", "fa-calendar",
    "fa-cloud-sun", "fa-language", "fa-graduation-cap", "fa-pen", "fa-puzzle-piece", "fa-robot", "fa-bolt", "fa-leaf"];
  const COLORS = ["#5ef59b", "#4fd8c8", "#6ecbff", "#9b8cff", "#ff8fb3", "#ff9a6b", "#ffd166", "#eef3f1"];

  /* ---------- Templates ---------- */
  const BASE_CSS = `*{box-sizing:border-box}html,body{margin:0;height:100%}body{font:15px system-ui,-apple-system,"Segoe UI",sans-serif;background:#0d1518;color:#eef4f2}
button{font:inherit;color:inherit;cursor:pointer;border:0;border-radius:12px;background:#1d2a2e;padding:10px 14px}button:hover{background:#26363b}
.accent{background:#5ef59b;color:#06200f;font-weight:700}.accent:hover{background:#7dfab1}`;

  const TEMPLATES = [
    { key: "notes", name: "Notes", icon: "fa-note-sticky", color: "#ffd166", blurb: "Quick notes that save themselves", html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Notes</title><style>${BASE_CSS}
body{display:flex}aside{width:220px;border-right:1px solid #22333a;display:flex;flex-direction:column;padding:12px;gap:8px}
#list{flex:1;overflow:auto;display:flex;flex-direction:column;gap:4px}.n{padding:10px 12px;border-radius:10px;cursor:pointer;color:#a9bbb6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.n.on{background:#1d2a2e;color:#fff}main{flex:1;display:flex;flex-direction:column}
textarea{flex:1;border:0;outline:0;resize:none;background:transparent;color:inherit;font:16px/1.6 system-ui;padding:24px}
.bar{display:flex;gap:8px;padding:10px 16px;border-top:1px solid #22333a;color:#7d8f8a;font-size:12px;align-items:center}.bar span{flex:1}
@media(max-width:560px){aside{width:130px}}</style></head>
<body><aside><button class="accent" id="add">+ New note</button><div id="list"></div></aside>
<main><textarea id="text" placeholder="Start typing..."></textarea><div class="bar"><span id="info"></span><button id="del">Delete</button></div></main>
<script>
let notes = (window.tbData && tbData.notes) || [{ text: "" }], cur = 0;
const save = () => window.tbSave && tbSave("notes", notes);
const title = (n) => (n.text.trim().split("\\n")[0] || "Empty note").slice(0, 40);
function list() {
  document.getElementById("list").innerHTML = notes.map((n, i) => '<div class="n' + (i === cur ? " on" : "") + '" data-i="' + i + '"></div>').join("");
  document.querySelectorAll(".n").forEach((el, i) => el.textContent = title(notes[i]));
}
function show() { text.value = notes[cur].text; info(); list(); text.focus(); }
function info() { const w = text.value.trim().split(/\\s+/).filter(Boolean).length; document.getElementById("info").textContent = w + " words, saved"; }
text.oninput = () => { notes[cur].text = text.value; info(); save(); document.querySelectorAll(".n")[cur].textContent = title(notes[cur]); };
document.getElementById("list").onclick = (e) => { const n = e.target.closest(".n"); if (n) { cur = +n.dataset.i; show(); } };
add.onclick = () => { notes.unshift({ text: "" }); cur = 0; save(); show(); };
del.onclick = () => { if (!confirm("Delete this note?")) return; notes.splice(cur, 1); if (!notes.length) notes.push({ text: "" }); cur = 0; save(); show(); };
show();
</script></body></html>` },

    { key: "calculator", name: "Calculator", icon: "fa-calculator", color: "#6ecbff", blurb: "Works with your keyboard too", html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Calculator</title><style>${BASE_CSS}
body{display:grid;place-items:center}.calc{width:min(340px,92vw)}
.screen{background:#071012;border-radius:18px;padding:18px;text-align:right;margin-bottom:12px;min-height:96px}
#expr{color:#7d8f8a;font-size:14px;min-height:20px;word-break:break-all}#out{font-size:40px;font-weight:300;word-break:break-all}
.keys{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.keys button{height:62px;font-size:20px;border-radius:16px}
.op{color:#6ecbff}.eq{grid-column:span 2}</style></head>
<body><div class="calc"><div class="screen"><div id="expr"></div><div id="out">0</div></div><div class="keys" id="keys"></div></div>
<script>
const KEYS = ["C","(",")","÷","7","8","9","×","4","5","6","−","1","2","3","+","0",".","⌫","=" ];
keys.innerHTML = KEYS.map(k => '<button class="' + ("÷×−+()".includes(k) ? "op" : k === "=" ? "accent" : "") + '">' + k + '</button>').join("");
let e = "";
function show(v) { expr.textContent = e; out.textContent = v != null ? v : (e || "0"); }
function calc() {
  const js = e.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-");
  if (!/^[\\d+\\-*/().\\s]+$/.test(js)) return "Error";
  try { const r = Function("return (" + js + ")")(); return Number.isFinite(r) ? +r.toPrecision(12) + "" : "Error"; } catch { return "Error"; }
}
function press(k) {
  if (k === "C") e = "";
  else if (k === "⌫") e = e.slice(0, -1);
  else if (k === "=") { const r = calc(); show(r); e = r === "Error" ? "" : r; return; }
  else e += k;
  show();
}
keys.onclick = (ev) => { const b = ev.target.closest("button"); if (b) press(b.textContent); };
addEventListener("keydown", (ev) => {
  const map = { "*": "×", "/": "÷", "-": "−", Enter: "=", "=": "=", Backspace: "⌫", Escape: "C" };
  const k = map[ev.key] || ("0123456789.+()".includes(ev.key) ? ev.key : null);
  if (k) { ev.preventDefault(); press(k); }
});
</script></body></html>` },

    { key: "stopwatch", name: "Stopwatch", icon: "fa-stopwatch", color: "#ff9a6b", blurb: "Start, stop and laps", html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Stopwatch</title><style>${BASE_CSS}
body{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;padding:20px}
#time{font:200 clamp(56px,14vw,120px)/1 ui-monospace,Menlo,monospace;letter-spacing:-.03em;font-variant-numeric:tabular-nums}
#time small{font-size:.4em;color:#7d8f8a}.row{display:flex;gap:10px}.row button{min-width:110px;padding:14px;font-size:16px}
ol{list-style:none;margin:0;padding:0;width:min(360px,90vw);max-height:30vh;overflow:auto}li{display:flex;justify-content:space-between;padding:10px 4px;border-bottom:1px solid #22333a;font-family:ui-monospace,monospace;color:#a9bbb6}
li.best{color:#5ef59b}li.worst{color:#ff8f8f}</style></head>
<body><div id="time">00:00<small>.00</small></div>
<div class="row"><button id="lap">Lap</button><button class="accent" id="go">Start</button><button id="reset">Reset</button></div><ol id="laps"></ol>
<script>
let start = 0, acc = 0, running = false, laps = [], raf;
const now = () => acc + (running ? performance.now() - start : 0);
function fmt(ms) { const m = Math.floor(ms / 60000), s = Math.floor(ms / 1000) % 60, c = Math.floor(ms / 10) % 100; return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0") + "<small>." + String(c).padStart(2, "0") + "</small>"; }
function tick() { time.innerHTML = fmt(now()); if (running) raf = requestAnimationFrame(tick); }
function drawLaps() {
  const min = Math.min(...laps), max = Math.max(...laps);
  laps_el.innerHTML = laps.map((l, i) => '<li class="' + (laps.length > 1 && l === min ? "best" : laps.length > 1 && l === max ? "worst" : "") + '"><span>Lap ' + (i + 1) + '</span><span>' + fmt(l).replace(/<\\/?small>/g, "") + '</span></li>').reverse().join("");
}
const laps_el = document.getElementById("laps");
let lastLap = 0;
go.onclick = () => {
  if (running) { acc = now(); running = false; go.textContent = "Start"; }
  else { start = performance.now(); running = true; go.textContent = "Stop"; tick(); }
};
lap.onclick = () => { if (!running) return; const t = now(); laps.push(t - lastLap); lastLap = t; drawLaps(); };
reset.onclick = () => { running = false; acc = 0; laps = []; lastLap = 0; go.textContent = "Start"; drawLaps(); tick(); };
addEventListener("keydown", (e) => { if (e.code === "Space") { e.preventDefault(); go.click(); } if (e.key === "l") lap.click(); });
</script></body></html>` },

    { key: "draw", name: "Drawing pad", icon: "fa-paintbrush", color: "#ff8fb3", blurb: "Sketch, then save a picture", html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Drawing pad</title><style>${BASE_CSS}
body{display:flex;flex-direction:column}.tools{display:flex;gap:8px;padding:10px;align-items:center;flex-wrap:wrap;border-bottom:1px solid #22333a}
.c{width:30px;height:30px;border-radius:50%;padding:0;box-shadow:inset 0 0 0 2px rgba(255,255,255,.2)}.c.on{box-shadow:0 0 0 2px #0d1518,0 0 0 4px #fff}
input[type=range]{accent-color:#5ef59b;width:110px}.on2{background:#5ef59b;color:#06200f}span{flex:1}
canvas{flex:1;display:block;background:#fff;touch-action:none;cursor:crosshair}</style></head>
<body><div class="tools" id="tools"></div><canvas id="cv"></canvas>
<script>
const COLORS = ["#111111","#ff4d4d","#ff9f1c","#ffd23f","#3ec46d","#2f9bff","#8e5cff","#ff6fb5","#ffffff"];
tools.innerHTML = COLORS.map((c, i) => '<button class="c' + (i ? "" : " on") + '" data-c="' + c + '" style="background:' + c + '"></button>').join("") +
  '<input type="range" id="size" min="1" max="40" value="5" title="Brush size"><button id="eraser">Eraser</button><span></span><button id="undo">Undo</button><button id="clear">Clear</button><button class="accent" id="png">Save picture</button>';
const ctx = cv.getContext("2d");
let color = COLORS[0], erasing = false, drawing = false, last, history = [], ready = false;
function fit() {
  const keep = ready ? cv.toDataURL() : (window.tbData && tbData.drawing);
  ready = true;
  cv.width = cv.clientWidth; cv.height = cv.clientHeight;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
  if (keep) { const img = new Image(); img.onload = () => ctx.drawImage(img, 0, 0); img.src = keep; }
}
let saveTimer;
const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => window.tbSave && tbSave("drawing", cv.toDataURL("image/png")), 600); };
const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
cv.onpointerdown = (e) => { drawing = true; last = pos(e); cv.setPointerCapture(e.pointerId); history.push(cv.toDataURL()); if (history.length > 20) history.shift(); line(last, last); };
cv.onpointermove = (e) => { if (!drawing) return; const p = pos(e); line(last, p); last = p; };
cv.onpointerup = cv.onpointercancel = () => { if (drawing) { drawing = false; save(); } };
function line(a, b) {
  ctx.strokeStyle = erasing ? "#fff" : color; ctx.lineWidth = +size.value * (erasing ? 3 : 1);
  ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
}
tools.onclick = (e) => {
  const c = e.target.closest(".c");
  if (c) { color = c.dataset.c; erasing = false; eraser.classList.remove("on2"); document.querySelectorAll(".c").forEach(x => x.classList.toggle("on", x === c)); }
};
eraser.onclick = () => { erasing = !erasing; eraser.classList.toggle("on2", erasing); };
undo.onclick = () => { const prev = history.pop(); if (!prev) return; const img = new Image(); img.onload = () => { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(img, 0, 0); save(); }; img.src = prev; };
clear.onclick = () => { history.push(cv.toDataURL()); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); save(); };
png.onclick = () => { const a = document.createElement("a"); a.href = cv.toDataURL("image/png"); a.download = "drawing.png"; a.click(); };
addEventListener("resize", fit);
fit();
</script></body></html>` },
  ];

  /* ---------- Storage ---------- */
  let apps = store.get("apps", []);
  const save = () => { store.set("apps", apps); render(); };
  const byId = (id) => apps.find(a => a.id === id);
  const newId = () => "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  function normalizeUrl(s) {
    s = s.trim();
    if (!s) return "";
    if (!/^https?:\/\//i.test(s)) s = "https://" + s;
    try { return new URL(s).href; } catch { return ""; }
  }

  // The HTML that actually runs: the app's code plus the tbData/tbSave bridge.
  function html(app) {
    const data = JSON.stringify(store.get("appdata:" + app.id, {})).replace(/</g, "\\u003c");
    const bridge = `<script>window.tbData=${data};window.tbSave=function(k,v){window.tbData[k]=v;parent.postMessage({tbApp:${JSON.stringify(app.id)},key:String(k),value:v},"*");};<\/script>`;
    const code = app.html || "";
    if (/<head[^>]*>/i.test(code)) return code.replace(/<head[^>]*>/i, m => m + bridge);
    if (/<html[^>]*>/i.test(code)) return code.replace(/<html[^>]*>/i, m => m + bridge);
    return bridge + code;
  }
  addEventListener("message", (e) => {
    const d = e.data;
    if (!d || typeof d.tbApp !== "string" || e.source !== $("#gFrame").contentWindow || !byId(d.tbApp)) return;
    const key = "appdata:" + d.tbApp;
    const data = store.get(key, {});
    data[d.key] = d.value;
    const text = JSON.stringify(data);
    if (text.length > 3_000_000) { toast("This app is saving too much data"); return; }
    try { localStorage.setItem("tb:" + key, text); }
    catch { toast("Out of space. This app's data wasn't saved."); }
  });

  function open(id) {
    const app = byId(id);
    if (!app) return;
    if (app.kind === "url") { window.TB.browser.open(app.url); return; }
    window.TB.games.openApp(app, html(app));    // reloads in place if it's already open
  }

  /* ---------- Rendering ---------- */
  function appCard(a, i) {
    return `<div class="app-card glass sheen" role="button" tabindex="0" data-app="${esc(a.id)}" style="--i:${i}">
      ${a.pin ? `<i class="fa-solid fa-thumbtack pinned" title="Pinned to the sidebar"></i>` : ""}
      <button class="edit" data-edit="${esc(a.id)}" title="Edit"><i class="fa-solid fa-pen"></i></button>
      <span class="glass-tile" style="--c:${esc(a.color)}"><i class="fa-solid ${esc(a.icon)}"></i></span>
      <b>${esc(a.name)}</b><small>${a.kind === "url" ? esc(hostOf(a.url)) : "HTML app"}</small></div>`;
  }
  const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return "Website"; } };

  function render() {
    $("#appGrid").innerHTML = apps.map(appCard).join("") +
      `<button class="app-card glass sheen add" id="appAddCard" style="--i:${apps.length}"><span class="glass-tile"><i class="fa-solid fa-plus"></i></span><b>New app</b><small>Website or code</small></button>`;
    $("#templateGrid").innerHTML = TEMPLATES.map((t, i) =>
      `<button class="app-card glass sheen" data-template="${t.key}" style="--i:${i}" title="${esc(t.blurb)}">
        <span class="glass-tile" style="--c:${t.color}"><i class="fa-solid ${t.icon}"></i></span><b>${esc(t.name)}</b><small>${esc(t.blurb)}</small></button>`).join("");
    $("#railApps").innerHTML = apps.filter(a => a.pin).map(a =>
      `<button class="rail-btn" data-app="${esc(a.id)}" style="--c:${esc(a.color)}" title="${esc(a.name)}"><i class="fa-solid ${esc(a.icon)}"></i><span class="lbl">${esc(a.name)}</span></button>`).join("");
  }
  $("#appGrid").addEventListener("click", (e) => {
    const ed = e.target.closest("[data-edit]");
    if (ed) { e.stopPropagation(); edit(ed.dataset.edit); return; }
    if (e.target.closest("#appAddCard")) { edit(); return; }
    const c = e.target.closest("[data-app]");
    if (c) open(c.dataset.app);
  });
  $("#appGrid").addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.dataset.app) open(e.target.dataset.app); });
  $("#railApps").addEventListener("click", (e) => { const b = e.target.closest("[data-app]"); if (b) open(b.dataset.app); });
  $("#templateGrid").addEventListener("click", (e) => {
    const t = TEMPLATES.find(x => x.key === e.target.closest("[data-template]")?.dataset.template);
    if (t) edit(null, { name: t.name, kind: "html", html: t.html, icon: t.icon, color: t.color, pin: false });
  });
  $("#newApp").addEventListener("click", () => edit());

  /* ---------- Editor ---------- */
  let editing = null, draft = null;
  function paintEditor() {
    $$("#appKind button").forEach(b => b.classList.toggle("on", b.dataset.v === draft.kind));
    $("#appUrlBox").hidden = draft.kind !== "url";
    $("#appHtmlBox").hidden = draft.kind !== "html";
    $("#appIcons").innerHTML = ICONS.map(i => `<button type="button" class="${i === draft.icon ? "on" : ""}" data-icon="${i}" title="${i.slice(3)}"><i class="fa-solid ${i}"></i></button>`).join("");
    $("#appColors").innerHTML = COLORS.map(c => `<button type="button" class="swatch${c === draft.color ? " on" : ""}" data-color="${c}" style="background:${c};color:${c}"></button>`).join("");
  }
  function edit(id, preset) {
    editing = id ? byId(id) : null;
    draft = editing ? { ...editing } : { name: "", kind: "url", url: "", html: "", icon: "fa-star", color: COLORS[0], pin: true, ...preset };
    $("#appTitle").textContent = editing ? "Edit app" : preset ? `Add ${preset.name}` : "New app";
    $("#appName").value = draft.name;
    $("#appUrl").value = draft.url || "";
    $("#appHtml").value = draft.html || "";
    $("#appPin").checked = !!draft.pin;
    $("#appDelete").hidden = !editing;
    paintEditor();
    $("#appModal").classList.add("show");
    setTimeout(() => $("#appName").focus(), 60);
  }
  const closeEditor = () => $("#appModal").classList.remove("show");
  $("#appKind").addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b) { draft.kind = b.dataset.v; paintEditor(); } });
  $("#appIcons").addEventListener("click", (e) => { const b = e.target.closest("[data-icon]"); if (b) { draft.icon = b.dataset.icon; paintEditor(); } });
  $("#appColors").addEventListener("click", (e) => { const b = e.target.closest("[data-color]"); if (b) { draft.color = b.dataset.color; paintEditor(); } });
  $("#appCancel").addEventListener("click", closeEditor);
  $("#appModal").addEventListener("click", (e) => { if (e.target.id === "appModal") closeEditor(); });
  $("#appHtml").addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;          // Tab indents instead of leaving the box
    e.preventDefault();
    const t = e.target, s = t.selectionStart;
    t.setRangeText("  ", s, t.selectionEnd, "end");
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $("#appModal").classList.contains("show")) closeEditor(); });
  $("#appForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("#appName").value.trim();
    if (!name) return toast("Give your app a name");
    const app = { ...draft, name, pin: $("#appPin").checked };
    if (app.kind === "url") {
      app.url = normalizeUrl($("#appUrl").value);
      if (!app.url) return toast("That doesn't look like a web address");
      delete app.html;
    } else {
      app.html = $("#appHtml").value;
      if (!app.html.trim()) return toast("Add some HTML code");
      delete app.url;
    }
    if (editing) Object.assign(editing, app);
    else apps.push({ ...app, id: newId(), created: Date.now() });
    save();
    closeEditor();
    toast(editing ? "Saved" : app.pin ? `${name} added and pinned to the sidebar` : `${name} added`);
  });
  $("#appDelete").addEventListener("click", () => {
    if (!editing || !confirm(`Delete ${editing.name}?`)) return;
    apps = apps.filter(a => a !== editing);
    localStorage.removeItem("tb:appdata:" + editing.id);
    save();
    closeEditor();
    toast("App deleted");
  });

  function openFromHash() {
    if (!location.hash.startsWith("#app/")) return;
    const id = decodeURIComponent(location.hash.slice(5));
    if (byId(id)) open(id);
    else history.replaceState(null, "", location.pathname);
  }
  addEventListener("hashchange", openFromHash);
  addEventListener("DOMContentLoaded", openFromHash);

  pageHooks.apps = render;
  window.TB.apps = { list: () => apps.slice(), open, edit, html, templates: TEMPLATES };
  render();
})();
