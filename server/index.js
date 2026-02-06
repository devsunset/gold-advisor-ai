/**
 * 금 시세 API 서버 진입점
 * - Express 기반 REST API
 * - /api/market: 국내 금 시세(1g 기준) 및 과거 추이 반환
 * - /api/health: 서버 상태 확인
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
 * 금 시세 대시보드에 필요한 전체 데이터를 한 번에 반환한다.
 * - currentPrice: 오늘 기준 국내 순금 1g/3.75g 가격, 국제가, 환율
 * - historicalPrices: 최근 7일 시세 (차트용)
 * - priceChange, priceChangePercent: 전일 대비 변동
 * - ma5, ma20: 이동평균 (추천 로직용)
 * - recommendation: 'buy' | 'hold' | 'sell'
 * - predictedPrice, predictedChangePercent: 다음 거래일 예상가
 * @returns {Object} MarketData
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
 * 로드밸런서/모니터링용 헬스체크. 항상 200 + { ok: true } 반환.
 */
app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`Gold Advisor API running at http://localhost:${PORT}`);
});
