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

const GOLD_API = 'https://api.metals.live/v1/spot/gold';
const RATE_API = 'https://open.er-api.com/v6/latest/USD';
const XAU_KRW_CONVERT = 'https://api.exchangerate.host/convert?from=XAU&to=KRW';
function xauPerOzKrwToPerGram(ozKrw) { return ozKrw / OUNCE_TO_GRAM; }

/**
 * 네이버 모바일 금시세 페이지에서 1돈(3.75g) 현재가 스크랩
 * 성공 시 정수(원) 반환, 실패 시 null
 */
async function fetchNaverDonPrice() {
  // 1) 추정 JSON API 시도 (구조 변경 가능성 있음)
  const tryJsonEndpoints = [
    'https://m.stock.naver.com/api/marketindex/metals/M04020000',
    'https://m.stock.naver.com/api/marketindex/metals/M04020000/price',
  ];
  for (const ep of tryJsonEndpoints) {
    try {
      const r = await fetchWithTimeout(ep, { headers: { Accept: 'application/json' } });
      if (!r.ok) continue;
      const j = await r.json();
      // JSON에서 합리적 범위(10만~60만)의 정수값을 탐색
      const stack = [j];
      while (stack.length) {
        const cur = stack.pop();
        if (cur && typeof cur === 'object') {
          for (const v of Object.values(cur)) {
            if (v && typeof v === 'object') stack.push(v);
            else if (typeof v === 'number') {
              if (v >= 100000 && v <= 600000) return { price: Math.round(v), method: 'json' };
            } else if (typeof v === 'string') {
              const m = v.match(/^([0-9]{1,3}(?:,[0-9]{3})+)$/);
              if (m) {
                const n = Number(m[1].replace(/,/g, ''));
                if (n >= 100000 && n <= 600000) return { price: Math.round(n), method: 'json' };
              }
            }
          }
        }
      }
    } catch {/* ignore and fallback */}
  }

  // 2) HTML 파싱: '현재가' 주변에서 10만~60만 사이 숫자 추출
  const url = 'https://m.stock.naver.com/marketindex/metals/M04020000';
  try {
    const res = await fetchWithTimeout(url, { headers: { 'Accept': 'text/html,application/xhtml+xml,application/xml' } });
    if (!res.ok) return null;
    const html = await res.text();

    // '현재가' 키워드 기준 근처 텍스트에서 금액 추출 시도
    const anchor = html.indexOf('현재가');
    if (anchor !== -1) {
      const windowStart = Math.max(0, anchor - 200);
      const windowEnd = Math.min(html.length, anchor + 400);
      const snippet = html.slice(windowStart, windowEnd);
      const near = snippet.match(/([0-9]{1,3}(?:,[0-9]{3})+)/g) || [];
      const nearNums = near.map(s => Number(s.replace(/,/g, ''))).filter(n => n >= 100000 && n <= 600000);
      if (nearNums.length) return { price: Math.round(nearNums[0]), method: 'html' };
    }

    // 전역 후보: 10만~60만 범위 내 값들 중 중앙값 선택(극단치 회피)
    const matches = html.match(/([0-9]{1,3}(?:,[0-9]{3})+)/g) || [];
    const nums = matches.map(s => Number(s.replace(/,/g, ''))).filter(n => Number.isFinite(n) && n >= 100000 && n <= 600000);
    if (!nums.length) return null;
    nums.sort((a,b)=>a-b);
    const mid = nums[Math.floor(nums.length/2)];
    return { price: Math.round(mid), method: 'html' };
  } catch {
    return null;
  }
}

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
    // metals.live spot/gold 응답 예: [ ["gold", 2361.13], ["silver", 27.68], ... ] 또는 [[priceOnly...]]
    if (Array.isArray(data) && data.length) {
      const first = data[0];
      if (Array.isArray(first)) {
        // 형식 1: ["gold", price] 또는 [price]
        const v = first.length === 1 ? first[0] : first[1];
        return typeof v === 'number' ? v : Number(v);
      }
    }
    // 혹시 객체 형태일 경우 대비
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
    // open.er-api.com 응답: { result: 'success', rates: { KRW: 13xx.x } }
    return data?.rates?.KRW ?? null;
  } catch {
    return null;
  }
}

/**
 * 1 XAU(트로이온스) → KRW 현재가 조회 (exchangerate.host convert)
 * @returns {Promise<number|null>} KRW per 1oz (XAU)
 */
