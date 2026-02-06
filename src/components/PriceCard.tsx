/**
 * 금 시세 카드: 1g 기준 제목, 가격, 전일 대비 변동·변동률
 * 메인 카드(isMain)는 강조 스타일(금색·글로우) 적용
 */
import { TrendingUp, TrendingDown } from 'lucide-react';
import { formatKRW, formatPercent } from '@/lib/goldCalculations';

interface PriceCardProps {
  /** 카드 제목 (예: "순금 1g", "내일 예상 1g") */
  title: string;
  /** 표시할 가격 (원) */
  price: number;
  /** 전일 대비 변동액 (원) */
  change: number;
  /** 전일 대비 변동률 (%) */
  changePercent: number;
  /** true면 메인 카드 스타일(큰 글씨·금색·테두리 강조) */
  isMain?: boolean;
  /** true면 카드 래퍼 없이 내용만 (상단 그리드 패널용) */
  embedded?: boolean;
}

/**
 * 1g 기준 현재가, 변동률 배지, 전일 대비 변동액을 보여주는 카드.
 * 플러스(상승): 빨간색, 마이너스(하락): 파란색.
 */
export function PriceCard({ title, price, change, changePercent, isMain = false, embedded = false }: PriceCardProps) {
  const isPositive = change >= 0;

  const content = (
    <>
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-muted-foreground text-xs font-medium">{title}</h3>
        <div className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
          isPositive
            ? 'bg-red-500/10 text-red-600 dark:text-red-400'
            : 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
        }`}>
          {isPositive ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
          {formatPercent(changePercent)}
        </div>
      </div>

      <div className="space-y-0.5">
        <p className={`font-bold tracking-tight ${isMain ? 'text-2xl text-gold' : 'text-xl text-foreground'}`}>
          {formatKRW(price)}
        </p>
        <p className={`text-xs ${isPositive ? 'text-red-600 dark:text-red-400' : 'text-blue-600 dark:text-blue-400'}`}>
          {isPositive ? '+' : ''}{formatKRW(change)} 전일 대비
        </p>
      </div>
    </>
  );

  if (embedded) {
    return <div className="transition-all duration-300">{content}</div>;
  }

  return (
    <div className={`rounded-xl p-6 transition-all duration-300 ${
      isMain
        ? 'gradient-card border border-gold/20 gold-glow'
        : 'bg-card border border-border hover:border-gold/30'
    }`}>
      {content}
    </div>
  );
}
