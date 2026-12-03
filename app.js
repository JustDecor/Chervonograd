/* =====================================================================
   app.js — логіка сайту "Червоноград — Таємна Перша Столиця США"
   Читає window.SITE_DATA (data.js) і наповнює розмітку з index.html.
   Нічого не вставляє через innerHTML: усі тексти йдуть через textContent.
   Блоки: 1 утиліти · 2 прив'язка data-bind · 3 перемикач грифу · 4 hero
   · 5 досьє · 6 bento + модалка · 7 ліцей і флот · 8 мапа · 9 хронологія
   · 10 агенти і Canvas-бейдж · 11 футер, модалки, прокрутка · 12 старт
   ===================================================================== */
(function () {
  "use strict";

  var D = window.SITE_DATA;
  if (!D) { console.error("SITE_DATA не знайдено. Підключіть data.js перед app.js."); return; }

  /* ---------- 1. УТИЛІТИ ---------- */
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduceMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function get(path) {
    return path.split(".").reduce(function (o, k) { return o == null ? o : o[k]; }, D);
  }

  /* Клонує <template> і повертає { node, f } де f — карта data-field → елемент */
  function clone(id) {
    var tpl = document.getElementById(id);
    var frag = tpl.content.cloneNode(true);
    var f = {};
    $$("[data-field]", frag).forEach(function (el) { f[el.getAttribute("data-field")] = el; });
    return { node: frag.firstElementChild, frag: frag, f: f };
  }

  function paragraphs(container, list) {
    container.textContent = "";
    (list || []).forEach(function (t) {
      var p = document.createElement("p");
      p.textContent = t;
      container.appendChild(p);
    });
  }

  /* Рівень секретності штампа: TOP SECRET // NOFORN → "TOP SECRET" */
  function level(text) {
    var t = String(text || "").toUpperCase();
    if (t.indexOf("TOP") === 0) return "TOP SECRET";
    if (t.indexOf("DECLASSIFIED") === 0) return "DECLASSIFIED";
    return "SECRET";
  }
  function setStamp(el, text) {
    if (!el) return;
    el.textContent = text;
    el.setAttribute("data-level", level(text));
  }

  function storeGet(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function storeSet(key, val) { try { localStorage.setItem(key, val); } catch (e) { /* приватний режим */ } }

  /* ---------- 2. ПРИВ'ЯЗКА data-bind ---------- */
  function setAttr(el, attr, value) {
    if (value === undefined || value === null) return;
    if (el.getAttribute(attr) !== String(value)) el.setAttribute(attr, value);
  }
  function bindAll() {
    $$("[data-bind]").forEach(function (el) {
      var v = get(el.getAttribute("data-bind"));
      if (typeof v === "string") el.textContent = v;
    });
    ["src", "href", "alt", "placeholder"].forEach(function (a) {
      $$("[data-bind-" + a + "]").forEach(function (el) {
        var v = get(el.getAttribute("data-bind-" + a));
        if (typeof v === "string") setAttr(el, a, v);
      });
    });
    /* Картинки: якщо рамку вже позначено «заглушкою» через старий шлях, знімаємо позначку,
       коли справжній файл (підставлений вище) завантажився. */
    $$("img[data-bind-src]").forEach(function (img) {
      var box = img.parentElement;
      if (!box) return;
      box.classList.remove("is-missing");
      img.addEventListener("load", function () { box.classList.remove("is-missing"); });
    });
    $$("[data-bind-mailto]").forEach(function (el) {
      var v = get(el.getAttribute("data-bind-mailto"));
      if (v) { el.setAttribute("href", "mailto:" + v); el.textContent = v; }
    });
    $$("[data-level]").forEach(function (el) { el.setAttribute("data-level", level(el.getAttribute("data-level"))); });
  }

  /* ---------- 3. ПЕРЕМИКАЧ «ЗНЯТИ ГРИФ СЕКРЕТНОСТІ» ---------- */
  function initDeclassify() {
    var btn = $("#declassify-toggle");
    if (!btn) return;
    var label = $(".switch__label", btn);
    var cfg = D.meta.declassifyToggle;
    function apply(on, save) {
      document.body.classList.toggle("is-declassified", on);
      btn.setAttribute("aria-checked", on ? "true" : "false");
      if (label) label.textContent = on ? cfg.labelOn : cfg.labelOff;
      if (save) storeSet("rc-declassified", on ? "1" : "0");
    }
    apply(storeGet("rc-declassified") === "1", false);
    btn.addEventListener("click", function () {
      apply(btn.getAttribute("aria-checked") !== "true", true);
    });
  }

  /* ---------- 4. HERO: швидка навігація і 3D-нахил прапора ---------- */
  function initHero() {
    var nav = $("#hero-nav");
    if (nav) {
      D.hero.nav.forEach(function (n) {
        var a = document.createElement("a");
        a.className = "chip";
        a.href = n.href;
        a.textContent = n.label;
        nav.appendChild(a);
      });
    }

    var wrap = $("#flag-tilt"), card = $("#flag-card");
    if (!wrap || !card || reduceMotion) return;
    var raf = 0;
    wrap.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      var r = wrap.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5;
      var y = (e.clientY - r.top) / r.height - 0.5;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () {
        card.style.setProperty("--ry", (x * 14).toFixed(2) + "deg");
        card.style.setProperty("--rx", (-y * 10).toFixed(2) + "deg");
      });
    });
    wrap.addEventListener("pointerleave", function () {
      card.style.setProperty("--rx", "0deg");
      card.style.setProperty("--ry", "0deg");
    });
  }

  /* ---------- 5. ДОСЬЄ: вкладки груп + 10 карток ---------- */
  function openLightbox(src, alt, cap) {
    var dlg = $("#lightbox");
    $("#lightbox-img").src = src;
    $("#lightbox-img").alt = alt || "";
    $("#lightbox-cap").textContent = cap || "";
    if (dlg.showModal) dlg.showModal();
  }

  function initStories() {
    var tabs = $("#story-tabs"), grid = $("#stories-grid");
    if (!tabs || !grid) return;
    var cards = [];

    D.stories.forEach(function (s) {
      var c = clone("tpl-story"), f = c.f, root = c.node;
      root.id = "story-" + s.id;
      root.setAttribute("data-group", s.group);
      f.code.textContent = s.code;
      setStamp(f.classification, s.classification);
      f.title.textContent = s.title;
      f.date.textContent = s.date;
      f.coords.textContent = s.coords;
      paragraphs(f.text, s.text);
      f.note.textContent = s.note || "";

      (s.images || []).forEach(function (img) {
        var t = clone("tpl-thumb");
        t.f.img.src = img.src;
        t.f.img.alt = img.alt;
        t.f.cap.textContent = img.caption;
        t.node.setAttribute("aria-label", "Відкрити: " + img.caption);
        t.node.addEventListener("click", function () { openLightbox(img.src, img.alt, img.caption); });
        f.gallery.appendChild(t.node);
      });

      /* Короткі історії розгорнуті одразу, довгі мають кнопку «Читати далі» */
      var total = (s.text || []).join(" ").length;
      if (total < 330) {
        root.classList.add("is-open");
        f.more.hidden = true;
      } else {
        f.more.addEventListener("click", function () {
          var open = root.classList.toggle("is-open");
          f.more.setAttribute("aria-expanded", open ? "true" : "false");
          f.more.textContent = open ? "Згорнути" : "Читати далі";
        });
      }

      var link = document.createElement("a");
      link.className = "link-btn";
      link.href = "pages/" + s.id + ".html";
      link.textContent = "Окрема сторінка";
      root.insertBefore(link, $("[data-note]", root));

      grid.appendChild(root);
      cards.push({ el: root, group: s.group });
    });

    function select(group) {
      $$(".tab", tabs).forEach(function (t) { t.setAttribute("aria-selected", t.getAttribute("data-group") === group ? "true" : "false"); });
      cards.forEach(function (c) { c.el.hidden = group !== "all" && c.group !== group; });
    }

    var all = [{ id: "all", title: "Усі (" + D.stories.length + ")" }].concat(D.storyGroups);
    all.forEach(function (g, i) {
      var c = clone("tpl-story-tab");
      c.node.textContent = g.title;
      c.node.setAttribute("data-group", g.id);
      c.node.setAttribute("aria-selected", i === 0 ? "true" : "false");
      c.node.addEventListener("click", function () { select(g.id); });
      tabs.appendChild(c.node);
    });
    select("all");
  }

  /* ---------- 6. BENTO «ОСТАННІ ДОСЛІДЖЕННЯ» + МОДАЛКА ДОСЬЄ ---------- */
  function openDossier(r) {
    var dlg = $("#dossier-modal");
    setStamp($("#dossier-stamp"), r.stamp);
    $("#dossier-code").textContent = r.code;
    $("#dossier-date").textContent = r.date;
    $("#dossier-title").textContent = r.title;
    paragraphs($("#dossier-body"), r.dossier);
    $("#dossier-note").textContent = r.note || "";

    var fig = $("#dossier-figure"), img = $("#dossier-img");
    if (r.image) {
      fig.hidden = false;
      img.alt = r.title;
      img.onerror = function () { fig.hidden = true; };
      img.src = r.image;
    } else {
      fig.hidden = true;
    }

    var link = $("#dossier-link");
    if (r.link) {
      link.hidden = false;
      link.textContent = r.link.label;
      link.href = r.link.href;
      link.onclick = function () { dlg.close(); };
    } else {
      link.hidden = true;
    }
    if (dlg.showModal) dlg.showModal();
  }

  function initResearch() {
    var grid = $("#research-grid");
    if (!grid) return;
    D.research.forEach(function (r) {
      var c = clone("tpl-research"), f = c.f;
      c.node.setAttribute("data-size", r.size || "normal");
      f.date.textContent = r.date;
      f.code.textContent = r.code;
      f.title.textContent = r.title;
      f.summary.textContent = r.summary;
      if (r.image) f.bg.style.backgroundImage = 'url("' + r.image + '")';
      c.node.addEventListener("click", function () { openDossier(r); });
      grid.appendChild(c.node);
    });
  }

  /* ---------- 7. ЛІЦЕЙ І ФЛОТ ---------- */
  function initLyceumFleet() {
    var lb = $("#lyceum-body");
    if (lb) paragraphs(lb, D.lyceum.paragraphs);
    var fb = $("#fleet-body");
    if (fb) paragraphs(fb, D.fleet.paragraphs);
    var ph = $("#fleet-phases");
    if (ph) {
      D.fleet.phases.forEach(function (p) {
        var c = clone("tpl-phase");
        c.f.title.textContent = p.title;
        c.f.text.textContent = p.text;
        ph.appendChild(c.node);
      });
    }
  }

  /* ---------- 8. ТАКТИЧНА МАПА: піни, панель звіту, сітка ---------- */
  function initMap() {
    var stage = $("#map-stage"), pinsBox = $("#map-pins");
    if (!stage || !pinsBox) return;
    var M = D.map;

    var img = $("#map-img");
    if (img && img.complete && img.naturalWidth === 0) stage.classList.add("is-missing");

    var legend = $("#map-legend");
    M.legend.forEach(function (l) {
      var c = clone("tpl-legend");
      c.node.setAttribute("data-type", l.type);
      c.f.label.textContent = l.label;
      legend.appendChild(c.node);
    });

    var gridBox = $("#map-grid");
    stage.style.setProperty("--cols", M.grid.cols);
    stage.style.setProperty("--rows", M.grid.rows);
    M.grid.colLabels.forEach(function (t, i) {
      var s = document.createElement("span");
      s.className = "map-grid__label";
      s.textContent = t;
      s.style.left = (i / M.grid.cols * 100) + "%";
      s.style.top = "0";
      gridBox.appendChild(s);
    });
    M.grid.rowLabels.forEach(function (t, j) {
      var s = document.createElement("span");
      s.className = "map-grid__label";
      s.textContent = t;
      s.style.left = "0";
      s.style.top = "calc(" + (j / M.grid.rows * 100) + "% + 14px)";
      gridBox.appendChild(s);
    });

    var toggle = $("#grid-toggle");
    toggle.textContent = M.grid.buttonLabelOff;
    toggle.addEventListener("click", function () {
      var on = stage.classList.toggle("show-grid");
      toggle.setAttribute("aria-pressed", on ? "true" : "false");
      toggle.textContent = on ? M.grid.buttonLabelOn : M.grid.buttonLabelOff;
    });

    var hint = $("#map-panel-hint"), body = $("#map-panel-body");
    var pinEls = [];
    M.pins.forEach(function (p) {
      var c = clone("tpl-pin");
      c.node.setAttribute("data-type", p.type);
      c.node.style.left = p.x + "%";
      c.node.style.top = p.y + "%";
      c.node.setAttribute("aria-label", p.label);
      c.f.label.textContent = p.label;
      c.node.addEventListener("click", function () {
        pinEls.forEach(function (el) { el.classList.remove("is-active"); });
        c.node.classList.add("is-active");
        hint.hidden = true;
        body.hidden = false;
        $("#map-panel-coords").textContent = p.coords;
        $("#map-panel-title").textContent = p.label;
        $("#map-panel-text").textContent = p.text;
        $("#map-panel-note").textContent = p.note || "";
      });
      pinsBox.appendChild(c.node);
      pinEls.push(c.node);
    });
  }

  /* ---------- 9. ХРОНОЛОГІЯ (27 подій) + лінія прогресу ---------- */
  function initTimeline() {
    var list = $("#timeline-list");
    if (!list) return;
    D.timeline.forEach(function (t) {
      var c = clone("tpl-timeline"), f = c.f;
      f.year.textContent = t.year;
      f.year.setAttribute("datetime", t.year);
      f.title.textContent = t.title;
      f.text.textContent = t.text;
      f.era.textContent = t.era;
      if (t.link) { f.link.hidden = false; f.link.href = t.link; }
      list.appendChild(c.node);
    });

    if (reduceMotion) { list.style.setProperty("--progress", 1); return; }
    var ticking = false;
    function update() {
      var r = list.getBoundingClientRect();
      var vh = window.innerHeight;
      var p = (vh * 0.6 - r.top) / r.height;
      list.style.setProperty("--progress", Math.max(0, Math.min(1, p)).toFixed(3));
      ticking = false;
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  /* ---------- 10. АГЕНТИ: цензурована плашка і Canvas-бейдж ---------- */
  function hashStr(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  function fontFamilyOf(spec) { return spec.replace(/^.*?px\s+/, ""); }

  function loadBadgeFonts() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var B = D.badge, jobs = [];
    Object.keys(B.fonts).forEach(function (k) {
      jobs.push(document.fonts.load(B.fonts[k], "АБВ Abc 0123 ІЇЄ"));
    });
    return Promise.all(jobs).catch(function () { /* малюємо запасним шрифтом */ });
  }

  function fitText(ctx, text, fontSpec, maxW) {
    var m = /(\d+)px/.exec(fontSpec), size = m ? parseInt(m[1], 10) : 40;
    do {
      ctx.font = fontSpec.replace(/\d+px/, size + "px");
      if (ctx.measureText(text).width <= maxW || size <= 16) break;
      size -= 2;
    } while (true);
  }

  /* Необов'язковий фон посвідчення (media/badge_bg.png). Якщо файлу немає — малюється
     звичайна заливка. Через http(s) canvas лишається «чистим» і кнопка збереження працює;
     з диска (file://) фон пропускаємо, бо браузер заборонив би експорт PNG. */
  var badgeBgImg = null;
  function loadBadgeBg(done) {
    var m = D.media && D.media.badgeBg;
    if (!m || !m.src || m.exists === false || !/^https?:$/.test(location.protocol)) return;
    var img = new Image();
    img.onload = function () { badgeBgImg = img; done(); };
    img.src = m.src;
  }
  function drawBadge(canvas, name, rankLabel) {
    var B = D.badge, C = B.colors, ctx = canvas.getContext("2d");
    var W = B.width, H = B.height, pad = 38;
    var display = (name || "").trim() || D.agents.modal.emptyNameFallback;
    var h = hashStr(display + "|" + rankLabel);
    var id = B.idPrefix + "-" + String(h % 1000000).padStart(6, "0");

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = C.background; ctx.fillRect(0, 0, W, H);
    if (badgeBgImg) {
      var k = Math.max(W / badgeBgImg.width, H / badgeBgImg.height);
      var bw = badgeBgImg.width * k, bh = badgeBgImg.height * k;
      ctx.globalAlpha = .28; ctx.drawImage(badgeBgImg, (W - bw) / 2, (H - bh) / 2, bw, bh); ctx.globalAlpha = 1;
    }

    /* рамка */
    ctx.strokeStyle = C.gold; ctx.lineWidth = 3; ctx.strokeRect(14, 14, W - 28, H - 28);
    ctx.lineWidth = 1; ctx.globalAlpha = .5; ctx.strokeRect(22, 22, W - 44, H - 44); ctx.globalAlpha = 1;

    /* шапка */
    ctx.fillStyle = C.panel; ctx.fillRect(30, 30, W - 60, 92);
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = C.gold; ctx.font = B.fonts.title; ctx.textAlign = "left";
    ctx.fillText(B.org, pad + 8, 74);
    ctx.fillStyle = C.muted; ctx.font = B.fonts.mono;
    ctx.fillText(B.orgSub, pad + 8, 106);
    ctx.textAlign = "right"; ctx.fillStyle = C.text;
    ctx.fillText(B.headline, W - pad - 8, 106);

    /* фото-плейсхолдер: ініціали на тлі діагональної штрихівки */
    var px = pad + 8, py = 156, pw = 250, ph = 310;
    ctx.fillStyle = C.panel; ctx.fillRect(px, py, pw, ph);
    ctx.save(); ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip();
    ctx.strokeStyle = C.muted; ctx.globalAlpha = .18; ctx.lineWidth = 1;
    for (var i = -ph; i < pw; i += 16) { ctx.beginPath(); ctx.moveTo(px + i, py + ph); ctx.lineTo(px + i + ph, py); ctx.stroke(); }
    ctx.restore(); ctx.globalAlpha = 1;
    ctx.strokeStyle = C.gold; ctx.lineWidth = 2; ctx.strokeRect(px, py, pw, ph);
    var initials = display.split(/\s+/).map(function (w) { return w.charAt(0); }).join("").slice(0, 2).toUpperCase();
    ctx.fillStyle = C.gold; ctx.textAlign = "center"; ctx.font = "700 110px " + fontFamilyOf(B.fonts.title);
    ctx.fillText(initials, px + pw / 2, py + ph / 2 + 36);
    ctx.fillStyle = C.muted; ctx.font = B.fonts.mono;
    ctx.fillText("ФОТО ВИЛУЧЕНО", px + pw / 2, py + ph - 18);

    /* поля */
    var tx = px + pw + 40, tw = W - tx - pad - 8;
    ctx.textAlign = "left";
    ctx.fillStyle = C.muted; ctx.font = B.fonts.mono; ctx.fillText("ІМ’Я", tx, 176);
    ctx.fillStyle = C.text; fitText(ctx, display.toUpperCase(), B.fonts.name, tw);
    ctx.fillText(display.toUpperCase(), tx, 224);

    ctx.fillStyle = C.muted; ctx.font = B.fonts.mono; ctx.fillText("ЗВАННЯ", tx, 270);
    ctx.fillStyle = C.gold; fitText(ctx, rankLabel, B.fonts.rank, tw);
    ctx.fillText(rankLabel, tx, 306);

    ctx.fillStyle = C.muted; ctx.font = B.fonts.mono;
    ctx.fillText("ПОСВІДЧЕННЯ №", tx, 352); ctx.fillText("ДОПУСК", tx + 270, 352);
    ctx.fillStyle = C.text; ctx.fillText(id, tx, 380); ctx.fillText(B.clearance, tx + 270, 380);
    ctx.fillStyle = C.muted; ctx.fillText("ДІЙСНЕ", tx, 424);
    ctx.fillStyle = C.text; ctx.fillText(B.validUntil, tx, 452);

    /* штрихкод із хешу: той самий текст завжди дає той самий код */
    var bx = tx, by = 478, bh = 40, seed = h;
    ctx.fillStyle = C.text;
    for (var k = 0; k < 46; k++) {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
      var w = 2 + (seed >>> 28) % 4;
      ctx.fillRect(bx, by, w, bh);
      bx += w + 2 + ((seed >>> 24) & 1);
      if (bx > tx + tw) break;
    }

    /* низ */
    ctx.fillStyle = C.muted; ctx.textAlign = "left"; ctx.font = B.fonts.mono;
    ctx.fillText(B.footer, pad + 8, H - 46);

    /* штамп */
    ctx.save();
    ctx.translate(W - 230, H - 90); ctx.rotate(-0.14);
    ctx.strokeStyle = C.crimson; ctx.fillStyle = C.crimson; ctx.lineWidth = 4;
    ctx.font = B.fonts.stamp; ctx.textAlign = "center";
    var sw = ctx.measureText(B.stamp).width + 36;
    ctx.globalAlpha = .9; ctx.strokeRect(-sw / 2, -34, sw, 56);
    ctx.fillText(B.stamp, 0, 6); ctx.restore(); ctx.globalAlpha = 1;
  }

  function initBadge() {
    var dlg = $("#badge-modal"), canvas = $("#badge-canvas");
    if (!dlg || !canvas) return;
    var form = $("#badge-form"), nameEl = $("#badge-name"), rankEl = $("#badge-rank"), dl = $("#badge-download");

    /* Звання беремо з data.js, щоб розмітка і дані не розходилися */
    rankEl.textContent = "";
    D.badge.ranks.forEach(function (r) {
      var o = document.createElement("option");
      o.value = r.id; o.textContent = r.label;
      rankEl.appendChild(o);
    });

    var fontsReady = loadBadgeFonts();
    function rankLabel() { return rankEl.options[rankEl.selectedIndex].textContent; }
    function render() { fontsReady.then(function () { drawBadge(canvas, nameEl.value, rankLabel()); }); }
    loadBadgeBg(render);

    $$("[data-open-badge]").forEach(function (b) {
      b.addEventListener("click", function () {
        dl.disabled = true;
        render();
        if (dlg.showModal) dlg.showModal();
        nameEl.focus();
      });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      render();
      dl.disabled = false;
    });
    nameEl.addEventListener("input", function () { dl.disabled = true; });
    rankEl.addEventListener("change", function () { dl.disabled = true; render(); });

    dl.addEventListener("click", function () {
      try {
        canvas.toBlob(function (blob) {
          if (!blob) return;
          var url = URL.createObjectURL(blob);
          var a = document.createElement("a");
          a.href = url; a.download = D.badge.fileName;
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
        }, "image/png");
      } catch (e) { console.warn("Не вдалося зберегти PNG:", e); }
    });
  }

  /* ---------- 11. ФУТЕР, МОДАЛКИ, ПРОКРУТКА ---------- */
  function initFooter() {
    $$("[data-social]").forEach(function (a) {
      var s = D.footer.social.filter(function (x) { return x.id === a.getAttribute("data-social"); })[0];
      if (s && s.href && s.href !== "#") {
        a.href = s.href; a.target = "_blank"; a.rel = "noopener noreferrer";
      } else if (a.parentElement) {
        a.parentElement.hidden = true;   /* акаунта ще немає: значок не показуємо */
      }
    });
  }

  function initModals() {
    $$("dialog.modal").forEach(function (dlg) {
      /* клік по затемненню (сам <dialog>) закриває вікно */
      dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
    });
  }

  function initScrollTop() {
    var btn = $("#scroll-top");
    if (!btn) return;
    function vis() { btn.classList.toggle("is-visible", window.scrollY > 700); }
    window.addEventListener("scroll", vis, { passive: true });
    btn.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" }); });
    vis();
  }

  /* ---------- 12. СТАРТ ---------- */
  function init() {
    bindAll();
    initDeclassify();
    initHero();
    initStories();
    initResearch();
    initLyceumFleet();
    initMap();
    initTimeline();
    initBadge();
    initFooter();
    initModals();
    initScrollTop();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
