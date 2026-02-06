/**
 * 금 시세 대시보드 메인 페이지
 * - 시세는 API 우선 조회, 실패/타임아웃 시 mock 데이터로 즉시 표시 (멈춤 방지)
 * - 1g·3.75g(1돈) 시세 카드, 7일 차트, AI 추천, 시장 지표 표시
 */
import { useState, useEffect, useCallback } from 'react';
import { Header } from '@/components/Header';
import { PriceCard } from '@/components/PriceCard';
import { GoldPriceChart } from '@/components/GoldPriceChart';
import { AIRecommendation } from '@/components/AIRecommendation';
import { MarketIndicators } from '@/components/MarketIndicators';
import { getMarketData } from '@/lib/api';
import { getMockMarketData } from '@/lib/mockData';
import { MarketData } from '@/lib/goldCalculations';

/**
 * 메인 페이지 컴포넌트.
 * loadData: API 호출 → 성공 시 그대로 표시, 실패 시 getMockMarketData()로 fallback.
 * 최초 마운트 시 loadData 한 번 실행.
 */
const Index = () => {
  const [marketData, setMarketData] = useState<MarketData | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [usedFallback, setUsedFallback] = useState(false);
  const [serverSource, setServerSource] = useState<{ goldPrice?: string; exchangeRate?: string; history?: string } | undefined>(undefined);

  /**
   * 시세 데이터 로드. API 성공 시 실제 데이터, 실패/타임아웃 시 mock 사용.
   * 항상 finally에서 lastUpdated 갱신 및 loading 해제하여 화면이 멈추지 않도록 함.
   */
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getMarketData();
      if (data) {
        setMarketData(data);
        setServerSource((data as any).source);
        setUsedFallback(false);
      } else {
        setMarketData(getMockMarketData());
        setServerSource(undefined);
        setUsedFallback(true);
      }
    } catch {
      setMarketData(getMockMarketData());
      setUsedFallback(true);
    } finally {
      setLastUpdated(new Date().toLocaleTimeString('ko-KR'));
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading && !marketData) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-gold">시세 불러오는 중...</div>
      </div>
    );
  }

  if (!marketData) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-muted-foreground">시세를 불러올 수 없습니다. 새로고침 해 주세요.</div>
      </div>
    );
  }

  const { currentPrice, priceChange, priceChangePercent, historicalPrices, ma5, ma20, recommendation, predictedPrice, predictedChangePercent } = marketData;

  // 3.75g (1돈) 가격 변동: 전일 대비 차이 및 변동률
  const previousPrice375g = historicalPrices[historicalPrices.length - 2]?.domesticPrice375g || 0;
  const priceChange375g = currentPrice.domesticPrice375g - previousPrice375g;
  const priceChangePercent375g = (priceChange375g / previousPrice375g) * 100;

  return (
    <div className="min-h-screen bg-background">
      <Header lastUpdated={lastUpdated} onRefresh={loadData} isFallbackData={usedFallback || serverSource?.goldPrice === 'default' || serverSource?.exchangeRate === 'default' || serverSource?.history === 'simulated'} />

      <main className="container mx-auto px-4 py-8">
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <GoldPriceChart data={historicalPrices} predictedSeries={marketData.predictedSeries} />
          </div>
          <div className="space-y-6">
            <section className="rounded-xl p-6 bg-card border border-border">
              <h3 className="text-lg font-semibold text-foreground mb-4">예��� 금 시세</h3>
              <div className="grid grid-cols-1 gap-4">
                <PriceCard
                  title="내일 예상 1g"
                  price={predictedPrice}
                  change={predictedPrice - currentPrice.domesticPrice1g}
                  changePercent={predictedChangePercent}
                />
              </div>
            </section>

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

        <section className="mt-8">
          <MarketIndicators currentPrice={currentPrice} />
        </section>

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
