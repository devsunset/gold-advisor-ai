/**
 * 금 시세 계산 및 포맷 유틸 (프론트 공통)
 *
 * - 상수: OUNCE_TO_GRAM(31.1035), DOMESTIC_PREMIUM(1.5%)
 * - 타입: GoldPrice(환율 상세 필드 포함), DataSourceInfo, MarketData
 * - 계산: 국내 1g/3.75g, 스팟원화, MA(calculateMA), 추천(getRecommendation), 내일 예상가(predictTomorrowPrice)
 * - 포맷: formatKRW, formatPercent
 *
 * 국내 1g 공식: (국제가 1oz / 31.1035) × 환율 × (1 + 프리미엄)
 *
 * @module src/lib/goldCalculations
 */

/** 1 troy oz = 31.1035 g (국제 금 무게 단위) */
export const OUNCE_TO_GRAM = 31.1035;
/** 국내 프리미엄 기본값 1.5%. API에서 함축 프리미엄을 내려주면 그 값을 사용 */
export const DOMESTIC_PREMIUM = 0.015;

/** 일자별 금 시세 한 건. API·차트·대시보드 공통 */
export interface GoldPrice {
  date: string;
  /** XAU/USD 1oz (국제 금가) */
  internationalPrice: number;
  /** 국제금 일별 종가 USD/oz. 차트 국제금 라인·툴팁용 */
  internationalPriceUsdOz?: number;
  /** 원/달러 환율 KRW/USD */
  exchangeRate: number;
  /** 환율 변동액 (네이버 m.stock 등). 예: 0.60 */
  exchangeChangeAmount?: number;
  /** 환율 변동률 (%). 예: 0.04 */
  exchangeChangePercent?: number;
  /** 환율 시각 문자열. 예: "02.12. 09:49" */
  exchangeTimeText?: string;
  /** 실시간 여부 */
  exchangeIsRealtime?: boolean;
  /** 국제 스팟 기준 1g 원화 (프리미엄 제외) */
  spotPricePerGramKRW?: number;
  /** 국내 함축 프리미엄 비율(0.015=1.5%). API 계산값 */
  domesticPremium?: number;
  /** 원화 1g 가격 */
  domesticPrice1g: number;
  /** 원화 3.75g(1돈) 가격 */
  domesticPrice375g: number;
}

/** 데이터 소스 정보. 실시간/폴백 구분용 */
export interface DataSourceInfo {
  goldPrice: 'default' | string;
  exchangeRate: 'default' | string;
  history: 'simulated' | 'actual' | string;
  /** naver(current), naver(daily-close), or calculated */
  domesticPrice?: string;
}

/** 대시보드용 시세·추천·예상가 전체. GET /api/market 응답과 동일 구조 */
export interface MarketData {
  currentPrice: GoldPrice;
  priceChange: number;
  priceChangePercent: number;
  historicalPrices: GoldPrice[];
  ma5: number;
  ma20: number;
  recommendation: 'buy' | 'hold' | 'sell';
  predictedPrice: number;
  predictedPrice375g?: number;
  predictedChangePercent: number;
  predictedSeries?: (number | null)[];
  source?: DataSourceInfo;
}

/**
 * 국제 금가(1oz)와 환율·프리미엄으로 국내 순금 1g·3.75g(1돈) 원화 가격 계산.
 * 공식: (internationalPrice / OUNCE_TO_GRAM) × exchangeRate × (1 + premium)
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
 * 국제 스팟(프리미엄 제외) 기준 1g·3.75g 원화 가격 계산.
 * 공식: (internationalPrice / OUNCE_TO_GRAM) × exchangeRate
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
 * 이동평균(MA) 계산.
 * - 기간보다 데이터가 적으면 마지막 가격 반환(단기 데이터 대응).
 * - prices는 과거→최근 순. slice(-period)로 최근 period개 평균.
 */
export function calculateMA(prices: number[], period: number): number {
  if (prices.length < period) return prices[prices.length - 1] || 0;
  const recentPrices = prices.slice(-period);
  return recentPrices.reduce((sum, price) => sum + price, 0) / period;
}

/**
 * 현재가와 MA5·MA20 비교로 매수/관망/매도 추천.
 * - 현재가 < MA5 && < MA20 → buy
 * - 현재가 > MA5 && > MA20 → sell
 * - 그 외 → hold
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
 * 최근 4일 변동률 평균 + dxyTrend 효과로 다음 거래일 예상가·변동률 계산.
 * - dxyTrend 양수: 달러 강세 → 금가 하락 방향 반영(음수 효과).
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

/** 한국 원화 포맷. 예: ₩231,530 */
export function formatKRW(value: number): string {
  return new Intl.NumberFormat('ko-KR', {
    style: 'currency',
    currency: 'KRW',
    maximumFractionDigits: 0,
  }).format(value);
}

/** 퍼센트 포맷. 양수면 '+' 접두사. 예: +0.50% / -1.20% */
export function formatPercent(value: number): string {
  const sign = value >= 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}
