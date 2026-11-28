/**
 * GIC — სტატიკური საიტის აწყობა.
 * კითხულობს content/projects.json (Pages CMS-იდან) და data/site.json-ს,
 * ქმნის dist/ საქაღალდეს: ქართული — /, ინგლისური — /en/.
 * გაშვება: node src/build.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'dist');
const SITE_URL = (process.env.SITE_URL || 'https://www.gic.com.ge').replace(/\/$/, '');
const LANGS = ['ka', 'en'];
const PREFIX = { ka: '', en: '/en' };
const HTML_LANG = { ka: 'ka', en: 'en' };
const OG_LOCALE = { ka: 'ka_GE', en: 'en_US' };

const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/site.json'), 'utf8'));
const rawProjects = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/projects.json'), 'utf8'));
const ASSET_V = Date.now().toString(36);

/* ---------------- helpers ---------------- */
const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const t = (key, lang) => (site.strings[key] ? site.strings[key][lang] : key);
const pick = (obj, base, lang) => {
  const v = obj[`${base}_${lang}`];
  return v && String(v).trim() ? v : obj[`${base}_ka`] || obj[`${base}_en`] || '';
};
const paragraphs = (text) => String(text || '')
  .split(/\n\s*\n|\n/).map((p) => p.trim()).filter(Boolean)
  .map((p) => `<p>${esc(p)}</p>`).join('\n');
const trimWords = (s, n) => {
  const w = String(s || '').replace(/\s+/g, ' ').trim().split(' ');
  return w.length > n ? w.slice(0, n).join(' ') + '…' : w.join(' ');
};
const slugify = (s) => String(s || '').toLowerCase()
  .normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const url = (lang, p) => `${PREFIX[lang]}${p}`;
const abs = (p) => SITE_URL + p;
const telHref = () => 'tel:' + site.contact.phone.replace(/[^0-9+]/g, '');

function write(rel, content) {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}
function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name);
    const d = path.join(dest, e.name);
    if (e.isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
}

/* ---------------- projects ---------------- */
function normalizeProjects() {
  const used = new Set();
  const list = (Array.isArray(rawProjects) ? rawProjects : [])
    .map((p, i) => ({ ...p, _i: i }))
    .filter((p) => p && !p.hidden && (p.title_ka || p.title_en));
  list.sort((a, b) => String(b.date || '9999').localeCompare(String(a.date || '9999')) || a._i - b._i);
  for (const p of list) {
    let s = slugify(p.slug) || slugify(p.title_en) || slugify(p.title_ka) || `project-${p._i + 1}`;
    const base = s;
    let n = 2;
    while (used.has(s)) s = `${base}-${n++}`;
    used.add(s);
    p._slug = s;
    p.gallery = (Array.isArray(p.gallery) ? p.gallery : []).filter(Boolean);
  }
  return list;
}
const projects = normalizeProjects();

/* ---------------- images (optional resize with sharp) ---------------- */
const thumbs = new Map(); // "/images/x.jpg" -> "/images/_w/x-800.webp"
async function makeThumbs() {
  let sharp;
  try { sharp = require('sharp'); } catch (e) { console.log('sharp not installed — original images are used'); return; }
  const wanted = new Set();
  for (const p of projects) { if (p.image) wanted.add(p.image); p.gallery.forEach((g) => wanted.add(g)); }
  for (const src of wanted) {
    if (!/^\/images\//.test(src) || !/\.(jpe?g|png|webp)$/i.test(src)) continue;
    const input = path.join(ROOT, decodeURIComponent(src));
    if (!fs.existsSync(input)) { console.warn('missing image:', src); continue; }
    const name = path.basename(src).replace(/\.[^.]+$/, '');
    for (const w of [800, 1600]) {
      const rel = `/images/_w/${name}-${w}.webp`;
      try {
        fs.mkdirSync(path.join(OUT, 'images/_w'), { recursive: true });
        await sharp(input).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 78 }).toFile(path.join(OUT, rel));
        thumbs.set(`${src}|${w}`, rel);
      } catch (e) { console.warn('resize failed:', src, e.message); }
    }
  }
}
const img = (src, w = 800) => thumbs.get(`${src}|${w}`) || src;

