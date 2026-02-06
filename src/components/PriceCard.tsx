import { TrendingUp, TrendingDown } from 'lucide-react';
import { formatKRW, formatPercent } from '@/lib/goldCalculations';

interface PriceCardProps {
  title: string;
  price: number;
  change: number;
  changePercent: number;
  isMain?: boolean;
}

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
