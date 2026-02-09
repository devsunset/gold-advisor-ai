/**
 * 금 시세 API 서버 진입점 (Express)
 *
 * 제공 API
 * - GET /api/market: 대시보드용 시세·추천·예상가 일괄 반환 (goldService.buildMarketData)
 * - GET /api/health: 헬스체크 (로드밸런서·모니터링용)
 *
 * 환경 변수
 * - PORT: 서버 포트 (기본 3001)
 *
 * @module server/index
 */
import express from 'express';
import cors from 'cors';
import { buildMarketData } from './services/goldService.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

/**
 * GET /api/market
 * 금 시세 대시보드에 필요한 전체 데이터를 한 번에 반환.
 * - currentPrice: 오늘 국내 1g/3.75g, 국제가(XAU/USD), 환율, 스팟원화, 함축 프리미엄
 * - historicalPrices: 최근 7일 일별 시세 (차트·전일대비용)
 * - priceChange, priceChangePercent: 전일 대비 변동
 * - ma5, ma20: 5일·7일(또는 20일) 이동평균
 * - recommendation: 'buy' | 'hold' | 'sell' (현재가 vs MA5·MA20)
 * - predictedPrice, predictedChangePercent, predictedSeries: 다음 거래일 예상가·변동률·시계열
 * - source: 데이터 소스 정보 (goldPrice, exchangeRate, history, domesticOverride)
 * @returns {Object} MarketData JSON
 */
app.get('/api/market', async (req, res) => {
  try {
    const data = await buildMarketData();
    res.json(data);
  } catch (err) {
    console.error('GET /api/market', err);
    res.status(500).json({ error: err.message || '시세 조회 실패' });
  }
});

/**
 * GET /api/health
 * 헬스체크. 항상 200 + { ok: true } 반환. (로드밸런서·모니터링용)
 */
app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`Gold Advisor API running at http://localhost:${PORT}`);
});
