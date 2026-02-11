/**
 * 금 시세 조회 및 계산 서비스 (goldService)
 *
 * 역할
 * - 국내·국제 금 시세 및 환율 수집 후 대시보드용 JSON 생성 (buildMarketData)
 * - 국내 1g 시세: 네이버 일별 시세 API(KRX 종가) 우선, 없으면 국내금 페이지 크롤링
 * - 국제금: 네이버 GCcv1(COMEX) USD/oz + open.er-api 환율로 원/g 환산
 * - 함축 국내 프리미엄: (국내가/스팟원화) - 1, -5%~25% 클램프
 *
 * 데이터 소스
 * - 일별 시세: m.stock front-api/marketIndex/prices (M04020000 국내, GCcv1 국제)
 * - 실시간/폴백: 네이버 금시세 HTML 크롤링, open.er-api.com 환율
 *
 * 네이버 차단 우회
 * - 요청마다 랜덤 User-Agent·Referer (getRandomNaverHeaders)
 * - 네이버 도메인 요청 전 400~900ms 지연, 그 외 150~450ms (fetchWithTimeoutRetry)
 * - 네이버 4건 요청을 0/400/800/1200ms 스태거링으로 동시 폭주 방지 (buildMarketData)
 *
 * @module server/services/goldService
 */
import fetch from 'node-fetch';
import https from 'https';

// -----------------------------------------------------------------------------
// 상수
// -----------------------------------------------------------------------------

/** 1 troy oz = 31.1035 g (국제 금 무게 단위) */
const OUNCE_TO_GRAM = 31.1035;
/** 국내 프리미엄 기본값 (함축 프리미엄 산출 불가 시 사용) */
const DOMESTIC_PREMIUM_DEFAULT = 0.015;
/** 외부 API 요청 타임아웃(ms) */
const FETCH_TIMEOUT_MS = 8000;

/** 원/달러 환율 API (open.er-api.com) */
const RATE_API = 'https://open.er-api.com/v6/latest/USD';
/** 네이버 모바일 주식 루트 (m.stock) */
const NAVER_ROOT = 'https://m.stock.naver.com/';
/** 네이버 파이낸스 PC 루트 */
const FINANCE_ROOT = 'https://finance.naver.com/';
const COMMON_HEADERS = {
  'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.6,en;q=0.5',
  'DNT': '1',
  'Upgrade-Insecure-Requests': '1',
  'Cache-Control': 'no-cache',
  'Pragma': 'no-cache',
};

/** 네이버 차단 우회: 요청마다 다른 User-Agent·Referer로 랜덤 사용 */
const NAVER_USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Linux; Android 13; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
];
const NAVER_REFERERS = [NAVER_ROOT, FINANCE_ROOT, 'https://m.stock.naver.com/marketindex/', 'https://finance.naver.com/marketindex/'];

/** 네이버 요청 시 호출마다 다른 UA·Referer 반환 (차단 우회) */
function getRandomNaverHeaders(accept = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8') {
  const ua = NAVER_USER_AGENTS[Math.floor(Math.random() * NAVER_USER_AGENTS.length)];
  const referer = NAVER_REFERERS[Math.floor(Math.random() * NAVER_REFERERS.length)];
  return {
    Accept: accept,
    'User-Agent': ua,
    Referer: referer,
    ...COMMON_HEADERS,
  };
}

const NAVER_HEADERS = {
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'User-Agent': NAVER_USER_AGENTS[0],
  'Referer': NAVER_ROOT,
  ...COMMON_HEADERS,
};
const PC_HEADERS = {
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Referer': FINANCE_ROOT,
  ...COMMON_HEADERS,
};

/** 네이버 국제금 페이지 (뉴욕상품거래소 COMEX 금 선물, USD/oz) */
const NAVER_INTERNATIONAL_GOLD_URL = 'https://m.stock.naver.com/marketindex/metals/GCcv1';
/** 네이버 국내금 페이지 (KRX 금시장, 원/g) */
const NAVER_DOMESTIC_GOLD_URL = 'https://m.stock.naver.com/marketindex/metals/M04020000';
/** 네이버(m.stock) 일별 시세 JSON API (KRX 금시장 종가) */
/** 네이버(m.stock) 일별 시세 JSON API 베이스 URL */
const NAVER_MARKETINDEX_PRICES_URL = 'https://m.stock.naver.com/front-api/marketIndex/prices';

