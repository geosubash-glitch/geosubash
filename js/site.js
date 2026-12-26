(() => {
  const site = window.SITE;
  const projects = window.PROJECTS;
  const ongoing = window.ONGOING || [];
  const view = document.getElementById("view");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // TV browsers (LG webOS) run an old Chrome engine without flex gap: css/site.css swaps in margins
  const probe = document.createElement("div");
  probe.style.cssText = "display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden";
  probe.append(document.createElement("div"), document.createElement("div"));
  document.body.append(probe);
  if (probe.scrollHeight !== 1) document.documentElement.classList.add("no-flexgap");
  probe.remove();
  // TVs have slow processors: keep the motion, drop the costly blur and moving grain
  const lite = /Web0S|webOS|SMART-TV|SmartTV|Tizen|NetCast|HbbTV/i.test(navigator.userAgent);
  if (lite) document.documentElement.classList.add("lite");

  // where to centre each cover when it is cropped to a tall frame on the home strip,
  const FOCUS = { "patient-transfers": 46, anchor: 50, rebrush: 36, lapcare: 50, "audio-deck": 45, "creta-cmf": 76 };
  // and how far down to centre it in the wide banner on its project page
  const HERO_Y = { anchor: 20, daybook: 40 };
  // covers shown whole (never cropped or zoomed), on a matching background colour
  const FIT = {};
  // covers that fill the card but without the extra zoom and drift (keeps them sharp)
  const STILL = new Set(["rebrush"]);
  const fitStyle = (slug) => (FIT[slug] ? `object-fit:contain;background:${FIT[slug]}` : "");

  const main = projects.filter((p) => !p.other);
  const others = projects.filter((p) => p.other);

  // brand marks from Simple Icons (CC0)
  const ICONS = {
      "behance": "M16.969 16.927a2.561 2.561 0 0 0 1.901.677 2.501 2.501 0 0 0 1.531-.475c.362-.235.636-.584.779-.99h2.585a5.091 5.091 0 0 1-1.9 2.896 5.292 5.292 0 0 1-3.091.88 5.839 5.839 0 0 1-2.284-.433 4.871 4.871 0 0 1-1.723-1.211 5.657 5.657 0 0 1-1.08-1.874 7.057 7.057 0 0 1-.383-2.393c-.005-.8.129-1.595.396-2.349a5.313 5.313 0 0 1 5.088-3.604 4.87 4.87 0 0 1 2.376.563c.661.362 1.231.87 1.668 1.485a6.2 6.2 0 0 1 .943 2.133c.194.821.263 1.666.205 2.508h-7.699c-.063.79.184 1.574.688 2.187ZM6.947 4.084a8.065 8.065 0 0 1 1.928.198 4.29 4.29 0 0 1 1.49.638c.418.303.748.711.958 1.182.241.579.357 1.203.341 1.83a3.506 3.506 0 0 1-.506 1.961 3.726 3.726 0 0 1-1.503 1.287 3.588 3.588 0 0 1 2.027 1.437c.464.747.697 1.615.67 2.494a4.593 4.593 0 0 1-.423 2.032 3.945 3.945 0 0 1-1.163 1.413 5.114 5.114 0 0 1-1.683.807 7.135 7.135 0 0 1-1.928.259H0V4.084h6.947Zm-.235 12.9c.308.004.616-.029.916-.099a2.18 2.18 0 0 0 .766-.332c.228-.158.411-.371.534-.619.142-.317.208-.663.191-1.009a2.08 2.08 0 0 0-.642-1.715 2.618 2.618 0 0 0-1.696-.505h-3.54v4.279h3.471Zm13.635-5.967a2.13 2.13 0 0 0-1.654-.619 2.336 2.336 0 0 0-1.163.259 2.474 2.474 0 0 0-.738.62 2.359 2.359 0 0 0-.396.792c-.074.239-.12.485-.137.734h4.769a3.239 3.239 0 0 0-.679-1.785l-.002-.001Zm-13.813-.648a2.254 2.254 0 0 0 1.423-.433c.399-.355.607-.88.56-1.413a1.916 1.916 0 0 0-.178-.891 1.298 1.298 0 0 0-.495-.533 1.851 1.851 0 0 0-.711-.274 3.966 3.966 0 0 0-.835-.073H3.241v3.631h3.293v-.014ZM21.62 5.122h-5.976v1.527h5.976V5.122Z",
      "linkedin": "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z",
      "instagram": "M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077",
      "figma": "M15.852 8.981h-4.588V0h4.588c2.476 0 4.49 2.014 4.49 4.49s-2.014 4.491-4.49 4.491zM12.735 7.51h3.117c1.665 0 3.019-1.355 3.019-3.019s-1.355-3.019-3.019-3.019h-3.117V7.51zm0 1.471H8.148c-2.476 0-4.49-2.014-4.49-4.49S5.672 0 8.148 0h4.588v8.981zm-4.587-7.51c-1.665 0-3.019 1.355-3.019 3.019s1.354 3.02 3.019 3.02h3.117V1.471H8.148zm4.587 15.019H8.148c-2.476 0-4.49-2.014-4.49-4.49s2.014-4.49 4.49-4.49h4.588v8.98zM8.148 8.981c-1.665 0-3.019 1.355-3.019 3.019s1.355 3.019 3.019 3.019h3.117V8.981H8.148zM8.172 24c-2.489 0-4.515-2.014-4.515-4.49s2.014-4.49 4.49-4.49h4.588v4.441c0 2.503-2.047 4.539-4.563 4.539zm-.024-7.51a3.023 3.023 0 0 0-3.019 3.019c0 1.665 1.365 3.019 3.044 3.019 1.705 0 3.093-1.376 3.093-3.068v-2.97H8.148zm7.704 0h-.098c-2.476 0-4.49-2.014-4.49-4.49s2.014-4.49 4.49-4.49h.098c2.476 0 4.49 2.014 4.49 4.49s-2.014 4.49-4.49 4.49zm-.097-7.509c-1.665 0-3.019 1.355-3.019 3.019s1.355 3.019 3.019 3.019h.098c1.665 0 3.019-1.355 3.019-3.019s-1.355-3.019-3.019-3.019h-.098z",
      // a plain globe for any other website (drawn here, not from an icon set)
      "web": "M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21zm7.9 9.75h-3.7a16.4 16.4 0 0 0-1.6-6.9 9 9 0 0 1 5.3 6.9zM12 3.1c1 1.2 2.5 3.9 2.7 8.15H9.3C9.5 7 11 4.3 12 3.1zM9.4 4.35a16.4 16.4 0 0 0-1.6 6.9H4.1a9 9 0 0 1 5.3-6.9zM4.1 12.75h3.7a16.4 16.4 0 0 0 1.6 6.9 9 9 0 0 1-5.3-6.9zM12 20.9c-1-1.2-2.5-3.9-2.7-8.15h5.4c-.2 4.25-1.7 6.95-2.7 8.15zm2.6-1.25a16.4 16.4 0 0 0 1.6-6.9h3.7a9 9 0 0 1-5.3 6.9z",
      "github": "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"
  };

  // ---- helpers ----

  const esc = (s = "") =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const asset = (path) => path || "";
  const list = (v) => [].concat(v || []).filter(Boolean);
  const paragraphs = (text) => list(text).map((t) => `<p>${esc(t)}</p>`).join("");
  const external = (url) => (/^https?:/.test(url) ? ' target="_blank" rel="noopener"' : "");
  const image = (src, alt = "", { lazy = true, w, h, style = "" } = {}) =>
    src ? `<img src="${esc(asset(src))}" alt="${esc(alt)}"${w && h ? ` width="${w}" height="${h}"` : ""}${style ? ` style="${style}"` : ""}${lazy ? ' loading="lazy"' : ' fetchpriority="high"'} referrerpolicy="no-referrer">` : "";
  const LINK_NAMES = { linkedin: "LinkedIn", github: "GitHub", behance: "Behance", instagram: "Instagram" };
  const linkName = (key) => LINK_NAMES[key] || key[0].toUpperCase() + key.slice(1);
  // a project link: the mark of the place it goes (GitHub, Figma, Behance, or a globe) and what it is for
  const linkIcon = (url) => (/github\.com/.test(url) ? "github" : /figma\.com/.test(url) ? "figma" : /behance\.net/.test(url) ? "behance" : "web");
  const linkWithIcon = (label, url) =>
    `<a class="plink" href="${esc(url)}"${external(url)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[linkIcon(url)]}"/></svg><span>${esc(linkName(label))}</span></a>`;
  // no "Save image" menu on project pictures and clips
  document.addEventListener("contextmenu", (e) => { if (e.target.closest("img, video")) e.preventDefault(); });
  document.addEventListener("dragstart", (e) => { if (e.target.closest("img, video")) e.preventDefault(); });

  // share/<slug>/ is a small page with the project's picture for link previews (WhatsApp etc.)
  const shareLink = (slug) =>
    `<a class="plink" href="share/${esc(slug)}/" data-share><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 16a3 3 0 0 0-2.4 1.2l-6.7-3.4a3 3 0 0 0 0-1.6l6.7-3.4A3 3 0 1 0 15 7l-6.7 3.4a3 3 0 1 0 0 3.2L15 17a3 3 0 1 0 3-1z"/></svg><span>Share</span></a>`;
  document.addEventListener("click", async (e) => {
    const a = e.target.closest("a[data-share]");
    if (!a) return;
    e.preventDefault();
    const url = a.href;
    try {
      if (navigator.share) return await navigator.share({ title: document.title, url });
      await navigator.clipboard.writeText(url);
      a.querySelector("span").textContent = "Link copied";
      setTimeout(() => (a.querySelector("span").textContent = "Share"), 2000);
    } catch {}
  });
  const lines = (...rows) => rows.filter(Boolean).map(esc).join("<br>");
  // outlined tags under a project's summary
  const chips = (tags, category) => {
    const all = list(tags).length ? list(tags) : list(category);
    return all.length ? `<ul class="chips">${all.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : "";
  };

  // ---- pages ----

  // the first sentence of a summary, for the short note beside a card in focus
  const firstSentence = (text) => (list(text)[0] || "").match(/^.*?[.!?](\s|$)/)?.[0].trim() || list(text)[0] || "";

  function homePage() {
    // finished projects, then work in progress (which opens its own research page)
    const items = [...main, ...ongoing.map((o) => ({ ...o, href: `#/now/${o.slug}`, category: o.status || "In progress" }))];
    const count = items.length;
    const tiles = items.map((p, i) => `
      <a class="tile${FIT[p.slug] || STILL.has(p.slug) ? " fit" : ""}" href="${p.href || `#/work/${p.slug}`}" data-slug="${p.slug}">
        <span class="label"><span class="n">${String(i + 1).padStart(2, "0")}</span><span>${esc(p.title)}</span></span>
        <span class="frame"${FIT[p.slug] ? ` style="background:${FIT[p.slug]}"` : ""}><span class="pan">${image(p.cover, p.title, { lazy: false, w: 1600, h: 900, style: FIT[p.slug] ? fitStyle(p.slug) : `object-position:${FOCUS[p.slug] ?? 50}% 50%` })}</span></span>
        <span class="info" aria-hidden="true">
          <span class="info-sub">${esc(p.title)}</span>
          <span class="info-text">${esc(p.subtitle || firstSentence(p.summary))}</span>
          <span class="info-meta label">${esc([p.course || p.category, p.year].filter(Boolean).join(", "))}</span>
        </span>
      </a>`);

    return {
      home: true,
      html: `
        <div class="strip" id="strip"><div class="track" id="track">${tiles.join("")}</div></div>
        <div class="home-foot">
          <a id="cta-home" href="mailto:${esc(site.email)}">Get in touch</a>
          <span><span id="pos">01</span><span class="of">/${String(count).padStart(2, "0")}</span></span>
        </div>`,
    };
  }

  function otherPage() {
    const items = [
      ...others.map((p) => ({ href: `#/work/${p.slug}`, title: p.title, sub: p.subtitle, meta: [p.category, p.year].filter(Boolean).join(", "), cover: p.cover, style: fitStyle(p.slug) })),
    ];
    const cards = items.map((it, i) => `
      <a class="card" href="${it.href}">
        <span class="card-img">${it.cover ? image(it.cover, it.title, { w: 1600, h: 900, style: it.style || "" }) : `<span class="card-empty label">${it.live ? '<span class="dot" aria-hidden="true"></span>' : ""}${esc(it.meta)}</span>`}</span>
        <span class="label"><span class="n">${String(i + 1).padStart(2, "0")}</span>${esc(it.title)}</span>
        <span class="card-sub">${esc(it.sub)}</span>
      </a>`).join("");
    return {
      title: "Archive",
      html: `
        <section class="hero grid"><h1 class="title lines">Archive</h1></section>
        <section class="cards grid">${cards}</section>`,
    };
  }

  function projectPage(slug) {
    const i = projects.findIndex((p) => p.slug === slug);
    if (i < 0) return notFoundPage();
    const p = projects[i];
    const group = p.other ? others : main;
    const next = group[(group.indexOf(p) + 1) % group.length];
    const links = Object.entries(p.links || {}).filter(([, url]) => url);
    // only what helps: who guided it, for which course, when, and where to see more
    const facts = [
      p.guide && esc(`Guided by ${p.guide}`),
      p.course && esc(p.course),
      p.year && esc(p.year),
      ...links.map(([k, url]) => linkWithIcon(k, url)),
      shareLink(p.slug),
    ].filter(Boolean);

    return {
      title: p.title,
      html: `
        <section class="hero case grid">
          <figure class="hero-img">${image(p.cover, p.title, { lazy: false, w: 1600, h: 900, style: `object-position:50% ${HERO_Y[p.slug] ?? 50}%` })}</figure>
          <h1 class="title lines">${esc(p.title).replace(/-/g, "\u2011")}</h1>
          <div class="intro">${paragraphs(p.summary)}</div>
          <div class="facts">${facts.join("<br>")}</div>
          ${chips(p.tags, p.category)}
        </section>
        <section class="body grid">
          ${p.quote ? `<figure class="quote"><blockquote>“${esc(p.quote.text)}”</blockquote><figcaption class="label">${esc(p.quote.by)}</figcaption></figure>` : ""}
          ${p.slides.length ? `<div class="boards">${boards(p)}</div>` : ""}
          ${p.story ? chapters(p) : ""}
        </section>
        <nav class="ends">
          <a class="back label" href="${p.other ? "#/other" : "#/"}">Back</a>
          <a class="next to" href="#/work/${next.slug}"><span class="label">Next project</span><span class="title">${esc(next.title)}</span></a>
        </nav>`,
    };
  }

  // the case-study board: image pieces stacked seamlessly, screen recordings as silent loops,
  // and an optional short note before a part (p.notes, keyed by the uploaded part number)
  function boards(p) {
    const noted = new Set();
    // clips placed in the story (block.clip) are shown there, not in the board
    const inStory = new Set((p.story || []).filter((b) => b.clip != null).map((b) => b.clip));
    return p.slides.map((s, k) => {
      if (inStory.has(k)) return "";
      const note = p.notes && p.notes[s.part] && !noted.has(s.part) ? p.notes[s.part] : null;
      if (note) noted.add(s.part);
      const head = note ? `<div class="board-note"><p class="label">${esc(note.label)}</p><p class="text">${esc(note.text)}</p></div>` : "";
      const media = s.video && s.audio
        ? `<video class="pitch" width="${s.w}" height="${s.h}" controls controlslist="nodownload" playsinline preload="metadata" aria-label="${esc(p.title)} video">${s.webm ? `<source src="${esc(asset(s.webm))}" type="video/webm">` : ""}<source src="${esc(asset(s.src))}" type="video/mp4"></video>`
        : s.video
        ? `<video data-src="${esc(asset(s.src))}"${s.webm ? ` data-webm="${esc(asset(s.webm))}"` : ""} width="${s.w}" height="${s.h}" muted loop playsinline preload="none" aria-label="${esc(note ? note.label : p.title)} screen recording"></video>`
        : `<img src="${esc(asset(s.src))}" width="${s.w}" height="${s.h}" alt="${esc(p.title)} case study, part ${k + 1}" loading="lazy">`;
      return head + media;
    }).join("");
  }

  // clips load and play only while on screen
  const clipWatch = "IntersectionObserver" in window ? new IntersectionObserver((entries) => entries.forEach(({ target: v, isIntersecting }) => {
    if (isIntersecting) {
      if (!v.src) v.src = v.dataset.webm && v.canPlayType("video/webm") ? v.dataset.webm : v.dataset.src;
      v.play().catch(() => {});
    } else v.pause();
  }), { rootMargin: "200px 0px" }) : null;
  const watchClips = () => view.querySelectorAll("video[data-src]").forEach((v) => {
    if (clipWatch && !reducedMotion) clipWatch.observe(v);
    else { v.src = v.dataset.src; v.controls = true; }
  });

  function chapters(p) {
    const pic = (k) => p.gallery[k];
    return p.story.map((block) => {
      if (block.images) {
        const figs = block.images.map(pic).filter(Boolean)
          .map((g) => `<figure style="flex:${(g.w / g.h).toFixed(3)}">${image(g.src, p.title, { w: g.w, h: g.h })}</figure>`).join("");
        return `<div class="pics">${figs}</div>${block.caption ? `<p class="caption label">${esc(block.caption)}</p>` : ""}`;
      }
      const clip = block.clip != null && p.slides[block.clip];
      const g = block.image != null && pic(block.image);
      const rows = (block.list || []).map(([k, v]) => `${k}: ${v}`).join("\n");
      return `
        <div class="chapter">
          <p class="label">${esc(block.label || "")}</p>
          <div class="text">${paragraphs(block.text)}</div>
          ${rows ? `<pre>${esc(rows)}</pre>` : ""}
          ${clip ? `<figure><video data-src="${esc(asset(clip.src))}"${clip.webm ? ` data-webm="${esc(asset(clip.webm))}"` : ""} width="${clip.w}" height="${clip.h}" muted loop playsinline preload="none" aria-label="${esc(block.caption || p.title)}"></video>${block.caption ? `<figcaption class="caption label">${esc(block.caption)}</figcaption>` : ""}</figure>` : ""}
          ${g ? `<figure>${image(g.src, block.caption || p.title, { w: g.w, h: g.h })}${block.caption ? `<figcaption class="caption label">${esc(block.caption)}</figcaption>` : ""}</figure>` : ""}
        </div>`;
    }).join("");
  }

  const figmaEmbed = (url) =>
    `https://embed.figma.com/${url.replace(/^https:\/\/(www\.)?figma\.com\//, "")}${url.includes("?") ? "&" : "?"}embed-host=share`;

  function ongoingPage(slug) {
    const o = ongoing.find((x) => x.slug === slug);
    if (!o) return notFoundPage();
    return {
      title: o.title,
      html: `
        <section class="hero case grid">
          ${o.cover ? `<figure class="hero-img">${image(o.cover, o.title, { lazy: false, w: 1600, h: 900 })}</figure>` : ""}
          <h1 class="title lines">${esc(o.title)}</h1>
          <div class="intro">${paragraphs(o.summary)}</div>
          <div class="facts"><span class="dot" aria-hidden="true"></span>${esc(o.status || "In progress")}${o.course ? `<br>${esc(o.course)}` : ""}${o.year ? `<br>${esc(o.year)}` : ""}${o.board ? `<br>${linkWithIcon("Research board", o.board)}` : ""}<br>${shareLink(o.slug)}</div>
          ${chips(o.tags, o.category)}
        </section>
        ${o.board ? `<section class="body grid board"><iframe src="${esc(figmaEmbed(o.board))}" title="${esc(o.title)} research board" loading="lazy" allowfullscreen></iframe></section>` : ""}`,
    };
  }

  let shelf = { music: [], movies: [], photos: [] };
  const spotifyEmbed = (url) => {
    const m = String(url || "").match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|playlist|episode|artist)\/([A-Za-z0-9]+)/);
    return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=generator&theme=0` : "";
  };

  function aboutPage() {
    const row = (label, content) => content ? `<div class="row"><p class="label">${label}</p><div class="content">${content}</div></div>` : "";
    const certs = (site.certifications || []).map((c) =>
      `<li><a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.title)}</a>, ${esc(c.issuer)}</li>`).join("");
    const photos = shelf.photos.map((ph) => `<figure>${image(ph.src, ph.caption || `Photo by ${site.name}`)}</figure>`).join("");
    const music = shelf.music.map((m) => {
      const embed = spotifyEmbed(m.link);
      return embed
        ? `<div class="spot"><iframe src="${esc(embed)}" title="${esc(m.title || "Spotify track")}" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe></div>`
        : `<p><a href="${esc(m.link)}" target="_blank" rel="noopener">${esc(m.title || m.link)}</a></p>`;
    }).join("");
    const movies = shelf.movies.map((v) =>
      `<a href="${esc(v.link || "#")}" target="_blank" rel="noopener">${image(v.poster, v.title)}<span class="label">${esc(v.title)}</span></a>`).join("");

    return {
      title: "About",
      html: `
        <section class="hero grid">
          ${site.portrait ? `<figure class="portrait">${image(site.portrait, `Portrait of ${site.name}`, { lazy: false, w: 900, h: 1200 })}</figure>` : ""}
          <div class="about-text lines">${paragraphs(site.about)}</div>
          <h1 class="title lines">${esc(site.name)}</h1>
          <div class="meta label"><div>${lines(...site.location.split(/,\s*/))}</div><div>${lines(site.role, site.school)}</div></div>
        </section>
        <section class="rows grid">
          ${row("Resume", site.resume && `<p><a href="${esc(site.resume)}" target="_blank" rel="noopener">Download PDF</a></p>`)}
          ${row("Toolkit", `<p>${site.skills.map(esc).join(", ")}</p>`)}
          ${row("Certificates", certs && `<ul>${certs}</ul>`)}
          ${row("Photos", photos && `<div class="photos">${photos}</div>`)}
          ${row("Watching", movies && `<div class="movies">${movies}</div>`)}
        </section>`,
    };
  }

  fetch(`data/shelf.json?v=${Date.now()}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (!data) return;
      shelf = { music: data.music || [], movies: data.movies || [], photos: data.photos || [] };
      if (route().name === "about") show(route(), { animate: false, scroll: false });
    })
    .catch(() => {});

  const privacyPage = () => ({
    title: "Privacy & terms",
    html: `
      <section class="hero grid">
        <h1 class="title">Privacy &amp; terms</h1>
        <div class="plain">
          <p>This site has no cookies, ads or sign-up forms. It counts page visits with GoatCounter, which keeps no personal data and doesn't track you across sites.</p>
          <p>It's hosted on GitHub Pages, which keeps standard server logs. The music players come from Spotify, the research board from Figma, and movie posters from Apple and Wikipedia; each of those follows its own privacy policy when it loads.</p>
          <p>If you email me, I'll only use your address to reply.</p>
          <p>All projects, images and text here are my own work unless credited. Please ask before reusing them, and credit me if you share them.</p>
        </div>
      </section>`,
  });

  const notFoundPage = () => ({
    title: "Page not found",
    html: `<section class="hero grid"><h1 class="title">Not found</h1><p class="plain"><a href="#/">Back to the work</a></p></section>`,
  });

  // ---- routing ----

  function route() {
    const [section, slug] = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    let page;
    if (!section || (section === "work" && !slug)) page = { name: "work", ...homePage() };
    else if (section === "work") page = { name: projects.find((p) => p.slug === slug)?.other ? "other" : "work", ...projectPage(slug) };
    // a project that moved out of work-in-progress keeps its old #/now/ link working
    else if (section === "now" && slug && projects.some((p) => p.slug === slug)) page = { name: "work", ...projectPage(slug) };
    else if (section === "now" && slug) page = { name: "work", ...ongoingPage(slug) };
    else if (section === "other") page = { name: "other", ...otherPage() };
    else if (section === "about") page = { name: "about", ...aboutPage() };
    else if (section === "privacy") page = { name: "", ...privacyPage() };
    else page = { name: "", ...notFoundPage() };
    return page;
  }

  function show(page, { animate = true, scroll = true, intro = false } = {}) {
    stopStrip();
    view.innerHTML = page.html;
    document.body.classList.toggle("home", !!page.home);
    document.querySelectorAll("[data-nav]").forEach((a) => {
      if (a.dataset.nav === page.name) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    document.title = page.home || !page.title ? `${site.name}, Industrial Design Portfolio` : `${page.title}, ${site.name}`;
    if (scroll) {
      window.scrollTo(0, 0);
      view.focus({ preventScroll: true });
    }
    if (page.home) setUpStrip({ intro });
    wireScramble(document.getElementById("cta-home"));
    watchClips();
    revealLines(animate);
    countVisit();
  }

  // page views go to GoatCounter (no cookies, nothing personal); each hash route counts as a page
  let counted = null;
  function countVisit() {
    const path = location.hash.replace(/^#/, "") || "/";
    if (path === counted) return;
    counted = path;
    if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path });
    else addEventListener("load", () => window.goatcounter?.count?.({ path }), { once: true });
  }

  // a fly-in from the strip skips the fade so the image can travel across
  let pendingFly = null;

  // one page change at a time: a click during the fade just changes where it lands
  let wipe = 0;
  addEventListener("hashchange", () => {
    clearTimeout(wipe);
    if (document.body.classList.contains("is-intro")) endIntro();
    if (pendingFly) {
      const fly = pendingFly;
      pendingFly = null;
      view.classList.remove("leaving");
      show(route());
      landFly(fly);
      return;
    }
    document.querySelectorAll(".fly").forEach((f) => f.remove());
    if (reducedMotion) return show(route());
    view.classList.add("leaving");
    wipe = setTimeout(() => {
      show(route());
      view.classList.remove("leaving");
    }, 300);
  });

  // ---- text that rises in line by line ----

  function splitLines(p) {
    const words = p.textContent.trim().split(/\s+/);
    p.innerHTML = words.map((w) => `<span class="w">${esc(w)}</span>`).join(" ");
    const groups = [];
    let top = null;
    p.querySelectorAll(".w").forEach((w) => {
      if (w.offsetTop !== top) { groups.push([]); top = w.offsetTop; }
      groups[groups.length - 1].push(w.textContent);
    });
    p.innerHTML = groups.map((g) => `<span class="ln"><span>${esc(g.join(" "))}</span></span>`).join("");
  }

  function revealLines(animate) {
    view.querySelectorAll(".lines").forEach((block) => {
      if (!animate || reducedMotion) return;
      const targets = block.querySelectorAll("p").length ? [...block.querySelectorAll("p")] : [block];
      const original = targets.map((t) => t.textContent);
      targets.forEach(splitLines);
      block.querySelectorAll(".ln > span").forEach((s, i) => (s.style.transitionDelay = `${120 + i * 70}ms`));
      requestAnimationFrame(() => requestAnimationFrame(() => block.classList.add("in")));
      // put plain text back afterwards so the paragraph reflows on resize
      setTimeout(() => {
        targets.forEach((t, i) => (t.textContent = original[i]));
        block.classList.remove("lines", "in");
      }, 2600);
    });
  }

  // ---- home strip: an endless loop moved by wheel, drag and swipe ----

  let stopStrip = () => {};
  let spinStrip = () => {};

  function setUpStrip({ intro = false } = {}) {
    stopStrip();
    const strip = document.getElementById("strip");
    const track = document.getElementById("track");
    if (!strip || !track) return;

    // three copies so there is always something either side of the visible set
    const original = track.innerHTML;
    track.innerHTML = original + original + original;
    const tiles = [...track.children];
    const perSet = tiles.length / 3;
    tiles.forEach((t, i) => {
      if (i < perSet || i >= perSet * 2) { t.setAttribute("tabindex", "-1"); t.setAttribute("aria-hidden", "true"); }
    });

    // phones scroll the cards up and down, wider screens left and right. Positions are measured
    // once (and again on resize) so the animation loop never has to read the layout
    const phone = matchMedia("(max-width: 760px)");
    let vertical, width, geo;
    const measure = () => {
      vertical = phone.matches;
      geo = tiles.map((t) => ({ at: vertical ? t.offsetTop : t.offsetLeft, len: vertical ? t.offsetHeight : t.offsetWidth, note: t.querySelector(".info").offsetHeight }));
      width = geo[perSet].at - geo[0].at;
    };
    measure();
    const pos = document.getElementById("pos");
    // on phones start with the first card in the middle of the screen rather than under the header
    // and on phones a card sits a little above the middle, leaving room under it for its note
    const lift = (i) => (vertical ? (geo[i].note + 24) / 2 : 0);
    const lead = () => (vertical ? (innerHeight - geo[0].len) / 2 - lift(0) : 0);
    // the nearest strip position at which a card sits in its resting place (a little above the middle)
    // (on wider screens, a card's left edge lined up with the page margin)
    const restingPlace = (t) => {
      const off = -((((t % width) + width) % width) + width);
      let best = Infinity;
      geo.forEach((g, i) => {
        const d = vertical ? g.at + off + g.len / 2 - (innerHeight / 2 - lift(i)) : g.at + off - geo[0].at;
        if (Math.abs(d) < Math.abs(best)) best = d;
      });
      return t + best;
    };
    let target = -lead();
    let current = target;
    let ease = .085;
    let raf = 0;
    let shrink = 1;
    // resting the pointer on a card for a moment (or holding a finger on it) brings it forward
    // and sends the others back out of focus; any scrolling or dragging cancels it
    let hot = -1;
    let held = false, holdTimer = 0;
    let anchor = 0;            // the card the others close up around while sizes change
    let mouse = null;          // last mouse position over the strip
    let stillSince = performance.now();
    const DWELL = 700;
    // touch screens have no pointer to rest on a card, so when the strip sits still the card nearest
    // the middle of the screen settles into place and comes into focus by itself
    const touch = matchMedia("(hover: none)");
    let settledAt = 0, snapped = false;
    // nothing comes into focus by itself until the visitor has moved the strip once
    let interacted = false;
    // when a card is in focus the cards after it move aside to open room for its note
    let lastOffset = 0;
    let lastSet = Math.floor(target / (width || 1));
    const handOver = (k) => {
      const n = tiles.length;
      const turn = (arr) => arr.map((_, j) => arr[(((j + k) % n) + n) % n]);
      [sizes, blurs, rooms].forEach((arr) => { const moved = turn(arr); moved.forEach((g, j) => (arr[j] = g)); });
      lastShifts = turn(lastShifts);
      if (hot >= 0) hot = (((hot - k) % n) + n) % n;
      anchor = (((anchor - k) % n) + n) % n;
      strip.classList.add("handover");
      tiles.forEach((t, j) => { t.classList.toggle("hot", j === hot); t.classList.toggle("before", j === hot && before); });
      requestAnimationFrame(() => requestAnimationFrame(() => strip.classList.remove("handover")));
    };
    // on phones the strip runs once round as the intro deals the cards out, to show that it moves
    let spin = null;
    spinStrip = () => {
      if (!vertical || reducedMotion) return;
      spin = { from: target, at: performance.now() };
    };
    let roomSize = 0, before = false, nudging = false, carryWant = 0;
    const setHot = (i) => {
      if (i === hot) return;
      hot = i;
      if (i >= 0) {
        // the others close up around the new card; carry over where it currently sits so nothing jumps
        if (i !== anchor) {
          const at = carry.now + (lastShifts[i] || 0);
          Object.assign(carry, { from: at, to: at, at: performance.now(), now: at });
        }
        anchor = i;
        const info = tiles[i].querySelector(".info");
        roomSize = vertical ? info.offsetHeight + 24 : info.offsetWidth + 40;
        before = false;
        if (!vertical) {
          // the note always opens on the right: as part of the same focus pull, the row slides
          // just far enough that the card (at its focused size) and its note both fit on screen
          const r = frames[i].getBoundingClientRect(), pad = 16, w = geo[i].len * 1.03;
          const left = r.left + r.width / 2 - w / 2;
          const want = Math.max(pad, Math.min(left, innerWidth - pad - w - roomSize));
          carryWant = carry.now + (want - left);
        }
      } else carryWant = 0;
      tiles.forEach((x, k) => x.classList.toggle("hot", k === hot));
      strip.classList.toggle("focus", hot >= 0);
    };
    // each card's size and blur glide to their new values on a slow ease-in-out, like a focus pull,
    // starting from wherever they are so a change of mind mid-way stays smooth
    const PULL = 1700;
    const inOut = (k) => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
    const glide = (v) => ({ from: v, to: v, at: 0, now: v });
    const glideTo = (g, want, now, ms) => {
      if (want !== g.to) { g.from = g.now; g.to = want; g.at = now; }
      const k = Math.min(1, (now - g.at) / ms);
      g.now = g.from + (g.to - g.from) * inOut(k);
      return g.now;
    };
    const sizes = tiles.map(() => glide(1));
    // extra space after each card (room for a note); each gap eases on its own so nothing jumps
    const rooms = tiles.map(() => glide(0));
    const carry = glide(0);
    let lastShifts = [];
    const blurs = tiles.map(() => glide(0));

    const pans = tiles.map((t) => t.querySelector(".pan"));
    const frames = tiles.map((t) => t.querySelector(".frame"));
    const labels = tiles.map((t) => t.querySelector(".label"));
    // write a style only when it actually changes
    const written = new Map();
    const put = (el, prop, value) => {
      const key = written.get(el) || {};
      if (key[prop] === value) return;
      key[prop] = value;
      written.set(el, key);
      el.style[prop] = value;
    };

    const frame = () => {
      if (spin) {
        const k = Math.min(1, (performance.now() - spin.at) / 2600);
        // starts with the deal, runs fast through the middle and eases to a stop on the first card
        target = spin.from + width * (k < .5 ? 8 * k ** 4 : 1 - (-2 * k + 2) ** 4 / 2);
        if (k === 1) spin = null;
      }
      // moves the site makes by itself (settling a card into view) glide slower than a scroll
      const delta = (target - current) * (nudging ? .045 : ease);
      current += delta;
      if (Math.abs(target - current) < .1) current = target;
      const x = ((current % width) + width) % width;
      const offset = -(x + width);
      // the loop jumps back a whole set when it wraps; hand every card's focus state to its twin
      // in the set that now sits in the same place, so a card in focus doesn't vanish mid-way
      const set = Math.floor(current / width);
      if (set !== lastSet) { handOver((set - lastSet) * perSet); lastSet = set; }
      lastOffset = offset;
      // cards shrink a little when moving fast; pictures drift inside their frames
      flow.speed = delta;
      shrink += ((reducedMotion ? 1 : 1 - Math.min(.14, Math.abs(delta) * .006)) - shrink) * .12;
      put(track, "transform", vertical ? `translate3d(0,${offset.toFixed(2)}px,0)` : `translate3d(${offset.toFixed(2)}px,0,0)`);
      const now = performance.now();
      if (Math.abs(target - current) > .5 || down) { settledAt = now; if (!held) snapped = false; }
      if (nudging && Math.abs(target - current) < 1) nudging = false;
      if ((Math.abs(target - current) > 25 && !nudging) || (down && !held)) { stillSince = now; setHot(-1); }
      else if (interacted && touch.matches && !down && hot < 0 && !document.body.classList.contains("is-intro") && now - settledAt > 500) {
        // the card sitting in the resting place comes into focus (settling it there first if needed)
        let best = 0, gap = Infinity;
        geo.forEach((g, i) => {
          const d = vertical ? g.at + offset + g.len / 2 - (innerHeight / 2 - lift(i)) : g.at + offset - geo[0].at;
          if (Math.abs(d) < Math.abs(gap)) { gap = d; best = i; }
        });
        if (!snapped && Math.abs(gap) > 2) { target += gap; snapped = true; nudging = true; }
        else if (now - settledAt > 900) setHot(best);
      }
      else if (mouse && now - stillSince > DWELL && hot < 0) {
        const t = document.elementFromPoint(mouse.x, mouse.y)?.closest(".tile");
        if (t) setHot(tiles.indexOf(t));
      }
      const inIntro = document.body.classList.contains("is-intro");
      if (!inIntro) {
        tiles.forEach((t, i) => glideTo(sizes[i], reducedMotion || hot < 0 ? 1 : i === hot ? 1.03 : .86, now, PULL));
        rooms.forEach((g, k) => glideTo(g, hot >= 0 && !reducedMotion && k === (before ? hot - 1 : hot) ? roomSize : 0, now, PULL));
        // slide the cards towards the one in focus so the gaps between them stay the same as they shrink
        const shifts = tiles.map(() => 0);
        const half = (k) => (geo[k].len * sizes[k].now) / 2;
        for (let k = anchor + 1; k < tiles.length; k++) {
          const grew = half(k - 1) - geo[k - 1].len / 2 + half(k) - geo[k].len / 2;
          shifts[k] = shifts[k - 1] + grew + rooms[k - 1].now;
        }
        for (let k = anchor - 1; k >= 0; k--) {
          const grew = half(k + 1) - geo[k + 1].len / 2 + half(k) - geo[k].len / 2;
          shifts[k] = shifts[k + 1] - grew - rooms[k].now;
        }
        const drift = glideTo(carry, carryWant, now, PULL);
        for (let k = 0; k < shifts.length; k++) shifts[k] += drift;
        lastShifts = shifts.map((v) => v - drift);
        tiles.forEach((t, i) => {
          // shallow depth of field: the further a card is from the one in focus, the softer it gets
          const away = hot < 0 || reducedMotion ? 0 : Math.abs(i - hot);
          const wantBlur = away ? Math.min(10, 3 + away * 3) : 0;
          const size = sizes[i].now;
          // the blur trails the size a little, the way a lens catches up
          const blur = glideTo(blurs[i], wantBlur, now, PULL + 400);
          const shift = shifts[i].toFixed(2);
          put(t, "transform", `translate3d(${vertical ? `0,${shift}px` : `${shift}px,0`},0) scale(${(size * shrink).toFixed(4)})`);
          // and the cards sent back slowly dim, so the one in focus is the only one lit
          // blur is costly to repaint, so it moves in half-pixel steps and only on cards in view
          const span = vertical ? innerHeight : innerWidth, start = geo[i].at + offset + shifts[i];
          if (start > span + 100 || start + geo[i].len < -100) return;
          const step = Math.round(blur * 2) / 2;
          const dim = Math.min(1, step / 6) * .55;
          if (lite) put(frames[i], "opacity", step ? (1 - dim).toFixed(2) : "");
          else put(frames[i], "filter", step ? `blur(${step}px) brightness(${(1 - dim).toFixed(2)})` : "");
          // the name sits a little in front of the picture, nearer the lens, so it goes less soft
          if (labels[i] && !lite) put(labels[i], "filter", step ? `blur(${(Math.round(step * .7) / 2)}px)` : "");
        });
      }
      if (!reducedMotion && !lite) {
        const span = vertical ? innerHeight : innerWidth;
        tiles.forEach((t, i) => {
          const start = geo[i].at + offset;
          if (start > span + 50 || start + geo[i].len < -50) return;
          const drift = ((((start + geo[i].len / 2) - span / 2) / span) * -60).toFixed(2);
          put(pans[i], "transform", `translate3d(${vertical ? `0,${drift}px` : `${drift}px,0`},0) scale(1.14)`);
        });
      }
      if (pos) {
        const step = width / perSet;
        // the card in focus, otherwise the card in the resting place
        const i = hot >= 0 ? hot % perSet : Math.round((x + lead()) / step) % perSet;
        const label = String(i + 1).padStart(2, "0");
        if (pos.textContent !== label) pos.textContent = label;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const onWheel = (e) => {
      e.preventDefault();
      interacted = true;
      nudging = false;
      target += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      // when the wheel goes quiet, point the strip at the nearest resting place; it is still gliding,
      // so this bends the end of the same motion rather than starting a new one
      clearTimeout(wheelRest);
      wheelRest = setTimeout(() => { target = restingPlace(target); }, 90);
    };
    let wheelRest = 0;
    const onKey = (e) => {
      const step = width / perSet;
      if (/^Arrow/.test(e.key)) interacted = true;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") target += step;
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") target -= step;
    };
    const onResize = () => measure();
    addEventListener("wheel", onWheel, { passive: false });
    addEventListener("keydown", onKey);
    addEventListener("resize", onResize);

    // drag or swipe in either direction; up and left both move forward
    let down = false, moved = false, startX = 0, startY = 0, startTarget = 0, last = 0, velocity = 0;
    const travel = (e) => {
      const dx = e.clientX - startX, dy = e.clientY - startY;
      return Math.abs(dx) >= Math.abs(dy) ? dx : dy;
    };
    const onDown = (e) => {
      down = true; moved = false; startX = e.clientX; startY = e.clientY; last = 0; startTarget = target; velocity = 0;
      // no cursor on touch screens, so holding a finger on a card brings it forward instead
      const tile = e.pointerType !== "mouse" && e.target.closest(".tile");
      if (tile) holdTimer = setTimeout(() => { if (down && !moved) { held = true; target = current; setHot(tiles.indexOf(tile)); } }, 450);
    };
    view.addEventListener("pointerdown", onDown);
    const onMove = (e) => {
      if (!down) return;
      const d = travel(e);
      if (Math.abs(d) > 6 && !held) { moved = true; interacted = true; nudging = false; clearTimeout(holdTimer); strip.classList.add("dragging"); }
      velocity = d - last; last = d;
      if (moved) target = startTarget - d * 1.4;
    };
    const onUp = () => {
      if (!down) return;
      down = false;
      clearTimeout(holdTimer);
      // letting go after a hold lets the card settle back without opening it
      if (held) { held = false; setHot(-1); moved = true; velocity = 0; }
      if (moved) {
        target -= velocity * 12;
        // aim the throw straight at a resting place, so the cards glide there and stop
        // instead of stopping anywhere and then being nudged into position
        target = restingPlace(target);
      }
      strip.classList.remove("dragging");
    };
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onUp);
    const inside = (el, x, y) => { const r = el.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
    strip.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      mouse = { x: e.clientX, y: e.clientY };
      // a card in focus stays in focus while the pointer is on it or on its note
      if (hot >= 0 && (inside(frames[hot], e.clientX, e.clientY) || inside(tiles[hot].querySelector(".info"), e.clientX, e.clientY))) return;
      // anywhere else the focus lets go, and the wait starts again
      if (hot >= 0) setHot(-1);
      stillSince = performance.now();
    });
    strip.addEventListener("pointerleave", () => { mouse = null; setHot(-1); });
    strip.addEventListener("click", (e) => {
      if (moved) { e.preventDefault(); moved = false; return; }
      const tile = e.target.closest(".tile[data-slug]");
      if (tile && !reducedMotion) startFly(e, tile);
    });
    strip.addEventListener("dragstart", (e) => e.preventDefault());
    strip.addEventListener("contextmenu", (e) => { if (e.pointerType !== "mouse") e.preventDefault(); });

    stopStrip = () => {
      cancelAnimationFrame(raf);
      removeEventListener("wheel", onWheel);
      removeEventListener("keydown", onKey);
      removeEventListener("resize", onResize);
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
      view.removeEventListener("pointerdown", onDown);
      clearTimeout(holdTimer);
      clearTimeout(wheelRest);
      stopStrip = () => {};
      spinStrip = () => {};
    };
  }

  // ---- live colour behind the page: two soft pools of light that drift on their own
  // and are pushed along, and brighten, when the cards are scrolled fast ----

  const flow = { speed: 0 };

  function background() {
    // grain: one small tile of light and dark specks, drawn once and repeated over the whole page
    const tile = document.createElement("canvas");
    tile.width = tile.height = 200;
    const tctx = tile.getContext("2d");
    const dots = tctx.createImageData(200, 200);
    for (let i = 0; i < dots.data.length; i += 4) {
      const v = Math.random() < .5 ? 0 : 255;
      dots.data[i] = dots.data[i + 1] = dots.data[i + 2] = v;
      dots.data[i + 3] = Math.random() * (v ? 18 : 28);
    }
    tctx.putImageData(dots, 0, 0);
    const grain = document.createElement("div");
    grain.className = "grain";
    grain.setAttribute("aria-hidden", "true");
    grain.style.backgroundImage = `url(${tile.toDataURL()})`;
    if (!lite) document.body.append(grain);

    const bg = document.createElement("div");
    bg.className = "bg";
    bg.setAttribute("aria-hidden", "true");
    bg.innerHTML = '<i class="pool warm"></i><i class="pool cool"></i>';
    document.body.prepend(bg);
    const [warm, cool] = bg.children;
    let phase = Math.random() * 10, push = 0, energy = 0, last = 0;
    // place a pool centred on (x%, y%) of the window; the layers are painted once and only moved
    const place = (el, x, y, scale, opacity) => {
      el.style.transform = `translate3d(${(x / 100 * innerWidth).toFixed(1)}px,${(y / 100 * innerHeight).toFixed(1)}px,0) translate(-50%,-50%) scale(${scale.toFixed(3)})`;
      el.style.opacity = opacity.toFixed(3);
    };
    const tick = (now) => {
      if (now - last > 33) {
        const dt = last ? Math.min(.1, (now - last) / 1000) : 0;
        last = now;
        const speed = Math.min(60, Math.abs(flow.speed));
        energy += (speed / 60 - energy) * .06;
        push += flow.speed * .0006;
        flow.speed *= .9;
        phase += dt * (.04 + energy * .5);
        // scrolling forward or back swings the pools one way or the other, faster scrolling lights them up
        const scale = 1 + energy * .27, glow = .16 + energy * .3;
        place(warm, 35 + Math.sin(phase * .7 - push) * 28, 35 + Math.cos(phase * .5 + push * .5) * 18, scale, glow);
        place(cool, 65 + Math.cos(phase * .6 + 2 - push * .8) * 28, 68 + Math.sin(phase * .45 + 1 + push * .4) * 16, scale, glow);
      }
      if (!reducedMotion && !lite) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // ---- the clicked cover grows into the project page's cover ----

  function startFly(e, tile) {
    const img = tile.querySelector("img");
    if (!img) return;
    e.preventDefault();
    if (pendingFly || document.querySelector(".fly")) return;
    const r = (tile.querySelector(".frame") || img).getBoundingClientRect();
    const fly = document.createElement("figure");
    fly.className = "fly";
    // start exactly as the card looks: same crop, same drift and zoom of the picture inside it
    const pan = getComputedStyle(tile.querySelector(".pan") || img).transform;
    fly.innerHTML = `<img src="${img.currentSrc || img.src}" alt="" style="${img.getAttribute("style") || ""};transform:${pan === "none" ? "none" : pan}">`;
    Object.assign(fly.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    document.body.appendChild(fly);
    view.classList.add("leaving");
    pendingFly = fly;
    setTimeout(() => {
      const href = tile.getAttribute("href");
      // the visitor went somewhere else in the meantime: that choice wins
      if (pendingFly !== fly) { fly.remove(); view.classList.remove("leaving"); return; }
      // already on that page (no hashchange will come): just drop the picture and show it
      if (location.hash === href) { pendingFly = null; fly.remove(); view.classList.remove("leaving"); return; }
      view.classList.remove("leaving");
      location.hash = href;
    }, 300);
  }

  function landFly(fly) {
    const target = view.querySelector(".hero-img");
    if (!target) return fly.remove();
    target.style.visibility = "hidden";
    // let the new page settle for two frames so the flight starts on a quiet main thread
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const from = fly.getBoundingClientRect(), to = target.getBoundingClientRect();
      const img = fly.querySelector("img");
      const timing = { duration: 1000, easing: "cubic-bezier(.7, 0, .2, 1)", fill: "forwards" };
      const box = (r) => ({ left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      const flight = fly.animate([box(from), box(to)], timing);
      img.animate([
        { objectPosition: img.style.objectPosition || "50% 50%", transform: img.style.transform || "none" },
        { objectPosition: target.querySelector("img")?.style.objectPosition || "50% 50%", transform: "none" },
      ], timing);
      flight.onfinish = () => { target.style.visibility = ""; fly.remove(); };
    }));
  }

  // ---- footer ----

  document.getElementById("links").innerHTML = Object.entries(site.links).filter(([, u]) => u)
    .map(([k, url]) => `<a href="${esc(url)}"${external(url)} aria-label="${esc(linkName(k))}" title="${esc(linkName(k))}">${ICONS[k] ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[k]}"/></svg>` : esc(linkName(k))}</a>`).join("");
  document.getElementById("copy").textContent = `© ${new Date().getFullYear()} ${site.name}`;

  // "Get in touch" scrambles into the email address on hover and focus
  const GLYPHS = "!<>-_\\/[]{}=+*^?#@%&$";

  function wireScramble(link) {
    if (!link || link.dataset.wired) return;
    link.dataset.wired = "1";
    const label = link.textContent;
    let shown = label;
    let frame = 0;
    link.href = `mailto:${site.email}`;

    const scrambleTo = (text) => {
      if (text === shown) return;
      shown = text;
      cancelAnimationFrame(frame);
      if (reducedMotion) { link.textContent = text; return; }
      const from = link.textContent;
      const chars = Array.from({ length: Math.max(from.length, text.length) }, (_, i) => {
        const start = Math.floor(Math.random() * 8);
        return { from: from[i] || "", to: text[i] || "", start, end: start + 6 + Math.floor(Math.random() * 10) + i };
      });
      let t = 0;
      const step = () => {
        let done = 0;
        link.innerHTML = chars.map((c) => {
          if (t >= c.end) { done++; return esc(c.to); }
          if (t >= c.start) return `<span class="x">${esc(GLYPHS[Math.floor(Math.random() * GLYPHS.length)])}</span>`;
          return esc(c.from);
        }).join("");
        if (done < chars.length) { t++; frame = requestAnimationFrame(step); }
      };
      step();
    };
    link.addEventListener("pointerenter", () => scrambleTo(site.email));
    link.addEventListener("pointerleave", () => scrambleTo(label));
    link.addEventListener("focus", () => scrambleTo(site.email));
    link.addEventListener("blur", () => scrambleTo(label));
  }

  wireScramble(document.getElementById("cta"));

  // first visit to the home page: the projects drop onto a pile in the middle one by one,
  // then deal out into the strip; the header and the rest of the text arrive last
  background();
  const first = route();
  if (first.home && !reducedMotion) {
    document.body.classList.add("is-intro", "is-white");
    show(first, { intro: true });
    // wait one frame so the strip has moved into its looping position before measuring
    requestAnimationFrame(() => requestAnimationFrame(introPile));
  } else {
    show(first);
  }

  // leaving the home page mid-intro ends it at once, so no other page is left white or half-hidden
  const introTimers = [];
  const later = (fn, ms) => introTimers.push(setTimeout(fn, ms));
  function endIntro() {
    introTimers.forEach(clearTimeout);
    introTimers.length = 0;
    document.body.classList.remove("is-intro", "is-white");
  }

  function introPile() {
    const tiles = [...view.querySelectorAll(".tile")];
    const strip = document.getElementById("strip").getBoundingClientRect();
    const cx = innerWidth / 2, cy = strip.top + strip.height / 2;
    const onScreen = [];
    tiles.forEach((t, i) => {
      const r = t.getBoundingClientRect();
      const turn = ((i * 37) % 11) - 5;
      t.style.transition = "none";
      // each card waits above the window, then drops onto the pile
      const pile = `translate(${cx - (r.left + r.width / 2)}px, ${cy - (r.top + r.height / 2)}px) rotate(${turn}deg) scale(.46)`;
      t.dataset.pile = pile;
      t.style.transform = `translate(${cx - (r.left + r.width / 2)}px, ${-r.bottom - 60}px) rotate(${turn * 3}deg) scale(.5)`;
      t.classList.add("stacked", "on-table");
      const visible = r.right > -40 && r.left < innerWidth + 40 && r.bottom > -40 && r.top < innerHeight + 40;
      if (visible) onScreen.push(t);
    });
    const PILE = 260, DEAL = 1500;
    const imgs = onScreen.map((t) => t.querySelector("img")).filter(Boolean);
    Promise.race([
      Promise.all(imgs.map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; })))),
      new Promise((r) => setTimeout(r, 1500)),
    ]).then(() => {
      onScreen.forEach((t, k) => later(() => {
        t.style.transition = "transform .9s cubic-bezier(.2,.9,.25,1.02)";
        t.style.transform = t.dataset.pile;
      }, 200 + k * PILE));
      const dealAt = 200 + onScreen.length * PILE + 500;
      later(() => {
        document.body.classList.remove("is-white");
        tiles.forEach((t) => {
          const k = Math.max(0, onScreen.indexOf(t));
          t.style.transition = `transform ${DEAL}ms var(--ease), opacity .6s ease`;
          t.style.transitionDelay = `${k * 90}ms`;
          t.style.opacity = "1";
          t.style.transform = "";
          t.classList.remove("stacked");
        });
      }, dealAt);
      later(() => tiles.forEach((t) => t.classList.remove("on-table")), dealAt + DEAL - 200);
      // phones: once every card has landed, the column runs one loop, starting and stopping gently,
      // so the deal and the loop read as two clear moves instead of fighting each other
      later(() => spinStrip(), dealAt + DEAL + onScreen.length * 90);
      later(() => document.body.classList.remove("is-intro"), dealAt + DEAL + 200);
      later(() => tiles.forEach((t) => { t.style.transition = ""; t.style.transitionDelay = ""; }), dealAt + DEAL + 1200);
    });
  }
})();
