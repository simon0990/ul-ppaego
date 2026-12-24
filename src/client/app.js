// 울 빼고: 브라우저 쪽. 바구니 상태를 들고, 규칙(engine.mjs)을 불러 다시 그린다.
// 첫 HTML에 결과가 이미 있으므로, 목록(app.json)을 받지 못해도 화면은 남는다.
import { sortBasket, encodeBasket, decodeBasket, pickupIcs } from "./engine.mjs";
import { stageInner, stageLayout, stageModel, pieceTransform, stageAlt, shortName } from "./stage.js";
import { reasonHtml, loadsHtml, loadsText, namedHtml, toldHtml, toldText, headHtml, byHtml, labelSays, esc, weekText, OWN, OWN_CHOICES } from "./render.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const boot = JSON.parse($("#boot")?.textContent || "{}");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const KEY = "ulppaego:v1";

const store = {
  ok: true,
  read() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { this.ok = false; return null; } },
  write(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { this.ok = false; } },
};
try { localStorage.setItem(KEY + ":t", "1"); localStorage.removeItem(KEY + ":t"); } catch { store.ok = false; }

let app = null;      // app.json
let maps = null;     // 찾아보기용
let result = null;   // 마지막 sortBasket 결과
let minutes = 70;
const state = { basket: (boot.basket || []).map((b) => ({ ...b })), detergent: boot.detergent || null, softener: null, compact: false };

const weeksText = (t) => (app.stats.weeks === 4 ? t : t.replaceAll("이번 주까지 4주 동안", app.stats.weeks > 1 ? `이번 주까지 ${app.stats.weeks}주 동안` : "이번 주"));
const say = (el, text) => { if (el && el.textContent !== text) el.textContent = text; };
const notice = (id, html) => { const el = $(id); if (!el) return; el.hidden = !html; if (html) el.innerHTML = html; };
const productOf = (id) => (id ? maps.products.get(id) || OWN[id] || null : null);

/* ---------- 목록 받기: 느릴 때, 실패했을 때 ---------- */
let tries = 0;
async function load() {
  const slow = setTimeout(() => notice("#net", "세제와 옷 목록을 받는 데 시간이 걸리고 있습니다. 지금 결과는 처음 바구니 기준이고, 누른 옷은 받는 대로 담깁니다."), 1500);
  const ctl = new AbortController();
  const stop = setTimeout(() => ctl.abort(), 20000);
  try {
    // 느린 연결과 끊긴 연결을 눈으로 확인하는 주소: ?demo=slow, ?demo=error (다시 받기를 누르면 이어진다), ?demo=empty
    const demo = tries++ ? null : new URLSearchParams(location.search).get("demo");
    if (demo === "slow") await new Promise((ok) => setTimeout(ok, 9000));
    if (demo === "error") throw new Error("demo");
    const res = await fetch(boot.data, { signal: ctl.signal });
    if (!res.ok) throw new Error(String(res.status));
    app = await res.json();
    // ?demo=noanswer: GenRank.com 이 답을 하나도 주지 않은 주
    if (new URLSearchParams(location.search).get("demo") === "noanswer") $(".gap").hidden = true, app = { ...app, detergents: [], softeners: [], brands: {}, stats: { ...app.stats, models: 0, detergentAnswers: 0, knitAnswers: 0 } };
    notice("#net", "");
    start();
  } catch {
    document.body.classList.add("no-data");
    notice("#net", `세제와 옷 목록을 받지 못했습니다. 지금 결과는 처음 바구니 기준이고, 옷을 바꿔 담을 수 없습니다. <button type="button" class="btn btn--plain" id="retry">다시 받기</button>`);
    $("#retry")?.addEventListener("click", () => { notice("#net", "목록을 다시 받는 중입니다."); load(); });
  } finally { clearTimeout(slow); clearTimeout(stop); }
}

