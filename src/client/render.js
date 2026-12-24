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

/** 세제 뒷면이 울이나 실크를 두고 뭐라고 했는지. 라벨에 적힌 만큼만 말한다. */
export function labelSays(p) {
  const l = p?.label || {}, bans = l.bans || [];
  if (l.status === "not_found" || !l.status) return "뒷면 문구를 아직 확인하지 못했습니다.";
  if (p.role === "wool_ok") return "울과 섬세한 옷에 쓰라고 만든 중성세제입니다.";
  if ((l.allows || []).includes("wool")) return "물세탁이 되는 울과 실크에는 써도 된다고 적혀 있습니다.";
  const names = [bans.includes("wool") && "울", bans.includes("silk") && "실크", bans.includes("neutral_only") && "중성세제 전용 옷", bans.includes("delicate_course") && "울·섬세 코스"].filter(Boolean);
  if (!names.length) return "뒷면에는 울이나 실크를 빼라는 말이 없습니다.";
  const last = names.at(-1), c = last.charCodeAt(last.length - 1) - 0xac00;
  return `뒷면이 ${names.join(", ")}${c % 28 ? "을" : "를"} 막습니다.${bans.includes("silk") && !bans.includes("wool") && !bans.includes("neutral_only") ? " 울은 이름으로 적혀 있지 않습니다." : ""}`;
}

/** 이유가 같은 옷끼리 묶는다. "니트, 머플러: …" */
function byReason(pulled) {
  const map = new Map();
  for (const p of pulled) { const r = p.match.reason; if (!map.has(r)) map.set(r, []); const n = shortName(p.garment); if (!map.get(r).includes(n)) map.get(r).push(n); }
  return [...map.entries()].map(([reason, names]) => ({ reason, names: names.length > 3 ? `${names.slice(0, 3).join(", ")} 외 ${names.length - 3}가지` : names.join(", ") }));
}

/**
 * 첫 화면의 "왜": 세제 뒷면 문구를 라벨로 보여 준다. 뒷면에 말이 없으면 없다고 말하고 옷 쪽 문구를 보여 준다.
 */
export function reasonHtml(result, detergent) {
  if (!result.loads.length) return `<div class="tag-label"><p class="tag-label__t">아래에서 옷을 눌러 대야에 담으세요.</p><p>담는 대로 통을 나누고, 빼야 할 옷을 줄에 겁니다.</p></div>`;
  if (!detergent) return `<div class="tag-label"><p class="tag-label__t">세제를 아직 고르지 않았습니다</p><p>우리 집 세제를 고르면 뒷면 문구와 옷 라벨을 맞대 봅니다.</p></div>`;
  const known = detergent.label?.status === "verified" || detergent.label?.status === "same_line";
  const all = result.loads.flatMap((l) => l.items);
  const blocked = all.filter((i) => i.match.status === "stop" || i.match.status === "shop"), check = all.filter((i) => i.match.status === "check");
  const head = `<p class="tag-label__t">${esc(detergent.name)} 뒷면</p>`;
  const same = detergent.label?.status === "same_line" ? `<p class="tag-label__n">같은 제품군의 표시사항으로 확인했습니다.</p>` : "";
  const src = known && !detergent.own ? `<p class="tag-label__s">${sourceLink(detergent.label.source)}</p>` : "";
  const dq = uniq(blocked.flatMap((p) => p.match.quotes).filter((q) => q.side === "detergent"))[0];
  const lines = (list) => { const rs = byReason(list); return rs.slice(0, 4).map((r) => `<p class="tag-label__so"><b>${esc(r.names)}</b> ${esc(r.reason)}</p>`).join("") + (rs.length > 4 ? `<p class="tag-label__so">나머지 옷의 이유는 아래 통마다 적었습니다.</p>` : ""); };
  const top = dq ? `<blockquote cite="${esc(dq.source?.url || "")}"><mark>${esc(dq.text)}</mark></blockquote>${same}` : `<p class="tag-label__silent">${detergent.own && known ? "직접 읽은 뒷면: 중성이고 막는 옷감은 없음" : esc(labelSays(detergent))}</p>${same}`;
  if (!blocked.length && !check.length) {
    const why = { hand: "손으로 빠는 옷", keep: "양이 적어 모아 두기" };
    const aside = result.loads.filter((l) => why[l.slot]).flatMap((l) => l.items.map((i) => `${shortName(i.garment)}(${why[l.slot]})`));
    return `<div class="tag-label">${head}${top}${src}<p>이 세제가 막는 옷은 이 바구니에 없습니다.${aside.length ? ` 따로 둔 옷: ${esc(aside.join(", "))}.` : ""}</p></div>`;
  }
  const list = blocked.length ? blocked : check;
  const gq = dq ? null : list.flatMap((p) => p.match.quotes).find((q) => q.side === "garment");
  const quote = gq ? `<blockquote class="tag-label__gq" cite="${esc(gq.source?.url || "")}">${esc(gq.who)}: <mark>${esc(gq.ko || gq.text)}</mark></blockquote>${original(gq)}<p class="tag-label__s">${sourceLink(gq.source)}</p>` : "";
  const tip = known || detergent.own ? "" : `<div class="readit"><p><b>세제 통 뒷면에 뭐라고 적혀 있나요?</b> "사용할 수 없는 것" 칸을 보고 고르면 그 말로 다시 나눕니다.</p>${OWN_CHOICES.slice(0, 2).map(([id, t]) => `<button type="button" data-own="${id}">${esc(t)}</button>`).join("")}</div>`;
  return `<div class="tag-label${blocked.length ? " tag-label--stop" : ""}">${head}${top}${src}${lines(list)}${quote}${tip}</div>`;
}

