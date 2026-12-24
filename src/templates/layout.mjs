// <head>와 쪽 틀. 모든 쪽이 이 함수를 거친다.
import { esc } from "../client/render.js";
import { flatSprite } from "../art/garments.mjs";

export function layout({ ctx, path, title, description, body, jsonLd = [], noindex = false, home = false, script = false, hasOg = true }) {
  const { base, url, name } = ctx.site;
  const loc = `${url}/${path.replace(/index\.html$/, "")}`;
  const full = home ? title : `${title} | ${name}`;
  const ld = [].concat(jsonLd).filter(Boolean).map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`).join("\n");
  const robots = ctx.sample || noindex ? `<meta name="robots" content="noindex">` : "";
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${esc(description)}">
${robots}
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
<meta name="theme-color" content="#dfe4e6">
<link rel="icon" href="${base}/icons/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${base}/icons/icon-180.png">
<link rel="manifest" href="${base}/icons/site.webmanifest">
<link rel="stylesheet" href="${base}/fonts/fonts.css">
<link rel="stylesheet" href="${ctx.assets.css}">
${script ? `<link rel="modulepreload" href="${ctx.assets.js}">` : ""}
${ld}
</head>
<body${home ? ' class="home"' : ""}>
<a class="skip" href="#main">본문으로 건너뛰기</a>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${flatSprite()}</defs></svg>
${ctx.sample ? `<p class="sample" role="note">견본 데이터로 만든 화면입니다. 숫자는 실제 AI 답이 아닙니다.</p>` : ""}
<header class="top">
<a class="mark" href="${base}/" aria-label="울 빼고 첫 화면"><span>울 빼고</span></a>
<nav aria-label="주요 쪽"><a href="${base}/wash/">옷별 세탁</a><a href="${base}/detergent/">세제 뒷면</a><a href="${base}/about/">만든 방법</a></nav>
</header>
<main id="main">
${body}
</main>
<footer class="foot">
<p>AI가 자주 말했다는 것은 품질 순위도 판매 순위도 아닙니다. 이 화면은 어떤 제품이 좋다 나쁘다를 말하지 않고, 뒷면에 적힌 문구를 옮깁니다.</p>
<p>${ctx.sample ? "견본 데이터로 만든 화면입니다. 실제 값의 출처는" : "AI 답의 출처는"} <a href="https://www.genrank.com/ko-kr" rel="noopener" target="_blank">GenRank.com</a>입니다. 답의 수는 GenRank.com이 발표한 결과가 아니라 울 빼고가 그 답을 읽고 센 것입니다. 옷 무게는 추정값입니다.</p>
<p><a href="${base}/about/">데이터 출처와 세는 법</a> <a href="${esc(ctx.site.repo)}" rel="noopener" target="_blank">소스 코드</a></p>
</footer>
${script ? `<script type="module" src="${ctx.assets.js}"></script>` : ""}
</body>
</html>
`;
}