function start() {
  document.body.classList.remove("no-data");
  maps = {
    garments: new Map(app.garments.map((g) => [g.id, g])),
    brands: new Map(app.brandCare.map((b) => [b.id, b])),
    products: new Map(app.products.map((p) => [p.id, p])),
    dets: new Map(app.detergents.filter((d) => d.id).map((d) => [d.id, d])),
    softs: new Map(app.softeners.filter((d) => d.id).map((d) => [d.id, d])),
  };
  const valid = { garments: new Set(maps.garments.keys()), brands: new Map(app.brandCare.map((b) => [b.id, b.garment])),
    detergents: new Set([...app.products.filter((p) => p.kind === "detergent").map((p) => p.id), ...Object.keys(OWN)]), softeners: new Set(app.products.filter((p) => p.kind === "softener").map((p) => p.id)) };
  const fromUrl = /[?&](b|d|s)=/.test(location.search) ? decodeBasket(location.search, valid) : null;
  const saved = store.read();
  const memo = [];
  if (fromUrl && (fromUrl.garments.length || fromUrl.detergent)) {
    state.basket = fromUrl.garments; state.compact = fromUrl.compact; state.softener = fromUrl.softener;
    state.detergent = fromUrl.detergent || saved?.detergent || state.detergent;
    memo.push("받은 주소의 바구니를 열었습니다.");
  } else if (saved?.basket?.length) {
    const d = decodeBasket("?" + encodeBasket({ garments: saved.basket, detergent: saved.detergent, softener: saved.softener, compact: saved.compact }), valid);
    state.basket = d.garments; state.detergent = d.detergent; state.softener = d.softener; state.compact = d.compact;
    memo.push(`지난번 바구니를 다시 담았습니다.${d.detergent ? (OWN[d.detergent] ? " 세제는 직접 읽어 주신 뒷면 기준입니다." : ` 우리 집 세제 ${esc(productOf(d.detergent).name)}: ${maps.dets.has(d.detergent) ? `이번 주 AI 답 ${maps.dets.get(d.detergent).latest}개에 나왔습니다(지난주 ${maps.dets.get(d.detergent).prev}개).` : "최근 4주 AI 답에는 나오지 않았습니다."}`) : ""}`);
  }
  if (saved?.week && app.meta.week && app.meta.week > saved.week) {
    const seen = new Set(saved.seen || []);
    const fresh = app.detergents.filter((d) => d.latest > 0 && !seen.has(d.key)).map((d) => esc(d.name));
    memo.push(fresh.length ? `지난번 방문 뒤 이번 주 AI 답에 새로 나온 세제 이름: ${fresh.slice(0, 5).join(", ")}${fresh.length > 5 ? ` 외 ${fresh.length - 5}가지` : ""}.` : "지난번 방문 뒤로 AI 답에 새로 나온 세제 이름은 없습니다.");
  }
  if (new URLSearchParams(location.search).get("demo") === "empty") state.basket = [];
  if (!store.ok) memo.push("이 브라우저는 저장소가 막혀 있어 바구니를 기억하지 못합니다. 지금 쓰는 데는 문제없습니다.");
  if (memo.length) { notice("#memo", memo.join(" ")); $(".gap").hidden = true; }
  const age = app.meta.week ? (Date.now() - Date.parse(app.meta.week + "T00:00:00+09:00")) / 864e5 : 0;
  if ((app.meta.failed || []).length || age > 10) $("#stale").hidden = false;
  $("#compact").checked = state.compact;
  render({ first: true });
  for (const [id, delta] of waiting.splice(0)) change(id, delta);
  if (picker?.open) drawPicker();
}

/* ---------- 계산과 그리기 ---------- */
function compute() {
  return sortBasket({
    garments: state.basket.map((b) => ({ garment: maps.garments.get(b.id), qty: b.qty, brand: b.brand ? maps.brands.get(b.brand) : null })),
    detergent: productOf(state.detergent), softener: productOf(state.softener), compact: state.compact,
  });
}

