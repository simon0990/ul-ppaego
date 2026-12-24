import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { sentenceAbout, readAnswer, matchProduct, matchBrand, sentenceWith, RULES } from "../src/analyze.mjs";
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url)));
const products = [...read("labels-detergent.json"), ...read("labels-softener.json")];
test("다른 말 속의 '울'은 세지 않는다", () => {
  for (const t of ["커클랜드 울트라 클린을 추천합니다.", "겨울철 찬물에도 잘 녹습니다.", "서울 매장에서 살 수 있습니다.", "거울처럼", "울산 배송", "견고한 용기", "의견이 갈립니다", "아이가 울 때도 안심", "울 것 같은 가격", "실크처럼 부드러운 촉감", "캐시미어 터치 유연제 향"]) assert.equal(readAnswer({ text: t }).wool, false, t);
});
test("울과 실크를 말한 답은 센다", () => {
  for (const t of ["울이나 실크는 따로 세탁하세요.", "모/울/견에는 쓰지 마세요.", "실크 의류에는 부적합", "울 소재는 중성세제", "울·캐시미어 제외", "캐시미어 니트", "울로 된 옷은 빼세요", "울이 섞인 옷", "울만 따로 빠세요", "\"울\"에는 쓰지 마세요", "순모 스웨터", "모 소재, 견 소재"]) assert.equal(readAnswer({ text: t }).wool, true, t);
});
test("중성세제 이야기", () => {
  for (const t of ["중성 액상세제를 쓰세요", "pH가 중성이라 순합니다", "울샴푸로 빠세요"]) assert.equal(readAnswer({ text: t }).neutral, true, t);
  assert.equal(readAnswer({ text: "이 제품은 중성세제가 아닙니다." }).neutral, false);
  assert.equal(readAnswer({ text: "시치미 쓱 라벤더향 중성 세제가 저렴합니다.", entities: [{ name: "시치미 쓱 라벤더향 중성 세제" }] }).neutral, false, "제품 이름은 세지 않는다");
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
  assert.equal(det("퍼실 디스크 울", "capsule"), null); assert.equal(det("액츠 퍼펙트 캡슐"), "actz-perfect-deepclean-capsule");
  const brands = read("brand-care.json"); assert.equal(matchBrand("코스메틱 브랜드", brands).length, 0); assert.equal(matchBrand("안다르크", brands).length, 0); assert.ok(matchBrand("유니클로 울트라라이트다운", brands).length); assert.ok(matchBrand("COS", brands).length);
  for (const n of ["다이소", "Costco", "퐁퐁", "홈스타 락스와세제", "수세미"]) assert.equal(det(n), null, n);
});

test("이름을 두고 한 말 한 토막을 마크다운에서 뽑는다", () => {
  const t = "캡슐세제 추천드려요!\n\n1. **퍼실 디스크 캡슐세제**\n   - 찬물에도 잘 녹고 세척력이 좋습니다.[1]\n2. **액츠 퍼펙트**: 실내건조에 [좋아요](https://example.com/a).";
  assert.equal(sentenceAbout(t, "퍼실 디스크 캡슐세제"), "퍼실 디스크 캡슐세제: 찬물에도 잘 녹고 세척력이 좋습니다.");
  assert.equal(sentenceAbout(t, "액츠 퍼펙트"), "액츠 퍼펙트: 실내건조에 좋아요.");
  assert.equal(sentenceAbout(t, "비트"), null);
  assert.ok(sentenceAbout("가".repeat(20) + " 비트 " + "나".repeat(300), "비트").length <= 100);
});
