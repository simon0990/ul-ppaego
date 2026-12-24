import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { matchDetergent, encodeBasket, decodeBasket } from "../src/engine.mjs"; import { answer, josa } from "../src/client/answer.js"; import { OWN } from "../src/client/render.js";
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url)));
const G = new Map(read("garments.json").map((g) => [g.id, g])), D = new Map([...read("labels-detergent.json"), ...Object.values(OWN)].map((d) => [d.id, d]));
const match = (g, d) => matchDetergent(G.get(g), D.get(d));
const ask = (ids, d) => answer(ids.map((id) => ({ garment: G.get(id), match: match(id, d) })), D.get(d));
const title = (ids, d) => ask(ids, d).title.join(" ");

test("세제 뒷면이 울을 금지하면 니트를 빼고 그 문구를 근거로 보여 준다", () => {
  const m = match("knit", "beat-lavender-clean-capsule");
  assert.equal(m.status, "stop"); assert.equal(m.side, "both"); assert.ok(m.quotes[0].text.includes("모(울)")); assert.ok(m.quotes[0].source.url.startsWith("https://"));
});
test("뒷면에 울 얘기가 없어도 중성이라는 말이 없으면 니트를 빼고, 옷 쪽 까닭을 댄다", () => { const m = match("knit", "kirkland-ultra-clean-pacs"); assert.equal(m.status, "stop"); assert.equal(m.side, "garment"); });
test("중성이라고 적힌 세제라도 단백질 분해 효소가 있으면 니트를 뺀다", () => { const m = match("knit", "salimbaekseo-capsule"); assert.equal(m.status, "stop"); assert.match(m.reason, /효소/); assert.match(m.quotes[0].text, /protease|enzyme|효소/); });
test("효소가 없는 중성세제는 안 된다고 하지 않고 통을 보라고 한다", () => assert.equal(match("knit", "actz-perfect-deepclean-capsule").status, "check"));
test("뒷면을 못 읽은 울 세제는 된다고 하지 않는다", () => { for (const id of ["beat-wool", "persil-wool", "frosch-wool"]) assert.notEqual(match("knit", id).status, "ok", id); });
test("실크만 막은 뒷면은 실크에서만 세제 쪽 금지로 나온다", () => { assert.equal(match("silk", "actz-perfect-liquid").side, "both"); assert.equal(match("knit", "actz-perfect-liquid").side, "garment"); });
test("솜털 옷에는 단백질 분해 효소 세제를 쓰지 않는다", () => assert.equal(match("puffer", "bluewash-capsule").status, "stop"));
test("물세탁하는 울에 써도 된다고 적은 세제는 그 말을 까닭으로 댄다", () => { const m = match("knit", "tech-indoor-dry-liquid"); assert.equal(m.status, "ok"); assert.match(m.reason, /써도 된다고 적혀/); });
test("울 전용 세제는 니트를 막지 않는다", () => assert.equal(match("knit", "aekyung-wool-shampoo").status, "ok"));
test("뒷면을 못 읽은 세제는 된다고 말하지 않는다", () => { assert.equal(match("towel", "gel-punch").status, "check"); assert.equal(title(["towel"], "gel-punch"), "돌려도 될 것 같아요"); assert.match(ask(["towel"], "gel-punch").why, /못 읽었어요/); });

test("한마디 답", () => {
  assert.equal(title(["knit", "sweat", "sportstee"], "persil-disc"), "울 니트만 빼고 돌리세요");
  assert.equal(ask(["knit", "sweat"], "persil-disc").why, "퍼실 디스크 뒷면에 울에는 쓰지 말라고 적혀 있어요.");
  assert.equal(title(["knit", "leggings", "towel"], "persil-disc"), "울 니트랑 레깅스만 빼고 돌리세요");
  assert.equal(title(["knit", "leggings", "silk", "towel"], "persil-disc"), "분홍색 세 벌만 빼고 돌리세요");
  assert.equal(title(["towel", "sweat"], "persil-disc"), "다 같이 돌려도 돼요");
  assert.equal(title(["towel"], "persil-disc"), "네, 돌려도 돼요");
  assert.equal(title(["knit"], "persil-disc"), "이 세제로는 빨지 마세요");
  assert.equal(title(["knit"], "aekyung-wool-shampoo"), "울 니트는 손으로 빠세요");
  assert.equal(title(["coat"], "aekyung-wool-shampoo"), "코트는 세탁소로 보내세요");
  assert.equal(title(["knit", "coat"], "persil-disc"), "다 따로 빨아야 해요");
  assert.equal(title([], "persil-disc"), "빨 옷을 눌러 보세요");
});
test("청바지와 속옷은 다른 옷이랑 있을 때만 따로 뺀다", () => { for (const id of ["jeans", "underwear"]) { assert.equal(ask([id, "sweat"], "persil-disc").out[0].garment.id, id); assert.equal(ask([id], "persil-disc").out.length, 0); } });
test("다 같이 돌릴 때는 가장 약한 옷에 맞춘 온도와 코스를 말한다", () => { assert.match(ask(["towel", "sweat"], "persil-disc").why, /40도 아래, 평소/); assert.match(ask(["towel", "fleece"], "persil-disc").why, /30도 아래, 약한/); });
test("통 뒷면을 보고 직접 고른 세제도 답한다", () => { assert.match(ask(["knit", "towel"], "own-ban").why, /^우리 집 세제 뒷면에 울에는/); assert.equal(title(["knit", "towel"], "own-neutral"), "울 니트만 빼고 돌리세요"); assert.equal(title(["towel"], "own-unknown"), "돌려도 될 것 같아요"); });
test("조사", () => { assert.equal(josa("수건", "은", "는"), "수건은"); assert.equal(josa("코트", "은", "는"), "코트는"); });

test("옷 16가지 x 세제 전부: 까닭이 있고, 인용에는 원문 주소가 있고, 빼라고 한 옷을 돌리라고 하지 않는다", () => {
  for (const g of G.values()) for (const d of D.values()) {
    const m = matchDetergent(g, d); assert.ok(/요\.$/.test(m.reason), `${g.id} ${d.id}: ${m.reason}`);
    if (!d.own) for (const q of m.quotes) assert.ok(q.text && q.source?.url, `${g.id} ${d.id}`);
    if (m.status === "stop" && !d.own) assert.ok(m.quotes.length, `근거 없음 ${g.id} ${d.id}`);
  }
  for (const d of D.keys()) { const a = ask([...G.keys()], d), out = new Set(a.out.map((i) => i.garment.id)); for (const g of G.keys()) if (["stop", "shop"].includes(match(g, d).status)) assert.ok(out.has(g), `${d} ${g}`); }
});
test("주소는 그대로 되돌아오고, 모르는 값은 버린다", () => {
  const valid = { garments: new Set(G.keys()), detergents: new Set(D.keys()) }, b = { garments: ["knit", "towel"], detergent: "persil-disc" };
  assert.deepEqual(decodeBasket("?" + encodeBasket(b), valid), b);
  assert.deepEqual(decodeBasket("?b=<script>,knit,knit,none&d=../x", valid), { garments: ["knit"], detergent: null });
});
