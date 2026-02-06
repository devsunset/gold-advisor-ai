/**
 * 금 시세 계산 및 포맷 유틸
 * - 국내 1g 시세 공식: (국제가 1oz / 31.1035) × 원/달러환율 × (1 + 국내프리미엄)
 * - 이동평균, 매수/관망/매도 추천, 다음 거래일 예상가, 원화/퍼센트 포맷
 */

export const OUNCE_TO_GRAM = 31.1035;
export const DOMESTIC_PREMIUM = 0.015; // 1.5% 국내 프리미엄

/** 일자별 금 시세 한 건 (국제가, 환율, 국내 1g/3.75g) */
export interface GoldPrice {
  date: string;
  internationalPrice: number; // XAU/USD (1oz)
  /** 국제금 일별 종가 USD/oz (차트 국제금 라인용, 환산 없이 달러 그대로) */
  internationalPriceUsdOz?: number;
  exchangeRate: number; // KRW/USD
  /** 국제 스팟 기준 1g 원화 가격 (프리미엄 제외) */
  spotPricePerGramKRW?: number;
  /** 국내 함축 프리미엄 비율 (예: 0.015 = 1.5%), API에서 계산해 내려줌 */
  domesticPremium?: number;
  domesticPrice1g: number; // 원화 1g 가격
  domesticPrice375g: number; // 원화 3.75g (1돈) 가격
}

/** 대시보드에서 사용하는 시세·추천·예상가 전체 묶음 */
export interface DataSourceInfo {
  goldPrice: 'default' | 'metals.live' | string;
  exchangeRate: 'default' | 'open.er-api' | string;
  history: 'simulated' | 'actual' | string;
  /** 국내 1돈 시세 네이버 등 실거래 반영 시 */
  domesticOverride?: string;
}

export interface MarketData {
  currentPrice: GoldPrice;
  priceChange: number;
  priceChangePercent: number;
  historicalPrices: GoldPrice[];
  ma5: number;
  ma20: number;
  recommendation: 'buy' | 'hold' | 'sell';
  predictedPrice: number;
  /** 내일 예상 3.75g(1돈) 가격 */
  predictedPrice375g?: number;
  predictedChangePercent: number;
  predictedSeries?: (number | null)[];
  source?: DataSourceInfo;
}

/**
 * 국제 금가(1oz)와 환율로 국내 순금 1g·3.75g(1돈) 원화 가격 계산.
 * @param internationalPrice - XAU/USD 1oz 가격
 * @param exchangeRate - 원/달러 환율
 * @param premium - 국내 프리미엄 비율 (기본 1.5%)
 * @returns { price1g, price375g } 반올림된 원화 가격
 */
export function calculateDomesticGoldPrice(
  internationalPrice: number,
  exchangeRate: number,
  premium: number = DOMESTIC_PREMIUM
): { price1g: number; price375g: number } {
  const price1g = (internationalPrice / OUNCE_TO_GRAM) * exchangeRate * (1 + premium);
  const price375g = price1g * 3.75;
  return {
    price1g: Math.round(price1g),
    price375g: Math.round(price375g),
  };
}

/**
 * 국제 스팟(프리미엄 제외) 기준 1g/3.75g 원화 가격 계산
 */
export function calculateSpotPricesKRW(
  internationalPrice: number,
  exchangeRate: number
): { spotPerGram: number; spotPer375g: number } {
  const perGram = (internationalPrice / OUNCE_TO_GRAM) * exchangeRate;
  return {
    spotPerGram: Math.round(perGram),
    spotPer375g: Math.round(perGram * 3.75),
  };
}

/**
 * 이동평균(MA) 계산. 기간보다 데이터가 적으면 마지막 가격 반환.
 * @param prices - 가격 배열 (과거 → 최근)
 * @param period - 기간 (예: 5, 20)
 * @returns 기간 내 평균 가격
 */
export function calculateMA(prices: number[], period: number): number {
  if (prices.length < period) return prices[prices.length - 1] || 0;
  const recentPrices = prices.slice(-period);
  return recentPrices.reduce((sum, price) => sum + price, 0) / period;
}

/**
 * 현재가와 MA5·MA20 비교로 매수/관망/매도 추천.
 * 현재가가 두 이평선 아래면 매수, 위면 매도, 그 외 관망.
 * @param currentPrice - 현재 1g 가격
 * @param ma5 - 5일 이동평균
 * @param ma20 - 20일(또는 7일) 이동평균
 * @returns 'buy' | 'hold' | 'sell'
 */
export function getRecommendation(
  currentPrice: number,
  ma5: number,
  ma20: number
): 'buy' | 'hold' | 'sell' {
  if (currentPrice < ma5 && currentPrice < ma20) {
    return 'buy';
  }
  if (currentPrice > ma5 && currentPrice > ma20) {
    return 'sell';
  }
  return 'hold';
}

/**
 * 최근 일자 변동률 평균 + 달러 지수 효과로 다음 거래일 예상가·변동률 계산.
 * @param prices - 일자별 GoldPrice 배열 (domesticPrice1g 사용)
 * @param dxyTrend - 달러 인덱스 추세 (-1~1). 양수면 달러 강세로 금가 하락 방향 반영
 * @returns { predictedPrice, changePercent }
 */
export function predictTomorrowPrice(
  prices: GoldPrice[],
  dxyTrend: number = 0
): { predictedPrice: number; changePercent: number } {
  if (prices.length < 2) {
    const base = prices[0]?.spotPricePerGramKRW ?? prices[0]?.domesticPrice1g ?? 0;
    return { predictedPrice: base, changePercent: 0 };
  }

  const recentPrices = prices.slice(-4);
  let totalChange = 0;
  for (let i = 1; i < recentPrices.length; i++) {
    const prev = recentPrices[i - 1].spotPricePerGramKRW ?? recentPrices[i - 1].domesticPrice1g;
    const curr = recentPrices[i].spotPricePerGramKRW ?? recentPrices[i].domesticPrice1g;
    const change = (curr - prev) / prev;
    totalChange += change;
  }
  const avgChange = totalChange / (recentPrices.length - 1);
  const dxyEffect = -dxyTrend * 0.002;

  const currentPrice = prices[prices.length - 1].spotPricePerGramKRW ?? prices[prices.length - 1].domesticPrice1g;
  const predictedChange = avgChange + dxyEffect;
  const predictedPrice = currentPrice * (1 + predictedChange);

  return {
    predictedPrice: Math.round(predictedPrice),
    changePercent: predictedChange * 100,
  };
}

/**
 * 숫자를 한국 원화 형식으로 포맷 (예: ₩123,456).
 * @param value - 금액
 * @returns 포맷된 문자열
 */
export function formatKRW(value: number): string {
  return new Intl.NumberFormat('ko-KR', {
    style: 'currency',
    currency: 'KRW',
    maximumFractionDigits: 0,
  }).format(value);
}

/**
 * 숫자를 퍼센트 문자열로 포맷. 양수면 '+' 접두사.
 * @param value - 퍼센트 값 (예: 0.5 → "+0.50%")
 * @returns 예: "+0.50%" / "-1.20%"
 */
export function formatPercent(value: number): string {
  const sign = value >= 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}
