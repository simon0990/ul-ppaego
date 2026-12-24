// 화면 조각을 HTML로 바꾸는 함수들. 첫 HTML(빌드)과 브라우저가 같이 쓴다.
import { josa } from "./answer.js";
export const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const GENRANK = "https://www.genrank.com/ko-kr";

const ymd = (d) => /^(\d{4})-(\d{2})-(\d{2})/.exec(d || "");
const monthDay = (d) => { const m = ymd(d); return m ? `${Number(m[2])}월 ${Number(m[3])}일` : ""; };
export const dayText = (d) => { const m = ymd(d); return m ? `${Number(m[1])}년 ${Number(m[2])}월 ${Number(m[3])}일` : ""; };

export const flat = (id, cls = "") => `<svg class="flat c-${id}${cls ? ` ${cls}` : ""}" viewBox="0 0 120 120" aria-hidden="true"><use href="#g-${id}"/></svg>`;

export const sourceLink = (s) => (s?.url ? `<a href="${esc(s.url)}" rel="noopener nofollow" target="_blank">${esc(s.publisher || "원문")}</a>${s.checked ? `, ${dayText(s.checked)}에 봤어요` : ""}` : "");
/** 남의 말을 옮긴 것. 누가 한 말인지와 원문 주소가 늘 붙는다. */
export const quoteHtml = (q) => `<figure class="quote"><blockquote>${esc(q.ko || q.text)}</blockquote>${q.ko ? `<p lang="en">${esc(q.text)}</p>` : ""}<figcaption>${esc(q.who)}${q.source?.url ? ` (${sourceLink(q.source)})` : ""}</figcaption></figure>`;

/** 큰 답 한 칸. 분홍 고무장갑이 빼야 할 옷을 집어 든다. */
export function answerHtml(a, base = "") {
  const held = a.out.slice(0, 3).reverse();
  const clothes = held.map((i, n) => { const k = held.length - 1 - n; return `<g transform="translate(${8 + k * 26},${104 - k * 2}) rotate(${-5 - k * 11} 66 10) scale(1.2)"><use class="c-${i.garment.id}" href="#g-${i.garment.id}" width="120" height="120"/></g>`; }).join("");
  return `<div class="ans__say"><h2>${a.title.map((t) => `<span>${esc(t)}</span>`).join(" ")}</h2>${a.why ? `<p>${esc(a.why)}</p>` : ""}${a.button ? `<a class="btn" id="how" href="${base}/wash/${a.out.length === 1 ? `${a.out[0].garment.id}/` : ""}">${esc(a.button)}</a>` : ""}</div>
<svg class="hand hand--${a.mood}" viewBox="0 0 240 270" aria-hidden="true"><use href="#h-${a.mood}" width="240" height="270"/>${clothes}${a.mood === "pinch" ? `<use href="#h-front" width="240" height="270"/>` : ""}</svg>`;
}

/** 뺀 옷 빠는 법. 버튼을 누르면 아래에서 올라온다. */
export function sheetHtml(a, base = "") {
  return a.out.map((i) => {
    const g = i.garment, dq = i.match.quotes.find((q) => q.side === "detergent");
    return `<section class="how">${flat(g.id)}<h3>${esc(g.say)}</h3><ol>${g.how.map((t) => `<li>${esc(t)}</li>`).join("")}</ol>${dq ? `<details><summary>세제 뒷면엔 뭐라고 적혀 있어요?</summary>${quoteHtml(dq)}</details>` : ""}${g.care.wash === "no_water" ? "" : `<p class="more"><a href="${base}/wash/${g.id}/">${josa(esc(g.say), "이랑", "랑")} 맞는 세제 보기</a></p>`}</section>`;
  }).join("");
}

/** GenRank.com 답을 쓴 곳마다 붙는 출처. path 는 원본 쪽(질문, 이름, 카테고리)이다. */
export const credit = ({ week, sample }, path = "") => `출처 <a href="${GENRANK}${path}" rel="noopener" target="_blank">GenRank.com</a>${sample ? " (지금은 연습용 숫자)" : `, ${monthDay(week)}에 물어본 답`}`;
/** 목록에 없는 세제: 통 뒷면을 보고 셋 중 하나를 고른다. */
const own = (id, short, label) => ({ id, short, own: true, name: "우리 집 세제", kind: "detergent", role: "general", form: "liquid", label: { bans: [], quote: null, ph: null, source: null, status: "verified", ...label } });
export const OWN = Object.fromEntries([
  own("own-ban", "우리 집 세제", { bans: ["wool", "silk", "neutral_only"] }),
  own("own-neutral", "우리 집 중성세제", { ph: "중성" }),
  own("own-unknown", "우리 집 세제", { status: "not_found" }),
].map((d) => [d.id, d]));
