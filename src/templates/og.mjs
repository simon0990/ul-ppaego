// 공유 그림(og:image) 1200×630. SVG로 짜서 @resvg/resvg-js 로 PNG를 만든다. 글꼴은 같은 폴더의 주아(OFL)다.
import path from "node:path"; import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import { flatInline } from "../art/garments.mjs"; import { GLOVES } from "../art/glove.mjs";
import { esc } from "../client/render.js";

const FONT = path.join(path.dirname(fileURLToPath(import.meta.url)), "og-fonts", "Jua-Regular.ttf");
/** 한글은 한 글자, 나머지는 반 글자로 쳐서 넘치지 않는 크기를 고른다. */
const fit = (text, max, width) => Math.min(max, Math.floor(width / [...text].reduce((n, c) => n + (/[가-힣]/.test(c) ? 0.95 : 0.5), 0)));

export function ogSvg({ title, line, garments }) {
  const size = Math.min(...title.map((t) => fit(t, 112, 640)));
  const held = garments.slice(0, 3).map((id, k) => `<g transform="translate(${8 + k * 26},${104 - k * 2}) rotate(${-5 - k * 11} 66 10) scale(1.2)">${flatInline(id)}</g>`).reverse().join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" font-family="BM JUA, Jua" fill="#1d2b57"><rect width="1200" height="630" fill="#bfe2f0"/>
<g transform="rotate(-2 80 100)"><rect x="76" y="66" width="190" height="72" rx="14" fill="#d23a60"/><text x="98" y="118" font-size="46" fill="#fff">울 빼고</text></g>${title.map((t, i) => `<text x="80" y="${290 + i * size * 1.18}" font-size="${size}">${esc(t)}</text>`).join("")}
<text x="80" y="560" font-size="${fit(line, 36, 660)}">${esc(line)}</text><g transform="translate(690,30) scale(2.1)">${GLOVES.pinch}${held}${GLOVES.front}</g></svg>`;
}
export async function renderOg(og) {
  return new Resvg(ogSvg(og), { fitTo: { mode: "width", value: 1200 }, font: { fontFiles: [FONT], loadSystemFonts: false, defaultFontFamily: "BM JUA" } }).render().asPng();
}
