# 울 빼고

**세탁기 돌리기 전에, 빼야 할 옷을 골라 드립니다.** AI는 니트도 권하고 세제도 권합니다. 그 둘을 한 통에 넣어도 되는지는 세제 뒷면과 옷 라벨에 적혀 있습니다. 울 빼고는 두 라벨을 맞대 보고, 빼야 할 옷과 빨래를 몇 번 돌릴지 알려 주는 웹 서비스입니다.

- 써 보기: https://simon0990.github.io/ul-ppaego/
- AI 답 데이터 출처: [GenRank.com](https://www.genrank.com/ko-kr) API v2
- GenRank.com 개발·영상 공모전 2027 개발 트랙 출품작

![울 빼고 첫 화면](docs/screenshot.png)

## 무엇을 하나

1. 옷 그림을 눌러 오늘 빨래를 빨간 고무대야에 담습니다. 대야의 옷을 누르면 빠집니다.
2. 우리 집 세제를 고릅니다. 이번 주 AI 답에 나온 세제가 맨 위에 있고, 없으면 뒷면을 직접 읽고 세 칸 중 하나를 고릅니다.
3. 같이 돌리면 안 되는 옷이 빨랫줄로 빠집니다. 이 세제가 나온 AI 답 가운데 몇 개가 울 이야기를 했는지, 뒷면에는 뭐라고 적혔는지가 원문 주소와 함께 나옵니다.
4. 남은 빨래를 통으로 나누고, 통마다 세제, 물 온도, 코스, 유연제, 말리는 법을 적습니다.
5. 결과를 세탁기 문에 붙일 쪽지 그림으로 저장하고, 빨래를 돌릴 사람에게 같은 바구니 주소를 보내고, 꺼낼 시간을 달력 알림(.ics)으로 받습니다. 뒷면 글씨가 작으면 카메라로 키워 보는 라벨 돋보기를 씁니다.

## 실행 방법

Node 20 이상이 필요합니다.

```bash
npm install
npm test          # 규칙, 세는 법, API 오류 처리 시험
npm run build     # dist/ 에 정적 파일을 만듭니다
npm run serve     # http://localhost:4173/ul-ppaego/
```

키가 없으면 `data/sample` 의 견본 데이터로 만들어지고, 모든 화면에 "견본 데이터" 표시와 `noindex` 가 붙습니다. 실제 데이터는 이렇게 받습니다.

```bash
GENRANK_API_KEY=... npm run sync && npm run build
```

GitHub에서는 저장소의 Settings > Secrets and variables > Actions 에 `GENRANK_API_KEY` 를 넣으면 `.github/workflows/weekly.yml` 이 매주 새 측정을 받아 다시 배포합니다. 키는 저장소, 화면, 로그에 남지 않습니다.

## 사용한 GenRank.com API 경로

| 경로 | 쓰는 곳 |
|---|---|
| `GET /api/v2/questions/{slug}/results?language=ko` | 이번 주 AI 답 원문과 답에 나온 이름. 첫 화면의 세제, 세제별 언급 수, 답 벽 |
| `GET /api/v2/questions/{slug}/results?language=ko&week=YYYY-MM-DD` | 지난 3주 답. 한 번 받은 주는 저장해 두고 다시 받지 않습니다 |

질문 17개를 씁니다([data/questions.json](data/questions.json)). 세제 3개, 섬유유연제 1개, 니트·울코트·패딩·플리스·바람막이·레깅스·운동 티셔츠·맨투맨·린넨 셔츠·와이셔츠·청바지·언더웨어 13개입니다. 새 주가 측정되면 갱신합니다.

### 저장하는 것과 저장하지 않는 것

- `data/genrank/` 에는 답마다 부른 이름, 울·중성세제·세탁 이야기를 했는지, 화면에 보이는 짧은 인용만 4주치 저장합니다.
- 답 전문은 저장소에도 화면에도 싣지 않습니다. 전문은 GenRank.com의 질문 쪽으로 이어 줍니다. GenRank.com [이용약관](https://www.genrank.com/terms) 3조가 지수의 전부나 상당한 부분을 다시 제공하지 말라고 하기 때문입니다.
- 답의 수는 GenRank.com이 발표한 결과가 아니라 울 빼고가 그 답을 읽고 센 것입니다.

## 함께 엮은 자료

| 자료 | 내용 | 파일 |
|---|---|---|
| 세제·유연제 표시사항 | 제조사, 판매처 상품정보에서 읽은 금지 옷감, 액성, 표준사용량. 문구마다 원문 주소와 확인일 | [data/labels-detergent.json](data/labels-detergent.json), [data/labels-softener.json](data/labels-softener.json) |
| 옷 브랜드의 세탁 안내 | 유니클로, 노스페이스, 안다르 등 공식 안내 30개 | [data/brand-care.json](data/brand-care.json) |
| 옷감별 세탁 규칙 | Woolmark, LG전자, LG생활건강, 한국의류학회지, KS K 0021 | [data/garments.json](data/garments.json) |
| 한국소비자원 캡슐세제 시험 | 찬물에서 녹는 정도, 캡슐 하나의 빨래량 (비교공감 제2026-13호) | [data/labels-detergent.json](data/labels-detergent.json) 의 `kca` |

## 판단은 이렇게 합니다

- 규칙은 [src/engine.mjs](src/engine.mjs) 한 파일에 있습니다. 세제 뒷면이 막거나 옷 라벨이 막으면 뺍니다. 뒷면을 확인하지 못한 세제는 된다고 하지 않습니다.
- AI 답 원문에서 울, 실크, 중성세제 이야기를 세는 규칙은 [src/analyze.mjs](src/analyze.mjs) 에 있습니다. "겨울", "서울", "울트라" 속의 "울"은 세지 않습니다.
- AI가 자주 부른 이름은 품질 순위도 판매 순위도 아닙니다.
- 옷과 통의 무게는 추정값입니다. 내 옷 안쪽 라벨이 다르면 라벨이 먼저입니다.

## 오류가 나면

- API가 느리거나 막히면 정해진 만큼 기다렸다 다시 부르고, 그래도 안 되면 저장해 둔 지난 답으로 만듭니다. 화면에 어느 주 답인지 적습니다.
- 브라우저가 새 데이터를 받지 못해도 처음 받은 화면은 그대로 쓸 수 있고, 다시 받기 단추가 나옵니다.
- 자바스크립트가 꺼져 있어도 첫 결과와 옷별, 세제별 쪽은 읽을 수 있습니다.

이 상태들은 주소 뒤에 붙여 바로 볼 수 있습니다.

| 주소 | 보이는 것 |
|---|---|
| `?demo=slow` | 목록이 늦게 올 때 |
| `?demo=error` | 목록을 받지 못했을 때와 다시 받기 |
| `?demo=noanswer` | GenRank.com이 답을 하나도 주지 않은 주 |
| `?demo=empty` | 바구니가 비었을 때 |

## AI 도구와 다른 사람이 만든 것

- 주제 조사, 자료 모으기, 코드, 옷 그림, 문구 초안, 시연 영상 녹화에 Claude(Claude Code)를 썼습니다. 빨래를 나누는 판단은 AI가 하지 않고 정해 둔 규칙이 합니다.
- 글꼴: IBM Plex Sans KR (SIL OFL 1.1, [src/fonts/OFL-IBM-Plex-Sans-KR.txt](src/fonts/OFL-IBM-Plex-Sans-KR.txt)).
- 공유 그림을 만드는 데 [@resvg/resvg-js](https://github.com/thx/resvg-js) (MPL-2.0)를 씁니다.
- 제품명과 상표는 각 회사의 것입니다. 표시사항 문구는 확인을 위해 짧게 인용했습니다.

코드는 [MIT](LICENSE) 라이선스입니다.
