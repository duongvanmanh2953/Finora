import http from 'node:http';
import './envLoader';
import { handleUnifiedApiRequest } from './unifiedApiHandler';

const PORT = Number(process.env.API_PORT || process.env.PORT || 7003);
const HOST = process.env.HOST || '0.0.0.0';

const productionOrigins = [
  'https://tichsan.site',
  'https://www.tichsan.site',
  'https://app.tichsan.site',
  'https://auth.tichsan.site',
  'capacitor://localhost',
  'https://localhost'
];
const developmentOrigins = [
  'http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175',
  'http://localhost:7000', 'http://localhost:7001', 'http://localhost:7002'
];
const allowedOrigins = new Set([
  ...productionOrigins,
  ...(process.env.NODE_ENV === 'production' ? [] : developmentOrigins),
  ...(process.env.CORS_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean)
]);

const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');

  const origin = req.headers.origin;
  if (origin && !allowedOrigins.has(origin)) {
    res.statusCode = 403;
    res.end();
    return;
  }
  if (origin) {
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Refresh-Token, X-Native-Handoff, X-Requested-With, Accept, Origin');
  }

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  // Quick health check endpoint
  const url = new URL(req.url || '/', 'http://localhost');
  if (url.pathname === '/health' || (url.pathname === '/api/health' && req.method === 'GET')) {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ status: 'ok', timestamp: new Date().toISOString(), uptime: process.uptime() }));
    return;
  }

  try {
    const handled = await handleUnifiedApiRequest(req, res);
    if (!handled) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ success: false, error: `Route not found: ${url.pathname}` }));
    }
  } catch (err: any) {
    console.error('[API Server Error]:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ success: false, error: 'Internal Server Error' }));
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log(`====================================================`);
  console.log(`🚀 Finora API Backend Server is running!`);
  console.log(`📡 URL: http://${HOST}:${PORT}`);
  console.log(`⚡ Node: ${process.version}`);
  console.log(`====================================================`);
});

const shutdown = () => {
  console.log('\nShutting down Finora API server...');
  server.close(() => {
    console.log('Server closed gracefully.');
    process.exit(0);
  });
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
