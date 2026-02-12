# 금 시세 AI 대시보드 — 소스 분석

## 1. 전체 아키텍처

```
[브라우저]  ←→  [Vite 프론트엔드 :8080]  ←→  [Express API :9443]  ←→  [외부 API]
                    │                              │
                    │  GET /api/market             │  buildMarketData()
                    │  (5초 타임아웃)               │  → 네이버·환율 병렬 수집
                    │                              │  → 현재가·히스토리·MA·추천·예상가 계산
                    │  MarketData JSON             │
                    ▼                              ▼
              Index.tsx (5초마다 재요청)      goldService.js
              → 4패널·차트·시장지표
```

- **프론트엔드**: React + Vite + TypeScript. 시세는 **API만** 사용(크롤링 없음).
- **백엔드**: Node.js + Express. `/api/market` 호출 시 **goldService.buildMarketData()** 한 번 실행.
- **데이터 흐름**: 외부(네이버·환율 API) → 서버 집계·계산 → JSON → 프론트 표시·5초 주기 재요청.

---

## 2. 백엔드 (server/)

### 2.1 진입점 — `server/index.js`

| 항목 | 설명 |
|------|------|
| **역할** | Express 앱 생성, CORS·JSON 미들웨어, 라우트 등록, 포트 리스닝 |
| **포트·HTTPS** | **인자만** 사용 (환경 변수 없음). `node index.js [port]` 또는 `node index.js [port] --https --cert <path> --key <path>` |
| **GET /api/market** | `buildMarketData()` 호출 → 성공 시 JSON 반환, 실패 시 500 + 에러 메시지 |
| **GET /api/health** | 항상 `{ ok: true }` 반환 (로드밸런서·모니터링용) |

- 시세·추천·예상가 등 **모든 대시보드 데이터**는 `/api/market` 한 번에 제공.

---

### 2.2 시세·계산 서비스 — `server/services/goldService.js`

**역할**: 외부 데이터 수집 + 현재가·히스토리·이동평균·추천·내일 예상가·함축 프리미엄 계산 후 **한 덩어리 JSON**으로 반환.

#### 2.2.1 데이터 수집 (병렬)

`buildMarketData()` 안에서 **Promise.all**로 5개를 동시에 요청:

| 함수 | 소스 | 반환 |
|------|------|------|
| `fetchNaverInternationalGold()` | 네이버 국제금(GCcv1) HTML | USD/oz 1개 또는 null |
| `fetchNaverDomesticGold()` | 네이버 국내금(M04020000) HTML | 원/g 현재가·전일가 등 또는 null |
| `fetchExchangeRate()` | 네이버 FX_USDKRW → investing → open.er-api | KRW/USD + 변동·시각·실시간(네이버 성공 시) |
| `fetchNaverDomesticGoldDailyPrices()` | m.stock front-api (M04020000) | 10일치 { date, price1g } 또는 null |
| `fetchNaverInternationalGoldDailyPrices()` | m.stock front-api (GCcv1) | 10일치 { date, priceUsdOz } 또는 null |

- **일별 시세**: 네이버 `front-api/marketIndex/prices` JSON (국내 KRX 종가, 국제 COMEX 종가).
- **환율**: 네이버 m.stock FX_USDKRW 우선(변동·시각·실시간), 실패 시 investing.com → open.er-api. **실시간/폴백**: 국제금·국내금 HTML 크롤링, 환율 실패 시 1468 등 기본값.

#### 2.2.2 네트워크·재시도

- **fetchWithTimeout(url, opts)**: 8초 타임아웃(AbortController), HTTPS keepAlive 에이전트 사용.
- **fetchWithTimeoutRetry(url, opts, retries)**: GET 전 150~450ms 지연, 403/429/5xx 시 최대 2회 재시도, 백오프 0.8s·1.6s 등.

#### 2.2.3 현재가 결정

- **국내 1g**:  
  - **우선**: 일별 API(`dailyQuote`) 마지막 행의 `price1g` (사용자가 보는 일별 시세와 동일).  
  - 없으면: 국내금 크롤링 `price1g` → 그래도 없으면 `(국제가/31.1035)×환율×(1+1.5%)` 로 계산.
- **국제가(XAU/USD)**: 네이버 국제금 크롤링 값 또는 2650 등 기본값.
- **환율**: 네이버 m.stock FX_USDKRW 우선, 실패 시 investing·open.er-api 또는 1468.

#### 2.2.4 함축 국내 프리미엄

- **공식**: `(국내가 1g / 스팟 원화 1g) - 1`  
  스팟 원화 1g = `(국제가 USD/oz / 31.1035) × 환율`.
