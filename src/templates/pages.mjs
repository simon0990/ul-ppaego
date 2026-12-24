// 검색으로 들어오는 쪽들: 세제, 유연제, 옷, 브랜드 안내, 질문, 만든 방법, 404.
import { matchDetergent, matchSoftener, applyBrand, encodeBasket } from "../engine.mjs";
import { symbolFromText } from "../art/symbols.mjs";
import { quoteHtml, original, labelSays } from "../client/render.js";
import { esc, flat, countLink, credit, crumbs, grQ, weekText, sourceLink, dayText, findQuestion, categoryOf, VERDICT, LABEL_STATUS, BAN_WORD, FORM, WASH, DET, SOFT, DRYER, josa, DEFAULT_BASKET } from "./parts.mjs";

const open = (ctx, basket, text) => `<a class="btn btn--go" href="${ctx.site.base}/?${encodeBasket(basket)}">${text}</a>`;
const dl = (rows) => `<dl class="facts">${rows.filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
const bigLabel = (who, text, source, note = "", ko = "") => `<div class="tag-label tag-label--big${text ? " tag-label--stop" : ""}"><p class="tag-label__t">${esc(who)}</p>${text ? `<blockquote cite="${esc(source?.url || "")}"><mark>${esc(ko || text)}</mark></blockquote>${original({ ko, text })}` : `<p class="tag-label__silent">${note}</p>`}${source?.url ? `<p class="tag-label__s">${sourceLink(source)}</p>` : ""}</div>`;
const memo = (t) => (t ? `<details class="more"><summary>확인 메모 보기</summary><p class="fine">${esc(t)}</p></details>` : "");
const mentionRow = (ctx, list, id) => list.find((r) => r.id === id) || null;
const stars = (n) => (n ? `${n}단계 (3단계가 가장 잘 녹음)` : "");

function verdictRows(ctx, rows) {
  return `<ul class="vs">${rows.map(({ g, m, href, extra }) => `<li class="${VERDICT[m.status].cls}"><a href="${href}">${flat(g.id, { size: 44 })}<span class="vs__n">${esc(extra || g.name)}</span><b>${VERDICT[m.status].word}</b><span class="vs__r">${esc(m.reason)}</span></a></li>`).join("")}</ul>`;
}

function mentionHtml(ctx, row, group) {
  const s = ctx.insights.stats, total = group === "softener" ? s.softenerAnswers : s.detergentAnswers;
  if (!row) return `<p>이번 주까지 4주 동안 받은 ${group === "softener" ? "유연제" : "세제"} 질문의 AI 답 ${total}개에는 이 이름이 나오지 않았습니다. 뒷면 문구는 따로 찾아 읽었습니다.</p>${credit(ctx, { category: categoryOf(ctx, "detergent") })}`;
  return `<p>이번 주까지 4주 동안의 AI 답 ${total}개 가운데 ${row.mentions}개가 이 이름을 불렀습니다. 이번 주 답에서는 ${row.latest}개입니다. 답을 한 AI는 ${row.models.length}가지입니다.</p>
<p class="fine">많이 불렸다는 것은 품질이나 판매 순위가 아닙니다.</p>
${credit(ctx, { q: row.questions, entity: row.entitySlug ? { slug: row.entitySlug, name: row.name } : null, category: categoryOf(ctx, "detergent") })}`;
}

export function detergentPage(ctx, p) {
  const base = ctx.site.base, path = `detergent/${p.id}/index.html`;
  const knit = ctx.garments.find((g) => g.id === "knit");
  const m = matchDetergent(knit, p);
  const known = p.label.status !== "not_found";
  const dq = m.quotes.find((q) => q.side === "detergent");
  const answer = !known ? "뒷면 문구를 아직 확인하지 못했습니다. 울 니트는 울 전용 중성세제로 따로 빠는 것이 기본입니다."
    : m.status === "ok" ? `${m.reason} 니트는 따로, 약하게 빠세요.`
    : m.status === "check" ? `${m.reason} 니트는 빼 두고 옷 안쪽 라벨부터 보세요.`
    : dq ? `${labelSays(p)} 니트는 빼고 돌리세요.`
    : `${labelSays(p)} 그래도 니트는 빼세요. ${m.reason}`;
  const c = crumbs(ctx, [["세제", `${base}/detergent/`], [p.name, `${base}/${path.replace("index.html", "")}`]]);
  const row = mentionRow(ctx, ctx.insights.detergents, p.id);
  const rows = ctx.garments.map((g) => ({ g, m: matchDetergent(g, p), href: `${base}/wash/${g.id}/` }));
  const out = rows.filter((r) => r.m.status === "stop").length, shop = rows.filter((r) => r.m.status === "shop").length;
  const bans = (p.label.bans || []).map((b) => BAN_WORD[b] || b).join(", ");
  const k = p.kca;
  const title = `${p.name}, 니트에 써도 되나요?`;
  const body = `${c.html}
