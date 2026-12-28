#!/usr/bin/env node
/* ==========================================================================
   Candy Graphics — content-audit.mjs
   Zero-dependency consistency check for index.html and the SEO files.
   Run: node tools/content-audit.mjs
   Exits non-zero when any check fails.
   ========================================================================== */

import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(resolve(root, rel), "utf8");
const html = read("index.html");

const SERVICES = [
  "Website Design",
  "Search Engine Optimization",
  "Social Media Marketing",
  "Branding",
  "Graphic Design",
  "Video Production & Editing",
  "Paid Advertising — Google, YouTube and Meta",
  "Printing Services"
];

/* Tab key, canonical label, panel id, data-service */
const SERVICE_KEYS = ["web", "seo", "social", "brand", "design", "video", "ads", "print"];
const PANEL_IDS = ["panel-web", "panel-seo", "panel-social", "panel-brand", "panel-design", "panel-video", "panel-ads", "panel-print"];

const results = [];
function check(name, condition, detail) {
  results.push({ name, ok: Boolean(condition), detail });
  console.log((condition ? "PASS " : "FAIL ") + name + (detail !== undefined && !condition ? "  " + JSON.stringify(detail) : ""));
}
function eq(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/* ---------- Text helpers ---------- */
const NAMED = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", mdash: "—", ndash: "–",
  rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…", rarr: "→", larr: "←",
  copy: "©", middot: "·", bull: "•"
};
function decode(text) {
  return String(text)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-z]+);/gi, (m, name) => (name in NAMED ? NAMED[name] : m));
}
function text(fragment) {
  return decode(String(fragment).replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}
function norm(value) {
  return text(value)
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s*[—–]\s*/g, " — ")
    .replace(/\s+/g, " ")
    .trim();
}

/* ---------- 1. Unique IDs ---------- */
const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g), (m) => m[1]);
const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
check("unique element ids", dupes.length === 0, Array.from(new Set(dupes)));