- **클램프**: -5% ~ 25%.  
  스팟 또는 국내가가 없으면 1.5% 기본값 사용.

#### 2.2.5 10일 히스토리

- **일별 API 성공 시**: `dailyQuote`를 과거→최근 순으로 쓰고, 날짜별로 국제금 일별(USD/oz) 매칭(`prevDay` 등으로 미국 거래일 보정). 마지막 행 국제금만 실시간 크롤링 값으로 갱신.
- **일별 API 실패 시**: 오늘 포함 10일 가짜 시계열 생성(현재가·basePrice 반복).

#### 2.2.6 계산·추천·예상가

- **전일 대비**: `priceChange` = 현재 1g - 전일 1g, `priceChangePercent` = 전일 대비 변동률.
- **MA5**: 최근 5일 1g 가격 평균.  
  **MA20**: 데이터가 10일뿐이면 **10일 이평** (이름만 MA20, 차트·4번째 패널과 통일).
- **추천 (getRecommendation)**  
  - 현재가 < MA5 이고 < MA20 → `'buy'`  
  - 현재가 > MA5 이고 > MA20 → `'sell'`  
  - 그 외 → `'hold'`
- **내일 예상가 (predictNext)**  
  - 최근 4일 변동률 평균 + `dxyEffect`(-0.0002 등) 반영  
  - `predictedPrice`, `predictedChangePercent` 반환.
- **예측 시계열 (predictedSeries)**  
  - 과거→최근 누적 구간으로 **MA5** 계산한 값을 차트용 예측선으로 사용.

#### 2.2.7 반환 JSON 구조 (요약)

- `currentPrice`: date, internationalPrice, internationalPriceUsdOz, exchangeRate, spotPricePerGramKRW, **domesticPremium**, domesticPrice1g, domesticPrice375g
- `historicalPrices`: 10일치 일별 (date, 국제가, 환율, domesticPrice1g, domesticPrice375g 등)
- `priceChange`, `priceChangePercent`
- `ma5`, `ma20`
- `recommendation`: 'buy' | 'hold' | 'sell'
- `predictedPrice`, `predictedPrice375g`, `predictedChangePercent`, `predictedSeries`
- `source`: goldPrice, exchangeRate, history, domesticOverride (실제/폴백 표시용)

---

## 3. 프론트엔드 (src/)

### 3.1 진입·라우팅

- **main.tsx**: React 루트, `App` 렌더.
- **App.tsx**:  
  - `TooltipProvider` + `Sonner`(토스트).  
  - `BrowserRouter` → `/` → **Index**, 그 외 → **NotFound**.

### 3.2 API 연동 — `src/lib/api.ts`

- **getMarketData()**:  
  - `GET ${API_BASE}/api/market` (API_BASE = `VITE_API_URL` 또는 빈 문자열 → Vite 프록시).  
  - AbortController로 **5초 타임아웃**.  
  - 4xx/5xx 또는 예외 시 **null** 반환.  
  - 성공 시 **normalizeMarketData(raw)** 호출:  
    - `currentPrice`, `historicalPrices` 각 항목에 `domesticPrice375g` 없으면 1g×3.75 반올림으로 채움.  
  - 반환 타입: `MarketData | null`.

### 3.3 타입·계산 — `src/lib/goldCalculations.ts`

- **타입**: `GoldPrice`, `DataSourceInfo`, `MarketData` (API 응답과 동일 구조).
- **상수**: OUNCE_TO_GRAM(31.1035), DOMESTIC_PREMIUM(0.015).
- **계산**:  
  - 국내 1g/3.75g(프리미엄 포함), 스팟 원화(프리미엄 제외),  
  - 이동평균(calculateMA), 추천(getRecommendation), 내일 예상가(predictTomorrowPrice).  
- **포맷**: formatKRW(원화), formatPercent(변동률).  
- 대시보드 표시는 **서버에서 내려준 값**을 쓰고, 위 함수들은 보조·검증용.

### 3.4 메인 페이지 — `src/pages/Index.tsx`

- **상태**: marketData, lastUpdated, loading, usedFallback, serverSource.
- **loadData(silent)**  
  - `getMarketData()` 호출.  
  - `silent === true`: 로딩 스피너 없이 상태만 갱신(1분 주기용).  
  - 성공 시 marketData·serverSource 갱신, 실패 시 null·오류 화면 유지.  
  - 마지막 갱신 시각(lastUpdated) 항상 갱신.
- **useEffect**  
  - 마운트 시 `loadData()` 1회.  
  - 별도 useEffect로 **1분마다 loadData(true)** 호출 후 정리 시 clearInterval.
