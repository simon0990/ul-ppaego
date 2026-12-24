// 첫 화면: 바구니 도구, 결과, 이어서 할 일, AI 답을 뒤집어 본 벽, 쪽 목록.
import { sortBasket, encodeBasket } from "../engine.mjs";
import { stageInner, stageAlt } from "../client/stage.js";
import { reasonHtml, loadsHtml, quoteHtml } from "../client/render.js";
import { esc, flat, credit, grQ, weekText, topDetergent, DEFAULT_BASKET, categoryOf, josa } from "./parts.mjs";

const pct = (a, b) => (b ? a / b : 0);

/** 벽의 제목. 숫자가 어떻게 나와도 말이 맞아야 한다. */
export function wallHeading(total, turned) {
  if (!total) return { h: "이번에는 세제 질문의 AI 답을 받지 못했습니다", p: "답이 들어오면 답 하나를 라벨 하나로 걸어 둡니다." };
  const h = `AI 답 ${total}개를 뒤집어 봤습니다`;
  const r = pct(turned, total), rest = total - turned;
  if (turned === 0) return { h, p: `세제를 권하면서 울, 실크, 중성세제를 한 번이라도 말한 답은 하나도 없었습니다.` };
  if (turned === total) return { h, p: `${total}개 모두 울이나 실크, 중성세제를 말했습니다. 눌러서 뭐라고 했는지 읽어 보세요.` };
  if (r < 0.2) return { h, p: `세제를 권하면서 울, 실크, 중성세제를 말한 답은 ${turned}개뿐입니다. 나머지 ${rest}개는 그 말 없이 세제 이름만 불렀습니다.` };
  if (r < 0.4) return { h, p: `울, 실크, 중성세제를 말한 답은 ${turned}개입니다. ${rest}개는 그 말 없이 세제 이름만 불렀습니다.` };
  if (r <= 0.6) return { h, p: `절반쯤인 ${turned}개가 울, 실크, 중성세제를 말했습니다. 나머지 ${rest}개는 말이 없었습니다.` };
  return { h, p: `대부분인 ${turned}개가 울, 실크, 중성세제를 말했습니다. 그래도 ${rest}개는 그 말 없이 세제 이름만 불렀습니다.` };
}
export function knitLine(s) {
  if (!s.knitAnswers) return "니트 브랜드를 물은 질문의 답은 이번에 받지 못했습니다.";
  const r = pct(s.knitWashing, s.knitAnswers);
  if (s.knitWashing === 0) return `니트 브랜드를 권한 답 ${s.knitAnswers}개 가운데 세탁을 말한 답은 없습니다.`;
  if (s.knitWashing === s.knitAnswers) return `니트 브랜드를 권한 답 ${s.knitAnswers}개는 모두 세탁 이야기를 했습니다.`;
  if (r < 0.2) return `니트 브랜드를 권한 답 ${s.knitAnswers}개 가운데 세탁을 말한 답은 ${s.knitWashing}개뿐입니다.`;
  if (r <= 0.6) return `니트 브랜드를 권한 답 ${s.knitAnswers}개 가운데 ${s.knitWashing}개가 세탁을 말했습니다.`;
  return `니트 브랜드를 권한 답 ${s.knitAnswers}개 가운데 ${s.knitWashing}개가 세탁을 말했습니다. 대부분입니다.`;
}
export function labelLine(s) {
  if (!s.labelsRead) return { h: "AI가 부른 세제의 뒷면을 아직 읽지 못했습니다", p: "판매처와 제조사 쪽에서 표시사항을 확인하는 대로 채웁니다." };
  const h = `뒷면을 읽은 세제 ${s.labelsRead}가지, 울을 막은 것은 ${s.labelsBanWool}가지`;
  const named = `AI 답에 나온 세제 이름은 ${s.productsNamed}가지이고, 그중 ${s.labelsRead}가지의 뒷면 표시사항을 찾아 읽었습니다.`;
  if (s.labelsSilent === 0) return { h, p: `${named} 읽은 것은 모두 울이나 실크, 중성세제 전용 옷에 쓰지 말라고 적어 두었습니다.` };
  if (s.labelsBanWool === 0) return { h: `뒷면을 읽은 세제 ${s.labelsRead}가지, 울을 막은 것은 없습니다`, p: `${named} 울이나 실크를 빼라고 적은 것은 없었습니다. 적혀 있지 않다고 써도 된다는 뜻은 아닙니다.` };
  return { h, p: `${named} ${s.labelsBanWool}가지는 울이나 실크, 중성세제 전용 옷에 쓰지 말라고 적었고, ${s.labelsSilent}가지는 그런 말이 없습니다. 적혀 있지 않다고 써도 된다는 뜻은 아닙니다.` };
}