function render({ first = false, from = null } = {}) {
  if (!maps) return;
  const det = productOf(state.detergent), soft = productOf(state.softener);
  result = compute();
  const inner = $("#stage-inner");
  const before = new Map($$(".pc", inner).map((el) => [el.dataset.key, el.style.transform]));
  inner.innerHTML = stageInner(result, det);
  say($("#stage-alt"), stageAlt(result, det));
  if (!calm) {
    for (const el of $$(".pc", inner)) {
      const to = el.style.transform, was = before.get(el.dataset.key);
      if (was === to) continue;
      const start = was || (from && from.key === el.dataset.key ? from.transform : to.replace(/translate\(([-\d.]+)px,\s*([-\d.]+)px\)/, (m, x, y) => `translate(${x}px,${Number(y) - 90}px)`));
      el.animate([{ transform: start, opacity: was ? 1 : 0.2 }, { transform: to, opacity: 1 }], { duration: was ? 460 : 520, easing: "cubic-bezier(.2,.9,.25,1.05)" });
    }
  }
  if ($("#headline").textContent !== result.headline) $("#headline").innerHTML = headHtml(result.headline);
  $("#by").innerHTML = byHtml(det, maps.dets.get(state.detergent), app.stats.models);
  $("#told").innerHTML = toldHtml(maps.dets.get(state.detergent), { sample: app.meta.sample, week: app.meta.week, empty: !app.detergents.length });
  document.body.classList.toggle("is-empty", !result.loads.length);
  $("#reason").innerHTML = reasonHtml(result, det);
  $("#strips").innerHTML = loadsHtml(result, { detergent: det, softener: soft });
  say($("#det-short"), det ? `${det.name}.` : "세제 고르지 않음.");
  say($("#pick-det"), det ? det.name : "고르지 않음");
  say($("#pick-soft"), soft ? soft.name : "넣지 않음");
  const knitBrand = maps.brands.get(state.basket.find((b) => b.id === "knit")?.brand)?.id;
  const knit = knitBrand ? (app.brands.knit || []).find((r) => r.care.includes(knitBrand)) : null;
  const row = maps.dets.get(state.detergent);
  $("#det-credit").innerHTML = weeksText( namedHtml({ sample: app.meta.sample, week: app.meta.week, questions: boot.questions, category: boot.category, det: row, knit, knitTotal: app.stats.knitAnswers }));
  syncRack();
  syncBrands();
  syncMinutes(first);
  // 받은 주소로 열었을 때는 내 바구니를 덮어쓰지 않는다. 내가 손을 대면 그때부터 저장한다.
  if (first && /[?&](b|d|s)=/.test(location.search)) { const old = store.read(); if (old) store.write({ ...old, week: app.meta.week, seen: app.detergents.filter((d) => d.mentions > 0).map((d) => d.key) }); }
  else save();
}

function save() {
  store.write({ basket: state.basket, detergent: state.detergent, softener: state.softener, compact: state.compact, week: app.meta.week, seen: app.detergents.filter((d) => d.mentions > 0).map((d) => d.key), at: Date.now() });
}

function syncRack() {
  const q = new Map(state.basket.map((b) => [b.id, b.qty]));
  for (const li of $$("#rack .g")) {
    const id = li.dataset.g, n = q.get(id) || 0, g = maps.garments.get(id);
    li.classList.toggle("is-in", n > 0);
    say($(".g__q", li), n ? String(n) : "");
    $(".g__sub", li).hidden = !n;
    $(".g__add", li).setAttribute("aria-label", `${g.name} 담기${n ? `, 지금 ${n}` : ""}`);
  }
}