/* ---------------- layout ---------------- */
const NAV = [
  ['services', '/services/'],
  ['films', '/films/'],
  ['projects', '/projects/'],
  ['news', '/news/'],
  ['contact', '/contact/'],
];

function layout(lang, o) {
  const other = lang === 'ka' ? 'en' : 'ka';
  const canonical = abs(url(lang, o.path));
  const title = o.title ? `${o.title} — GIC` : `GIC — ${t('hero_title', lang)}`;
  const desc = trimWords(o.description || t('hero_text', lang), 30);
  const ogImage = abs(o.image || '/assets/hero.jpg');
  const navItems = NAV.map(([k, p]) =>
    `<li class="${o.section === k ? 'is-current' : ''}"><a href="${url(lang, p)}">${esc(t(k, lang))}</a></li>`).join('');
  const langSwitch = LANGS.map((l) =>
    `<li class="${l === lang ? 'is-active' : ''}"><a href="${url(l, o.path)}" hreflang="${l}" lang="${l}">${l.toUpperCase()}</a></li>`).join('');

  return `<!DOCTYPE html>
<html lang="${HTML_LANG[lang]}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canonical}">
<link rel="alternate" hreflang="ka" href="${abs(url('ka', o.path))}">
<link rel="alternate" hreflang="en" href="${abs(url('en', o.path))}">
<link rel="alternate" hreflang="x-default" href="${abs(url('ka', o.path))}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="GIC">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${ogImage}">
<meta property="og:locale" content="${OG_LOCALE[lang]}">
<meta property="og:locale:alternate" content="${OG_LOCALE[other]}">
<link rel="icon" type="image/png" href="/assets/favicon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Georgian:wght@400;600;700;800&display=swap">
<link rel="stylesheet" href="/assets/styles.css?v=${ASSET_V}">
${o.head || ''}
</head>
<body>
<a class="screen-reader-text" href="#content">Skip to content</a>
<header class="site-header">
  <div class="container site-header__inner">
    <a class="site-logo" href="${url(lang, '/')}" rel="home"><img src="/assets/logo-gic.png" alt="GIC — Georgian Import Company" width="200" height="111"></a>
    <nav class="main-nav" id="main-nav" aria-label="${esc(t('menu', lang))}"><ul>${navItems}</ul></nav>
    <div class="header-tools">
      <a class="header-phone" href="${telHref()}">${esc(site.contact.phone)}</a>
      <ul class="lang-switch">${langSwitch}</ul>
      <button class="nav-toggle" aria-controls="main-nav" aria-expanded="false" aria-label="${esc(t('menu', lang))}"><span></span><span></span><span></span></button>
    </div>
  </div>
</header>
<main id="content">
${o.body}
</main>
<footer class="site-footer">
  <div class="container">
    <div class="footer-grid">
      <div>
        <img class="footer-logo" src="/assets/logo-gic-white.png" alt="GIC" width="160" height="89">
        <p>${esc(t('footer_about', lang))}</p>
      </div>
      <div>
        <h4>${esc(t('pages', lang))}</h4>
        <ul>${NAV.map(([k, p]) => `<li><a href="${url(lang, p)}">${esc(t(k, lang))}</a></li>`).join('')}</ul>
      </div>
      <div>
        <h4>${esc(t('contact', lang))}</h4>
        <ul>
          <li><a href="${telHref()}">${esc(site.contact.phone)}</a></li>
          <li><a href="mailto:${esc(site.contact.email)}">${esc(site.contact.email)}</a></li>
          <li><a href="${esc(site.contact.map)}" target="_blank" rel="noopener">${esc(site.contact.address[lang])}</a></li>
          ${site.contact.facebook ? `<li><a href="${esc(site.contact.facebook)}" target="_blank" rel="noopener">Facebook</a></li>` : ''}
          ${site.contact.instagram ? `<li><a href="${esc(site.contact.instagram)}" target="_blank" rel="noopener">Instagram</a></li>` : ''}
        </ul>
      </div>
    </div>
    <div class="footer-bottom">© ${new Date().getFullYear()} ${esc(t('company', lang))}. ${esc(t('rights', lang))}</div>
  </div>
</footer>
<script src="/assets/main.js?v=${ASSET_V}" defer></script>
</body>
</html>
`;
}

