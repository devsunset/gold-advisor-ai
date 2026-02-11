/**
 * 금 시세 API 서버 (Express)
 *
 * 사용법 (인자만 사용, 환경 변수 없음)
 *   node index.js [port]                    → HTTP, port 기본 9443
 *   node index.js [port] --https --cert <인증서경로> --key <비밀키경로>  → HTTPS
 *
 * 예시
 *   node index.js
 *   node index.js 3002
 *   node index.js 9443 --https --cert /workspace/app/ssl/certificate.crt --key /workspace/app/ssl/private.key
 *
 * API: GET /api/market (시세·추천·예상가), GET /api/health (헬스체크)
 * CORS: origin *, methods GET/OPTIONS
 */
import fs from 'fs';
import https from 'https';
import express from 'express';
import cors from 'cors';
import { buildMarketData } from './services/goldService.js';

const DEFAULT_PORT = 9443;

function parseArgs() {
  const argv = process.argv.slice(2);
  let port = null;
  let useHttps = false;
  let certPath = null;
  let keyPath = null;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--https') {
      useHttps = true;
    } else if (a === '--cert' && argv[i + 1]) {
      certPath = argv[++i];
    } else if (a === '--key' && argv[i + 1]) {
      keyPath = argv[++i];
    } else if (a.startsWith('-')) {
      continue;
    } else {
      const n = parseInt(a, 10);
      if (Number.isFinite(n) && n > 0 && n < 65536 && port === null) {
        port = n;
      }
    }
  }

  const finalPort = port ?? DEFAULT_PORT;
  if (useHttps && (!certPath || !keyPath)) {
    console.error('Usage: node index.js [port] --https --cert <path> --key <path>');
    process.exit(1);
  }
  return { port: finalPort, useHttps, certPath, keyPath };
}

const { port, useHttps, certPath, keyPath } = parseArgs();
const app = express();

app.use(
  cors({
    origin: '*',
    methods: ['GET', 'OPTIONS'],
    allowedHeaders: ['Accept', 'Origin'],
    credentials: false,
  })
);
app.use(express.json());

app.get('/api/market', async (req, res) => {
  try {
    const data = await buildMarketData();
    res.json(data);
  } catch (err) {
    console.error('GET /api/market', err);
    res.status(500).json({ error: err.message || '시세 조회 실패' });
  }
});

app.get('/api/health', (_, res) => res.json({ ok: true }));

function run() {
  if (useHttps) {
    try {
      const options = {
        key: fs.readFileSync(keyPath),
        cert: fs.readFileSync(certPath),
      };
      https.createServer(options, app).listen(port, () => {
        console.log(`Gold Advisor API (HTTPS) at https://localhost:${port}`);
      });
    } catch (err) {
      console.error('HTTPS 인증서 로드 실패:', err.message);
      process.exit(1);
    }
  } else {
    app.listen(port, () => {
      console.log(`Gold Advisor API at http://localhost:${port}`);
    });
  }
}

run();