let brandKey = "";
function syncBrands() {
  const key = state.basket.map((b) => b.id).join(",");
  if (key === brandKey) { for (const b of state.basket) { const s = $(`#br-${b.id}`); if (s && s.value !== (b.brand || "")) s.value = b.brand || ""; } return; }
  brandKey = key;
  const rows = state.basket.map((b) => {
    const opts = app.brandCare.filter((c) => c.garment === b.id);
    if (!opts.length) return "";
    return `<li><label for="br-${b.id}">${esc(maps.garments.get(b.id).name)}</label><select id="br-${b.id}" data-brand="${b.id}"><option value="">브랜드 모름, 일반 규칙으로</option>${opts.map((o) => `<option value="${o.id}"${b.brand === o.id ? " selected" : ""}>${esc(o.brand)} ${esc(o.product.replace(/\s*\(.*$/, "").slice(0, 26))}</option>`).join("")}</select></li>`;
  }).join("");
  $("#brands").innerHTML = rows || `<li class="none">이 바구니에는 공식 안내를 따로 읽어 둔 옷이 없습니다.</li>`;
}

/** 옷 고르는 칸에서 대야까지 날아오는 출발점을 무대 좌표로 바꾼다. */
function flightFrom(id) {
  const fl = $(`#rack .g[data-g="${id}"] .flat`), svg = $(".stage__svg");
  if (!fl || !svg.getScreenCTM) return null;
  const r = fl.getBoundingClientRect(), m = svg.getScreenCTM();
  if (!m) return null;
  const p = new DOMPoint(r.left, r.top).matrixTransform(m.inverse());
  return { key: id, transform: `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) rotate(0deg) scale(${(r.width / m.a / 120).toFixed(3)})` };
}

/* ---------- 바구니 조작 ---------- */
const waiting = [];  // 목록이 오기 전에 누른 옷
function change(id, delta) {
  if (!maps) { waiting.push([id, delta]); if (!document.body.classList.contains("no-data")) notice("#net", "목록을 받는 중입니다. 누른 옷은 받는 대로 담깁니다."); return; }
  const i = state.basket.findIndex((b) => b.id === id);
  if (i < 0 && delta > 0) state.basket.push({ id, qty: 1, brand: null });
  else if (i >= 0) { const n = Math.min(9, state.basket[i].qty + delta); if (n < 1) state.basket.splice(i, 1); else state.basket[i].qty = n; }
  render({ from: delta > 0 && i < 0 ? flightFrom(id) : null });
}
$("#rack")?.addEventListener("click", (e) => {
  const add = e.target.closest("[data-add]"), sub = e.target.closest("[data-sub]");
  if (add) change(add.dataset.add, 1);
  else if (sub) { change(sub.dataset.sub, -1); if (sub.hidden) $(".g__add", sub.parentElement).focus(); }
});
// 대야와 빨랫줄의 옷을 누르면 하나 뺀다. 같은 일을 글쇠로는 아래 옷 단추의 빼기로 한다.
$("#stage-inner")?.addEventListener("click", (e) => { const el = e.target.closest(".pc, .tagg"); if (el) change(el.dataset.key || el.dataset.for, -1); });
$("#brands")?.addEventListener("change", (e) => {
  const id = e.target.dataset.brand; if (!id || !maps) return;
  const b = state.basket.find((x) => x.id === id); if (b) { b.brand = e.target.value || null; render(); }
});
$("#empty")?.addEventListener("click", () => { if (maps) { state.basket = []; render(); } });
$("#reset")?.addEventListener("click", () => { if (maps) { state.basket = boot.basket.map((b) => ({ ...b })); state.detergent = boot.detergent; state.softener = null; state.compact = false; $("#compact").checked = false; notice("#memo", ""); $(".gap").hidden = false; render(); } });
$("#compact")?.addEventListener("change", (e) => { state.compact = e.target.checked; render(); });

/* ---------- 세제, 유연제 고르기 ---------- */
const picker = $("#picker");
let pickKind = "detergent", opener = null;
const norm = (s) => String(s || "").toLowerCase().replace(/\s+/g, "");
function labelLine(p) {
  if (p.kind !== "softener") return labelSays(p);
  if (p.label?.status === "not_found") return "뒷면 문구를 아직 확인하지 못했습니다.";
  return p.label?.quote ? `뒷면: ${p.label.quote}` : "뒷면에 옷감을 가리는 말이 없습니다.";
}
const seeAt = (row) => `<a class="popt__g src" href="https://www.genrank.com/ko-kr/${row.entitySlug ? `e/${row.entitySlug}` : `q/${row.questions[0]}`}" rel="noopener" target="_blank">GenRank.com에서 보기</a>`;
function option(p, row, cur) {
  const meta = row ? (row.latest ? `이번 주 답 ${row.latest}개` : `4주간 답 ${row.mentions}개`) : "";
  return `<li><button type="button" class="popt" data-pick="${p.id}" aria-pressed="${cur === p.id}"><span class="popt__n">${esc(p.name)}</span><span class="popt__m">${meta}</span><span class="popt__s">${esc(labelLine(p))}</span></button>${row ? seeAt(row) : ""}</li>`;
}
function drawPicker() {
  const q = norm($("#picker-q").value), kind = pickKind, cur = kind === "detergent" ? state.detergent : state.softener;
  const rows = kind === "detergent" ? maps.dets : maps.softs;
  const all = app.products.filter((p) => p.kind === kind && (!q || norm([p.name, p.maker, ...(p.aliases || [])].join(" ")).includes(q)));
  const by = (f) => all.filter(f).sort((a, b) => (rows.get(b.id)?.latest || 0) - (rows.get(a.id)?.latest || 0) || (rows.get(b.id)?.mentions || 0) - (rows.get(a.id)?.mentions || 0));
  const week = by((p) => rows.get(p.id)?.latest > 0), month = by((p) => rows.has(p.id) && !rows.get(p.id).latest), rest = by((p) => !rows.has(p.id));
  const group = (title, note, list) => list.length ? `<h3>${title}<small>${note}</small></h3><ul>${list.map((p) => option(p, rows.get(p.id), cur)).join("")}</ul>` : "";
  let html = "";
  if (kind === "softener" && !q) html += `<ul><li><button type="button" class="popt" data-pick="" aria-pressed="${!cur}"><span class="popt__n">유연제 넣지 않음</span><span class="popt__m"></span><span class="popt__s">유연제 칸을 비워 둡니다.</span></button></li></ul>`;
  if (!rows.size) html += `<p class="notice">이번에는 이 질문의 AI 답을 받지 못했습니다. 뒷면을 찾아본 제품만 보여 드립니다.</p>`;
  html += group(`이번 주 AI 답에 나온 ${kind === "detergent" ? "세제" : "유연제"}`, `${weekText(app.meta.week)}${app.meta.sample ? ", 견본 데이터" : ", 출처 GenRank.com"}. 답에 많이 나온 순서이고 품질 순위가 아닙니다.`, week);
  html += group("지난 3주 답에 나온 이름", "이번 주 답에는 없었습니다.", month);
  html += group("그 밖에 뒷면을 찾아본 제품", "AI 답에는 나오지 않았습니다.", rest);
  if (!all.length) html += `<p class="notice">"${esc($("#picker-q").value)}"에 맞는 이름이 없습니다.${kind === "detergent" ? " 아래에서 뒷면을 직접 읽어 주세요." : ""}</p>`;
  if (kind === "detergent") html += `<div class="own"><h3>목록에 없어요, 뒷면을 직접 읽을게요</h3><p class="fine">세제 통 뒷면의 "사용상 주의사항"이나 "사용할 수 없는 것" 칸을 보고 하나를 고르세요.</p><ul>${OWN_CHOICES.map(([id, t, s]) => `<li><button type="button" class="popt" data-pick="${id}" aria-pressed="${cur === id}"><span class="popt__n">${esc(t)}</span><span class="popt__m"></span><span class="popt__s">${esc(s)}</span></button></li>`).join("")}</ul></div>`;
  $("#picker-list").innerHTML = html;
}
function openPicker(kind, from) {
  if (!picker?.showModal) return;
  pickKind = kind; opener = from;
  say($("#picker-h"), kind === "detergent" ? "우리 집 세제" : "우리 집 유연제");
  $("#picker-q").value = "";
  if (maps) drawPicker(); else $("#picker-list").innerHTML = `<p class="notice">목록을 받는 중입니다. 오는 대로 여기에 나옵니다.</p>`;
  picker.showModal();
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-open]"); if (b) openPicker(b.dataset.open, b); });
// 찾는 말이 있으면 브라우저가 Esc를 지우기로 쓰므로 직접 닫는다
$("#picker-q")?.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); picker.close(); } });
$("#picker-q")?.addEventListener("input", () => maps && drawPicker());
$("#picker-list")?.addEventListener("click", (e) => {
  const b = e.target.closest("[data-pick]"); if (!b || !maps) return;
  if (pickKind === "detergent") state.detergent = b.dataset.pick || null; else state.softener = b.dataset.pick || null;
  picker.close(); render();
});
picker?.addEventListener("close", () => opener?.focus());

