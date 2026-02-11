/**
 * 7일 금 시세 추이 라인 차트 (GoldPriceChart)
 *
 * - 라인: 국내 시세(원/g), 국제금(원/g 환산), 예측 시세(내일), MA5 (5일), MA20 (20일). 범례는 상단 4패널과 통일.
 * - 단일 Y축(원화): 국제금은 currentExchangeRate로 원/g 환산해 동일 축에 표시. 툴팁에 환산원화 + 원본 USD/oz.
 * - predictedPrice·currentPrice1g 있으면 '내일' 포인트 추가해 예측선·실제선 연장.
 */
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { GoldPrice, formatKRW, calculateMA, OUNCE_TO_GRAM } from '@/lib/goldCalculations';

interface GoldPriceChartProps {
  /** 일자별 금 시세 배열 (최근 7일 등) */
  data: GoldPrice[];
  /** 예측 시세 시계열 (동일 길이, 없으면 null) */
  predictedSeries?: (number | null)[];
  /** 내일 예상 1g 가격 (차트에 '내일' 포인트로 표시) */
  predictedPrice?: number;
  /** 현재 1g 가격 (내일 포인트에서 실제시세선 연장용) */
  currentPrice1g?: number;
  /** 현재 국제금 USD/oz (내일 포인트에서 국제금 라인 연장용) */
  currentInternationalUsdOz?: number;
  /** 금일 환율(KRW/USD) (국제금 USD→원화 환산용, 전 구간에 동일 적용) */
  currentExchangeRate?: number;
}

type ChartPoint = {
  date: string;
  실제시세: number | null;
  국제금환산: number | null;
  /** 툴팁에서 "원본 $X,XXX" 표시용 (차트 라인에는 미사용) */
  국제금USD?: number | null;
  예측시세: number | null;
  MA5: number | null;
  MA20: number | null;
};

/**
 * data를 차트용으로 변환: 날짜(MM-DD), 국내 1g, 국제금 USD/oz, MA5, MA20.
 * predictedPrice가 있으면 '내일' 포인트를 추가해 예측 시세선을 연장한다.
 */
export function GoldPriceChart({ data, predictedSeries, predictedPrice, currentPrice1g, currentInternationalUsdOz, currentExchangeRate }: GoldPriceChartProps) {
  const fx = currentExchangeRate ?? data[data.length - 1]?.exchangeRate;

  const baseData: ChartPoint[] = data.map((item, index) => {
    const prices = data.slice(0, index + 1).map(p => p.domesticPrice1g);
    const intlUsd = item.internationalPriceUsdOz ?? null;
    const intlKrw1g = fx != null && intlUsd != null ? Math.round((intlUsd * fx) / OUNCE_TO_GRAM) : null;
    return {
      date: item.date.slice(5), // YYYY-MM-DD → MM-DD
      실제시세: item.domesticPrice1g,
      국제금환산: intlKrw1g,
      국제금USD: intlUsd,
      예측시세: predictedSeries?.[index] ?? null,
      MA5: index >= 4 ? calculateMA(prices, 5) : null,
      MA20: index >= 1 ? calculateMA(prices, Math.min(7, index + 1)) : null, // 7일 데이터면 2~7일 확장 이평으로 라인 표시
    };
  });

  const chartData: ChartPoint[] =
    predictedPrice != null && currentPrice1g != null
      ? [
          ...baseData,
          {
            date: '내일',
            실제시세: currentPrice1g,
            국제금환산: fx != null && currentInternationalUsdOz != null ? Math.round((currentInternationalUsdOz * fx) / OUNCE_TO_GRAM) : null,
            국제금USD: currentInternationalUsdOz ?? null,
            예측시세: predictedPrice,
            MA5: null,
            MA20: null,
          },
        ]
      : baseData;

  /** 달러 포맷 (USD/oz, 툴팁 원본 표시용) */
  const formatUSD = (v: number) => `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  /**
   * Recharts Tooltip: 원화 포맷. 국제금 라인일 때는 환산값 + 원본 USD/oz 함께 표시.
   */
  const CustomTooltip = ({
    active,
    payload,
    label,
  }: {
    active?: boolean;
    payload?: Array<{ name: string; value?: number; color?: string; dataKey?: string; payload?: ChartPoint }>;
    label?: string;
  }) => {
    if (active && payload?.length) {
      return (
        <div className="bg-card border border-border rounded-lg p-2.5 sm:p-3 shadow-lg max-w-[90vw]">
          <p className="text-muted-foreground text-[10px] sm:text-xs mb-1.5 sm:mb-2">{label}</p>
          {payload.map((entry, index) => {
            if (entry.value == null) return null;
            const isIntl = entry.dataKey === '국제금환산';
            const usdOrig = entry.payload?.국제금USD;
            return (
              <p key={index} className="text-xs sm:text-sm font-medium" style={{ color: entry.color }}>
                {entry.name}: {formatKRW(entry.value)}
                {isIntl && usdOrig != null && <span className="text-muted-foreground font-normal"> (원본 {formatUSD(usdOrig)})</span>}
              </p>
            );
          })}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="rounded-xl p-4 sm:p-6 bg-card border border-border overflow-hidden">
      <h3 className="text-base sm:text-lg font-semibold text-foreground mb-4 sm:mb-6">7일 시세 추이 + 내일 예측</h3>

      <div className="h-[240px] sm:h-[300px] min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis
              dataKey="date"
              stroke="hsl(var(--muted-foreground))"
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
              interval={0}
            />
            <YAxis
              stroke="hsl(var(--muted-foreground))"
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
              width={36}
              tickFormatter={(value) => `${(value / 1000).toFixed(0)}K`}
              domain={['dataMin - 1000', 'dataMax + 1000']}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend
              wrapperStyle={{ paddingTop: '12px' }}
              formatter={(value) => <span className="text-xs sm:text-sm text-muted-foreground">{value}</span>}
            />
            <Line
              type="monotone"
              dataKey="실제시세"
              name="국내 시세(원/g)"
              stroke="hsl(var(--gold))"
              strokeWidth={3}
              dot={{ fill: 'hsl(var(--gold))', strokeWidth: 2, r: 4 }}
              activeDot={{ r: 6, stroke: 'hsl(var(--gold))', strokeWidth: 2 }}
            />
            <Line
              type="monotone"
              dataKey="국제금환산"
              name="국제금(원/g)"
              stroke="hsl(210 70% 48%)"
              strokeWidth={2}
              dot={{ fill: 'hsl(210 70% 48%)', strokeWidth: 2, r: 3 }}
              activeDot={{ r: 5 }}
              connectNulls
            />
            <Line
              type="monotone"
              dataKey="예측시세"
              name="예측 시세(내일)"
              stroke="hsl(var(--chart-ma5))"
              strokeWidth={2}
              strokeDasharray="4 4"
              dot={{ r: 4 }}
              connectNulls
            />
            <Line
              type="monotone"
              dataKey="MA5"
              name="MA5 (5일)"
              stroke="hsl(var(--chart-ma5))"
              strokeWidth={2}
              strokeDasharray="5 5"
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="MA20"
              name="MA20 (20일)"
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