<article class="page">
<header class="page__head"><h1>${esc(title)}</h1><p class="answer">${esc(answer)}</p></header>
${bigLabel(`${p.name} 뒷면`, known ? p.label.quote : null, p.label.source, known ? labelSays(p) : "표시사항을 아직 확인하지 못했습니다.")}
${p.label.status === "same_line" ? `<p class="fine">이 제품의 표시사항은 직접 읽지 못했고, 같은 제품군의 표시사항으로 확인했습니다.</p>` : ""}
<p>${open(ctx, { garments: DEFAULT_BASKET, detergent: p.id }, "이 세제로 바구니 나눠 보기")}</p>
<section><h2>옷 16가지와 맞대 본 결과</h2><p>${known ? `같이 돌리면 안 되는 옷 ${out}가지, 물에 넣지 않는 옷 ${shop}가지입니다.` : "뒷면을 확인하지 못해 옷 쪽 안내만으로 판단했습니다."} 옷을 누르면 그 옷의 세탁법으로 갑니다.</p>${verdictRows(ctx, rows)}</section>
<section><h2>뒷면에서 읽은 것</h2>${dl([["확인 상태", LABEL_STATUS[p.label.status]], ["쓰지 말라는 것", esc(bans)], ["액성", esc(p.label.ph || (known ? "표시를 찾지 못함" : ""))], ["효소", p.label.enzyme === true ? `들어 있음${p.label.enzyme_source ? ` (${sourceLink(p.label.enzyme_source)})` : ""}` : known ? "성분표에서 확인하지 못함" : ""], ["형태", FORM[p.form]], ["표준사용량", p.dose?.text ? `${esc(p.dose.text)}${p.dose.source_url ? ` <a class="src" href="${esc(p.dose.source_url)}" rel="noopener nofollow" target="_blank">표시사항 원문</a>` : ""}` : ""], ["만든 곳", esc(p.maker)], ["읽은 날", dayText(p.label.source?.checked)]])}${memo(p.notes)}</section>
${k ? `<section><h2>한국소비자원 캡슐세제 시험값</h2>${dl([["8℃ 찬물에서 녹는 정도", stars(k.cold8)], ["25℃ 물에서 녹는 정도", stars(k.warm25)], ["캡슐 하나의 빨래량", esc(k.capsule_kg_text)], ["4kg 한 번 세탁 비용", k.cost4kg ? `${k.cost4kg}원` : ""], ["7kg 한 번 세탁 비용", k.cost7kg ? `${k.cost7kg}원` : ""]])}<p class="fine">한국소비자원 비교공감 "캡슐형 세탁세제" 시험 결과에서 옮겼습니다. <a class="src" href="https://www.consumer.go.kr/user/ftc/consumer/cnsmrBBS/79/selectInfoRptDetail.do?infoId=A1081402" rel="noopener nofollow" target="_blank">소비자24 원문</a></p></section>` : ""}
<section><h2>AI 답에 얼마나 나왔나</h2>${mentionHtml(ctx, row, "detergent")}</section>
</article>`;
  const faq = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: title, acceptedAnswer: { "@type": "Answer", text: answer + (dq ? ` 뒷면 문구: "${p.label.quote}"` : "") } }] };
  return { path, title, description: `${p.name}: ${answer} ${known && p.label.quote ? `뒷면 문구: ${p.label.quote}` : ""} 옷 16가지와 맞댄 결과와 표준사용량.`.replace(/\s+/g, " ").slice(0, 155), body, jsonLd: [c.ld, faq], og: { kicker: "세제 뒷면", title: p.name, lines: [dq ? p.label.quote : answer], garments: ["knit"], warn: !!dq } };
}

export function softenerPage(ctx, p) {
  const base = ctx.site.base, path = `softener/${p.id}/index.html`;
  const towel = ctx.garments.find((g) => g.id === "towel");
  const tm = matchSoftener(towel, p);
  const known = p.label.status !== "not_found";
  const title = `${p.name}, 수건에 넣어도 되나요?`;
  const answer = `${tm.status === "stop" ? `수건에는 ${tm.reason}` : "수건에 넣어도 됩니다."} 이 유연제 뒷면에는 ${known ? (p.label.quote ? "옷감을 가리는 말 대신 다른 주의가 적혀 있습니다" : "옷감을 가리는 말이 없습니다") : "무슨 말이 있는지 아직 확인하지 못했습니다"}. 막는 쪽은 옷입니다.`;
  const c = crumbs(ctx, [["유연제", `${base}/softener/`], [p.name, `${base}/${path.replace("index.html", "")}`]]);
  const row = mentionRow(ctx, ctx.insights.softeners, p.id);
  const rows = ctx.garments.filter((g) => g.care.wash !== "no_water").map((g) => { const m = matchSoftener(g, p); return { g, m: { status: m.status === "stop" ? "stop" : "ok", reason: m.reason }, href: `${base}/wash/${g.id}/` }; });
  const body = `${c.html}