/* ---------- 쪽지 그림 ---------- */
function wrapText(c, text, max) {
  const out = []; let line = "";
  for (const word of String(text).split(" ")) {
    const t = line ? line + " " + word : word;
    if (c.measureText(t).width > max && line) { out.push(line); line = word; } else line = t;
  }
  if (line) out.push(line);
  return out;
}
async function drawNote() {
  const det = productOf(state.detergent);
  const [head, ...rows] = loadsText(result, det);
  const W = 1080, P = 72, F = '"IBM Plex Sans KR", sans-serif';
  const row = maps.dets.get(state.detergent), md = /^\d{4}-(\d{2})-(\d{2})/.exec(app.meta.week || "");
  const foot = [...(row ? [toldText(row)] : []), `${app.meta.sample ? "견본 데이터, 실제 값의 출처는 GenRank.com" : "AI 답 출처 GenRank.com"}${md ? `, ${Number(md[1])}월 ${Number(md[2])}일 주` : ""}`, "근거는 세제 뒷면과 옷 라벨. 옷 무게와 시간은 추정입니다."];
  const all = [head, ...foot, det?.name, ...rows.flatMap((r) => [r.when, r.title, r.items, r.line])].join(" ");
  try { await Promise.all([document.fonts.load(`700 40px ${F}`, all), document.fonts.load(`400 40px ${F}`, all)]); } catch { /* 글꼴을 못 받아도 그린다 */ }
  const cv = document.createElement("canvas"), c = cv.getContext("2d");
  const plan = (draw) => {
    let y = 150;
    c.font = `700 34px ${F}`; if (draw) c.fillText("울 빼고  세탁기 문에 붙이는 쪽지", P, y); y += 70;
    c.font = `700 68px ${F}`; for (const l of wrapText(c, head, W - P * 2)) { if (draw) c.fillText(l, P, y + 50); y += 88; }
    y += 14; c.font = `400 34px ${F}`; for (const l of wrapText(c, `세제: ${det ? det.name : "고르지 않음"}`, W - P * 2)) { if (draw) c.fillText(l, P, y + 30); y += 48; }
    y += 26;
    for (const r of rows) {
      if (draw) { c.fillRect(P, y, W - P * 2, 3); }
      y += 34; c.font = `700 30px ${F}`;
      const tw = c.measureText(r.when).width + 32;
      if (draw) { c.fillRect(P, y, tw, 50); c.fillStyle = "#fff"; c.fillText(r.when, P + 16, y + 36); c.fillStyle = "#000"; }
      c.font = `700 46px ${F}`; if (draw) c.fillText(r.title, P + tw + 22, y + 40); y += 84;
      c.font = `700 36px ${F}`; for (const l of wrapText(c, r.items, W - P * 2)) { if (draw) c.fillText(l, P, y + 30); y += 50; }
      c.font = `400 34px ${F}`; for (const l of wrapText(c, r.line, W - P * 2)) { if (draw) c.fillText(l, P, y + 30); y += 48; }
      y += 26;
    }
    if (draw) c.fillRect(P, y, W - P * 2, 3);
    y += 54; c.font = `400 26px ${F}`; for (const l of foot) { for (const w of wrapText(c, l, W - P * 2)) { if (draw) c.fillText(w, P, y); y += 40; } } y += 50;
    return y;
  };
  const H = plan(false);
  cv.width = W; cv.height = H;
  c.fillStyle = "#fdfdfc"; c.fillRect(0, 0, W, H);
  c.strokeStyle = "rgba(0,0,0,.035)"; c.lineWidth = 2; for (let y = 0; y < H; y += 6) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  c.strokeStyle = "#000"; c.lineWidth = 4; c.setLineDash([16, 12]); c.beginPath(); c.moveTo(0, 54); c.lineTo(W, 54); c.moveTo(0, H - 40); c.lineTo(W, H - 40); c.stroke(); c.setLineDash([]);
  c.fillStyle = "#000"; c.textBaseline = "alphabetic";
  plan(true);
  return new Promise((ok) => cv.toBlob(ok, "image/png"));
}
function download(blob, name) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function saveNote(msg) {
  if (!result) return say(msg, "목록을 받은 뒤에 저장할 수 있습니다.");
  if (!result.loads.length) return say(msg, "바구니가 비어 있어 쪽지에 적을 것이 없습니다.");
  say(msg, "쪽지를 그리는 중입니다.");
  try { const blob = await drawNote(); if (!blob) throw 0; download(blob, "울빼고-쪽지.png"); say(msg, "쪽지 그림을 저장했습니다."); }
  catch { say(msg, "그림을 만들지 못했습니다. 화면을 갈무리해 주세요."); }
}

