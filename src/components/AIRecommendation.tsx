/**
 * AI 분석 리포트 패널 (AIRecommendation)
 *
 * - recommendation(buy/hold/sell)에 따라 배지·메시지·색상 표시.
 * - 긍정(매수)=빨강, 부정(매도)=파랑, 관망=금색.
 * - 내일 예상가(predictedPrice)·변동률(predictedChangePercent) 표시.
 * - embedded: true면 카드 래퍼 없이 내용만(상단 4패널용).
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
  /** true면 카드 래퍼 없이 내용만 (상단 그리드 패널용) */
  embedded?: boolean;
}

/**
 * recommendation 값에 맞는 문구·아이콘·스타일을 반환.
 * 긍정(매수) → 빨강, 부정(매도) → 파랑, 관망 → 금색(중립).
 */
function getRecommendationConfig(recommendation: 'buy' | 'hold' | 'sell') {
  switch (recommendation) {
    case 'buy':
      return {
        icon: TrendingUp,
        label: '매수 추천',
        message: '현재가가 이동평균선 아래에 있어 매수 적기로 판단됩니다.',
        color: 'text-red-600 dark:text-red-400',
        bgColor: 'bg-red-500/10',
        borderColor: 'border-red-500/30',
      };
    case 'sell':
      return {
        icon: TrendingDown,
        label: '매도 고려',
        message: '현재가가 이동평균선 위에 있어 차익 실현을 고려해보세요.',
        color: 'text-blue-600 dark:text-blue-400',
        bgColor: 'bg-blue-500/10',
        borderColor: 'border-blue-500/30',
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
 * 추천 배지, 설명 문구, 내일 예상가를 표시하는 컴포넌트.
 */
export function AIRecommendation({
  recommendation,
  predictedPrice,
  predictedChangePercent,
  embedded = false,
}: AIRecommendationProps) {
  const config = getRecommendationConfig(recommendation);
  const Icon = config.icon;

  const content = (
    <>
      <div className="flex items-center gap-2 mb-2">
        <div className="p-1.5 rounded-md bg-primary/10">
          <Brain className="w-4 h-4 text-primary" />
        </div>
        <h3 className="text-base font-semibold text-foreground">AI 분석 리포트</h3>
      </div>

      <div className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full mb-2 text-sm ${config.bgColor} border ${config.borderColor}`}>
        <Icon className={`w-3.5 h-3.5 ${config.color}`} />
        <span className={`font-semibold ${config.color}`}>{config.label}</span>
      </div>

      <p className="text-muted-foreground text-xs leading-snug mb-3">
        {config.message}
      </p>

      <div className="p-2.5 rounded-lg bg-secondary/50">
        <p className="text-[11px] text-muted-foreground mb-1">내일 예상 가격</p>
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="text-lg sm:text-xl font-bold text-foreground">{formatKRW(predictedPrice)}</span>
          <span className={`text-xs font-semibold ${predictedChangePercent >= 0 ? 'text-red-600 dark:text-red-400' : 'text-blue-600 dark:text-blue-400'}`}>
            {formatPercent(predictedChangePercent)}
          </span>
        </div>
      </div>
    </>
  );

  if (embedded) {
    return <div className="h-full flex flex-col">{content}</div>;
  }

  return (
    <div className="rounded-xl p-6 bg-card border border-border">
      {content}
    </div>
  );
}
