// Editor for /sounds. The passkey is a GitHub fine-grained token limited to
// this repository (Contents: read & write), kept in this browser only and sent
// nowhere but api.github.com. Each person can have their own.
//
// Every action (upload, edit, remove) is one commit to main, applied to the
// latest data/sounds.json, so two people editing at once don't undo each other.
// Audio is uploaded byte for byte; spectrograms are made by ffmpeg in the deploy.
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
  const fromB64 = (b) => decodeURIComponent(escape(atob(b.replace(/\n/g, ""))));
  const toB64 = (blob) => new Promise((r, j) => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(",")[1]); fr.onerror = () => j(new Error("couldn't read the file")); fr.readAsDataURL(blob); });

  let token = "", list = [], busy = false, editing = null;
  const previews = new Map();
  const store = {
    get() { try { return localStorage.getItem(KEY_STORE) || ""; } catch (e) { return ""; } },
    set(v) { try { localStorage.setItem(KEY_STORE, v); } catch (e) {} },
    clear() { try { localStorage.removeItem(KEY_STORE); } catch (e) {} },
  };
  const status = (id, text, bad) => { const el = $(id); el.textContent = text; el.classList.toggle("bad", !!bad); };

  // ---------- GitHub ----------
  function friendly(code, msg) {
    if (code === 401) return "The passkey didn't work. Check it was copied in full, or make a new one.";
    if (code === 403 || code === 404) return "This passkey can only read, not save. On GitHub, edit the token: Repository access must include geosubash, and under Permissions set Contents to Read and write. Then paste it again.";
    if (code === 413) return "The file is too big to upload.";
    if (!code) return "No connection. Check the internet and try again.";
    return `GitHub said: ${msg || code}`;
  }
  // XHR rather than fetch, so big uploads can show progress
  function gh(path, { method = "GET", body, progress } = {}) {
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open(method, path.startsWith("http") ? path : `${API}${path}`);
      x.setRequestHeader("Accept", "application/vnd.github+json");
      x.setRequestHeader("Authorization", `Bearer ${token}`);
      x.setRequestHeader("X-GitHub-Api-Version", "2022-11-28");
      if (body) x.setRequestHeader("Content-Type", "application/json");
      if (progress && x.upload) x.upload.onprogress = (e) => e.lengthComputable && progress(e.loaded / e.total);
      x.onload = () => {
        let d = null; try { d = x.responseText ? JSON.parse(x.responseText) : null; } catch (e) {}
        if (x.status >= 200 && x.status < 300) resolve(d);
        else { const err = new Error(friendly(x.status, d && d.message)); err.code = x.status; reject(err); }
      };
      x.onerror = () => { const err = new Error(friendly(0)); err.code = 0; reject(err); };
      x.send(body ? JSON.stringify(body) : null);
    });
  }

  async function readData() {
    try {
      const f = await gh(`/contents/${DATA}?ref=${BRANCH}&t=${Date.now()}`);
      const d = JSON.parse(fromB64(f.content));
      return { audioBase: d.audioBase || "/sounds/audio/", sounds: Array.isArray(d.sounds) ? d.sounds : [] };
    } catch (e) {
      if (e.code === 404) return { audioBase: "/sounds/audio/", sounds: [] };
      throw e;
    }
  }

  // One commit: upload `files` ({path, blob}), apply `change` to the latest list,
  // delete files no longer used by any recording.
  async function commit(message, files, change) {
    const shas = new Map();
    let i = 0;
    for (const f of files) {
      i++;
      const label = files.length > 1 ? ` ${i} of ${files.length}` : "";
      setBar(0, `Uploading${label}…`);
      const b64 = await toB64(f.blob);
      const blob = await gh("/git/blobs", { method: "POST", body: { content: b64, encoding: "base64" }, progress: (k) => setBar(k, `Uploading${label}… ${Math.round(k * 100)}%`) });
      shas.set(f.path, blob.sha);
    }
    setBar(1, "Saving…");
    for (let attempt = 0; attempt < 3; attempt++) {
      const ref = await gh(`/git/ref/heads/${BRANCH}?t=${Date.now()}`);
      const head = await gh(`/git/commits/${ref.object.sha}`);
      const tree = await gh(`/git/trees/${head.tree.sha}?recursive=1`);
      const have = new Set(tree.tree.filter((n) => n.type === "blob").map((n) => n.path));
      const data = await readData();
      const sounds = change(data.sounds.slice());
      const used = new Set(sounds.flatMap((r) => [r.audio && `${AUDIO_DIR}/${r.audio}`, r.disc]).filter(Boolean));
      const entries = [];
      for (const [path, sha] of shas) entries.push({ path, mode: "100644", type: "blob", sha });
      for (const p of have) if (/^sounds\/(audio|discs)\/[^/]+$/.test(p) && !/\.gitkeep$/.test(p) && !used.has(p) && !shas.has(p))
        entries.push({ path: p, mode: "100644", type: "blob", sha: null });
      entries.push({ path: DATA, mode: "100644", type: "blob", content: JSON.stringify({ audioBase: data.audioBase, sounds }, null, 2) + "\n" });
      const newTree = await gh("/git/trees", { method: "POST", body: { base_tree: head.tree.sha, tree: entries } });
      const c = await gh("/git/commits", { method: "POST", body: { message, tree: newTree.sha, parents: [head.sha] } });
      try {
        await gh(`/git/refs/heads/${BRANCH}`, { method: "PATCH", body: { sha: c.sha, force: false } });
      } catch (e) {
        if (e.code === 422 && attempt < 2) continue;   // someone saved at the same moment: try again on top of theirs
        throw e;
      }
      list = sounds;
      draw();
      sizeCheck(tree.tree, files);
      return;
    }
  }

  // ---------- sign in ----------
  async function unlock(t) {
    token = t.trim();
    if (!token) { status("key-status", "Paste the passkey first.", true); return; }
    status("key-status", "Opening…");
    try {
      const repo = await gh("");
      if (repo && repo.permissions && repo.permissions.push === false) throw new Error(friendly(403));
      // check the passkey can really write, here rather than at the first upload
      // (a tiny unattached blob; it changes nothing on the site)
      await gh("/git/blobs", { method: "POST", body: { content: "check", encoding: "utf-8" } });
      list = (await readData()).sounds;
      store.set(token);
      $("key-box").hidden = true;
      $("forget").hidden = false;
      $("editor").hidden = false;
      draw();
      sizeCheck();
    } catch (e) {
      token = "";
      status("key-status", e.message, true);
    }
  }

  async function sizeCheck(nodes, extra = []) {
    try {
      if (!nodes) {
        const ref = await gh(`/git/ref/heads/${BRANCH}`);
        const head = await gh(`/git/commits/${ref.object.sha}`);
        nodes = (await gh(`/git/trees/${head.tree.sha}?recursive=1`)).tree;
      }
      let all = 0; for (const n of nodes) if (n.type === "blob") all += n.size || 0;
      for (const f of extra) all += f.blob.size;
      const el = $("size");
      el.textContent = all > WARN_AT
        ? `The site is ${mb(all)} of the 1 GB GitHub allows. Time to move audio to other storage.`
        : `${mb(all)} of 1 GB used.`;
      el.classList.toggle("warn", all > WARN_AT);
    } catch (e) { /* not essential */ }
  }

  // ---------- list ----------
  const src = (p) => (!p ? "" : previews.get(p) || `../${p}`);
  function draw() {
    $("list").innerHTML = list.map((r, i) => `
      <li>
        <span class="disc" ${r.disc ? `style="--art:url('${esc(src(r.disc))}')"` : ""}></span>
        <span class="t"><b>${esc(r.title || "Untitled")}</b><span>${esc([r.type, r.place, r.duration ? clock(r.duration) : ""].filter(Boolean).join(" · "))}</span></span>
        <span class="acts">
          <button type="button" data-act="edit" data-i="${i}">Edit</button>
          <button type="button" data-act="del" data-i="${i}">Remove</button>
        </span>
      </li>`).join("") || `<li class="empty">Nothing yet.</li>`;
    $("types").innerHTML = [...new Set(["Ambience", "Voice", "Music", ...list.map((r) => r.type).filter(Boolean)])].map((t) => `<option value="${esc(t)}">`).join("");
  }
  $("list").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-act]");
    if (!b || busy) return;
    const r = list[+b.dataset.i];
    if (b.dataset.act === "edit") return startEdit(r);
    if (!confirm(`Remove “${r.title || "Untitled"}” from the page?`)) return;
    await run(`Remove ${r.title || r.id}`, [], (L) => L.filter((x) => x.id !== r.id), "Removed.");
    if (editing && editing.id === r.id) resetForm();
  });

  // ---------- form ----------
  let audioFile = null, audioDur = 0;
  function readDuration(file) {
    return new Promise((done) => {
      const a = new Audio(), u = URL.createObjectURL(file);
      const end = (d) => { URL.revokeObjectURL(u); done(d); };
      a.preload = "metadata";
      a.onloadedmetadata = () => end(isFinite(a.duration) ? Math.round(a.duration) : 0);
      a.onerror = () => end(0);
      setTimeout(() => end(0), 8000);
      a.src = u;
    });
  }
  $("f-audio").addEventListener("change", async () => {
    audioFile = $("f-audio").files[0] || null; audioDur = 0;
    $("pick-name").textContent = audioFile ? audioFile.name : "No file chosen";
    $("pick").classList.toggle("has", !!audioFile);
    status("form-status", "");
    if (!audioFile) return;
    if (audioFile.size > MAX_FILE) { status("form-status", `This file is ${mb(audioFile.size)}. GitHub takes up to about 90 MB.`, true); return; }
    audioDur = await readDuration(audioFile);
    if (!$("f-when").value && audioFile.lastModified) {
      const d = new Date(audioFile.lastModified - new Date().getTimezoneOffset() * 60000);
      $("f-when").value = d.toISOString().slice(0, 16);
    }
  });

  // disc picture: any size, cropped to the circle shown
  const cc = $("crop-c"), cx = cc.getContext("2d");
  let pic = null, zoom = 1, px = 0.5, py = 0.5, discChanged = false, discCleared = false;
  function srcBox() {
    const s = Math.min(pic.width, pic.height) / zoom;
    return [Math.max(0, Math.min(pic.width - s, px * pic.width - s / 2)), Math.max(0, Math.min(pic.height - s, py * pic.height - s / 2)), s];
  }
  function drawCrop() {
    const W = cc.width;
    cx.fillStyle = "#2a2926"; cx.fillRect(0, 0, W, W);
    if (pic) { const [sx, sy, s] = srcBox(); cx.drawImage(pic, sx, sy, s, s, 0, 0, W, W); }
    cx.fillStyle = "rgba(29,28,26,.72)";
    cx.beginPath(); cx.rect(0, 0, W, W); cx.arc(W / 2, W / 2, W / 2, 0, Math.PI * 2, true); cx.fill("evenodd");
    cx.beginPath(); cx.arc(W / 2, W / 2, W / 2 * 0.385, 0, Math.PI * 2); cx.fill();
  }
  function setPic(img) { pic = img; zoom = 1; px = py = 0.5; $("zoom").value = 1; $("crop").hidden = false; drawCrop(); }
  $("f-disc").addEventListener("change", async () => {
    const f = $("f-disc").files[0];
    if (!f) return;
    const img = new Image();
    img.onload = () => { setPic(img); discChanged = true; discCleared = false; };
    img.onerror = () => status("form-status", "That picture couldn't be opened. Try a JPG or PNG.", true);
    img.src = URL.createObjectURL(f);
  });
  $("zoom").addEventListener("input", () => { zoom = +$("zoom").value; discChanged = true; drawCrop(); });
  let drag = null;
  cc.addEventListener("pointerdown", (e) => { if (!pic) return; drag = { x: e.clientX, y: e.clientY, px, py }; cc.setPointerCapture(e.pointerId); });
  cc.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const r = cc.getBoundingClientRect(), s = Math.min(pic.width, pic.height) / zoom;
    const hx = s / pic.width / 2, hy = s / pic.height / 2;
    px = Math.max(hx, Math.min(1 - hx, drag.px - (e.clientX - drag.x) / r.width * s / pic.width));
    py = Math.max(hy, Math.min(1 - hy, drag.py - (e.clientY - drag.y) / r.height * s / pic.height));
    discChanged = true; drawCrop();
  });
  cc.addEventListener("pointerup", () => { drag = null; });
  $("crop-clear").addEventListener("click", () => { pic = null; discChanged = false; discCleared = true; $("f-disc").value = ""; $("crop").hidden = true; });

  function resetForm() {
    editing = null; audioFile = null; audioDur = 0; pic = null; discChanged = discCleared = false;
    $("form").reset(); $("crop").hidden = true; $("more").open = false;
    $("pick-name").textContent = "No file chosen"; $("pick").classList.remove("has");
    $("form-title").textContent = "New recording"; $("f-submit").textContent = "Upload"; $("f-cancel").hidden = true;
    $("pick").querySelector(".pick-btn").textContent = "Choose audio";
  }
  function startEdit(r) {
    resetForm();
    editing = r;
    $("f-title").value = r.title || ""; $("f-type").value = r.type || ""; $("f-place").value = r.place || "";
    $("f-when").value = (r.recorded || "").slice(0, 16); $("f-note").value = r.note || "";
    $("more").open = !!(r.type || r.place || r.recorded || r.note);
    $("pick-name").textContent = "Keeping the current audio";
    $("pick").querySelector(".pick-btn").textContent = "Replace audio";
    if (r.disc) { const img = new Image(); img.onload = () => setPic(img); img.src = src(r.disc); }
    $("form-title").textContent = "Edit recording"; $("f-submit").textContent = "Save changes"; $("f-cancel").hidden = false;
    status("form-status", "");
    $("form").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  $("f-cancel").addEventListener("click", resetForm);

  function setBar(k, text) {
    $("bar").hidden = false;
    $("bar").firstElementChild.style.width = `${Math.round(k * 100)}%`;
    if (text) status("form-status", text);
  }
  async function run(message, files, change, done) {
    busy = true;
    document.body.classList.add("busy");
    try {
      await commit(message, files, change);
      status("form-status", `${done} It shows on the page in about a minute.`);
      return true;
    } catch (e) {
      status("form-status", `Couldn't save. ${e.message}`, true);
      return false;
    } finally {
      busy = false;
      document.body.classList.remove("busy");
      $("bar").hidden = true;
    }
  }

  $("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (busy) return;
    const old = editing;
    if (!old && !audioFile) { status("form-status", "Choose an audio file first.", true); return; }
    if (audioFile && audioFile.size > MAX_FILE) { status("form-status", `This file is ${mb(audioFile.size)}. GitHub takes up to about 90 MB.`, true); return; }
    const title = $("f-title").value.trim() || (old && old.title) || (audioFile ? audioFile.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() : "") || "Untitled";
    const when = $("f-when").value;
    const id = old ? old.id : `${slug(title)}-${Date.now().toString(36)}`;
    const r = {
      id, title,
      type: $("f-type").value.trim(), place: $("f-place").value.trim(),
      recorded: when, duration: old ? old.duration || 0 : 0,
      note: $("f-note").value.replace(/\r/g, "").trim(),
      audio: old ? old.audio : "", disc: old ? old.disc : "",
      print: old ? old.print || "full" : "full",
    };
    const files = [];
    if (audioFile) {
      const ext = ((audioFile.name.match(/\.[a-z0-9]{2,5}$/i) || [""])[0] || ".m4a").toLowerCase();
      r.audio = `${id}${old ? "-" + Date.now().toString(36) : ""}${ext}`;
      r.duration = audioDur || r.duration;
      files.push({ path: `${AUDIO_DIR}/${r.audio}`, blob: audioFile });
    }
    if (pic && discChanged) {
      const c = document.createElement("canvas"); c.width = c.height = 1024;
      const [sx, sy, s] = srcBox();
      c.getContext("2d").drawImage(pic, sx, sy, s, s, 0, 0, 1024, 1024);
      const blob = await new Promise((res) => c.toBlob(res, "image/jpeg", 0.88));
      r.disc = `${DISC_DIR}/${id}-${Date.now().toString(36)}.jpg`;
      previews.set(r.disc, URL.createObjectURL(blob));
      files.push({ path: r.disc, blob });
    } else if (discCleared) r.disc = "";
    const ok = await run(
      old ? `Edit ${title}` : `Add ${title}`, files,
      (L) => (old ? L.map((x) => (x.id === id ? r : x)) : [r, ...L]),
      old ? "Saved." : "Uploaded.",
    );
    if (ok) { const msg = $("form-status").textContent; resetForm(); status("form-status", msg); }
  });

  $("unlock").addEventListener("click", () => unlock($("key").value));
  $("key").addEventListener("keydown", (e) => { if (e.key === "Enter") unlock($("key").value); });
  $("forget").addEventListener("click", () => { store.clear(); location.reload(); });
  window.addEventListener("beforeunload", (e) => { if (busy) { e.preventDefault(); e.returnValue = ""; } });

  // A sign-in link (sounds/admin.html#key=...) saves the passkey once and
  // removes it from the address bar, so nobody has to type or paste anything.
  const m = location.hash.match(/key=([^&]+)/);
  if (m) { store.set(decodeURIComponent(m[1])); history.replaceState(null, "", location.pathname); }
  const saved = store.get();
  if (saved) { $("key").value = saved; unlock(saved); }
})();
