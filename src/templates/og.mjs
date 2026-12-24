// 공유 그림(og:image) 1200×630. SVG로 짜서 @resvg/resvg-js 로 PNG를 만든다.
// 한글은 같은 폴더의 og-fonts/ 에 실어 둔 IBM Plex Sans KR(OFL)로 그린다. 시스템 글꼴에 기대지 않는다.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import { flatInline } from "../art/garments.mjs";

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "og-fonts");
const fontFiles = fs.readdirSync(DIR).filter((f) => f.endsWith(".ttf")).map((f) => path.join(DIR, f));
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const clean = (s) => String(s ?? "").replace(/℃/g, "도").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/…/g, "...");
const widthOf = (ch) => (/[\u1100-\uffdc]/.test(ch) ? 1 : /[A-Z0-9]/.test(ch) ? 0.64 : ch === " " ? 0.3 : 0.56);

/** 글자 폭을 어림해 줄을 나눈다. 낱말 사이에서 먼저 끊는다. */
export function wrap(text, size, maxWidth, maxLines) {
  const words = clean(text).split(/\s+/).filter(Boolean), lines = [];
  let cur = "", w = 0;
  const wOf = (s) => [...s].reduce((n, c) => n + widthOf(c), 0) * size;
  for (const word of words) {
    const add = wOf((cur ? " " : "") + word);
    if (cur && w + add > maxWidth) { lines.push(cur); cur = word; w = wOf(word); } else { cur += (cur ? " " : "") + word; w += add; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].replace(/.{2}$/, "") + "..."; }
  return lines;
}

export function ogSvg(og, ctx) {
  const title = wrap(og.title, 62, 640, 3);
  const body = wrap((og.lines || []).join(" "), 30, 640, 4);
  const garments = (og.garments || ["knit"]).slice(0, 4);
  const n = garments.length, size = n === 1 ? 300 : n === 2 ? 210 : 150;
  const tiles = []; for (let x = 0; x <= 1200; x += 100) tiles.push(`M${x} 0V630`); for (let y = 15; y <= 630; y += 100) tiles.push(`M0 ${y}H1200`);
  const cols = n <= 2 ? n : 2, x0 = 830, gap = size + 16;
  const hung = garments.map((id, i) => {
    const cx = n === 1 ? 990 : x0 + (i % cols) * gap + (n <= 2 ? 0 : 0) + size / 2 - (cols * gap) / 2 + 160;
    const y = n <= 2 ? 96 : 96 + Math.floor(i / cols) * (size + 40);
    const row2 = n > 2 && i >= cols;
    return `${row2 ? "" : `<rect x="${cx - 9}" y="${y - 20}" width="18" height="44" rx="4" fill="${i === 0 ? "#FFD60A" : "#fff"}" stroke="#000" stroke-width="2.500"/>`}<g transform="translate(${cx - size / 2},${y}) scale(${size / 120})">${flatInline(id, 1.5 * 120 / size + 0.6)}</g>`;
  }).join("");
  let y = 214;
  const titleSvg = title.map((l) => { const t = `<text x="96" y="${y}" font-size="62" font-weight="700">${esc(l)}</text>`; y += 76; return t; }).join("");
  y += 4;
  const mark = og.warn ? body.map((l, i) => `<rect x="90" y="${y - 30 + i * 44}" width="${Math.min(660, [...l].reduce((a, c) => a + widthOf(c), 0) * 30 + 14)}" height="40" fill="#FFD60A"/>`).join("") : "";
  const bodySvg = body.map((l) => { const t = `<text x="96" y="${y}" font-size="30" font-weight="400">${esc(l)}</text>`; y += 44; return t; }).join("");
  const sample = ctx?.sample ? "견본 데이터" : "출처 GenRank.com";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" font-family="IBM Plex Sans KR" fill="#000">
<rect width="1200" height="630" fill="#DFE4E6"/><path d="${tiles.join("")}" stroke="#C9D0D3" stroke-width="3" fill="none"/>
<path d="M-10 78Q600 112 1210 78" stroke="#000" stroke-width="3" fill="none"/>
<rect x="56" y="64" width="724" height="510" fill="#FDFDFC" stroke="#000" stroke-width="2.500"/>
<path d="M56 96H780M56 542H780" stroke="#000" stroke-width="2" stroke-dasharray="9 7" fill="none"/>
<text x="96" y="136" font-size="26" font-weight="700">${esc(clean(og.kicker || "울 빼고"))}</text>
${titleSvg}${mark}${bodySvg}
<text x="96" y="526" font-size="22" font-weight="400">울 빼고  세탁기 돌리기 전에 빼야 할 옷  ${sample}</text>
${hung}
</svg>`;
}

export async function renderOg(og, ctx) {
  const svg = ogSvg(og, ctx);
  const r = new Resvg(svg, { fitTo: { mode: "width", value: 1200 }, font: { fontFiles, loadSystemFonts: false, defaultFontFamily: "IBM Plex Sans KR" } });
  return r.render().asPng();
}
