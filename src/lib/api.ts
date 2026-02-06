/**
 * 백엔드 시세 API 호출 모듈
 * - 타임아웃 5초로 무한 대기 방지
 * - 실패 시 null 반환
 */
import type { GoldPrice, MarketData } from './goldCalculations';

const API_BASE = import.meta.env.VITE_API_URL || '';
const TIMEOUT_MS = 5000;

/**
 * GET /api/market 호출하여 시세 데이터 조회.
 * AbortController로 TIMEOUT_MS 초과 시 요청 중단 후 null 반환.
 * 4xx/5xx 응답도 null 반환. 성공 시 응답을 normalizeMarketData로 정규화 후 반환.
 * @returns {Promise<MarketData|null>} 시세 데이터 또는 null
 */
export async function getMarketData(): Promise<MarketData | null> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE}/api/market`, { signal: controller.signal });
    clearTimeout(id);
    if (!res.ok) return null;
    const raw = await res.json();
    return normalizeMarketData(raw);
  } catch {
    clearTimeout(id);
    return null;
  }
}

/** API 응답의 시세 한 건 (domesticPrice375g 생략 가능) */
interface PriceLike {
  domesticPrice1g?: number;
  domesticPrice375g?: number;
  [key: string]: unknown;
}

/** API 응답 전체 (currentPrice·historicalPrices 생략 가능) */
interface MarketDataRaw {
  currentPrice?: PriceLike;
  historicalPrices?: PriceLike[];
  source?: { goldPrice?: string; exchangeRate?: string; history?: string; domesticOverride?: string };
  predictedPrice375g?: number;
  predictedSeries?: (number | null)[];
  [key: string]: unknown;
}

/**
 * 서버 응답이 domesticPrice375g를 생략했을 수 있으므로 1g×3.75로 채워 넣는다.
 * currentPrice, historicalPrices 각 항목에 대해 domesticPrice375g 보정.
 * @param raw - /api/market 응답 객체
 * @returns {MarketData} 프론트에서 기대하는 MarketData 형태
 */
function normalizeMarketData(raw: MarketDataRaw): MarketData {
  const fill375 = (p: PriceLike): GoldPrice => ({
    ...(p as GoldPrice),
    domesticPrice375g: p.domesticPrice375g ?? Math.round((p.domesticPrice1g ?? 0) * 3.75),
  });
  const current = raw.currentPrice ?? {};
  const history = raw.historicalPrices ?? [];
  return {
    ...raw,
    currentPrice: fill375(current),
    historicalPrices: history.map(fill375),
  } as MarketData;
}
