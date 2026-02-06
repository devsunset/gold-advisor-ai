/**
 * 7일 금 시세 추이 라인 차트
 * - 1g 가격선, MA5, MA20(실제로는 7일 데이터이므로 MA7) 표시
 * - Recharts LineChart 사용, 툴팁에서 원화 포맷
 */
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { GoldPrice, formatKRW, calculateMA } from '@/lib/goldCalculations';

interface GoldPriceChartProps {
  /** 일자별 금 시세 배열 (최근 7일 등) */
  data: GoldPrice[];
  /** 예측 시세 시계열 (동일 길이, 없으면 null) */
  predictedSeries?: (number | null)[];
}

/**
 * data를 차트용으로 변환: 날짜(MM-DD), 1g 가격, MA5, MA20(또는 MA7).
 * 각 시점까지의 가격만 사용해 MA를 계산하므로 인덱스 4 이상에서만 MA5, 6 이상에서 MA20 표시.
 */
export function GoldPriceChart({ data, predictedSeries }: GoldPriceChartProps) {
  const chartData = data.map((item, index) => {
    const prices = data.slice(0, index + 1).map(p => p.domesticPrice1g);
    return {
      date: item.date.slice(5), // YYYY-MM-DD → MM-DD
      실제시세: item.domesticPrice1g,
      예측시세: predictedSeries?.[index] ?? null,
      MA5: index >= 4 ? calculateMA(prices, 5) : null,
      MA20: index >= 6 ? calculateMA(prices, 7) : null, // 7일뿐이면 MA7로 표기
    };
  });

  /**
   * Recharts Tooltip용 커스텀 컴포넌트.
   * active·payload·label 사용해 호버 시 날짜와 각 시리즈(가격, MA5, MA20) 값을 원화로 표시.
   */
  const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: Array<{ name: string; value: number; color?: string }>; label?: string }) => {
    if (active && payload?.length) {
      return (
        <div className="bg-card border border-border rounded-lg p-3 shadow-lg">
          <p className="text-muted-foreground text-xs mb-2">{label}</p>
          {payload.map((entry, index) => (
            <p key={index} className="text-sm font-medium" style={{ color: entry.color }}>
              {entry.name}: {formatKRW(entry.value)}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="rounded-xl p-6 bg-card border border-border">
      <h3 className="text-lg font-semibold text-foreground mb-6">7일 시세 추이 (실제 vs 예측)</h3>

      <div className="h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis
              dataKey="date"
              stroke="hsl(var(--muted-foreground))"
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
            />
            <YAxis
              stroke="hsl(var(--muted-foreground))"
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
              tickFormatter={(value) => `${(value / 1000).toFixed(0)}K`}
              domain={['dataMin - 1000', 'dataMax + 1000']}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend
              wrapperStyle={{ paddingTop: '20px' }}
              formatter={(value) => <span className="text-sm text-muted-foreground">{value}</span>}
            />
            <Line
              type="monotone"
              dataKey="실제시세"
              name="실제시세"
              stroke="hsl(var(--gold))"
              strokeWidth={3}
              dot={{ fill: 'hsl(var(--gold))', strokeWidth: 2, r: 4 }}
              activeDot={{ r: 6, stroke: 'hsl(var(--gold))', strokeWidth: 2 }}
            />
            <Line
              type="monotone"
              dataKey="예측시세"
              name="예측시세"
              stroke="hsl(var(--chart-ma5))"
              strokeWidth={2}
              strokeDasharray="4 4"
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="MA5"
              stroke="hsl(var(--chart-ma5))"
              strokeWidth={2}
              strokeDasharray="5 5"
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="MA20"
              stroke="hsl(var(--chart-ma20))"
              strokeWidth={2}
              strokeDasharray="5 5"
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
