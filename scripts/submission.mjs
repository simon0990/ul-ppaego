// 공모전 소개 글을 실제 숫자로 채운다. 연습용 데이터일 때는 숫자 자리를 ○로 비워 둔다.
//   npm run submission  → docs/submission/소개글.md
import fs from "node:fs"; import path from "node:path"; import { loadContext, ROOT } from "../src/load.mjs"; import { matchDetergent, isKnown } from "../src/engine.mjs";
const ctx = loadContext(), s = ctx.insights.stats, live = !ctx.sample, n = (v) => (live ? String(v) : "○");
const knit = ctx.garments.find((g) => g.id === "knit"), named = ctx.insights.detergents.map((r) => ctx.detergents.find((d) => d.id === r.id)).filter(isKnown), no = named.filter((d) => ["detergent", "both"].includes(matchDetergent(knit, d).side));
const text = `# 작품 이름

울 빼고

# 한 줄 소개

이거 같이 빨아도 돼요? 쓰는 세제랑 빨 옷을 누르면, 빼야 할 옷만 집어내 드려요.

# 작품 설명

세탁기 앞에서 멈칫할 때가 있어요. 이 니트, 그냥 같이 돌려도 되나?

울 빼고는 그 순간에 써요. 우리 집 세제를 고르고 빨 옷을 누르면 "울 니트만 빼고 돌리세요"라고 한마디로 답해요. 왜 빼는지, 뺀 옷은 어떻게 빠는지도 짧게 알려 줘요. 고른 건 휴대폰에 남아서 다음 빨래 날에 바로 이어져요.

만들면서 알게 된 게 있어요. GenRank.com API로 세제를 추천한 AI 답 ${n(s.detergentAnswers)}개를 읽어 봤더니, 울이나 중성세제 얘기를 한 답은 ${n(s.detergentCare)}개였어요. 그런데 AI가 추천한 세제 ${n(named.length)}개의 뒷면을 읽어 보니 ${n(no.length)}개에는 울 같은 옷에 쓰지 말라고 적혀 있었어요. AI 답과 세제 뒷면을 나란히 놓아야 보이는 얘기예요.

데이터는 이렇게 엮었어요. GenRank.com 질문 17개의 답을 매주 받아서, 어떤 세제가 나왔고 울 얘기를 했는지 세요. 거기에 세제 ${ctx.detergents.filter(isKnown).length}개의 뒷면 문구와 옷 만든 곳의 세탁 안내 ${ctx.brandCare.length}개를 이었어요. 문구마다 원문 주소가 있고, 못 읽은 세제는 못 읽었다고 적었어요. AI가 자주 말했다고 좋은 세제나 많이 팔린 세제라는 뜻은 아니에요.

자료 모으기, 코드, 그림, 문구 초안, 시연 영상 녹화에 Claude(Claude Code)를 썼어요. 빼라 마라는 AI가 아니라 정해 둔 규칙이 정해요.

출처: GenRank.com
`;
const out = path.join(ROOT, "docs", "submission", "소개글.md"); fs.writeFileSync(out, text);
console.log(`${path.relative(ROOT, out)}: ${text.length}자, ${live ? "실제 숫자" : "숫자 자리를 ○로 비움"}`);
