// 첫 화면 말고 나머지: 옷마다 빠는 법, 세제마다 뒷면, AI가 한 말, 404.
import { matchDetergent, isKnown, encodeBasket } from "../engine.mjs";
import { josa } from "../client/answer.js";
import { esc, flat, quoteHtml, sourceLink, credit, toldText, GENRANK } from "../client/render.js";
import { measured, named } from "./home.mjs";

const src = (ctx, path) => `<p class="src">${credit(measured(ctx), path)}</p>`;
const more = (label, html) => `<details><summary>${label}</summary>${html}</details>`;
const few = (n) => (n === 0 ? "하나도 없었어요" : `${n}개였어요`);
const cut = (s, n = 155) => s.replace(/\s+/g, " ").trim().slice(0, n);
const qa = (q, a) => ({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } }] });
const crumb = (ctx, ...items) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["울 빼고", ""], ...items].map(([name, p], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${ctx.site.url}/${p}` })) });
const tryIt = (ctx, garments, detergent, label) => `<p><a class="btn" href="${ctx.site.base}/?${encodeBasket({ garments, detergent })}">${label}</a></p>`;
/** AI가 이 세제를 두고 한 말 한 토막 */
const saidHtml = (row) => `<figure class="quote"><blockquote>${esc(row.said.text)}</blockquote><figcaption>${esc(row.said.model)} (<a href="${GENRANK}/q/${row.said.q}" rel="noopener" target="_blank">무슨 질문이었는지 보기</a>)</figcaption></figure>`;
const links = (ctx, list) => `<ul class="names">${list.map((d) => `<li><a href="${ctx.site.base}/detergent/${d.id}/">${esc(d.short)}</a></li>`).join("")}</ul>`;
/** AI가 많이 말한 세제부터 */
const byMention = (ctx) => { const n = new Map(ctx.insights.detergents.map((r) => [r.id, r.mentions])); return [...ctx.detergents].sort((a, b) => (n.get(b.id) || 0) - (n.get(a.id) || 0) || a.short.localeCompare(b.short, "ko")); };

export function washPage(ctx, g) {
  const { base } = ctx.site, path = `wash/${g.id}/index.html`, title = `${g.say} 빠는 법`;
  const all = byMention(ctx).filter(isKnown).map((d) => ({ d, m: matchDetergent(g, d) })), pick = (...st) => all.filter((x) => st.includes(x.m.status)).map((x) => x.d);
  const asked = ctx.insights.groups.clothes.find((q) => q.garment === g.id);
  const no = pick("stop"), yes = pick("ok"), brands = ctx.brandCare.filter((b) => b.garment === g.id), water = g.care.wash !== "no_water";
  const list = (h, ds) => (ds.length ? `<h2>${h}</h2>${links(ctx, ds.slice(0, 8))}${ds.length > 8 ? more(`${ds.length - 8}개 더 보기`, links(ctx, ds.slice(8))) : ""}` : "");
  const body = `<article>
${flat(g.id, "big")}
<h1>${esc(title)}</h1>
<ol class="steps">${g.how.map((t) => `<li>${esc(t)}</li>`).join("")}</ol>
<p class="note">옷 안쪽 라벨에 다르게 적혀 있으면 라벨대로 하세요.</p>
${water ? list(`${josa(esc(g.say), "이랑", "랑")} 맞는 세제`, yes) + list("이건 쓰지 마세요", no) + `<p class="note">AI가 자주 말한 세제부터 적었어요.</p>` : ""}
${asked?.total ? `<h2>AI는 빠는 얘기를 해 줄까</h2><p>“${esc(asked.text)}”라는 말에 AI가 한 답 ${asked.total}개 중에 빠는 얘기를 한 답은 ${few(asked.answers.filter((a) => a.washing).length)}.</p>${src(ctx, `/q/${asked.slug}`)}` : ""}
${brands.length ? more(`옷 만든 곳에서는 뭐래요? (${[...new Set(brands.map((b) => b.brand))].slice(0, 3).join(", ")}${new Set(brands.map((b) => b.brand)).size > 3 ? " 등" : ""})`, brands.map((b) => quoteHtml({ who: `${b.brand} ${b.product.replace(/\s*\(.*$/, "")}`, text: b.quote, ko: b.quote_ko, source: b.source })).join("")) : ""}
${more("어디서 보고 적었어요?", g.sources.map((s) => quoteHtml({ who: s.title || s.publisher, text: s.quote, ko: s.quote_ko, source: s })).join(""))}
</article>`;
  return { path, title, body, description: cut(`${g.name}, 이렇게 빨아요. ${g.how.join(" ")}`), og: { title: [g.say, "이렇게 빨아요"], garments: [g.id], line: g.how[0] },
    jsonLd: [crumb(ctx, ["옷마다 빠는 법", "wash/"], [title, path.replace("index.html", "")]), { "@context": "https://schema.org", "@type": "HowTo", name: title, step: g.how.map((t, i) => ({ "@type": "HowToStep", position: i + 1, text: t })) }] };
}

export function washIndex(ctx) {
  const { base } = ctx.site;
  return { path: "wash/index.html", title: "옷마다 빠는 법", description: "니트, 패딩, 레깅스, 청바지까지 옷 열여섯 가지를 어떻게 빨고 말리는지 짧게 적었어요.", og: { title: ["옷마다", "빠는 법"], garments: ["down", "silk", "jeans"], line: "뭐부터 볼까요?" }, jsonLd: [crumb(ctx, ["옷마다 빠는 법", "wash/"])],
    body: `<article><h1>뭐 빨 거예요?</h1><ul class="clothes">${ctx.garments.map((g) => `<li><a href="${base}/wash/${g.id}/">${flat(g.id)}<span>${esc(g.say)}</span></a></li>`).join("")}</ul></article>` };
}

export function detergentPage(ctx, d) {
  const { base } = ctx.site, path = `detergent/${d.id}/index.html`, title = `${d.short}, 울 니트에 써도 돼요?`;
  const rows = ctx.garments.map((g) => ({ g, m: matchDetergent(g, d) })), knit = rows.find((r) => r.g.id === "knit").m, known = isKnown(d), l = d.label, row = ctx.insights.detergents.find((r) => r.id === d.id), total = ctx.insights.stats.detergentAnswers;
  const verdict = { stop: "아니요, 울 니트는 빼세요.", check: "통 뒷면을 한번 봐 주세요.", ok: "네, 손으로 살살 빨면 돼요." }[knit.status];
  const out = rows.filter((r) => ["stop", "shop"].includes(r.m.status)).map((r) => r.g), ok = rows.filter((r) => r.m.status === "ok").map((r) => r.g);
  const pics = (h, gs) => (gs.length ? `<h2>${h}</h2><ul class="clothes">${gs.map((g) => `<li><a href="${base}/wash/${g.id}/">${flat(g.id)}<span>${esc(g.say)}</span></a></li>`).join("")}</ul>` : "");
  const body = `<article>
<h1>${esc(title)}</h1>
<p class="lead">${verdict}</p><p>${esc(knit.reason)}</p>
${known && l.quote ? `<figure class="back"><figcaption>${esc(d.name)} 뒷면</figcaption><blockquote>${esc(l.quote)}</blockquote><p>${sourceLink(l.source)}</p></figure>` : ""}
${l.status === "same_line" ? `<p class="note">이 제품 뒷면은 직접 못 봐서, 같은 계열 제품 뒷면을 읽었어요.</p>` : ""}
${pics("이 세제로는 빨지 마세요", out)}${known ? pics("이 세제로 빨아도 돼요", ok) : ""}
${d.dose?.text ? `<h2>넣는 양</h2><p>${esc(d.dose.text)}</p>` : ""}
<h2>AI는 뭐라고 했을까</h2>${row?.said ? saidHtml(row) : ""}<p>${toldText(esc(d.short), row, total)} <a href="${base}/ai/">AI가 한 말 더 보기</a></p>${src(ctx, row?.entitySlug ? `/e/${row.entitySlug}` : row ? `/q/${row.questions[0]}` : `/c/${ctx.questions.category.detergent}`)}
${tryIt(ctx, ["knit", "sweat", "sportstee"], d.id, "이 세제로 해 보기")}
</article>`;
  const says = `${verdict} ${knit.reason}`;
  return { path, title, body, description: cut(`${says} ${known && l.quote ? `“${l.quote}”` : ""}`), og: { title: [d.short, "울 니트에 써도 돼요?"], garments: ["knit"], line: verdict }, jsonLd: [crumb(ctx, ["세제", "ai/"], [d.short, path.replace("index.html", "")]), qa(title, says)] };
}

export function aiPage(ctx) {
  const { base, repo } = ctx.site, s = ctx.insights.stats, byId = new Map(ctx.detergents.map((d) => [d.id, d])), rows = ctx.insights.detergents;
  const knit = ctx.garments.find((g) => g.id === "knit"), { no } = named(ctx), noIds = new Set(no.map((d) => d.id)), found = rows.filter((r) => r.id).map((r) => ({ r, d: byId.get(r.id) })).map((x) => ({ ...x, m: matchDetergent(knit, x.d) }));
  const counted = (list) => `<ul class="names">${list.map(({ d, r }) => `<li><a href="${base}/detergent/${d.id}/">${esc(d.short)}</a> <small>답 ${r.mentions}개</small></li>`).join("")}</ul>`;
  const group = (h, note, list) => (list.length ? `<h2>${h}</h2>${note ? `<p>${note}</p>` : ""}${counted(list.slice(0, 12))}${list.length > 12 ? more(`${list.length - 12}개 더 보기`, counted(list.slice(12))) : ""}` : "");
  const read_ = found.filter((x) => isKnown(x.d)), rest = read_.filter((x) => !noIds.has(x.d.id)), pair = found.find((x) => noIds.has(x.d.id) && x.r.said && x.d.label.quote);
  const asked = (qs) => `<ul class="names">${qs.map((q) => `<li><a href="${GENRANK}/q/${q.slug}" rel="noopener" target="_blank">${esc(q.text)}</a></li>`).join("")}</ul>`;
  const read = ctx.detergents.filter(isKnown).length, Q = ctx.questions;
  const lead = `세제를 추천한 AI 답 ${s.detergentAnswers}개 중에 울 얘기를 한 답은 ${few(s.detergentCare)}.`;
  const body = `<article>
<h1>AI가 추천한 세제,<br>뒷면도 읽어 봤어요</h1>
<p>GenRank.com은 매주 여러 AI한테 같은 걸 묻고 답을 모아 둬요. 최근 ${s.weeks > 1 ? `${s.weeks}주` : "한 주"} 답을 가져와서 세탁 얘기가 있는지 세어 봤어요.</p>
<ul class="said"><li>${lead}</li><li>유연제를 추천한 답 ${s.softenerAnswers}개 중에 수건이나 운동복엔 넣지 말라고 한 답은 ${few(s.softenerAvoid)}.</li><li>옷을 추천한 답 ${s.clothesAnswers}개 중에 빠는 얘기를 한 답은 ${few(s.clothesWashing)}.</li></ul>
${src(ctx, `/c/${Q.category.detergent}`)}
${pair ? `<h2>${esc(pair.d.short)}, AI가 한 말과 뒷면에 적힌 말</h2>${saidHtml(pair.r)}${quoteHtml({ who: `${pair.d.name} 뒷면`, text: pair.d.label.quote, source: pair.d.label.source })}` : ""}
${group("뒷면에 울 같은 옷엔 쓰지 말라고 적힌 세제", "", found.filter((x) => noIds.has(x.d.id)))}
${group("그런 말은 없지만 울엔 안 맞는 세제", "알칼리성이거나, 효소가 들었거나, 중성세제라는 말이 없어요.", rest.filter((x) => x.m.status !== "ok"))}
${group("울에 써도 되는 세제", "", rest.filter((x) => x.m.status === "ok"))}
${group("아직 뒷면을 못 읽은 세제", "", found.filter((x) => !isKnown(x.d)))}
${rows.length ? `<p class="note">“답 몇 개”는 그 세제가 나온 AI 답의 수예요. 많이 나왔다고 좋은 세제라는 뜻은 아니에요. 많이 팔린 순서도 아니고요.</p>` : `<p>이번에는 답을 못 받아 왔어요. 다음 주에 다시 받아요.</p>`}
<h2>GenRank.com이 AI한테 물은 말</h2>${asked(Q.detergent)}${more("유연제랑 옷 질문도 보기", asked([...Q.softener, ...Q.clothes]))}
<h2>세제 뒷면은 어디서 읽었어요?</h2><p>쇼핑몰 상품 설명이랑 만든 회사 안내에서 읽었어요. ${ctx.detergents.length}개를 찾아서 ${read}개를 읽었고, 나머지는 못 읽었다고 적어 뒀어요.</p>${more("찾아본 세제 다 보기", links(ctx, ctx.detergents))}
<h2>어떻게 셌어요?</h2><p>답에 울, 실크, 중성세제, 세탁 같은 말이 나오는지 정해 둔 규칙으로 찾아요. 이 숫자는 GenRank.com이 발표한 게 아니라 울 빼고가 센 거예요. 매주 월요일에 새 답으로 다시 세요.</p>
<h2>제가 고른 건 어디에 남아요?</h2><p>쓰는 휴대폰 안에만 남아요. 어디로도 안 보내요.</p>
<h2>누가 만들었어요?</h2><p>한 사람이 Claude(Claude Code)랑 같이 만들었어요. 자료 모으기, 코드, 그림, 문구 초안을 Claude가 했어요. 빼라 마라는 AI가 그때그때 정하는 게 아니라, <a href="${esc(repo)}" rel="noopener" target="_blank">공개해 둔 규칙</a>으로 정해요.</p>
</article>`;
  return { path: "ai/index.html", title: "AI가 추천한 세제, 뒷면도 읽어 봤어요", body, description: cut(`${lead} 그 세제들 뒷면에는 뭐라고 적혀 있는지 옮겨 뒀어요. 출처 GenRank.com`), og: { title: ["AI가 추천한 세제,", "뒷면도 읽어 봤어요"], garments: ["knit", "silk"], line: "출처 GenRank.com" }, jsonLd: [crumb(ctx, ["AI가 한 말", "ai/"])] };
}

export const notFoundPage = (ctx) => ({ path: "404.html", noindex: true, title: "없는 쪽이에요", description: "주소가 바뀌었거나 없는 쪽이에요.", jsonLd: [], body: `<article><h1>여긴 아무것도 없어요</h1><p>주소가 바뀌었나 봐요.</p><p><a class="btn" href="${ctx.site.base}/">첫 화면으로</a></p></article>` });