/** HTTPS 에이전트 (keepAlive로 재사용, 타임아웃·재시도와 별도) */
const httpsAgent = new https.Agent({ keepAlive: true, maxSockets: 10, keepAliveMsecs: 10_000 });

// -----------------------------------------------------------------------------
// 유틸: 지연, 타임아웃 fetch, 재시도
// -----------------------------------------------------------------------------

/**
 * 지정 ms만큼 대기 (재시도 백오프 등에 사용).
 * @param {number} ms - 밀리초
 * @returns {Promise<void>}
 */
function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * 네이버 크롤링 안정화를 위한 fetch 래퍼
 * - 요청 전 지연(jitter): 네이버 도메인은 400~900ms, 그 외 150~450ms (차단 우회)
 * - 403/429/5xx 에 대해 제한적으로 재시도
 */
async function fetchWithTimeoutRetry(url, opts = {}, retries = 2) {
  const method = (opts.method ?? 'GET').toUpperCase();
  if (method === 'GET') {
    const isNaver = typeof url === 'string' && (url.includes('naver.com') || url.includes('naver.co.kr'));
    const minMs = isNaver ? 400 : 150;
    const rangeMs = isNaver ? 500 : 300;
    await sleep(minMs + Math.floor(Math.random() * rangeMs));
  }

  let lastRes = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetchWithTimeout(url, opts);
    lastRes = res;
    if (res.ok) return res;

    // 차단/레이트리밋/일시 장애는 재시도
    const retryable = [403, 429, 500, 502, 503, 504].includes(res.status);
    if (!retryable || attempt === retries) return res;

    // 백오프 (0.8s, 1.6s, 3.2s ...)
    const backoff = 800 * Math.pow(2, attempt);
    await sleep(backoff + Math.floor(Math.random() * 250));
  }
  return lastRes;
}

/**
 * 네이버(m.stock) 국내금 "일별 시세" JSON → 날짜별 종가(원/g) 추출
 * - 내부 API: /front-api/marketIndex/prices?category=metals&reutersCode=M04020000&page=1
 * - 사용자가 보는 일별 시세(예: 231,870 / 235,440 / ...)와 동일한 종가 데이터를 제공한다.
 * @returns {Promise<Array<{ date: string, price1g: number }>|null>} 과거→최근 순 7일치, null이면 실패
 */
async function fetchNaverDomesticGoldDailyPrices() {
  try {
    const url = new URL(NAVER_MARKETINDEX_PRICES_URL);
    url.searchParams.set('category', 'metals');
    url.searchParams.set('reutersCode', 'M04020000');
    url.searchParams.set('page', '1');

    const res = await fetchWithTimeoutRetry(url.toString(), { headers: getRandomNaverHeaders('application/json') }, 2);
    if (!res.ok) return null;
    const data = await res.json();
    const list = Array.isArray(data?.result) ? data.result : [];
    const rows = [];
    for (const it of list) {
      const localTradedAt = it?.localTradedAt; // 2026-02-06T00:00:00+09:00
      const closePrice = it?.closePrice; // "231,530"
      if (!localTradedAt || !closePrice) continue;
      const dateStr = String(localTradedAt).slice(0, 10);
      const price1g = Math.round(Number(String(closePrice).replace(/,/g, '')));
      if (price1g >= 100000 && price1g <= 500000) rows.push({ date: dateStr, price1g });
    }
    if (rows.length < 2) return null;
    // API는 최신→과거 순이므로, 최근 7개를 뽑아 과거→최근으로 정렬
    return rows.slice(0, 7).reverse();
  } catch {
    return null;
  }
}

/**
 * 네이버(m.stock) 국제금(GCcv1) "일별 시세" JSON → 날짜별 종가(USD/oz) 추출
 * - 내부 API: /front-api/marketIndex/prices?category=metals&reutersCode=GCcv1&page=1
 * - 미국 거래일 기준 날짜(localTradedAt)로 반환됨.
 * @returns {Promise<Array<{ date: string, priceUsdOz: number }>|null>} 과거→최근 순 7일치, null이면 실패
 */
