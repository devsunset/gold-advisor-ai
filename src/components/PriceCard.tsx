/**
 * 금 시세 카드 (PriceCard)
 *
 * - 1g 기준 제목(title), 가격(price), 전일 대비 변동(change)·변동률(changePercent)
 * - isMain: true면 메인 카드 스타일(금색·글로우·큰 글씨)
 * - embedded: true면 카드 래퍼 없이 내용만(상단 4패널용)
 * - 색상: 상승(플러스)=빨강, 하락(마이너스)=파랑
 */
import { TrendingUp, TrendingDown } from 'lucide-react';
import { formatKRW, formatPercent } from '@/lib/goldCalculations';

interface PriceCardProps {
  title: string;
  price: number;
  change: number;
  changePercent: number;
  isMain?: boolean;
  embedded?: boolean;
}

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
        <p className={`font-bold tracking-tight ${isMain ? 'text-xl sm:text-2xl text-gold' : 'text-lg sm:text-xl text-foreground'}`}>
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
