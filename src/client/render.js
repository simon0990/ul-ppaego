// 결과를 HTML로 바꾸는 순수 함수들. 서버(첫 HTML)와 브라우저가 같이 쓴다.
// 규칙은 여기 없다. engine.mjs 의 sortBasket 결과를 받아 그리기만 한다.
import { symbolsForLoad } from "./symbols.js";
import { shortName } from "./stage.js";

export const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/** "2026-12-20" → "2026년 12월 20일 주 측정" */
export function weekText(week, { measured = true } = {}) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(week || "");
  if (!m) return "측정 주 모름";
  return `${m[1]}년 ${Number(m[2])}월 ${Number(m[3])}일 주${measured ? " 측정" : ""}`;
}
export const dayText = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ""); return m ? `${m[1]}.${m[2]}.${m[3]}` : ""; };

/** 숫자나 이름 옆에 붙는 출처 한 줄. links: [{href, text}] */
export function creditHtml({ sample, week, links = [] }) {
  const gr = `<a href="https://www.genrank.com/ko-kr" rel="noopener" target="_blank">GenRank.com</a>`;
  const head = sample ? `견본 데이터, 실제 측정 아님. 실제 값의 출처는 ${gr}` : `출처 ${gr}`;
  return `<p class="credit">${head}, ${weekText(week)}${sample ? " 형식" : ""}${links.length ? `<span class="credit__links">${links.map((l) => `<a href="${esc(l.href)}" rel="noopener" target="_blank">${esc(l.text)}</a>`).join(" ")}</span>` : ""}</p>`;
}

const KIND = { retailer: "판매처", maker: "제조사", government: "정부 자료", standard_body: "표준 기관", press: "언론·전문 매체", academic: "학술지" };
export function sourceLink(source, label) {
  if (!source?.url) return "";
  const kind = KIND[source.type] ? `${KIND[source.type]} ` : "";
  return `<a class="src" href="${esc(source.url)}" rel="noopener nofollow" target="_blank">${esc(label || `${kind}${source.publisher || "출처"}`)}${source.checked ? `, ${dayText(source.checked)} 확인` : ""}</a>`;
}

/** 외국어 원문은 우리말로 옮겨 먼저 보여 주고 원문을 작게 붙인다. */
export const original = (q) => (q.ko ? `<p class="orig" lang="en">원문: ${esc(q.text)}</p>` : "");

/** 인용 하나: 누가 한 말인지와 원문 주소가 늘 붙는다. */
export function quoteHtml(q, { mark = false } = {}) {
  return `<figure class="quote"><figcaption>${esc(q.who)}</figcaption><blockquote${q.source?.url ? ` cite="${esc(q.source.url)}"` : ""}>${mark ? `<mark>${esc(q.ko || q.text)}</mark>` : esc(q.ko || q.text)}</blockquote>${original(q)}${sourceLink(q.source)}</figure>`;
}

const flat = (id, size, title = "") => `<svg class="flat" width="${size}" height="${size}" viewBox="0 0 120 120" ${title ? `role="img" aria-label="${esc(title)}"` : 'aria-hidden="true"'}><use href="#g-${id}"/></svg>`;
const uniq = (qs) => { const seen = new Set(); return qs.filter((q) => { const k = q.who + q.text; if (seen.has(k)) return false; seen.add(k); return true; }); };

/**
 * 첫 화면의 "왜": 세제 뒷면 문구를 라벨로 보여 준다. 뒷면에 말이 없으면 없다고 말하고 옷 쪽 문구를 보여 준다.
 */
