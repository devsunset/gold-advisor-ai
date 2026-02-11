# 금 시세 AI 대시보드 (Gold Advisor AI)

React + Vite 프론트엔드와 Node.js(Express) 백엔드로 동작하는 **국내 금 시세 조회·AI 추천 대시보드**입니다.

![대시보드 스크린샷](docs/screenshot.png)

---

## 주요 기능

- **현재 시세**: 국내 순금 1g (네이버·실시간 API)
- **예측 시세**: 다음 거래일 예상 1g·변동률
- **AI 추천**: 현재가 vs MA5·MA20 → 매수/관망/매도 (빨강/금색/파랑)
- **이평·차트**: MA5·MA20, 7일 시세 추이 + 내일 예측선
- **시장 지표**: XAU/USD, 환율, 국내 함축 프리미엄
- **1분 자동 갱신**, **반응형** (모바일·태블릿·데스크톱)

---

## 기술 스택

| 구분 | 스택 |
|------|------|
| 프론트 | React 18, TypeScript, Vite, Tailwind, Recharts, shadcn/ui, React Router |
| 백엔드 | Node.js, Express, cors |
| 데이터 | 네이버 금시세(일별·현재가), open.er-api.com(환율) |

---

## 실행 방법

**요구**: Node.js 18+

### 1. 의존성 설치

```bash
npm install
cd server && npm install && cd ..
```

### 2. 서버 기동 (터미널 1)

**인자만 사용** (포트·HTTPS·인증서 경로 모두 인자, 환경 변수 없음).

```bash
cd server
```

| 목적 | 명령 예시 |
|------|-----------|
| HTTP, 기본 포트 9443 | `node index.js` |
| HTTP, 포트 지정 | `node index.js 8080` |
| HTTPS | `node index.js 9443 --https --cert /workspace/app/ssl/certificate.crt --key /workspace/app/ssl/private.key` |
| HTTPS(자서명, 검증 비활성화) | `NODE_TLS_REJECT_UNAUTHORIZED=0 node index.js 9443 --https --cert /workspace/app/ssl/certificate.crt --key /workspace/app/ssl/private.key` |

- 개발 시 워치: `npm run dev` (인자 없음 → HTTP 9443). 포트/HTTPS 쓰려면 `node index.js ...` 직접 실행.
- **스크립트**: `./start.sh` 기동, `./stop.sh` 중지, `./restart.sh` 재시작 (server 폴더에서 실행).

### 3. 프론트 기동 (터미널 2)

```bash
npm run dev
```

- **주소**: http://127.0.0.1:8080  
- `/api` → Vite 프록시로 `http://127.0.0.1:9443` 전달. 서버를 다른 포트/HTTPS로 띄웠으면 `vite.config.ts`의 proxy `target` 수정.

### 한 터미널에서

```bash
cd server && node index.js &
npm run dev
```

---

## 서버 API·CORS

| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | `/api/market` | 시세·추천·예상가 전체 (MarketData JSON) |
| GET | `/api/health` | 헬스체크 `{ ok: true }` |

- **CORS**: origin `*`, methods `GET`·`OPTIONS`, headers `Accept`·`Origin`

---

## 프로젝트 구조

```
gold-advisor-ai/
├── src/                    # 프론트
│   ├── components/         # Header, PriceCard, GoldPriceChart, AIRecommendation, MovingAveragePanel, MarketIndicators, ui/
│   ├── hooks/
│   ├── lib/                # api.ts, goldCalculations.ts, utils.ts
│   ├── pages/              # Index.tsx, NotFound.tsx
│   └── test/
├── server/
│   ├── services/           # goldService.js (시세·추천·예상가·함축 프리미엄)
│   ├── index.js            # Express, 인자로 포트/HTTPS/인증서 지정 (기본 포트 9443)
│   ├── start.sh            # 서버 기동 (9443, HTTP/HTTPS 자동)
│   ├── stop.sh             # 서버 중지
│   └── restart.sh          # 서버 재시작
├── docs/                   # screenshot.png, SOURCE_ANALYSIS.md
├── public/
└── index.html
```

---

## 소스 분석 요약

전체 아키텍처·데이터 흐름·계산 공식은 **[docs/SOURCE_ANALYSIS.md](docs/SOURCE_ANALYSIS.md)**에 정리되어 있습니다.

### 아키텍처

```
[브라우저] ←→ [Vite :8080] ←→ [Express :9443] ←→ [네이버·환율 API]
                    GET /api/market → buildMarketData() → MarketData JSON
                    Index 1분마다 재요청 → 4패널·차트·시장지표
```

### 데이터 흐름

1. **서버** `buildMarketData()`: 네이버(국내/국제 일별·HTML) + 환율 API 병렬 수집 → 국내 1g·함축 프리미엄·7일 히스토리·MA5·MA20·추천·내일 예상가 계산 → JSON 한 번에 반환.
2. **프론트** `getMarketData()` → `normalizeMarketData()` → 상태 갱신 → 4패널·차트·시장 지표 렌더.

### 주요 공식

| 항목 | 내용 |
|------|------|
| 1 oz (troy) | 31.1035 g |
| 국내 1g (이론) | (국제가 USD/oz / 31.1035) × 환율 × (1 + 프리미엄) |
| 함축 프리미엄 | (국내가 1g / 스팟 원화 1g) − 1, −5% ~ 25% 클램프 |
| 추천 | 현재가 < MA5 && < MA20 → buy, 현재가 > MA5 && > MA20 → sell, 그 외 hold |
| 내일 예상가 | 최근 4일 변동률 평균 + dxyEffect(−0.0002) 반영 |

---

## 주요 명령어

| 명령어 | 설명 |
|--------|------|
| `npm run build` | 프론트 프로덕션 빌드 (`dist/`) |
| `npm run preview` | 빌드 결과 미리보기 |
| `npm run lint` / `npm run lint:fix` | ESLint (src + server) |
| `npm run test` | Vitest |

---

## 배포

- **프론트**: `npm run build` → `dist/`를 Vercel·Netlify·Firebase Hosting 등에 배포.
- **백엔드**: `node index.js [port]` 또는 HTTPS 시 `node index.js [port] --https --cert <path> --key <path>` (인자만 사용).
- **연동**: API가 다른 도메인이면 빌드 시 `VITE_API_URL` 지정. 미설정 시 `/api`(같은 호스트 프록시 전제).

---

## 면책

본 서비스는 투자 권유가 아니며, 표시 가격은 참고용입니다. 투자 결정은 개인 책임입니다.
