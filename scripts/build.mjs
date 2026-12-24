// dist/ 를 만든다. 데이터 → 규칙 → 화면. 서버 없이 GitHub Pages에 올라가는 정적 파일이다.
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto";
import { loadContext, ROOT } from "../src/load.mjs"; import { renderSite } from "../src/templates/index.mjs"; import { renderOg } from "../src/templates/og.mjs"; import { colorCss } from "../src/art/garments.mjs"; import { ON_HOME } from "../src/templates/home.mjs";
const dist = path.join(ROOT, "dist"); fs.rmSync(dist, { recursive: true, force: true }); fs.mkdirSync(path.join(dist, "assets"), { recursive: true });
const out = (f, data) => { const p = path.join(dist, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, data); };
const hash = (s) => crypto.createHash("sha256").update(s).digest("hex").slice(0, 10);
const ctx = loadContext(); const { base, url } = ctx.site;

const clientDir = path.join(ROOT, "src", "client");
const js = fs.readdirSync(clientDir).filter((f) => f.endsWith(".js")).sort();
const engine = fs.readFileSync(path.join(ROOT, "src", "engine.mjs"), "utf8");
const css = fs.readFileSync(path.join(ROOT, "src", "styles.css"), "utf8") + colorCss();
const v = hash(css + engine + js.map((f) => fs.readFileSync(path.join(clientDir, f), "utf8")).join(""));
out(`assets/${v}/styles.css`, css); out(`assets/${v}/engine.mjs`, engine);
for (const f of js) out(`assets/${v}/${f}`, fs.readFileSync(path.join(clientDir, f), "utf8"));
for (const dir of ["fonts", "icons"]) { const d = path.join(ROOT, "src", dir); if (fs.existsSync(d)) fs.cpSync(d, path.join(dist, dir), { recursive: true }); }

// 브라우저가 답을 다시 쓰는 데 필요한 것만 담는다.
const keep = (o, ...keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
const { week, weeks, stats } = ctx.insights;
const app = { sample: ctx.sample, week, weeks: weeks.length, total: stats.detergentAnswers, rows: ctx.insights.detergents.filter((r) => r.id).map((r) => keep(r, "id", "mentions", "told")), // AI가 자주 말한 순서
  garments: ctx.garments.filter((g) => ON_HOME.includes(g.id)).map((g) => keep(g, "id", "say", "how", "alone", "traits", "care")),
  detergents: ctx.detergents.map((d) => ({ ...keep(d, "id", "name", "short", "aliases", "role", "form"), label: keep(d.label, "status", "bans", "allows", "quote", "ph", "protease", "source") })) };
out("data/app.json", JSON.stringify(app));
const ogName = (p) => `og/${p.replace(/index\.html$/, "").replace(/\.html$/, "").replace(/\/$/, "").replace(/\//g, "-") || "home"}.png`;
ctx.assets = { css: `${base}/assets/${v}/styles.css`, js: `${base}/assets/${v}/app.js`, data: `${base}/data/app.json`, og: (p) => `${url}/${ogName(p)}` };

const pages = renderSite(ctx);
for (const p of pages) { out(p.path, p.html); const svgPng = p.og ? await renderOg(p.og) : null; if (svgPng) out(ogName(p.path), svgPng); }
const open = pages.filter((p) => !p.noindex && p.path !== "404.html");
const last = (ctx.meta.synced_at || new Date().toISOString()).slice(0, 10);
out("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${open.map((p) => `<url><loc>${url}/${p.path.replace(/index\.html$/, "")}</loc><lastmod>${last}</lastmod></url>`).join("\n")}\n</urlset>\n`);
out("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${url}/sitemap.xml\n`); out(".nojekyll", "");
console.log(`${pages.length}쪽, ${ctx.sample ? "견본 데이터" : "실제 데이터"}, 측정 주 ${ctx.insights.week}`);