export function reasonHtml(result, detergent) {
  if (!result.loads.length) return `<div class="tag-label"><p class="tag-label__t">아래에서 옷을 눌러 대야에 담으세요.</p><p>담는 대로 통을 나누고, 빼야 할 옷을 줄에 겁니다.</p></div>`;
  const pulled = result.pulled;
  const names = [...new Set(pulled.map((p) => shortName(p.garment)))].join(", ");
  if (!detergent) return `<div class="tag-label"><p class="tag-label__t">세제를 아직 고르지 않았습니다</p><p>우리 집 세제를 고르면 뒷면 문구와 옷 라벨을 맞대 봅니다.</p></div>`;
  const known = detergent.label?.status === "verified" || detergent.label?.status === "same_line";
  const dq = uniq(pulled.flatMap((p) => p.match.quotes).filter((q) => q.side === "detergent"));
  const gq = uniq(pulled.flatMap((p) => p.match.quotes).filter((q) => q.side === "garment" && /중성|세제|효소|드라이|물세탁|enzyme|detergent|dry|mild|gentle/i.test(q.text)));
  const head = `<p class="tag-label__t">${esc(detergent.name)} 뒷면</p>`;
  const same = detergent.label?.status === "same_line" ? `<p class="tag-label__n">같은 제품군의 표시사항으로 확인했습니다.</p>` : "";
  if (dq.length) {
    return `<div class="tag-label tag-label--stop">${head}<blockquote cite="${esc(dq[0].source?.url || "")}"><mark>${esc(dq[0].text)}</mark></blockquote>${same}<p class="tag-label__s">${sourceLink(dq[0].source)}</p><p class="tag-label__so">그래서 ${esc(names)}: 이 세제와 같이 돌리지 않습니다.</p></div>`;
  }
  if (pulled.length) {
    const own = detergent.own ? "직접 읽은 뒷면에는 막는 말이 없다고 하셨습니다." : known ? "뒷면에는 울이나 실크를 빼라는 말이 없습니다." : "뒷면 문구를 아직 확인하지 못했습니다.";
    const q = gq[0];
    return `<div class="tag-label tag-label--stop">${head}<p class="tag-label__silent">${own}</p>${known && !detergent.own ? `<p class="tag-label__s">${sourceLink(detergent.label.source)}</p>` : ""}<p class="tag-label__so">막는 쪽은 옷입니다. ${esc(names)}: ${esc(pulled[0].match.reason)}</p>${q ? `<blockquote class="tag-label__gq" cite="${esc(q.source?.url || "")}">${esc(q.who)}: <mark>${esc(q.ko || q.text)}</mark></blockquote>${original(q)}<p class="tag-label__s">${sourceLink(q.source)}</p>` : ""}</div>`;
  }
  if (!known) return `<div class="tag-label">${head}<p class="tag-label__silent">뒷면 문구를 아직 확인하지 못했습니다.</p><p>돌리기 전에 뒷면의 "사용할 수 없는 것" 칸을 읽어 보세요. 아래 라벨 돋보기가 작은 글씨를 키워 줍니다.</p></div>`;
  return `<div class="tag-label">${head}<p class="tag-label__silent">이 바구니의 옷을 막는 말이 없습니다.</p><p>옷 쪽 안내에도 이 세제를 피하라는 말이 없습니다.${detergent.label?.source?.url ? ` ${sourceLink(detergent.label.source)}` : ""}</p></div>`;
}

const WHEN = (load) => load.now ? null : load.id === "shop" ? "세탁소로" : load.id === "wool" ? "손으로" : "모아 두기";

function detergentCell(load, detergent) {
  const u = load.detergent.use;
  if (u === "none") return `<b>세제 없음</b> 물에 넣지 않습니다.`;
  if (u === "mine") {
    return `<b>우리 집 세제 그대로</b>${load.dose ? ` <span class="${load.dose.over ? "warn" : ""}">${esc(load.dose.text)}</span>` : ""}${load.coldNote ? ` <span class="warn">${esc(load.coldNote)}</span>` : ""}`;
  }
  const reasons = [...new Set(load.items.filter((i) => i.match.status === (u === "neutral" ? "stop" : "check")).map((i) => i.match.reason))];
  if (u === "neutral") return `<b class="warn">${load.detergent.wool ? "울 전용 중성세제만" : "중성세제만"}</b> ${detergent ? "우리 집 세제는 넣지 않습니다. " : ""}${esc(reasons.join(" "))}`;
  return `<b class="warn">뒷면 확인 뒤에</b> ${esc(reasons.join(" "))}`;
}

