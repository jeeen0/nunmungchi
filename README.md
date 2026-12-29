# 눈뭉치

AI가 추천한 겨울 여행지에서 **눈사람이 뭉쳐지는 시간**을 알려 주는 웹 서비스입니다.

아이와 눈사람을 만들러 먼 길을 갔는데 눈이 손에서 부서져 돌아온 부모가 쓰는 순간을 생각하고 만들었습니다. 눈은 많이 쌓였다고 뭉쳐지지 않습니다. 눈알갱이 사이에 물기가 조금 있어야 붙습니다.

## 하는 일

1. GenRank.com에서 "겨울 축제 추천해 줘" 같은 질문 7개의 AI 답변을 받아, 추천된 장소를 찾습니다.
2. 그 장소의 시간별 날씨로 눈 맨 위 4cm의 물기를 계산합니다.
3. "내일 오전 11시부터 오후 2시까지 뭉쳐져요"처럼 갈 시간을 말해 주고, 캘린더 저장, 초대 보내기, 길찾기로 잇습니다.
4. 화면의 눈덩이를 손가락으로 굴리면 그 시각의 눈처럼 커지거나 부서집니다.

## GenRank.com API를 쓰는 곳

| 경로 | 쓰는 파일 | 쓰임 |
|---|---|---|
| `GET /api/v2/runs?language=ko&scope=national&weeks=4` | `scripts/fetch-genrank.mjs` | 새 측정 주가 나왔는지 확인 |
| `GET /api/v2/questions/results?language=ko&slugs=...` | `scripts/fetch-genrank.mjs` | 질문 7개의 답변, 언급된 이름, 4주 언급 횟수 |

받은 답변에서 장소, 추천한 AI, 4주 언급 횟수, 낱말 수만 뽑아 `data/genrank.json`에 저장합니다(`src/genrank.js`). 답변 원문은 저장하지 않습니다. 새 주가 나왔을 때만 다시 받고, 실패하면 저장해 둔 자료를 씁니다. 화면의 자료 옆에는 GenRank.com 원문 주소와 측정 주를 함께 적습니다.

AI가 자주 말했다는 것은 더 좋은 곳이라는 뜻이 아니므로 순위로 보여 주지 않습니다.

## 눈의 물기 계산

`src/model.js`가 한 시간마다 햇빛, 구름, 기온, 습도, 바람으로 눈 겉면이 받는 열을 셈해 녹은 물과 다시 언 물을 따라갑니다. 물기 구분은 국제 계절 적설 분류(0%, 3%, 8%)를 따랐습니다. 예보로 계산한 어림값이며 인공눈은 셈에 넣지 않습니다.

날씨: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0)

## 돌려 보기

Node 20 이상이면 됩니다. 설치할 패키지는 없습니다.

```sh
npm test
GENRANK_API_KEY=... npm run fetch:genrank
npm run fetch:weather
npm run fetch:history   # 지난 열 겨울, 처음 한 번
npm run build           # dist/
```

키 없이 화면만 보려면 `npm run sample && npm run build`를 쓰세요. 시험용 자료라는 띠가 위에 나옵니다.

## 배포

`.github/workflows/site.yml`이 하루 세 번 날씨를 받고, 새 주가 나오면 GenRank 자료를 받아 GitHub Pages에 올립니다. API 키는 저장소의 Actions secret `GENRANK_API_KEY`에만 있습니다. 저장소 설정에서 GitHub Pages(Source: GitHub Actions)를 켜야 사이트가 올라가고, 시험용 자료로는 배포가 멈춥니다.

## 만든 방법

기획, 코드, 글, 그림의 초안을 Claude Code(Anthropic)로 만들었습니다. 그림은 모두 코드로 그린 SVG이고, 서비스 안에서 AI를 부르지는 않습니다.

글꼴: Hahmlet, Pretendard (SIL OFL 1.1)
