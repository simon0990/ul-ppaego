// <head>와 쪽 틀. 모든 쪽이 이 함수를 거친다.
import { esc } from "../client/render.js";
import { flatSprite } from "../art/garments.mjs";
import { gloveSprite } from "../art/glove.mjs";

export function layout({ ctx, path, title, description, body, jsonLd = [], noindex = false, home = false, script = false, hasOg = true }) {
  const { base, url, name } = ctx.site, loc = `${url}/${path.replace(/index\.html$/, "")}`, full = home ? title : `${title} | ${name}`;
  const ld = jsonLd.filter(Boolean).map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`).join("\n");
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${esc(description)}">
${ctx.sample || noindex ? `<meta name="robots" content="noindex">` : ""}
<link rel="canonical" href="${esc(loc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(name)}">
<meta property="og:locale" content="ko_KR">
<meta property="og:title" content="${esc(full)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(loc)}">
<meta property="og:image" content="${esc(ctx.assets.og(hasOg ? path : "index.html"))}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#bfe2f0">
<link rel="icon" href="${base}/icons/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${base}/icons/icon-180.png">
<link rel="manifest" href="${base}/icons/site.webmanifest">
<link rel="stylesheet" href="${base}/fonts/fonts.css">
<link rel="stylesheet" href="${ctx.assets.css}">
${ld}
</head>
<body class="${home ? "home" : "sub"}">
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${flatSprite()}${home ? gloveSprite() : ""}</defs></svg>
${home ? "" : `<header class="top"><a class="name" href="${base}/">울 빼고</a></header>`}
<main id="main">
${body}
</main>
${home ? "" : `<footer class="end"><a href="${base}/">이거 같이 빨아도 돼요?</a><a href="${base}/wash/">옷마다 빠는 법</a><a href="${base}/ai/">AI가 한 말</a></footer>`}
${script ? `<script type="module" src="${ctx.assets.js}"></script>` : ""}
</body>
</html>
`;
}