/* ---------- 보내기 ---------- */
const shareUrl = () => `${location.origin}${boot.base}/?${encodeBasket({ garments: state.basket, detergent: state.detergent, softener: state.softener, compact: state.compact })}`;
async function shareBasket(msg) {
  const url = shareUrl(), row = maps?.dets.get(state.detergent);
  const text = result ? `${result.headline}${row ? ` 세제는 ${row.name}. ${toldText(row)} (${app.meta.sample ? "견본 데이터" : "출처 GenRank.com"})` : ""}` : "빨래 나누기";
  const box = $("#share-url"); box.hidden = true;
  if (navigator.share) {
    try { await navigator.share({ title: "울 빼고", text, url }); say(msg, "보냈습니다."); return; }
    catch (e) { if (e?.name === "AbortError") return say(msg, "보내기를 그만두었습니다."); }
  }
  try { await navigator.clipboard.writeText(url); say(msg, "바구니 주소를 복사했습니다. 메신저에 붙여 넣으세요."); }
  catch { box.hidden = false; box.value = url; box.focus(); box.select(); say(msg, "이 브라우저에는 공유와 복사 기능이 없습니다. 아래 주소를 직접 복사하세요."); }
}

/* ---------- 꺼낼 시간 알림 ---------- */
function syncMinutes(first) {
  if (first && result) { const l = result.loads.find((x) => x.now); if (l?.minutes) minutes = l.minutes; }
  say($("#min-out"), `${minutes}분`); say($("#quick-min"), `${minutes}분`);
  for (const b of $$("[data-min]")) b.setAttribute("aria-pressed", String(Number(b.dataset.min) === minutes));
}
document.addEventListener("click", (e) => {
  const m = e.target.closest("[data-min]"), s = e.target.closest("[data-step]");
  if (m) minutes = Number(m.dataset.min); else if (s) minutes = Math.max(5, Math.min(240, minutes + Number(s.dataset.step))); else return;
  syncMinutes(false);
});
function savePickup(msg) {
  if (!result?.loads.some((x) => x.now)) return say(msg, "세탁기로 돌릴 통이 없습니다.");
  const l = result?.loads.find((x) => x.now);
  const ics = pickupIcs({ minutes, title: `세탁기에서 빨래 꺼내기${l ? ` (${l.title})` : ""}` });
  download(new Blob([ics], { type: "text/calendar;charset=utf-8" }), "꺼낼-시간.ics");
  const at = new Date(Date.now() + minutes * 60000);
  say(msg, `${at.getHours()}시 ${String(at.getMinutes()).padStart(2, "0")}분 알림 파일을 받았습니다. 파일을 열어 달력에 넣으세요.`);
}
$("#ics")?.addEventListener("click", () => savePickup($("#ics-msg")));
$("#reason")?.addEventListener("click", (e) => { const b = e.target.closest("[data-own]"); if (b && maps) { state.detergent = b.dataset.own; render(); $("#headline").scrollIntoView({ block: "nearest" }); } });
const QUICK = { note: saveNote, share: shareBasket, ics: savePickup };
document.addEventListener("click", (e) => { const b = e.target.closest("[data-quick]"); if (b) QUICK[b.dataset.quick]($("#quick-msg")); });

