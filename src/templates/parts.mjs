// 쪽들이 같이 쓰는 조각: GenRank 링크, 측정 주, 옷 그림, 판정 말.
import { esc, weekText, sourceLink, dayText, creditHtml } from "../client/render.js";
import { flat } from "../art/garments.mjs";
export { esc, weekText, sourceLink, dayText, flat };

export const GR = "https://www.genrank.com/ko-kr";
export const grQ = (slug) => `${GR}/q/${slug}`;
export const grE = (slug) => `${GR}/e/${slug}`;
export const grC = (key) => `${GR}/c/${key}`;
/** 숫자나 이름 옆에 붙는 출처 한 줄. 질문, 이름, 카테고리 가운데 있는 것을 다 건다. */
export function credit(ctx, { q = [], entity = null, category = null, week = ctx.insights.week } = {}) {
  const links = [];
  for (const slug of [].concat(q)) { const qq = findQuestion(ctx, slug); links.push({ href: grQ(slug), text: `질문 "${qq?.text || slug}"` }); }
  if (entity?.slug) links.push({ href: grE(entity.slug), text: `이름 "${entity.name}"` });
  if (category) links.push({ href: grC(category), text: category === "products-fashion" ? "패션 카테고리" : "세제·청소 카테고리" });
  return creditHtml({ sample: ctx.sample, week, links });
}

/** "답 16개": 누르면 그 이름의 원본 GenRank.com 쪽(없으면 그 이름이 나온 질문 쪽)으로 간다. */
export const countLink = (row, text = `답 ${row.mentions}개`) => `<a class="cnt" href="${row.entitySlug ? grE(row.entitySlug) : grQ(row.questions[0])}" rel="noopener" target="_blank" aria-label="${esc(row.name)}: ${esc(text)}, GenRank.com에서 보기">${esc(text)}</a>`;

export function findQuestion(ctx, slug) {
  for (const g of ["detergent", "softener", "clothes"]) { const q = ctx.questions[g].find((x) => x.slug === slug); if (q) return { ...q, group: g }; }
  return null;
}
export const categoryOf = (ctx, group) => (group === "clothes" ? ctx.questions.category.clothes : ctx.questions.category.detergent);

export const VERDICT = {
  stop: { word: "같이 돌리지 않기", cls: "v-stop" },
  shop: { word: "세탁소로", cls: "v-stop" },
  check: { word: "뒷면 확인 필요", cls: "v-check" },
  ok: { word: "같이 돌려도 됨", cls: "v-ok" },
};
export const LABEL_STATUS = { verified: "뒷면 문구 확인함", same_line: "같은 제품군 표시로 확인함", not_found: "뒷면 문구 아직 확인 못 함" };
export const BAN_WORD = { wool: "울(모)", silk: "실크(견)", neutral_only: "중성세제 전용 의류", leather_fur: "가죽·모피", no_water_wash: "물세탁 못 하는 옷", down: "다운", direct_contact: "옷에 직접 붓기" };
export const FORM = { capsule: "캡슐", liquid: "액체", powder: "가루" };
export const WASH = { hand: "손세탁", delicate: "세탁기 약한 코스", normal: "세탁기 표준 코스", no_water: "물세탁 안 함" };
export const DET = { neutral: "중성세제", any: "일반 세제도 됨" };
export const SOFT = { no: "넣지 않음", avoid: "피하는 편이 나음", ok: "넣어도 됨" };
export const DRYER = { no: "쓰지 않음", low: "저온만", ok: "써도 됨" };

/** 이번 주 AI 답에 가장 많이 나온, 라벨과 이어진 세제. */
export function topDetergent(ctx) {
  // 첫 화면은 뒷면을 읽은 세제로 연다. 읽은 것이 하나도 없을 때만 확인 못 한 세제가 나온다.
  const matched = ctx.insights.detergents.filter((d) => d.id);
  const readable = matched.filter((d) => ctx.products.find((p) => p.id === d.id).label.status !== "not_found");
  const rows = readable.length ? readable : matched;
  const best = [...rows].sort((a, b) => b.latest - a.latest || b.mentions - a.mentions)[0];
  return best ? { row: best, product: ctx.products.find((p) => p.id === best.id) } : { row: null, product: null };
}

export const DEFAULT_BASKET = [{ id: "knit", qty: 1 }, { id: "towel", qty: 4 }, { id: "leggings", qty: 1 }, { id: "sweat", qty: 1 }];

/** 옷 질문의 답에 가장 많이 나온 브랜드 가운데 공식 세탁 안내를 읽은 것. */
export function topBrand(ctx, garment) {
  for (const row of ctx.insights.brands[garment] || []) {
    const care = row.care.map((id) => ctx.brandCare.find((b) => b.id === id)).filter((b) => b && b.garment === garment && b.wash !== "no_water");
    if (care.length) return { row, care: care[0] };
  }
  return null;
}

export const crumbs = (ctx, trail) => {
  const all = [["울 빼고", `${ctx.site.base}/`], ...trail];
  return {
    html: `<nav class="crumbs" aria-label="현재 위치"><ol>${all.map(([t, h], i) => i === all.length - 1 ? `<li aria-current="page">${esc(t)}</li>` : `<li><a href="${h}">${esc(t)}</a></li>`).join("")}</ol></nav>`,
    ld: { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: all.map(([t, h], i) => ({ "@type": "ListItem", position: i + 1, name: t, item: ctx.site.url + h.slice(ctx.site.base.length) })) },
  };
};

/** 받침에 맞춰 조사를 붙인다. */
const hasFinal = (w) => { const c = String(w).trim().charCodeAt(String(w).trim().length - 1) - 0xac00; return c >= 0 && c < 11172 ? c % 28 !== 0 : /[0-9LMNR)]$/i.test(w); };
export const josa = (w, a, b) => `${w}${hasFinal(w) ? a : b}`;