/* ---------------- components ---------------- */
function pageHero(lang, title, crumbs = []) {
  const trail = [`<a href="${url(lang, '/')}">${esc(t('home', lang))}</a>`]
    .concat(crumbs.map(([label, href]) => (href ? `<a href="${url(lang, href)}">${esc(label)}</a>` : esc(label))))
    .join(' / ');
  return `<section class="page-hero"><div class="container"><div class="breadcrumbs">${trail}</div><h1>${esc(title)}</h1></div></section>`;
}

function projectMeta(p, lang) {
  const parts = [];
  const ft = pick(p, 'film_type', lang);
  if (ft) parts.push(ft);
  if (p.area) parts.push(`${p.area} ${t('m2', lang)}`);
  return parts.join(' · ');
}

function projectCard(p, lang) {
  const title = pick(p, 'title', lang);
  const meta = projectMeta(p, lang);
  const media = p.image
    ? `<img src="${esc(img(p.image, 800))}" alt="${esc(title)}" loading="lazy">`
    : `<div class="project-card__placeholder">${esc(title)}</div>`;
  return `<a class="project-card" href="${url(lang, `/projects/${p._slug}/`)}">
  <div class="project-card__media">${media}</div>
  <div class="project-card__body">
    ${meta ? `<div class="project-card__meta">${esc(meta)}</div>` : ''}
    <h3>${esc(title)}</h3>
    <p>${esc(trimWords(pick(p, 'description', lang), 20))}</p>
  </div>
</a>`;
}

function ctaBand(lang) {
  return `<section class="section" style="padding-top:0"><div class="container"><div class="cta-band">
  <div><h2>${esc(t('cta_title', lang))}</h2><p>${esc(t('cta_text', lang))}</p></div>
  <div class="hero__actions" style="margin:0">
    <a class="btn btn--primary" href="${telHref()}">${esc(site.contact.phone)}</a>
    <a class="btn btn--ghost" href="mailto:${esc(site.contact.email)}">${esc(site.contact.email)}</a>
  </div>
</div></div></section>`;
}

