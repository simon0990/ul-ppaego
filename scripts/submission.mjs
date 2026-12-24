// 공모전 소개 글을 실제 숫자로 채운다. 견본 데이터일 때는 숫자 자리를 비워 둔다.
//   npm run submission  → docs/submission/소개글.md
import fs from "node:fs"; import path from "node:path"; import { loadContext, ROOT } from "../src/load.mjs"; import { matchDetergent } from "../src/engine.mjs";
const ctx = loadContext(), s = ctx.insights.stats, live = !ctx.sample;
const n = (v) => (live ? String(v) : "○");
const week = live ? ctx.insights.week.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$1년 $2월 $3일 주") : "○월 ○일 주";
const byId = new Map(ctx.products.map((p) => [p.id, p])); const named = ctx.insights.detergents.filter((d) => d.id); const top = named.find((d) => byId.get(d.id).label.status !== "not_found") || named[0];
const care = ctx.brandCare.length, read = (kind) => ctx.products.filter((p) => p.kind === kind && p.label.status !== "not_found").length;
const topLine = live && top ? `뒷면을 읽은 세제 가운데 가장 많이 불린 ${top.name}(${top.mentions}개 답)로 니트를 빨 수 있는지 맞대 보면 "${matchDetergent(ctx.garments[0], byId.get(top.id)).reason}"라고 나옵니다.` : "지난 4주 답에서 가장 많이 불린 세제와 그 뒷면 문구: ○";
const found = !live ? "세제를 권한 AI 답 ○개 가운데 울이나 실크, 중성세제를 말한 답은 ○개" : `세제를 권한 AI 답 ${s.detergentAnswers}개 가운데 울이나 실크를 말한 답은 ${s.detergentWool}개, 중성세제를 말한 답은 ${s.detergentNeutral}개`;
const text = `# 작품 이름

울 빼고

# 한 줄 소개

세탁기 돌리기 전에, 우리 집 세제와 같이 돌리면 안 되는 옷을 골라 드립니다.

# 작품 설명

일요일 밤, 세탁기 앞. 수건 사이에 니트 하나가 끼어 있습니다. 손에는 AI가 좋다고 해서 산 세제가 있습니다. 이 세제로 같이 돌려도 될까요?

**무엇을 하나요.** 옷 그림을 눌러 빨래를 빨간 고무대야에 담고 우리 집 세제를 고르면, 같이 돌리면 안 되는 옷이 빨랫줄로 빠집니다. 왜 빼야 하는지는 세제 뒷면과 옷 라벨에 적힌 말로 보여 주고, 문구마다 원문 주소를 답니다. 남은 빨래는 통으로 나누고 물 온도, 코스, 유연제, 말리는 법을 적습니다. 결과는 세탁기 문에 붙일 쪽지로 저장하거나, 빨래를 돌릴 사람에게 같은 바구니 주소로 보내거나, 꺼낼 시간을 달력 알림으로 받을 수 있습니다. 뒷면 글씨가 작으면 카메라로 키워 보는 라벨 돋보기를 씁니다. 고른 세제와 옷은 기기에 남아 다음 빨래 날에 바로 이어집니다.

**이 서비스에서 처음 알 수 있는 사실.** GenRank.com API로 받은 답 원문을 읽고 셌습니다(${week}까지 4주). ${found}였습니다. 니트 브랜드를 권한 답 ${n(s.knitAnswers)}개 가운데 세탁 이야기를 한 답은 ${n(s.knitWashing)}개였습니다. AI가 부른 세제 가운데 뒷면을 읽은 ${n(s.labelsRead)}가지를 보니 ${n(s.labelsBanWool)}가지는 울이나 실크, 중성세제 전용 옷에 쓰지 말라고 적었고, ${n(s.labelsSilent)}가지에는 그런 말이 없었습니다. 뒷면에 "중성"이라고 적혔는데 단백질 분해 효소가 든 세제도 ${n(s.labelsNeutralProtease)}가지 있었습니다. 울과 실크는 단백질 섬유입니다. ${topLine}

**데이터를 어떻게 엮었나요.** GenRank.com API의 질문 17개(세제 3, 유연제 1, 옷 13)의 답 원문과 이름에, 세제 ${read("detergent")}가지와 섬유유연제 ${read("softener")}가지의 뒷면 표시사항, 옷 브랜드 공식 세탁 안내 ${care}개, 한국소비자원 캡슐세제 시험(찬물에서 녹는 정도, 캡슐 하나의 빨래량), KS K 0021 취급표시를 이었습니다. 첫 화면의 세제도, 세제별 언급 수도 그 주 API 응답에서 나옵니다. 매주 새 측정을 받아, 답 전문은 남기지 않고 센 결과와 짧은 인용만 저장해 다시 만듭니다. 답의 수는 GenRank.com의 발표가 아니라 울 빼고가 그 답을 읽고 센 것입니다.

**쓸 때 알아 두실 것.** AI가 자주 부른 이름은 품질 순위도 판매 순위도 아닙니다. 뒷면을 확인하지 못한 제품은 확인하지 못했다고 적습니다. 옷 무게는 추정값이고, 내 옷 안쪽 라벨이 다르면 라벨이 먼저입니다.

**쓴 도구와 AI가 맡은 범위.** Claude(Claude Code)로 주제 조사, 자료 모으기, 코드, 옷 그림, 문구 초안, 시연 영상 녹화를 했습니다. 빨래를 나누는 판단은 AI가 아니라 정해 둔 규칙(engine.mjs)이 합니다. 글꼴은 IBM Plex Sans KR(OFL), 공유 그림은 resvg-js(MPL-2.0)를 썼습니다.

출처: GenRank.com
`;
const out = path.join(ROOT, "docs", "submission", "소개글.md"); fs.writeFileSync(out, text);
console.log(`${path.relative(ROOT, out)}: ${text.length}자, ${live ? "실제 숫자" : "견본이라 숫자 자리를 ○로 비움"}`);
