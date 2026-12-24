// 첫 화면. 세제 하나, 옷 열두 벌, 답 하나. 고르기 전에도 답이 보이게 세 벌을 미리 담아 둔다.
import { matchDetergent, isKnown } from "../engine.mjs";
import { answer } from "../client/answer.js";
import { esc, flat, answerHtml, credit } from "../client/render.js";

export const ON_HOME = ["knit", "sweat", "sportstee", "jeans", "towel", "shirt", "leggings", "underwear", "down", "fleece", "silk", "coat"];
const START = { garments: ["knit", "sweat", "sportstee"], detergent: "persil-disc" };

export const measured = (ctx) => ({ week: ctx.insights.week, weeks: ctx.insights.weeks.length, sample: ctx.sample });
/** AI 답에 나온 세제들 가운데 뒷면을 읽은 것과, 그중 울 같은 옷을 막은 것 */
export function named(ctx) {
  const byId = new Map(ctx.detergents.map((d) => [d.id, d])), knit = ctx.garments.find((g) => g.id === "knit"), read = ctx.insights.detergents.map((r) => byId.get(r.id)).filter(isKnown);
  return { read, no: read.filter((d) => ["detergent", "both"].includes(matchDetergent(knit, d).side)) };
}
function aiLine(ctx) {
  const { read, no } = named(ctx);
  if (!read.length) return `<p>이번 주에는 AI 답을 못 받아 왔어요. 옷 고르는 데는 문제없어요.</p>`;
  return `<p>AI가 추천한 세제 ${read.length}개의 뒷면을 읽어 보니, ${no.length}개에 울 같은 옷엔 쓰지 말라고 적혀 있었어요. <a href="${ctx.site.base}/ai/">어떤 세제예요?</a></p><p class="src">${credit({ ...measured(ctx), weeks: 0 }, `/c/${ctx.questions.category.detergent}`)}</p>`;
}

export function renderHome(ctx) {
  const { base, url } = ctx.site;
  const det = ctx.products.find((p) => p.id === START.detergent), G = new Map(ctx.garments.map((g) => [g.id, g]));
  const a = answer(START.garments.map((id) => ({ garment: G.get(id), match: matchDetergent(G.get(id), det) })), det), out = new Set(a.out.map((i) => i.garment.id));
  const boot = { base, data: ctx.assets.data, ...START };
  const body = `<section class="pick">
<p class="name">울 빼고</p>
<h1>이거 같이 빨아도 돼요?</h1>
<p class="det">세제는 <button type="button" id="det" aria-haspopup="dialog">${esc(det.short)}</button> 써요</p>
<p class="hint" id="hint">보기로 세 벌 골라 놨어요. 우리 집 빨래로 바꿔 보세요.</p>
<ul class="clothes" id="clothes" aria-label="빨 옷">${ON_HOME.map((id) => `<li><button type="button" data-g="${id}" aria-pressed="${START.garments.includes(id)}"${out.has(id) ? ' class="is-out"' : ""}>${flat(id)}<span>${esc(G.get(id).say)}</span></button></li>`).join("")}</ul>
<p class="net" id="net" role="status" hidden></p>
</section>
<section class="ans" id="ans" aria-live="polite">${answerHtml(a, base)}</section>
<div class="foot">${aiLine(ctx)}<button type="button" class="link" id="send">친구한테 보내기</button></div>
<dialog id="sheet" aria-labelledby="sheet-t"><h2 id="sheet-t" tabindex="-1" autofocus>뺀 옷은 이렇게 빨아요</h2><div id="sheet-in"></div><button type="button" class="btn" data-close>닫기</button></dialog>
<dialog id="shelf" aria-labelledby="shelf-t"><h2 id="shelf-t" tabindex="-1" autofocus>무슨 세제 써요?</h2><input id="find" type="search" placeholder="이름으로 찾기" aria-label="세제 이름으로 찾기" autocomplete="off"><ul id="list"></ul>
<div class="own"><p>여기 없으면 통 뒷면을 보고 골라 주세요.</p><button type="button" data-d="own-ban">울에는 쓰지 말래요</button><button type="button" data-d="own-neutral">중성이래요</button><button type="button" data-d="own-unknown">봐도 모르겠어요</button></div><button type="button" class="btn" data-close>닫기</button></dialog>
<script type="application/json" id="boot">${JSON.stringify(boot).replace(/</g, "\\u003c")}</script>`;
  return {
    path: "index.html", home: true, script: true, title: "울 빼고: 이거 같이 빨아도 돼요?",
    description: "쓰는 세제랑 빨 옷을 누르면, 빼야 할 옷만 집어내 드려요. 세제 뒷면에 적힌 말을 대신 읽었어요.", body,
    jsonLd: [{ "@context": "https://schema.org", "@type": "WebApplication", name: ctx.site.name, url: `${url}/`, applicationCategory: "LifestyleApplication", operatingSystem: "Web", inLanguage: "ko", offers: { "@type": "Offer", price: "0", priceCurrency: "KRW" }, description: "쓰는 세제와 빨 옷을 고르면 같이 빨면 안 되는 옷을 알려 줍니다." }],
    og: { title: ["울 니트만 빼고", "돌리세요"], garments: ["knit"], line: ctx.sample || !named(ctx).no.length ? "이거 같이 빨아도 돼요?" : `AI가 추천한 세제 ${named(ctx).read.length}개 중 ${named(ctx).no.length}개는 울엔 쓰지 말래요` },
  };
}
