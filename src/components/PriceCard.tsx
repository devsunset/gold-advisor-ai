/**
 * 금 시세 카드: 제목(1g/1돈), 가격, 전일 대비 변동·변동률
 * 메인 카드(isMain)는 강조 스타일(금색·글로우) 적용
 */
import { TrendingUp, TrendingDown } from 'lucide-react';
import { formatKRW, formatPercent } from '@/lib/goldCalculations';

interface PriceCardProps {
  /** 카드 제목 (예: "순금 1g", "순금 3.75g (1돈)") */
  title: string;
  /** 표시할 가격 (원) */
  price: number;
  /** 전일 대비 변동액 (원) */
  change: number;
  /** 전일 대비 변동률 (%) */
  changePercent: number;
  /** true면 메인 카드 스타일(큰 글씨·금색·테두리 강조) */
  isMain?: boolean;
}

/**
 * 한 단위(1g 또는 1돈)의 현재가, 변동률 배지, 전일 대비 변동액을 보여주는 카드.
 * change >= 0 이면 상승(녹색), 아니면 하락(빨강) 아이콘·색상 적용.
 */
export function PriceCard({ title, price, change, changePercent, isMain = false }: PriceCardProps) {
  const isPositive = change >= 0;

  return (
    <div className={`rounded-xl p-6 transition-all duration-300 ${
      isMain
        ? 'gradient-card border border-gold/20 gold-glow'
        : 'bg-card border border-border hover:border-gold/30'
    }`}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-muted-foreground text-sm font-medium">{title}</h3>
        <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold ${
          isPositive
            ? 'bg-success/10 text-success'
            : 'bg-destructive/10 text-destructive'
        }`}>
          {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
          {formatPercent(changePercent)}
        </div>
      </div>

      <div className="space-y-2">
        <p className={`font-bold tracking-tight ${isMain ? 'text-4xl text-gold' : 'text-2xl text-foreground'}`}>
          {formatKRW(price)}
        </p>
        <p className={`text-sm ${isPositive ? 'text-success' : 'text-destructive'}`}>
          {isPositive ? '+' : ''}{formatKRW(change)} 전일 대비
        </p>
      </div>
    </div>
  );
}
