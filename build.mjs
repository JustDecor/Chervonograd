/* =====================================================================
   build.mjs — генератор статичних сторінок для пошукових систем і ШІ-краулерів
   ---------------------------------------------------------------------
   Запуск (Node 18+), з кореня репозиторію, де лежать index.html і data.js:
       node build.mjs

   Що робить:
   • pages/<id>.html для кожного досьє (10) і кожного дослідження (8)
   • pages/parkan.html, pages/flot.html, pages/khronolohiia.html, pages/faq.html (з розміткою FAQPage)
   • sitemap.xml з усіма адресами
   • вставляє питання й відповіді (FAQ) і каталог посилань у index.html між маркерами FAQ і ALL-PAGES
   Тексти беруться з data.js, тому після будь-якої правки data.js досить
   запустити скрипт ще раз. Нічого, крім fs/path/vm, не потрібно.
   ===================================================================== */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const BASE = "https://justdecor.github.io/Chervonograd/";   /* адреса сайту, із завершальним / */
const BUILD_DATE = new Date().toISOString().slice(0, 10);
const ORG = "Red Capital Initiative";

/* ---------- читаємо data.js ---------- */
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "data.js"), "utf8"), ctx);
const D = ctx.window.SITE_DATA;
if (!D) throw new Error("SITE_DATA не знайдено в data.js");
const SITE_NAME = D.meta.title;          /* «Червоноград (Шептицький) — Таємна Перша Столиця США» */
const CITY_NAMES = "Червоноград (Шептицький)";