<article class="page">
<header class="page__head"><h1>${esc(title)}</h1><p class="answer">${esc(answer)}</p></header>
${bigLabel(`${p.name} 뒷면`, known ? p.label.quote : null, p.label.source, known ? "옷감을 가리는 문구가 없습니다." : "표시사항을 아직 확인하지 못했습니다.")}
${tm.quotes.map((q) => quoteHtml(q)).join("")}
<p>${open(ctx, { garments: DEFAULT_BASKET, softener: p.id }, "이 유연제로 바구니 나눠 보기")}</p>
<section><h2>옷마다 유연제를 넣어도 되는지</h2><p>유연제 뒷면은 대부분 옷감을 가리지 않습니다. 그래서 옷 쪽 안내로 판단했습니다.</p>
<ul class="vs">${rows.map(({ g, m, href }) => `<li class="${m.status === "stop" ? "v-stop" : "v-ok"}"><a href="${href}">${flat(g.id, { size: 44 })}<span class="vs__n">${esc(g.name)}</span><b>${m.status === "stop" ? "넣지 않기" : "넣어도 됨"}</b><span class="vs__r">${esc(m.reason)}</span></a></li>`).join("")}</ul></section>
<section><h2>뒷면에서 읽은 것</h2>${dl([["확인 상태", LABEL_STATUS[p.label.status]], ["액성", esc(p.label.ph)], ["표준사용량", esc(p.dose?.text)], ["만든 곳", esc(p.maker)], ["읽은 날", dayText(p.label.source?.checked)]])}${memo(p.notes)}</section>
<section><h2>AI 답에 얼마나 나왔나</h2>${mentionHtml(ctx, row, "softener")}</section>
</article>`;
  const faq = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: title, acceptedAnswer: { "@type": "Answer", text: answer } }] };
  return { path, title, description: `${p.name}: ${tm.status === "stop" ? "수건에는 넣지 않습니다" : "수건에 넣어도 됩니다"}. ${known && p.label.quote ? `뒷면 문구: ${p.label.quote}` : known ? "뒷면에는 옷감을 가리는 말이 없습니다." : "뒷면은 아직 확인하지 못했습니다."} 옷 ${rows.length}가지에 넣어도 되는지 정리했습니다.`.replace(/\s+/g, " ").slice(0, 155), body, jsonLd: [c.ld, faq], og: { kicker: "유연제 뒷면", title: p.name, lines: [answer], garments: ["towel"] } };
}

/** given: 브랜드가 직접 말한 항목. 나머지는 일반 규칙에서 채웠다고 적는다. */
function careFacts(care, given = null) {
  const by = { "빠는 법": "wash", 세제: "detergent", 유연제: "softener", 건조기: "dryer", 말리기: "dry", "물 온도": "max_temp" };
  return [["빠는 법", WASH[care.wash]], ["물 온도", care.max_temp ? `${care.max_temp}℃ 이하` : ""], ["세제", DET[care.detergent]], ["유연제", SOFT[care.softener]], ["건조기", DRYER[care.dryer]], ["말리기", esc(care.dry)]].map(([k, v]) => [k, v && given && !given[by[k]] ? `${v} <small class="rule">일반 규칙</small>` : v]);
}

export function washPage(ctx, g) {
  const base = ctx.site.base, path = `wash/${g.id}/index.html`;
  const c = crumbs(ctx, [["옷별 세탁", `${base}/wash/`], [g.name, `${base}/${path.replace("index.html", "")}`]]);
  const byId = new Map(ctx.products.map((p) => [p.id, p]));
  const named = ctx.insights.detergents.filter((d) => d.id).map((d) => ({ d, p: byId.get(d.id), m: matchDetergent(g, byId.get(d.id)) }));
  const group = (st) => named.filter((x) => x.m.status === st);
  const item = ({ d, p, m }) => `<li><a href="${base}/detergent/${p.id}/">${esc(p.name)}</a> <small>${m.side === "detergent" || m.side === "both" ? "뒷면이 금지" : m.side === "garment" ? "옷 쪽이 금지" : ""} 답 ${d.mentions}개에 나옴</small></li>`;
  const list = (xs) => xs.length ? `<ul class="plain">${xs.slice(0, 6).map(item).join("")}</ul>${xs.length > 6 ? `<details class="more"><summary>나머지 ${xs.length - 6}가지</summary><ul class="plain">${xs.slice(6).map(item).join("")}</ul></details>` : ""}` : `<p class="fine">해당하는 세제가 없습니다.</p>`;
  const woolOk = ctx.products.filter((p) => p.role === "wool_ok");
  const brands = ctx.brandCare.filter((b) => b.garment === g.id);
  const q = ctx.questions.clothes.find((x) => x.garment === g.id);
  const aiBrands = ctx.insights.brands[g.id] || [];
  const noWater = g.care.wash === "no_water";
  const title = `${g.name} 세탁법`;
  const lead = noWater ? `${josa(g.name, "은", "는")} 물에 넣지 않습니다. 세탁기 대신 세탁소로 보내세요.` : `${josa(g.name, "은", "는")} ${WASH[g.care.wash]}, ${g.care.max_temp}℃ 이하, ${g.care.detergent === "neutral" ? "중성세제" : "일반 세제"}로 빱니다.${g.care.softener === "no" ? " 유연제는 넣지 않습니다." : ""}`;
  const steps = noWater ? [] : [`세제: ${g.care.detergent === "neutral" ? "중성세제를 씁니다. 세제 뒷면에 울, 실크, 중성세제 전용 의류 금지 문구가 있으면 쓰지 않습니다." : "일반 세제를 써도 됩니다."}`, `물과 코스: ${g.care.max_temp}℃ 이하, ${WASH[g.care.wash]}.`, `유연제: ${SOFT[g.care.softener] || "라벨을 따릅니다"}.`, `말리기: ${g.care.dry}`];
  const body = `${c.html}
