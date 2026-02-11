# 금 시세 AI 대시보드 (Gold Advisor AI)

React + Vite 프론트엔드와 Node.js(Express) 백엔드로 구성된 **국내 금 시세 조회·AI 추천 대시보드**입니다.

---

## 스크린샷

> 실행 후 **http://127.0.0.1:8080/** 화면을 캡처해 `docs/screenshot.png`로 저장하면 아래에 표시됩니다.

![대시보드 스크린샷](docs/screenshot.png)

---

## 주요 기능

- **실제 현재 시세**: 국내 순금 1g 시세 (네이버·실시간 API 연동)
- **예측 시세**: 다음 거래일 예상 1g 가격 및 변동률
- **AI 분석 리포트**: 현재가·이동평균 기반 매수/관망/매도 추천 (긍정=빨강, 부정=파랑)
- **이평선·현재가**: MA5(5일), MA20(20일) 이동평균 및 현재가
- **7일 시세 추이 차트**: 국내 시세, 국제금(원/g 환산), 예측 시세, MA5, MA20 라인
- **시장 지표**: 국제 금 시세(XAU/USD), 원/달러 환율, 국내 함축 프리미엄(유동 계산)
- **1분마다 자동 갱신**: 화면에서 1분마다 API 재요청 후 데이터·화면 다시 그리기 (백그라운드, 로딩 스피너 없음)
- **반응형**: 모바일·태블릿·데스크톱 브라우저 지원 (Tailwind sm/lg 브레이크포인트)

---

## 기술 스택

| 구분 | 스택 |
|------|------|
| 프론트엔드 | React 18, TypeScript, Vite, Tailwind CSS, Recharts, shadcn/ui, React Router |
| 백엔드 | Node.js, Express, cors |
| 데이터 | 네이버 금시세(일별·현재가), open.er-api.com(환율) |

---

## 실행 방법

**필요 환경**: Node.js 18+ (npm 포함)

### 1. 의존성 설치

```bash
# 루트 (프론트엔드)
npm install

# 백엔드
cd server && npm install && cd ..
```

### 2. 서버 구동 (백엔드, 터미널 1)

서버는 **인자만**으로 동작합니다 (포트·HTTPS·인증서 경로 모두 인자). 환경 변수는 사용하지 않습니다.

**사용법**

```text
node index.js [port]                                    → HTTP (port 생략 시 3001)
node index.js [port] --https --cert <인증서경로> --key <비밀키경로>  → HTTPS
```

#### 예시: HTTP

```bash
cd server

# 기본 포트 3001
node index.js
# 또는
npm run dev

# 포트 3002로 기동
node index.js 3002
npm run dev -- 3002
```

- **주소**: http://127.0.0.1:3001 (기본) 또는 http://127.0.0.1:3002

#### 예시: HTTPS (인증서 사용)

```bash
cd server

# 포트 3443, 인증서·비밀키 경로 지정
node index.js 3443 --https --cert ./certs/cert.pem --key ./certs/key.pem

# 기본 포트 3001로 HTTPS
node index.js --https --cert ./certs/cert.pem --key ./certs/key.pem
```

- **주소**: https://127.0.0.1:3443 (또는 지정한 포트)
- **인자**: `--https` 필수, `--cert <경로>`, `--key <경로>` 필수

자서명 인증서로 개발 시 Node 쪽 TLS 검증을 끄려면(개발용만):

```bash
NODE_TLS_REJECT_UNAUTHORIZED=0 node index.js 3443 --https --cert ./certs/cert.pem --key ./certs/key.pem
```

프론트에서 HTTPS API를 쓸 때는 `vite.config.ts`의 proxy `target`을 `https://127.0.0.1:3443`(또는 사용 포트)로 설정하세요.

#### 서버 제공 API

| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | `/api/market` | 시세·추천·예상가 전체 (MarketData JSON) |
| GET | `/api/health` | 헬스체크 (`{ ok: true }`) |

#### 서버 CORS

- **오리진**: `*` (모든 도메인 허용)
- **메서드**: `GET`, `OPTIONS` 만 허용 (프론트는 GET만 사용)
- **헤더**: `Accept`, `Origin` 허용

### 3. 프론트엔드 실행 (터미널 2)

```bash
npm run dev
```

- **주소**: http://127.0.0.1:8080
- `/api` 요청은 Vite 프록시로 `http://127.0.0.1:3001`로 전달됩니다.

### 한 터미널에서 실행 (선택)

```bash
cd server && node index.js &
npm run dev
```

---

## 주요 명령어

| 명령어 | 설명 |
|--------|------|
| `npm run build` | 프론트엔드 프로덕션 빌드 (`dist/`) |
| `npm run preview` | 빌드 결과물 로컬 미리보기 |
| `npm run lint` | ESLint 검사 (src + server) |
| `npm run lint:fix` | ESLint 자동 수정 |
| `npm run test` | Vitest 테스트 실행 |

---

## 프로젝트 구조

```
gold-advisor-ai/
├── src/                          # 프론트엔드
│   ├── components/               # Header, PriceCard, GoldPriceChart, AIRecommendation, MovingAveragePanel, MarketIndicators, ui/
│   ├── hooks/                    # use-mobile 등
│   ├── lib/                      # api.ts, goldCalculations.ts, utils.ts
│   ├── pages/                    # Index.tsx, NotFound.tsx
│   ├── test/                     # Vitest 설정·예제
│   ├── App.tsx, main.tsx
│   └── index.css
├── server/                       # 백엔드
│   ├── services/                 # goldService.js (시세·추천·예상가·함축 프리미엄 계산)
│   └── index.js                  # Express API (GET /api/market, GET /api/health)
├── public/                       # favicon.svg, placeholder.svg, robots.txt
├── docs/                         # 스크린샷(screenshot.png), SOURCE_ANALYSIS.md
└── index.html
```

---

## 배포

- **프론트엔드**: `npm run build` 후 `dist/`를 정적 호스팅(Vercel, Netlify, Firebase Hosting 등)에 배포.
- **백엔드**: Node 호스팅에서 `cd server && node index.js [port]` 실행. HTTPS 시 `node index.js [port] --https --cert <path> --key <path>` (환경 변수 없음, 인자만 사용).
- **연동**: 프로덕션에서 API를 다른 도메인으로 둘 경우, 프론트엔드 빌드 시 `VITE_API_URL`로 API 베이스 URL 지정 (예: `https://api.example.com`). 미설정 시 상대 경로 `/api` 사용(같은 호스트에서 프록시 필요).

---

## 면책

본 서비스는 투자 권유가 아니며, 표시된 가격은 참고용입니다. 실제 투자 결정은 개인의 판단과 책임 하에 이루어져야 합니다.
