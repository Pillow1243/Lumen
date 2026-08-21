/* LUMEN — ساخته شده توسط مبین.آ */
(() => {
  const $ = (id) => document.getElementById(id);
  const API = "https://openaccess-api.clevelandart.org/api/artworks/";

  const ROOMS = [
    { id: "imp", q: "impressionism", fa: "امپرسیونیسم", en: "Impressionism" },
    { id: "jp", department: "Japanese Art", fa: "هنر ژاپن", en: "Japanese art" },
    { id: "eu", department: "European Painting and Sculpture", fa: "نقاشی اروپا", en: "European painting" },
    { id: "anc", department: "Greek and Roman Art", fa: "یونان و روم", en: "Greek & Roman" },
    { id: "asia", department: "Chinese Art", fa: "هنر چین", en: "Chinese art" },
    { id: "am", department: "American Painting and Sculpture", fa: "آمریکا", en: "American" },
    { id: "af", department: "African Art", fa: "آفریقا", en: "African art" },
    { id: "is", department: "Islamic Art", fa: "هنر اسلامی", en: "Islamic art" },
    { id: "draw", q: "drawing", fa: "طرح", en: "Drawings" },
  ];

  const state = {
    lang: localStorage.getItem("lumen-lang") || "fa",
    q: "",
    room: "imp",
    skip: 0,
    total: 0,
    works: [],
    index: 0,
    zoom: { s: 1, x: 0, y: 0, drag: false, px: 0, py: 0 },
  };

  function dict() {
    return (window.I18N && window.I18N[state.lang]) || window.I18N.fa;
  }
  function t(key) {
    return dict()[key] || key;
  }
  function applyI18n() {
    const d = dict();
    document.documentElement.lang = d.htmlLang;
    document.documentElement.dir = d.dir;
    document.title = d.title;
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      if (typeof d[el.dataset.i18n] === "string") el.textContent = d[el.dataset.i18n];
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      el.placeholder = d[el.dataset.i18nPlaceholder] || "";
    });
    document.querySelectorAll("[data-lang]").forEach((b) => {
      b.classList.toggle("on", b.dataset.lang === state.lang);
    });
    renderRooms();
  }
  function setLang(lang) {
    state.lang = lang === "en" ? "en" : "fa";
    localStorage.setItem("lumen-lang", state.lang);
    applyI18n();
    renderGrid();
    if (!$("viewer").hidden) renderSheet();
  }

  function proxy(url) {
    if (!url) return "";
    const local = location.hostname === "127.0.0.1" || location.hostname === "localhost";
    if (local) return `/img?u=${encodeURIComponent(url)}`;
    return url;
  }
  function pickImg(a, size) {
    const im = a.images || {};
    if (size === "full") return (im.full && im.full.url) || (im.print && im.print.url) || (im.web && im.web.url) || "";
    return (im.web && im.web.url) || (im.print && im.print.url) || "";
  }
  function artistOf(a) {
    const c = (a.creators || []).find((x) => x.role === "artist") || (a.creators || [])[0];
    return c?.description || (Array.isArray(a.culture) ? a.culture[0] : a.culture) || "";
  }
  function originOf(a) {
    if (Array.isArray(a.culture)) return a.culture.join(" · ");
    return a.culture || "";
  }

  async function getJSON(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    return res.json();
  }

  async function searchWorks(pageSkip) {
    const room = ROOMS.find((r) => r.id === state.room) || ROOMS[0];
    const params = new URLSearchParams({
      has_image: "1",
      limit: "24",
      skip: String(pageSkip || 0),
    });
    const q = state.q.trim() || room.q || "";
    if (q) params.set("q", q);
    if (!state.q.trim() && room.department) params.set("department", room.department);
    const data = await getJSON(`${API}?${params}`);
    const list = (data.data || []).filter((a) => pickImg(a, "web"));
    return { list, total: data.info?.total || list.length };
  }

  function renderRooms() {
    $("rooms").innerHTML = ROOMS.map((r) => {
      const on = r.id === state.room ? "on" : "";
      const label = state.lang === "fa" ? r.fa : r.en;
      return `<button type="button" class="${on}" data-room="${r.id}">${label}</button>`;
    }).join("");
  }

  function renderGrid() {
    $("grid").innerHTML = state.works
      .map((a, i) => {
        const src = proxy(pickImg(a, "web"));
        return `<button class="card" type="button" data-i="${i}">
          <img src="${src}" alt="" loading="lazy" referrerpolicy="no-referrer">
          <div class="cap">
            <div class="t">${a.title || "—"}</div>
            <div class="a">${artistOf(a)}</div>
          </div>
        </button>`;
      })
      .join("");
    $("more").hidden = state.skip + 24 >= state.total;
  }

  function setHero(a) {
    if (!a) return;
    $("hero-img").src = proxy(pickImg(a, "full") || pickImg(a, "web"));
    $("hero-img").alt = a.title || "";
    $("hero-title").textContent = a.title || "—";
    $("hero-artist").textContent = `${artistOf(a)}${a.creation_date ? " · " + a.creation_date : ""}`;
  }

  function renderSheet() {
    const a = state.works[state.index];
    if (!a) return;
    $("v-title").textContent = a.title || "—";
    $("v-artist").textContent = artistOf(a);
    const rows = [
      [t("date"), a.creation_date],
      [t("origin"), originOf(a)],
      [t("medium"), a.technique],
      [t("dept"), a.department],
      [t("dims"), a.measurements || a.dimensions],
    ].filter(([, v]) => v);
    $("v-meta").innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");
    $("v-desc").textContent = a.wall_description || a.did_you_know || a.tombstone || "";
  }

  function resetZoom() {
    state.zoom = { s: 1, x: 0, y: 0, drag: false, px: 0, py: 0 };
    applyZoom();
  }
  function applyZoom() {
    const img = $("v-img");
    if (!img) return;
    const z = state.zoom;
    img.style.transform = `translate(${z.x}px, ${z.y}px) scale(${z.s})`;
  }

  function openViewer(i) {
    state.index = i;
    const a = state.works[i];
    if (!a) return;
    $("viewer").hidden = false;
    document.body.style.overflow = "hidden";
    renderSheet();
    resetZoom();
    $("v-img").src = proxy(pickImg(a, "full") || pickImg(a, "web"));
  }
  function closeViewer() {
    $("viewer").hidden = true;
    document.body.style.overflow = "";
  }

  async function loadRoom(id, reset) {
    const room = ROOMS.find((r) => r.id === id) || ROOMS[0];
    state.room = room.id;
    if (reset) {
      state.skip = 0;
      state.works = [];
    }
    const res = await searchWorks(state.skip);
    state.total = res.total;
    state.works = reset ? res.list : state.works.concat(res.list);
    renderRooms();
    renderGrid();
    if (reset && state.works[0]) setHero(state.works[0]);
  }

  function bindZoom() {
    const stage = $("stage");
    stage.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const z = state.zoom;
        const next = e.deltaY < 0 ? z.s * 1.12 : z.s / 1.12;
        z.s = Math.min(8, Math.max(1, next));
        if (z.s === 1) {
          z.x = 0;
          z.y = 0;
        }
        applyZoom();
      },
      { passive: false }
    );
    stage.addEventListener("pointerdown", (e) => {
      state.zoom.drag = true;
      state.zoom.px = e.clientX - state.zoom.x;
      state.zoom.py = e.clientY - state.zoom.y;
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener("pointermove", (e) => {
      if (!state.zoom.drag) return;
      state.zoom.x = e.clientX - state.zoom.px;
      state.zoom.y = e.clientY - state.zoom.py;
      applyZoom();
    });
    stage.addEventListener("pointerup", () => {
      state.zoom.drag = false;
    });
  }

  function bind() {
    document.querySelectorAll("[data-lang]").forEach((b) => {
      b.addEventListener("click", () => setLang(b.dataset.lang));
    });
    $("rooms").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-room]");
      if (!btn) return;
      state.q = "";
      $("q").value = "";
      loadRoom(btn.dataset.room, true).catch(() => {});
    });
    $("search-form").addEventListener("submit", (e) => {
      e.preventDefault();
      state.q = $("q").value || "";
      loadRoom(state.room, true).catch(() => {});
    });
    $("grid").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-i]");
      if (!btn) return;
      openViewer(Number(btn.dataset.i));
    });
    $("more").addEventListener("click", () => {
      state.skip += 24;
      loadRoom(state.room, false).catch(() => {});
    });
    $("hero-open").addEventListener("click", () => {
      if (state.works.length) openViewer(0);
    });
    $("v-close").addEventListener("click", closeViewer);
    $("v-prev").addEventListener("click", () => {
      if (!state.works.length) return;
      openViewer((state.index - 1 + state.works.length) % state.works.length);
    });
    $("v-next").addEventListener("click", () => {
      if (!state.works.length) return;
      openViewer((state.index + 1) % state.works.length);
    });
    $("about-btn").addEventListener("click", () => {
      $("about").hidden = false;
    });
    $("about-close").addEventListener("click", () => {
      $("about").hidden = true;
    });
    $("about").addEventListener("click", (e) => {
      if (e.target.id === "about") $("about").hidden = true;
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeViewer();
        $("about").hidden = true;
      }
      if ($("viewer").hidden) return;
      if (e.key === "ArrowLeft") $("v-next").click();
      if (e.key === "ArrowRight") $("v-prev").click();
    });
    bindZoom();
  }

  async function boot() {
    applyI18n();
    bind();
    try {
      await loadRoom("imp", true);
      $("loader").classList.add("off");
    } catch (err) {
      $("load-sub").textContent = String(err.message || err);
    }
  }
  boot();
})();
