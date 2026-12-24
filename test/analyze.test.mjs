import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { readAnswer, matchProduct, sentenceWith, RULES } from "../src/analyze.mjs";
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url)));
const products = [...read("labels-detergent.json"), ...read("labels-softener.json")];
test("다른 말 속의 '울'은 세지 않는다", () => {
  for (const t of ["커클랜드 울트라 클린을 추천합니다.", "겨울철 찬물에도 잘 녹습니다.", "서울 매장에서 살 수 있습니다.", "거울처럼", "울산 배송", "견고한 용기", "의견이 갈립니다"]) assert.equal(readAnswer({ text: t }).wool, false, t);
});
test("울과 실크를 말한 답은 센다", () => {
  for (const t of ["울이나 실크는 따로 세탁하세요.", "모/울/견에는 쓰지 마세요.", "실크 의류에는 부적합", "울 소재는 중성세제", "울·캐시미어 제외", "캐시미어 니트"]) assert.equal(readAnswer({ text: t }).wool, true, t);
});
test("걸린 문장만 짧게 뽑는다", () => assert.equal(sentenceWith("퍼실이 좋습니다. **울이나 실크**는 피하세요. 가격은 비쌉니다.", RULES.WOOL), "울이나 실크는 피하세요."));
test("AI가 부르는 이름을 라벨과 잇는다", () => {
  const det = (n, form) => matchProduct(n, products, { kind: "detergent", form })?.id ?? null;
  assert.equal(det("비트 라벤더 클린 캡슐세제"), "beat-lavender-clean-capsule");
  assert.equal(det("커클랜드 울트라 클린", "capsule"), "kirkland-ultra-clean-pacs");
  assert.equal(det("커클랜드 울트라 클린", "liquid"), "kirkland-ultra-clean-liquid");
  assert.equal(det("커클랜드 울트라클린 5.73L", "liquid"), "kirkland-ultra-clean-liquid");
  assert.equal(det("퍼실 딥클린", "capsule"), "persil-disc-deepclean");
  assert.equal(det("액츠 실내건조 캡슐세제", "capsule"), "actz-indoor-dry-capsule");
  assert.equal(det("액츠 퍼펙트 실내건조", "liquid"), "actz-perfect-indoor-dry");
  assert.equal(det("크로바 엑티브겔 고농축 세탁세제", "liquid"), "clova-active-gel");
  assert.equal(det("노브랜드 세탁세제", "liquid"), "nobrand-laundry-detergent-4l");
  assert.equal(matchProduct("스너글 허거블코튼", products, { kind: "softener" })?.id, "snuggle-huggable-cotton");
  for (const n of ["다이소", "Costco", "퐁퐁", "홈스타 락스와세제", "수세미"]) assert.equal(det(n), null, n);
});
