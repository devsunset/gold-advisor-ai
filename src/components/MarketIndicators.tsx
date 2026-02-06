import { DollarSign, Globe, Percent } from 'lucide-react';
import { GoldPrice } from '@/lib/goldCalculations';

interface MarketIndicatorsProps {
  currentPrice: GoldPrice;
}

export function MarketIndicators({ currentPrice }: MarketIndicatorsProps) {
  const indicators = [
    {
      icon: Globe,
      label: '국제 금 시세',
      value: `$${currentPrice.internationalPrice.toFixed(2)}`,
      subLabel: 'XAU/USD (1oz)',
    },
    {
      icon: DollarSign,
      label: '원/달러 환율',
      value: `₩${currentPrice.exchangeRate.toFixed(1)}`,
      subLabel: 'KRW/USD',
    },
    {
      icon: Percent,
      label: '국내 프리미엄',
      value: '1.5%',
      subLabel: '수급에 따라 변동',
    },
  ];

  return (
    <div className="rounded-xl p-6 bg-card border border-border">
      <h3 className="text-lg font-semibold text-foreground mb-6">시장 지표</h3>
      
      <div className="space-y-4">
        {indicators.map((indicator, index) => (
          <div 
            key={index}
            className="flex items-center gap-4 p-3 rounded-lg bg-secondary/30 hover:bg-secondary/50 transition-colors"
          >
            <div className="p-2 rounded-lg bg-primary/10">
              <indicator.icon className="w-4 h-4 text-primary" />
            </div>
            <div className="flex-1">
              <p className="text-xs text-muted-foreground">{indicator.label}</p>
              <p className="text-lg font-semibold text-foreground">{indicator.value}</p>
            </div>
            <p className="text-xs text-muted-foreground">{indicator.subLabel}</p>
          </div>
        ))}
      </div>

      {/* 계산 공식 */}
      <div className="mt-6 p-4 rounded-lg bg-secondary/20 border border-border">
        <p className="text-xs text-muted-foreground mb-2">💡 국내 금 시세 계산 공식</p>
        <p className="text-xs text-foreground/80 font-mono">
          국내가(1g) = (국제가/31.1035) × 환율 × (1+프리미엄)
        </p>
      </div>
    </div>
  );
}