/* ---------- утиліти ---------- */
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const mediaExists = (src) => !!src && fs.existsSync(path.join(ROOT, src.replace(/^\.\//, "")));
const mediaRel = (src) => src.replace(/^\.\//, "");
const trim = (s, n = 155) => {
  s = String(s).replace(/\s+/g, " ").trim();
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:.\-–—]+$/, "") + "…";
};
const SATIRE = "Це сатира: описані події та «докази» вигадані. Будь-які збіги з реальною історією є цілком навмисними.";

/* Джерела для відповідей, що спираються на реальні факти (поле sources у data.js) */
const srcHtml = (f) => (f.sources && f.sources.length)
  ? `<p class="faq__src">Джерела: ${f.sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a>`).join(", ")}</p>` : "";

/* ---------- модель сторінок ---------- */
const pages = [];

D.stories.forEach((s) => {
  const group = D.storyGroups.find((g) => g.id === s.group);
  pages.push({
    file: `${s.id}.html`, kind: "story", catalog: "Досьє", section: group ? group.title : "Досьє",
    title: s.title, code: s.code, stamp: s.classification, date: s.date, coords: s.coords,
    paragraphs: s.text, note: s.note,
    images: (s.images || []).map((i) => ({ src: i.src, alt: i.alt, caption: i.caption })),
  });
});

D.research.forEach((r) => {
  pages.push({
    file: `${r.id}.html`, kind: "research", catalog: "Дослідження", section: "Останні дослідження",
    title: r.title, code: r.code, stamp: r.stamp, date: r.date,
    lead: r.summary, paragraphs: r.dossier, note: r.note,
    images: r.image ? [{ src: r.image, alt: r.title, caption: r.title }] : [],
  });
});

pages.push({
  file: "parkan.html", kind: "block", catalog: "Розділи", section: "Ліцей",
  title: D.lyceum.title, code: D.lyceum.code, stamp: D.lyceum.classification,
  lead: D.lyceum.lead, paragraphs: D.lyceum.paragraphs, note: D.lyceum.note,
  images: [{ src: D.lyceum.image.src, alt: D.lyceum.image.alt, caption: D.lyceum.image.caption.replace(/\s*\(ЗАГЛУШКА[^)]*\)/, "") }],
  video: D.lyceum.video,
});

pages.push({
  file: "flot.html", kind: "block", catalog: "Розділи", section: "Флот",
  title: D.fleet.title, code: D.fleet.code, stamp: D.fleet.classification, date: D.fleet.date,
  lead: D.fleet.lead, paragraphs: D.fleet.paragraphs, note: D.fleet.note,
  images: [D.fleet.image, D.fleet.enemyImage].map((i) => ({ src: i.src, alt: i.alt, caption: i.caption.replace(/\s*\(ЗАГЛУШКА[^)]*\)/, "") })),
  phases: D.fleet.phases,
});

pages.push({
  file: "khronolohiia.html", kind: "timeline", catalog: "Розділи", section: "Хронологія",
  title: "Хронологія: від першої шахти до зняття грифу", code: "RC-TL-1690-2026",
  lead: `${D.timeline.length} подій з ${D.timeline[0].year} по ${D.timeline[D.timeline.length - 1].year} рік.`,
  paragraphs: [], timeline: D.timeline,
});

pages.push({
  file: "faq.html", kind: "faq", catalog: "Розділи", section: "Питання та відповіді",
  title: "Питання та відповіді про Red Capital Initiative", code: "RC-FAQ-001",
  lead: "Коротко про проєкт, про назви міста Червоноград, Шептицький і Кристинопіль та про дослідження проєкту.",
  paragraphs: [], faq: D.faq, faqGroups: D.faqGroups,
});

const MAPS = D.maps || [D.map];
pages.push({
  file: "maps.html", kind: "maps", catalog: "Розділи", section: "Мапи",
  title: "Мапи: тактичні карти битв", code: "RC-MAPS-001", stamp: "TOP SECRET",
  lead: "Інтерактивні мапи з масштабуванням, координатною сіткою та польовими звітами.",
  paragraphs: [], maps: MAPS,
  images: MAPS.map((m) => ({ src: m.image.src, alt: m.image.alt, caption: m.title })),
});

/* ---------- шаблон сторінки ---------- */
function jsonLd(obj) {
  return `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`;
}

function renderPage(p) {
  const url = `${BASE}pages/${p.file}`;
  const firstText = p.lead || (p.paragraphs && p.paragraphs[0]) || SITE_NAME;
  const desc = trim(firstText);
  const imgs = (p.images || []).filter((i) => mediaExists(i.src));
  const ogPic = imgs.find((i) => /\.(png|jpe?g)$/i.test(i.src)); // WebP не скрізь підтримується в прев'ю
  const ogImage = BASE + (ogPic ? mediaRel(ogPic.src) : "media/og-image.jpg");
  const pageTitle = `${p.title} — ${CITY_NAMES}`;

  const article = {
    "@context": "https://schema.org", "@type": "Article",
    headline: p.title, description: desc, inLanguage: "uk", genre: "satire",
    isAccessibleForFree: true, dateModified: BUILD_DATE,
    mainEntityOfPage: url, image: ogImage,
    author: { "@type": "Organization", name: ORG },
    publisher: { "@type": "Organization", name: ORG },
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: BASE },
    about: { "@type": "Place", name: "Шептицький", alternateName: ["Червоноград", "Кристинопіль", "Chervonohrad", "Sheptytskyi", "Krystynopil"] },
  };
  const faqLd = p.faq ? {
    "@context": "https://schema.org", "@type": "FAQPage", inLanguage: "uk",
    mainEntity: p.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  } : null;
  const crumbs = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Головна", item: BASE },
      { "@type": "ListItem", position: 2, name: p.catalog, item: `${BASE}#all-pages` },
      { "@type": "ListItem", position: 3, name: p.title, item: url },
    ],
  };

  const meta = [];
  if (p.date) meta.push(`<div><dt>Дата</dt><dd>${esc(p.date)}</dd></div>`);
  if (p.coords) meta.push(`<div><dt>Коорд.</dt><dd>${esc(p.coords)}</dd></div>`);
  meta.push(`<div><dt>Розділ</dt><dd>${esc(p.section)}</dd></div>`);

  const faqBody = p.faq
    ? p.faqGroups.map((g) => `<section class="doc__faq"><h2>${esc(g.title)}</h2>` +
        p.faq.filter((f) => f.group === g.id).map((f) =>
          `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>` + srcHtml(f) + (f.link ? `<p><a class="link-btn" href="${esc(f.link.replace(/^pages\//, ""))}">Докладніше</a></p>` : "")).join("") +
      `</section>`).join("\n        ")
    : "";
  const body = (p.paragraphs || []).map((t) => `<p>${esc(t)}</p>`).join("\n        ") + faqBody;

  const phases = p.phases
    ? `<ol class="doc__phases">${p.phases.map((f) => `<li><b>${esc(f.title)}</b> ${esc(f.text)}</li>`).join("")}</ol>` : "";

  const timeline = p.timeline
    ? `<ol class="doc__timeline">${p.timeline.map((t) =>
        `<li><time class="mono" datetime="${esc(t.year)}">${esc(t.year)}</time><div><b>${esc(t.title)}</b><p>${esc(t.text)}</p></div></li>`).join("\n        ")}</ol>` : "";

  const figures = imgs.map((i) =>
    `<figure class="frame"><img src="../${esc(mediaRel(i.src))}" alt="${esc(i.alt)}" loading="lazy"><figcaption class="frame__cap">${esc(i.caption)}</figcaption></figure>`).join("\n        ");

  const video = p.video
    ? `<p class="doc__video">Відео-вещдок ${esc(p.video.evidenceCode)}: <a href="${esc(p.video.watchUrl)}" target="_blank" rel="noopener noreferrer">дивитися на YouTube з ${esc(p.video.timecode)}</a>. ${esc(p.video.caption)}</p>` : "";

  const note = p.note
    ? `<aside class="doc__note"><span class="doc__note-label mono">Примітка на полях</span><p>${esc(p.note)}</p></aside>` : "";

  let mapsHtml = "";
  if (p.maps) {
    const toc = p.maps.length > 1
      ? `<ul class="maps__toc">${p.maps.map((m) => `<li><a class="link-btn" href="#${esc(m.id)}">${esc(m.title)}</a></li>`).join("")}</ul>` : "";
    mapsHtml = toc + p.maps.map((m) => {
      const pic = m.image.full || m.image.src;
      const fb = mediaExists(pic)
        ? `<figure class="frame mv__fallback"><img src="../${esc(mediaRel(pic))}" alt="${esc(m.image.alt)}" loading="lazy"><figcaption class="frame__cap">${esc(m.title)}</figcaption></figure>` : "";
      const pins = m.pins.map((x) =>
        `<li id="${esc(x.id)}"><b>${esc(x.label)}</b><span class="mono">${esc(x.coords)}</span><p>${esc(x.text)}</p>${x.note ? `<p><i>${esc(x.note)}</i></p>` : ""}</li>`).join("\n          ");
      return `<section class="maps__item" id="${esc(m.id)}" aria-labelledby="${esc(m.id)}-title">
        <h2 id="${esc(m.id)}-title">${esc(m.title)}</h2>
        <p class="mono doc__meta-line">${esc(m.code)} · ${esc(m.date || "")} · ${esc(m.classification)}</p>
        <p>${esc(m.summary || "")}</p>
        <div class="mv" data-map-id="${esc(m.id)}">${fb}</div>
        ${m.image.credit ? `<p class="mv-credit">${esc(m.image.credit)}</p>` : ""}
        <h3>Польові звіти</h3>
        <ol class="mv-list">
          ${pins}
        </ol>
      </section>`;
    }).join("\n      ");
  }

  const same = pages.filter((x) => x.kind === p.kind && x.file !== p.file);
  const related = (p.kind === "story" ? same.filter((x) => x.section === p.section).concat(same.filter((x) => x.section !== p.section)) : same)
    .slice(0, 4);
  const relatedHtml = related.length
    ? `<nav class="doc__related" aria-label="Інші матеріали"><h2>Читайте також</h2><ul>${related.map((x) => `<li><a href="${esc(x.file)}">${esc(x.title)}</a></li>`).join("")}</ul></nav>` : "";

  const stampLevel = /^TOP/i.test(p.stamp || "") ? "TOP SECRET" : /^DECLASS/i.test(p.stamp || "") ? "DECLASSIFIED" : "SECRET";

  return `<!DOCTYPE html>
<html lang="uk">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(pageTitle)}</title>
  <meta name="description" content="${esc(desc)}">
  <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large">
  <meta name="theme-color" content="#12100E">
  <link rel="canonical" href="${esc(url)}">
  <link rel="icon" href="../favicon.png" type="image/png">
  <meta property="og:type" content="article">
  <meta property="og:locale" content="uk_UA">
  <meta property="og:site_name" content="${esc(SITE_NAME)}">
  <meta property="og:title" content="${esc(pageTitle)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:url" content="${esc(url)}">
  <meta property="og:image" content="${esc(ogImage)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${esc(ogImage)}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&family=IBM+Plex+Mono:wght@400;700&family=Old+Standard+TT:ital,wght@0,400;0,700;1,400&family=Source+Serif+4:ital,wght@0,400;0,600;1,400&display=swap">
  <link rel="stylesheet" href="../styles.css">
  ${jsonLd(article)}
  ${jsonLd(crumbs)}
  ${faqLd ? jsonLd(faqLd) : ""}
</head>
<body>
  <header class="site-header">
    <div class="site-header__inner">
      <a class="brand" href="../index.html" aria-label="${esc(ORG)}: на головну">
        <span class="brand__seal" aria-hidden="true">RC</span>
        <span class="brand__text"><b>Red Capital</b><small>Nova Washington · 1690–2026</small></span>
      </a>
      <a class="link-btn" href="../index.html#all-pages">Усі матеріали</a>
    </div>
  </header>

  <main class="container-x doc">
    <nav class="doc__crumbs mono" aria-label="Навігація"><a href="../index.html">Головна</a> / <a href="../index.html#all-pages">${esc(p.catalog)}</a> / <span>${esc(p.title)}</span></nav>
    <article>
      <p class="section__code mono"><span>${esc(p.code)}</span><span class="stamp" data-level="${stampLevel}">${esc(p.stamp || "")}</span></p>
      <h1 class="doc__title">${esc(p.title)}</h1>
      <dl class="doc__meta mono">${meta.join("")}</dl>
      ${p.lead ? `<p class="doc__lead">${esc(p.lead)}</p>` : ""}
      <div class="prose">
        ${body}
      </div>
      ${mapsHtml}
      ${phases}
      ${timeline}
      ${figures ? `<div class="doc__figures">\n        ${figures}\n      </div>` : ""}
      ${video}
      ${note}
    </article>
    ${relatedHtml}
  </main>

  <footer class="site-footer">
    <p class="site-footer__copy mono">${esc(D.footer.copyright)} · <a href="../index.html">${esc(SITE_NAME)}</a></p>
    <p class="site-footer__disclaimer site-footer__disclaimer--page">${esc(SATIRE)}</p>
  </footer>
  ${p.maps ? `<script src="../data.js"></script>\n  <script src="../maps.js" defer></script>` : ""}
</body>
</html>
`;
}

