/**
 * 금 시세 대시보드 메인 페이지
 * - 시세는 API 연동만 사용 (실패 시 오류·재시도 안내)
 * - 1g 기준 시세 카드, 10일 차트, AI 추천, 시장 지표 표시
 */
import { useState, useEffect, useCallback, useRef } from 'react';
import { AlertCircle, Coins, RefreshCw } from 'lucide-react';
import { Header } from '@/components/Header';
import { PriceCard } from '@/components/PriceCard';
import { GoldPriceChart } from '@/components/GoldPriceChart';
import { AIRecommendation } from '@/components/AIRecommendation';
import { MovingAveragePanel } from '@/components/MovingAveragePanel';
import { MarketIndicators } from '@/components/MarketIndicators';
import { getMarketData } from '@/lib/api';
import { MarketData } from '@/lib/goldCalculations';

/**
 * 메인 페이지 컴포넌트.
 * - 마운트 시 loadData() 1회 호출, 이후 60초마다 loadData(true) 백그라운드 갱신.
 * - loadData(silent): silent=true면 로딩 스피너 없이 갱신(주기 갱신용).
 */
const Index = () => {
  const [marketData, setMarketData] = useState<MarketData | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [serverSource, setServerSource] = useState<MarketData['source']>();
  const requestInFlight = useRef(false);

  /**
   * 시세 데이터 로드. API만 사용하며, 실패 시 null 유지 후 오류 화면 표시.
   * @param silent - true면 로딩 스피너 없이 백그라운드 갱신
   */
  const loadData = useCallback(async (silent = false) => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    if (!silent) setLoading(true);
    try {
      const data = await getMarketData();
      if (data) {
        setMarketData(data);
        setServerSource(data.source);
        setLastUpdated(new Date().toLocaleTimeString('ko-KR'));
      }
    } catch {
      // Keep the last successful quote visible if a refresh temporarily fails.
    } finally {
      requestInFlight.current = false;
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  /** 외부 시세 수집 주기에 맞춰 60초마다 백그라운드 갱신 */
  useEffect(() => {
    const intervalMs = 60 * 1000;
    const id = setInterval(() => loadData(true), intervalMs);
    return () => clearInterval(id);
  }, [loadData]);

  if (loading && !marketData) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4">
        <div className="flex flex-col items-center gap-5">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gold/15 text-gold animate-pulse">
            <Coins className="h-7 w-7" />
          </div>
          <p className="text-sm font-medium text-muted-foreground">시세 불러오는 중...</p>
        </div>
      </div>
    );
  }

  if (!marketData) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Header lastUpdated={lastUpdated} onRefresh={() => loadData()} />
        <main className="flex-1 flex items-center justify-center px-4 py-12">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-lg text-center">
            <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
              <AlertCircle className="h-8 w-8 text-destructive" />
            </div>
            <h2 className="text-xl font-semibold text-foreground mb-2">시세를 불러올 수 없습니다</h2>
            <p className="text-sm text-muted-foreground mb-6 leading-relaxed">
              네트워크 연결을 확인하거나 잠시 후 다시 시도해 주세요.
              <br />
              서버 점검 중일 수 있습니다.
            </p>
            <button
              type="button"
              onClick={() => loadData()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90 transition-all hover:shadow-md active:scale-[0.98]"
            >
              <RefreshCw className="h-4 w-4" />
              다시 시도
            </button>
          </div>
        </main>
      </div>
    );
  }

  const { currentPrice, priceChange, priceChangePercent, historicalPrices, ma5, ma20, recommendation, predictedPrice, predictedChangePercent } = marketData;

  const sourceLabel = serverSource?.domesticPrice === 'naver(current)'
    ? '네이버 현재가'
    : serverSource?.domesticPrice === 'naver(daily-close)'
      ? '일별 종가'
      : '환산 추정값';
  const hasFallbackPrice = serverSource?.goldPrice !== 'naver(국제금 GCcv1)'
    || serverSource?.exchangeRate !== 'naver'
    || serverSource?.domesticPrice !== 'naver(current)';

  return (
    <div className="min-h-screen bg-background">
      <Header lastUpdated={lastUpdated} onRefresh={() => loadData()} isFallbackData={hasFallbackPrice} />

      <main className="container mx-auto px-3 sm:px-4 py-5 sm:py-8 max-w-7xl">
        {/* 상단: 실제 시세 | 예측 시세 | AI 분석 리포트 | 이평선·현재가 4패널 (높이 동일, 1·2·4번 하단 여백) */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-5 sm:mb-8 items-stretch">
          <article className="rounded-lg bg-card border border-border p-3 sm:p-4 w-full flex flex-col min-h-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-2 sm:mb-3">
              <h2 className="text-sm sm:text-base font-semibold text-foreground">실제 현재 시세</h2>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-gold/15 text-gold border border-gold/30">{sourceLabel}</span>
            </div>
            <PriceCard
              title="순금 1g"
              price={currentPrice.domesticPrice1g}
              change={priceChange}
              changePercent={priceChangePercent}
              isMain
              embedded
            />
            <div className="flex-1 min-h-4" aria-hidden />
          </article>

          <article className="rounded-lg bg-card border border-border p-3 sm:p-4 w-full flex flex-col min-h-0">
            <h2 className="text-sm sm:text-base font-semibold text-foreground mb-0.5">예측 시세</h2>
            <p className="text-[11px] text-muted-foreground mb-2 sm:mb-3">다음 거래일 예상가(1g 기준)</p>
            <PriceCard
              title="내일 예상 1g"
              price={predictedPrice}
              change={predictedPrice - currentPrice.domesticPrice1g}
              changePercent={predictedChangePercent}
              embedded
            />
            <div className="flex-1 min-h-4" aria-hidden />
          </article>

          <article className="rounded-lg bg-card border border-border p-3 sm:p-4 w-full flex flex-col min-h-0">
            <AIRecommendation
              recommendation={recommendation}
              predictedPrice={predictedPrice}
              predictedChangePercent={predictedChangePercent}
              embedded
            />
          </article>

          <article className="rounded-lg bg-card border border-border p-3 sm:p-4 w-full flex flex-col min-h-0">
            <MovingAveragePanel
              ma5={ma5}
              ma20={ma20}
              currentPrice={currentPrice.domesticPrice1g}
            />
            <div className="flex-1 min-h-4" aria-hidden />
          </article>
        </section>

        {/* 중간: 차트 */}
        <section className="mb-5 sm:mb-8">
          <GoldPriceChart
            data={historicalPrices}
            predictedSeries={marketData.predictedSeries}
            predictedPrice={predictedPrice}
            currentPrice1g={currentPrice.domesticPrice1g}
            currentInternationalUsdOz={currentPrice.internationalPriceUsdOz}
            currentExchangeRate={currentPrice.exchangeRate}
          />
          {serverSource?.history === 'simulated' && (
            <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">
              과거 일별 시세를 가져오지 못해 차트에 참고용 추정 데이터를 표시하고 있습니다.
            </p>
          )}
        </section>

        {/* 하단: 시장 지표 */}
        <section>
          <MarketIndicators currentPrice={currentPrice} />
        </section>

        <footer className="mt-8 sm:mt-12 p-3 sm:p-4 rounded-lg bg-secondary/20 border border-border">
          <p className="text-[11px] sm:text-xs text-muted-foreground text-center leading-relaxed">
            ⚠️ 본 서비스는 투자 권유가 아니며, 실제 투자 결정은 개인의 판단과 책임하에 이루어져야 합니다.
            표시된 가격은 참고용이며 실제 거래가와 차이가 있을 수 있습니다.
          </p>
        </footer>
      </main>
    </div>
  );
};

export default Index;
