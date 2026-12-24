# 울 빼고

**이거 같이 빨아도 돼요?** 쓰는 세제랑 빨 옷을 누르면, 빼야 할 옷만 집어내 주는 웹 서비스예요.

- 써 보기: https://simon0990.github.io/ul-ppaego/
- 출처 [GenRank.com](https://www.genrank.com/ko-kr) (AI 답, API v2)
- GenRank.com 개발·영상 공모전 2027 개발 트랙 출품작

![울 빼고 첫 화면](docs/screenshot.png)

## 어떻게 써요

1. 우리 집 세제를 골라요. AI가 자주 추천한 세제가 위에 있어요. 목록에 없으면 통 뒷면을 보고 셋 중 하나를 골라요.
2. 빨 옷을 눌러요.
3. "울 니트만 빼고 돌리세요"처럼 한마디로 답해 줘요. 까닭과 뺀 옷 빠는 법도 알려 줘요.

AI가 어떤 세제를 추천했고 그 뒷면에는 뭐라고 적혀 있는지는 [AI가 한 말](https://simon0990.github.io/ul-ppaego/ai/) 쪽에 따로 모았어요.

## 돌려 보기

Node 20 이상이 필요해요.

```bash
npm install
npm test
npm run build     # dist/ 에 정적 파일이 생겨요
npm run serve     # http://localhost:4173/ul-ppaego/
```

키가 없으면 `data/sample` 의 연습용 답으로 만들어요. 숫자 옆에 "연습용"이라고 적히고 검색에도 안 걸려요. 진짜 답은 이렇게 받아요.

```bash
GENRANK_API_KEY=... npm run sync && npm run build
```

GitHub에서는 Settings > Secrets and variables > Actions 에 `GENRANK_API_KEY` 를 넣으면 [weekly.yml](.github/workflows/weekly.yml) 이 매주 새 답을 받아 다시 배포해요. 키는 저장소, 화면, 로그 어디에도 남지 않아요.

## GenRank.com API를 쓰는 곳

| 경로 | 쓰는 곳 |
|---|---|
| `GET /api/v2/questions/{slug}/results?language=ko` | 이번 주 AI 답. 세제 순서, 첫 화면의 AI 한마디, 세제마다 몇 번 나왔는지 |
| `GET /api/v2/questions/{slug}/results?language=ko&week=YYYY-MM-DD` | 지난 3주 답. 한 번 받은 주는 다시 안 받아요 |

질문은 17개예요([data/questions.json](data/questions.json)). 세제 3개, 유연제 1개, 옷 13개.

답 전문은 저장하지도 보여 주지도 않아요. 답에 나온 이름, 울이나 세탁 얘기를 했는지, 짧은 인용만 4주치 남겨요. GenRank.com [이용약관](https://www.genrank.com/terms)에 맞춘 거예요. 답이 몇 개인지는 GenRank.com이 발표한 게 아니라 울 빼고가 센 거예요.

## 같이 쓴 자료

| 자료 | 파일 |
|---|---|
| 세제 뒷면 문구. 69개를 찾아 57개를 읽었고, 문구마다 원문 주소와 읽은 날이 있어요 | [labels-detergent.json](data/labels-detergent.json) |
| 유연제 뒷면 문구 | [labels-softener.json](data/labels-softener.json) |
| 옷 만든 곳의 세탁 안내 30개 | [brand-care.json](data/brand-care.json) |
| 옷감마다 빠는 법. Woolmark, LG전자, LG생활건강, 한국의류학회지 등 | [garments.json](data/garments.json) |

## 빼라 마라는 누가 정해요

AI가 그때그때 정하지 않아요. [engine.mjs](src/engine.mjs) 의 규칙이 정해요. 세제 뒷면이 막거나 옷이 막으면 빼요. 뒷면을 못 읽은 세제는 못 읽었다고 말해요. 답을 읽고 세는 규칙은 [analyze.mjs](src/analyze.mjs) 에 있어요. "겨울", "서울"의 "울"은 안 세요.

AI가 자주 말한 세제가 좋은 세제나 많이 팔린 세제라는 뜻은 아니에요.

## 잘 안 될 때

- GenRank.com에서 답을 못 받으면 지난번에 받아 둔 답으로 만들어요.
- 휴대폰이 목록을 못 받으면 첫 화면은 그대로 두고 "다시 받기"가 나와요. 주소 뒤에 `?demo=slow`, `?demo=error` 를 붙이면 볼 수 있어요.
- 자바스크립트가 꺼져 있어도 첫 답과 나머지 쪽은 읽을 수 있어요.

## AI로 만든 부분과 남이 만든 것

- 자료 모으기, 코드, 그림, 문구 초안, 시연 영상 녹화에 Claude(Claude Code)를 썼어요.
- 글꼴은 [주아](src/fonts/OFL-jua.txt)와 [Gothic A1](src/fonts/OFL-gothic-a1.txt)이에요. 둘 다 SIL OFL 1.1.
- 공유 그림은 [@resvg/resvg-js](https://github.com/thx/resvg-js)(MPL-2.0)로 만들어요.
- 제품 이름과 상표는 각 회사 것이에요. 뒷면 문구는 확인하려고 짧게 옮겼어요.

코드는 [MIT](LICENSE) 라이선스예요.