function loadHtml(load, n, { detergent, softener }) {
  const when = WHEN(load);
  const syms = symbolsForLoad(load);
  // 옷 쪽 인용은 세제 이야기일 때만 보여 준다. 다른 주제의 문장이 근거처럼 보이면 안 된다.
  const onTopic = (q) => q.side !== "garment" || /중성|세제|효소|드라이|물세탁|enzyme|detergent|dry|mild|gentle/i.test(q.text);
  const quotes = uniq(load.items.flatMap((i) => i.match.quotes)).filter(onTopic);
  const softQuotes = uniq(load.items.flatMap((i) => i.softener.quotes));
  const softNames = load.items.filter((i) => i.softener.status === "stop").map((i) => shortName(i.garment)).join(", ");
  const rows = [];
  rows.push(["세제", detergentCell(load, detergent)]);
  if (load.id !== "shop") {
    rows.push(["물", load.maxTemp ? `${load.maxTemp}℃ 이하` : "라벨의 온도 표시를 따르세요"]);
    rows.push(["코스", `${esc(load.method)}${load.spin ? `, 탈수는 ${esc(load.spin)}` : ""}${load.run && load.minutes ? `. 보통 ${load.minutes}분쯤 걸립니다` : ""}`]);
    rows.push(["유연제", !softener ? "고르지 않았습니다" : load.softenerUse === "no" ? `<b class="warn">넣지 않기</b> ${esc(softNames)}${softNames ? " 때문입니다." : ""}` : "넣어도 됩니다"]);
  }
  rows.push(["말리기", `${esc(load.dry)}${load.dryer === "no" ? " 건조기는 쓰지 않습니다." : load.dryer === "low" ? " 건조기는 저온으로." : ""}`]);
  return `<li class="strip${when ? " strip--later" : ""}" data-load="${load.id}">
<div class="strip__head"><span class="strip__no">${when ? esc(when) : `${n}번째로 돌리기`}</span><h3>${esc(load.title)}</h3><span class="strip__kg">약 ${load.weightKg}kg, 추정</span></div>
<ul class="strip__items">${load.items.map((i) => `<li class="${i.match.status === "stop" || i.match.status === "shop" ? "is-out" : ""}">${flat(i.garment.id, 40)}<span>${esc(i.garment.name)}${i.qty > 1 ? ` ${i.qty}` : ""}${i.garment.brand ? `<small>${esc(i.garment.brand.brand)}</small>` : ""}</span></li>`).join("")}</ul>
<dl class="strip__dl">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
<div class="strip__syms">${syms.map((s) => `<span>${s.svg}<small>${esc(s.text)}</small></span>`).join("")}</div>
${quotes.length || softQuotes.length ? `<div class="strip__quotes">${quotes.map((q) => quoteHtml(q, { mark: q.side === "detergent" })).join("")}${softQuotes.map((q) => quoteHtml({ ...q, who: `유연제: ${q.who}` })).join("")}</div>` : ""}
</li>`;
}

/** 통마다 라벨 한 줄. 지금 돌릴 통이 먼저, 번호가 붙는다. */
export function loadsHtml(result, ctx) {
  if (!result.loads.length) return `<li class="strip strip--empty"><div class="strip__head"><h3>바구니가 비었습니다</h3></div><p>옷을 하나 담으면 여기에 통마다 물 온도와 코스가 나옵니다.</p></li>`;
  const now = result.loads.filter((l) => l.now), later = result.loads.filter((l) => !l.now);
  return now.map((l, i) => loadHtml(l, i + 1, ctx)).join("") + later.map((l) => loadHtml(l, 0, ctx)).join("");
}

/** 쪽지와 공유 글에 쓰는 줄글. */
export function loadsText(result, detergent) {
  const out = [result.headline];
  let n = 0;
  for (const l of [...result.loads.filter((x) => x.now), ...result.loads.filter((x) => !x.now)]) {
    const when = WHEN(l) || `${++n}번째`;
    const items = l.items.map((i) => shortName(i.garment) + (i.qty > 1 ? ` ${i.qty}` : "")).join(", ");
    const det = l.detergent.use === "mine" ? "우리 집 세제" : l.detergent.use === "neutral" ? (l.detergent.wool ? "울 전용 중성세제" : "중성세제") : l.detergent.use === "check" ? "세제 뒷면 확인" : "세제 없음";
    out.push({ when, title: l.title, items, line: l.id === "shop" ? "물에 넣지 않기" : `${l.maxTemp ? `${l.maxTemp}℃ 이하, ` : ""}${l.method}, ${det}` });
  }
  return out;
}

/** 직접 읽은 뒷면: 세 가지 답으로 임시 세제를 만든다. */
export const OWN = {
  "own-ban": { id: "own-ban", own: true, name: "우리 집 세제", short: "우리집", kind: "detergent", role: "general", form: "liquid", label: { status: "verified", bans: ["wool", "silk", "neutral_only"], quote: "직접 읽은 뒷면: 울, 실크, 중성세제 전용 의류에는 쓰지 말라고 적혀 있음", ph: null, enzyme: null, source: null } },
  "own-neutral": { id: "own-neutral", own: true, name: "우리 집 세제", short: "우리집", kind: "detergent", role: "general", form: "liquid", label: { status: "verified", bans: [], quote: null, ph: "중성", enzyme: null, source: null } },
  "own-unknown": { id: "own-unknown", own: true, name: "우리 집 세제", short: "우리집", kind: "detergent", role: "general", form: "liquid", label: { status: "not_found", bans: [], quote: null, ph: null, enzyme: null, source: null } },
};
export const OWN_CHOICES = [
  ["own-ban", "울이나 실크에 쓰지 말라고 적혀 있다", "\"모, 견\", \"울, 실크\", \"중성세제 전용 의류\" 같은 말이 사용상 주의에 있습니다."],
  ["own-neutral", "중성이라고 적혀 있고, 막는 옷감은 없다", "액성 칸에 \"중성\"이라고 적혀 있습니다."],
  ["own-unknown", "읽어도 잘 모르겠다", "확인하지 못한 세제로 두고, 옷 쪽 안내만으로 나눕니다."],
];
