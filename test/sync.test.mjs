import test from "node:test"; import assert from "node:assert/strict"; import http from "node:http"; import fs from "node:fs/promises"; import os from "node:os"; import path from "node:path"; import { execFile } from "node:child_process"; import { promisify } from "node:util";
import { call, slim, weeksBack, ApiError } from "../scripts/sync.mjs";
const run = promisify(execFile);
const res = (status, body, headers = {}) => ({ ok: status < 300, status, json: async () => body, headers: new Headers(headers) });
const never = async () => {};

test("429는 Retry-After만큼 기다렸다 다시 부른다", async () => {
  const waits = []; const seq = [res(429, { code: "RATE_LIMITED" }, { "Retry-After": "7" }), res(200, { ok: 1 })];
  const r = await call("/x", { key: "k", fetcher: async () => seq.shift(), wait: async (ms) => waits.push(ms) });
  assert.deepEqual(r.body, { ok: 1 }); assert.deepEqual(waits, [7000]);
});
test("하루 한도를 넘으면 다시 부르지 않는다", async () => {
  let n = 0; await assert.rejects(call("/x", { key: "k", fetcher: async () => (n++, res(429, { code: "QUOTA_EXCEEDED" })), wait: never }), (e) => e instanceof ApiError && e.code === "QUOTA_EXCEEDED"); assert.equal(n, 1);
});
test("오류 글에 키가 나오지 않는다", async () => { await assert.rejects(call("/x", { key: "grk_secret", fetcher: async () => res(401, { code: "UNAUTHORIZED" }), wait: never }), (e) => !String(e.message).includes("grk_secret")); });
test("실패하거나 빈 답은 버린다", () => assert.equal(slim({ week_start: "2026-12-20", models: [], responses: [{ status: "failed", response_text: "" }, { status: "ok", response_text: "퍼실", model_id: "m", entities: [] }] }).length, 1));
test("지난 주 날짜", () => assert.deepEqual(weeksBack("2026-12-20", 3), ["2026-12-20", "2026-12-13", "2026-12-06"]));

test("문서 모양의 가짜 API에서 받아 저장하고, 한 질문이 실패해도 나머지는 남는다", { timeout: 60000 }, async () => {
  const seen = []; let auth = "";
  const server = http.createServer((q, s) => {
    const u = new URL(q.url, "http://x"); seen.push(q.url); auth = q.headers.authorization;
    const slug = u.pathname.split("/")[2], week = u.searchParams.get("week") || "2026-12-20";
    if (slug === "home-cleaning-best-fabric-softener") { s.writeHead(404, { "Content-Type": "application/json" }); return s.end(JSON.stringify({ error: "없음", code: "NOT_FOUND" })); }
    if (week === "2026-11-29") { s.writeHead(404, { "Content-Type": "application/json" }); return s.end(JSON.stringify({ error: "측정 없음", code: "WEEK_NOT_MEASURED" })); }
    s.writeHead(200, { "Content-Type": "application/json" });
    s.end(JSON.stringify({ meta: {}, question: { id: "q", slug, text: "질문" }, week_start: week, models: [{ model_id: "openai/x", name: "ChatGPT" }], responses: [{ model_id: "openai/x", week_start: week, measured_at: `${week}T01:00:00Z`, status: "ok", response_text: "퍼실 디스크가 좋습니다. 울이나 실크는 피하세요.", entities: [{ id: "e", slug: "persil", name: "퍼실 디스크", rank: 1, role: "answer" }], citations: [] }] }));
  });
  await new Promise((r) => server.listen(0, r));
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "sync-"));
  try {
    const { stdout, stderr } = await run(process.execPath, [new URL("../scripts/sync.mjs", import.meta.url).pathname], { env: { ...process.env, GENRANK_API_KEY: "grk_test", GENRANK_API_BASE: `http://localhost:${server.address().port}`, SYNC_DIR: dir, SYNC_PAUSE_MS: "0" } });
    assert.equal(auth, "Bearer grk_test"); assert.ok(!(stdout + stderr).includes("grk_test"));
    const one = JSON.parse(await fs.readFile(path.join(dir, "home-cleaning-best-laundry-detergent.json")));
    assert.equal(one.answers.length, 3); assert.equal(one.answers[0].week_start, "2026-12-20"); assert.equal(one.answers[0].model_name, "ChatGPT");
    assert.ok(one.answers.every((a) => !("text" in a)), "답 전문은 저장하지 않는다"); assert.equal(one.answers[0].wool, true); assert.equal(one.answers[0].quote, "울이나 실크는 피하세요.");
    const abouts = (await Promise.all((await fs.readdir(dir)).filter((f) => f !== "meta.json").map(async (f) => JSON.parse(await fs.readFile(path.join(dir, f)))))).flatMap((x) => x.answers).filter((a) => a.about); assert.equal(abouts.length, 1, "이름을 두고 한 말은 화면에 나오는 하나만 남긴다");
    const meta = JSON.parse(await fs.readFile(path.join(dir, "meta.json"))); assert.equal(meta.source, "live"); assert.deepEqual(meta.failed, ["home-cleaning-best-fabric-softener"]);
    const before = seen.length;
    await run(process.execPath, [new URL("../scripts/sync.mjs", import.meta.url).pathname], { env: { ...process.env, GENRANK_API_KEY: "grk_test", GENRANK_API_BASE: `http://localhost:${server.address().port}`, SYNC_DIR: dir, SYNC_PAUSE_MS: "0" } });
    assert.ok(seen.length - before < before, "저장된 주는 다시 받지 않는다");
  } finally { server.close(); await fs.rm(dir, { recursive: true, force: true }); }
});
