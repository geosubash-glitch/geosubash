// Editor for /sounds. The passkey is a GitHub fine-grained token limited to
// this repository (Contents: read & write), kept in this browser only and sent
// nowhere but api.github.com. Each person can have their own token.
//
// Saving makes one commit to main with any new audio (sounds/audio/), disc
// pictures (sounds/discs/) and the updated data/sounds.json. Audio is uploaded
// byte for byte; only the file name changes. Spectrograms are made by ffmpeg
// during the deploy, not here.
(() => {
  const OWNER = "geosubash-glitch", REPO = "geosubash", BRANCH = "main";
  const DATA = "data/sounds.json", AUDIO_DIR = "sounds/audio", DISC_DIR = "sounds/discs";
  const API = `https://api.github.com/repos/${OWNER}/${REPO}`;
  const KEY_STORE = "sounds-passkey";
  const PAGES_LIMIT = 1024 ** 3, WARN_AT = 0.7 * PAGES_LIMIT, MAX_FILE = 90 * 1024 ** 2;
  const $ = (id) => document.getElementById(id);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const mb = (n) => `${(n / 1024 ** 2).toFixed(n < 10 * 1024 ** 2 ? 1 : 0)} MB`;
  const clock = (s) => { s = Math.round(s || 0); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const slug = (s) => String(s || "sound").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "sound";

  let token = "", data = { audioBase: "/sounds/audio/", sounds: [] }, original = "[]";
  const pending = new Map();   // repo path -> { b64 | blob, size }
  const previews = new Map();  // repo path -> object URL
  let editing = -1;

  const store = {
    get() { try { return localStorage.getItem(KEY_STORE) || ""; } catch (e) { return ""; } },
    set(v) { try { localStorage.setItem(KEY_STORE, v); } catch (e) {} },
    clear() { try { localStorage.removeItem(KEY_STORE); } catch (e) {} },
  };
  const status = (id, text, bad) => { const el = $(id); el.textContent = text; el.classList.toggle("bad", !!bad); };

  async function gh(path, opts = {}) {
    const res = await fetch(path.startsWith("http") ? path : `${API}${path}`, {
      ...opts,
      cache: "no-store",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(opts.body ? { "Content-Type": "application/json" } : {}),
      },
    });
    if (!res.ok) {
      let msg = `${res.status}`;
      try { msg += ` ${(await res.json()).message}`; } catch (e) {}
      throw new Error(msg);
    }
    return res.status === 204 ? null : res.json();
  }
  const fromB64 = (b) => decodeURIComponent(escape(atob(b.replace(/\n/g, ""))));
  const toB64 = (file) => new Promise((r, j) => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(",")[1]); fr.onerror = j; fr.readAsDataURL(file); });

  // ---------- unlock ----------
  async function unlock(t) {
    token = t.trim();
    if (!token) return;
    status("key-status", "Checking…");
    try {
      const repo = await gh("");
      if (!repo.permissions || !repo.permissions.push) throw new Error("this passkey can read but not write.");
      store.set(token);
      $("forget").hidden = false;
      await load();
      status("key-status", "Unlocked.");
      $("editor").hidden = false;
    } catch (e) {
      token = "";
      status("key-status", `Couldn't unlock: ${e.message}`, true);
    }
  }

  async function remoteData() {
    try {
      const f = await gh(`/contents/${DATA}?ref=${BRANCH}`);
      const d = JSON.parse(fromB64(f.content));
      return { audioBase: d.audioBase || "/sounds/audio/", sounds: Array.isArray(d.sounds) ? d.sounds : [] };
    } catch (e) {
      if (String(e.message).startsWith("404")) return { audioBase: "/sounds/audio/", sounds: [] };
      throw e;
    }
  }
  async function load() {
    data = await remoteData();
    original = JSON.stringify(data.sounds);
    draw();
    sizeCheck();
  }

  // how big the published site is, from the repository tree
  async function sizeCheck() {
    try {
      const ref = await gh(`/git/ref/heads/${BRANCH}`);
      const c = await gh(`/git/commits/${ref.object.sha}`);
      const t = await gh(`/git/trees/${c.tree.sha}?recursive=1`);
      let all = 0, audio = 0;
      for (const n of t.tree) if (n.type === "blob") { all += n.size || 0; if (n.path.startsWith(AUDIO_DIR + "/")) audio += n.size || 0; }
      let waiting = 0; for (const p of pending.values()) waiting += p.size;
      const total = all + waiting;
      const el = $("size");
      el.textContent = `Audio on the site: ${mb(audio + waiting)}. Whole site: ${mb(total)} of the 1 GB GitHub Pages allows.` +
        (total > WARN_AT ? " Getting close: time to move audio to other storage (change audioBase in data/sounds.json)." : "");
      el.classList.toggle("warn", total > WARN_AT);
    } catch (e) { /* not essential */ }
  }

  // ---------- list ----------
  const src = (p) => (!p ? "" : previews.get(p) || `../${p}`);
  function draw() {
    const L = data.sounds;
    $("list").innerHTML = L.map((r, i) => `
      <li>
        <span class="disc" ${r.disc ? `style="--art:url('${esc(src(r.disc))}')"` : ""}></span>
        <span class="t"><b>${esc(r.title || "Untitled")}</b><span>${esc([r.type, r.place, (r.recorded || "").replace("T", " "), r.duration ? clock(r.duration) : ""].filter(Boolean).join(" · "))}</span></span>
        <span class="acts">
          <button type="button" data-act="up" data-i="${i}" ${i ? "" : "disabled"} aria-label="Move up">Up</button>
          <button type="button" data-act="down" data-i="${i}" ${i < L.length - 1 ? "" : "disabled"} aria-label="Move down">Down</button>
          <button type="button" data-act="edit" data-i="${i}">Edit</button>
          <button type="button" data-act="del" data-i="${i}">Remove</button>
        </span>
      </li>`).join("") || `<li class="empty">Nothing here yet.</li>`;
    $("types").innerHTML = [...new Set(["Ambience", "Voice", "Music", ...L.map((r) => r.type).filter(Boolean)])].map((t) => `<option value="${esc(t)}">`).join("");
    const dirty = JSON.stringify(L) !== original;
    $("save").disabled = !dirty;
    status("save-status", dirty ? "Unsaved changes." : "");
  }
  $("list").addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const L = data.sounds, i = +b.dataset.i;
    if (b.dataset.act === "up" && i > 0) [L[i - 1], L[i]] = [L[i], L[i - 1]];
    if (b.dataset.act === "down" && i < L.length - 1) [L[i + 1], L[i]] = [L[i], L[i + 1]];
    if (b.dataset.act === "del" && confirm(`Remove “${L[i].title || "Untitled"}”? Its audio file is deleted when you save.`)) { L.splice(i, 1); if (editing === i) resetForm(); }
    if (b.dataset.act === "edit") startEdit(i);
    draw();
  });

  // ---------- form ----------
  let audioFile = null, audioDur = 0;
  $("f-audio").addEventListener("change", () => {
    audioFile = $("f-audio").files[0] || null; audioDur = 0;
    if (!audioFile) { status("audio-info", ""); return; }
    if (audioFile.size > MAX_FILE) { status("audio-info", `${mb(audioFile.size)} is too big to upload here (GitHub takes up to about 90 MB per file).`, true); audioFile = null; return; }
    const a = new Audio(), u = URL.createObjectURL(audioFile);
    a.preload = "metadata";
    a.onloadedmetadata = () => { audioDur = Math.round(a.duration || 0); status("audio-info", `${mb(audioFile.size)}, ${clock(audioDur)}. Uploaded as it is.`); URL.revokeObjectURL(u); };
    a.onerror = () => { status("audio-info", `${mb(audioFile.size)}. This browser can't play this file, so visitors may not be able to either.`, true); URL.revokeObjectURL(u); };
    a.src = u;
    // fill the time from the file if empty (phones keep the recording time as the file date)
    if (!$("f-when").value && audioFile.lastModified) {
      const d = new Date(audioFile.lastModified - new Date().getTimezoneOffset() * 60000);
      $("f-when").value = d.toISOString().slice(0, 16);
    }
    if (!$("f-title").value) $("f-title").value = audioFile.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
  });

  // disc picture: any size, cropped to a square around the circle you see
  const cc = $("crop-c"), cx = cc.getContext("2d");
  let pic = null, zoom = 1, px = 0.5, py = 0.5, discChanged = false, discCleared = false;
  function drawCrop() {
    const W = cc.width;
    cx.fillStyle = "#2a2926"; cx.fillRect(0, 0, W, W);
    if (pic) {
      const s = Math.min(pic.width, pic.height) / zoom;               // source square size
      const sx = Math.max(0, Math.min(pic.width - s, px * pic.width - s / 2));
      const sy = Math.max(0, Math.min(pic.height - s, py * pic.height - s / 2));
      cx.drawImage(pic, sx, sy, s, s, 0, 0, W, W);
    }
    // outside the disc and the clear middle, dimmed
    cx.save();
    cx.fillStyle = "rgba(29,28,26,.72)";
    cx.beginPath(); cx.rect(0, 0, W, W); cx.arc(W / 2, W / 2, W / 2, 0, Math.PI * 2, true); cx.fill("evenodd");
    cx.beginPath(); cx.arc(W / 2, W / 2, W / 2 * 0.385, 0, Math.PI * 2); cx.fill();
    cx.strokeStyle = "rgba(242,240,234,.5)"; cx.lineWidth = 2;
    cx.beginPath(); cx.arc(W / 2, W / 2, W / 2 - 1, 0, Math.PI * 2); cx.stroke();
    cx.restore();
  }
  function cropBox(size) {
    const s = Math.min(pic.width, pic.height) / zoom;
    const sx = Math.max(0, Math.min(pic.width - s, px * pic.width - s / 2));
    const sy = Math.max(0, Math.min(pic.height - s, py * pic.height - s / 2));
    const c = document.createElement("canvas"); c.width = c.height = size;
    c.getContext("2d").drawImage(pic, sx, sy, s, s, 0, 0, size, size);
    return c;
  }
  $("f-disc").addEventListener("change", async () => {
    const f = $("f-disc").files[0];
    if (!f) return;
    try {
      const img = new Image();
      img.src = URL.createObjectURL(f);
      await img.decode();
      pic = img; zoom = 1; px = py = 0.5; $("zoom").value = 1;
      discChanged = true; discCleared = false;
      $("crop").hidden = false; drawCrop();
    } catch (e) { status("form-status", "That picture couldn't be read. Try a JPG or PNG.", true); }
  });
  $("zoom").addEventListener("input", () => { zoom = +$("zoom").value; discChanged = true; drawCrop(); });
  let drag = null;
  cc.addEventListener("pointerdown", (e) => { if (!pic) return; drag = { x: e.clientX, y: e.clientY, px, py }; cc.setPointerCapture(e.pointerId); });
  cc.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const r = cc.getBoundingClientRect(), s = Math.min(pic.width, pic.height) / zoom;
    px = drag.px - (e.clientX - drag.x) / r.width * s / pic.width;
    py = drag.py - (e.clientY - drag.y) / r.height * s / pic.height;
    const hx = s / pic.width / 2, hy = s / pic.height / 2;
    px = Math.max(hx, Math.min(1 - hx, px)); py = Math.max(hy, Math.min(1 - hy, py));
    discChanged = true; drawCrop();
  });
  cc.addEventListener("pointerup", () => { drag = null; });
  $("crop-clear").addEventListener("click", () => { pic = null; discChanged = false; discCleared = true; $("f-disc").value = ""; $("crop").hidden = true; });

  function resetForm() {
    editing = -1; audioFile = null; audioDur = 0; pic = null; discChanged = discCleared = false;
    $("form").reset(); $("crop").hidden = true;
    $("form-title").textContent = "Add a recording"; $("f-submit").textContent = "Add to list"; $("f-cancel").hidden = true;
    status("audio-info", ""); status("form-status", "");
  }
  function startEdit(i) {
    resetForm();
    const r = data.sounds[i];
    editing = i;
    $("f-title").value = r.title || ""; $("f-type").value = r.type || ""; $("f-place").value = r.place || "";
    $("f-when").value = (r.recorded || "").slice(0, 16); $("f-note").value = r.note || ""; $("f-silver").checked = r.print === "silver";
    status("audio-info", `Current file: ${r.audio}. Pick a new one only to replace it.`);
    if (r.disc) {
      const img = new Image(); img.crossOrigin = "anonymous";
      img.onload = () => { pic = img; zoom = 1; px = py = .5; $("crop").hidden = false; drawCrop(); };
      img.src = src(r.disc);
    }
    $("form-title").textContent = `Edit “${r.title || "Untitled"}”`; $("f-submit").textContent = "Update"; $("f-cancel").hidden = false;
    $("form").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  $("f-cancel").addEventListener("click", resetForm);

  function uniqueId(base, skip) {
    let id = base, n = 2;
    const taken = new Set(data.sounds.filter((_, i) => i !== skip).map((r) => r.id));
    while (taken.has(id)) id = `${base}-${n++}`;
    return id;
  }

  $("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const isNew = editing < 0;
    if (isNew && !audioFile) { status("form-status", "Pick an audio file first.", true); return; }
    const title = $("f-title").value.trim();
    if (!title) { status("form-status", "Give it a title.", true); return; }
    const old = isNew ? {} : data.sounds[editing];
    const when = $("f-when").value;
    const id = old.id || uniqueId(`${slug(title)}${when ? "-" + when.slice(0, 10) : ""}`, editing);
    const r = {
      id, title,
      type: $("f-type").value.trim(), place: $("f-place").value.trim(),
      recorded: when, duration: old.duration || 0,
      note: $("f-note").value.replace(/\r/g, "").trim(),
      audio: old.audio || "", disc: old.disc || "",
      print: $("f-silver").checked ? "silver" : "full",
    };
    if (audioFile) {
      const ext = (audioFile.name.match(/\.[a-z0-9]+$/i) || [".m4a"])[0].toLowerCase();
      const name = `${id}${old.audio && !old.audio.endsWith(ext) ? "" : ""}${ext}`;
      const path = `${AUDIO_DIR}/${name}`;
      pending.set(path, { file: audioFile, size: audioFile.size });
      r.audio = name;
      if (audioDur) r.duration = audioDur;
    }
    if (pic && discChanged) {
      const c = cropBox(1024);
      const blob = await new Promise((res) => c.toBlob(res, "image/jpeg", 0.88));
      const path = `${DISC_DIR}/${id}-${Date.now().toString(36)}.jpg`;
      pending.set(path, { file: blob, size: blob.size });
      previews.set(path, URL.createObjectURL(blob));
      r.disc = path;
    } else if (discCleared) r.disc = "";
    if (isNew) data.sounds.unshift(r); else data.sounds[editing] = r;
    resetForm();
    draw();
    sizeCheck();
    status("form-status", isNew ? "Added. Save to put it on the site." : "Updated. Save to put it on the site.");
  });

  // ---------- saving: one commit, merged with anything saved since you opened the page ----------
  async function save() {
    $("save").disabled = true;
    status("save-status", "Saving…");
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const ref = await gh(`/git/ref/heads/${BRANCH}`);
        const head = await gh(`/git/commits/${ref.object.sha}`);
        const remote = await remoteData();
        const base = JSON.parse(original), mine = data.sounds;
        const byId = (L) => new Map(L.map((r) => [r.id, r]));
        const B = byId(base), M = byId(mine), R = byId(remote.sounds);
        const touched = (r) => !B.has(r.id) || JSON.stringify(B.get(r.id)) !== JSON.stringify(r);
        const merged = [
          ...remote.sounds.filter((r) => !B.has(r.id) && !M.has(r.id)),                 // added by someone else
          ...mine.map((r) => (touched(r) ? r : R.get(r.id))).filter(Boolean),            // ours, or their newer copy
        ];
        // files no longer used by anything
        const used = new Set(merged.flatMap((r) => [r.audio && `${AUDIO_DIR}/${r.audio}`, r.disc]).filter(Boolean));
        const before = [...base, ...remote.sounds].flatMap((r) => [r.audio && `${AUDIO_DIR}/${r.audio}`, r.disc]).filter(Boolean);
        const tree = [];
        let n = 0;
        for (const [path, p] of pending) {
          if (!used.has(path)) continue;
          n++;
          status("save-status", `Uploading ${n} of ${[...pending.keys()].filter((k) => used.has(k)).length} (${mb(p.size)})…`);
          if (!p.sha) p.sha = (await gh("/git/blobs", { method: "POST", body: JSON.stringify({ content: await toB64(p.file), encoding: "base64" }) })).sha;
          tree.push({ path, mode: "100644", type: "blob", sha: p.sha });
        }
        for (const path of new Set(before)) if (!used.has(path) && !pending.has(path) && /^sounds\/(audio|discs)\//.test(path)) tree.push({ path, mode: "100644", type: "blob", sha: null });
        tree.push({ path: DATA, mode: "100644", type: "blob", content: JSON.stringify({ audioBase: remote.audioBase, sounds: merged }, null, 2) + "\n" });
        status("save-status", "Committing…");
        const newTree = await gh("/git/trees", { method: "POST", body: JSON.stringify({ base_tree: head.tree.sha, tree }) });
        const commit = await gh("/git/commits", { method: "POST", body: JSON.stringify({ message: "Update sounds from the editor", tree: newTree.sha, parents: [head.sha] }) });
        try {
          await gh(`/git/refs/heads/${BRANCH}`, { method: "PATCH", body: JSON.stringify({ sha: commit.sha, force: false }) });
        } catch (e) {
          if (/^422/.test(e.message) && attempt < 2) continue;    // someone saved at the same moment: merge again
          throw e;
        }
        pending.clear();
        data.sounds = merged;
        original = JSON.stringify(merged);
        draw();
        sizeCheck();
        status("save-status", "Saved. The page will show it in about a minute.");
        return;
      }
    } catch (e) {
      // a deleted file that was already gone makes the tree call fail; reload and try again
      status("save-status", `Save failed: ${e.message}`, true);
      $("save").disabled = false;
    }
  }

  $("save").addEventListener("click", save);
  $("unlock").addEventListener("click", () => unlock($("key").value));
  $("key").addEventListener("keydown", (e) => { if (e.key === "Enter") unlock($("key").value); });
  $("forget").addEventListener("click", () => { store.clear(); location.reload(); });
  window.addEventListener("beforeunload", (e) => { if (!$("save").disabled) { e.preventDefault(); e.returnValue = ""; } });

  const saved = store.get();
  if (saved) { $("key").value = saved; unlock(saved); }
})();