/* ---------- запис сторінок ---------- */
const outDir = path.join(ROOT, "pages");
fs.mkdirSync(outDir, { recursive: true });
pages.forEach((p) => fs.writeFileSync(path.join(outDir, p.file), renderPage(p), "utf8"));

/* ---------- sitemap.xml ---------- */
const urls = [BASE].concat(pages.map((p) => `${BASE}pages/${p.file}`));
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url>\n    <loc>${esc(u)}</loc>\n    <lastmod>${BUILD_DATE}</lastmod>\n  </url>`).join("\n")}
</urlset>
`;
fs.writeFileSync(path.join(ROOT, "sitemap.xml"), sitemap, "utf8");

/* ---------- питання й відповіді в index.html ---------- */
{
  const FS = "<!-- FAQ:START -->", FE = "<!-- FAQ:END -->";
  const ip = path.join(ROOT, "index.html");
  let idx = fs.readFileSync(ip, "utf8");
  if (idx.includes(FS) && idx.includes(FE)) {
    const groups = D.faqGroups.map((g) => {
      const items = D.faq.filter((f) => f.group === g.id).map((f) =>
        `<details class="faq__item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p>` + srcHtml(f) +
        (f.link ? `<p><a class="link-btn" href="${esc(f.link)}">Докладніше</a></p>` : "") + `</details>`).join("");
      return `<section class="faq__group"><h3>${esc(g.title)}</h3>${items}</section>`;
    }).join("\n        ");
    idx = idx.replace(new RegExp(FS + "[\\s\\S]*?" + FE), `${FS}\n      <div class="faq__cols">\n        ${groups}\n      </div>\n      ${FE}`);
    fs.writeFileSync(ip, idx, "utf8");
  } else {
    console.warn("У index.html немає маркерів FAQ, блок питань не оновлено.");
  }
}

