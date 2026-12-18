// /sounds: one recording in the player, the rest listed below it.
// Recordings come from data/sounds.json; audio paths are joined to its
// audioBase, so the files can move to other storage by changing that one value.
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ROOT = "/";
  const TYPE_COLOURS = { ambience: "#8f9a72", voice: "#b8876a", music: "#7d90a8", field: "#a39a6c", conversation: "#b8876a" };
  const typeColour = (t) => TYPE_COLOURS[String(t || "").toLowerCase()] || "#9c9a94";
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  const clock = (s) => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  function when(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d)) return iso;
    const day = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    if (!/T\d/.test(iso)) return day;
    const time = d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true }).replace(" ", "\u202f");
    return `${day}, ${time}`;
  }
  const url = (base, p) => (!p ? "" : /^(https?:)?\//.test(p) ? p : base.replace(/\/?$/, "/") + p);

  const audio = new Audio();
  audio.preload = "metadata";
  let list = [], base = "", current = -1, deck = null;

  // ---------- the deck ----------
  const canvas = $("deck-gl"), playBtn = $("play");
  deck = window.Deck ? window.Deck(canvas) : null;
  if (!deck) document.body.classList.add("no-gl");
  const S = deck ? deck.state : null;

  // light follows the pointer a little on desktop, the phone's tilt on mobile
  const LIGHT = [-1.6, 2.0, 5.2];
  let lx = 0, ly = 0, tlx = 0, tly = 0;
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    tlx = (e.clientX / innerWidth - 0.5) * 1.6; tly = -(e.clientY / innerHeight - 0.5) * 1.2; wake();
  }, { passive: true });
  function onTilt(e) {
    if (e.gamma == null) return;
    tlx = Math.max(-1, Math.min(1, e.gamma / 30)) * 1.4;
    tly = Math.max(-1, Math.min(1, (e.beta - 40) / 30)) * 1.2;
    wake();
  }
  let tiltAsked = false;
  function askTilt() {
    if (tiltAsked) return; tiltAsked = true;
    const D = window.DeviceOrientationEvent;
    if (D && typeof D.requestPermission === "function") D.requestPermission().then((r) => { if (r === "granted") addEventListener("deviceorientation", onTilt); }).catch(() => {});
    else if (D) addEventListener("deviceorientation", onTilt);
  }

  // spin: about 200 rpm, the speed a CD turns near its outer edge
  const SPIN = 2 * Math.PI * 200 / 60;
  let omega = 0, press = 0, swap = null, raf = 0, last = 0;
  function wake() { if (!raf && deck) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  function tick(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const playing = !audio.paused && !swap;
    // spin up and down over about a second, like a real drive
    const target = playing ? SPIN : 0;
    omega += (target - omega) * Math.min(1, dt * (playing ? 3 : 1.8));
    if (Math.abs(omega) < 0.02 && !playing) omega = 0;
    S.angle = (S.angle + omega * dt) % (Math.PI * 2);
    S.blur = Math.min(1.6, omega / 60 * 4.5);
    lx += (tlx - lx) * Math.min(1, dt * 4); ly += (tly - ly) * Math.min(1, dt * 4);
    S.light = [LIGHT[0] + lx, LIGHT[1] + ly, LIGHT[2]];
    press += ((playBtn.matches(":active") ? 1 : 0) - press) * Math.min(1, dt * 18);
    S.press = press;
    S.playing = playing ? 1 : 0;
    const t = audio.currentTime || 0, m = Math.floor(t / 60) % 100, s = Math.floor(t) % 60;
    S.digits = [Math.floor(m / 10), m % 10, Math.floor(s / 10), s % 10];
    S.colon = playing ? ((t % 1) < 0.5 ? 1 : 0.15) : 1;
    if (swap) stepSwap(now);
    deck.draw();
    const moving = omega > 0 || swap || Math.abs(tlx - lx) + Math.abs(tly - ly) > 0.002 || press > 0.01 || playing;
    if (moving) raf = requestAnimationFrame(tick);
  }

  // changing discs: lift the current one off to the right, drop the next in from the left
  const SWAP_MS = reduce ? 300 : 900;
  function stepSwap(now) {
    const k = Math.min(1, (now - swap.t0) / SWAP_MS);
    const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    if (k < 0.5) {
      const e = ease(k * 2);
      S.discZ = Math.sin(Math.min(1, e * 1.6) * Math.PI / 2) * 0.55; S.offX = e * 3.6 * swap.dir;
    } else {
      if (!swap.loaded) { swap.loaded = true; swap.ready = false; const sw = swap; Promise.resolve(sw.apply()).then(() => { sw.ready = true; }); }
      if (!swap.ready) { swap.t0 = now - SWAP_MS * 0.5; S.discZ = 0.55; S.offX = -3.6 * swap.dir; return; }
      const e = ease((k - 0.5) * 2);
      S.discZ = Math.sin(Math.min(1, (1 - e) * 1.6) * Math.PI / 2) * 0.55; S.offX = -3.6 * (1 - e) * swap.dir;
    }
    if (k >= 1) { S.discZ = 0; S.offX = 0; const done = swap.done; swap = null; done && done(); }
  }

  // place the real button over the drawn one
  function placeButton() {
    if (!deck) return;
    const [x, y, r] = deck.button, [px, py, unit] = deck.project(x, y, 0);
    const d = r * 2 * unit + 12;
    Object.assign(playBtn.style, { left: `${px - d / 2}px`, top: `${py - d / 2}px`, width: `${d}px`, height: `${d}px` });
    const [dx, dy, du] = deck.project(0, 0, 0), dd = 2 * du * 1.0;
    Object.assign($("disc-hit").style, { left: `${dx - dd / 2}px`, top: `${dy - dd / 2}px`, width: `${dd}px`, height: `${dd}px` });
  }
  if (window.ResizeObserver) new ResizeObserver(() => { placeButton(); wake(); }).observe(canvas);
  addEventListener("resize", () => { placeButton(); wake(); });

  // ---------- scrubber over the spectrogram ----------
  const scrub = $("scrub");
  function setProgress() {
    const d = audio.duration || (list[current] && list[current].duration) || 0;
    const k = d ? Math.min(1, (audio.currentTime || 0) / d) : 0;
    scrub.style.setProperty("--k", k);
    scrub.setAttribute("aria-valuenow", Math.round(audio.currentTime || 0));
    scrub.setAttribute("aria-valuetext", `${clock(audio.currentTime)} of ${clock(d)}`);
    $("t-now").textContent = clock(audio.currentTime);
  }
  let dragging = false;
  function seekFrom(e) {
    const r = scrub.getBoundingClientRect();
    const k = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const d = audio.duration || (list[current] && list[current].duration) || 0;
    if (d) { audio.currentTime = k * d; setProgress(); wake(); }
  }
  scrub.addEventListener("pointerdown", (e) => { dragging = true; scrub.setPointerCapture(e.pointerId); seekFrom(e); });
  scrub.addEventListener("pointermove", (e) => { if (dragging) seekFrom(e); });
  scrub.addEventListener("pointerup", () => { dragging = false; });
  scrub.addEventListener("keydown", (e) => {
    const step = e.shiftKey ? 30 : 5;
    if (e.key === "ArrowRight") audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + step);
    else if (e.key === "ArrowLeft") audio.currentTime = Math.max(0, audio.currentTime - step);
    else if (e.key === "Home") audio.currentTime = 0;
    else return;
    e.preventDefault(); setProgress(); wake();
  });

  // ---------- playback ----------
  function toggle() {
    askTilt();
    if (current < 0 || swap) return;
    if (audio.paused) audio.play().catch(() => {}); else audio.pause();
  }
  playBtn.addEventListener("click", toggle);
  // the whole disc is a play/pause target too, easier to hit than the button
  $("disc-hit").addEventListener("click", toggle);
  $("disc-hit").addEventListener("pointerdown", wake);
  playBtn.addEventListener("pointerdown", wake);
  document.addEventListener("keydown", (e) => {
    if (e.code === "Space" && !/input|textarea|button/i.test(e.target.tagName) && e.target !== scrub) { e.preventDefault(); toggle(); }
  });
  function syncState() {
    const playing = !audio.paused;
    playBtn.setAttribute("aria-label", playing ? "Pause" : "Play");
    playBtn.classList.toggle("is-playing", playing);
    document.body.classList.toggle("is-playing", playing);
    wake();
  }
  audio.addEventListener("play", syncState);
  audio.addEventListener("pause", syncState);
  audio.addEventListener("ended", () => { audio.currentTime = 0; setProgress(); syncState(); });
  audio.addEventListener("timeupdate", setProgress);
  audio.addEventListener("loadedmetadata", () => { $("t-dur").textContent = clock(audio.duration); setProgress(); });

  // ---------- page ----------
  function meta(r) {
    const bits = [];
    if (r.type) bits.push(`<span class="type" style="--c:${typeColour(r.type)}">${esc(r.type)}</span>`);
    if (r.place) bits.push(`<span>${esc(r.place)}</span>`);
    if (r.recorded) bits.push(`<span>${esc(when(r.recorded))}</span>`);
    if (r.duration) bits.push(`<span>${clock(r.duration)}</span>`);
    return bits.join("");
  }
  function showText(i) {
    const r = list[i];
    $("title").textContent = r.title || "Untitled";
    $("meta").innerHTML = meta(r);
    $("note").innerHTML = (r.note || "").split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
    const spec = $("spec");
    spec.hidden = false;
    spec.onerror = () => { spec.hidden = true; };
    spec.src = `${ROOT}sounds/spectrograms/${encodeURIComponent(r.id)}.png`;
    $("t-now").textContent = "0:00";
    $("t-dur").textContent = clock(r.duration);
    scrub.setAttribute("aria-valuemax", Math.round(r.duration || 0));
    scrub.style.setProperty("--k", 0);
    document.querySelectorAll(".stack li").forEach((li, j) => li.toggleAttribute("aria-current", j === i));
    $("now").classList.remove("in"); void $("now").offsetWidth; $("now").classList.add("in");
  }

  // fetch the disc picture without showing it yet
  function fetchArt(r) {
    return new Promise((done) => {
      if (!r.disc) { done(null); return; }
      const img = new Image();
      img.onload = () => done(img);
      img.onerror = () => done(null);
      img.src = url(ROOT, r.disc);
    });
  }
  function showArt(r, img) {
    if (deck) { deck.state.silver = r.print === "silver" ? 1 : 0; deck.setArt(img); }
    if (img) $("deck").style.setProperty("--art", `url("${img.src}")`); else $("deck").style.removeProperty("--art");
  }

  // People may tap through several recordings quickly. Only the latest pick
  // counts: a swap already under way carries on and the disc that drops in is
  // whatever was chosen last; nothing older plays.
  let wanted = -1, seq = 0;
  function choose(i, autoplay) {
    if (!list[i]) return;
    if (i === current && !swap) { if (autoplay && audio.paused) toggle(); return; }
    wanted = i;
    const my = ++seq, r = list[i], first = current < 0;
    audio.pause();
    const art = fetchArt(r);
    const apply = () => art.then((img) => {
      if (my !== seq) return;
      current = i;
      showArt(r, img);
      audio.src = url(base, r.audio);
      showText(i);
      if (deck) deck.state.track = [Math.floor((i + 1) / 10) % 10, (i + 1) % 10];
      history.replaceState(null, "", `#${encodeURIComponent(r.id)}`);
    });
    const finish = () => { if (my === seq && autoplay) audio.play().catch(() => {}); };
    if (first || !deck) { apply().then(() => { placeButton(); wake(); finish(); }); return; }
    if (swap) {
      // already lifting out: just change what drops in. Already dropping in: lift it again.
      if (!swap.loaded) { swap.apply = apply; swap.done = finish; return; }
      // dropping in from one side: send it back out that way (the ease is symmetric, so k -> 1 - k keeps it in place)
      const now = performance.now(), k = Math.min(1, (now - swap.t0) / SWAP_MS);
      swap = { t0: now - (1 - k) * SWAP_MS, dir: -swap.dir, apply, done: finish };
    } else swap = { t0: performance.now(), dir: 1, apply, done: finish };
    wake();
  }

  function drawStack() {
    $("stack").innerHTML = list.map((r, i) => `
      <li><button type="button" data-i="${i}">
        <span class="disc" ${r.disc ? `style="--art:url('${esc(url(ROOT, r.disc))}')"` : ""}></span>
        <span class="row-t"><b>${esc(r.title || "Untitled")}</b><span class="row-m">${meta(r)}</span></span>
      </button></li>`).join("");
  }
  $("stack").addEventListener("click", (e) => {
    const b = e.target.closest("[data-i]");
    if (!b) return;
    askTilt();
    choose(+b.dataset.i, true);
    if (innerWidth < 900) window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  });

  fetch(`${ROOT}data/sounds.json`, { cache: "no-cache" }).then((r) => r.json()).then((d) => {
    base = d.audioBase || `${ROOT}sounds/audio/`;
    list = (d.sounds || []).filter((r) => r && r.audio);
    if (!list.length) { document.body.classList.add("empty"); placeButton(); wake(); return; }
    drawStack();
    const want = decodeURIComponent(location.hash.slice(1));
    const at = Math.max(0, list.findIndex((r) => r.id === want));
    choose(at, false);
  }).catch(() => { document.body.classList.add("empty"); wake(); });

  placeButton();
  wake();
})();