/* ---------- 2. Service index links: hrefs + labels = canonical 8 ---------- */
const tabBlocks = Array.from(html.matchAll(/<a class="flavour__tab"[^>]*>[\s\S]*?<\/a>/g), (m) => m[0]);
const tabIds = tabBlocks.map((b) => (b.match(/href="#([^"]+)"/) || [])[1]);
const tabKeys = tabBlocks.map((b) => (b.match(/data-service="([^"]+)"/) || [])[1]);
const tabLabels = tabBlocks.map((b) => decode((b.match(/data-label="([^"]*)"/) || [])[1] || ""));
const tabNames = tabBlocks.map((b) => text((b.match(/class="flavour__name">([\s\S]*?)<\/span>/) || [])[1] || ""));
check("service index count is 8", tabBlocks.length === 8, tabBlocks.length);
check("service index hrefs = panel ids", eq(tabIds, PANEL_IDS), tabIds);
check("service index keys", eq(tabKeys, SERVICE_KEYS), tabKeys);
check("service index data-label = canonical", eq(tabLabels, SERVICES), tabLabels);
check("service index visible name = canonical", eq(tabNames, SERVICES), tabNames);

/* ---------- 3. Scroll stack: all 8 services are visible articles ---------- */
const itemBlocks = Array.from(html.matchAll(/<article class="flavour-item"([^>]*)>([\s\S]*?)<\/article>/g), (m) => ({ attrs: m[1], body: m[2] }));
const itemIds = itemBlocks.map((p) => (p.attrs.match(/\bid="([^"]+)"/) || [])[1]);
const itemKeys = itemBlocks.map((p) => (p.attrs.match(/data-panel="([^"]+)"/) || [])[1]);
check("service stack has 8 items", itemBlocks.length === 8, itemBlocks.length);
check("service stack ids = panel ids", eq(itemIds, PANEL_IDS), itemIds);
check("service stack keys", eq(itemKeys, SERVICE_KEYS), itemKeys);
const stackStructureOk = itemBlocks.every((p) =>
  /class="flavour__stage"/.test(p.body) &&
  /class="service-scenes"/.test(p.body) &&
  /class="service-scene /.test(p.body) &&
  /class="flavour-panel"/.test(p.body)
);
check("every service item holds its stage, scene and panel", stackStructureOk);
const flavourStart = html.indexOf('data-flavour');
const flavourMarkup = flavourStart >= 0 ? html.slice(flavourStart, html.indexOf("SELECTED WORK", flavourStart)) : "";
check(
  "services use scrolling links, not hidden tabpanels",
  flavourMarkup.length > 0 && !/role="tab/.test(flavourMarkup) && !/aria-selected=/.test(flavourMarkup)
);
const sectionsCss = read("assets/css/sections.css");
check(
  "CSS keeps every service panel + scene visible while scrolling",
  !/\.ui-ready\s+\.flavour-panel:not\(\.is-active\)/.test(sectionsCss) &&
    !/\.ui-ready\s+\.service-scene/.test(sectionsCss) &&
    /\.service-scene\s*\{[^}]*display:\s*block/.test(sectionsCss)
);

/* ---------- 4. Panels: h3 + data-panel = canonical ---------- */
const panelBlocks = Array.from(html.matchAll(/<div class="flavour-panel[^"]*"([^>]*)>([\s\S]*?)<\/div>\s*<\/article>/g), (m) => ({ attrs: m[1], body: m[2] }));
const panelKeys = panelBlocks.map((p) => (p.attrs.match(/data-panel="([^"]+)"/) || [])[1]);
const panelH3 = panelBlocks.map((p) => text((p.body.match(/<h3[^>]*>([\s\S]*?)<\/h3>/) || [])[1] || ""));
check("service panel count is 8", panelBlocks.length === 8, panelBlocks.length);
check("service panel keys", eq(panelKeys, SERVICE_KEYS), panelKeys);
check("service panel headings = canonical", eq(panelH3, SERVICES), panelH3);

/* ---------- 5. Scenes exist for each key ---------- */
const sceneKeys = Array.from(html.matchAll(/data-scene="([^"]+)"/g), (m) => m[1]);
check("service scene per key", eq(sceneKeys, SERVICE_KEYS), sceneKeys);

/* ---------- 5. Preselect values all resolve to a select option ---------- */
const selectBlock = (html.match(/<select[^>]*id="service"[\s\S]*?<\/select>/) || [""])[0];
const options = Array.from(selectBlock.matchAll(/<option([^>]*)>([\s\S]*?)<\/option>/g), (m) => ({
  attrs: m[1],
  value: (m[1].match(/\bvalue="([^"]*)"/) || [])[1],
  label: text(m[2])
}));
const realOptions = options.filter((o) => o.label !== "Choose a service…");
const optionLabels = realOptions.map((o) => o.label);
check("contact select = canonical 8 + Something else", eq(optionLabels, SERVICES.concat(["Something else"])), optionLabels);
const preselects = Array.from(html.matchAll(/data-preselect="([^"]+)"/g), (m) => decode(m[1]));
const missingPreselect = preselects.filter((p) => !optionLabels.includes(p));
check("every data-preselect matches a select option", preselects.length >= 8 && missingPreselect.length === 0, missingPreselect);
const servicePreselects = panelBlocks
  .map((p) => decode((p.body.match(/<a[^>]*data-preselect="([^"]+)"/) || [])[1] || ""))
  .filter(Boolean);
check("each service panel preselects its own canonical service", eq(servicePreselects, SERVICES), servicePreselects);

/* ---------- 6. Footer services column ---------- */
const footerServicesBlock = (html.match(/<nav class="site-footer__col" aria-label="Services">[\s\S]*?<\/nav>/) || [""])[0];
const footerServices = Array.from(footerServicesBlock.matchAll(/<a[^>]*>([\s\S]*?)<\/a>/g), (m) => text(m[1]));
check("footer services = canonical 8", eq(footerServices, SERVICES), footerServices);

/* ---------- 7. Counts / statistics ---------- */
check("no stale 9+ service count", !/9\+/.test(html));
const heroCount = text((html.match(/<dt>8<\/dt><dd>Creative &amp; marketing<br \/>services<\/dd>/) || [])[0] || "");
check("hero fact says 8 services", heroCount.length > 0);
check("proof stat says 8 services", /<span class="stat__big">8<\/span><span class="stat__sub">Creative &amp; marketing services<\/span>/.test(html));
check("services lead says eight / 8", /8 flavours|eight/i.test(html) || /FLAVOUR 01 \/ 08/i.test(html));

/* ---------- 8. FAQ visible + JSON-LD parity ---------- */
const faqQuestions = Array.from(html.matchAll(/<span class="faq-q__text">([\s\S]*?)<\/span>/g), (m) => norm(m[1]));
const faqAnswers = Array.from(html.matchAll(/<div class="faq-a__inner">([\s\S]*?)<\/div><\/div>/g), (m) => norm(m[1]));
check("visible FAQ has 6 Q/A pairs", faqQuestions.length === 6 && faqAnswers.length === 6, { q: faqQuestions.length, a: faqAnswers.length });
const servicesFaq = faqAnswers[1] || "";
const missingFaqServices = SERVICES.filter((s) => !servicesFaq.includes(s));
check("FAQ answer lists all 8 canonical services", missingFaqServices.length === 0, missingFaqServices);

const ldBlocks = Array.from(html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g), (m) => m[1].trim());
const ld = [];
for (const raw of ldBlocks) {
  try {
    ld.push(JSON.parse(raw));
  } catch (err) {
    check("JSON-LD parses", false, String(err));
  }
}
const parsed = ld.flatMap((x) => (Array.isArray(x) ? x : x["@graph"] ? x["@graph"] : [x]));
const faqLd = parsed.find((x) => x["@type"] === "FAQPage");
const ldFaq = faqLd ? faqLd.mainEntity.map((q) => ({ q: norm(q.name), a: norm(q.acceptedAnswer.text) })) : [];
const visibleFaq = faqQuestions.map((q, i) => ({ q: norm(q), a: norm(faqAnswers[i]) }));
check("FAQPage JSON-LD present", !!faqLd && ldFaq.length === 6, ldFaq.length);
check("FAQPage JSON-LD matches visible FAQ verbatim", eq(ldFaq, visibleFaq), {
  ld: ldFaq.filter((x, i) => !visibleFaq[i] || x.q !== visibleFaq[i].q || x.a !== visibleFaq[i].a),
  visible: visibleFaq.filter((x, i) => !ldFaq[i] || x.q !== ldFaq[i].q || x.a !== ldFaq[i].a)
});

/* ---------- 9. ProfessionalService JSON-LD ---------- */
const business = parsed.find((x) => x["@type"] === "ProfessionalService");
check("ProfessionalService JSON-LD present", !!business);
if (business) {
  const offers = business.hasOfferCatalog && business.hasOfferCatalog.itemListElement
    ? business.hasOfferCatalog.itemListElement.map((o) => o.itemOffered && o.itemOffered.name)
    : [];
  check("JSON-LD offer catalog = canonical 8 in order", eq(offers, SERVICES), offers);
  const area = Array.isArray(business.areaServed) ? business.areaServed.map((a) => a.name) : [business.areaServed];
  check("JSON-LD areaServed is local + national", area.includes("Edmonton") && area.includes("Canada"), area);
}

/* ---------- 10. Selected Work contract ---------- */
const workArticles = Array.from(html.matchAll(/<article class="work-card"([^>]*)>([\s\S]*?)<\/article>/g), (m) => ({ attrs: m[1], body: m[2] }));
const slugs = workArticles.map((a) => (a.attrs.match(/data-work-slug="([^"]+)"/) || [])[1]);
const statuses = workArticles.map((a) => (a.attrs.match(/data-work-status="([^"]+)"/) || [])[1]);
check("selected work has 4 studies", workArticles.length === 4, workArticles.length);
check("selected work slugs unique", slugs.every(Boolean) && new Set(slugs).size === workArticles.length, slugs);
check("selected work all labelled conceptual", statuses.every((s) => s === "conceptual"), statuses);
const tokenMap = { brand: "Branding", web: "Website Design", design: "Graphic Design", print: "Printing Services", video: "Video Production & Editing", seo: "Search Engine Optimization" };
const badTokens = [];
const tagProblems = [];
for (const a of workArticles) {
  const tokens = ((a.attrs.match(/data-work-services="([^"]*)"/) || [])[1] || "").split(/\s+/).filter(Boolean);
  tokens.forEach((t) => { if (!(t in tokenMap)) badTokens.push(t); });
  const links = Array.from(a.body.matchAll(/<a href="(#panel-[a-z]+)">([\s\S]*?)<\/a>/g), (m) => ({ href: m[1], label: text(m[2]) }));
  if (!links.length) tagProblems.push("no tag links in " + a.attrs.slice(0, 40));
  links.forEach((l) => {
    const key = l.href.replace("#panel-", "");
    if (!(key in tokenMap)) tagProblems.push("unknown " + l.href);
    else if (tokenMap[key] !== l.label) tagProblems.push(l.label + " should be " + tokenMap[key]);
    if (!tokens.includes(key)) tagProblems.push(l.href + " not declared in data-work-services");
  });
  if (!/Conceptual study/i.test(text(a.body))) tagProblems.push("missing visible Conceptual study badge");
  if (!/class="work-card__summary"/.test(a.body)) tagProblems.push("missing summary");
}
check("selected work service tokens valid", badTokens.length === 0, badTokens);
check("selected work tag links match canonical names + declared tokens", tagProblems.length === 0, tagProblems);
check("selected work disclosure present", /not paid client engagements/i.test(text(html)) && /No client logos/i.test(text(html)));

/* ---------- 11. Print products: 15 across 4 groups 5/4/4/2 ---------- */
const printTabs = Array.from(html.matchAll(/<button class="print-tab[^"]*"[^>]*data-print-group="([^"]+)"[^>]*>([\s\S]*?)<\/button>/g), (m) => ({
  key: m[1],
  count: Number((m[2].match(/<em>(\d+)<\/em>/) || [])[1] || NaN)
}));
const printGroups = Array.from(html.matchAll(/<div class="print-group[^"]*" data-print-list="([^"]+)">([\s\S]*?)<\/div>/g), (m) => ({
  key: m[1],
  count: (m[2].match(/<li>/g) || []).length
}));
const expectedPrint = { sheets: 5, cards: 4, brand: 4, pack: 2 };
check("print tabs = 4 groups", printTabs.length === 4, printTabs);
check("print groups = 4 groups", printGroups.length === 4, printGroups);
check("print tab counts match product list", printTabs.every((t) => t.count === (expectedPrint[t.key] || -1)) && printGroups.every((g) => g.count === (expectedPrint[g.key] || -1)), { printTabs, printGroups });
check("print total is 15 products", printGroups.reduce((sum, g) => sum + g.count, 0) === 15 && /15 ways to make it tangible/.test(html));

/* ---------- 12. CTA / naming hygiene ---------- */
check("no stale Send a message CTA", !/Send a message/.test(html));
check("no stale Free consultation button", !/btn[^"]*"[^>]*>\s*Free consultation/.test(html));
const contactButtons = Array.from(html.matchAll(/<a href="#contact"([^>]*)>([\s\S]*?)<\/a>/g), (m) => ({ attrs: m[1], label: text(m[2]) })).filter((b) => /\bbtn\b/.test(b.attrs));
const secondaryLabels = ["Ask us"];
const primaryCtas = contactButtons.filter((b) => !/data-preselect/.test(b.attrs) && !secondaryLabels.includes(b.label)).map((b) => b.label);
const ctaOk = primaryCtas.length >= 5 && primaryCtas.every((c) => /^Start a project/.test(c));
check("header/hero/CTA/footer primary buttons say Start a project", ctaOk, primaryCtas);
check("only the FAQ mini prompt keeps its secondary Ask us label", contactButtons.filter((b) => secondaryLabels.includes(b.label)).length === 1 && /\bbtn--sm\b/.test(contactButtons.find((b) => b.label === "Ask us").attrs));
check("form default submit is Send project request (JS switches to WhatsApp when no endpoint)", /<span class="contact__submit-label">Send project request<\/span>/.test(html));
check("no SLA promise in form script", !/one business day/i.test(read("assets/js/contact-form.js")));
check("form never claims sent before WhatsApp send", !/on its way/i.test(read("assets/js/contact-form.js")));
const formJsCode = read("assets/js/contact-form.js").replace(/\/\*[\s\S]*?\*\//g, "");
check("no window.open popup detection (anchor click handoff)", !/window\.open\s*\(/.test(formJsCode) && /a\.click\(\)/.test(formJsCode));

/* ---------- 13. SEO / sharing ---------- */
const canonical = (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
const ogUrl = (html.match(/<meta property="og:url" content="([^"]+)"/) || [])[1];
const ogImage = (html.match(/<meta property="og:image" content="([^"]+)"/) || [])[1];
check("canonical present and https", !!canonical && canonical.startsWith("https://"), canonical);
check("og:url matches canonical", canonical === ogUrl, { canonical, ogUrl });
check("og:image uses 1200x630 share card", /og-flavour-issue\.webp$/.test(ogImage || "") && /og:image:width" content="1200"/.test(html) && /og:image:height" content="630"/.test(html), ogImage);
check("twitter summary_large_image meta present", /name="twitter:card" content="summary_large_image"/.test(html) && /name="twitter:image"/.test(html));
check("og share card file exists", existsSync(resolve(root, "assets/img/og-flavour-issue.webp")));
check("robots.txt exists and points to sitemap", existsSync(resolve(root, "robots.txt")) && /Sitemap:\s*https?:\/\//.test(read("robots.txt")));
check("sitemap.xml exists and lists canonical origin", existsSync(resolve(root, "sitemap.xml")) && canonical && read("sitemap.xml").includes(new URL(canonical).origin));
check("meta description names all eight services", SERVICES.every((s) => decode((html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "").includes(s)), (decode((html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "")));

/* ---------- 14. Intro readiness + video treatment ---------- */
const introJs = read("assets/js/intro.js");
check("intro passes onLogo readiness into createCandyScene", /createCandyScene\(canvas, \{ onLost: onContextLost, onLogo \}\)/.test(introJs) && /logoOk/.test(introJs));
check("intro bypasses when logo texture fails or stalls", /!logoOk/.test(introJs) && /logoSettled/.test(introJs));
check("video preloads metadata only", /<video id="motionStudy"[^>]*preload="metadata"/.test(html));
check("video play button lives outside the frame (in .screening__bar)", /<div class="screening__bar">[\s\S]*?data-video-play[\s\S]*?<\/div>/.test(html));
check("motion study still labelled as original, not client footage", /Original motion study/i.test(html) && /not client footage/i.test(html));

/* ---------- Summary ---------- */
const failed = results.filter((r) => !r.ok);
console.log("\ncontent-audit: " + (results.length - failed.length) + "/" + results.length + " checks passed");
if (failed.length) {
  console.log("Failed checks:");
  failed.forEach((f) => console.log(" - " + f.name + (f.detail !== undefined ? " :: " + JSON.stringify(f.detail) : "")));
  process.exit(1);
}