<article class="page">
<header class="page__head page__head--g">${flat(g.id, { size: 200, cls: "hero-flat", title: `${g.name} 도식화` })}<div><h1>${esc(title)}</h1><p class="answer">${esc(lead)}</p><p class="fine">${esc(g.fiber)}. 한 벌 무게는 약 ${g.weight_g}g으로 잡았습니다(추정).</p>
<p>${open(ctx, { garments: [{ id: g.id, qty: 1 }, { id: "towel", qty: 4 }].filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i), detergent: named[0]?.p.id }, `${esc(g.name)} 담아서 바구니 나눠 보기`)}</p></div></header>
<section><h2>취급표시</h2><ul class="syms">${g.symbols.map((t) => `<li>${symbolFromText(t, 64) || ""}<span>${esc(t)}</span></li>`).join("")}</ul><p class="fine">일반적인 ${esc(g.name)}의 표시를 KS K 0021 방식으로 그렸습니다. 내 옷 안쪽 라벨이 다르면 라벨이 먼저입니다.</p></section>
<section><h2>이렇게 빱니다</h2>${dl(careFacts(g.care))}<p>${esc(g.why)}</p></section>
<section><h2>근거로 삼은 문구</h2><div class="quotes">${g.sources.map((s) => quoteHtml({ who: s.publisher, text: s.quote, ko: s.quote_ko, source: s })).join("")}</div></section>
<section><h2>AI 답에 나온 세제와 맞대 보면</h2>
${noWater ? `<p>물에 넣지 않는 옷이라 어느 세제도 해당하지 않습니다.</p>` : `<h3>같이 돌리면 안 되는 세제 ${group("stop").length}가지</h3>${list(group("stop"))}
<h3>뒷면 확인이 필요한 세제 ${group("check").length}가지</h3>${list(group("check"))}
<h3>막는 말이 없는 세제 ${group("ok").length}가지</h3>${list(group("ok"))}
${g.care.detergent === "neutral" ? `<h3>울과 섬세한 옷에 쓰라고 만든 세제</h3><ul class="plain">${woolOk.map((p) => `<li><a href="${base}/detergent/${p.id}/">${esc(p.name)}</a> <small>${LABEL_STATUS[p.label.status]}</small></li>`).join("")}</ul>` : ""}`}
${credit(ctx, { q: ctx.questions.detergent.map((x) => x.slug), category: categoryOf(ctx, "detergent") })}</section>
${brands.length ? `<section><h2>브랜드의 공식 안내</h2><ul class="plain">${brands.map((b) => `<li><a href="${base}/care/${b.id}/">${esc(b.brand)} ${esc(b.product)}</a> <small>"${esc(b.quote.slice(0, 60))}${b.quote.length > 60 ? "…" : ""}"</small></li>`).join("")}</ul></section>` : ""}
${q ? `<section><h2>AI가 권한 ${esc(q.short)} 브랜드</h2><p>"${esc(q.text)}"라는 질문에 이번 주까지 4주 동안 나온 답 ${ctx.insights.groups.clothes.find((x) => x.slug === q.slug)?.total || 0}개에 나온 이름입니다. 세탁 이야기를 한 답은 ${ctx.insights.groups.clothes.find((x) => x.slug === q.slug)?.answers.filter((a) => a.washing).length || 0}개입니다.</p>
<ol class="dir__t">${aiBrands.slice(0, 12).map((b) => `<li>${b.care.length ? `<a href="${base}/care/${b.care[0]}/">${esc(b.name)}</a>` : `<span>${esc(b.name)}</span>`}<span>${b.mentions}</span></li>`).join("")}</ol>
<p class="fine">이름을 누르면 GenRank.com의 원본 쪽으로 갑니다. 숫자는 그 이름을 부른 답의 수입니다. 품질이나 판매 순위가 아닙니다. <a href="${base}/ask/${q.slug}/">답 하나씩 보기</a></p>
${credit(ctx, { q: [q.slug], category: categoryOf(ctx, "clothes") })}</section>` : ""}
</article>`;
  const ld = noWater
    ? { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: `${g.name}, 세탁기에 넣어도 되나요?`, acceptedAnswer: { "@type": "Answer", text: lead } }] }
    : { "@context": "https://schema.org", "@type": "HowTo", name: title, description: lead, step: steps.map((t, i) => ({ "@type": "HowToStep", position: i + 1, text: t })) };
  return { path, title, description: `${lead} ${g.why}`.slice(0, 155), body, jsonLd: [c.ld, ld], og: { kicker: "옷별 세탁", title, lines: [lead], garments: [g.id] } };
}

export function carePage(ctx, b) {
  const base = ctx.site.base, path = `care/${b.id}/index.html`;
  const g0 = ctx.garments.find((x) => x.id === b.garment);
  const g = applyBrand(g0, b);
  const c = crumbs(ctx, [["브랜드 안내", `${base}/care/`], [`${b.brand} ${b.product}`, `${base}/${path.replace("index.html", "")}`]]);
  const byId = new Map(ctx.products.map((p) => [p.id, p]));
  const named = ctx.insights.detergents.filter((d) => d.id).map((d) => ({ d, p: byId.get(d.id), m: matchDetergent(g, byId.get(d.id)) }));
  const cnt = (s) => named.filter((x) => x.m.status === s).length;
  const asked = ctx.insights.groups.clothes.find((x) => x.garment === g0.id);
  const seen = (ctx.insights.brands[g0.id] || []).find((r) => r.care.includes(b.id));
  const told = seen ? asked.answers.filter((a) => a.washing && a.entities.some((e) => e.name === seen.name)).length : 0;
  const same = ctx.brandCare.filter((x) => x.brand === b.brand && x.garment === b.garment).length > 1;
  const title = `${b.brand} ${g0.name} 세탁 안내${same ? `: ${b.product.replace(/\s*\(.*$/, "")}` : ""}`;
  const lead = `${b.brand}의 안내는 이렇습니다: "${b.quote_ko || b.quote}"`;
  const changed = ["wash", "detergent", "softener", "dryer"].filter((k) => b[k] && b[k] !== g0.care[k]);
  const body = `${c.html}
