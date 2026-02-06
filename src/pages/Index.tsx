import { useState, useEffect } from 'react';
import { Header } from '@/components/Header';
import { PriceCard } from '@/components/PriceCard';
import { GoldPriceChart } from '@/components/GoldPriceChart';
import { AIRecommendation } from '@/components/AIRecommendation';
import { MarketIndicators } from '@/components/MarketIndicators';
import { getMockMarketData } from '@/lib/mockData';
import { MarketData } from '@/lib/goldCalculations';

const Index = () => {
  const [marketData, setMarketData] = useState<MarketData | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string>('');

  const loadData = () => {
    const data = getMockMarketData();
    setMarketData(data);
    setLastUpdated(new Date().toLocaleTimeString('ko-KR'));
  };

  useEffect(() => {
    loadData();
  }, []);

  if (!marketData) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-gold">로딩 중...</div>
      </div>
    );
  }

  const { currentPrice, priceChange, priceChangePercent, historicalPrices, ma5, ma20, recommendation, predictedPrice, predictedChangePercent } = marketData;

  // 3.75g (1돈) 가격 변동 계산
  const previousPrice375g = historicalPrices[historicalPrices.length - 2]?.domesticPrice375g || 0;
  const priceChange375g = currentPrice.domesticPrice375g - previousPrice375g;
  const priceChangePercent375g = (priceChange375g / previousPrice375g) * 100;

  return (
    <div className="min-h-screen bg-background">
      <Header lastUpdated={lastUpdated} onRefresh={loadData} />
      
      <main className="container mx-auto px-4 py-8">
        {/* 현재 시세 카드 */}
        <section className="mb-8">
          <h2 className="text-lg font-semibold text-foreground mb-4">현재 금 시세</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <PriceCard
              title="순금 1g"
              price={currentPrice.domesticPrice1g}
              change={priceChange}
              changePercent={priceChangePercent}
              isMain
            />
            <PriceCard
              title="순금 3.75g (1돈)"
              price={currentPrice.domesticPrice375g}
              change={priceChange375g}
              changePercent={priceChangePercent375g}
            />
          </div>
        </section>

        {/* 메인 콘텐츠 그리드 */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* 차트 영역 */}
          <div className="lg:col-span-2">
            <GoldPriceChart data={historicalPrices} />
          </div>

          {/* AI 분석 */}
          <div className="space-y-6">
            <AIRecommendation
              recommendation={recommendation}
              predictedPrice={predictedPrice}
              predictedChangePercent={predictedChangePercent}
              ma5={ma5}
              ma20={ma20}
              currentPrice={currentPrice.domesticPrice1g}
            />
          </div>
        </div>

        {/* 시장 지표 */}
        <section className="mt-8">
          <MarketIndicators currentPrice={currentPrice} />
        </section>

        {/* 면책 조항 */}
        <footer className="mt-12 p-4 rounded-lg bg-secondary/20 border border-border">
          <p className="text-xs text-muted-foreground text-center">
            ⚠️ 본 서비스는 투자 권유가 아니며, 실제 투자 결정은 개인의 판단과 책임하에 이루어져야 합니다.
            표시된 가격은 참고용이며 실제 거래가와 차이가 있을 수 있습니다.
          </p>
        </footer>
      </main>
    </div>
  );
};

export default Index;
