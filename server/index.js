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
import { createBrotliDecompress } from 'zlib';
import express from 'express';
import cors from 'cors';
import { buildMarketData } from './services/goldService.js';

const DEFAULT_PORT = 9443;
const JSON_BODY_LIMIT = 100 * 1024;

function decompressBrotliJson(req, res, next) {
  const encoding = (req.headers['content-encoding'] || '').trim().toLowerCase();
  const contentType = req.headers['content-type'] || '';

  if (encoding !== 'br' || !/^application\/(?:[\w.-]+\+)?json\b/i.test(contentType)) {
    return next();
  }

  const decoder = createBrotliDecompress();
  const chunks = [];
  let size = 0;
  let compressedSize = 0;
  let failed = false;

  const fail = (status, message) => {
    if (failed) return;
    failed = true;
    req.unpipe(decoder);
    decoder.destroy();
    res.status(status).json({ error: message });
  };

  decoder.on('data', (chunk) => {
    size += chunk.length;
    if (size > JSON_BODY_LIMIT) {
      fail(413, '요청 본문이 너무 큽니다');
      return;
    }
    chunks.push(chunk);
  });

  decoder.on('error', () => fail(400, '잘못된 Brotli 압축 데이터입니다'));
  decoder.on('end', () => {
    if (failed) return;
    try {
      const text = Buffer.concat(chunks).toString('utf8');
      const body = JSON.parse(text);
      if (body === null || typeof body !== 'object') {
        return fail(400, '잘못된 JSON 요청 본문입니다');
      }
      req.body = body;
      req._body = true;
      next();
    } catch {
      fail(400, '잘못된 JSON 요청 본문입니다');
    }
  });

  req.on('data', (chunk) => {
    compressedSize += chunk.length;
    if (compressedSize > JSON_BODY_LIMIT) {
      fail(413, '요청 본문이 너무 큽니다');
    }
  });

  req.pipe(decoder);
}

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
app.use(decompressBrotliJson);
app.use(express.json({ limit: JSON_BODY_LIMIT }));

app.get('/api/market', async (req, res) => {
  res.set('Cache-Control', 'no-store');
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