/* ---------- каталог посилань у index.html ---------- */
const START = "<!-- ALL-PAGES:START -->", END = "<!-- ALL-PAGES:END -->";
const indexPath = path.join(ROOT, "index.html");
let index = fs.readFileSync(indexPath, "utf8");
if (!index.includes(START) || !index.includes(END)) {
  console.warn("У index.html немає маркерів ALL-PAGES, каталог не оновлено.");
} else {
  const groups = ["Досьє", "Дослідження", "Розділи"].map((name) => {
    const list = pages.filter((p) => p.catalog === name)
      .map((p) => `<li><a href="pages/${esc(p.file)}">${esc(p.title)}</a></li>`).join("");
    return `<div><h3>${esc(name)}</h3><ul>${list}</ul></div>`;
  }).join("\n        ");
  const block = `${START}
      <div class="all-pages__cols">
        ${groups}
      </div>
      ${END}`;
  index = index.replace(new RegExp(START + "[\\s\\S]*?" + END), block);
  fs.writeFileSync(indexPath, index, "utf8");
}

/* ---------- статичні src картинок = значення з data.js ----------
   Без цього в index.html лишаються старі імена (напр. fence.png), браузер отримує 404 і
   вішає на рамку «заглушку» ще до того, як app.js підставить правильний файл (.webp). */
{
  let html = fs.readFileSync(indexPath, "utf8");
  const getPath = (p) => p.split(".").reduce((o, k) => (o == null ? o : o[k]), D);
  html = html.replace(/<img\b[^>]*>/g, (tag) => {
    const m = tag.match(/data-bind-src="([^"]+)"/);
    const v = m && getPath(m[1]);
    return typeof v === "string" ? tag.replace(/(\s)src="[^"]*"/, `$1src="${v.replace(/^\.\//, "")}"`) : tag;
  });
  fs.writeFileSync(indexPath, html, "utf8");
}

console.log(`Готово: ${pages.length} сторінок у pages/, sitemap.xml на ${urls.length} адрес, каталог і FAQ у index.html.`);
