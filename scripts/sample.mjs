// 견본 데이터. API 키를 받기 전에 화면과 계산을 시험하려고 문서의 응답 모양에 맞춰 지어낸 것이다.
// 실제 AI 답이 아니며, 견본으로 빌드한 화면에는 모두 "견본 데이터" 표시와 noindex가 붙는다.
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = async (f) => JSON.parse(await fs.readFile(path.join(ROOT, "data", f), "utf8"));
const [questions, detergents, softeners, brandCare] = await Promise.all(["questions.json", "labels-detergent.json", "labels-softener.json", "brand-care.json"].map(read));

const MODELS = [["sample/a", "견본 AI 가"], ["sample/b", "견본 AI 나"], ["sample/c", "견본 AI 다"], ["sample/d", "견본 AI 라"], ["sample/e", "견본 AI 마"], ["sample/f", "견본 AI 바"]];
const WEEKS = ["2026-12-20", "2026-12-13", "2026-12-06", "2026-11-29"];
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const pick = (list, n) => { const w = list.map((x, i) => [x, rnd() * (1 + 6 / (i + 1))]).sort((a, b) => b[1] - a[1]); return w.slice(0, n).map((x) => x[0]); };
const caps = detergents.filter((d) => d.form === "capsule" && d.role === "general").map((d) => d.name);
const liquids = detergents.filter((d) => d.form !== "capsule" && d.role === "general").map((d) => d.name);
const softs = softeners.map((s) => s.name);

const store = path.join(ROOT, "data", "sample");
await fs.rm(store, { recursive: true, force: true }); await fs.mkdir(store, { recursive: true });
const all = [...questions.detergent.map((q, i) => [q, i === 0 ? caps : i === 1 ? liquids : [...liquids, ...caps]]), ...questions.softener.map((q) => [q, softs]),
  ...questions.clothes.map((q) => [q, [...new Set(brandCare.filter((b) => b.garment === q.garment).map((b) => b.brand)), "견본 브랜드 1", "견본 브랜드 2"]])];
for (const [q, pool] of all) {
  const answers = [];
  for (const week of WEEKS) for (const [model_id, model_name] of MODELS) {
    const names = pick(pool, 3 + Math.floor(rnd() * 3));
    const extra = rnd() < 0.12 ? " 울이나 실크는 중성세제로 따로 세탁하세요." : "";
    answers.push({ model_id, model_name, week_start: week, measured_at: `${week}T00:00:00Z`, text: `[견본] ${names.join(", ")} 등이 있습니다.${extra}`, entities: names.map((name, i) => ({ id: null, slug: null, name, rank: i + 1 })) });
  }
  await fs.writeFile(path.join(store, `${q.slug}.json`), JSON.stringify({ question: { slug: q.slug, text: q.text }, answers }, null, 1) + "\n");
}
await fs.writeFile(path.join(store, "meta.json"), JSON.stringify({ source: "sample", week: WEEKS[0], synced_at: null, failed: [] }, null, 1) + "\n");
console.log("data/sample 에 견본을 만들었습니다.");