async function fetchXauKrwOz() {
  try {
    const res = await fetchWithTimeout(XAU_KRW_CONVERT, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const data = await res.json();
    const val = data?.result ?? data?.info?.rate;
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

/**
 * XAU→KRW 타임시리즈 조회 (최근 7일) 후 날짜→KRW/oz 맵 반환
 * @param {string} start - YYYY-MM-DD
 * @param {string} end - YYYY-MM-DD
 * @returns {Promise<Record<string, number>|null>}
 */
async function fetchXauKrwTimeseries(start, end) {
  const url = `https://api.exchangerate.host/timeseries?start_date=${start}&end_date=${end}&base=XAU&symbols=KRW`;
  try {
    const res = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const data = await res.json();
    const rates = data?.rates;
    if (!rates || typeof rates !== 'object') return null;
    const map = {};
    for (const [date, obj] of Object.entries(rates)) {
      const v = obj?.KRW;
      if (v != null) map[date] = Number(v);
    }
    return Object.keys(map).length ? map : null;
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
  const now = new Date();
  const today = now.toISOString().split('T')[0];
  const startDate = new Date(now);
  startDate.setDate(startDate.getDate() - 6);
  const start = startDate.toISOString().split('T')[0];

  const [krwPerUsd, xauKrwOz, seriesOzKrw, xauUsdFallback] = await Promise.all([
    fetchExchangeRate(),
    fetchXauKrwOz(),
    fetchXauKrwTimeseries(start, today),
    fetchGoldPrice(), // metals.live USD/oz (fallback)
  ]);

  const usedDefaults = {
    goldPrice: xauKrwOz == null && xauUsdFallback == null,
    exchangeRate: krwPerUsd == null,
    historySimulated: !seriesOzKrw,
  };

  // KRW per oz (우선: XAU→KRW 직접 변환, 폴백: USD/oz × KRW/USD)
  const ozKrw = xauKrwOz != null
    ? Number(xauKrwOz)
    : (xauUsdFallback != null && krwPerUsd != null)
      ? Number(xauUsdFallback) * Number(krwPerUsd)
      : 2650 * (krwPerUsd != null ? Number(krwPerUsd) : 1380);

  const krw = krwPerUsd != null ? Number(krwPerUsd) : 1380;
  const xauUsd = krw > 0 ? (ozKrw / krw) : (xauUsdFallback ?? 2650);

  // 국내 시세: 국제 스팟(oz→g) → 국��� 프리미엄 적용
  const price1g = Math.round(xauPerOzKrwToPerGram(ozKrw) * (1 + DOMESTIC_PREMIUM));

  // 7일 히스토리: timeseries 있으면 사용, 없으면 시뮬레이션
  const historicalPrices = [];
  if (seriesOzKrw) {
    const dates = Object.keys(seriesOzKrw).sort(); // 과거→최근
    for (const date of dates) {
      const ozKrwDay = Number(seriesOzKrw[date]);
      const p = Math.round(xauPerOzKrwToPerGram(ozKrwDay) * (1 + DOMESTIC_PREMIUM));
      historicalPrices.push({
        date,
        internationalPrice: Math.round((krw > 0 ? ozKrwDay / krw : xauUsd) * 100) / 100,
        exchangeRate: Math.round(krw * 10) / 10,
        domesticPrice1g: p,
        domesticPrice375g: Math.round(p * 3.75),
      });
    }
  } else {
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const variation = (i === 0 ? 0 : (Math.random() - 0.5) * 0.002);
      const adjOzKrw = ozKrw * (1 + variation * (6 - i));
      const p = Math.round(xauPerOzKrwToPerGram(adjOzKrw) * (1 + DOMESTIC_PREMIUM));
      historicalPrices.push({
        date: d.toISOString().split('T')[0],
        internationalPrice: Math.round((krw > 0 ? adjOzKrw / krw : xauUsd) * 100) / 100,
        exchangeRate: Math.round(krw * 10) / 10,
        domesticPrice1g: p,
        domesticPrice375g: Math.round(p * 3.75),
      });
    }
  }

  const currentPrice = {
    date: today,
    internationalPrice: Math.round(xauUsd * 100) / 100,
    exchangeRate: Math.round(krw * 10) / 10,
    domesticPrice1g: price1g,
    domesticPrice375g: Math.round(price1g * 3.75),
  };

  // 네이버 1돈 가격으로 현재가 보정 (가능한 경우)
  const naverDonObj = await fetchNaverDonPrice();
  let usedNaver = false;
  let naverMethod = undefined;
  if (naverDonObj && Number.isFinite(naverDonObj.price)) {
    usedNaver = true;
    naverMethod = naverDonObj.method;
    currentPrice.domesticPrice375g = naverDonObj.price;
    currentPrice.domesticPrice1g = Math.round(naverDonObj.price / 3.75);
  }

  // 차트 마지막 포인트(오늘자)를 실제 현재가로 동기화
  if (historicalPrices.length) {
    const last = historicalPrices[historicalPrices.length - 1];
    last.domesticPrice1g = currentPrice.domesticPrice1g;
    last.domesticPrice375g = currentPrice.domesticPrice375g;
  }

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

  // 예측 시세 시계열(공식 기반): 과거→최근 누적 구간에서 MA5로 스무딩한 값을 예측선으로 사용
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
    predictedChangePercent,
    predictedSeries,
    source: {
      goldPrice: xauKrwOz != null ? 'exchangerate.host (XAU→KRW)' : (xauUsdFallback != null ? 'metals.live' : 'default'),
      exchangeRate: krwPerUsd != null ? 'open.er-api' : 'default',
      history: seriesOzKrw ? 'timeseries' : 'simulated',
      domesticOverride: usedNaver ? (naverMethod === 'json' ? 'naver(json)' : 'naver(html)') : undefined,
    },
  };
}
