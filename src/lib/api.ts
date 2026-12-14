/**
 * 백엔드 시세 API 호출 모듈
 *
 * - getMarketData(): GET /api/market → MarketData 반환 (실패 시 null)
 * - 타임아웃 20초(외부 시세 수집 대기), domesticPrice375g 등 normalizeMarketData로 보정
 * - API_BASE: DEV → http://127.0.0.1:9443, 그 외 → VITE_API_URL 또는 sunsetserver.mooo.com:9443
 *
 * @module src/lib/api
 */
import type { GoldPrice, MarketData } from './goldCalculations';

/** 로컬 개발 시 127.0.0.1:9443, 그 외(빌드/배포)는 sunsetserver.mooo.com:9443 또는 VITE_API_URL */
const API_BASE =
  import.meta.env.DEV
    ? 'http://127.0.0.1:9443'
    : (import.meta.env.VITE_API_URL ?? 'https://sunsetserver.mooo.com:9443');
/** 요청 타임아웃(ms). 초과 시 요청 중단 후 null 반환 */
const TIMEOUT_MS = 30_000;

/**
 * GET /api/market 호출하여 시세·추천·예상가 전체 조회.
 * - 타임아웃 초과 또는 4xx/5xx 시 null 반환
 * - 성공 시 normalizeMarketData로 domesticPrice375g 등 보정 후 반환
 * @returns 시세 데이터 또는 null
 */
export async function getMarketData(): Promise<MarketData | null> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE}/api/market`, { signal: controller.signal, cache: 'no-store' });
    clearTimeout(id);
    if (!res.ok) return null;
    const raw = await res.json();
    return normalizeMarketData(raw);
  } catch {
    clearTimeout(id);
    return null;
  }
}

/** API 응답 내 시세 한 건. domesticPrice375g 생략 가능(1g×3.75로 보정) */
interface PriceLike {
  domesticPrice1g?: number;
  domesticPrice375g?: number;
  [key: string]: unknown;
}

/** /api/market 원본 응답 형태 */
interface MarketDataRaw {
  currentPrice?: PriceLike;
  historicalPrices?: PriceLike[];
  source?: { goldPrice?: string; exchangeRate?: string; history?: string; domesticPrice?: string };
  predictedPrice375g?: number;
  predictedSeries?: (number | null)[];
  [key: string]: unknown;
}

/**
 * 서버 응답 정규화: domesticPrice375g 미존재 시 1g×3.75 반올림으로 채움.
 * currentPrice, historicalPrices 각 항목에 적용.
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
