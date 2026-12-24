// 빌드에 필요한 데이터를 모아 하나의 ctx로 만든다.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { analyze } from "./analyze.mjs";
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const json = (f, fallback) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, "data", f), "utf8")); } catch (e) { if (fallback !== undefined) return fallback; throw e; } };

export function loadContext() {
  const live = json("genrank/meta.json", null);
  const dir = live?.source === "live" && live.week ? "genrank" : "sample";
  const meta = json(`${dir}/meta.json`);
  const questions = json("questions.json");
  const garments = json("garments.json");
  const brandCare = json("brand-care.json");
  const products = [...json("labels-detergent.json"), ...json("labels-softener.json")];
  const detergents = products.filter((p) => p.kind === "detergent"), store = {};
  for (const q of [...questions.detergent, ...questions.softener, ...questions.clothes]) { const f = json(`${dir}/${q.slug}.json`, null); if (f) store[q.slug] = f; }
  const insights = analyze(store, { questions, products, brandCare });
  return { sample: dir === "sample", meta, questions, garments, brandCare, products, detergents, insights,
    site: { url: (process.env.SITE_URL || "https://simon0990.github.io/ul-ppaego").replace(/\/$/, ""), base: process.env.BASE_PATH ?? "/ul-ppaego", name: "울 빼고", repo: "https://github.com/simon0990/ul-ppaego" } };
}
