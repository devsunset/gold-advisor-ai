/**
 * 금 시세 조회 및 계산 서비스
 * - 외부 API: 금 가격(XAU/USD), 원/달러 환율
 * - 국내 1g 시세 계산, 이동평균, 매수/관망/매도 추천, 다음 거래일 예상가
 */
import fetch from 'node-fetch';

/** 1 troy oz = 31.1035 g (국제 금 무게 단위) */
const OUNCE_TO_GRAM = 31.1035;
/** 국내 프리미엄 1.5% (수급·거래비용 반영) */
const DOMESTIC_PREMIUM = 0.015;
/** 외부 API 요청 타임아웃(ms). 초과 시 실패 처리하여 서버 멈춤 방지 */
const FETCH_TIMEOUT_MS = 6000;

const GOLD_API = 'https://freegoldapi.com/data/latest.json';
const RATE_API = 'https://api.exchangerate-api.com/v4/latest/USD';

/**
 * 타임아웃이 적용된 fetch 래퍼.
 * 지정 시간 내 응답 없으면 AbortController로 요청 중단 후 reject.
 * @param {string} url - 요청 URL
 * @param {RequestInit} [opts] - fetch 옵션 (headers 등)
 * @returns {Promise<Response>}
 */
function fetchWithTimeout(url, opts = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  return fetch(url, { ...opts, signal: ctrl.signal })
    .finally(() => clearTimeout(t));
}

/**
 * 국제 금 시세(XAU/USD, 1oz 기준) 조회.
 * FreeGoldAPI 응답이 배열이면 마지막 항목의 price 사용, 객체면 price/Price/xau 사용.
 * 실패 시 null 반환 (예외 없음).
 * @returns {Promise<number|null>} 1oz당 USD 가격 또는 null
 */
export async function fetchGoldPrice() {
  try {
    const res = await fetchWithTimeout(GOLD_API, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const data = await res.json();
    if (Array.isArray(data) && data.length) return data[data.length - 1]?.price ?? null;
    return data?.price ?? data?.Price ?? data?.xau ?? null;
  } catch {
    return null;
  }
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
 * @param {number} [premium=DOMESTIC_PREMIUM] - 국내 프리미엄 비율 (0.015 = 1.5%)
 * @returns {number} 원화 1g 가격 (반올림 정수)
 */
export function calculateDomesticPrice1g(xauUsd, krwPerUsd, premium = DOMESTIC_PREMIUM) {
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
 * 1) 금가·환율 API 병렬 호출 (실패 시 기본값: XAU 2650, KRW 1380 사용)
 * 2) 오늘 기준 1g 가격 및 최근 7일 히스토리 생성 (과거일은 약간의 변동으로 시뮬레이션)
 * 3) 전일 대비 변동, MA5/MA20, 추천, 예상가 계산 후 반환
 * @returns {Promise<Object>} currentPrice, priceChange, priceChangePercent, historicalPrices, ma5, ma20, recommendation, predictedPrice, predictedChangePercent
 */
export async function buildMarketData() {
  const [goldPrice, exchangeRate] = await Promise.all([
    fetchGoldPrice(),
    fetchExchangeRate(),
  ]);

  const xau = goldPrice != null
    ? (typeof goldPrice === 'object' ? (goldPrice.USD ?? goldPrice.usd ?? Object.values(goldPrice)[0]) : goldPrice)
    : 2650;
  const krw = exchangeRate != null ? Number(exchangeRate) : 1380;

  const price1g = calculateDomesticPrice1g(xau, krw);
  const now = new Date();
  const today = now.toISOString().split('T')[0];

  const historicalPrices = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const variation = (i === 0 ? 0 : (Math.random() - 0.5) * 0.002);
    const p = calculateDomesticPrice1g(xau * (1 + variation * (6 - i)), krw);
    historicalPrices.push({
      date: d.toISOString().split('T')[0],
      internationalPrice: Math.round(xau * 100) / 100,
      exchangeRate: Math.round(krw * 10) / 10,
      domesticPrice1g: p,
      domesticPrice375g: Math.round(p * 3.75),
    });
  }

  const currentPrice = {
    date: today,
    internationalPrice: Math.round(xau * 100) / 100,
    exchangeRate: Math.round(krw * 10) / 10,
    domesticPrice1g: price1g,
    domesticPrice375g: Math.round(price1g * 3.75),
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

  return {
    currentPrice,
    priceChange,
    priceChangePercent,
    historicalPrices,
    ma5,
    ma20,
    recommendation,
    predictedPrice,
    predictedChangePercent,
  };
}