/* ---------- 라벨 돋보기 ---------- */
const loupe = $("#loupe"), video = $("#loupe-video"), img = $("#loupe-img"), view = $("#loupe-view");
let stream = null;
const stopCam = () => { stream?.getTracks().forEach((t) => t.stop()); stream = null; if (video) video.srcObject = null; };
async function startCam() {
  notice("#loupe-msg", "");
  img.hidden = true; video.hidden = false;
  if (!navigator.mediaDevices?.getUserMedia) return notice("#loupe-msg", "이 브라우저에서는 카메라를 바로 쓸 수 없습니다. \"사진으로 보기\"로 라벨 사진을 찍어 올리면 같은 방법으로 키워 봅니다.");
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 } }, audio: false });
    video.srcObject = stream; await video.play();
  } catch (e) {
    video.hidden = true;
    notice("#loupe-msg", e?.name === "NotAllowedError" || e?.name === "SecurityError"
      ? "카메라 사용이 거부되었습니다. 브라우저 주소창의 사이트 설정에서 카메라를 허용한 뒤 다시 열거나, \"사진으로 보기\"로 라벨 사진을 올리세요."
      : "카메라를 찾지 못했습니다. \"사진으로 보기\"로 라벨 사진을 올리세요.");
  }
}
$("#loupe-open")?.addEventListener("click", () => { if (!loupe?.showModal) return; loupe.showModal(); view.style.setProperty("--zoom", $("#loupe-zoom").value); startCam(); });
loupe?.addEventListener("close", () => { stopCam(); $("#loupe-open")?.focus(); });
$("#loupe-zoom")?.addEventListener("input", (e) => view.style.setProperty("--zoom", e.target.value));
$("#loupe-hc")?.addEventListener("change", (e) => view.classList.toggle("is-hc", e.target.checked));
$("#loupe-freeze")?.addEventListener("click", (e) => {
  if (video.hidden || !stream) return;
  const on = e.currentTarget.getAttribute("aria-pressed") !== "true";
  e.currentTarget.setAttribute("aria-pressed", String(on)); say(e.currentTarget, on ? "다시 움직이기" : "화면 멈추기");
  if (on) video.pause(); else video.play();
});
$("#loupe-file")?.addEventListener("change", (e) => {
  const f = e.target.files?.[0]; if (!f) return;
  stopCam(); video.hidden = true; img.hidden = false; img.src = URL.createObjectURL(f);
  notice("#loupe-msg", "올린 사진을 보여 드립니다. 사진은 이 기기 안에만 있습니다.");
});

