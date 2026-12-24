import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { sortBasket, matchDetergent, matchSoftener, encodeBasket, decodeBasket, pickupIcs, headline } from "../src/engine.mjs";
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url)));
const G = new Map(read("garments.json").map((g) => [g.id, g])), D = new Map(read("labels-detergent.json").map((d) => [d.id, d])), B = new Map(read("brand-care.json").map((b) => [b.id, b]));
const basket = (ids, det, extra = {}) => sortBasket({ garments: ids.map(([id, qty = 1, brand]) => ({ garment: G.get(id), qty, brand: B.get(brand) || null })), detergent: D.get(det), ...extra });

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
  assert.equal(m.status, "stop"); assert.match(m.reason, /중성이라고 적혀 있지만/); assert.match(m.quotes[0].text, /protease|enzyme|효소/);
  const uniqlo = basket([["knit", 1, "uniqlo-merino"]], "bluewash-capsule").loads[0].items[0].match;
  assert.match(uniqlo.quotes[0].text, /protease|enzyme|효소/, "브랜드를 골라도 근거는 효소 이야기여야 한다");
});
test("효소가 없는 중성세제는 안 된다고 하지 않고 확인하라고 한다", () => assert.equal(matchDetergent(G.get("knit"), D.get("vieuka-perfect-deep-clean")).status, "stop") || assert.equal(matchDetergent(G.get("knit"), D.get("actz-perfect-deepclean-capsule")).status, "check"));
test("뒷면을 읽지 못한 울 세제는 된다고 하지 않는다", () => { for (const id of ["beat-wool", "persil-wool", "frosch-wool"]) assert.notEqual(matchDetergent(G.get("knit"), D.get(id)).status, "ok", id); });
test("실크만 막은 뒷면은 실크에서만 세제 쪽 금지로 나온다", () => {
  assert.equal(matchDetergent(G.get("silk"), D.get("actz-perfect-liquid")).side, "both");
  assert.equal(matchDetergent(G.get("knit"), D.get("actz-perfect-liquid")).side, "garment");
});
test("울·섬세 코스를 막은 캡슐은 약한 코스 통에 넣지 않는다", () => { const r = basket([["leggings", 3]], "tech-supercaps-hyanggimax"); assert.equal(r.loads[0].slot, "apart"); assert.match(r.loads[0].items[0].match.quotes[0].text, /코스/); });
test("브랜드가 막은 세제 형태를 따른다", () => {
  assert.equal(basket([["shell", 1, "gore-tex-outerwear"]], "beat-powder").loads[0].items[0].match.status, "stop");
  assert.equal(basket([["down", 1, "montbell-down"]], "aekyung-wool-shampoo").loads[0].items[0].match.status, "stop");
});
test("솜털 옷에는 단백질 분해 효소 세제를 쓰지 않는다", () => assert.equal(matchDetergent(G.get("puffer"), D.get("bluewash-capsule")).status, "stop"));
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
test("기본 바구니: 니트와 레깅스를 빼고 수건과 맨투맨을 한 번에 돌린다", () => {
  const r = basket([["knit"], ["towel", 4], ["leggings"], ["sweat"]], "kirkland-ultra-clean-pacs");
  assert.equal(r.headline, "니트, 레깅스는 빼고, 이 세제로 한 번 돌리세요."); assert.equal(r.runs, 1); assert.equal(r.loads[0].title, "면 빨래 통");
});
test("큰 글씨와 통 목록이 어긋나지 않는다", () => {
  assert.equal(basket([["down"]], "persil-disc").headline, "경량패딩은 중성세제로 따로 빠세요.");
  assert.equal(basket([["knit"], ["towel", 4], ["leggings"], ["sweat"]], "aekyung-wool-shampoo").headline, "니트는 손으로, 레깅스는 모아 두고, 이 세제로 한 번 돌리세요.");
  assert.equal(basket([["knit"]], "aekyung-wool-shampoo").headline, "니트는 이 세제로 손세탁하세요.");
  assert.equal(basket([["knit"]], "persil-disc").headline, "니트는 울 전용 중성세제로 손세탁하세요.");
  assert.equal(basket([["coat"]], "persil-disc").headline, "세탁기에 넣지 말고 세탁소에 맡기세요.");
  assert.equal(basket([["towel", 4]], "persil-disc").headline, "빼야 할 옷은 없습니다. 한 번에 돌리세요.");
  assert.match(basket([["towel", 4]], "gel-punch").headline, /^뒷면을 확인하고/);
  for (const d of D.keys()) { const r = basket([...G.keys()].map((id) => [id]), d); assert.equal(r.loads.filter((l) => l.slot === "run").length, r.runs); for (const l of r.loads) if (l.slot === "run") assert.ok(l.items.every((i) => i.match.status !== "stop" && i.match.status !== "shop"), `${d} ${l.id}`); }
});
test("흰옷과 청바지는 섞지 않고, 통 줄이기를 켜도 흰옷은 따로다", () => {
  for (const compact of [false, true]) { const r = basket([["shirt"], ["jeans"], ["towel", 2], ["sweat"]], "persil-disc", { compact }); const w = r.loads.find((l) => l.items.some((i) => i.garment.id === "shirt")); assert.ok(!w.items.some((i) => ["jeans", "sweat"].includes(i.garment.id))); }
  assert.equal(basket([["jeans"], ["towel", 2], ["sweat"]], "persil-disc", { compact: true }).runs, 1);
});
test("말리는 법이 다르면 옷마다 따로 적는다", () => { const l = basket([["puffer"], ["down"]], "aekyung-wool-shampoo").loads[0]; assert.match(l.dry, /경량패딩: .*헤비 패딩: |헤비 패딩: .*경량패딩: /); });
test("물 온도는 같은 통에서 가장 낮은 옷을 따른다", () => { const r = basket([["sweat"], ["jeans"]], "beat-powder", { compact: true }); assert.equal(r.loads.find((l) => l.id === "dark" || l.id === "light").maxTemp, 30); });
test("빈 바구니", () => assert.equal(headline([]), "바구니가 비었습니다."));
test("공유 주소는 그대로 되돌아오고, 모르는 값은 버린다", () => {
  const b = { garments: [{ id: "knit", qty: 1, brand: "uniqlo-merino" }, { id: "towel", qty: 4, brand: null }], detergent: "persil-disc", softener: null, compact: true };
  const valid = { garments: new Set(G.keys()), brands: new Map([...B.values()].map((b) => [b.id, b.garment])), detergents: new Set(D.keys()), softeners: new Set(["downy-mystique"]) };
  assert.deepEqual(decodeBasket("?" + encodeBasket(b), valid), b);
  assert.deepEqual(decodeBasket("?b=<script>,knit*99,none&d=../x", valid), { garments: [{ id: "knit", qty: 9, brand: null }], detergent: null, softener: null, compact: false });
  assert.deepEqual(decodeBasket("?b=towel@andar-airwarm,knit,knit&d=downy-mystique&s=persil-disc", valid), { garments: [{ id: "towel", qty: 1, brand: null }, { id: "knit", qty: 1, brand: null }], detergent: null, softener: null, compact: false });
});
test("알림 파일은 UTC로 적는다", () => { const s = pickupIcs({ minutes: 70, title: "빨래 꺼내기", now: new Date("2026-12-27T14:00:00Z") }); assert.match(s, /DTSTART:20261227T151000Z/); assert.ok(s.endsWith("\r\n")); });
test("옷 16가지 x 세제 전부: 멈추라고 할 때는 이유가 있고, 인용에는 원문 주소가 있다", () => {
  for (const g of G.values()) for (const d of D.values()) { const m = matchDetergent(g, d); assert.ok(m.reason, `${g.id} ${d.id}`); for (const q of m.quotes) assert.ok(q.text && q.source?.url, `${g.id} ${d.id}`); if (m.status === "stop") assert.ok(m.quotes.length, `근거 없음 ${g.id} ${d.id}`); }
});

test("브랜드가 세탁기 약한 코스를 허락한 니트는 손세탁이라고 하지 않는다", () => {
  const cos = B.get("cos-wool"), knit = G.get("knit"), d = D.get("persil-disc");
  const r = sortBasket({ garments: [{ garment: knit, qty: 1, brand: cos }, { garment: G.get("towel"), qty: 4 }], detergent: d });
  const wool = r.loads.find((l) => l.id === "wool");
  assert.equal(wool.slot, "apart"); assert.match(wool.method, /울·섬세 코스/);
  assert.equal(r.headline, "니트는 빼고, 이 세제로 한 번 돌리세요.");
  assert.equal(sortBasket({ garments: [{ garment: knit, qty: 1 }], detergent: d }).loads[0].slot, "hand");
});