- **화면 분기**  
  - 로딩 중이고 marketData 없음 → 로딩 UI.  
  - marketData 없음(API 실패) → 오류 메시지 + "다시 시도" 버튼(loadData 호출).  
  - marketData 있음 → **Header** + **4패널** + **차트** + **시장 지표** + 푸터.

### 3.5 상단 4패널 (grid)

1. **실제 현재 시세**  
   - 소스 라벨(실시간 API/참고용 등).  
   - **PriceCard**: 순금 1g, priceChange, priceChangePercent, isMain, embedded.

2. **예측 시세**  
   - **PriceCard**: 내일 예상 1g, 예상가−현재가, predictedChangePercent, embedded.

3. **AI 분석 리포트**  
   - **AIRecommendation**: recommendation, predictedPrice, predictedChangePercent, embedded.  
   - 매수=빨강, 매도=파랑, 관망=금색. 메시지 + 내일 예상가 표시.

4. **이평선·현재가**  
   - **MovingAveragePanel**: ma5, ma20, currentPrice(domesticPrice1g).  
   - 차트 범례(MA5 (5일), MA20 (20일))와 동일 명칭.

- 1·2·4번 패널은 하단 여백용 flex-1 spacer로 높이 맞춤(items-stretch).

### 3.6 차트 — `src/components/GoldPriceChart.tsx`

- **데이터**: historicalPrices + (선택) 내일 포인트(predictedPrice, currentPrice1g, currentInternationalUsdOz, currentExchangeRate).
- **라인**: 국내 시세(원/g), 국제금(원/g 환산, 금일 환율), 예측 시세(내일), MA5 (5일), MA20 (20일).  
  MA20은 10일 데이터일 때 2~10일 **확장 이평**으로 그려서 라인이 보이도록 함.
- **Y축**: 단일(원화). 국제금은 환율로 원/g 환산해 같은 축에 표시.
- **툴팁**: 국제금 라인은 환산 원화 + 원본 USD/oz 표시.

### 3.7 시장 지표 — `src/components/MarketIndicators.tsx`

- **currentPrice** 기준: 국제 금 시세(XAU/USD), 국제금 원화 환산(1g), 원/달러 환율, **국내 프리미엄**(API에서 내려준 함축 프리미엄 %, 없으면 1.5%).
- 하단에 국내 1g 시세 공식 안내.

### 3.8 기타 컴포넌트

- **Header**: 로고·타이틀, lastUpdated, 새로고침 버튼, isFallbackData 시 "참고 데이터" 배지.
- **PriceCard**: 제목·가격·변동·변동률, isMain(금색 강조), embedded(카드 없이 내용만). 상승=빨강, 하락=파랑.

---

## 4. 데이터 흐름 요약

1. **브라우저** → `GET /api/market` (직접 또는 Vite 프록시).
2. **Express** → `buildMarketData()` 1회 실행.
3. **goldService**  
   - 네이버(국내/국제 일별·HTML) + 환율 API 병렬 수집.  
   - 국내 1g = 일별 API 마지막 종가 우선.  
   - 함축 프리미엄 = (국내가/스팟원화)−1, -5%~25% 클램프.  
   - 10일 히스토리, 전일대비, MA5·MA20(10일이면 10일 이평), buy/hold/sell, 내일 예상가·예측 시계열 계산.  
   - JSON 한 번에 반환.
4. **프론트**  
   - getMarketData() → normalizeMarketData() → Index state 갱신.  
   - 1분마다 loadData(true)로 재요청·갱신.  
   - 4패널·차트·시장 지표는 모두 이 **MarketData** 기준으로 렌더.

---

## 5. 주요 상수·공식

| 항목 | 값 또는 공식 |
|------|------------------|
| 1 oz (troy) | 31.1035 g |
| 국내 1g 시세 (이론) | (국제가 USD/oz / 31.1035) × 환율 × (1 + 국내 프리미엄) |
| 함축 프리미엄 | (국내가 1g / 스팟 원화 1g) - 1, -5%~25% 클램프 |
| 스팟 원화 1g | (국제가 USD/oz / 31.1035) × 환율 |
| 1돈(3.75g) | domesticPrice1g × 3.75 반올림 |
| 추천 | 현재가 < MA5 && < MA20 → buy, 현재가 > MA5 && > MA20 → sell, 그 외 hold |
| 내일 예상가 | 최근 4일 변동률 평균 + dxyEffect(-0.0002 등) 반영 |

이 문서는 현재 소스 구조와 동작을 기준으로 작성되었습니다.
