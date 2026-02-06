// 금 시세 계산 공식
// 국내금시세(1g) = (국제금시세(1oz) / 31.1035) × 원/달러환율 × (1 + 국내프리미엄)

export const OUNCE_TO_GRAM = 31.1035;
export const DOMESTIC_PREMIUM = 0.015; // 1.5% 국내 프리미엄

export interface GoldPrice {
  date: string;
  internationalPrice: number; // XAU/USD (1oz)
  exchangeRate: number; // KRW/USD
  domesticPrice1g: number; // 원화 1g 가격
  domesticPrice375g: number; // 원화 3.75g (1돈) 가격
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
  predictedChangePercent: number;
}

// 국내 금 시세 계산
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

// 이동평균선 계산
export function calculateMA(prices: number[], period: number): number {
  if (prices.length < period) return prices[prices.length - 1] || 0;
  const recentPrices = prices.slice(-period);
  return recentPrices.reduce((sum, price) => sum + price, 0) / period;
}

// 매수/관망 추천 로직
export function getRecommendation(
  currentPrice: number,
  ma5: number,
  ma20: number
): 'buy' | 'hold' | 'sell' {
  // 현재가가 두 이동평균선 아래에 있으면 매수 추천
  if (currentPrice < ma5 && currentPrice < ma20) {
    return 'buy';
  }
  // 현재가가 두 이동평균선 위에 있으면 매도 고려
  if (currentPrice > ma5 && currentPrice > ma20) {
    return 'sell';
  }
  // 그 외에는 관망
  return 'hold';
}

// 내일 예측 가격 계산 (단순 추세 기반)
export function predictTomorrowPrice(
  prices: GoldPrice[],
  dxyTrend: number = 0 // 달러 인덱스 추세 (-1 ~ 1)
): { predictedPrice: number; changePercent: number } {
  if (prices.length < 2) {
    return { predictedPrice: prices[0]?.domesticPrice1g || 0, changePercent: 0 };
  }

  // 최근 3일간의 평균 변동률 계산
  const recentPrices = prices.slice(-4);
  let totalChange = 0;
  for (let i = 1; i < recentPrices.length; i++) {
    const change = (recentPrices[i].domesticPrice1g - recentPrices[i - 1].domesticPrice1g) / recentPrices[i - 1].domesticPrice1g;
    totalChange += change;
  }
  const avgChange = totalChange / (recentPrices.length - 1);

  // DXY 역상관 관계 반영 (달러 강세 → 금값 하락)
  const dxyEffect = -dxyTrend * 0.002; // DXY 1% 상승 시 금값 약 0.2% 하락

  const currentPrice = prices[prices.length - 1].domesticPrice1g;
  const predictedChange = avgChange + dxyEffect;
  const predictedPrice = currentPrice * (1 + predictedChange);

  return {
    predictedPrice: Math.round(predictedPrice),
    changePercent: predictedChange * 100,
  };
}

// 숫자 포맷팅 (원화)
export function formatKRW(value: number): string {
  return new Intl.NumberFormat('ko-KR', {
    style: 'currency',
    currency: 'KRW',
    maximumFractionDigits: 0,
  }).format(value);
}

// 퍼센트 포맷팅
export function formatPercent(value: number): string {
  const sign = value >= 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}
