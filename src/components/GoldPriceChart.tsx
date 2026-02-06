import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { GoldPrice, formatKRW, calculateMA } from '@/lib/goldCalculations';

interface GoldPriceChartProps {
  data: GoldPrice[];
}

export function GoldPriceChart({ data }: GoldPriceChartProps) {
  // 차트 데이터에 이동평균선 추가
  const chartData = data.map((item, index) => {
    const prices = data.slice(0, index + 1).map(p => p.domesticPrice1g);
    return {
      date: item.date.slice(5), // MM-DD 형식
      가격: item.domesticPrice1g,
      MA5: index >= 4 ? calculateMA(prices, 5) : null,
      MA20: index >= 6 ? calculateMA(prices, 7) : null, // 7일 데이터
    };
  });

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-card border border-border rounded-lg p-3 shadow-lg">
          <p className="text-muted-foreground text-xs mb-2">{label}</p>
          {payload.map((entry: any, index: number) => (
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
      <h3 className="text-lg font-semibold text-foreground mb-6">7일 시세 추이</h3>
      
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
              dataKey="가격" 
              stroke="hsl(var(--gold))" 
              strokeWidth={3}
              dot={{ fill: 'hsl(var(--gold))', strokeWidth: 2, r: 4 }}
              activeDot={{ r: 6, stroke: 'hsl(var(--gold))', strokeWidth: 2 }}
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