/** 이 세제를 부른 AI 답이 울 이야기도 했는지. 바로 아래에 뒷면 문구가 온다. */
export function toldText(det) {
  if (!det) return "";
  const { mentions: n, told } = det;
  if (told === 0) return `이 세제가 나온 AI 답 ${n}개 가운데 울, 실크, 중성세제를 말한 답은 없었습니다.`;
  if (told === n) return `이 세제가 나온 AI 답 ${n}개가 모두 울, 실크, 중성세제를 말했습니다.`;
  return `이 세제가 나온 AI 답 ${n}개 가운데 울, 실크, 중성세제를 말한 답은 ${told}개${told / n < 0.2 ? "뿐이었습니다" : "였습니다"}.`;
}
/** 큰 한 줄은 "빼고," 뒤에서 끊는다. */
export const headHtml = (text) => text.split(/(?<=고, |[로두], |니다\. )/).map((t) => `<span>${esc(t)}</span>`).join("");

/** 짧은 주: "12월 20일 주" */
export const shortWeek = (w) => { const m = /^\d{4}-(\d{2})-(\d{2})/.exec(w || ""); return m ? `${Number(m[1])}월 ${Number(m[2])}일 주` : ""; };
/** 숫자 바로 옆에 붙는 작은 출처. 원본 GenRank.com 쪽으로 간다. */
export const srcTag = (href, week, sample) => `<a class="srctag" href="${esc(href)}" rel="noopener" target="_blank">${sample ? "견본 데이터, 실제 값의 " : ""}출처 GenRank.com, ${shortWeek(week)}</a>`;
/** 큰 한 줄 위의 꼬리: 이 결과가 어느 세제 기준이고, 이번 주 AI 몇 곳이 그 세제를 말했는지. */
export function byHtml(detergent, row, models) {
  if (!detergent) return "";
  if (detergent.own) return "직접 읽은 뒷면 기준";
  const name = `<b>${esc(detergent.name)}</b>`;
  return row?.now && models ? `이번 주 AI ${models}곳 가운데 ${row.now}곳이 말한 ${name} 기준` : row ? `최근 AI 답에 나온 ${name} 기준` : `${name} 기준. 최근 AI 답에는 나오지 않은 세제입니다`;
}

