// Home screen: clock, greeting with typing words, battery/FPS corner, and the Customize drawer.
// The doodle and daily cards live in daily.js.
(function () {
  const { $, $$, toast, settings, setSetting, setHome, onSettings, bindSeg, battery, onBattery, animating, onVisibility, DEFAULTS } = window.TB;

  /* ---------- Clock + greeting ---------- */
  const pad = (n) => String(n).padStart(2, "0");
  function updateClock() {
    const d = new Date();
    let h = d.getHours();
    const twelve = settings.home.clock24 === "12";
    if (twelve) h = h % 12 || 12;
    const colon = `<span class="colon">:</span>`;
    $("#bigClock").innerHTML = (twelve ? h : pad(h)) + colon + pad(d.getMinutes()) +
      (settings.home.seconds ? colon + pad(d.getSeconds()) : "") +
      (twelve ? `<span style="font-size:.3em;letter-spacing:0;margin-left:.2em">${d.getHours() < 12 ? "AM" : "PM"}</span>` : "");
    $("#date").textContent = d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
    const hr = d.getHours();
    const part = hr < 5 ? "Good night" : hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening";
    $("#greet").textContent = (settings.home.name ? `${part}, ${settings.home.name}.` : part + ".");
  }
  updateClock();
  setInterval(() => { if (window.TB.page() === "home" && !document.hidden) updateClock(); }, 1000);

  /* ---------- Typing words ---------- */
  const typed = $("#typed");
  let wordIdx = 0, charIdx = 0, deleting = false, typeTimer = 0;
  const wordList = () => (settings.home.wordList || []).filter(Boolean);
  function typeStep() {
    clearTimeout(typeTimer);
    const words = wordList();
    if (!words.length) { typed.textContent = ""; return; }
    if (!settings.home.words || window.TB.page() !== "home" || !animating()) {
      const word = words[wordIdx % words.length];          // still: show one whole phrase
      typed.textContent = word;
      charIdx = word.length; deleting = true;
      return;
    }
    const word = words[wordIdx % words.length];
    if (!deleting) {
      charIdx++;
      typed.textContent = word.slice(0, charIdx);
      if (charIdx >= word.length) { deleting = true; typeTimer = setTimeout(typeStep, 2200); return; }
      typeTimer = setTimeout(typeStep, 55 + Math.random() * 60);
    } else {
      charIdx--;
      typed.textContent = word.slice(0, charIdx);
      if (charIdx <= 0) { deleting = false; wordIdx = (wordIdx + 1) % words.length; typeTimer = setTimeout(typeStep, 400); return; }
      typeTimer = setTimeout(typeStep, 28);
    }
  }

  /* ---------- Battery + FPS ---------- */
  let fpsRaf = 0, frames = 0, last = 0;
  function fpsLoop(now) {
    fpsRaf = 0;
    if (!statsVisible() || document.hidden) return;
    frames++;
    if (now - last >= 1000) { $("#hudFps").textContent = frames; frames = 0; last = now; }
    fpsRaf = requestAnimationFrame(fpsLoop);
  }
  const statsVisible = () => settings.home.stats && window.TB.page() === "home";
  function startStats() {
    if (statsVisible() && !fpsRaf) { frames = 0; last = performance.now(); fpsRaf = requestAnimationFrame(fpsLoop); }
  }
  function paintBattery() {
    if (!battery.supported) { $("#hudBat").textContent = "n/a"; return; }
    const pct = Math.round(battery.level * 100);
    $("#hudBat").textContent = pct + "%" + (battery.charging ? "+" : "");
    $("#batIcon").className = "fa-solid fa-" + (battery.charging ? "plug-circle-bolt" :
      "battery-" + (pct > 87 ? "full" : pct > 62 ? "three-quarters" : pct > 37 ? "half" : pct > 12 ? "quarter" : "empty"));
  }
  onBattery(paintBattery);
  paintBattery();

  /* ---------- What's shown ---------- */
  function applyHome() {
    const h = settings.home;
    $("#doodle").hidden = $("#doodleCap").hidden = !h.doodle;
    $("#clockBlock").hidden = !h.clock;
    $("#typedBlock").hidden = !h.words;
    $("#daily").hidden = !h.daily;
    $("#stats").hidden = !h.stats;
    updateClock();
  }

  /* ---------- Customize drawer ---------- */
  const WALLS = {
    lagoon: ["#021316", "rgba(18,168,130,.9)", "rgba(30,110,190,.9)"],
    reef: ["#08121a", "rgba(255,120,110,.8)", "rgba(30,170,190,.9)"],
    midnight: ["#05061a", "rgba(90,80,230,.9)", "rgba(170,70,200,.8)"],
    kelp: ["#050f08", "rgba(60,170,70,.9)", "rgba(150,190,60,.7)"],
    sunset: ["#160812", "rgba(255,110,80,.9)", "rgba(200,60,140,.8)"],
    graphite: ["#050607", "rgba(120,130,140,.5)", "rgba(80,90,100,.5)"],
  };
  function renderWalls() {
    $("#walls").innerHTML = Object.entries(WALLS).map(([k, [base, a, b]]) =>
      `<button class="wall-pick${settings.wallpaper === k ? " on" : ""}" data-wall="${k}" style="background:radial-gradient(circle at 20% 20%, ${a}, transparent 60%), radial-gradient(circle at 85% 40%, ${b}, transparent 60%), ${base}"><span>${k[0].toUpperCase() + k.slice(1)}</span></button>`).join("");
    $("#wallUrl").value = settings.wallpaperUrl || "";
  }
  $("#walls").addEventListener("click", (e) => {
    const w = e.target.closest("[data-wall]");
    if (w) { setSetting("wallpaper", w.dataset.wall); renderWalls(); }
  });
  $("#wallUrlBtn").addEventListener("click", () => {
    const u = $("#wallUrl").value.trim();
    if (!/^https:\/\//.test(u)) { toast("Paste a link that starts with https://"); return; }
    settings.wallpaperUrl = u;
    setSetting("wallpaper", "custom");
    renderWalls();
  });

  function paintDrawer() {
    $$("[data-home]").forEach(el => el.checked = !!settings.home[el.dataset.home]);
    $$("[data-seg-home]").forEach(el => el._paint?.());
    $("#userName").value = settings.home.name || "";
    $("#wordsInput").value = wordList().join(", ");
  }
  $$("[data-home]").forEach(el => el.addEventListener("change", () => setHome(el.dataset.home, el.checked)));
  $$("[data-seg-home]").forEach(el => bindSeg(el, () => settings.home[el.dataset.segHome], v => setHome(el.dataset.segHome, v)));
  $("#userName").addEventListener("input", (e) => setHome("name", e.target.value.trim()));
  $("#wordsInput").addEventListener("change", (e) => {
    const list = e.target.value.split(",").map(s => s.trim()).filter(Boolean).slice(0, 20);
    setHome("wordList", list.length ? list : DEFAULTS.home.wordList);
    wordIdx = 0; charIdx = 0; deleting = false;
    paintDrawer();
  });
  $("#resetHome").addEventListener("click", () => {
    setSetting("home", { ...DEFAULTS.home });
    settings.wallpaperUrl = "";
    setSetting("wallpaper", DEFAULTS.wallpaper);
    renderWalls(); paintDrawer();
    toast("Home screen reset");
  });

  function openDrawer() { renderWalls(); paintDrawer(); $("#drawer").classList.add("show"); $("#scrim").classList.add("show"); }
  function closeDrawer() { $("#drawer").classList.remove("show"); $("#scrim").classList.remove("show"); }
  $("#customizeBtn").onclick = openDrawer;
  $("#openCustomize").onclick = () => { window.TB.go("home"); openDrawer(); };
  $("#drawerClose").onclick = closeDrawer;
  $("#scrim").onclick = closeDrawer;
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeDrawer(); });

  /* ---------- Wiring ---------- */
  function wake() { updateClock(); typeStep(); startStats(); window.TB.daily?.start(); }
  onSettings((key) => {
    if (key === "home") { applyHome(); typeStep(); startStats(); }
    if (key === "saver" || key === "motion") typeStep();
  });
  onVisibility((shown) => { if (shown && window.TB.page() === "home") wake(); });
  onBattery(() => typeStep());

  window.TB.home = { openDrawer, closeDrawer };
  window.TB.pageHooks.home = wake;
  applyHome();
})();
