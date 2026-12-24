// 울 빼고: 브라우저 쪽. 세제와 옷을 고르면 규칙(engine.mjs)을 불러 답을 다시 쓴다.
// 첫 HTML에 답이 이미 있어서, 목록(app.json)을 못 받아도 화면은 남는다.
import { matchDetergent, encodeBasket, decodeBasket } from "./engine.mjs";
import { answer, message } from "./answer.js";
import { answerHtml, sheetHtml, esc, OWN } from "./render.js";

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const boot = JSON.parse($("#boot").textContent), KEY = "ulppaego:v2";
const demo = new URLSearchParams(location.search).get("demo");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
let state = { garments: boot.garments, detergent: boot.detergent };
let app = null, now = null, tried = false;
const waiting = [];

const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 저장이 막힌 브라우저: 기억만 못 할 뿐 쓰는 데는 문제없다 */ } };

/* 목록 받기 */
function net(text, retry) {
  const el = $("#net"); el.hidden = !text; el.textContent = text || "";
  if (retry) { const b = document.createElement("button"); b.type = "button"; b.textContent = "다시 받기"; b.onclick = load; el.append(" ", b); }
}
async function load() {
  net("");
  const slow = setTimeout(() => net("세제 목록을 받고 있어요. 누른 옷은 곧 담겨요."), 1200);
  try {
    // 느린 연결과 끊긴 연결을 눈으로 보는 주소: ?demo=slow, ?demo=error
    if (!tried && demo === "slow") await new Promise((r) => setTimeout(r, 6000));
    if (!tried && demo === "error") throw new Error("demo");
    const res = await fetch(boot.data, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(res.status);
    app = await res.json();
    app.g = new Map(app.garments.map((g) => [g.id, g])); app.d = new Map([...app.detergents, ...Object.values(OWN)].map((d) => [d.id, d]));
    clearTimeout(slow); net(""); start();
  } catch { clearTimeout(slow); net("세제 목록을 못 받았어요.", true); }
  tried = true;
}
function start() {
  const valid = { garments: new Set(app.g.keys()), detergents: new Set(app.d.keys()) };
  const url = /[?&][bd]=/.test(location.search) ? decodeBasket(location.search, valid) : null, mem = saved();
  const pick = url || (mem && decodeBasket("?" + encodeBasket({ garments: mem.garments || [], detergent: mem.detergent }), valid));
  if (pick) state = { garments: pick.garments, detergent: pick.detergent || mem?.detergent || state.detergent };
  if (!app.d.has(state.detergent)) state.detergent = boot.detergent;
  if (pick) $("#hint").textContent = "빨 옷을 다 눌러 주세요.";
  render();
  waiting.splice(0).forEach(toggle);
}

/* 그리기 */
function render() {
  const det = app.d.get(state.detergent);
  const before = now && now.mood + now.out.map((i) => i.garment.id);
  now = answer(state.garments.map((id) => ({ garment: app.g.get(id), match: matchDetergent(app.g.get(id), det) })), det);
  const out = new Set(now.out.map((i) => i.garment.id));
  for (const b of $$("#clothes button")) { b.setAttribute("aria-pressed", state.garments.includes(b.dataset.g)); b.classList.toggle("is-out", out.has(b.dataset.g)); }
  $("#det").textContent = det.short;
  $("#ans").innerHTML = answerHtml(now, boot.base);
  if (before && before !== now.mood + [...out] && !calm) $(".hand").animate([{ transform: "translate(70%,-30%) rotate(14deg)" }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.9,.3,1.1)" });
  $("#send").hidden = !state.garments.length;
}
function toggle(id) {
  if (!app) { waiting.push(id); return; }
  state.garments = state.garments.includes(id) ? state.garments.filter((x) => x !== id) : [...state.garments, id];
  save(); render();
  $("#hint").textContent = "빨 옷을 다 눌러 주세요.";
}

/* 세제 고르기: AI가 자주 말한 세제가 위에 온다 */
const squash = (s) => s.toLowerCase().replace(/\s/g, "");
function shelf() {
  const q = squash($("#find").value), rank = new Map(app.rows.map((r, i) => [r.id, i])), near = (d) => { const n = squash(d.short); return !q ? 0 : n.startsWith(q) ? 0 : n.includes(q) ? 1 : 2; };
  const list = app.detergents.filter((d) => !q || [d.short, d.name, ...(d.aliases || [])].some((n) => squash(n).includes(q))).sort((a, b) => near(a) - near(b) || (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999) || a.short.localeCompare(b.short, "ko"));
  $("#list").innerHTML = list.map((d) => `<li><button type="button" data-d="${d.id}"${d.id === state.detergent ? ' aria-current="true"' : ""}>${esc(d.short)}</button></li>`).join("") || `<li>그런 이름은 없어요.</li>`;
}

/* 누르기 */
const show = (id) => { const d = $(id); d.showModal(); d.scrollTop = 0; };
document.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-g],[data-d],[data-close],#det,#how,#send");
  if (!t) { if (e.target.matches("dialog")) e.target.close(); return; }
  if (t.dataset.g) return toggle(t.dataset.g);
  if ("close" in t.dataset) return t.closest("dialog").close();
  if (!app) { if (t.id === "how") return; if ($("#net").hidden) net("세제 목록을 받고 있어요. 잠깐만요."); return; }
  if (t.dataset.d) { state.detergent = t.dataset.d; save(); render(); return $("#shelf").close(); }
  if (t.id === "det") { $("#find").value = ""; shelf(); show("#shelf"); }
  if (t.id === "how") { e.preventDefault(); $("#sheet-in").innerHTML = sheetHtml(now, app.d.get(state.detergent), { ...app, row: app.rows.find((r) => r.id === state.detergent) }, boot.base); show("#sheet"); }
  if (t.id === "send") {
    const link = `${location.origin}${location.pathname}?${encodeBasket(state)}`, text = message(now);
    try { if (navigator.share) await navigator.share({ text, url: link }); else { await navigator.clipboard.writeText(`${text}\n${link}`); t.textContent = "복사했어요. 붙여 넣으세요"; } }
    catch (err) { if (err.name !== "AbortError") t.textContent = "여기서는 못 보내요"; }
  }
});
$("#find").addEventListener("input", shelf);
load();