/** AI 답이 이 세제를 두고 한 말. 큰 줄은 센 숫자, 작은 줄은 답 한 토막이다. 바로 아래에 뒷면 문구가 온다. */
export function toldHtml(det, { sample, week, empty = false } = {}) {
  if (empty) return `<div class="ai"><p class="ai__t">AI 답</p><p class="ai__n">이번에는 AI 답을 받지 못했습니다.</p><p>세제 뒷면과 옷 라벨만으로 나눕니다. 답이 들어오면 여기에 다시 나옵니다.</p></div>`;
  if (!det) return "";
  const page = det.entitySlug ? `e/${det.entitySlug}` : `q/${det.questions[0]}`;
  const said = det.said ? `<blockquote><b>${esc(det.said.model)}</b> "${esc(det.said.text)}"</blockquote>` : "";
  return `<div class="ai"><p class="ai__t">AI 답</p><p class="ai__n">${esc(toldText(det))}</p>${said}<p class="ai__w">${srcTag(`https://www.genrank.com/ko-kr/${page}`, week, sample)}</p></div>`;
}

/** 이 화면의 니트와 세제가 어디서 왔는지: 이번 주 AI 답에서 몇 개가 그 이름을 불렀나. */
export function namedHtml({ sample, week, questions, category, det, knit, knitTotal }) {
  const GR = "https://www.genrank.com/ko-kr";
  const lines = [], links = [];
  if (det) {
    lines.push(`<b>${esc(det.name)}</b> 이번 주 답 ${det.latest}개(지난주 ${det.prev}개), 이번 주까지 4주 동안의 답 ${det.mentions}개에 나왔습니다.`);
    for (const s of det.questions) links.push({ href: `${GR}/q/${s}`, text: `질문 "${questions?.[s] || s}"` });
    if (det.entitySlug) links.push({ href: `${GR}/e/${det.entitySlug}`, text: `이름 "${det.name}"` });
  }
  if (knit) {
    lines.push(`<b>${esc(knit.name)} 니트</b> 니트 브랜드를 권한 답 ${knitTotal}개 가운데 ${knit.mentions}개에 나왔습니다.`);
    links.push({ href: `${GR}/q/${knit.questions[0]}`, text: `질문 "${questions?.[knit.questions[0]] || "니트"}"` });
    if (knit.entitySlug) links.push({ href: `${GR}/e/${knit.entitySlug}`, text: `이름 "${knit.name}"` });
  }
  if (!lines.length) return "";
  links.push({ href: `${GR}/c/${category}`, text: "세제·청소 카테고리" });
  return `<div class="named"><ul>${lines.map((l) => `<li>${l}</li>`).join("")}</ul>${creditHtml({ sample, week, links })}<p class="fine">많이 불렸다는 것은 품질이나 판매 순위가 아닙니다.</p></div>`;
}

const SLOT = { run: null, apart: "따로", hand: "손으로", keep: "모아 두기", shop: "세탁소로" };
const WHEN = (load) => SLOT[load.slot];

function detergentCell(load, detergent) {
  const u = load.detergent.use;
  if (u === "none") return `물에 넣지 않습니다.`;
  if (u === "mine") {
    return `<b>우리 집 세제 그대로</b>${load.dose ? ` <span class="${load.dose.over ? "warn" : ""}">${esc(load.dose.text)}</span>` : ""}${load.coldNote ? ` <span class="warn">${esc(load.coldNote)}</span>` : ""}`;
  }
  const reasons = [...new Set(load.items.filter((i) => i.match.status === (u === "neutral" ? "stop" : "check")).map((i) => i.match.reason))];
  if (u === "neutral") return `<b class="warn">${load.detergent.wool ? "울 전용 중성세제만" : load.id === "down" ? "다운 전용 세제나 중성세제만" : "중성세제만"}</b> ${detergent ? "우리 집 세제는 넣지 않습니다. " : ""}${esc(reasons.join(" "))}`;
  return `<b class="warn">뒷면 확인 뒤에</b> ${esc(reasons.join(" "))}`;
}