export function defaultBasket(ctx) {
  const { product, row } = topDetergent(ctx);
  const byId = new Map(ctx.garments.map((g) => [g.id, g]));
  const basket = DEFAULT_BASKET.filter((b) => byId.has(b.id));
  const result = sortBasket({ garments: basket.map((b) => ({ garment: byId.get(b.id), qty: b.qty })), detergent: product });
  return { basket, product, row, result };
}

export function rackHtml(ctx, basket) {
  const q = new Map(basket.map((b) => [b.id, b.qty]));
  return ctx.garments.map((g) => {
    const n = q.get(g.id) || 0;
    return `<li class="g${n ? " is-in" : ""}" data-g="${g.id}"><button type="button" class="g__add" data-add="${g.id}" aria-label="${esc(g.name)} 담기${n ? `, 지금 ${n}` : ""}">${flat(g.id, { size: 56 })}<span class="g__n">${esc(g.name)}</span><span class="g__q" aria-hidden="true">${n || ""}</span></button><button type="button" class="g__sub" data-sub="${g.id}" aria-label="${esc(g.name)} 하나 빼기"${n ? "" : " hidden"}><span aria-hidden="true">−</span></button></li>`;
  }).join("");
}

export function brandRowsHtml(ctx, basket) {
  const rows = basket.map((b) => {
    const opts = ctx.brandCare.filter((c) => c.garment === b.id);
    if (!opts.length) return "";
    const g = ctx.garments.find((x) => x.id === b.id);
    return `<li><label for="br-${b.id}">${esc(g.name)}</label><select id="br-${b.id}" data-brand="${b.id}"><option value="">브랜드 모름, 일반 규칙으로</option>${opts.map((o) => `<option value="${o.id}"${b.brand === o.id ? " selected" : ""}>${esc(o.brand)} ${esc(o.product.replace(/\s*\(.*$/, "").slice(0, 26))}</option>`).join("")}</select></li>`;
  }).join("");
  return rows || `<li class="none">이 바구니에는 공식 안내를 따로 읽어 둔 옷이 없습니다.</li>`;
}

function wallHtml(ctx) {
  const groups = ctx.insights.groups.detergent;
  const all = groups.flatMap((q) => q.answers);
  const turned = all.filter((a) => a.wool || a.neutral).length;
  const head = wallHeading(all.length, turned);
  const s = ctx.insights.stats;
  const cols = groups.map((q) => `<div class="wall__q"><h3><a href="${ctx.site.base}/ask/${q.slug}/">"${esc(q.text)}"</a></h3>
<ul class="wall__labels">${q.answers.map((a) => {
    const on = a.wool || a.neutral;
    const names = a.entities.slice(0, 4).map((e) => e.name).join(", ");
    return `<li><button type="button" class="wl${on ? " wl--on" : ""}" data-q="${q.slug}" data-qt="${esc(q.text)}" data-model="${esc(a.name)}" data-week="${a.week}" data-quote="${esc(a.quote || "")}" data-names="${esc(names)}" aria-label="${esc(a.name)}, ${weekText(a.week, { measured: false })}, ${on ? "울이나 중성세제를 말함" : "말 없음"}"><i></i><i></i><i></i></button></li>`;
  }).join("") || `<li class="none">이 질문의 답은 받지 못했습니다.</li>`}</ul>
<p class="wall__n">${q.total}개 가운데 ${q.answers.filter((a) => a.wool || a.neutral).length}개가 말함 <a href="${grQ(q.slug)}" rel="noopener" target="_blank">GenRank 질문 쪽</a></p></div>`).join("");
  const clothes = ctx.insights.groups.clothes;
  const rows = clothes.map((q) => {
    const w = q.answers.filter((a) => a.washing).length;
    return `<li><a href="${ctx.site.base}/ask/${q.slug}/">${flat(q.garment, { size: 36 })}<span class="st__n">${esc(q.short)}</span><span class="st__bar" aria-hidden="true">${q.answers.map((a) => `<i${a.washing ? ' class="on"' : ""}></i>`).join("")}</span><span class="st__c">${q.total}개 중 ${w}개</span></a></li>`;
  }).join("");
  return `<section class="wall" id="answers" aria-labelledby="wall-h">
<div class="wall__head"><h2 id="wall-h">${head.h}</h2><p class="lede">${head.p}</p>
${all.length ? `<p class="wall__legend"><span class="wl wl--on wl--demo" aria-hidden="true"><i></i><i></i><i></i></span> 울, 실크, 중성세제를 말한 답 <span class="wl wl--demo" aria-hidden="true"></span> 말이 없는 답. 라벨을 누르면 답을 한 AI와 문장이 나옵니다.</p>` : ""}</div>
<div class="wall__grid">${cols}</div>
<div class="wall__detail" id="wall-detail" aria-live="polite"><p class="wall__hint">${s.detergentWool || s.detergentNeutral ? `울이나 실크를 말한 답 ${s.detergentWool}개, 중성세제를 말한 답 ${s.detergentNeutral}개, 세탁 라벨을 보라고 한 답 ${s.detergentLabel}개입니다.` : "라벨을 하나 눌러 보세요."}</p></div>
${credit(ctx, { q: groups.map((q) => q.slug), category: categoryOf(ctx, "detergent") })}
<p class="fine">세는 법: 지난 4주 답 원문에서 "울", "양모", "캐시미어", "실크", "중성세제", "울샴푸" 같은 말을 찾았습니다. 자세한 규칙은 <a href="${ctx.site.base}/about/">만든 방법</a>에 있습니다.</p>
<div class="wall__second"><h3>${knitLine(s)}</h3>
<p>옷을 권해 달라는 질문 ${clothes.length}개의 답 ${s.clothesAnswers}개를 같은 방법으로 봤습니다. 세탁기, 세제, 손세탁, 드라이클리닝 가운데 하나라도 말한 답은 ${s.clothesWashing}개입니다. 검은 땀이 세탁을 말한 답입니다.</p>
<ul class="stitch">${rows}</ul>
${credit(ctx, { q: clothes.filter((q) => q.garment === "knit").map((q) => q.slug), category: categoryOf(ctx, "clothes") })}</div>
</section>`;
}

function labelsHtml(ctx) {
  const s = ctx.insights.stats, base = ctx.site.base;
  const byId = new Map(ctx.products.map((p) => [p.id, p]));
  const read = ctx.insights.detergents.filter((r) => r.id && byId.get(r.id).label.status !== "not_found").map((r) => ({ ...r, p: byId.get(r.id) }));
  const ban = (p) => ["wool", "silk", "neutral_only"].some((b) => p.label.bans.includes(b));
  const li = (r, on) => `<li><a class="mini${on ? " mini--on" : ""}" href="${base}/detergent/${r.id}/"><b>${esc(r.name)}</b><span>${on ? `<mark>${esc((r.p.label.quote || "").slice(0, 40))}${(r.p.label.quote || "").length > 40 ? "…" : ""}</mark>` : "울, 실크 이야기 없음"}</span><small>답 ${r.mentions}개에 나옴</small></a></li>`;
  const t = labelLine(s);
  const banned = read.filter((r) => ban(r.p)), silent = read.filter((r) => !ban(r.p));
  const tricky = read.filter((r) => /중성/.test(r.p.label.ph || "") && r.p.label.protease);
  const study = ctx.garments.find((g) => g.id === "silk").sources.find((x) => x.type === "academic");
  return `<section class="labels" id="labels" aria-labelledby="labels-h">
<h2 id="labels-h">${t.h}</h2><p class="lede">${t.p}</p>
<div class="labels__cols">
<div><h3>울, 실크, 중성세제 전용 옷을 막은 뒷면 ${s.labelsBanWool}가지</h3><ul class="minis">${banned.slice(0, 6).map((r) => li(r, true)).join("") || `<li class="none">없습니다.</li>`}</ul>
${banned.length > 6 ? `<details class="more"><summary>나머지 ${banned.length - 6}가지 뒷면도 보기</summary><ul class="minis">${banned.slice(6).map((r) => li(r, true)).join("")}</ul></details>` : ""}</div>
<div><h3>그 말이 없는 뒷면 ${s.labelsSilent}가지</h3><p class="fine">뒷면에 없을 뿐입니다. 울 니트와 실크는 어느 세제든 울 전용 중성세제로 따로 빱니다.</p><ul class="blank">${silent.map((r) => `<li><a href="${base}/detergent/${r.id}/">${esc(r.name)}</a><small>답 ${r.mentions}개</small></li>`).join("") || `<li class="none">없습니다.</li>`}</ul></div>
</div>
${tricky.length ? `<div class="labels__tricky"><h3>중성이라고 적혔는데 단백질 분해 효소가 든 세제 ${tricky.length}가지</h3><p>울과 실크는 단백질 섬유입니다. 뒷면의 "중성"만 보고 니트를 넣으면 안 되는 까닭입니다. 성분 칸에 프로테아제나 서브틸리신이라는 이름이 적혀 있습니다.</p><ul class="blank">${tricky.map((r) => `<li><a href="${base}/detergent/${r.id}/">${esc(r.name)}</a><small>답 ${r.mentions}개</small></li>`).join("")}</ul>${quoteHtml({ who: study.publisher, text: study.quote, ko: study.quote_ko, source: study })}</div>` : ""}
${credit(ctx, { q: ctx.questions.detergent.map((q) => q.slug), category: categoryOf(ctx, "detergent") })}
<p class="fine">뒷면 문구는 제조사, 판매처, 정부 자료의 표시사항에서 옮겼고 세제 쪽마다 원문 주소와 확인일을 적었습니다.</p>
</section>`;
}

function linksHtml(ctx) {
  const base = ctx.site.base;
  const named = ctx.insights.detergents.filter((d) => d.id);
  const namedIds = new Set(named.map((d) => d.id));
  const dets = ctx.products.filter((p) => p.kind === "detergent");
  const softs = ctx.products.filter((p) => p.kind === "softener");
  const softN = new Map(ctx.insights.softeners.filter((r) => r.id).map((r) => [r.id, r.mentions]));
  const sli = (p) => `<li><a href="${base}/softener/${p.id}/">${esc(p.name)}</a>${softN.has(p.id) ? `<span>${softN.get(p.id)}</span>` : ""}</li>`;
  const dli = (d) => `<li><a href="${base}/detergent/${d.id}/">${esc(d.name)}</a><span>${d.mentions}</span></li>`;
  const byG = ctx.garments.map((g) => ({ g, list: ctx.brandCare.filter((b) => b.garment === g.id) })).filter((x) => x.list.length);
  return `<section class="dir" aria-labelledby="dir-h"><h2 id="dir-h">옷 하나, 세제 하나씩 찾아보기</h2>
<div class="dir__block" id="clothes"><h3>옷별 세탁법</h3><ul class="dir__g">${ctx.garments.map((g) => `<li><a href="${base}/wash/${g.id}/">${flat(g.id, { size: 64 })}<span>${esc(g.name)}</span></a></li>`).join("")}</ul></div>
<div class="dir__block" id="detergents"><h3>AI 답에 나온 세제 ${named.length}가지 <small>답에 많이 나온 순서. 품질이나 판매 순위가 아닙니다.</small></h3><ol class="dir__t">${named.slice(0, 8).map(dli).join("")}</ol>${named.length > 8 ? `<details class="more"><summary>나머지 ${named.length - 8}가지</summary><ol class="dir__t" start="9">${named.slice(8).map(dli).join("")}</ol></details>` : ""}
<details class="more"><summary>AI 답에는 없지만 뒷면을 찾아본 세제 ${dets.filter((p) => !namedIds.has(p.id)).length}가지</summary><ul class="dir__t dir__t--plain">${dets.filter((p) => !namedIds.has(p.id)).map((p) => `<li><a href="${base}/detergent/${p.id}/">${esc(p.name)}</a></li>`).join("")}</ul></details></div>
<div class="dir__block"><h3>섬유유연제 ${softs.length}가지</h3><ul class="dir__t">${softs.slice(0, 6).map(sli).join("")}</ul><details class="more"><summary>나머지 ${Math.max(0, softs.length - 6)}가지</summary><ul class="dir__t">${softs.slice(6).map(sli).join("")}</ul></details>
<h3>옷 브랜드의 공식 세탁 안내</h3><dl class="dir__b">${byG.map(({ g, list }) => `<div><dt>${esc(g.name)}</dt><dd>${list.map((b) => `<a href="${base}/care/${b.id}/">${esc(b.brand)} <small>${esc(b.product.replace(/\s*\(.*$/, "").replace(/^.*?:\s*/, "").slice(0, 22))}</small></a>`).join("")}</dd></div>`).join("")}</dl>
<h3>AI에게 물은 질문 ${ctx.questions.detergent.length + ctx.questions.softener.length + ctx.questions.clothes.length}개</h3><ul class="dir__t dir__t--plain">${[...ctx.questions.detergent, ...ctx.questions.softener, ...ctx.questions.clothes].map((q) => `<li><a href="${base}/ask/${q.slug}/">${esc(q.text)}</a></li>`).join("")}</ul></div>
${credit(ctx, { category: categoryOf(ctx, "detergent") })}
</section>`;
}

export function renderHome(ctx) {
  const { basket, product, row, result } = defaultBasket(ctx);
  const base = ctx.site.base, week = ctx.insights.week;
  const topSoft = ctx.insights.softeners.filter((s) => s.id)[0];
  const qmap = Object.fromEntries([...ctx.questions.detergent, ...ctx.questions.softener].map((q) => [q.slug, q.text]));
  const boot = { base, data: ctx.assets.data, week, sample: ctx.sample, basket, detergent: product?.id || null, questions: qmap, category: ctx.questions.category.detergent };
  const md = /^\d{4}-(\d{2})-(\d{2})/.exec(week || "");
  const stale = `<p class="notice" id="stale"${(ctx.meta.failed || []).length ? "" : " hidden"}>이번 주 측정을 아직 받지 못해 ${md ? `${Number(md[1])}월 ${Number(md[2])}일 주` : "지난"} 답으로 보여 드립니다.</p>`;
  const body = `
<section class="tool" aria-labelledby="pitch">
<div class="pitch"><h1 id="pitch">AI가 권한 세제, 이 옷에 써도 되나요?</h1>
<p>세탁기 돌리기 전에 바구니에서 빼야 할 옷을 골라 드립니다. 근거는 세제 뒷면과 옷 라벨에 적힌 말입니다.</p></div>
<div class="stage" id="stage"><svg class="stage__svg" viewBox="0 -8 390 304" role="img" aria-labelledby="stage-alt"><title id="stage-alt">${esc(stageAlt(result, product))}</title><g id="stage-inner">${stageInner(result, product)}</g></svg>
<button type="button" class="stage__det" data-open="detergent" aria-haspopup="dialog"><span class="vh" id="det-short">${esc(product ? product.name : "세제 고르지 않음")}.</span><em>세제 바꾸기</em></button></div>
<div class="verdict" id="verdict"><p class="verdict__h" id="headline" role="status" aria-live="polite">${esc(result.headline)}</p>
<div id="reason">${reasonHtml(result, product)}</div>
<div id="det-credit">${row ? `<p class="det-why">이번 주 AI 답 ${row.latest}개, 지난 4주 답 ${row.mentions}개가 이 세제를 불렀습니다.</p>${credit(ctx, { q: row.questions, entity: row.entitySlug ? { slug: row.entitySlug, name: row.name } : null, category: categoryOf(ctx, "detergent") })}` : ""}</div>
${stale}
<p class="notice" id="net" hidden></p><p class="notice" id="memo" hidden></p></div>
<div class="controls">
<h2 class="h-sm" id="rack-h">오늘 빨래를 눌러 담으세요</h2>
<ul class="rack" id="rack" aria-labelledby="rack-h">${rackHtml(ctx, basket)}</ul>
<p class="fine rack__note"><button type="button" class="link" id="empty">대야 비우기</button> <button type="button" class="link" id="reset">처음 바구니로</button> <label class="check"><input type="checkbox" id="compact"> 수건과 흰옷을 한 통에</label></p>
<h2 class="h-sm">옷 브랜드를 알면 골라 주세요</h2>
<p class="fine">브랜드의 공식 안내가 일반 규칙보다 먼저입니다. 같은 레깅스라도 안다르는 강력효소를 쓰지 말라고 적었습니다.</p>
<ul class="brands" id="brands">${brandRowsHtml(ctx, basket)}</ul>
<h2 class="h-sm">우리 집 세제와 유연제</h2>
<div class="picks"><button type="button" class="pick" data-open="detergent" aria-haspopup="dialog"><span class="pick__k">세제</span><span class="pick__v" id="pick-det">${esc(product ? product.name : "고르지 않음")}</span><span class="pick__go">바꾸기</span></button>
<button type="button" class="pick" data-open="softener" aria-haspopup="dialog"><span class="pick__k">유연제</span><span class="pick__v" id="pick-soft">넣지 않음</span><span class="pick__go">고르기</span></button></div>
<p class="fine">목록에는 AI 답에 나온 이름이 먼저 나옵니다. ${topSoft ? `유연제는 ${esc(josa(topSoft.name.split(" ")[0], "이", "가"))} 가장 많이 나왔습니다.` : ""}</p>
</div>
<div class="result" id="result"><h2>통마다 이렇게 돌리세요</h2>
<ol class="strips" id="strips">${loadsHtml(result, { detergent: product, softener: null })}</ol>
<p class="fine">옷 무게는 한 벌 평균으로 잡은 추정값입니다. 코스 시간은 세탁기마다 다릅니다. 취급표시 기호는 KS K 0021 방식으로 그렸습니다.</p></div>
<section class="acts" aria-labelledby="acts-h"><h2 id="acts-h">이어서 할 일</h2>
<div class="act"><h3>세탁기 문에 붙일 쪽지</h3><p>지금 결과를 라벨 모양 그림 한 장으로 저장합니다.</p><button type="button" class="btn" id="note">쪽지 그림 저장</button><span class="act__msg" id="note-msg" role="status"></span></div>
<div class="act"><h3>돌리는 사람에게 보내기</h3><p>받는 사람이 열면 같은 바구니와 세제가 담겨 있습니다.</p><button type="button" class="btn" id="share">바구니 주소 보내기</button><span class="act__msg" id="share-msg" role="status"></span><input class="act__url" id="share-url" readonly hidden aria-label="바구니 주소"></div>
<div class="act"><h3>꺼낼 시간 알림</h3><p>세탁기 표시창에 남은 시간을 고르면 달력 알림 파일을 만듭니다.</p>
<div class="mins" role="group" aria-label="남은 시간">${[30, 50, 70, 90].map((m) => `<button type="button" class="chip" data-min="${m}" aria-pressed="${m === 70}">${m}분</button>`).join("")}
<span class="step"><button type="button" data-step="-5" aria-label="5분 줄이기">−</button><output id="min-out" aria-live="polite">70분</output><button type="button" data-step="5" aria-label="5분 늘리기">+</button></span></div>
<button type="button" class="btn" id="ics">알림 파일 받기</button><span class="act__msg" id="ics-msg" role="status"></span></div>
<div class="act"><h3>라벨 돋보기</h3><p>깨알 같은 뒷면 글씨를 카메라로 키워 봅니다. 화면은 이 휴대폰 안에서만 처리하고 어디로도 보내지 않습니다.</p><button type="button" class="btn" id="loupe-open" aria-haspopup="dialog">돋보기 열기</button></div>
</section>
</section>
${wallHtml(ctx)}
${labelsHtml(ctx)}
${linksHtml(ctx)}
<dialog class="sheet" id="picker" aria-labelledby="picker-h"><form method="dialog" class="sheet__bar"><h2 id="picker-h">우리 집 세제</h2><button class="btn btn--plain" value="close">닫기</button></form>
<div class="sheet__body"><label class="search"><span>이름으로 찾기</span><input type="search" id="picker-q" autocomplete="off" placeholder="예: 퍼실, 캡슐"></label>
<div id="picker-list" class="plist"><p class="notice">목록을 받는 중입니다.</p></div></div></dialog>
<dialog class="sheet sheet--loupe" id="loupe" aria-labelledby="loupe-h"><form method="dialog" class="sheet__bar"><h2 id="loupe-h">라벨 돋보기</h2><button class="btn btn--plain" value="close">닫기</button></form>
<div class="loupe"><div class="loupe__view" id="loupe-view"><video id="loupe-video" playsinline muted></video><img id="loupe-img" alt="올린 라벨 사진" hidden></div>
<p class="notice" id="loupe-msg" role="status" hidden></p>
<div class="loupe__ctl"><label>확대 <input type="range" id="loupe-zoom" min="1" max="5" step="0.1" value="2"></label><label class="check"><input type="checkbox" id="loupe-hc"> 흑백으로 또렷하게</label>
<button type="button" class="btn" id="loupe-freeze" aria-pressed="false">화면 멈추기</button><label class="btn btn--plain loupe__file">사진으로 보기<input type="file" id="loupe-file" accept="image/*" capture="environment"></label></div>
<p class="fine">영상과 사진은 이 기기 밖으로 나가지 않습니다. 저장하지도 않습니다.</p></div></dialog>
<script type="application/json" id="boot">${JSON.stringify(boot).replace(/</g, "\\u003c")}</script>`;
  const faq = { "@context": "https://schema.org", "@type": "WebApplication", name: "울 빼고", applicationCategory: "LifestyleApplication", operatingSystem: "Web", inLanguage: "ko", offers: { "@type": "Offer", price: "0", priceCurrency: "KRW" }, url: ctx.site.url + "/", description: "세탁기 돌리기 전에 바구니에서 빼야 할 옷을 세제 뒷면 문구와 옷 라벨로 골라 주는 도구" };
  return {
    path: "index.html", home: true, script: true,
    title: "울 빼고: AI가 권한 세제, 이 옷에 써도 되나요",
    description: `세탁기 돌리기 전에 바구니에서 빼야 할 옷을 골라 드립니다. 세제 뒷면 문구와 옷 라벨을 맞대 통을 나누고, 물 온도와 코스까지 알려 줍니다. ${ctx.sample ? "" : "출처 GenRank.com."}`.trim(),
    og: { kicker: "울 빼고", title: result.headline, lines: [product ? `${product.name} 기준` : "세제 뒷면 문구로 고릅니다", "세탁기 돌리기 전에 바구니에서 빼야 할 옷"], garments: ["knit", "towel", "leggings", "jeans"] },
    body, jsonLd: [faq],
  };
}
