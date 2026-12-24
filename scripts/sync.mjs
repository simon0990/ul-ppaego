// GenRank.com API v2에서 질문별 답을 받아, 화면에 필요한 만큼만 줄여 data/genrank/ 에 저장한다.
// 답 전문은 저장하지 않는다. 지수를 통째로 다시 내놓지 말라는 이용약관 3조를 지키기 위해서다.
// 키는 환경 변수 GENRANK_API_KEY 로만 받는다. 로그와 파일에 키를 쓰지 않는다.
//   GET /questions/{slug}/results?language=ko            이번 주 답
//   GET /questions/{slug}/results?language=ko&week=...   지난 주 답 (저장된 주는 다시 받지 않는다)
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { analyze, digest, RULES_VERSION } from "../src/analyze.mjs";

const BASE = process.env.GENRANK_API_BASE || "https://www.genrank.com/api/v2"; // 시험할 때만 바꾼다
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = process.env.SYNC_DIR || path.join(ROOT, "data", "genrank");
const PAUSE = Number(process.env.SYNC_PAUSE_MS || 2100); // 분당 30건 한도 안에서 천천히
const WEEKS = Number(process.env.SYNC_WEEKS || 4);
const KEY = process.env.GENRANK_API_KEY;

export class ApiError extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 429와 503은 Retry-After 만큼 기다렸다 다시 부른다. 하루·월 한도를 넘으면 바로 멈춘다. */
export async function call(route, { fetcher = fetch, key = KEY, tries = 4, wait = sleep, timeout = 30000 } = {}) {
  for (let i = 1; ; i++) {
    let res;
    try {
      res = await fetcher(BASE + route, { headers: { Authorization: `Bearer ${key}`, Accept: "application/json" }, redirect: "follow", signal: AbortSignal.timeout(timeout) });
    } catch (e) {
      if (i >= tries) throw new ApiError(0, "NETWORK", `응답을 받지 못했습니다: ${route}`);
      await wait(1000 * 2 ** i); continue;
    }
    if (res.ok) return { body: await res.json(), stale: res.headers.has("X-GenRank-Stale"), left: Number(res.headers.get("X-RateLimit-Remaining") ?? 1), reset: Number(res.headers.get("X-RateLimit-Reset") ?? 0) };
    const err = await res.json().catch(() => ({}));
    const retryable = (res.status === 429 && err.code !== "QUOTA_EXCEEDED") || res.status >= 500;
    if (!retryable || i >= tries) throw new ApiError(res.status, err.code || "HTTP", `${res.status} ${err.code || ""} ${route}`);
    await wait(Math.min(65, Number(res.headers.get("Retry-After")) || 2 ** i) * 1000);
  }
}

export function slim(body) {
  const names = new Map((body.models || []).map((m) => [m.model_id, m.name]));
  return (body.responses || []).filter((r) => r.status === "ok" && r.response_text).map((r) => ({
    model_id: r.model_id, model_name: names.get(r.model_id) || r.model_id, week_start: r.week_start || body.week_start, measured_at: r.measured_at,
    text: r.response_text, entities: (r.entities || []).map(({ slug, name, rank }) => ({ slug, name, rank })),
  }));
}

/** "AI가 한 말" 토막은 화면에 실제로 나오는 하나씩만 남긴다. */
export function keepShown(store, refs) {
  const shown = new Set(analyze(store, refs).detergents.map((r) => r.said).filter(Boolean).map((x) => [x.q, x.week, x.by, x.entity].join("|")));
  for (const [slug, q] of Object.entries(store)) for (const a of q.answers) {
    const left = Object.entries(a.about || {}).filter(([name]) => shown.has([slug, a.week_start, a.model_id, name].join("|")));
    if (left.length) a.about = Object.fromEntries(left); else delete a.about;
  }
  return store;
}

const isoDay = (d) => d.toISOString().slice(0, 10);
export const weeksBack = (latest, n) => Array.from({ length: n }, (_, i) => isoDay(new Date(Date.parse(latest + "T00:00:00Z") - i * 7 * 86400000)));

async function main() {
  if (!KEY) { console.log("GENRANK_API_KEY 가 없습니다. 견본 데이터(data/sample)로 빌드합니다."); return; }
  const data = async (f) => JSON.parse(await fs.readFile(path.join(ROOT, "data", f), "utf8"));
  const questions = await data("questions.json"), store = {};
  await fs.mkdir(DIR, { recursive: true });
  const list = [...questions.detergent, ...questions.softener, ...questions.clothes];
  const failed = [];
  let latest = null;
  for (const q of list) {
    const file = path.join(DIR, `${q.slug}.json`);
    let saved = JSON.parse(await fs.readFile(file, "utf8").catch(() => '{"answers":[]}'));
    if (saved.rules !== RULES_VERSION) saved = { ...saved, old: saved.answers, answers: [] };
    const small = (body) => slim(body).map((a) => digest(a, { about: questions.detergent.includes(q) }));
    try {
      const first = await call(`/questions/${q.slug}/results?language=ko`);
      const week = first.body.week_start;
      if (week && (!latest || week > latest)) latest = week;
      const have = new Set(saved.answers.map((a) => a.week_start));
      let answers = [...small(first.body), ...saved.answers.filter((a) => a.week_start !== week)];
      for (const w of week ? weeksBack(week, WEEKS).slice(1) : []) {
        if (have.has(w)) continue;
        try { answers.push(...small((await call(`/questions/${q.slug}/results?language=ko&week=${w}`)).body)); }
        catch (e) { if (e.code !== "WEEK_NOT_MEASURED") throw e; }
        await sleep(PAUSE);
      }
      answers = answers.sort((a, b) => b.week_start.localeCompare(a.week_start) || a.model_id.localeCompare(b.model_id));
      const keep = new Set([...new Set(answers.map((a) => a.week_start))].slice(0, WEEKS));
      const next = store[q.slug] = { rules: RULES_VERSION, question: { slug: first.body.question.slug, text: first.body.question.text }, answers: answers.filter((a) => keep.has(a.week_start)) };
      console.log(`${q.slug}: ${next.answers.length}개 답, 최신 ${week}${first.stale ? " (이전 응답)" : ""}`);
    } catch (e) {
      failed.push(q.slug);
      if (saved.old || saved.answers.length) store[q.slug] = { rules: saved.rules, question: saved.question, answers: saved.old || saved.answers };
      console.error(`${q.slug}: 받지 못함 (${e.code || e.message}). 저장해 둔 답을 그대로 씁니다.`);
      if (e.status === 401 || e.status === 403 || e.code === "QUOTA_EXCEEDED") break;
    }
    await sleep(PAUSE);
  }
  keepShown(store, { questions, products: [...await data("labels-detergent.json"), ...await data("labels-softener.json")], brandCare: await data("brand-care.json") });
  for (const [slug, q] of Object.entries(store)) await fs.writeFile(path.join(DIR, `${slug}.json`), JSON.stringify(q, null, 1) + "\n");
  const prev = JSON.parse(await fs.readFile(path.join(DIR, "meta.json"), "utf8").catch(() => "{}"));
  await fs.writeFile(path.join(DIR, "meta.json"), JSON.stringify({ source: "live", week: latest || prev.week || null, synced_at: latest ? new Date().toISOString() : prev.synced_at || null, failed }, null, 1) + "\n");
  if (failed.length === list.length) { console.error("한 질문도 받지 못했습니다."); process.exitCode = 1; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
