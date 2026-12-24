// renderSite(ctx): 모든 쪽을 만들어 돌려준다. 쪽 하나는 { path, title, description, body, jsonLd, og } 이다.
import { layout } from "./layout.mjs";
import { renderHome } from "./home.mjs";
import { detergentPage, softenerPage, washPage, carePage, askPage, aboutPage, notFoundPage, detergentIndex, softenerIndex, washIndex, careIndex, askIndex } from "./pages.mjs";

export function renderSite(ctx) {
  const pages = [renderHome(ctx)];
  for (const p of ctx.products) pages.push(p.kind === "softener" ? softenerPage(ctx, p) : detergentPage(ctx, p));
  for (const g of ctx.garments) pages.push(washPage(ctx, g));
  for (const b of ctx.brandCare) pages.push(carePage(ctx, b));
  for (const group of ["detergent", "softener", "clothes"]) for (const q of ctx.questions[group]) pages.push(askPage(ctx, { ...q, group }));
  pages.push(detergentIndex(ctx), softenerIndex(ctx), washIndex(ctx), careIndex(ctx), askIndex(ctx), aboutPage(ctx), notFoundPage(ctx));
  return pages.map((p) => ({
    path: p.path, title: p.title, description: p.description, og: p.og, ...(p.noindex ? { noindex: true } : {}),
    html: layout({ ctx, path: p.path, title: p.title, description: p.description, body: p.body, jsonLd: p.jsonLd, noindex: p.noindex, home: p.home, script: p.script, hasOg: !!p.og }),
  }));
}
