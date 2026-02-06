import { GoldPrice, calculateDomesticGoldPrice, calculateMA, getRecommendation, predictTomorrowPrice, MarketData } from './goldCalculations';

// 실제 API 연동 전 모의 데이터 생성
function generateMockHistoricalData(): GoldPrice[] {
  const baseInternationalPrice = 2650; // XAU/USD
  const baseExchangeRate = 1380; // KRW/USD
  const data: GoldPrice[] = [];

  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    
    // 랜덤한 변동 추가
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