/* ---------- AI 답 벽 ---------- */
$("#answers")?.addEventListener("click", (e) => {
  const b = e.target.closest(".wl[data-q]"); if (!b) return;
  for (const x of $$('.wl[aria-pressed="true"]')) x.removeAttribute("aria-pressed");
  b.setAttribute("aria-pressed", "true");
  const d = b.dataset, on = b.classList.contains("wl--on");
  $("#wall-detail").innerHTML = `<div class="wd"><b>${esc(d.model)}, ${weekText(d.week)}</b><span>질문: "${esc(d.qt)}"</span>
<q>${on ? (d.quote ? `<mark>${esc(d.quote)}</mark>` : "울이나 중성세제를 말했습니다.") : "울, 실크, 중성세제 이야기 없이 세제 이름만 불렀습니다."}</q>
<span>이 답이 부른 이름: ${esc(d.names || "없음")}</span><br>
<a href="https://www.genrank.com/ko-kr/q/${esc(d.q)}" rel="noopener" target="_blank">${boot.sample ? "GenRank.com의 이 질문 쪽 (지금 화면은 견본 데이터)" : "출처 GenRank.com, 이 질문 쪽"}</a><a href="${boot.base}/ask/${esc(d.q)}/">같은 질문의 답 모두 보기</a></div>`;
});

if (boot.data) load();
