/**
 * 이평선·현재가 패널 (MovingAveragePanel)
 *
 * - MA5(5일), MA20(20일) 이동평균과 현재가(1g) 표시.
 * - 상단 4패널 중 4번째 패널용. 차트 범례(MA5 (5일), MA20 (20일))와 통일.
 */
import { LineChart } from 'lucide-react';
import { formatKRW } from '@/lib/goldCalculations';

interface MovingAveragePanelProps {
  ma5: number;
  ma20: number;
  currentPrice: number;
}

export function MovingAveragePanel({ ma5, ma20, currentPrice }: MovingAveragePanelProps) {
  return (
    <>
      <div className="flex items-center gap-2 mb-3">
        <div className="p-1.5 rounded-md bg-primary/10">
          <LineChart className="w-4 h-4 text-primary" />
        </div>
        <h3 className="text-sm sm:text-base font-semibold text-foreground">이평선·현재가</h3>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-2">
        <div className="p-2 rounded-lg bg-secondary/30">
          <p className="text-[10px] text-muted-foreground mb-0.5">MA5 (5일)</p>
          <p className="text-xs font-semibold text-chart-ma5">{formatKRW(ma5)}</p>
        </div>
        <div className="p-2 rounded-lg bg-secondary/30">
          <p className="text-[10px] text-muted-foreground mb-0.5">MA20 (20일)</p>
          <p className="text-xs font-semibold text-chart-ma20">{formatKRW(ma20)}</p>
        </div>
      </div>

      <div className="p-2 rounded-lg bg-secondary/30">
        <p className="text-[10px] text-muted-foreground mb-0.5">현재가 (1g)</p>
        <p className="text-xs font-semibold text-gold">{formatKRW(currentPrice)}</p>
      </div>
    </>
  );
}
