import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { sortBasket, matchDetergent, matchSoftener, encodeBasket, decodeBasket, pickupIcs, headline } from "../src/engine.mjs";
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url)));
const G = new Map(read("garments.json").map((g) => [g.id, g])), D = new Map(read("labels-detergent.json").map((d) => [d.id, d])), B = new Map(read("brand-care.json").map((b) => [b.id, b]));
const basket = (ids, det, extra = {}) => sortBasket({ garments: ids.map(([id, qty = 1, brand]) => ({ garment: G.get(id), qty, brand: B.get(brand) })), detergent: D.get(det), ...extra });

test("세제 뒷면이 울을 금지하면 니트를 빼고 그 문구를 근거로 보여 준다", () => {
  const m = matchDetergent(G.get("knit"), D.get("beat-lavender-clean-capsule"));
  assert.equal(m.status, "stop"); assert.equal(m.side, "both");
  assert.ok(m.quotes[0].text.includes("모(울)")); assert.ok(m.quotes[0].source.url.startsWith("https://"));
});
test("뒷면에 말이 없어도 니트는 빼고, 말이 없었다고 표시한다", () => {
  const m = matchDetergent(G.get("knit"), D.get("kirkland-ultra-clean-pacs"));
  assert.equal(m.status, "stop"); assert.equal(m.side, "garment"); assert.equal(m.silent, true);
});
test("중성이라고 적힌 세제라도 단백질 분해 효소가 있으면 니트를 빼고 효소 근거를 댄다", () => {
  const m = matchDetergent(G.get("knit"), D.get("salimbaekseo-capsule"));
  assert.equal(m.status, "stop"); assert.match(m.reason, /중성이라고 적혀 있지만/); assert.match(m.quotes[0].text, /protease|효소/);
});
test("울 전용 세제는 니트를 막지 않는다", () => assert.equal(matchDetergent(G.get("knit"), D.get("aekyung-wool-shampoo")).status, "ok"));
test("울코트는 세제와 상관없이 세탁소로 간다", () => { const r = basket([["coat"]], "aekyung-wool-shampoo"); assert.equal(r.loads[0].id, "shop"); assert.equal(r.runs, 0); });
test("효소 세제를 금지한 브랜드 안내는 중성 효소 세제도 막는다", () => {
  const plain = matchDetergent(G.get("leggings"), D.get("purply-liquid"));
  assert.equal(plain.status, "ok");
  const andar = basket([["leggings", 1, "andar-airwarm"]], "purply-liquid").loads[0].items[0].match;
  assert.equal(andar.status, "stop"); assert.match(andar.quotes[0].text, /강력효소/);
});
test("뒷면을 확인하지 못한 세제는 된다고 말하지 않는다", () => assert.equal(matchDetergent(G.get("towel"), D.get("gel-punch")).status, "check"));
test("수건과 기능성 옷에는 유연제를 넣지 않는다", () => { for (const id of ["towel", "leggings", "shell"]) assert.equal(matchSoftener(G.get(id), { id: "x" }).status, "stop"); });
test("기본 바구니는 두 번 돌리고 니트와 레깅스를 뺀다", () => {
  const r = basket([["knit"], ["towel", 4], ["leggings"], ["jeans"]], "kirkland-ultra-clean-pacs");
  assert.equal(r.headline, "니트, 레깅스는 빼고, 두 번 돌리세요."); assert.equal(r.runs, 2);
});
test("물 온도는 같은 통에서 가장 낮은 옷을 따른다", () => { const r = basket([["sweat"], ["jeans"]], "beat-powder"); assert.equal(r.loads.find((l) => l.id === "color").maxTemp, 30); });
test("빈 바구니", () => assert.equal(headline([], 0, []), "바구니가 비었습니다."));
test("공유 주소는 그대로 되돌아오고, 모르는 값은 버린다", () => {
  const b = { garments: [{ id: "knit", qty: 1, brand: "uniqlo-merino" }, { id: "towel", qty: 4, brand: null }], detergent: "persil-disc", softener: null, compact: true };
  const valid = { garments: new Set(G.keys()), brands: new Set(B.keys()), products: new Set(D.keys()) };
  assert.deepEqual(decodeBasket("?" + encodeBasket(b), valid), b);
  assert.deepEqual(decodeBasket("?b=<script>,knit*99,none&d=../x", valid), { garments: [{ id: "knit", qty: 9, brand: null }], detergent: null, softener: null, compact: false });
});
test("알림 파일은 UTC로 적는다", () => { const s = pickupIcs({ minutes: 70, title: "빨래 꺼내기", now: new Date("2026-12-27T14:00:00Z") }); assert.match(s, /DTSTART:20261227T151000Z/); assert.ok(s.endsWith("\r\n")); });
test("옷 16가지 x 세제 전부: 멈추라고 할 때는 이유가 있고, 인용에는 원문 주소가 있다", () => {
  for (const g of G.values()) for (const d of D.values()) { const m = matchDetergent(g, d); assert.ok(m.reason, `${g.id} ${d.id}`); for (const q of m.quotes) assert.ok(q.text && q.source?.url, `${g.id} ${d.id}`); if (m.status === "stop") assert.ok(m.quotes.length, `근거 없음 ${g.id} ${d.id}`); }
});
