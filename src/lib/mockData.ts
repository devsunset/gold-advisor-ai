/**
 * API 미연동 또는 실패 시 사용하는 모의 시세 데이터
 * - 7일치 히스토리 생성 후 MA·추천·예상가 계산
 */
import { GoldPrice, calculateDomesticGoldPrice, calculateMA, getRecommendation, predictTomorrowPrice, MarketData } from './goldCalculations';

/**
 * 최근 7일 치 금 시세를 시뮬레이션으로 생성.
 * 기준 국제가 2650, 환율 1380에서 일자별로 소폭 변동을 주어 domesticPrice1g/375g 계산.
 * @returns GoldPrice[] (date, internationalPrice, exchangeRate, domesticPrice1g, domesticPrice375g)
 */
function generateMockHistoricalData(): GoldPrice[] {
  const baseInternationalPrice = 2650; // XAU/USD
  const baseExchangeRate = 1380; // KRW/USD
  const data: GoldPrice[] = [];

  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);

    const priceVariation = (Math.random() - 0.5) * 50;
    const rateVariation = (Math.random() - 0.5) * 20;

    const internationalPrice = baseInternationalPrice + priceVariation + (6 - i) * 5;
    const exchangeRate = baseExchangeRate + rateVariation;

    const { price1g, price375g } = calculateDomesticGoldPrice(internationalPrice, exchangeRate);

    data.push({
      date: date.toISOString().split('T')[0],
      internationalPrice: Math.round(internationalPrice * 100) / 100,
      exchangeRate: Math.round(exchangeRate * 10) / 10,
      domesticPrice1g: price1g,
      domesticPrice375g: price375g,
    });
  }

  return data;
}

/**
 * 모의 히스토리로 MarketData 전체 구성.
 * 전일 대비 변동, MA5/MA7(7일만 있으므로 MA20 대신), 추천, 내일 예상가 계산.
 * API 실패 시 Index에서 이 함수 결과로 화면을 채운다.
 * @returns {MarketData} currentPrice, priceChange, priceChangePercent, historicalPrices, ma5, ma20, recommendation, predictedPrice, predictedChangePercent
 */
export function getMockMarketData(): MarketData {
  const historicalPrices = generateMockHistoricalData();
  const currentPrice = historicalPrices[historicalPrices.length - 1];
  const previousPrice = historicalPrices[historicalPrices.length - 2];

  const priceChange = currentPrice.domesticPrice1g - previousPrice.domesticPrice1g;
  const priceChangePercent = (priceChange / previousPrice.domesticPrice1g) * 100;

  const prices1g = historicalPrices.map(p => p.domesticPrice1g);
  const ma5 = calculateMA(prices1g, 5);
  const ma20 = calculateMA(prices1g, 7); // 7일 데이터만 있으므로 MA20 대신 MA7 사용

  const recommendation = getRecommendation(currentPrice.domesticPrice1g, ma5, ma20);
  const { predictedPrice, changePercent: predictedChangePercent } = predictTomorrowPrice(historicalPrices, -0.1);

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
