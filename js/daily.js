// Daily things on the home screen: a canvas doodle, fun fact, word of the day, riddle,
// holiday countdown, year progress and moon phase. Everything is picked from the date, so
// it changes at midnight and is the same all day.
(function () {
  const { $, esc, store, settings, animating, onSettings, onBattery, onVisibility } = window.TB;

  const DAY = 86400000;
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const dayNumber = () => Math.floor((today().getTime() - today().getTimezoneOffset() * 60000) / DAY);
  const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const pick = (list, salt) => list[hash(dayNumber() + ":" + salt) % list.length];

  /* ---------- Content ---------- */
  const FACTS = [
    "Octopuses have three hearts and blue blood.",
    "Honey never spoils. Archaeologists have found 3,000-year-old honey that was still edible.",
    "A day on Venus is longer than a year on Venus.",
    "Bananas are berries, but strawberries are not.",
    "Sea otters hold hands while they sleep so they don't drift apart.",
    "The Eiffel Tower grows about 15 cm taller in summer because the metal expands.",
    "Wombat poop is cube-shaped.",
    "There are more possible chess games than atoms in the observable universe.",
    "Sharks existed before trees did.",
    "A group of flamingos is called a flamboyance.",
    "The first computer bug was a real moth stuck in a relay, found in 1947.",
    "Lightning is about five times hotter than the surface of the Sun.",
    "Some turtles can breathe through their back ends.",
    "Butterflies taste with their feet.",
    "The shortest war in history lasted about 38 minutes.",
    "Your brain uses about 20% of your body's energy.",
    "Snails can sleep for up to three years.",
    "Hot water can freeze faster than cold water. It's called the Mpemba effect.",
    "A single cloud can weigh more than a million kilograms.",
    "Koalas have fingerprints almost identical to humans.",
    "The Moon drifts about 3.8 cm farther from Earth every year.",
    "Cows have best friends and get stressed when they're apart.",
    "The dot over a lowercase i or j is called a tittle.",
    "Neptune has winds faster than the speed of sound on Earth.",
    "An ostrich's eye is bigger than its brain.",
    "Saturn would float in a giant bathtub because it's less dense than water.",
    "The longest hiccup attack lasted 68 years.",
    "Rubber ducks were first made in the late 1800s, out of hard rubber.",
    "Polar bear fur is see-through, and their skin is black.",
    "The first video game is often said to be Tennis for Two, from 1958.",
    "Sloths can hold their breath longer than dolphins.",
    "A bolt of lightning contains enough energy to toast about 100,000 slices of bread.",
    "Pineapples take about two years to grow.",
    "Jellyfish have been around for more than 500 million years.",
    "There's a planet where it may rain glass sideways: HD 189733b.",
    "The inventor of the Pringles can is buried in one.",
    "Some frogs can freeze solid in winter and thaw out alive in spring.",
    "Peanuts aren't nuts. They grow underground like beans.",
    "Mount Everest grows a few millimeters taller every year.",
    "The Great Wall of China is not visible from space with the naked eye.",
  ];

  const WORDS = [
    ["serendipity", "noun", "finding something good without looking for it"],
    ["ephemeral", "adjective", "lasting a very short time"],
    ["luminous", "adjective", "giving off light; bright or shining"],
    ["petrichor", "noun", "the pleasant smell after rain falls on dry ground"],
    ["quixotic", "adjective", "hopeful and idealistic in a way that isn't practical"],
    ["sonder", "noun", "realizing that every stranger has a life as full as yours"],
    ["ebullient", "adjective", "cheerful and full of energy"],
    ["mellifluous", "adjective", "sweet and smooth to listen to"],
    ["resilient", "adjective", "able to recover quickly from difficulties"],
    ["halcyon", "adjective", "calm, peaceful and happy, often about the past"],
    ["gregarious", "adjective", "enjoying the company of others"],
    ["meander", "verb", "to wander slowly without a clear direction"],
    ["tenacious", "adjective", "not giving up easily"],
    ["zenith", "noun", "the highest point of something"],
    ["candor", "noun", "being open and honest"],
    ["labyrinth", "noun", "a complicated maze of paths"],
    ["vivacious", "adjective", "lively and full of spirit"],
    ["nebulous", "adjective", "unclear, vague or hazy"],
    ["ubiquitous", "adjective", "found everywhere"],
    ["benevolent", "adjective", "kind and wanting to help others"],
    ["cascade", "noun", "a small waterfall, or a series of things happening in a row"],
    ["eloquent", "adjective", "speaking or writing clearly and powerfully"],
    ["fortuitous", "adjective", "happening by lucky chance"],
    ["intrepid", "adjective", "fearless and adventurous"],
    ["jubilant", "adjective", "extremely happy, especially after a success"],
    ["kaleidoscope", "noun", "a constantly changing pattern of colors"],
    ["lethargic", "adjective", "sleepy and lacking energy"],
    ["nostalgia", "noun", "a fond longing for the past"],
    ["oblivious", "adjective", "not aware of what's happening around you"],
    ["panacea", "noun", "a solution to every problem"],
    ["reverie", "noun", "a pleasant daydream"],
    ["solitude", "noun", "being alone, often happily"],
    ["tranquil", "adjective", "calm and peaceful"],
    ["verbose", "adjective", "using more words than needed"],
    ["whimsical", "adjective", "playful and unusual in a fun way"],
    ["zephyr", "noun", "a soft, gentle breeze"],
    ["bioluminescence", "noun", "light made by living things, like fireflies or deep-sea fish"],
    ["crescendo", "noun", "a gradual rise to a loud or exciting peak"],
  ];

  const RIDDLES = [
    ["What has keys but can't open locks?", "A piano (or a keyboard)."],
    ["What gets wetter the more it dries?", "A towel."],
    ["What has a head and a tail but no body?", "A coin."],
    ["What can travel around the world while staying in a corner?", "A stamp."],
    ["The more you take, the more you leave behind. What are they?", "Footsteps."],
    ["What has hands but can't clap?", "A clock."],
    ["What goes up but never comes down?", "Your age."],
    ["What can you catch but not throw?", "A cold."],
    ["I'm tall when I'm young and short when I'm old. What am I?", "A candle."],
    ["What has many teeth but can't bite?", "A comb."],
    ["What has one eye but can't see?", "A needle."],
    ["What can you break without touching it?", "A promise."],
    ["What runs but never walks, has a mouth but never talks?", "A river."],
    ["What has a neck but no head?", "A bottle."],
    ["What belongs to you but other people use it more?", "Your name."],
    ["What building has the most stories?", "A library."],
    ["What has words but never speaks?", "A book."],
    ["What can fill a room but takes up no space?", "Light."],
    ["What is full of holes but still holds water?", "A sponge."],
    ["What has a thumb and four fingers but isn't alive?", "A glove."],
    ["What comes once in a minute, twice in a moment, and never in a thousand years?", "The letter M."],
    ["If you drop me I'm sure to crack, but smile at me and I'll smile back. What am I?", "A mirror."],
    ["What month of the year has 28 days?", "All of them."],
    ["What gets bigger the more you take away from it?", "A hole."],
    ["What has to be broken before you can use it?", "An egg."],
    ["Where does today come before yesterday?", "In the dictionary."],
    ["What invention lets you look right through a wall?", "A window."],
    ["What has legs but doesn't walk?", "A table."],
    ["What kind of band never plays music?", "A rubber band."],
    ["I shave every day, but my beard stays the same. What am I?", "A barber."],
  ];

  /* ---------- Holidays ---------- */
  function easter(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, month - 1, day);
  }
  const nthWeekday = (y, month, weekday, n) => {
    const first = new Date(y, month, 1);
    return new Date(y, month, 1 + ((weekday - first.getDay() + 7) % 7) + (n - 1) * 7);
  };
  const LUNAR_NEW_YEAR = { 2026: [1, 17], 2027: [1, 6], 2028: [0, 26], 2029: [1, 13], 2030: [1, 3], 2031: [0, 23], 2032: [1, 11] };
  function holidays(y) {
    const list = [
      ["New Year's Day", new Date(y, 0, 1), "fa-champagne-glasses"],
      ["Valentine's Day", new Date(y, 1, 14), "fa-heart"],
      ["St. Patrick's Day", new Date(y, 2, 17), "fa-clover"],
      ["Easter", easter(y), "fa-egg"],
      ["Earth Day", new Date(y, 3, 22), "fa-earth-americas"],
      ["the first day of summer", new Date(y, 5, 21), "fa-sun"],
      ["Halloween", new Date(y, 9, 31), "fa-ghost"],
      ["Thanksgiving", nthWeekday(y, 10, 4, 4), "fa-drumstick-bite"],
      ["Christmas", new Date(y, 11, 25), "fa-gift"],
      ["New Year's Eve", new Date(y, 11, 31), "fa-star"],
    ];
    if (LUNAR_NEW_YEAR[y]) list.push(["Lunar New Year", new Date(y, ...LUNAR_NEW_YEAR[y]), "fa-dragon"]);
    return list;
  }
  function nextHoliday() {
    const t = today(), y = t.getFullYear();
    return [...holidays(y), ...holidays(y + 1)].filter(h => h[1] >= t).sort((a, b) => a[1] - b[1])[0];
  }
  const daysUntil = (d) => Math.round((d - today()) / DAY);

  /* ---------- Moon ---------- */
  const SYNODIC = 29.530588853;
  const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
  function moonPhase(date = new Date()) {
    const p = (((date - NEW_MOON) / DAY / SYNODIC) % 1 + 1) % 1;
    const lit = (1 - Math.cos(p * 2 * Math.PI)) / 2;
    const names = ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"];
    return { p, lit, name: names[Math.round(p * 8) % 8] };
  }
  function moonSvg(p) {
    const r = 28, c = 30;
    const waxing = p < 0.5;
    const rx = Math.abs(Math.cos(p * 2 * Math.PI)) * r;
    const litSweep = waxing ? 1 : 0;
    const termSweep = waxing ? (p < 0.25 ? 0 : 1) : (p < 0.75 ? 0 : 1);
    const lit = p < 0.005 || p > 0.995 ? "" :
      `<path d="M${c} ${c - r} A${r} ${r} 0 0 ${litSweep} ${c} ${c + r} A${rx.toFixed(2)} ${r} 0 0 ${termSweep} ${c} ${c - r}Z" fill="url(#moonLit)"/>`;
    return `<svg viewBox="0 0 60 60" aria-hidden="true">
      <defs><radialGradient id="moonLit" cx="40%" cy="35%"><stop offset="0" stop-color="#fffbe8"/><stop offset="1" stop-color="#e2dcc0"/></radialGradient></defs>
      <circle cx="${c}" cy="${c}" r="${r}" fill="#2a3134" stroke="rgba(255,255,255,.12)"/>${lit}</svg>`;
  }

  /* ---------- Cards ---------- */
  let factIndex = hash(dayNumber() + ":fact") % FACTS.length;
  function renderCards() {
    $("#factText").textContent = FACTS[factIndex];

    const [word, pos, def] = pick(WORDS, "word");
    $("#wordText").textContent = word;
    $("#wordPos").textContent = pos;
    $("#wordDef").textContent = def[0].toUpperCase() + def.slice(1) + ".";

    const [q, a] = pick(RIDDLES, "riddle");
    $("#riddleQ").textContent = q;
    $("#riddleA").textContent = a;
    const shown = store.get("riddleShown", 0) === dayNumber();
    $("#riddleA").hidden = !shown;
    $("#riddleBtn").textContent = shown ? "Hide answer" : "Show answer";

    const [hName, hDate] = nextHoliday();
    const n = daysUntil(hDate);
    $("#cdNum").textContent = n === 0 ? "Today!" : n === 1 ? "1 day" : n + " days";
    $("#cdText").textContent = n === 0 ? `Happy ${hName.replace(/^the /, "")}!` :
      `until ${hName}, ${hDate.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}.`;

    const now = new Date(), y = now.getFullYear();
    const start = new Date(y, 0, 1), end = new Date(y + 1, 0, 1);
    const pct = (now - start) / (end - start) * 100;
    const total = Math.round((end - start) / DAY);
    const dayOfYear = Math.floor((today() - start) / DAY) + 1;
    $("#yearPct").textContent = pct.toFixed(1) + "%";
    $("#yearBar").style.width = pct.toFixed(2) + "%";
    $("#yearText").textContent = `Day ${dayOfYear} of ${total}. ${total - dayOfYear} days left in ${y}.`;

    const m = moonPhase();
    $("#moon").innerHTML = moonSvg(m.p);
    $("#moonName").textContent = m.name;
    const age = m.p * SYNODIC;
    const toFull = ((0.5 - m.p + 1) % 1) * SYNODIC;
    $("#moonText").textContent = `${Math.round(m.lit * 100)}% lit. ` +
      (m.name === "Full moon" ? "Look up tonight!" : toFull < 1.5 ? "Full moon tomorrow." : `Full moon in ${Math.round(toFull)} days.`) +
      (age < 1 ? " The new moon is hiding." : "");
  }
  $("#factNext").addEventListener("click", () => { factIndex = (factIndex + 1) % FACTS.length; $("#factText").textContent = FACTS[factIndex]; });
  $("#riddleBtn").addEventListener("click", () => {
    const show = $("#riddleA").hidden;
    $("#riddleA").hidden = !show;
    $("#riddleBtn").textContent = show ? "Hide answer" : "Show answer";
    store.set("riddleShown", show ? dayNumber() : 0);
  });

  /* ---------- Doodle ---------- */
  const canvas = $("#doodleCanvas"), ctx = canvas.getContext("2d");
  let W = 760, H = 170, raf = 0, t0 = performance.now(), sparks = [];

  const rand = (seed) => { let s = seed >>> 0 || 1; return () => (s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9 >>> 0) / 4294967296; };
  const accent = () => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#5ef59b";

  function sky(top, bottom) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, top); g.addColorStop(1, bottom);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function title(color, glow) {
    ctx.save();
    ctx.font = `800 ${Math.round(H * 0.32)}px Sora, system-ui, sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.shadowColor = glow || "rgba(0,0,0,.35)"; ctx.shadowBlur = 18;
    ctx.fillStyle = color;
    ctx.fillText("Turtlebrowse", W / 2, H * 0.5);
    ctx.restore();
  }
  function stars(r, n, t, color = "#fff") {
    for (let i = 0; i < n; i++) {
      const x = r() * W, y = r() * H * 0.8, s = r() * 1.6 + 0.4, ph = r() * 6;
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.8 + ph));
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function waves(t, colors, base, amp) {
    colors.forEach((c, i) => {
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) ctx.lineTo(x, base + i * 14 + Math.sin(x / (60 + i * 20) + t * (0.8 + i * 0.3) + i) * amp);
      ctx.lineTo(W, H); ctx.fill();
    });
  }
  function hills(colors, seed) {
    const r = rand(seed);
    colors.forEach((c, i) => {
      const a = r() * 6, f = 120 + r() * 80;
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 10) ctx.lineTo(x, H * (0.62 + i * 0.12) + Math.sin(x / f + a) * 16 + Math.sin(x / 41 + a) * 5);
      ctx.lineTo(W, H); ctx.fill();
    });
  }

  const THEMES = {
    ocean: { name: "Ocean waves", draw(t, r) {
      sky("#0b4f6c", "#05222f");
      for (let i = 0; i < 26; i++) {
        const x = r() * W, sp = 10 + r() * 20, y = H - ((t * sp + r() * H) % (H + 20)), s = 1.5 + r() * 4;
        ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x + Math.sin(t + i) * 4, y, s, 0, 7); ctx.stroke();
      }
      title("#e9fbff", "rgba(80,220,255,.5)");
      waves(t, ["rgba(30,160,190,.55)", "rgba(20,120,160,.7)", "rgba(10,70,110,.9)"], H * 0.7, 7);
    } },
    night: { name: "Starry night", draw(t, r) {
      sky("#060a24", "#1b1446");
      stars(r, 90, t);
      const sx = (t * 70) % (W * 3) - W * 0.2;
      if (sx < W) { const g = ctx.createLinearGradient(sx - 60, 10 + sx * 0.08, sx, 20 + sx * 0.1); g.addColorStop(0, "transparent"); g.addColorStop(1, "#fff"); ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx - 60, 10 + (sx - 60) * 0.1); ctx.lineTo(sx, 10 + sx * 0.1); ctx.stroke(); }
      ctx.fillStyle = "#fff7d6"; ctx.shadowColor = "#fff3b0"; ctx.shadowBlur = 30; ctx.beginPath(); ctx.arc(W * 0.86, H * 0.3, 18, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = "#1b1446"; ctx.beginPath(); ctx.arc(W * 0.86 + 8, H * 0.3 - 5, 16, 0, 7); ctx.fill();
      title("#f4f0ff", "rgba(160,140,255,.6)");
      hills(["#120c33", "#0a0722"], 7);
    } },
    sunrise: { name: "Sunrise hills", draw(t) {
      sky("#ff9a6b", "#ffd9a0");
      const sy = H * 0.42 - Math.sin(t * 0.15) * 6;
      ctx.fillStyle = "#fff2c4"; ctx.shadowColor = "#fff"; ctx.shadowBlur = 40; ctx.beginPath(); ctx.arc(W * 0.86, sy, 30, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(255,255,255,.6)";
      [[0.2, 0.25, 1], [0.7, 0.18, 0.7], [0.45, 0.12, 0.5]].forEach(([x, y, s]) => {
        const cx = ((x * W + t * 12 * s) % (W + 120)) - 60;
        [[0, 0, 14], [14, -6, 16], [30, 0, 12]].forEach(([dx, dy, rr]) => { ctx.beginPath(); ctx.arc(cx + dx * s * 1.4, H * y + dy * s, rr * s, 0, 7); ctx.fill(); });
      });
      title("#5a2a1a", "rgba(255,255,255,.4)");
      hills(["#e0745a", "#b8503f", "#7c3330"], 3);
    } },
    aurora: { name: "Northern lights", draw(t, r) {
      sky("#020b14", "#04202a");
      stars(r, 50, t);
      ["rgba(94,245,155,.35)", "rgba(110,203,255,.28)", "rgba(155,140,255,.25)"].forEach((c, i) => {
        ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, 0);
        for (let x = 0; x <= W; x += 10) ctx.lineTo(x, H * 0.35 + Math.sin(x / 90 + t * 0.6 + i * 2) * 26 + Math.sin(x / 33 + t + i) * 8);
        ctx.lineTo(W, 0); ctx.fill();
      });
      title("#eafff4", "rgba(94,245,155,.6)");
      hills(["#03141a", "#010a0d"], 11);
    } },
    bubbles: { name: "Bubble party", draw(t, r) {
      sky(accent(), "#0a2a2e");
      ctx.globalAlpha = 0.85; ctx.fillStyle = "#0a2a2e"; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
      for (let i = 0; i < 34; i++) {
        const x = r() * W, sp = 8 + r() * 18, s = 4 + r() * 18, y = H + s - ((t * sp + r() * H * 2) % (H + s * 2));
        ctx.fillStyle = `hsla(${(r() * 360) | 0}, 85%, 70%, .35)`;
        ctx.beginPath(); ctx.arc(x + Math.sin(t * 0.8 + i) * 6, y, s, 0, 7); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.beginPath(); ctx.arc(x - s * 0.35 + Math.sin(t * 0.8 + i) * 6, y - s * 0.35, s * 0.22, 0, 7); ctx.fill();
      }
      title("#ffffff", accent());
    } },
    city: { name: "City at dusk", draw(t, r) {
      sky("#2b1b4a", "#ff7e6b");
      const blds = [];
      for (let x = 0; x < W;) { const w = 26 + r() * 40; blds.push([x, w, 40 + r() * 80]); x += w + 2; }
      ctx.fillStyle = "rgba(20,12,40,.55)";
      blds.forEach(([x, w, h]) => ctx.fillRect(x, H - h * 0.7 - 20, w, h));
      title("#fff4ec", "rgba(255,126,107,.7)");
      blds.forEach(([x, w, h], i) => {
        ctx.fillStyle = "#170f2c"; ctx.fillRect(x, H - h * 0.55, w, h);
        for (let wy = H - h * 0.55 + 8; wy < H - 6; wy += 12) for (let wx = x + 5; wx < x + w - 6; wx += 10) {
          if (hash(i * 97 + wx * 13 + wy) % 3) continue;
          ctx.fillStyle = Math.sin(t * 0.5 + wx + wy) > -0.8 ? "rgba(255,214,120,.85)" : "rgba(255,214,120,.15)";
          ctx.fillRect(wx, wy, 4, 5);
        }
      });
    } },
    pixels: { name: "Pixel quest", draw(t, r) {
      sky("#5c94fc", "#9cc3ff");
      ctx.fillStyle = "#fff";
      [[0.15, 30], [0.55, 18], [0.85, 40]].forEach(([x, y]) => { const cx = ((x * W + t * 15) % (W + 80)) - 40; ctx.fillRect(cx, y, 48, 12); ctx.fillRect(cx + 10, y - 8, 26, 8); });
      title("#ffffff", "rgba(0,0,0,.45)");
      for (let x = 0; x < W; x += 20) { ctx.fillStyle = "#c84c0c"; ctx.fillRect(x, H - 24, 19, 11); ctx.fillRect(x + 10, H - 12, 19, 11); ctx.fillStyle = "#00a800"; ctx.fillRect(x, H - 30, 20, 6); }
      const px = (t * 60) % (W + 40) - 20, py = H - 46 - Math.abs(Math.sin(t * 3)) * 22;
      ctx.fillStyle = accent(); ctx.fillRect(px, py, 16, 16); ctx.fillStyle = "#000"; ctx.fillRect(px + 10, py + 4, 3, 4);
      const cx = (W * 0.5 + 200) % W;
      ctx.fillStyle = "#ffd166"; ctx.fillRect(cx, H - 70 + Math.sin(t * 4) * 3, 10, 14);
    } },
    halloween: { name: "Spooky season", draw(t, r) {
      sky("#1a0b2e", "#3d1a3a");
      stars(r, 40, t);
      ctx.fillStyle = "#ffe8a3"; ctx.shadowColor = "#ffcf66"; ctx.shadowBlur = 40; ctx.beginPath(); ctx.arc(W * 0.82, H * 0.32, 26, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
      for (let i = 0; i < 5; i++) {
        const bx = (r() * W + t * (30 + i * 8)) % (W + 40) - 20, by = 20 + r() * 50 + Math.sin(t * 2 + i) * 8, f = Math.sin(t * 12 + i) * 6;
        ctx.fillStyle = "#0d0614"; ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx - 8, by - 6 - f, bx - 16, by + 2); ctx.quadraticCurveTo(bx - 8, by, bx, by + 4); ctx.quadraticCurveTo(bx + 8, by, bx + 16, by + 2); ctx.quadraticCurveTo(bx + 8, by - 6 - f, bx, by); ctx.fill();
      }
      title("#ffb347", "rgba(255,120,0,.7)");
      hills(["#22102a", "#140819"], 31);
      [[0.12, 1], [0.3, 0.8], [0.68, 0.9]].forEach(([x, s]) => {
        const cx = W * x, cy = H - 22 * s;
        ctx.fillStyle = "#ff8c1a"; ctx.beginPath(); ctx.ellipse(cx, cy, 20 * s, 16 * s, 0, 0, 7); ctx.fill();
        ctx.fillStyle = "#2e7d32"; ctx.fillRect(cx - 2, cy - 22 * s, 4, 8 * s);
        ctx.fillStyle = `rgba(255,230,120,${0.6 + 0.4 * Math.abs(Math.sin(t * 3 + x * 9))})`;
        ctx.beginPath(); ctx.moveTo(cx - 9 * s, cy - 4 * s); ctx.lineTo(cx - 4 * s, cy - 9 * s); ctx.lineTo(cx - 2 * s, cy - 3 * s); ctx.fill();
        ctx.beginPath(); ctx.moveTo(cx + 9 * s, cy - 4 * s); ctx.lineTo(cx + 4 * s, cy - 9 * s); ctx.lineTo(cx + 2 * s, cy - 3 * s); ctx.fill();
        ctx.fillRect(cx - 8 * s, cy + 3 * s, 16 * s, 3 * s);
      });
    } },
    winter: { name: "First snow", draw(t, r) {
      sky("#1b3a5c", "#8fb6d8");
      title("#ffffff", "rgba(180,220,255,.8)");
      hills(["#e8f2fb", "#cfe0f0"], 19);
      for (let i = 0; i < 80; i++) {
        const x = (r() * W + Math.sin(t + i) * 10) % W, sp = 10 + r() * 25, y = (r() * H + t * sp) % H, s = 1 + r() * 2.2;
        ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.fill();
      }
    } },
    hearts: { name: "Lots of love", draw(t, r) {
      sky("#ff6f91", "#ffc2d1");
      for (let i = 0; i < 22; i++) {
        const x = r() * W, sp = 10 + r() * 16, s = 6 + r() * 10, y = H + s - ((t * sp + r() * H) % (H + s * 2));
        ctx.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.35})`;
        ctx.beginPath(); ctx.moveTo(x, y + s * 0.3); ctx.bezierCurveTo(x, y - s * 0.3, x - s, y - s * 0.3, x - s, y + s * 0.2); ctx.bezierCurveTo(x - s, y + s * 0.7, x, y + s, x, y + s * 1.2); ctx.bezierCurveTo(x, y + s, x + s, y + s * 0.7, x + s, y + s * 0.2); ctx.bezierCurveTo(x + s, y - s * 0.3, x, y - s * 0.3, x, y + s * 0.3); ctx.fill();
      }
      title("#ffffff", "rgba(200,0,60,.5)");
    } },
    fireworks: { name: "Fireworks", draw(t, r) {
      sky("#050616", "#14123a");
      stars(r, 40, t);
      for (let i = 0; i < 4; i++) {
        const period = 2.6 + i * 0.4, k = ((t + i * 0.9) % period) / period, cx = W * (0.15 + 0.23 * i), cy = H * (0.3 + 0.1 * (i % 2));
        const hue = (hash(i + Math.floor((t + i * 0.9) / period)) % 360);
        for (let j = 0; j < 18; j++) {
          const a = j / 18 * Math.PI * 2, d = k * 50;
          ctx.fillStyle = `hsla(${hue},90%,65%,${1 - k})`; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d + k * k * 20, 2, 0, 7); ctx.fill();
        }
      }
      title("#fff8e1", "rgba(255,200,80,.7)");
    } },
  };
  const EVERYDAY = ["ocean", "night", "sunrise", "aurora", "bubbles", "city", "pixels"];

  function themeFor(d = new Date()) {
    const m = d.getMonth(), day = d.getDate();
    if ((m === 11 && day === 31) || (m === 0 && day <= 2)) return "fireworks";
    if (m === 1 && day >= 12 && day <= 14) return "hearts";
    if (m === 9 && day >= 24) return "halloween";
    if (m === 11 && day >= 18) return "winter";
    return EVERYDAY[hash(dayNumber() + ":doodle") % EVERYDAY.length];
  }
  let theme = themeFor();
  const seed = hash(dayNumber() + ":seed");

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return false;
    W = rect.width; H = rect.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  }
  function frame(now) {
    const t = (now - t0) / 1000;
    ctx.clearRect(0, 0, W, H);
    THEMES[theme].draw(t, rand(seed));
    sparks = sparks.filter(s => s.life > 0);
    sparks.forEach(s => {
      s.x += s.vx; s.y += s.vy; s.vy += 0.12; s.life -= 0.02;
      ctx.globalAlpha = Math.max(0, s.life); ctx.fillStyle = s.c; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }
  let lastFrame = 0;
  function loop(now) {
    raf = 0;
    if (!running()) return;
    if (now - lastFrame > 32) { frame(now); lastFrame = now; }  // ~30 fps is plenty for a doodle
    raf = requestAnimationFrame(loop);
  }
  const visible = () => window.TB.page() === "home" && settings.home.doodle && !$("#doodle").hidden;
  const running = () => visible() && animating();
  function start() {
    if (!visible() || !resize()) return;
    frame(performance.now());          // always draw one still frame
    if (running() && !raf) raf = requestAnimationFrame(loop);
  }
  function caption() {
    $("#doodleCap").innerHTML = `<b>Today's doodle:</b> ${esc(THEMES[theme].name)} · tap it`;
  }
  $("#doodle").addEventListener("click", (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX ? e.clientX - rect.left : W / 2, y = e.clientY ? e.clientY - rect.top : H / 2;
    for (let i = 0; i < 36; i++) {
      const a = Math.random() * Math.PI * 2, v = 1.5 + Math.random() * 4;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, r: 1.5 + Math.random() * 3, life: 1, c: `hsl(${(Math.random() * 360) | 0},90%,70%)` });
    }
    if (!running()) {                 // no animation loop (saver/reduced): play the burst briefly anyway
      let n = 0;
      const burst = (now) => { frame(now); if (++n < 50 && sparks.length) requestAnimationFrame(burst); };
      requestAnimationFrame(burst);
    }
  });
  addEventListener("resize", () => { if (visible() && resize()) frame(performance.now()); });
  onVisibility(start);
  onBattery(start);
  onSettings((key) => { if (["saver", "motion", "home", "accent"].includes(key)) start(); });

  // Roll over to the next day's content at midnight.
  let shownDay = dayNumber();
  setInterval(() => {
    if (dayNumber() === shownDay) return;
    shownDay = dayNumber();
    factIndex = hash(shownDay + ":fact") % FACTS.length;
    theme = themeFor();
    renderCards(); caption(); start();
  }, 60000);

  renderCards();
  caption();
  window.TB.daily = { start, renderCards, themes: Object.keys(THEMES), setTheme(k) { if (THEMES[k]) { theme = k; caption(); start(); } } };
})();
