// renderSite(ctx): 모든 쪽을 만들어 돌려준다. 쪽 하나는 { path, title, description, body, jsonLd, og } 이다.
import { layout } from "./layout.mjs";
import { renderHome } from "./home.mjs";
import { detergentPage, washPage, washIndex, aiPage, notFoundPage } from "./pages.mjs";

export function renderSite(ctx) {
  const pages = [renderHome(ctx), washIndex(ctx), aiPage(ctx), notFoundPage(ctx), ...ctx.garments.map((g) => washPage(ctx, g)), ...ctx.detergents.map((d) => detergentPage(ctx, d))];
  return pages.map((p) => ({ ...p, html: layout({ ...p, ctx, hasOg: !!p.og }) }));
}
