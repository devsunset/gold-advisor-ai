/**
 * AI 분석 리포트 패널
 * - recommendation에 따라 매수/관망/매도 배지·메시지·색상 표시
 * - 내일 예상가·변동률, MA5/MA20, 현재가 표시
 */
import { Brain, TrendingUp, Pause, TrendingDown } from 'lucide-react';
import { formatKRW, formatPercent } from '@/lib/goldCalculations';

interface AIRecommendationProps {
  /** 매수/관망/매도 추천 결과 */
  recommendation: 'buy' | 'hold' | 'sell';
  /** 다음 거래일 예상 1g 가격 (원) */
  predictedPrice: number;
  /** 예상 변동률 (%) */
  predictedChangePercent: number;
  /** 5일 이동평균 가격 */
  ma5: number;
  /** 20일(또는 7일) 이동평균 가격 */
  ma20: number;
  /** 현재 1g 가격 */
  currentPrice: number;
}

/**
 * recommendation 값에 맞는 문구·아이콘·스타일을 반환.
 * buy: 매수 추천(녹색), sell: 매도 고려(빨강), hold: 관망(금색).
 */
function getRecommendationConfig(recommendation: 'buy' | 'hold' | 'sell') {
  switch (recommendation) {
    case 'buy':
      return {
        icon: TrendingUp,
        label: '매수 추천',
        message: '현재가가 이동평균선 아래에 있어 매수 적기로 판단됩니다.',
        color: 'text-success',
        bgColor: 'bg-success/10',
        borderColor: 'border-success/30',
      };
    case 'sell':
      return {
        icon: TrendingDown,
        label: '매도 고려',
        message: '현재가가 이동평균선 위에 있어 차익 실현을 고려해보세요.',
        color: 'text-destructive',
        bgColor: 'bg-destructive/10',
        borderColor: 'border-destructive/30',
      };
    default:
      return {
        icon: Pause,
        label: '관망 추천',
        message: '현재 시장이 횡보 중입니다. 추세 확인 후 진입을 권장합니다.',
        color: 'text-gold',
        bgColor: 'bg-gold/10',
        borderColor: 'border-gold/30',
      };
  }
}

/**
 * 추천 배지, 설명 문구, 내일 예상가, MA5/MA20, 현재가를 한 카드에 표시하는 컴포넌트.
 */
export function AIRecommendation({
  recommendation,
  predictedPrice,
  predictedChangePercent,
  ma5,
  ma20,
  currentPrice
}: AIRecommendationProps) {
  const config = getRecommendationConfig(recommendation);
  const Icon = config.icon;

  return (
    <div className="rounded-xl p-6 bg-card border border-border">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 rounded-lg bg-primary/10">
          <Brain className="w-5 h-5 text-primary" />
        </div>
        <h3 className="text-lg font-semibold text-foreground">AI 분석 리포트</h3>
      </div>

      <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full mb-6 ${config.bgColor} border ${config.borderColor}`}>
        <Icon className={`w-4 h-4 ${config.color}`} />
        <span className={`font-semibold ${config.color}`}>{config.label}</span>
      </div>

      <p className="text-muted-foreground mb-6 leading-relaxed">
        {config.message}
      </p>

      <div className="p-4 rounded-lg bg-secondary/50 mb-6">
        <p className="text-sm text-muted-foreground mb-2">내일 예상 가격</p>
        <div className="flex items-baseline gap-3">
          <span className="text-2xl font-bold text-foreground">{formatKRW(predictedPrice)}</span>
          <span className={`text-sm font-semibold ${predictedChangePercent >= 0 ? 'text-success' : 'text-destructive'}`}>
            {formatPercent(predictedChangePercent)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="p-3 rounded-lg bg-secondary/30">
          <p className="text-xs text-muted-foreground mb-1">MA5 (5일 이평선)</p>
          <p className="text-sm font-semibold text-chart-ma5">{formatKRW(ma5)}</p>
        </div>
        <div className="p-3 rounded-lg bg-secondary/30">
          <p className="text-xs text-muted-foreground mb-1">MA20 (20일 이평선)</p>
          <p className="text-sm font-semibold text-chart-ma20">{formatKRW(ma20)}</p>
        </div>
      </div>

      <div className="mt-4 p-3 rounded-lg bg-secondary/30">
        <p className="text-xs text-muted-foreground mb-1">현재가</p>
        <p className="text-sm font-semibold text-gold">{formatKRW(currentPrice)}</p>
      </div>
    </div>
  );
}