<article class="page">
<header class="page__head page__head--g">${flat(g0.id, { size: 160, cls: "hero-flat", title: `${g0.name} 도식화` })}<div><h1>${esc(title)}</h1><p class="fine">${esc(b.product)}</p></div></header>
${bigLabel(`${b.brand} 안내`, b.quote2 ? `${b.quote2} ${b.quote}` : b.quote, b.source, "", b.quote_ko)}
<p>${open(ctx, { garments: [{ id: g0.id, qty: 1, brand: b.id }, ...(g0.id === "towel" ? [] : [{ id: "towel", qty: 4 }])], detergent: named[0]?.p.id }, "이 옷을 담아 바구니 나눠 보기")}</p>
<section><h2>이 안내대로 하면</h2>${dl(careFacts(g.care, b))}
<p>${changed.length ? `일반적인 ${esc(g0.name)} 규칙과 다른 점: ${changed.map((k) => ({ wash: "빠는 법", detergent: "세제", softener: "유연제", dryer: "건조기" }[k])).join(", ")}. 공식 안내가 먼저입니다.` : `일반적인 ${esc(g0.name)} 규칙과 같습니다.`}</p>
${memo(b.notes)}</section>
<section><h2>AI 답에 나온 세제와 맞대 보면</h2><p>같이 돌리면 안 되는 세제 ${cnt("stop") + cnt("shop")}가지, 뒷면 확인이 필요한 세제 ${cnt("check")}가지, 막는 말이 없는 세제 ${cnt("ok")}가지입니다.</p>
<ul class="vs vs--d">${named.map(({ d, p, m }) => `<li class="${VERDICT[m.status].cls}"><a href="${base}/detergent/${p.id}/"><span class="vs__n">${esc(p.name)}</span><b>${VERDICT[m.status].word}</b><span class="vs__r">${esc(m.reason)}</span></a></li>`).join("")}</ul>
${credit(ctx, { q: ctx.questions.detergent.map((x) => x.slug), category: categoryOf(ctx, "detergent") })}</section>
${asked ? `<section><h2>AI 답에 나온 ${esc(b.brand)}</h2><p>${seen ? `"${esc(asked.text)}"라는 질문에 이번 주까지 4주 동안 나온 답 ${asked.total}개 가운데 ${seen.mentions}개가 이 브랜드를 말했습니다. 그 답 가운데 세탁 이야기를 한 답은 ${told}개입니다.` : `"${esc(asked.text)}"라는 질문에 이번 주까지 4주 동안 나온 답 ${asked.total}개에는 이 브랜드가 나오지 않았습니다.`}</p>${credit(ctx, { q: [asked.slug], entity: seen?.entitySlug ? { slug: seen.entitySlug, name: seen.name } : null, category: categoryOf(ctx, "clothes") })}</section>` : ""}
<p><a href="${base}/wash/${g0.id}/">${esc(g0.name)}의 일반 세탁법 보기</a></p>
</article>`;
  const faq = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: `${b.brand} ${b.product.replace(/\s*\(.*$/, "")}, 어떻게 빨아야 하나요?`, acceptedAnswer: { "@type": "Answer", text: `${lead} 출처: ${b.source.publisher}.` } }] };
  return { path, title, description: `${lead} 이 안내를 AI 답에 나온 세제들의 뒷면과 맞대 봤습니다.`.slice(0, 155), body, jsonLd: [c.ld, faq], og: { kicker: `${b.brand} 공식 안내`, title, lines: [b.quote_ko || b.quote], garments: [g0.id] } };
}

export function askPage(ctx, q) {
  const base = ctx.site.base, path = `ask/${q.slug}/index.html`;
  const data = ctx.insights.groups[q.group].find((x) => x.slug === q.slug) || { answers: [], total: 0 };
  const c = crumbs(ctx, [["AI에게 물은 질문", `${base}/ask/`], [q.text, `${base}/${path.replace("index.html", "")}`]]);
  const isDet = q.group !== "clothes";
  const said = data.answers.filter((a) => (isDet ? a.wool || a.neutral : a.washing)).length;
  const title = `AI에게 물었습니다: ${q.text}`;
  const lead = !data.total ? "이 질문의 답은 이번에 받지 못했습니다." : isDet ? `이번 주까지 4주 동안의 답 ${data.total}개 가운데 울, 실크, 중성세제를 말한 답은 ${said}개입니다.` : `이번 주까지 4주 동안의 답 ${data.total}개 가운데 세탁을 말한 답은 ${said}개입니다.`;
  const names = new Map(), slugs = new Map();
  for (const a of data.answers) { for (const e of new Set(a.entities.map((x) => x.name))) names.set(e, (names.get(e) || 0) + 1); for (const e of a.entities) if (e.slug) slugs.set(e.name, e.slug); }
  const nameLink = (n) => `<a href="https://www.genrank.com/ko-kr/${slugs.has(n) ? `e/${encodeURIComponent(slugs.get(n))}` : `q/${q.slug}`}" rel="noopener" target="_blank">${esc(n)}</a>`;
  const top = [...names.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15);
  const weeks = [...new Set(data.answers.map((a) => a.week))].sort().reverse();
  const body = `${c.html}
<article class="page">
<header class="page__head"><h1>"${esc(q.text)}"</h1><p class="answer">${esc(lead)}</p></header>
${credit(ctx, { q: [q.slug], category: categoryOf(ctx, q.group) })}
<section><h2>답에 많이 나온 이름</h2><ol class="dir__t">${top.map(([n, k]) => `<li>${nameLink(n)}<span>${k}</span></li>`).join("") || "<li>없습니다.</li>"}</ol><p class="fine">이름을 누르면 GenRank.com의 원본 쪽으로 갑니다. 숫자는 그 이름을 부른 답의 수입니다. 품질이나 판매 순위가 아닙니다.</p></section>
<section><h2>답 하나씩</h2>
${weeks.map((w) => `<h3>${weekText(w, { measured: false })}</h3><ul class="answers">${data.answers.filter((a) => a.week === w).map((a) => { const on = isDet ? a.wool || a.neutral : a.washing; return `<li class="${on ? "is-on" : ""}"><b>${esc(a.name)}</b><span>${esc(a.entities.slice(0, 6).map((e) => e.name).join(", ") || "부른 이름 없음")}</span>${on ? `<q>${esc(a.quote || (isDet ? "울이나 중성세제를 말함" : "세탁을 말함"))}</q>` : `<small>${isDet ? "울, 실크, 중성세제 이야기 없음" : "세탁 이야기 없음"}</small>`}</li>`; }).join("")}</ul>`).join("") || `<p>받은 답이 없습니다.</p>`}
<p class="fine">답 전문은 GenRank.com의 질문 쪽에 있습니다. <a href="${grQ(q.slug)}" rel="noopener" target="_blank">GenRank.com에서 이 질문 보기</a></p></section>
<p>${open(ctx, { garments: DEFAULT_BASKET }, "바구니 나눠 보기")}</p>
</article>`;
  return { path, title, description: `"${q.text}"에 AI가 한 답. ${lead}${top.length ? ` 많이 나온 이름은 ${top.slice(0, 3).map(([n]) => n).join(", ")}.` : ""}`.slice(0, 155), body, jsonLd: [c.ld], og: { kicker: "AI에게 물은 질문", title: `"${q.text}"`, lines: [lead], garments: q.garment ? [q.garment] : ["towel"] } };
}

/* ---------- 모아 보는 쪽 ---------- */
const listPage = (ctx, { dir, title, lead, description, body, garments, crumb }) => {
  const c = crumbs(ctx, [[crumb, `${ctx.site.base}/${dir}/`]]);
  return { path: `${dir}/index.html`, title, description, jsonLd: [c.ld], og: { kicker: "울 빼고", title, lines: [lead], garments },
    body: `${c.html}<article class="page"><header class="page__head"><h1>${esc(title)}</h1><p class="answer">${esc(lead)}</p></header>${body}</article>` };
};

export function detergentIndex(ctx) {
  const base = ctx.site.base, rows = new Map(ctx.insights.detergents.filter((r) => r.id).map((r) => [r.id, r]));
  const all = ctx.products.filter((p) => p.kind === "detergent").sort((a, b) => (rows.get(b.id)?.mentions || 0) - (rows.get(a.id)?.mentions || 0) || a.name.localeCompare(b.name, "ko"));
  const known = (p) => p.label.status !== "not_found", ban = (p) => ["wool", "silk", "neutral_only"].some((b) => p.label.bans.includes(b));
  const li = (p) => `<li><a href="${base}/detergent/${p.id}/">${esc(p.name)}</a>${known(p) && ban(p) && p.label.quote ? `<q>${esc(p.label.quote)}</q>` : ""}${rows.has(p.id) ? `<small>${countLink(rows.get(p.id), `AI 답 ${rows.get(p.id).mentions}개에 나옴`)}</small>` : ""}</li>`;
  const sect = (h, note, list) => (list.length ? `<section><h2>${h} ${list.length}가지</h2><p>${note}</p><ul class="plain plain--q">${list.map(li).join("")}</ul></section>` : "");
  const read = all.filter(known), wool = read.filter((p) => p.role === "wool_ok"), rest = read.filter((p) => p.role !== "wool_ok");
  const banned = rest.filter(ban), silent = rest.filter((p) => !ban(p)), unread = all.filter((p) => !known(p));
  const odd = ctx.insights.detergents.filter((r) => !r.id);
  return listPage(ctx, { dir: "detergent", crumb: "세제", title: `세제 뒷면 ${read.length}가지`, garments: ["knit"],
    lead: `뒷면을 읽은 세제 ${read.length}가지 가운데 ${banned.length}가지가 울, 실크, 중성세제 전용 옷을 막습니다.`,
    description: `세탁세제 ${read.length}가지의 뒷면 문구를 옮겼습니다. 울과 실크를 막은 세제 ${banned.length}가지, 그런 말이 없는 세제 ${silent.length}가지, 울 전용 세제 ${wool.length}가지.${unread.length ? ` 아직 읽지 못한 ${unread.length}가지도 따로 적었습니다.` : ""}`,
    body: `${sect("울, 실크, 중성세제 전용 옷을 막은 세제", "뒷면에 적힌 말을 그대로 옮겼습니다. AI 답에 많이 나온 순서이고 품질 순위가 아닙니다.", banned)}${sect("그런 말이 없는 세제", "적혀 있지 않을 뿐, 울과 실크에 써도 된다는 뜻은 아닙니다.", silent)}${sect("울과 섬세한 옷에 쓰라고 만든 세제", "뒷면까지 읽은 것만 실었습니다.", wool)}${sect("뒷면을 아직 확인하지 못한 세제", "지어내지 않고 비워 둡니다.", unread)}${odd.length ? `<section><h2>AI 답에는 있지만 아직 찾아보지 못한 이름 ${odd.length}가지</h2><ul class="plain">${odd.map((r) => `<li>${esc(r.name)} <small>${countLink(r, `AI 답 ${r.mentions}개에 나옴`)}</small></li>`).join("")}</ul></section>` : ""}${credit(ctx, { q: ctx.questions.detergent.map((x) => x.slug), category: categoryOf(ctx, "detergent") })}` });
}

export function softenerIndex(ctx) {
  const base = ctx.site.base, rows = new Map(ctx.insights.softeners.filter((r) => r.id).map((r) => [r.id, r]));
  const all = ctx.products.filter((p) => p.kind === "softener").sort((a, b) => (rows.get(b.id)?.mentions || 0) - (rows.get(a.id)?.mentions || 0));
  const no = ctx.garments.filter((g) => matchSoftener(g, all[0]).status === "stop" && g.care.wash !== "no_water");
  return listPage(ctx, { dir: "softener", crumb: "유연제", title: `섬유유연제 ${all.length}가지`, garments: ["towel", "leggings"],
    lead: `뒷면을 읽은 ${all.filter((p) => p.label.status !== "not_found").length}가지는 대부분 옷감을 가리지 않습니다. 넣지 말라고 하는 쪽은 옷입니다.`,
    description: `섬유유연제 ${all.length}가지의 뒷면 문구와, 유연제를 넣지 않는 옷 ${no.length}가지(${no.slice(0, 4).map((g) => g.name).join(", ")} 등)를 정리했습니다.`,
    body: `<section><h2>유연제를 넣지 않는 옷 ${no.length}가지</h2><ul class="dir__g">${no.map((g) => `<li><a href="${base}/wash/${g.id}/">${flat(g.id, { size: 64 })}<span>${esc(g.name)}</span></a></li>`).join("")}</ul></section><section><h2>제품마다 뒷면 보기</h2><ul class="plain plain--q">${all.map((p) => `<li><a href="${base}/softener/${p.id}/">${esc(p.name)}</a>${p.label.quote ? `<q>${esc(p.label.quote)}</q>` : ""}${rows.has(p.id) ? `<small>${countLink(rows.get(p.id), `AI 답 ${rows.get(p.id).mentions}개에 나옴`)}</small>` : ""}</li>`).join("")}</ul></section>${credit(ctx, { q: ctx.questions.softener.map((x) => x.slug), category: categoryOf(ctx, "softener") })}` });
}

export function washIndex(ctx) {
  const base = ctx.site.base, asked = new Map(ctx.insights.groups.clothes.map((q) => [q.garment, q]));
  const told = (g) => { const q = asked.get(g.id); return `<td>${q ? `<a class="cnt" href="${grQ(q.slug)}" rel="noopener" target="_blank" aria-label="${esc(q.text)}, GenRank.com에서 보기">${q.total}개 중 ${q.answers.filter((a) => a.washing).length}개</a>` : "묻지 않음"}</td>`; };
  return listPage(ctx, { dir: "wash", crumb: "옷별 세탁", title: `옷 ${ctx.garments.length}가지 세탁법`, garments: ["knit", "towel", "leggings", "sweat"],
    lead: "빠는 법, 물 온도, 세제, 유연제, 건조기를 옷마다 한 줄로 적었습니다.",
    description: `울 니트, 패딩, 레깅스, 수건까지 옷 ${ctx.garments.length}가지의 빠는 법과 물 온도, 세제, 유연제, 건조기 사용 여부를 한 표로 봅니다.`,
    body: `<section><div class="tablewrap" tabindex="0" role="region" aria-label="옷별 세탁 표"><table class="care"><thead><tr><th scope="col">옷</th><th scope="col">빠는 법</th><th scope="col">물</th><th scope="col">세제</th><th scope="col">유연제</th><th scope="col">건조기</th><th scope="col">AI 답의 세탁 이야기</th></tr></thead><tbody>${ctx.garments.map((g) => `<tr><th scope="row"><a href="${base}/wash/${g.id}/">${flat(g.id, { size: 40 })}<span>${esc(g.name)}</span></a></th>${g.care.wash === "no_water" ? `<td colspan="5">물에 넣지 않고 세탁소에 맡깁니다</td>${told(g)}` : `<td>${WASH[g.care.wash]}</td><td>${g.care.max_temp ? `${g.care.max_temp}℃ 이하` : ""}</td><td>${DET[g.care.detergent]}</td><td>${SOFT[g.care.softener]}</td><td>${DRYER[g.care.dryer]}</td>${told(g)}`}</tr>`).join("")}</tbody></table></div><p class="fine">내 옷 안쪽 라벨이 다르면 라벨이 먼저입니다. 근거 문구와 원문 주소는 옷마다 있습니다. 마지막 칸은 그 옷의 브랜드를 권한 AI 답 가운데 세탁을 말한 답의 수입니다(이번 주까지 4주).</p>${credit(ctx, { category: categoryOf(ctx, "clothes") })}</section>` });
}

export function careIndex(ctx) {
  const base = ctx.site.base, by = ctx.garments.map((g) => ({ g, list: ctx.brandCare.filter((b) => b.garment === g.id) })).filter((x) => x.list.length);
  const brands = [...new Set(ctx.brandCare.map((b) => b.brand))];
  return listPage(ctx, { dir: "care", crumb: "브랜드 안내", title: `옷 브랜드의 공식 세탁 안내 ${ctx.brandCare.length}개`, garments: by.slice(0, 4).map((x) => x.g.id),
    lead: "같은 옷이라도 브랜드마다 막는 세제가 다릅니다. 공식 안내가 일반 규칙보다 먼저입니다.",
    description: `${brands.slice(0, 5).join(", ")} 등 ${brands.length}개 브랜드의 공식 세탁 안내 ${ctx.brandCare.length}개를 원문 주소와 함께 모았습니다.`,
    body: by.map(({ g, list }) => `<section><h2>${esc(g.name)}</h2><ul class="plain plain--q">${list.map((b) => `<li><a href="${base}/care/${b.id}/">${esc(b.brand)} ${esc(b.product)}</a><q>${esc(b.quote_ko || b.quote)}</q></li>`).join("")}</ul></section>`).join("") });
}

export function askIndex(ctx) {
  const base = ctx.site.base, name = { detergent: "세제", softener: "섬유유연제", clothes: "옷" };
  const said = (q, a) => (q.group === "clothes" ? a.washing : a.wool || a.neutral);
  const total = Object.values(ctx.insights.groups).flat().reduce((n, q) => n + q.total, 0), count = Object.values(ctx.insights.groups).flat().length;
  return listPage(ctx, { dir: "ask", crumb: "AI에게 물은 질문", title: `AI에게 물은 질문 ${count}개`, garments: ["knit", "towel"],
    lead: `질문 ${count}개에 이번 주까지 4주 동안 나온 답 ${total}개를 읽고, 세탁 이야기가 있는지 셌습니다.`,
    description: `세제, 섬유유연제, 옷을 권해 달라는 질문 ${count}개에 여러 AI가 한 답 ${total}개. 울이나 세탁 이야기를 한 답이 몇 개인지 질문마다 봅니다.`,
    body: Object.entries(ctx.insights.groups).map(([k, qs]) => `<section><h2>${name[k]} 질문 ${qs.length}개</h2><ul class="plain">${qs.map((q) => `<li><a href="${base}/ask/${q.slug}/">${esc(q.text)}</a> <small>답 ${q.total}개 중 ${k === "clothes" ? "세탁을" : "울, 실크, 중성세제를"} 말한 답 ${q.answers.filter((a) => said(q, a)).length}개 <a class="src" href="${grQ(q.slug)}" rel="noopener" target="_blank">GenRank 질문 쪽</a></small></li>`).join("")}</ul>${credit(ctx, { category: categoryOf(ctx, k) })}</section>`).join("") });
}

export function aboutPage(ctx) {
  const base = ctx.site.base, s = ctx.insights.stats, path = "about/index.html";
  const c = crumbs(ctx, [["만든 방법", `${base}/about/`]]);
  const notFound = ctx.products.filter((p) => p.label.status === "not_found");
  const qs = [...ctx.questions.detergent, ...ctx.questions.softener, ...ctx.questions.clothes];
  const body = `${c.html}
<article class="page page--text">
<header class="page__head"><h1>데이터 출처와 세는 법</h1><p class="answer">AI는 니트도 권하고 세제도 권합니다. 울 빼고는 그 둘을 한 통에 넣어도 되는지를 세제 뒷면과 옷 라벨에서 찾아 옵니다.</p></header>
<section><h2>AI 답은 어디서 왔나</h2><p>${ctx.sample ? "지금 화면은 견본 데이터로 만들었습니다. 숫자는 실제 AI 답이 아닙니다. API 키를 넣고 받아 오면 실제 값으로 바뀝니다. 실제 값의 출처는 GenRank.com입니다." : "AI 답은 모두 GenRank.com API에서 받았습니다."} 질문 ${qs.length}개에 이번 주까지 4주 동안 나온 답을 씁니다. 가장 최근 측정 주는 ${weekText(ctx.insights.week, { measured: false })}입니다.</p>
<ul class="plain">${qs.map((q) => `<li><a href="${base}/ask/${q.slug}/">${esc(q.text)}</a> <a class="src" href="${grQ(q.slug)}" rel="noopener" target="_blank">GenRank 질문 쪽</a></li>`).join("")}</ul>
${credit(ctx, { category: categoryOf(ctx, "detergent") })}${credit(ctx, { category: categoryOf(ctx, "clothes") })}
<p>AI가 어떤 이름을 자주 말했다는 것은 품질 순위도 판매 순위도 아닙니다. 여기서는 "답에 나온 횟수"로만 씁니다.</p><p>답의 수와 "울을 말했다"는 구분은 GenRank.com의 발표가 아니라 울 빼고가 답을 읽고 센 것입니다. 답 전문은 저장하거나 다시 싣지 않습니다. 센 결과와 화면에 보이는 짧은 인용만 두고, 전문은 GenRank.com 질문 쪽으로 이어 드립니다.</p></section>
<section><h2>세는 법</h2><ul class="plain"><li>이름: 한 답에 같은 이름이 여러 번 나와도 한 번으로 셉니다.</li><li>울과 실크: 답 원문에서 "울", "양모", "모직", "캐시미어", "메리노", "실크", "견"을 찾습니다. "겨울", "서울", "울트라"처럼 다른 말 속의 "울"은 앞뒤 글자를 보고 뺍니다.</li><li>중성세제: "중성세제", "울 전용 세제", "울샴푸".</li><li>세탁 이야기: "세제", "세탁기", "손세탁", "드라이클리닝", "세탁망", "세탁법".</li></ul>
<p>지금 숫자: 세제 질문 답 ${s.detergentAnswers}개 중 울이나 실크를 말한 답 ${s.detergentWool}개, 중성세제를 말한 답 ${s.detergentNeutral}개. 옷 질문 답 ${s.clothesAnswers}개 중 세탁을 말한 답 ${s.clothesWashing}개.</p></section>
<section><h2>세제 뒷면과 옷 안내</h2><p>세제와 유연제의 뒷면 문구는 제조사, 판매처 상품정보, 정부 자료에서 옮겼습니다. 문구마다 원문 주소와 확인일을 적었습니다. 옷 규칙은 Woolmark, 제조사 안내, KS K 0021(국가기술표준원) 취급표시를 따랐습니다. 화면은 제품이 좋다 나쁘다를 말하지 않습니다. 적힌 말을 옮길 뿐입니다.</p>
<h3>아직 뒷면을 확인하지 못한 제품 ${notFound.length}가지</h3><ul class="plain cols">${notFound.map((p) => `<li><a href="${base}/${p.kind === "softener" ? "softener" : "detergent"}/${p.id}/">${esc(p.name)}</a></li>`).join("")}</ul>
<p class="fine">확인하지 못한 제품은 지어내지 않고 "확인 못 함"으로 둡니다.</p></section>
<section><h2>추정인 것</h2><ul class="plain"><li>옷 한 벌의 무게와 통의 무게는 추정값입니다.</li><li>코스 시간은 세탁기마다 다릅니다.</li><li>내 옷 안쪽 라벨이 여기 규칙과 다르면 라벨이 먼저입니다.</li></ul></section>
<section><h2>기기에 남는 것</h2><p>고른 세제, 브랜드, 마지막 바구니는 이 브라우저의 저장소(localStorage)에만 남습니다. 서버로 보내지 않습니다. 라벨 돋보기의 카메라 화면도 기기 안에서만 처리합니다.</p></section>
<section><h2>AI를 쓴 범위</h2><p>측정 대상인 AI 답은 GenRank.com이 모은 것입니다. 이 서비스의 주제 조사, 자료 모으기, 코드, 옷 그림, 문구 초안, 시연 영상 녹화에는 Claude(Claude Code)를 썼습니다. 빨래를 나누는 판단은 AI가 그때그때 답하는 것이 아니라 정해 둔 규칙(engine.mjs)이 합니다. 뒷면 문구는 원문 쪽을 연 것만 실었습니다. <a href="${esc(ctx.site.repo)}" rel="noopener" target="_blank">소스 코드</a></p></section>
</article>`;
  return { path, title: "데이터 출처와 세는 법", description: "울 빼고가 쓰는 AI 답의 출처(GenRank.com), 세는 규칙, 세제 뒷면 문구를 확인한 방법, 아직 확인하지 못한 것, 추정값을 적었습니다.", body, jsonLd: [c.ld], og: { kicker: "울 빼고", title: "데이터 출처와 세는 법", lines: ["세제 뒷면과 옷 라벨에 적힌 말만 옮깁니다"], garments: ["knit", "towel"] } };
}

export function notFoundPage(ctx) {
  const base = ctx.site.base;
  const body = `<article class="page page--text"><header class="page__head"><h1>이 주소에는 빨래가 없습니다</h1><p class="answer">주소가 바뀌었거나 잘못 들어온 것 같습니다.</p></header>
<p><a class="btn btn--go" href="${base}/">바구니 도구로 가기</a></p>
<ul class="dir__g">${ctx.garments.slice(0, 8).map((g) => `<li><a href="${base}/wash/${g.id}/">${flat(g.id, { size: 64 })}<span>${esc(g.name)}</span></a></li>`).join("")}</ul></article>`;
  return { path: "404.html", title: "쪽을 찾지 못했습니다", description: "주소가 바뀌었거나 잘못 들어왔습니다. 바구니 도구로 돌아가세요.", body, jsonLd: [], og: null, noindex: true };
}