function filmCard(f, lang) {
  const cover = ['smart', 'energy', 'antitheft'].includes(f.slug) ? '' : ' film-card__img--contain';
  return `<a class="card film-card" href="${url(lang, `/films/#${f.slug}`)}">
  <div class="film-card__img${cover}"><img src="/assets/film-${f.slug}.jpg" alt="${esc(f[lang])}" loading="lazy"></div>
  <div class="film-card__body"><h3>${esc(f[lang])}</h3><p>${esc(f['desc_' + lang])}</p></div>
</a>`;
}

/* ---------------- pages ---------------- */
function homePage(lang) {
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: 'GIC',
    legalName: lang === 'en' ? 'GIC LLC' : 'შპს ჯი აი სი',
    url: abs(url(lang, '/')),
    logo: abs('/assets/logo-gic.png'),
    image: abs('/assets/hero.jpg'),
    telephone: site.contact.phone,
    email: site.contact.email,
    foundingDate: '2013',
    description: t('hero_text', lang),
    address: { '@type': 'PostalAddress', streetAddress: site.contact.address[lang], addressLocality: lang === 'en' ? 'Tbilisi' : 'თბილისი', addressCountry: 'GE' },
    sameAs: [site.contact.facebook, site.contact.instagram].filter(Boolean),
  };
  const latest = projects.slice(0, 6);
  const body = `
<section class="hero hero--image" style="background-image:url('/assets/hero.jpg')">
  <div class="container"><div class="hero__inner">
    <span class="eyebrow">GIC · ${esc(t('since', lang))}</span>
    <h1>${esc(t('hero_title', lang))}</h1>
    <p>${esc(t('hero_text', lang))}</p>
    <div class="hero__actions">
      <a class="btn btn--primary" href="${url(lang, '/contact/')}">${esc(t('hero_cta', lang))}</a>
      <a class="btn btn--ghost" href="${url(lang, '/projects/')}">${esc(t('hero_cta2', lang))}</a>
    </div>
    <div class="hero__stats">
      <div><strong>2013</strong><span>${esc(t('stat_year', lang))}</span></div>
      <div><strong>${projects.length}+</strong><span>${esc(t('stat_projects', lang))}</span></div>
      <div><strong>${site.countries[lang].length}</strong><span>${esc(t('stat_countries', lang))}</span></div>
    </div>
  </div></div>
</section>

<section class="section"><div class="container split">
  <div>
    <span class="eyebrow">${esc(t('about_eyebrow', lang))}</span>
    <h2>${esc(t('about_title', lang))}</h2>
    <div class="entry-content">${site.about[lang].map((p) => `<p>${esc(p)}</p>`).join('')}</div>
  </div>
  <div class="card">
    <h3>${esc(t('brands_label', lang))}</h3>
    <div class="chips">${site.countries[lang].map((c) => `<span class="chip">${esc(c)}</span>`).join('')}</div>
    <div class="badges">
      <img src="/assets/badge-opalfilm-partner.png" alt="Official partner — HAVERKAMP GmbH network" loading="lazy">
      <img src="/assets/badge-profilon-partner.png" alt="PROFILON® Partner of HAVERKAMP GmbH" loading="lazy" style="max-height:70px">
    </div>
  </div>
</div></section>

<section class="section section--alt"><div class="container">
  <div class="section__head">
    <div><span class="eyebrow">${esc(t('films_eyebrow', lang))}</span><h2>${esc(t('films_title', lang))}</h2></div>
    <a class="btn btn--outline" href="${url(lang, '/films/')}">${esc(t('read_more', lang))}</a>
  </div>
  <div class="grid grid--3">${site.films.map((f) => filmCard(f, lang)).join('')}</div>
</div></section>

${latest.length ? `<section class="section"><div class="container">
  <div class="section__head">
    <div><span class="eyebrow">${esc(t('projects_eyebrow', lang))}</span><h2>${esc(t('projects', lang))}</h2></div>
    <a class="btn btn--outline" href="${url(lang, '/projects/')}">${esc(t('all_projects', lang))}</a>
  </div>
  <div class="grid grid--3">${latest.map((p) => projectCard(p, lang)).join('')}</div>
</div></section>` : ''}

<section class="section section--alt"><div class="container split">
  <div>
    <span class="eyebrow">${esc(t('services_eyebrow', lang))}</span>
    <h2>${esc(t('services_title', lang))}</h2>
    <a class="btn btn--outline" href="${url(lang, '/services/')}">${esc(t('read_more', lang))}</a>
  </div>
  <ul class="check-list" style="columns:1">${site.services.map((s) => `<li>${esc(s[lang])}</li>`).join('')}</ul>
</div></section>

<section class="section" style="padding-bottom:40px"><div class="container">
  <div class="section__head"><h2>${esc(t('brands_title', lang))}</h2></div>
  <div class="brands">${site.brands.map(([b, n]) => `<div class="brands__item"><img src="/assets/brand-${b}.png" alt="${esc(n)}" loading="lazy"></div>`).join('')}</div>
</div></section>

${ctaBand(lang)}`;
  return layout(lang, {
    path: '/', section: '', body,
    head: `<script type="application/ld+json">${JSON.stringify(ld)}</script>`,
  });
}

function servicesPage(lang) {
  const body = `${pageHero(lang, t('services', lang))}
<section class="section"><div class="container split" style="align-items:start">
  <div class="entry-content"><p>${esc(t('services_intro', lang))}</p></div>
  <ul class="check-list" style="columns:1">${site.services.map((s) => `<li>${esc(s[lang])}</li>`).join('')}</ul>
</div></section>
${ctaBand(lang)}`;
  return layout(lang, { path: '/services/', section: 'services', title: t('services', lang), description: t('services_intro', lang), body });
}

function filmsPage(lang) {
  const items = site.films.map((f) => `
  <article class="film-row" id="${f.slug}">
    <div class="film-row__img"><img src="/assets/film-${f.slug}.jpg" alt="${esc(f[lang])}" loading="lazy"></div>
    <div><h2>${esc(f[lang])}</h2><p>${esc(f['desc_' + lang])}</p></div>
  </article>`).join('');
  const body = `${pageHero(lang, t('films', lang))}
<section class="section"><div class="container">
  <div class="entry-content" style="margin-bottom:40px"><p>${esc(t('films_intro', lang))}</p></div>
  <div class="film-list">${items}</div>
</div></section>
${ctaBand(lang)}`;
  return layout(lang, { path: '/films/', section: 'films', title: t('films', lang), description: t('films_intro', lang), body });
}

function projectsPage(lang) {
  const body = `${pageHero(lang, t('projects', lang))}
<section class="section"><div class="container">
  <div class="entry-content" style="margin-bottom:34px"><p>${esc(t('projects_intro', lang))}</p></div>
  ${projects.length ? `<div class="grid grid--3">${projects.map((p) => projectCard(p, lang)).join('')}</div>` : `<p>${esc(t('no_posts', lang))}</p>`}
</div></section>
${ctaBand(lang)}`;
  return layout(lang, { path: '/projects/', section: 'projects', title: t('projects', lang), description: t('projects_intro', lang), body });
}

function projectPage(p, lang) {
  const title = pick(p, 'title', lang);
  const facts = [
    ['client', p.client],
    ['film_type', pick(p, 'film_type', lang)],
    ['area', p.area ? `${p.area} ${t('m2', lang)}` : ''],
    ['year', p.year],
  ].filter(([, v]) => v);
  const others = projects.filter((x) => x !== p).slice(0, 3);
  const gallery = p.gallery.length ? `<h2 style="margin-top:40px">${esc(t('gallery', lang))}</h2>
<div class="gallery">${p.gallery.map((g) => `<a href="${esc(g)}" target="_blank" rel="noopener"><img src="${esc(img(g, 800))}" alt="${esc(title)}" loading="lazy"></a>`).join('')}</div>` : '';
  const body = `${pageHero(lang, title, [[t('projects', lang), '/projects/'], [title]])}
<section class="section"><div class="container">
  ${facts.length ? `<dl class="project-facts">${facts.map(([k, v]) => `<div><dt>${esc(t(k, lang))}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
  ${p.image ? `<div class="project-cover"><img src="${esc(img(p.image, 1600))}" alt="${esc(title)}"></div>` : ''}
  <div class="entry-content">${paragraphs(pick(p, 'description', lang))}</div>
  ${gallery}
</div></section>
${others.length ? `<section class="section section--alt"><div class="container">
  <div class="section__head"><h2>${esc(t('other_projects', lang))}</h2><a class="btn btn--outline" href="${url(lang, '/projects/')}">${esc(t('all_projects', lang))}</a></div>
  <div class="grid grid--3">${others.map((x) => projectCard(x, lang)).join('')}</div>
</div></section>` : ''}`;
  return layout(lang, {
    path: `/projects/${p._slug}/`, section: 'projects', title,
    description: pick(p, 'description', lang), image: p.image ? img(p.image, 1600) : '', body,
  });
}

function newsPage(lang) {
  const items = site.news.map((n) => `<article class="card" style="margin-bottom:22px">
  <div class="post-meta">${esc(n.date)}</div>
  <h2 style="font-size:1.4rem">${esc(n.title[lang])}</h2>
  <div class="entry-content">${n.body[lang].map((p) => `<p>${esc(p)}</p>`).join('')}</div>
</article>`).join('');
  const body = `${pageHero(lang, t('news', lang))}
<section class="section"><div class="container" style="max-width:860px">${items || `<p>${esc(t('no_posts', lang))}</p>`}</div></section>`;
  return layout(lang, { path: '/news/', section: 'news', title: t('news', lang), description: site.news[0] ? site.news[0].title[lang] : t('news_intro', lang), body });
}

function contactPage(lang) {
  const c = site.contact;
  const body = `${pageHero(lang, t('contact', lang))}
<section class="section"><div class="container split" style="align-items:start">
  <div>
    <div class="entry-content"><p>${esc(t('contact_intro', lang))}</p></div>
    <ul class="contact-list">
      <li><strong>${esc(t('phone', lang))}</strong><a href="${telHref()}">${esc(c.phone)}</a></li>
      <li><strong>${esc(t('email', lang))}</strong><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></li>
      <li><strong>${esc(t('address', lang))}</strong><a href="${esc(c.map)}" target="_blank" rel="noopener">${esc(c.address[lang])}</a></li>
    </ul>
  </div>
  <iframe class="map-embed" loading="lazy" title="${esc(t('open_map', lang))}" src="https://www.google.com/maps?q=${encodeURIComponent(c.address.en)}&output=embed"></iframe>
</div></section>`;
  return layout(lang, { path: '/contact/', section: 'contact', title: t('contact', lang), description: `${t('contact_intro', lang)} ${c.phone}, ${c.email}`, body });
}

function notFoundPage() {
  const lang = 'ka';
  const body = `<section class="section"><div class="container" style="text-align:center;max-width:640px">
  <h1>404</h1><h2>${esc(t('not_found', 'ka'))} / ${esc(t('not_found', 'en'))}</h2>
  <p>${esc(t('not_found_text', 'ka'))}</p>
  <a class="btn btn--primary" href="/">${esc(t('home', 'ka'))}</a> <a class="btn btn--outline" href="/en/">Home</a>
</div></section>`;
  return layout(lang, { path: '/404/', title: '404', body }).replace('<head>', '<head>\n<meta name="robots" content="noindex">');
}

/* ---------------- build ---------------- */
async function build() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  copyDir(path.join(ROOT, 'assets'), path.join(OUT, 'assets'));
  copyDir(path.join(ROOT, 'images'), path.join(OUT, 'images'));
  fs.copyFileSync(path.join(__dirname, 'styles.css'), path.join(OUT, 'assets/styles.css'));
  fs.copyFileSync(path.join(__dirname, 'main.js'), path.join(OUT, 'assets/main.js'));
  await makeThumbs();

  const paths = ['/', '/services/', '/films/', '/projects/', '/news/', '/contact/'];
  for (const lang of LANGS) {
    const base = PREFIX[lang];
    write(`${base}/index.html`, homePage(lang));
    write(`${base}/services/index.html`, servicesPage(lang));
    write(`${base}/films/index.html`, filmsPage(lang));
    write(`${base}/projects/index.html`, projectsPage(lang));
    write(`${base}/news/index.html`, newsPage(lang));
    write(`${base}/contact/index.html`, contactPage(lang));
    for (const p of projects) write(`${base}/projects/${p._slug}/index.html`, projectPage(p, lang));
  }
  write('404.html', notFoundPage());

  // sitemap.xml + robots.txt
  const all = paths.concat(projects.map((p) => `/projects/${p._slug}/`));
  const today = new Date().toISOString().slice(0, 10);
  const entries = [];
  for (const p of all) {
    for (const lang of LANGS) {
      entries.push(`  <url>
    <loc>${abs(url(lang, p))}</loc>
    <lastmod>${today}</lastmod>
    <xhtml:link rel="alternate" hreflang="ka" href="${abs(url('ka', p))}"/>
    <xhtml:link rel="alternate" hreflang="en" href="${abs(url('en', p))}"/>
  </url>`);
    }
  }
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join('\n')}
</urlset>
`);
  write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);

  console.log(`Built ${projects.length} projects × ${LANGS.length} languages → dist/`);
}

build().catch((e) => { console.error(e); process.exit(1); });