const ORDER = ["", "먼저 돌리기", "그다음 돌리기", "세 번째로 돌리기"];
function loadHtml(load, n, { detergent, softener }) {
  const when = WHEN(load);
  const syms = symbolsForLoad(load);
  const quotes = uniq(load.items.flatMap((i) => i.match.quotes));
  const softQuotes = uniq(load.items.flatMap((i) => i.softener.quotes));
  const softNames = load.items.filter((i) => i.softener.status === "stop").map((i) => shortName(i.garment)).join(", ");
  const rows = [];
  rows.push(["세제", detergentCell(load, detergent)]);
  if (load.id !== "shop") {
    rows.push(["물", load.maxTemp ? `${load.maxTemp}℃ 이하` : "라벨의 온도 표시를 따르세요"]);
    rows.push(["코스", `${esc(load.method)}${load.spin ? `, 탈수는 ${esc(load.spin)}` : ""}${load.run && load.minutes ? `. 보통 ${load.minutes}분쯤 걸립니다` : ""}`]);
    if (softener) rows.push(["유연제", load.softenerUse === "no" ? `<b class="warn">넣지 않기</b> ${esc(softNames)}${softNames ? " 때문입니다." : ""}` : "넣어도 됩니다"]);
  }
  rows.push([load.id === "shop" ? "맡긴 뒤" : "말리기", `${esc(load.id === "shop" ? "입은 뒤에는 옷걸이에 걸어 통풍시킵니다." : load.dry)}${load.dryer === "no" && load.id !== "shop" ? " 건조기는 쓰지 않습니다." : ""}`]);
  if (load.heavy) rows.push(["양", `<span class="warn">${esc(load.heavy)}</span>`]);
  for (const c of load.cautions) rows.push(["라벨", esc(c)]);
  return `<li class="strip${load.slot === "run" ? "" : " strip--later"}" data-load="${load.id}">
<div class="strip__head"><span class="strip__no">${when ? esc(when) : ORDER[n] || `${n}번째로 돌리기`}</span><h3>${esc(load.title)}</h3><span class="strip__kg">약 ${load.weightKg}kg, 추정</span></div>
<ul class="strip__items">${load.items.map((i) => `<li class="${i.match.status === "stop" || i.match.status === "shop" ? "is-out" : ""}">${flat(i.garment.id, 40)}<span>${esc(i.garment.name)}${i.qty > 1 ? ` ${i.qty}` : ""}${i.garment.brand ? `<small>${esc(i.garment.brand.brand)}</small>` : ""}</span></li>`).join("")}</ul>
<dl class="strip__dl">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
<div class="strip__syms">${syms.map((s) => `<span>${s.svg}<small>${esc(s.text)}</small></span>`).join("")}</div>
${quotes.length || softQuotes.length ? `<div class="strip__quotes">${quotes.map((q) => quoteHtml(q, { mark: q.side === "detergent" })).join("")}${softQuotes.map((q) => quoteHtml({ ...q, who: `유연제: ${q.who}` })).join("")}</div>` : ""}
</li>`;
}

/** 통마다 라벨 한 줄. 지금 돌릴 통이 먼저, 번호가 붙는다. */
export function loadsHtml(result, ctx) {
  if (!result.loads.length) return `<li class="strip strip--empty"><div class="strip__head"><h3>바구니가 비었습니다</h3></div><p>옷을 하나 담으면 여기에 통마다 물 온도와 코스가 나옵니다.</p></li>`;
  const now = result.loads.filter((l) => l.slot === "run"), later = result.loads.filter((l) => l.slot !== "run");
  return now.map((l, i) => loadHtml(l, now.length > 1 ? i + 1 : 1, ctx)).join("") + later.map((l) => loadHtml(l, 0, ctx)).join("");
}

/** 쪽지와 공유 글에 쓰는 줄글. */
export function loadsText(result, detergent) {
  const out = [result.headline];
  let n = 0;
  for (const l of [...result.loads.filter((x) => x.slot === "run"), ...result.loads.filter((x) => x.slot !== "run")]) {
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
