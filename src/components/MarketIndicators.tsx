/**
 * 시장 지표 패널 (MarketIndicators)
 *
 * - 국제 금(XAU/USD 1oz), 국제금 원화 환산(1g), 원/달러 환율(변동·시각·실시간), 국내 함축 프리미엄 표시.
 * - 환율: 네이버 m.stock 수집 시 변동액·변동률·시각·실시간 뱃지 표시.
 * - 하단: 국내 1g 계산 공식 안내.
 */
import { DollarSign, Globe, Percent } from 'lucide-react';
import { GoldPrice, OUNCE_TO_GRAM } from '@/lib/goldCalculations';

interface MarketIndicatorsProps {
  currentPrice: GoldPrice;
}

export function MarketIndicators({ currentPrice }: MarketIndicatorsProps) {
  const usdOz = Number(currentPrice.internationalPriceUsdOz ?? currentPrice.internationalPrice);
  const krwPerUsd = Number(currentPrice.exchangeRate);
  const spotKr = Math.round((usdOz / OUNCE_TO_GRAM) * krwPerUsd);
  const indicators = [
    {
      icon: Globe,
      label: '국제 금 시세',
      value: `$${usdOz.toFixed(2)}`,
      subLabel: 'XAU/USD (1oz)',
    },
    {
      icon: DollarSign,
      label: '국제 금 시세 (원화 환산)',
      value: `약 ${spotKr.toLocaleString('ko-KR')}원`,
      subLabel: '순수 금 가치 (1g)',
    },
    {
      icon: DollarSign,
      label: '원/달러 환율',
      value: `${krwPerUsd.toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} KRW`,
      subLabel: 'KRW/USD',
      exchangeChangeAmount: currentPrice.exchangeChangeAmount,
      exchangeChangePercent: currentPrice.exchangeChangePercent,
      exchangeTimeText: currentPrice.exchangeTimeText,
      exchangeIsRealtime: currentPrice.exchangeIsRealtime,
    },
    {
      icon: Percent,
      label: '국내 프리미엄',
      value:
        currentPrice.domesticPremium != null
          ? `${(currentPrice.domesticPremium * 100).toFixed(2)}%`
          : '1.5%',
      subLabel: '수급에 따라 변동',
    },
  ];

  return (
    <div className="rounded-xl p-4 sm:p-6 bg-card border border-border">
      <h3 className="text-base sm:text-lg font-semibold text-foreground mb-4 sm:mb-6">시장 지표</h3>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        {indicators.map((indicator, index) => {
          const exchangeIndicator = indicator as typeof indicator & {
            exchangeChangeAmount?: number;
            exchangeChangePercent?: number;
            exchangeTimeText?: string;
            exchangeIsRealtime?: boolean;
          };
          const hasExchangeDetail =
            exchangeIndicator.exchangeChangeAmount != null || exchangeIndicator.exchangeChangePercent != null;
          const hasExchangeTime =
            exchangeIndicator.exchangeTimeText != null && exchangeIndicator.exchangeTimeText !== '';
          const isExchangeCard = hasExchangeDetail || hasExchangeTime;
          return (
            <div
              key={index}
              className="flex items-center gap-3 sm:gap-4 p-3 rounded-lg bg-secondary/30 hover:bg-secondary/50 transition-colors min-w-0"
            >
              <div className="flex-shrink-0 p-2 rounded-lg bg-primary/10">
                <indicator.icon className="w-4 h-4 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] sm:text-xs text-muted-foreground truncate">{indicator.label}</p>
                <p className="text-base sm:text-lg font-semibold text-foreground truncate">{indicator.value}</p>
                {isExchangeCard && (
                  <>
                    {(exchangeIndicator.exchangeChangeAmount != null || exchangeIndicator.exchangeChangePercent != null) && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {exchangeIndicator.exchangeChangeAmount != null && (
                          <span className={exchangeIndicator.exchangeChangeAmount >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}>
                            {exchangeIndicator.exchangeChangeAmount >= 0 ? '+' : ''}{exchangeIndicator.exchangeChangeAmount}
                          </span>
                        )}
                        {exchangeIndicator.exchangeChangePercent != null && (
                          <span className={`ml-1 ${exchangeIndicator.exchangeChangePercent >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                            {exchangeIndicator.exchangeChangePercent >= 0 ? '+' : ''}{exchangeIndicator.exchangeChangePercent}%
                          </span>
                        )}
                      </p>
                    )}
                    {(exchangeIndicator.exchangeTimeText != null && exchangeIndicator.exchangeTimeText !== '') && (
                      <p className="text-[10px] sm:text-xs text-muted-foreground">
                        {exchangeIndicator.exchangeTimeText}
                        {exchangeIndicator.exchangeIsRealtime && ' 실시간'}
                      </p>
                    )}
                  </>
                )}
              </div>
              <p className="flex-shrink-0 text-[10px] sm:text-xs text-muted-foreground">{indicator.subLabel}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-4 sm:mt-6 p-3 sm:p-4 rounded-lg bg-secondary/20 border border-border">
        <p className="text-[11px] sm:text-xs text-muted-foreground mb-1.5 sm:mb-2">💡 국내 금 시세 계산 공식</p>
        <p className="text-[11px] sm:text-xs text-foreground/80 font-mono break-words">
          국내가(1g) = (국제가/31.1035) × 환율 × (1+프리미엄)
        </p>
      </div>
    </div>
  );
}