async function fetchNaverInternationalGoldDailyPrices() {
  try {
    const url = new URL(NAVER_MARKETINDEX_PRICES_URL);
    url.searchParams.set('category', 'metals');
    url.searchParams.set('reutersCode', 'GCcv1');
    url.searchParams.set('page', '1');

    const res = await fetchWithTimeoutRetry(url.toString(), { headers: getRandomNaverHeaders('application/json') }, 2);
    if (!res.ok) return null;
    const data = await res.json();
    const list = Array.isArray(data?.result) ? data.result : [];
    const rows = [];
    for (const it of list) {
      const localTradedAt = it?.localTradedAt; // 2026-02-05T16:00:00-06:00
      const closePrice = it?.closePrice; // "4,889.50"
      if (!localTradedAt || !closePrice) continue;
      const dateStr = String(localTradedAt).slice(0, 10);
      const priceUsdOz = Number(String(closePrice).replace(/,/g, ''));
      if (priceUsdOz >= 1500 && priceUsdOz <= 6000) rows.push({ date: dateStr, priceUsdOz });
    }
    if (rows.length < 2) return null;
    return rows.slice(0, 7).reverse();
  } catch {
    return null;
  }
}

/** YYYY-MM-DD 기준 전일 문자열 반환 */
function prevDay(dateStr) {
  const d = new Date(dateStr + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** 현재 날짜를 KST(Asia/Seoul) 기준 YYYY-MM-DD로 반환 (일별 API·차트 오늘 비교용) */
function todayKST() {
  const s = new Date().toLocaleString('en-CA', { timeZone: 'Asia/Seoul' });
  return s.slice(0, 10);
}

/**
 * 네이버 국제금(GCcv1) 페이지 크롤링 → USD/oz 가격 추출
 * 예: "4,097.30USD/OZS" → 4097.30
 * @returns {Promise<number|null>} 1oz당 USD 또는 null
 */
async function fetchNaverInternationalGold() {
  try {
    const res = await fetchWithTimeoutRetry(NAVER_INTERNATIONAL_GOLD_URL, { headers: getRandomNaverHeaders() }, 2);
    if (!res.ok) return null;
    const html = await res.text();
    // USD/OZS 또는 USD/OZ 형식: 숫자(쉼표 가능) + 소수점
    const m = html.match(/([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]+)?)\s*USD\/OZS?/i);
    if (m) {
      const n = Number(m[1].replace(/,/g, ''));
      if (n >= 1500 && n <= 6000) return n; // 합리적 범위
    }
    // 대안: "전일" 근처 숫자(USD 가격) 또는 숫자.숫자 USD 패턴
    const alt = html.match(/([2-4],[0-9]{3}\.[0-9]{2})/);
    if (alt) {
      const n = Number(alt[1].replace(/,/g, ''));
      if (n >= 1500 && n <= 6000) return n;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * 네이버 국내금(M04020000) 페이지 크롤링 → 원/g 현재가·전일가·시가·고가·저가 추출
 * 페이지에 있는 일일 정보만 사용 (전일, 시가, 고가, 저가, 현재가)
 * @returns {Promise<{ price1g: number, prev1g?: number, openPrice?: number, highPrice?: number, lowPrice?: number }|null>}
 */
async function fetchNaverDomesticGold() {
  try {
    const res = await fetchWithTimeoutRetry(NAVER_DOMESTIC_GOLD_URL, { headers: getRandomNaverHeaders() }, 2);
    if (!res.ok) return null;
    const html = await res.text();
    const numPattern = /([0-9]{1,3}(?:,[0-9]{3})+)|([0-9]{2,6})/g;
    const toNum = (s) => Number(String(s).replace(/,/g, ''));

    let price1g = null;
    const currentM = html.match(/([0-9]{1,3}(?:,[0-9]{3})+)\s*원\s*\/\s*g/i) || html.match(/([0-9]{2,6})\s*원\s*\/\s*g/i);
    if (currentM) price1g = toNum(currentM[1]);
    if (price1g == null) {
      const domesticSection = html.indexOf('국내') !== -1 ? html.slice(html.indexOf('국내'), html.indexOf('국내') + 800) : html;
      const nums = (domesticSection.match(/([0-9]{1,3}(?:,[0-9]{3})+)/g) || []).map(s => toNum(s)).filter(n => n >= 200000 && n <= 350000);
      if (nums.length) price1g = nums[0];
    }
    if (price1g == null || price1g < 100000 || price1g > 500000) return null;

    let prev1g;
    const prevM = html.match(/전일\s*([0-9]{1,3}(?:,[0-9]{3})+)/) || html.match(/전일\s*([0-9]{2,6})/);
    if (prevM) prev1g = toNum(prevM[1]);

    let openPrice;
    const openM = html.match(/시가\s*([0-9]{1,3}(?:,[0-9]{3})+)/) || html.match(/시가\s*([0-9]{2,6})/);
    if (openM) openPrice = toNum(openM[1]);

    let highPrice;
    const highM = html.match(/고가\s*([0-9]{1,3}(?:,[0-9]{3})+)/) || html.match(/고가\s*([0-9]{2,6})/);
    if (highM) highPrice = toNum(highM[1]);

    let lowPrice;
    const lowM = html.match(/저가\s*([0-9]{1,3}(?:,[0-9]{3})+)/) || html.match(/저가\s*([0-9]{2,6})/);
    if (lowM) lowPrice = toNum(lowM[1]);

    return { price1g, prev1g, openPrice, highPrice, lowPrice };
  } catch {
    return null;
  }
}

/**
 * 타임아웃이 적용된 fetch 래퍼.
 * FETCH_TIMEOUT_MS 내 응답 없으면 AbortController로 요청 중단.
 * @param {string} url - 요청 URL
 * @param {RequestInit} [opts] - fetch 옵션 (headers, method 등)
 * @returns {Promise<Response>}
 */
function fetchWithTimeout(url, opts = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  const agent = url.startsWith('https://') ? httpsAgent : undefined;
  return fetch(url, { ...opts, agent, signal: ctrl.signal })
    .finally(() => clearTimeout(t));
}

/**
 * 원/달러 환율(KRW per 1 USD) 조회.
 * exchangerate-api 사용. 실패 시 null 반환.
 * @returns {Promise<number|null>} KRW/USD 환율 또는 null
 */
export async function fetchExchangeRate() {
  try {
    const res = await fetchWithTimeout(RATE_API);
    if (!res.ok) return null;
    const data = await res.json();
    // open.er-api.com 응답: { result: 'success', rates: { KRW: 13xx.x } }
    return data?.rates?.KRW ?? null;
  } catch {
    return null;
  }
}

/**
 * 국내 순금 1g 원화 가격 계산.
 * 공식: (국제가 1oz / 31.1035) × 환율 × (1 + 국내프리미엄)
 * @param {number} xauUsd - 국제 금가 1oz당 USD
 * @param {number} krwPerUsd - 원/달러 환율
 * @param {number} [premium=0.015] - 국내 프리미엄 비율 (0.015 = 1.5%)
 * @returns {number} 원화 1g 가격 (반올림 정수)
 */
export function calculateDomesticPrice1g(xauUsd, krwPerUsd, premium = DOMESTIC_PREMIUM_DEFAULT) {
  const price1g = (xauUsd / OUNCE_TO_GRAM) * krwPerUsd * (1 + premium);
  return Math.round(price1g);
}

/**
 * 이동평균(MA) 계산.
 * 기간보다 데이터가 부족하면 마지막 가격을 그대로 반환.
 * @param {number[]} prices - 가격 배열 (과거 → 최근 순)
 * @param {number} period - 기간 (예: 5일, 20일)
 * @returns {number} 기간 내 평균 가격
 */
function calculateMA(prices, period) {
  if (!prices.length || prices.length < period) return prices[prices.length - 1] ?? 0;
  const slice = prices.slice(-period);
  return slice.reduce((a, b) => a + b, 0) / period;
}

/**
 * 현재가와 이동평균선 기준 매수/관망/매도 추천.
 * - 현재가 < MA5 && < MA20 → 매수 추천
 * - 현재가 > MA5 && > MA20 → 매도 고려
 * - 그 외 → 관망
 * @param {number} current - 현재 1g 가격
 * @param {number} ma5 - 5일 이동평균
 * @param {number} ma20 - 20일(또는 7일) 이동평균
 * @returns {'buy'|'hold'|'sell'}
 */
function getRecommendation(current, ma5, ma20) {
  if (current < ma5 && current < ma20) return 'buy';
  if (current > ma5 && current > ma20) return 'sell';
  return 'hold';
}

/**
 * 다음 거래일 예상 가격 및 변동률 계산.
 * 최근 4일 변동률 평균에 dxyEffect(달러 강세 시 음수)를 더해 추세 반영.
 * @param {number[]} prices - 1g 가격 배열 (과거 → 최근)
 * @param {number} [dxyEffect=0] - 달러 지수 영향 (-값이면 금가 상승 방향)
 * @returns {{ predictedPrice: number, changePercent: number }}
 */
function predictNext(prices, dxyEffect = 0) {
  if (!prices || prices.length < 2) return { predictedPrice: prices?.[prices.length - 1] ?? 0, changePercent: 0 };
  const recent = prices.slice(-4);
  let total = 0;
  for (let i = 1; i < recent.length; i++) {
    total += (recent[i] - recent[i - 1]) / recent[i - 1];
  }
  const avg = total / (recent.length - 1);
  const current = prices[prices.length - 1];
  const change = avg + dxyEffect;
  return {
    predictedPrice: Math.round(current * (1 + change)),
    changePercent: change * 100,
  };
}

/**
 * 대시보드용 시세 데이터 한 번에 생성.
 *
 * 1) 병렬 수집: 국제금(GCcv1), 국내금(M04020000), 환율(open.er-api), 국내/국제 일별 시세
 * 2) 현재가: 국내 1g는 일별 API 마지막 종가 우선, 없으면 크롤링·폴백 계산
 * 3) 함축 프리미엄: (국내가/스팟원화)-1, -5%~25% 클램프
 * 4) 7일 히스토리, 전일대비, MA5/MA20(7일이면 7일 이평), 추천(buy/hold/sell), 내일 예상가·예측 시계열
 *
 * @returns {Promise<Object>} currentPrice, historicalPrices, priceChange, ma5, ma20, recommendation, predictedPrice, predictedSeries, source 등
 */
/** ms 후에 resolve하는 Promise (네이버 요청 스태거링용) */
function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export async function buildMarketData() {
  const now = new Date();
  const today = todayKST();

  // 1) 외부 데이터 수집 — 환율은 즉시, 네이버 4건은 400ms 간격으로 스태거 (동시 폭주 방지·차단 우회)
  const pRate = fetchExchangeRate();
  const pIntl = delay(0).then(() => fetchNaverInternationalGold());
  const pDom = delay(400).then(() => fetchNaverDomesticGold());
  const pDomDaily = delay(800).then(() => fetchNaverDomesticGoldDailyPrices());
  const pIntlDaily = delay(1200).then(() => fetchNaverInternationalGoldDailyPrices());
  const [naverInternational, naverDomestic, krwPerUsd, dailyQuote, internationalDaily] = await Promise.all([
    pIntl,
    pDom,
    pRate,
    pDomDaily,
    pIntlDaily,
  ]);
  const dailyQuoteSource = dailyQuote != null && dailyQuote.length >= 2 ? 'naver(m.stock 일별시세 front-api)' : null;
  // 국제금 일별: 날짜 → USD/oz 맵 (국내 일별과 날짜 매칭용)
  const internationalByUsDate = Object.create(null);
  if (internationalDaily != null) {
    for (const row of internationalDaily) internationalByUsDate[row.date] = row.priceUsdOz;
  }

  const xauUsd = naverInternational != null ? Number(naverInternational) : 2650;
  const krw = krwPerUsd != null ? Number(krwPerUsd) : 1468;

  // 2) 현재 국내 1g: 일별 API 마지막 종가 우선, 없으면 크롤링·폴백 계산 (상단·차트·전일대비 통일)
  let domesticPrice1g =
    dailyQuote != null && dailyQuote.length >= 1
      ? dailyQuote[dailyQuote.length - 1].price1g
      : naverDomestic?.price1g;
  if (domesticPrice1g == null) domesticPrice1g = Math.round((xauUsd / OUNCE_TO_GRAM) * krw * (1 + DOMESTIC_PREMIUM_DEFAULT));
  domesticPrice1g = Number(domesticPrice1g);
  const prev1g = naverDomestic?.prev1g;

  // 3) 함축 국내 프리미엄: (국내가/스팟원화)-1, -5%~25% 클램프
  const spotPricePerGramKRW = (xauUsd / OUNCE_TO_GRAM) * krw;
  const domesticPremium =
    spotPricePerGramKRW > 0 && domesticPrice1g > 0
      ? Math.max(-0.05, Math.min(0.25, domesticPrice1g / spotPricePerGramKRW - 1))
      : DOMESTIC_PREMIUM_DEFAULT;

  // 4) 7일 히스토리: 일별 API 있으면 사용, 없으면 가짜 7일 생성
  let historicalPrices = [];
  if (dailyQuote != null && dailyQuote.length >= 2) {
    historicalPrices = dailyQuote.map((row) => {
      const usDateForRow = prevDay(row.date);
      const intlUsd = internationalByUsDate[usDateForRow] ?? internationalByUsDate[row.date] ?? xauUsd;
      return {
        date: row.date,
        internationalPrice: Math.round(xauUsd * 100) / 100,
        internationalPriceUsdOz: Math.round(intlUsd * 100) / 100,
        exchangeRate: Math.round(krw * 10) / 10,
        domesticPrice1g: row.price1g,
        domesticPrice375g: Math.round(row.price1g * 3.75),
      };
    });
    const lastIdx = historicalPrices.length - 1;
    // 마지막 행은 일별 API와 동일 값 유지(이미 row.price1g 반영). 국제금만 실시간으로 갱신.
    if (lastIdx >= 0 && naverInternational != null) {
      historicalPrices[lastIdx].internationalPriceUsdOz = Math.round(Number(naverInternational) * 100) / 100;
    }
  }
  if (historicalPrices.length < 2) {
    const basePrice = prev1g != null ? prev1g : domesticPrice1g;
    historicalPrices = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const p = i === 0 ? domesticPrice1g : basePrice;
      historicalPrices.push({
        date: dateStr,
        internationalPrice: Math.round(xauUsd * 100) / 100,
        internationalPriceUsdOz: Math.round(xauUsd * 100) / 100,
        exchangeRate: Math.round(krw * 10) / 10,
        domesticPrice1g: p,
        domesticPrice375g: Math.round(p * 3.75),
      });
    }
  }

  // 5) 현재가·전일대비·MA·추천·내일 예상가·예측 시계열
  const currentPrice = {
    date: today,
    internationalPrice: Math.round(xauUsd * 100) / 100,
    internationalPriceUsdOz: Math.round(xauUsd * 100) / 100,
    exchangeRate: Math.round(krw * 10) / 10,
    spotPricePerGramKRW: Math.round(spotPricePerGramKRW),
    domesticPremium,
    domesticPrice1g,
    domesticPrice375g: Math.round(domesticPrice1g * 3.75),
  };

  const prices1g = historicalPrices.map((p) => p.domesticPrice1g);
  const prev = historicalPrices[historicalPrices.length - 2];
  const priceChange = currentPrice.domesticPrice1g - (prev?.domesticPrice1g ?? currentPrice.domesticPrice1g);
  const priceChangePercent = prev?.domesticPrice1g
    ? (priceChange / prev.domesticPrice1g) * 100
    : 0;

  const ma5 = calculateMA(prices1g, 5);
  const ma20 = calculateMA(prices1g, Math.min(7, prices1g.length));
  const recommendation = getRecommendation(currentPrice.domesticPrice1g, ma5, ma20);
  const { predictedPrice, changePercent: predictedChangePercent } = predictNext(prices1g, -0.0002);
  const predictedPrice375g = Math.round(predictedPrice * 3.75);

  // 예측 시세 시계열: 과거→최근 누적 구간에서 MA5로 스무딩한 값을 차트 예측선으로 사용
  const predictedSeries = historicalPrices.map((p, idx) => {
    const arr = historicalPrices.slice(0, idx + 1).map(x => x.domesticPrice1g);
    return idx >= 4 ? calculateMA(arr, 5) : null;
  });

  return {
    currentPrice,
    priceChange,
    priceChangePercent,
    historicalPrices,
    ma5,
    ma20,
    recommendation,
    predictedPrice,
    predictedPrice375g,
    predictedChangePercent,
    predictedSeries,
    source: {
      goldPrice: naverInternational != null ? 'naver(국제금 GCcv1)' : 'default',
      exchangeRate: krwPerUsd != null ? 'open.er-api' : 'default',
      history: dailyQuoteSource ?? (prev1g != null ? 'naver(전일·현재가)' : 'naver(현재가)'),
      domesticOverride: naverDomestic != null ? 'naver(국내금 M04020000)' : undefined,
    },
  };
}
