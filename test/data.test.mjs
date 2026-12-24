import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url)));
const labels = [...read("labels-detergent.json"), ...read("labels-softener.json")], garments = read("garments.json"), brands = read("brand-care.json"), questions = read("questions.json");
test("id가 겹치지 않는다", () => { for (const l of [labels, garments, brands]) assert.equal(new Set(l.map((x) => x.id)).size, l.length); });
test("확인했다고 적은 뒷면에는 원문 주소와 확인일이 있고, 금지 표시에는 문구가 있다", () => {
  for (const p of labels) { if (p.label.status === "not_found") { assert.deepEqual(p.label.bans, [], p.id); assert.equal(p.label.quote, null, p.id); continue; } assert.match(p.label.source.url, /^https:\/\//, p.id); assert.match(p.label.source.checked, /^\d{4}-\d{2}-\d{2}$/, p.id); if (p.label.bans.length) assert.ok(p.label.quote, p.id); }
});
test("브랜드 안내는 있는 옷에만 붙고 원문 주소가 있다", () => { const ids = new Set(garments.map((g) => g.id)); for (const b of brands) { assert.ok(ids.has(b.garment), b.id); assert.match(b.source.url, /^https:\/\//); assert.ok(b.quote); } });
test("외국어 인용에는 우리말 옮김이 있다", () => { for (const q of [...garments.flatMap((g) => g.sources), ...brands]) if (!/[가-힣]/.test(q.quote)) assert.ok(q.quote_ko, q.quote); });
test("질문의 옷 id가 실제로 있다", () => { const ids = new Set(garments.map((g) => g.id)); for (const q of questions.clothes) assert.ok(ids.has(q.garment), q.slug); });
test("저장소에 API 키 모양의 글자가 없다", () => { const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => ["node_modules", "dist", ".git", "fonts", "og-fonts"].includes(e.name) ? [] : e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]); for (const f of walk(new URL("..", import.meta.url).pathname.replace(/\/$/, ""))) if (!f.includes("/test/")) assert.ok(!/grk_[A-Za-z0-9]{12,}/.test(fs.readFileSync(f, "utf8")), f); });
test("옷마다 부르는 이름과 빠는 법이, 세제마다 짧은 이름이 있다", () => { for (const g of garments) { assert.ok(g.say, g.id); assert.ok(g.how.length >= 2 && g.how.every((t) => /요\.$/.test(t)), g.id); } for (const d of read("labels-detergent.json")) assert.ok(d.short && d.short.length <= 12, d.id); });
