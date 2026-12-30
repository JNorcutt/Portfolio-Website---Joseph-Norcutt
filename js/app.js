/* ==========================================================================
   SITE ENGINE. You shouldn't need to edit this file.
   Everything you change lives in js/content.js and the media/ folders.
   ========================================================================== */
(() => {
  "use strict";

  const S = window.SITE;
  const Topo = window.Topo || { setIntensity() {}, pulse() {}, sample() { return 0; } };
  const app = document.getElementById("app");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canHover = window.matchMedia("(hover: hover)").matches;
  // GSAP drives the welcome animation, the slideshow timer and the page wipes.
  // If it can't load or the viewer prefers reduced motion, everything still works without it.
  const G = !reduceMotion && window.gsap ? window.gsap : null;

  // Pieces made by "Add videos.bat" (js/library.js) come first. A library piece with the same slug as a placeholder replaces it.
  const lib = (window.LIBRARY || []).filter((l) => l && l.slug).map((l) => ({
    type: "video", aspect: "16:9", category: S.categories[0].name, client: "", year: "", role: "", summary: "", ...l, auto: true
  }));
  const libSlugs = new Set(lib.map((l) => l.slug));
  const items = [...lib, ...S.items.filter((i) => !libSlugs.has(i.slug))].filter((i) => !i.hidden);
  // a card/line made only from the details that exist (library pieces have no client until you add one)
  const joinMeta = (...parts) => parts.filter((p) => p !== "" && p != null).join(", ");
  const bySlug = (s) => items.find((i) => i.slug === s);
  // Spotlight pieces. "spotlight": 1, 2, 3 ... in library.js sets their order (1 is the large one); plain true goes after them.
  const spotRank = (i) => (typeof i.spotlight === "number" ? i.spotlight : 1e6);
  const spotItems = items.filter((i) => i.spotlight).sort((a, b) => spotRank(a) - spotRank(b));
  const SPOT = S.spotlightName || "Spotlight";

  // Page addresses are plain names (#work, #p-game-day-highlight, #about, #contact) so links also work inside an Artifact.
  const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const hrefProject = (slug) => `#p-${slug}`;
  const hrefWork = (cat) => (cat && cat !== SPOT ? `#work-${slugify(cat)}` : "#work");

  /* ---------- helpers ---------- */
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (s) => esc(s).replace(/\*(.+?)\*/g, "<em>$1</em>"); // *word* -> dimmed
  const plain = (s) => String(s ?? "").replace(/\*/g, "");
  const mediaPath = (slug, file) => `media/${slug}/${file}`;
  const EXTS = ["jpg", "jpeg", "png", "webp"];

  function hue(str) { let h = 0; for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
  function phStyle(seed) {
    const h = 195 + (hue(seed) % 40); // stay in blue-slate tones
    return `background:linear-gradient(140deg,hsl(${h} 16% 17%),hsl(${h + 15} 18% 10%))`;
  }
  // Wrap each letter so GSAP can move them; words stay together so lines wrap naturally.
  const letters = (s) => String(s).split(" ").map((w) => `<span class="w">${[...w].map((c) => `<span class="ch">${esc(c)}</span>`).join("")}</span>`).join(" ");
  function ratio(a) {
    const [w, h] = String(a || "16:9").split(":").map(Number);
    if (!(w > 0 && h > 0)) return { css: "16/9", n: "1.7778" }; // "auto": 16:9 until the video says otherwise
    return { css: `${w}/${h}`, n: (w / h).toFixed(4) };
  }
  const thumbSrcs = (i) => [...(i.thumb ? [i.thumb] : []), ...EXTS.map((e) => mediaPath(i.slug, `thumb.${e}`))];
  const photoSrcs = (i, n) => EXTS.map((e) => mediaPath(i.slug, `photo-${n}.${e}`));

  function embedUrl(u) {
    if (!u) return "";
    let m = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/);
    if (m) return `https://www.youtube-nocookie.com/embed/${m[1]}?rel=0&modestbranding=1`;
    m = u.match(/vimeo\.com\/(?:video\/)?(\d+)(?:\/([a-z0-9]+))?/i);
    if (m) return `https://player.vimeo.com/video/${m[1]}?dnt=1${m[2] ? `&h=${m[2]}` : ""}`;
    return "";
  }

  function fitPlayer(p, w, h) {
    if (!(w > 0 && h > 0)) return;
    p.style.setProperty("--ar", `${w}/${h}`);
    p.style.setProperty("--arn", (w / h).toFixed(4));
  }

  /* ---------- images: try several file names, fall back to the placeholder ---------- */
  function hydrateImgs(root) {
    root.querySelectorAll(".tf").forEach((t) => (frameWatch ? frameWatch.observe(t) : drawFrame(t))); // the topo borders
    root.querySelectorAll("video.still").forEach((v) => {
      v.addEventListener("loadeddata", () => { const box = v.closest(".ph-box, .card-media"); if (box) box.classList.add("ok"); }, { once: true });
      // on a project page, the player takes the video's real shape (horizontal, vertical or square)
      v.addEventListener("loadedmetadata", () => {
        const p = v.closest(".player");
        if (p) fitPlayer(p, v.videoWidth, v.videoHeight);
      }, { once: true });
    });
    root.querySelectorAll("img[data-srcs]").forEach((img) => {
      const srcs = img.dataset.srcs.split("|");
      let k = 0;
      const box = img.closest(".ph-box, .card-media");
      img.addEventListener("load", () => {
        if (box) {
          box.classList.add("ok");
          if (box.classList.contains("player")) fitPlayer(box, img.naturalWidth, img.naturalHeight);
          if (img.dataset.natural) box.style.aspectRatio = `${img.naturalWidth}/${img.naturalHeight}`;
        }
      });
      img.addEventListener("error", () => {
        k += 1;
        if (k < srcs.length) { img.src = srcs[k]; return; }
        if (img.dataset.still) { // no thumbnail picture: show the video's first frame instead
          img.insertAdjacentHTML("beforebegin", stillHtml({ slug: img.dataset.still }));
          const still = img.previousElementSibling;
          still.addEventListener("loadeddata", () => { if (box) box.classList.add("ok"); }, { once: true });
          still.addEventListener("loadedmetadata", () => { if (box && box.classList.contains("player")) fitPlayer(box, still.videoWidth, still.videoHeight); }, { once: true });
        }
        img.remove();
      });
      img.removeAttribute("data-srcs");
      img.src = srcs[0];
    });
  }

  /* ---------- video previews on cards ---------- */
  // Mouse: hovering a card plays its whole video (silent, from the start) until the cursor leaves. It fades in over the first frame
  // and fades back out when you move away, so nothing jumps. It uses media/<slug>/video.mp4.
  // Phones and tablets can't hover, so there each card plays the first 3 seconds (preview.mp4 if there is one) while it's on screen.
  // Pieces that only have a YouTube/Vimeo link just show their picture.
  const HOVER_SECONDS = 3;
  const FADE_MS = 450;
  function wirePreviews(root) {
    if (reduceMotion) return;
    const vis = canHover ? null : new IntersectionObserver((entries) => entries.forEach((e) => (e.isIntersecting ? e.target._play() : e.target._stop())), { threshold: 0.5 });
    root.querySelectorAll(".card").forEach((card) => {
      const i = bySlug(card.dataset.slug);
      if (!i || i.type !== "video" || (i.embed && !i.video)) return;
      const box = card.querySelector(".card-media");
      const full = i.video || mediaPath(i.slug, "video.mp4");
      const srcs = canHover ? [full] : [i.preview || mediaPath(i.slug, "preview.mp4"), full];
      let v = null, failed = false, fadeTimer = 0;
      card._play = () => {
        if (failed) return;
        clearTimeout(fadeTimer);
        if (!v) {
          v = document.createElement("video");
          v.className = "preview";
          v.muted = true; v.playsInline = true; v.preload = "auto";
          if (canHover) v.loop = true;
          let k = 0;
          v.addEventListener("error", () => {
            k += 1;
            if (k < srcs.length) { v.src = srcs[k]; v.play().catch(() => {}); }
            else { failed = true; v.remove(); v = null; }
          });
          v.addEventListener("playing", () => v && v.classList.add("on"));
          if (!canHover) v.addEventListener("timeupdate", () => { if (v && v.currentTime >= HOVER_SECONDS) v.currentTime = 0; }); // loop the first 3 seconds
          v.src = srcs[0];
          box.appendChild(v);
        }
        if (v.readyState > 2) v.classList.add("on");
        v.play().catch(() => {});
      };
      card._stop = () => {
        if (!v) return;
        const cur = v;
        cur.classList.remove("on"); // fade out first, then pause and rewind
        clearTimeout(fadeTimer);
        fadeTimer = setTimeout(() => { cur.pause(); try { cur.currentTime = 0; } catch { /* not loaded yet */ } }, FADE_MS);
      };
      if (canHover) {
        card.addEventListener("mouseenter", card._play);
        card.addEventListener("mouseleave", card._stop);
      } else if (vis) vis.observe(card);
    });
  }

  /* ---------- scroll reveal ---------- */
  let io = null;
  function reveal(root) {
    const els = root.querySelectorAll(".reveal");
    if (reduceMotion || !("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("in")); return; }
    if (!io) io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.1 });
    els.forEach((e) => io.observe(e));
    // Safety net: if the observer is slow (background tab, old browser), show anything already on screen.
    setTimeout(() => els.forEach((e) => { if (e.getBoundingClientRect().top < window.innerHeight) e.classList.add("in"); }), 1200);
  }

  /* ---------- find the first image file that exists (used by the slideshow) ---------- */
  function probe(srcs) {
    return new Promise((resolve) => {
      let k = 0;
      const im = new Image();
      im.onload = () => resolve(srcs[k]);
      im.onerror = () => { k += 1; if (k < srcs.length) im.src = srcs[k]; else resolve(null); };
      im.src = srcs[0];
    });
  }

  /* ---------- building blocks ---------- */
  // The video's own first frame, shown under the thumbnail: if there's no thumb.jpg it's what you see.
  const stillHtml = (i) => `<video class="still" muted playsinline preload="metadata" aria-hidden="true" src="${esc(mediaPath(i.slug, "video.mp4"))}#t=0.1"></video>`;

  /* ---------- topo border around thumbnails ---------- */
  // Heights along three loops walked around Sleeping Bear Dunes (USGS elevation, 0 = low, 99 = high).
  // High ground pushes the lines out, low ground pulls them in, so they bunch and spread like a real map.
  const DUNES = [
    [21,27,38,49,55,55,51,46,42,38,34,30,26,24,25,29,37,49,64,77,87,91,93,94,97,99,99,96,91,85,78,70,59,48,38,31,30,32,35,37,36,33,28,23,20,18,15,12,9,5,5,7,10,13,15,16,16,14,10,4,1,0,2,5,5,3,2,5,11,17,20,20],
    [2,9,16,22,27,34,41,46,46,41,36,35,43,55,65,70,71,70,69,68,65,63,64,70,77,82,83,83,88,95,99,93,78,63,57,61,69,75,75,73,75,81,86,84,71,53,35,21,14,9,6,4,2,3,4,7,10,12,14,15,18,22,26,28,25,20,15,11,9,5,2,0],
    [19,20,23,27,32,40,46,51,55,58,63,69,73,73,70,68,72,83,94,99,91,72,48,27,13,6,3,1,0,0,1,3,4,4,4,5,6,7,8,8,9,10,11,11,11,10,11,16,29,47,66,81,86,81,72,64,61,63,66,67,66,63,59,54,47,40,34,28,24,21,19,19]
  ];
  const FRAME_LINES = [0.25, 0.5, 0.75, 1]; // each line's share of the full reach
  const framed = (inner, seed) => `<div class="tf" data-seed="${esc(seed)}"><svg class="tf-lines" aria-hidden="true">${"<path/>".repeat(FRAME_LINES.length)}</svg>${inner}</div>`;

  // One closed contour around a w x h box. It sits up to "reach" px outside the edge, and tucks 2px under it on the lowest ground.
  function framePath(w, h, reach, dunes, start) {
    const per = 2 * (w + h), N = dunes.length, pts = [];
    const lift = (s) => {
      const u = ((s / per) * N + start) % N, i = Math.floor(u), f = u - i, e = f * f * (3 - 2 * f);
      return -2 + (reach + 2) * (dunes[i] * (1 - e) + dunes[(i + 1) % N] * e) / 99;
    };
    const sides = [[0, 0, 1, 0, 0, -1, w], [w, 0, 0, 1, 1, 0, h], [w, h, -1, 0, 0, 1, w], [0, h, 0, -1, -1, 0, h]]; // x, y, direction, outward, length
    let s = 0;
    for (const [x, y, dx, dy, nx, ny, len] of sides) {
      const n = Math.max(4, Math.round(len / 9));
      for (let i = 0; i <= n; i++) { const q = (i / n) * len, o = lift(s + q); pts.push([x + dx * q + nx * o, y + dy * q + ny * o]); }
      s += len;
      const o = lift(s), cx = x + dx * len, cy = y + dy * len;
      for (const a of [0.25, 0.5, 0.75]) { const c = Math.cos(a * Math.PI / 2), z = Math.sin(a * Math.PI / 2); pts.push([cx + (nx * c + dx * z) * o, cy + (ny * c + dy * z) * o]); } // round the corner
    }
    const mid = (a, b) => `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`;
    return `M${mid(pts[pts.length - 1], pts[0])}${pts.map((p, i) => `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${mid(p, pts[(i + 1) % pts.length])}`).join("")}Z`;
  }
  function drawFrame(t) {
    const w = t.offsetWidth, h = t.offsetHeight;
    if (!w || !h) return;
    const seed = [...t.dataset.seed].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7);
    const reach = parseFloat(getComputedStyle(t).getPropertyValue("--reach")) || 18;
    t.querySelectorAll(".tf-lines path").forEach((p, i) => p.setAttribute("d", framePath(w, h, reach * FRAME_LINES[i], DUNES[seed % DUNES.length], (seed >>> 5) % DUNES[0].length)));
  }
  // Redraws when a thumbnail gets its real shape or the window changes size.
  const frameWatch = "ResizeObserver" in window ? new ResizeObserver((es) => es.forEach((e) => (e.target.isConnected ? drawFrame(e.target) : frameWatch.unobserve(e.target)))) : null;

  function card(i, n = 0, big = false) {
    const tag = i.type === "photos" ? "Photo set" : (i.aspect === "9:16" ? "Vertical" : "");
    return `<a class="card${big ? " feat" : ""}" href="${esc(hrefProject(i.slug))}" data-slug="${esc(i.slug)}">
      ${framed(`<div class="card-media" style="${phStyle(i.slug)}">
        <span class="ph-label">Placeholder<small>${esc(i.aspect)}</small></span>
        <img alt="" data-srcs="${esc(thumbSrcs(i).join("|"))}"${i.auto ? ` data-still="${esc(i.slug)}"` : ""} loading="lazy" decoding="async">
        ${tag ? `<span class="badge">${tag}</span>` : ""}
        ${i.type === "video" ? '<span class="play" aria-hidden="true"></span>' : ""}
      </div>`, i.slug)}
      <div class="card-info"><h3><span>${esc(i.title)}</span></h3><p><b>${esc(i.category)}</b>${esc(joinMeta(i.client, i.year))}</p>${i.credit ? `<p class="credit">${esc(i.credit)}</p>` : ""}</div>
    </a>`;
  }
  const gridOf = (list, bigFirst = false) =>
    list.length ? `<div class="grid">${list.map((i, n) => card(i, n, bigFirst && n === 0)).join("")}</div>` : '<p class="empty">Nothing here yet.</p>';

  /* ---------- photo collage ---------- */
  // The Photo tab is one collage of your best photos (media/photos/photo-1.jpg ... photo-N.jpg, N set in content.js).
  // Photos are dealt left to right into columns, so photo 1 is top-left and your best shots stay near the top.
  const PH = S.photos || { count: 0, folder: "photos", category: "Photo" };
  const PHOTO_CAT = PH.category || "Photo";
  const phItem = { slug: PH.folder || "photos", title: "Photography" };
  const PH_RATIOS = ["4/5", "1/1", "3/2", "2/3", "4/5", "5/4", "3/4", "1/1", "2/3", "3/2"];
  const collageCols = () => (window.innerWidth < 600 ? 2 : window.innerWidth < 1000 ? 3 : 4);

  // The display order: photos listed in photos.order first, then any not listed (in number order), so nothing is ever hidden by mistake.
  function getOrder(list = PH.order) {
    const count = PH.count || 0;
    const want = Array.isArray(list) ? list.map(Number).filter((n, i, a) => Number.isInteger(n) && n >= 1 && n <= count && a.indexOf(n) === i) : [];
    const rest = [];
    for (let n = 1; n <= count; n++) if (!want.includes(n)) rest.push(n);
    return [...want, ...rest];
  }

  function collageHtml(limit = 0) {
    const order = getOrder(), total = order.length, shown = limit ? Math.min(limit, total) : total, k = collageCols();
    const cols = Array.from({ length: k }, () => []);
    for (let p = 1; p <= shown; p++) cols[(p - 1) % k].push({ p, n: order[p - 1] });
    return `<div class="collage" data-limit="${limit}" data-k="${k}">${cols.map((col) => `<div class="ccol">${col.map(({ p, n }) => framed(`
      <button class="photo ph-box" type="button" data-p="${p}" data-n="${n}" aria-label="Open photo ${p} of ${total}" style="${phStyle(phItem.slug + n)};aspect-ratio:${PH_RATIOS[(n * 7) % PH_RATIOS.length]}">
        <span class="ph-label">Photo ${n}</span>
        <img alt="Photo ${n}" data-natural="1" data-srcs="${esc(photoSrcs(phItem, n).join("|"))}" loading="lazy" decoding="async">
      </button>`, "photo" + n)).join("")}</div>`).join("")}</div>`;
  }
  function wireCollage(root) {
    root.querySelectorAll(".collage .photo").forEach((b) => b.addEventListener("click", () => openLightbox(phItem, Number(b.dataset.p), getOrder().length, getOrder())));
  }
  // Re-deal the columns when the window crosses a size breakpoint (phone <-> tablet <-> desktop).
  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      document.querySelectorAll(".collage").forEach((c) => {
        if (Number(c.dataset.k) === collageCols()) return;
        const holder = document.createElement("div");
        holder.innerHTML = collageHtml(Number(c.dataset.limit));
        const fresh = holder.firstElementChild;
        c.replaceWith(fresh);
        hydrateImgs(fresh); wireCollage(fresh);
      });
    }, 200);
  });

  /* ---------- views ---------- */
  // "Grand Rapids, MI  ◎  Tampa, Florida": locations in the order set in content.js, with a small survey-marker between them.
  function placesHtml() {
    return (S.locations || []).map((p) => `<span>${esc(p)}</span>`).join('<i class="mark" aria-hidden="true"></i>');
  }

  // Looks for a logo file at media/brand/logo.(svg|png|webp|jpg); if one exists it replaces the "JCutt Media" text.
  function showBrandLogo(imgId = "brandLogo", textId = "brandText") {
    const img = document.getElementById(imgId);
    const text = document.getElementById(textId);
    if (!img || !text) return;
    const srcs = [S.brandLogo, ...["svg", "png", "webp", "jpg"].map((e) => `media/brand/logo.${e}`)].filter(Boolean);
    let k = 0;
    img.addEventListener("load", () => { img.hidden = false; text.hidden = true; });
    img.addEventListener("error", () => { k += 1; if (k < srcs.length) img.src = srcs[k]; });
    img.src = srcs[0];
  }

  /* ---------- home: slideshow of your work, filmstrip, welcome animation ---------- */
  const WELCOME_KEY = "jcutt-welcome-seen";
  let welcomeDone = false;   // also remembered per browser tab in sessionStorage
  let welcomeCancel = null;

  function shouldWelcome() {
    if (!G || welcomeDone) return false;
    try { if (sessionStorage.getItem(WELCOME_KEY)) return false; } catch { /* storage blocked: still plays once per page load */ }
    return true;
  }

  // The big player shows the Spotlight videos, in Spotlight order. A piece with no picture or video yet is skipped,
  // so the slideshow never shows an empty grey box.
  function heroList() {
    return spotItems.map((i) => ({ type: "work", slug: i.slug }));
  }

  async function resolveSlides() {
    const out = await Promise.all(heroList().map(async (sl) => {
      const it = bySlug(sl.slug);
      if (!it) return null;
      let src = await probe(thumbSrcs(it));
      if (!src && !it.auto) return null;
      src = src || ""; // a library piece without a thumbnail shows its video's first frame instead
      return { src, kind: "work", title: it.title, cat: it.category, meta: joinMeta(it.client, it.year, it.credit), href: hrefProject(it.slug), video: it.type === "video" ? [it.preview || mediaPath(it.slug, "preview.mp4"), it.video || mediaPath(it.slug, "video.mp4")] : [] };
    }));
    return out.filter(Boolean);
  }

  function slideHtml(sl, i, total) {
    return `<div class="slide" role="group" aria-roledescription="slide" aria-label="Slide ${i + 1} of ${total}: ${esc(sl.title)}" aria-hidden="true">
      ${sl.src ? `<img alt="" src="${esc(sl.src)}" decoding="async">` : ""}${sl.video && sl.video.length ? `<video muted loop playsinline preload="none" data-srcs="${esc(sl.video.join("|"))}"></video>` : ""}
    </div>`;
  }

  function slideshow(slides, initialHolds = []) {
    const hero = document.getElementById("hero");
    const stage = document.getElementById("heroStage");
    const strip = document.getElementById("filmStrip");
    const reel = document.getElementById("filmReel");
    const capCat = document.getElementById("capCat"), capTitle = document.getElementById("capTitle");
    const capMeta = document.getElementById("capMeta"), capBtn = document.getElementById("capBtn");
    const count = document.getElementById("hcCount"), bar = document.getElementById("hcBar");
    const pauseBtn = document.getElementById("hcPause");
    const n = slides.length;

    stage.innerHTML = slides.map((sl, i) => slideHtml(sl, i, n)).join("");
    strip.innerHTML = slides.map((sl, i) => `<button class="film-item" type="button" data-i="${i}" aria-label="Show slide ${i + 1}: ${esc(sl.title)}">${sl.src ? `<img alt="" src="${esc(sl.src)}" loading="lazy" decoding="async">` : `<video muted playsinline preload="metadata" aria-hidden="true" src="${esc(sl.video[sl.video.length - 1])}#t=0.1"></video>`}</button>`).join("");
    const slideEls = [...stage.children], filmEls = [...strip.children];
    const holds = new Set(initialHolds);
    let idx = -1, tween = null;
    const auto = !!G && n > 1; // no auto-advance without GSAP (reduced motion) or with a single slide

    if (n < 2) hero.querySelectorAll(".hc-nav, .hero-bar").forEach((e) => { e.hidden = true; });
    if (!auto) { pauseBtn.hidden = true; hero.querySelector(".hero-bar").hidden = true; }

    function stopVideo(el) { const v = el.querySelector("video"); if (v) { v.pause(); v.classList.remove("on"); } }
    // A slide with a video clip plays it silently while it's showing: preview.mp4 if there is one, otherwise video.mp4 from the start.
    function playVideo(el, sl) {
      const v = el.querySelector("video");
      if (!v || !sl.video || !sl.video.length) return;
      if (!v.getAttribute("src")) {
        const list = v.dataset.srcs.split("|");
        let k = 0;
        v.addEventListener("playing", () => v.classList.add("on"));
        if (!sl.src) v.addEventListener("loadeddata", () => v.classList.add("on"), { once: true }); // no thumbnail: show the first frame as soon as it's ready
        v.addEventListener("error", () => {
          k += 1;
          if (k < list.length) { v.src = list[k]; v.play().catch(() => {}); } else v.remove();
        });
        v.src = list[0];
      } else {
        try { v.currentTime = 0; } catch { /* not ready */ }
      }
      v.play().catch(() => {});
    }
    function startTimer() {
      if (tween) tween.kill();
      tween = null;
      if (!auto) return;
      G.set(bar, { scaleX: 0 });
      tween = G.to(bar, { scaleX: 1, duration: 5, ease: "none", onComplete: () => show(idx + 1) });
      if (holds.size) tween.pause();
    }
    function show(i, animate = true) {
      i = ((i % n) + n) % n;
      if (i === idx) return;
      if (idx >= 0) {
        slideEls[idx].classList.remove("on"); slideEls[idx].setAttribute("aria-hidden", "true");
        filmEls[idx].classList.remove("on"); stopVideo(slideEls[idx]);
      }
      idx = i;
      const sl = slides[i];
      slideEls[i].classList.add("on"); slideEls[i].removeAttribute("aria-hidden"); filmEls[i].classList.add("on");
      playVideo(slideEls[i], sl);
      capCat.textContent = sl.cat; capTitle.textContent = sl.title; capMeta.textContent = sl.meta;
      count.textContent = `${i + 1} / ${n}`;
      if (sl.kind === "photo") {
        capBtn.textContent = "View photo";
        capBtn.setAttribute("href", hrefWork(PHOTO_CAT));
        capBtn.onclick = (e) => { e.preventDefault(); openLightbox(phItem, sl.pos, getOrder().length, getOrder()); };
      } else {
        capBtn.textContent = "View project";
        capBtn.setAttribute("href", sl.href);
        capBtn.onclick = null;
      }
      // keep the active thumbnail centred in the strip without scrolling the page
      strip.scrollTo({ left: filmEls[i].offsetLeft - (strip.clientWidth - filmEls[i].offsetWidth) / 2, behavior: G && animate ? "smooth" : "auto" });
      // the film strip advances: its sprocket holes slide along as the slide changes
      if (G && animate) G.to(reel, { "--perf": `${-i * 90}px`, duration: 0.7, ease: "power2.inOut" });
      else reel.style.setProperty("--perf", `${-i * 90}px`);
      if (G && animate) G.fromTo([capCat, capTitle, capMeta, capBtn], { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.07, ease: "power3.out", overwrite: true });
      startTimer();
    }

    const hold = (why) => { holds.add(why); if (tween) tween.pause(); };
    const release = (why) => { holds.delete(why); if (!holds.size && tween) tween.play(); };
    const onVisibility = () => (document.hidden ? hold("hidden") : release("hidden"));
    document.addEventListener("visibilitychange", onVisibility);
    hero.addEventListener("focusin", (e) => { if (e.target.matches(":focus-visible")) hold("focus"); });
    hero.addEventListener("focusout", () => release("focus"));
    pauseBtn.addEventListener("click", () => {
      const paused = holds.has("user");
      if (paused) release("user"); else hold("user");
      pauseBtn.classList.toggle("paused", !paused);
      pauseBtn.setAttribute("aria-label", paused ? "Pause slideshow" : "Play slideshow");
    });
    document.getElementById("hcPrev").addEventListener("click", () => show(idx - 1));
    document.getElementById("hcNext").addEventListener("click", () => show(idx + 1));
    strip.addEventListener("click", (e) => { const b = e.target.closest(".film-item"); if (b) show(Number(b.dataset.i)); });
    hero.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") show(idx - 1);
      if (e.key === "ArrowRight") show(idx + 1);
    });
    let swipeX = null; // swipe on touch screens
    stage.addEventListener("pointerdown", (e) => { swipeX = e.clientX; });
    stage.addEventListener("pointercancel", () => { swipeX = null; });
    stage.addEventListener("pointerup", (e) => {
      if (swipeX === null) return;
      const dx = e.clientX - swipeX; swipeX = null;
      if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1));
    });

    show(0, false);
    return {
      hold, release,
      destroy() { if (tween) tween.kill(); document.removeEventListener("visibilitychange", onVisibility); }
    };
  }

  // Spotlight pieces (only ones with a real picture), under the slideshow. Photos live on the Portfolio page only.
  async function homeSections() {
    const host = document.getElementById("homeMore");
    if (!host) return;
    const spot = spotItems;
    const real = (await Promise.all(spot.map(async (i) => ((i.auto || (await probe(thumbSrcs(i)))) ? i : null)))).filter(Boolean);
    let html = "";
    if (real.length) html += `<section class="wrap cat-sec home-sec"><div class="cat-head"><h2>${esc(SPOT)}</h2></div>${gridOf(real, true)}<p class="sec-btn"><a class="btn" href="#work">See the full portfolio</a></p></section>`;
    if (!host.isConnected) return;
    host.innerHTML = html;
    hydrateImgs(host); wirePreviews(host);
  }

  // The tagline in the slideshow's bottom bar arrives out of focus with a touch of film grain, then sharpens. Subtle on purpose.
  function hideTagline() {
    const tag = document.querySelector(".bar-tag");
    if (G && tag) G.set(tag, { autoAlpha: 0 });
  }
  function playTagline() {
    const tag = document.querySelector(".bar-tag");
    const grainEl = document.querySelector(".bar-grain");
    if (!G || !tag) return;
    G.timeline({ defaults: { ease: "power2.out" } })
      .fromTo(tag, { autoAlpha: 0, filter: "blur(8px)" }, { autoAlpha: 1, filter: "blur(0px)", duration: 1, clearProps: "filter" }, 0)
      .fromTo(grainEl, { opacity: 0.5 }, { opacity: 0, duration: 1.1, ease: "power1.in" }, 0);
  }

  // The welcome (about 2 seconds, once per visit): a camera viewfinder with a running timecode finds your name.
  // The title starts out of focus, the frame "hunts", the focus locks, and then a ripple of topography lines
  // opens the page. Any click, scroll or key skips it.
  function runWelcome(onDone) {
    const wEl = document.getElementById("welcome");
    const heroEl = document.getElementById("hero");
    const nav = document.getElementById("nav");
    const below = [...document.querySelectorAll(".after-hero")];
    const card = wEl.querySelector(".w-card");
    const wName = document.getElementById("wName");
    const wBrand = wEl.querySelector(".w-brand");
    const frame = wEl.querySelector(".w-frame");
    const corners = frame.querySelectorAll(".c");
    const tcEl = document.getElementById("wTc");

    wName.innerHTML = `<span aria-hidden="true">${letters(S.name)}</span>`;
    document.getElementById("wBrandText").textContent = S.brandTitle || "";
    showBrandLogo("wLogo", "wBrandText");
    tcEl.textContent = "00:00:00:00";
    wEl.hidden = false;

    const inner = wName.firstElementChild;
    const stopEvents = ["pointerdown", "keydown", "wheel", "touchstart"];
    let finished = false, tl = null, safety = 0;

    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(safety);
      stopEvents.forEach((ev) => window.removeEventListener(ev, skip));
      document.body.classList.remove("welcoming");
      G.set([heroEl, nav, ...below].filter(Boolean), { clearProps: "all" });
      G.set([card, frame, corners], { clearProps: "all" });
      wEl.hidden = true;
      Topo.setIntensity(0.28, 1);
      welcomeDone = true;
      try { sessionStorage.setItem(WELCOME_KEY, "1"); } catch { /* storage blocked */ }
      welcomeCancel = null;
      if (onDone) onDone();
    };
    function skip() { if (tl) tl.progress(1); finish(); }
    stopEvents.forEach((ev) => window.addEventListener(ev, skip, { passive: true }));
    safety = setTimeout(skip, 3200); // safety net if animation frames are paused (background tab, power saving)
    welcomeCancel = skip;

    Topo.drawIn(1.4);
    Topo.setIntensity(1, 0.3);
    if (heroEl) G.set(heroEl, { clipPath: "circle(0% at 50% 45%)" });
    G.set(nav, { autoAlpha: 0 });
    G.set(below, { autoAlpha: 0 });
    hideTagline();
    G.set(card, { autoAlpha: 0, filter: "blur(16px)", scale: 1.04 }); // the title starts out of focus

    // where the name lands: the menu's name (or its badge on small screens)
    const target = () => { const t = nav.querySelector(".bn"); return t && t.offsetParent !== null ? t : nav.querySelector(".brand b"); };
    const center = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    const tc = { f: 0 }; // timecode at 24 frames a second
    const fmtTc = (f) => `00:00:${String(Math.floor(f / 24)).padStart(2, "0")}:${String(Math.floor(f) % 24).padStart(2, "0")}`;

    tl = G.timeline({ defaults: { ease: "power3.out" }, onComplete: finish });
    tl.from(frame, { autoAlpha: 0, scale: 0.94, duration: 0.35 }, 0)
      .to(tc, { f: 28, duration: 1.0, ease: "none", onUpdate: () => { tcEl.textContent = fmtTc(tc.f); } }, 0)
      .to(card, { autoAlpha: 0.9, duration: 0.35, ease: "power1.out" }, 0.1)
      // the camera hunts for focus: the frame breathes in and out
      .to(frame, { scale: 1.025, duration: 0.28, ease: "sine.inOut" }, 0.3)
      .to(frame, { scale: 0.985, duration: 0.22, ease: "sine.inOut" }, 0.58)
      .addLabel("lock", 0.7)
      // focus locks: the title snaps sharp, the corners flash bright for an instant
      .to(card, { filter: "blur(0px)", scale: 1, autoAlpha: 1, duration: 0.4, ease: "power2.out" }, "lock")
      .to(frame, { scale: 1, duration: 0.3, ease: "back.out(2)" }, "lock")
      .to(corners, { borderColor: "#EFE7DA", duration: 0.08, ease: "none" }, "lock")
      .to(corners, { borderColor: "#D9A35B", duration: 0.3 }, "lock+=0.1")
      // JCutt Media glows brighter as focus locks, then settles back to a soft glow
      .fromTo(wBrand, { textShadow: "0 0 4px rgba(217,163,91,0.2)" }, { textShadow: "0 0 22px rgba(217,163,91,0.95)", duration: 0.25, ease: "power1.out", immediateRender: false }, "lock")
      .to(wBrand, { textShadow: "0 0 12px rgba(217,163,91,0.5)", duration: 0.4, ease: "power1.inOut" }, "lock+=0.3")
      .addLabel("go", 1.05)
      .to([frame, wBrand], { autoAlpha: 0, duration: 0.25 }, "go")
      .set(wName, { overflow: "visible" }, "go")
      .to(inner, {
        x: () => center(target().getBoundingClientRect()).x - center(inner.getBoundingClientRect()).x,
        y: () => center(target().getBoundingClientRect()).y - center(inner.getBoundingClientRect()).y,
        scale: () => target().getBoundingClientRect().width / inner.getBoundingClientRect().width,
        duration: 0.5, ease: "power3.inOut"
      }, "go")
      // topography: a ripple of contour lines spreads out from the title as the page opens in a widening circle
      .add(() => Topo.pulse(window.innerWidth / 2, window.innerHeight * 0.45), "go");
    if (heroEl) tl.to(heroEl, { clipPath: "circle(140% at 50% 45%)", duration: 0.8, ease: "power2.inOut" }, "go+=0.1");
    tl.to(nav, { autoAlpha: 1, duration: 0.4 }, "go+=0.35")
      .add(playTagline, "go+=0.5")
      .to(inner, { autoAlpha: 0, duration: 0.2 }, "go+=0.45")
      .add(() => Topo.setIntensity(0.28, 1.2), "go+=0.25")
      .to(below, { autoAlpha: 1, duration: 0.45 }, "go+=0.65");
    return skip;
  }

  function home() {
    const welcome = shouldWelcome();
    if (welcome) document.body.classList.add("welcoming");
    return {
      title: `${S.name} | ${S.role}`,
      home: true,
      html: `
        <h1 class="sr-only">${esc(S.name)}, ${esc(S.role)}</h1>
        <section class="hero" id="hero" aria-roledescription="carousel" aria-label="Selected work" tabindex="0">
          <div class="hero-stage" id="heroStage"></div>
          <div class="hero-scrim"></div>
          <div class="lbar lbar-top"></div><div class="lbar lbar-bot"><p class="bar-tag">${esc(S.tagline)}</p><span class="bar-grain" aria-hidden="true"></span></div>
          <button class="hc hc-nav hc-prev" id="hcPrev" type="button" aria-label="Previous slide">&#8249;</button>
          <button class="hc hc-nav hc-next" id="hcNext" type="button" aria-label="Next slide">&#8250;</button>
          <div class="hero-cap">
            <p class="kicker" id="capCat"></p>
            <h2 class="cap-title" id="capTitle"></h2>
            <p class="cap-meta" id="capMeta"></p>
            <div class="cap-btns"><a class="btn" id="capBtn" href="#work">View project</a><a class="btn btn-ghost" href="#work">See all my work</a></div>
          </div>
          <div class="hero-foot"><span id="hcCount"></span><button class="hc hc-pause" id="hcPause" type="button" aria-label="Pause slideshow"></button></div>
          <div class="hero-bar" aria-hidden="true"><i id="hcBar"></i></div>
        </section>
        <section class="film after-hero" id="film" aria-label="All slides"><div class="film-reel" id="filmReel"><div class="film-strip" id="filmStrip"></div></div></section>
        <section class="wrap intro after-hero">
          <div class="places" aria-label="Locations">${placesHtml()}</div>
        </section>
        <div id="homeMore" class="after-hero"></div>
        <section class="wrap home-cta after-hero">
          <h2>${esc(plain(S.bookTitle))}</h2>
          <p>${esc(S.bookText)}</p>
          <a class="btn" href="#contact">Contact</a>
        </section>`,
      after() {
        let dead = false, ss = null;
        const ready = resolveSlides().then((slides) => {
          if (dead) return null;
          if (!slides.length) { ["hero", "film"].forEach((id) => document.getElementById(id)?.remove()); return null; }
          ss = slideshow(slides, welcome ? ["welcome"] : []);
          const first = document.querySelector("#heroStage img");
          return new Promise((res) => { if (!first || first.complete) res(); else { first.addEventListener("load", res); first.addEventListener("error", res); } });
        });
        homeSections();
        hideTagline(); // it arrives later: with the welcome's reveal, or right after the slideshow loads
        if (!welcome) ready.then(() => { if (!dead) playTagline(); });
        if (welcome) {
          Promise.race([ready, new Promise((r) => setTimeout(r, 1800))]).then(() => {
            if (dead) return;
            runWelcome(() => { if (ss) ss.release("welcome"); });
          });
        }
        return () => {
          dead = true;
          if (welcomeCancel) welcomeCancel();
          if (ss) ss.destroy();
          document.body.classList.remove("welcoming");
        };
      }
    };
  }

  function work(cat) {
    const names = S.categories.map((c) => c.name);
    const spot = spotItems;
    let active = names.includes(cat) ? cat : SPOT;

    const tabs = [SPOT, ...names].map((c) => {
      const n = c === SPOT ? spot.length : c === PHOTO_CAT ? (PH.count || 0) : items.filter((i) => i.category === c).length;
      return `<button class="chip${c === active ? " on" : ""}" data-cat="${esc(c)}">${esc(c)} <span>${n}</span></button>`;
    }).join("");

    // Spotlight tab = spotlight pieces (first one large), then every other category in its own section below.
    function spotlightBody() {
      const sections = S.categories.map((c) => {
        if (c.name === PHOTO_CAT) {
          if (!PH.count) return "";
          return `<section class="cat-sec reveal">
            <div class="cat-head"><h2>${esc(c.name)}</h2><button class="more" data-cat="${esc(c.name)}">See all ${PH.count} photos</button></div>
            ${collageHtml(8)}
          </section>`;
        }
        const own = items.filter((i) => i.category === c.name); // spotlight pieces show here as well as at the top
        if (!own.length) return "";
        return `<section class="cat-sec reveal">
          <div class="cat-head"><h2>${esc(c.name)}</h2><button class="more" data-cat="${esc(c.name)}">See all in ${esc(c.name)}</button></div>
          ${gridOf(own)}
        </section>`;
      }).join("");
      return gridOf(spot, true) + sections;
    }
    const bodyFor = (c) => (c === SPOT ? spotlightBody() : c === PHOTO_CAT ? collageHtml() : gridOf(items.filter((i) => i.category === c)));

    return {
      title: `Portfolio | ${S.name}`,
      html: `
        <section class="wrap page-head">
          <h1 aria-label="${esc(plain(S.workTitle))}"><span aria-hidden="true">${letters(plain(S.workTitle))}</span></h1>
          <p class="lead">${esc(S.workSub)}</p>
        </section>
        <section class="wrap" style="padding-bottom:6rem">
          <div class="chips" role="group" aria-label="Portfolio sections">${tabs}</div>
          <div id="workBody">${bodyFor(active)}</div>
        </section>`,
      after() {
        const body = document.getElementById("workBody");
        const setActive = (c) => {
          active = c;
          document.querySelectorAll(".chip").forEach((x) => x.classList.toggle("on", x.dataset.cat === c));
          body.innerHTML = bodyFor(c);
          hydrateImgs(body); wirePreviews(body); wireMore(); wireCollage(body);
          if (G) G.fromTo(body, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.35, ease: "power2.out" }); // answers the tab click
          try { history.replaceState(null, "", hrefWork(c)); } catch { /* some embedded views block this; the tab still works */ }
          if (window.scrollY > 260) window.scrollTo({ top: 200, behavior: reduceMotion ? "auto" : "smooth" });
        };
        const wireMore = () => body.querySelectorAll(".more").forEach((b) => b.addEventListener("click", () => setActive(b.dataset.cat)));
        document.querySelectorAll(".chip").forEach((b) => b.addEventListener("click", () => setActive(b.dataset.cat)));
        wireMore();
        wireCollage(body);
      }
    };
  }

  // Under an embedded video: a plain link too, because some places block embedded players (and it's handy on phones).
  function extLink(i) {
    const url = i.embed && /^https?:/.test(i.embed) ? i.embed : "";
    return url ? `<p class="ext"><a href="${esc(url)}" target="_blank" rel="noopener">Open this video in a new tab</a></p>` : "";
  }

  function playerHtml(i) {
    const a = ratio(i.aspect);
    const style = `--ar:${a.css};--arn:${a.n}`;
    const emb = embedUrl(i.embed);
    if (emb) {
      return `<div class="player" style="${style}"><iframe src="${esc(emb)}" title="${esc(i.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
    }
    return `<div class="player ph-box" id="player" style="${style};${phStyle(i.slug)}">
      <span class="ph-label">Video placeholder<small>${esc(i.aspect)}</small></span>
      <img alt="" data-srcs="${esc(thumbSrcs(i).join("|"))}"${i.auto ? ` data-still="${esc(i.slug)}"` : ""}>
      <button class="bigplay" id="bigplay" aria-label="Play ${esc(i.title)}"></button>
    </div>`;
  }

  function project(slug) {
    const i = bySlug(slug);
    if (!i) return notFound();
    const next = items[(items.indexOf(i) + 1) % items.length];
    const isPhotos = i.type === "photos";
    const total = i.photos || 0;
    const ph = ["4/5", "1/1", "3/2", "4/5", "5/4", "2/3"];
    const photos = isPhotos ? `<div class="photos">${Array.from({ length: total }, (_, k) => {
      const n = k + 1;
      return `<button class="photo ph-box reveal" data-n="${n}" aria-label="Open photo ${n}" style="${phStyle(i.slug + n)};aspect-ratio:${ph[k % ph.length]}">
        <span class="ph-label">Photo ${n}</span>
        <img alt="${esc(i.title)} photo ${n}" data-natural="1" data-srcs="${esc(photoSrcs(i, n).join("|"))}" loading="lazy">
      </button>`;
    }).join("")}</div>` : "";

    return {
      title: `${plain(i.title)} | ${S.name}`,
      html: `
        <div class="proj-bg" aria-hidden="true"><img alt="" data-srcs="${esc(thumbSrcs(i).join("|"))}"></div>
        <div class="wrap">
          <a class="back" href="#work">Back to portfolio</a>
          ${isPhotos ? "" : playerHtml(i) + extLink(i)}
          <div class="p-head">
            <div>
              <p class="kicker">${esc(i.category)}</p>
              <h1>${esc(i.title)}</h1>
              ${i.summary ? `<p class="lead">${esc(i.summary)}</p>` : ""}
            </div>
            <dl class="meta">
              ${i.client ? `<div><dt>Client</dt><dd>${esc(i.client)}</dd></div>` : ""}
              ${i.credit ? `<div><dt>Credit</dt><dd>${esc(i.credit)}</dd></div>` : ""}
              ${i.year ? `<div><dt>Year</dt><dd>${esc(i.year)}</dd></div>` : ""}
              ${i.role ? `<div><dt>My role</dt><dd>${esc(i.role)}</dd></div>` : ""}
              ${isPhotos && i.aspect && i.aspect !== "auto" ? `<div><dt>Format</dt><dd>${esc(i.aspect)}${isPhotos ? ` · ${total} photos` : ""}</dd></div>` : ""}
              ${i.result ? `<div class="result"><dt>Result</dt><dd>${esc(i.result)}</dd></div>` : ""}
            </dl>
          </div>
          ${photos}
          <a class="next" href="${esc(hrefProject(next.slug))}"><small>Next project</small><span>${esc(next.title)}</span></a>
        </div>`,
      after() {
        const big = document.getElementById("bigplay");
        if (big) big.addEventListener("click", () => {
          const box = document.getElementById("player");
          const v = document.createElement("video");
          v.controls = true; v.autoplay = true; v.playsInline = true;
          const src = i.video || mediaPath(i.slug, "video.mp4");
          let retried = false;
          v.addEventListener("loadedmetadata", () => fitPlayer(box, v.videoWidth, v.videoHeight));
          v.addEventListener("error", () => {
            // a bad copy saved by the browser can fail once: ask again under a fresh address
            if (!retried) { retried = true; v.src = `${src}${src.includes("?") ? "&" : "?"}retry=${Date.now()}`; v.play().catch(() => {}); return; }
            const m = document.createElement("div");
            m.className = "noclip";
            m.innerHTML = "<p><b>This video didn't load.</b><br>Try refreshing the page.</p>";
            console.warn(`No video found. Add media/${i.slug}/video.mp4, or paste a YouTube/Vimeo link into "embed".`);
            box.appendChild(m);
            v.remove();
          });
          v.src = src;
          box.appendChild(v);
          big.remove();
        });
        document.querySelectorAll(".photo").forEach((b) => b.addEventListener("click", () => openLightbox(i, Number(b.dataset.n), total)));
      }
    };
  }

  function about() {
    const links = webLinks();

    return {
      title: `About | ${S.name}`,
      html: `
        <section class="section wrap">
          <div class="about">
            <div class="portrait ph-box reveal" style="${phStyle("portrait")}">
              <span class="ph-label">Portrait placeholder<small>4:5</small></span>
              <img alt="Portrait of ${esc(S.name)}" data-srcs="${esc([S.portrait, ...EXTS.map((e) => `media/about/portrait.${e}`)].join("|"))}">
            </div>
            <div class="about-text reveal">
              <h1>${fmt(S.aboutTitle)}</h1>
              <p class="lead">${esc(S.aboutLead)}</p>
              ${S.aboutBody.map((p) => `<p>${esc(p)}</p>`).join("")}
              ${links.length ? `<div class="socials">${links.map((l) => `<a class="btn btn-ghost btn-sm" href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join("")}</div>` : ""}
            </div>
          </div>
        </section>`,
      after() {}
    };
  }

  // Web links (http/https) from the contact list, used for the About page and footer.
  const webLinks = () => (S.contact || []).filter((c) => /^https?:/.test(c.href));

  // Copy text to the clipboard. Falls back to selecting a hidden field where the clipboard API is blocked.
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
    try {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;left:-999px;top:0;opacity:0";
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch { return false; }
  }

  // Contact page: just the ways to reach Joseph, each with a Copy button. No prices; pricing is discussed after they reach out.
  function contact() {
    const rows = (S.contact || []).map((c, i) => `
      <li class="crow">
        <span class="clabel">${esc(c.label)}</span>
        <span class="cvalue" id="cv-${i}">${esc(c.value)}</span>
        <span class="cactions">
          <button class="cbtn copy" type="button" data-i="${i}" aria-label="Copy ${esc(c.label)}">Copy</button>
          ${c.href ? `<a class="cbtn go${c.touchOnly ? " touch-only" : ""}" href="${esc(c.href)}"${/^https?:/.test(c.href) ? ' target="_blank" rel="noopener"' : ""}>${esc(c.action || "Open")}</a>` : ""}
        </span>
      </li>`).join("");

    return {
      title: `Contact | ${S.name}`,
      html: `
        <section class="wrap page-head">
          <h1 class="ask">${fmt(S.bookTitle)}</h1>
          <p class="lead">${esc(S.bookText)}</p>
        </section>
        <section class="wrap" style="padding-bottom:6rem">
          <ul class="clist">${rows}</ul>
          <p class="cnote" id="copyNote" role="status" aria-live="polite"></p>
        </section>`,
      after() {
        const note = document.getElementById("copyNote");
        document.querySelectorAll(".cbtn.copy").forEach((b) => b.addEventListener("click", async () => {
          const c = S.contact[Number(b.dataset.i)];
          const ok = await copyText(c.copy || c.value);
          const old = b.textContent;
          b.textContent = ok ? "Copied" : "Press Ctrl+C";
          b.classList.toggle("done", ok);
          note.textContent = ok ? `${c.label} copied` : `Select the ${c.label.toLowerCase()} and copy it`;
          setTimeout(() => { b.textContent = old; b.classList.remove("done"); }, 1800);
        }));
      }
    };
  }

  // Hidden tool at #arrange: drag photos into the order you want, then copy the result into content.js.
  function arrange() {
    const KEY = "jcutt-photo-order-draft";
    let order = getOrder();
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      if (Array.isArray(saved)) order = getOrder(saved);
    } catch { /* no saved draft */ }
    const line = () => `order: [${order.join(", ")}]`;

    return {
      title: `Arrange photos | ${S.name}`,
      html: `
        <section class="wrap page-head">
          <h1>Arrange photos</h1>
          <p class="lead">Drag a photo to a new spot, or use Earlier and Later under each one. Photo 1 is top-left on the Photo tab. When it looks right, press Copy order and paste it into content.js, or send it to Claude.</p>
        </section>
        <section class="wrap" style="padding-bottom:6rem">
          <div class="arr-bar">
            <button class="btn" id="arrCopy" type="button">Copy order</button>
            <button class="btn btn-ghost" id="arrReset" type="button">Reset to 1, 2, 3</button>
            <span class="cnote" id="arrNote" role="status" aria-live="polite">Your changes are kept in this browser until you paste the order into content.js.</span>
          </div>
          <pre class="arr-code" id="arrCode"></pre>
          <ol class="arr-grid" id="arrGrid"></ol>
        </section>`,
      after() {
        const grid = document.getElementById("arrGrid");
        const code = document.getElementById("arrCode");
        const note = document.getElementById("arrNote");
        const save = () => { try { localStorage.setItem(KEY, JSON.stringify(order)); } catch { /* private window: still works, just isn't remembered */ } };

        function draw() {
          grid.innerHTML = order.map((n, i) => `
            <li class="arr-item" draggable="true" data-n="${n}">
              <div class="arr-thumb ph-box" style="${phStyle(phItem.slug + n)}">
                <span class="ph-label">Photo ${n}</span>
                <img alt="" data-srcs="${esc(photoSrcs(phItem, n).join("|"))}" loading="lazy" draggable="false">
                <span class="arr-pos">${i + 1}</span>
              </div>
              <div class="arr-btns">
                <button type="button" data-move="-1" data-n="${n}" ${i === 0 ? "disabled" : ""} aria-label="Move photo ${n} earlier">Earlier</button>
                <button type="button" data-move="1" data-n="${n}" ${i === order.length - 1 ? "disabled" : ""} aria-label="Move photo ${n} later">Later</button>
              </div>
            </li>`).join("");
          hydrateImgs(grid);
          code.textContent = line();
        }
        // Take the spot of the photo you drop onto; everything else shuffles along.
        const moveTo = (n, toIndex) => {
          const from = order.indexOf(n);
          if (from < 0 || toIndex < 0 || toIndex >= order.length || from === toIndex) return;
          order.splice(from, 1);
          order.splice(toIndex, 0, n);
          save(); draw();
        };

        let dragged = null;
        grid.addEventListener("click", (e) => {
          const b = e.target.closest("[data-move]");
          if (!b) return;
          const n = Number(b.dataset.n), dir = Number(b.dataset.move);
          moveTo(n, order.indexOf(n) + dir);
          grid.querySelector(`[data-move="${dir}"][data-n="${n}"]`)?.focus();
        });
        grid.addEventListener("dragstart", (e) => {
          const li = e.target.closest(".arr-item");
          if (!li) return;
          dragged = Number(li.dataset.n);
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", String(dragged));
          li.classList.add("drag");
        });
        grid.addEventListener("dragover", (e) => {
          const li = e.target.closest(".arr-item");
          if (!li || dragged === null) return;
          e.preventDefault();
          grid.querySelectorAll(".over").forEach((x) => x.classList.remove("over"));
          li.classList.add("over");
        });
        grid.addEventListener("drop", (e) => {
          const li = e.target.closest(".arr-item");
          if (!li || dragged === null) return;
          e.preventDefault();
          moveTo(dragged, order.indexOf(Number(li.dataset.n)));
          dragged = null;
        });
        grid.addEventListener("dragend", () => {
          dragged = null;
          grid.querySelectorAll(".drag, .over").forEach((x) => x.classList.remove("drag", "over"));
        });

        document.getElementById("arrCopy").addEventListener("click", async () => {
          const ok = await copyText(line());
          note.textContent = ok ? "Copied. Paste it over the empty order: [] in content.js, or send it to Claude." : "Select the line above and copy it.";
        });
        document.getElementById("arrReset").addEventListener("click", () => {
          order = getOrder([]);
          save(); draw();
          note.textContent = "Back to the numbered order.";
        });
        draw();
      }
    };
  }

  function notFound() {
    return { title: `Not found | ${S.name}`, html: `<section class="wrap page-head"><h1>Page not found</h1><p class="lead">There's nothing at this address. The link may be old or mistyped.</p><p style="margin-top:1.6rem"><a class="btn" href="#work">Back to portfolio</a></p></section>` };
  }

  /* ---------- lightbox ---------- */
  const lb = document.getElementById("lightbox");
  const stage = document.getElementById("lbStage");
  const count = document.getElementById("lbCount");
  let lbState = null, lastFocus = null;

  function showPhoto() {
    const { item, n: pos, total, map } = lbState;
    const n = map ? map[pos - 1] : pos; // map = the collage order, so the arrows follow what's on screen
    stage.innerHTML = `<div class="lb-ph" style="${phStyle(item.slug + n)}">Photo ${n} placeholder</div><img alt="${esc(item.title)} photo ${n}">`;
    const img = stage.querySelector("img");
    const srcs = photoSrcs(item, n);
    let k = 0;
    img.addEventListener("load", () => stage.querySelector(".lb-ph")?.remove());
    img.addEventListener("error", () => { k += 1; if (k < srcs.length) img.src = srcs[k]; else img.remove(); });
    img.src = srcs[0];
    count.textContent = `${String(pos).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
  }
  function openLightbox(item, n, total, map) {
    lastFocus = document.activeElement;
    lbState = { item, n, total, map };
    lb.hidden = false;
    document.body.style.overflow = "hidden";
    showPhoto();
    lb.querySelector(".lb-close").focus();
  }
  function closeLightbox() {
    lb.hidden = true; lbState = null; stage.innerHTML = "";
    document.body.style.overflow = "";
    if (lastFocus) lastFocus.focus();
  }
  function stepPhoto(d) {
    if (!lbState) return;
    lbState.n = ((lbState.n - 1 + d + lbState.total) % lbState.total) + 1;
    showPhoto();
  }
  lb.querySelector(".lb-close").addEventListener("click", closeLightbox);
  lb.querySelector(".lb-prev").addEventListener("click", () => stepPhoto(-1));
  lb.querySelector(".lb-next").addEventListener("click", () => stepPhoto(1));
  lb.addEventListener("click", (e) => { if (e.target === lb || e.target === stage) closeLightbox(); });
  document.addEventListener("keydown", (e) => {
    if (lb.hidden) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") stepPhoto(-1);
    if (e.key === "ArrowRight") stepPhoto(1);
  });

  /* ---------- chrome (nav + footer) ---------- */
  function renderChrome() {
    document.getElementById("nav").innerHTML = `
      <div class="wrap nav-in">
        <a class="brand" href="#" aria-label="${esc(S.name)}, ${esc(S.brandTitle)}: front page"><b>${esc(S.initials)}</b><span class="bname"><span class="bn">${esc(S.name)}</span><small class="bsub"><img alt="" id="navLogo" hidden><span id="navBrandText">${esc(S.brandTitle)}</span></small></span></a>
        <nav class="links" aria-label="Main">
          <a href="#work" data-nav="work">Portfolio</a>
          <a href="#about" data-nav="about">About</a>
          <a href="#contact" data-nav="book">Contact</a>
        </nav>
      </div>`;
    const links = webLinks();
    document.getElementById("footer").innerHTML = `
      <div class="wrap foot-in">
        <span>© ${new Date().getFullYear()} ${esc(S.name)}</span>
        <span class="places places-foot">${placesHtml()}</span>
        <span class="foot-links">
          ${links.map((l) => `<a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join("")}
          <a href="mailto:${esc(S.email)}">${esc(S.email)}</a>        </span>
      </div>`;
  }

  /* ---------- router ---------- */
  // Background color set for each part of the site: "ember", "teal", "film", or "" for no glow.
  const BG = { home: "ember", videos: "teal", work: "teal", about: "film" };
  let bgWatch = null;
  function setBg(name) {
    if (name) document.querySelector(`.g-${name}`)?.classList.add("ready"); // loads that picture the first time
    document.body.dataset.bg = name;
  }
  function pageBg(isHome, section) {
    if (bgWatch) { bgWatch.disconnect(); bgWatch = null; }
    setBg(isHome ? BG.home : section === "about" || section === "book" ? BG.about : BG.work);
    const videos = isHome && document.getElementById("homeMore");
    if (!videos) return;
    // whatever crosses the middle of the screen decides: the video sections, or the rest of the home page
    bgWatch = new IntersectionObserver((es) => setBg(es[es.length - 1].isIntersecting ? BG.videos : BG.home), { rootMargin: "-50% 0px -49% 0px" });
    bgWatch.observe(videos);
  }

  let cleanup = null;
  function route() {
    if (cleanup) { try { cleanup(); } catch { /* ignore */ } cleanup = null; }
    let key = location.hash.replace(/^#\/?/, ""); // also tolerates the older "#/work" style
    try { key = decodeURIComponent(key); } catch { /* keep as is */ }
    if (key) welcomeDone = true; // landing straight on an inner page skips the welcome for this visit

    let view, section = "";
    if (!key) view = home();
    else if (key.startsWith("p-") || key.startsWith("work/")) { view = project(key.replace(/^(p-|work\/)/, "")); section = "work"; }
    else if (key === "work" || key === "portfolio" || key.startsWith("work-")) {
      const slug = key.startsWith("work-") ? key.slice(5) : "";
      const cat = S.categories.find((c) => slugify(c.name) === slug);
      view = work(cat ? cat.name : null); section = "work";
    }
    else if (key === "about") { view = about(); section = "about"; }
    else if (key === "contact" || key === "book") { view = contact(); section = "book"; }
    else if (key === "arrange") { view = arrange(); section = ""; }
    else view = notFound();

    const isHome = !!view.home;
    document.body.classList.toggle("is-home", isHome);
    Topo.setIntensity(0.28, 0.7);

    if (!lb.hidden) closeLightbox();
    app.innerHTML = view.html;
    pageBg(isHome, section);
    document.title = view.title;
    hydrateImgs(app);
    wirePreviews(app);
    reveal(app);
    cleanup = (view.after && view.after()) || null;

    document.querySelectorAll(".links a[data-nav]").forEach((a) => a.classList.toggle("active", a.dataset.nav === section));
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    if (!isHome) app.focus({ preventScroll: true });
  }

  // Page changes close and open like a camera shutter (skipped for reduced motion, or if GSAP didn't load).
  const shutterEl = document.getElementById("shutter");
  let firstRoute = true, shuttering = false, skipShutter = false;
  function navigate() {
    if (firstRoute || !G || !shutterEl || shuttering || skipShutter) { firstRoute = false; skipShutter = false; route(); return; }
    shuttering = true;
    const top = shutterEl.querySelector(".top"), bot = shutterEl.querySelector(".bot");
    let routed = false;
    const doRoute = () => { if (!routed) { routed = true; route(); } };
    G.set(top, { yPercent: -100 });
    G.set(bot, { yPercent: 100 });
    shutterEl.classList.add("on");
    const tl = G.timeline({ onComplete: () => { shuttering = false; shutterEl.classList.remove("on"); } });
    tl.to([top, bot], { yPercent: 0, duration: 0.24, ease: "power2.in" })
      .add(doRoute)
      .to(top, { yPercent: -100, duration: 0.4, ease: "power3.out" }, "+=0.04")
      .to(bot, { yPercent: 100, duration: 0.4, ease: "power3.out" }, "<");
    setTimeout(() => { doRoute(); if (shuttering) tl.progress(1); }, 1500); // safety net if frames are paused
  }

  // Clicking the name in the top-left resets the site: back to the home page, with the intro playing again.
  function replayIntro() {
    try { sessionStorage.removeItem(WELCOME_KEY); } catch { /* storage blocked */ }
    welcomeDone = false;
    skipShutter = true; // the welcome has its own film-strip wipe, so skip the page wipe
    if (!location.hash.replace(/^#\/?/, "")) navigate(); else location.hash = "";
  }
  document.getElementById("nav").addEventListener("click", (e) => {
    if (!e.target.closest(".brand")) return;
    e.preventDefault();
    replayIntro();
  });

  // "Skip to content" should move focus, not change the page address.
  const skip = document.querySelector(".skip");
  if (skip) skip.addEventListener("click", (e) => { e.preventDefault(); app.focus(); });

  renderChrome();
  showBrandLogo("navLogo", "navBrandText"); // a logo in media/brand/ replaces the small text
  window.addEventListener("hashchange", navigate);
  navigate();
})();
