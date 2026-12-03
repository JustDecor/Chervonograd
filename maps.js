/* =====================================================================
   maps.js — інтерактивний перегляд мап на сторінці pages/maps.html
   Читає window.SITE_DATA.maps (data.js). Для кожного блоку
   <div class="mv" data-map-id="..."> будує мапу з масштабуванням, перетягуванням,
   координатною сіткою, пінами, звітом і повноекранним режимом.
   Нічого не вставляє через innerHTML: усі тексти йдуть через textContent.
   Керування: кнопки + / −, перетягування, подвійний клік, Ctrl + коліщатко,
   щипок двома пальцями, клавіші + − 0 і стрілки (коли мапа в фокусі).
   ===================================================================== */
(function () {
  "use strict";

  var D = window.SITE_DATA;
  if (!D) { console.error("SITE_DATA не знайдено. Підключіть data.js перед maps.js."); return; }
  var MAPS = D.maps || [D.map];
  var MIN = 1, MAX = 6;
  /* maps.js працює зі сторінки pages/maps.html, тому шляхи з data.js ("./media/…") ведуть на рівень вище */
  function up(src) { return /^\.\//.test(src) ? "." + src : src; }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function button(label, title) {
    var b = el("button", "btn btn--ghost mv__btn", label);
    b.type = "button";
    if (title) { b.title = title; b.setAttribute("aria-label", title); }
    return b;
  }

  Array.prototype.slice.call(document.querySelectorAll(".mv[data-map-id]")).forEach(function (root) {
    var id = root.getAttribute("data-map-id");
    var m = MAPS.filter(function (x) { return x.id === id; })[0];
    if (m) build(root, m);
  });

  function build(root, m) {
    root.textContent = "";
    root.classList.add("is-ready");

    /* ---------- панель керування ---------- */
    var bar = el("div", "mv__bar");
    var tools = el("div", "mv__tools");
    var bIn = button("+", "Збільшити"), bOut = button("−", "Зменшити"), bReset = button("Скинути", "Скинути масштаб");
    var level = el("span", "mv__level mono", "×1.0");
    var bGrid = button(m.grid.buttonLabelOff);
    bGrid.setAttribute("aria-pressed", "false");
    var bFs = button("На весь екран");
    var full = el("a", "btn btn--ghost mv__btn", "Відкрити оригінал");
    full.href = up(m.image.full || m.image.src);
    full.target = "_blank"; full.rel = "noopener noreferrer";
    [bOut, level, bIn, bReset, bGrid, bFs, full].forEach(function (n) { tools.appendChild(n); });
    bar.appendChild(tools);
    root.appendChild(bar);

    var legend = el("ul", "legend");
    legend.setAttribute("aria-label", "Легенда мапи");
    (m.legend || D.map.legend).forEach(function (l) {
      var li = el("li", "legend__item mono");
      li.setAttribute("data-type", l.type);
      li.appendChild(el("span", null, l.label));
      legend.appendChild(li);
    });
    root.appendChild(legend);

    /* ---------- вікно перегляду ---------- */
    var vp = el("div", "mv__viewport");
    var frame = el("div", "mv__frame");
    frame.tabIndex = 0;
    frame.setAttribute("role", "group");
    frame.setAttribute("aria-label", m.title + ". Мапа з масштабуванням. Клавіші: плюс, мінус, нуль і стрілки.");
    var content = el("div", "mv__content");
    content.style.setProperty("--cols", m.grid.cols);
    content.style.setProperty("--rows", m.grid.rows);

    var img = document.createElement("img");
    img.className = "mv__img";
    img.src = up(m.image.full || m.image.src);
    img.alt = m.image.alt || "";
    img.draggable = false;
    content.appendChild(img);

    var grid = el("div", "map-grid");
    grid.setAttribute("aria-hidden", "true");
    m.grid.colLabels.forEach(function (t, i) {
      var s = el("span", "map-grid__label", t);
      s.style.left = (i / m.grid.cols * 100) + "%"; s.style.top = "0";
      grid.appendChild(s);
    });
    m.grid.rowLabels.forEach(function (t, j) {
      var s = el("span", "map-grid__label", t);
      s.style.left = "0"; s.style.top = "calc(" + (j / m.grid.rows * 100) + "% + 14px)";
      grid.appendChild(s);
    });
    content.appendChild(grid);

    var pinsBox = el("div", "map-pins");
    content.appendChild(pinsBox);
    frame.appendChild(content);
    vp.appendChild(frame);
    root.appendChild(vp);

    /* ---------- звіт під мапою ---------- */
    var panel = el("div", "mv__panel map-panel");
    panel.setAttribute("aria-live", "polite");
    var hint = el("p", "map-panel__hint mono", "Оберіть пін на мапі, щоб відкрити польовий звіт.");
    var body = el("div", "map-panel__body");
    body.hidden = true;
    var pCoords = el("p", "mono map-panel__coords");
    var pTitle = el("h3", "map-panel__title");
    var pText = el("p");
    var pNote = el("aside", "doc__note");
    pNote.appendChild(el("span", "doc__note-label mono", "Примітка на полях"));
    var pNoteText = el("p");
    pNote.appendChild(pNoteText);
    [pCoords, pTitle, pText, pNote].forEach(function (n) { body.appendChild(n); });
    panel.appendChild(hint); panel.appendChild(body);
    root.appendChild(panel);

    /* ---------- піни ---------- */
    var pinEls = {};
    function selectPin(p, scroll) {
      Object.keys(pinEls).forEach(function (k) { pinEls[k].classList.remove("is-active"); });
      pinEls[p.id].classList.add("is-active");
      hint.hidden = true; body.hidden = false;
      pCoords.textContent = p.coords;
      pTitle.textContent = p.label;
      pText.textContent = p.text;
      pNoteText.textContent = p.note || "";
      pNote.hidden = !p.note;
      if (scroll) panel.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    m.pins.forEach(function (p) {
      var b = el("button", "pin");
      b.type = "button";
      b.setAttribute("data-type", p.type);
      b.style.left = p.x + "%"; b.style.top = p.y + "%";
      b.setAttribute("aria-label", p.label);
      b.appendChild(el("span", "pin__ping")).setAttribute("aria-hidden", "true");
      b.appendChild(el("span", "pin__dot")).setAttribute("aria-hidden", "true");
      b.appendChild(el("span", "pin__label mono", p.label));
      b.addEventListener("click", function () { selectPin(p, false); });
      pinsBox.appendChild(b);
      pinEls[p.id] = b;
    });

    /* ---------- масштаб і зсув ---------- */
    var s = 1, tx = 0, ty = 0;
    function apply() {
      var W = frame.clientWidth, H = frame.clientHeight;
      tx = Math.min(0, Math.max(W - W * s, tx));
      ty = Math.min(0, Math.max(H - H * s, ty));
      content.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + s + ")";
      content.style.setProperty("--s", s);
      level.textContent = "×" + s.toFixed(1);
      frame.classList.toggle("is-zoomed", s > 1.001);
      bOut.disabled = s <= MIN + 0.001;
      bIn.disabled = s >= MAX - 0.001;
    }
    function zoomAt(cx, cy, ns) {
      ns = Math.max(MIN, Math.min(MAX, ns));
      var k = ns / s;
      tx = cx - (cx - tx) * k;
      ty = cy - (cy - ty) * k;
      s = ns;
      apply();
    }
    function center() { return [frame.clientWidth / 2, frame.clientHeight / 2]; }
    bIn.addEventListener("click", function () { var c = center(); zoomAt(c[0], c[1], s * 1.5); });
    bOut.addEventListener("click", function () { var c = center(); zoomAt(c[0], c[1], s / 1.5); });
    bReset.addEventListener("click", function () { s = 1; tx = 0; ty = 0; apply(); });

    bGrid.addEventListener("click", function () {
      var on = root.classList.toggle("show-grid");
      bGrid.setAttribute("aria-pressed", on ? "true" : "false");
      bGrid.textContent = on ? m.grid.buttonLabelOn : m.grid.buttonLabelOff;
    });

    if (vp.requestFullscreen) {
      bFs.addEventListener("click", function () {
        if (document.fullscreenElement === vp) document.exitFullscreen();
        else vp.requestFullscreen().catch(function () {});
      });
      document.addEventListener("fullscreenchange", function () {
        bFs.textContent = document.fullscreenElement === vp ? "Вийти з повного екрана" : "На весь екран";
        apply();
      });
    } else {
      bFs.hidden = true;
    }

    /* перетягування та щипок */
    var pts = {}, last = null;
    function count() { return Object.keys(pts).length; }
    function dist() {
      var k = Object.keys(pts);
      var a = pts[k[0]], b = pts[k[1]];
      return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    }
    frame.addEventListener("pointerdown", function (e) {
      if (e.target.closest(".pin")) return;
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { frame.setPointerCapture(e.pointerId); } catch (err) { /* не критично */ }
      last = count() === 2 ? dist() : null;
    });
    frame.addEventListener("pointermove", function (e) {
      var p = pts[e.pointerId];
      if (!p) return;
      var r = frame.getBoundingClientRect();
      if (count() === 2) {
        p.x = e.clientX; p.y = e.clientY;
        var cur = dist();
        if (last && last.d > 0) zoomAt(cur.x - r.left, cur.y - r.top, s * cur.d / last.d);
        last = cur;
      } else if (s > 1.001) {
        tx += e.clientX - p.x; ty += e.clientY - p.y;
        p.x = e.clientX; p.y = e.clientY;
        apply();
      }
    });
    function release(e) { delete pts[e.pointerId]; last = null; }
    frame.addEventListener("pointerup", release);
    frame.addEventListener("pointercancel", release);

    frame.addEventListener("wheel", function (e) {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      var r = frame.getBoundingClientRect();
      zoomAt(e.clientX - r.left, e.clientY - r.top, s * Math.exp(-e.deltaY * 0.0025));
    }, { passive: false });

    frame.addEventListener("dblclick", function (e) {
      if (e.target.closest(".pin")) return;
      var r = frame.getBoundingClientRect();
      zoomAt(e.clientX - r.left, e.clientY - r.top, s >= MAX - 0.001 ? 1 : s * 2);
    });

    frame.addEventListener("keydown", function (e) {
      var step = 48, c = center();
      if (e.key === "+" || e.key === "=") zoomAt(c[0], c[1], s * 1.5);
      else if (e.key === "-" || e.key === "_") zoomAt(c[0], c[1], s / 1.5);
      else if (e.key === "0") { s = 1; tx = 0; ty = 0; apply(); }
      else if (s > 1.001 && e.key === "ArrowLeft") { tx += step; apply(); }
      else if (s > 1.001 && e.key === "ArrowRight") { tx -= step; apply(); }
      else if (s > 1.001 && e.key === "ArrowUp") { ty += step; apply(); }
      else if (s > 1.001 && e.key === "ArrowDown") { ty -= step; apply(); }
      else return;
      e.preventDefault();
    });

    window.addEventListener("resize", apply);
    apply();

    /* посилання виду maps.html#pin-trap одразу відкриває потрібний пін */
    function fromHash() {
      var h = decodeURIComponent(location.hash.replace(/^#/, ""));
      var p = m.pins.filter(function (x) { return x.id === h; })[0];
      if (p) selectPin(p, true);
    }
    window.addEventListener("hashchange", fromHash);
    fromHash();
  }
})();
