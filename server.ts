import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import dotenv from 'dotenv';
import { WebSocketServer, WebSocket, type RawData } from 'ws';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const RAW_MP_URL = (
  process.env.MULTIPLAYER_SERVER_URL ||
  process.env.VITE_MULTIPLAYER_URL ||
  'https://arcade-z.onrender.com'
).replace(/\/+$/, '');

function toWsUrl(httpUrl: string): string {
  if (httpUrl.startsWith('https://')) return `wss://${httpUrl.slice('https://'.length)}/ws`;
  if (httpUrl.startsWith('http://')) return `ws://${httpUrl.slice('http://'.length)}/ws`;
  return 'wss://arcade-z.onrender.com/ws';
}

const UPSTREAM_HTTP_URL = RAW_MP_URL;
const UPSTREAM_WS_URL = toWsUrl(RAW_MP_URL);

function authHeaders(req: { headers: Record<string, unknown> }): Record<string, string> {
  const auth = req.headers.authorization;
  return typeof auth === 'string' && auth ? { Authorization: auth } : {};
}

async function forwardMpJson(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  upstreamPath: string,
  body?: unknown,
  extraHeaders?: Record<string, string>
): Promise<{ status: number; data: unknown }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 14_000);
  try {
    const res = await fetch(`${UPSTREAM_HTTP_URL}${upstreamPath}`, {
      method,
      headers: {
        ...(method === 'POST' || method === 'PATCH' ? { 'Content-Type': 'application/json' } : {}),
        ...(extraHeaders ?? {}),
      },
      body: method === 'POST' || method === 'PATCH' ? JSON.stringify(body ?? {}) : undefined,
      signal: controller.signal,
    });
    const text = await res.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { error: text || `HTTP ${res.status}` };
    }
    return { status: res.status, data };
  } catch (err) {
    return {
      status: 502,
      data: {
        error: 'Servidor multijugador suspendido o inaccesible',
        detail: err instanceof Error ? err.message : String(err),
      },
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  // Whitelisted proxy routes to the Render multiplayer server (avoids browser CORS issues in preview frames)
  app.get('/api/mp/health', async (_req, res) => {
    const out = await forwardMpJson('GET', '/health');
    res.status(out.status).json(out.data);
  });

  app.get('/api/mp/rooms', async (_req, res) => {
    const out = await forwardMpJson('GET', '/api/rooms');
    res.status(out.status).json(out.data);
  });

  app.post('/api/mp/rooms', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const out = await forwardMpJson('POST', '/api/rooms', {
      name: typeof body.name === 'string' ? body.name.slice(0, 42) : undefined,
      mode: typeof body.mode === 'string' ? body.mode : 'ciudad',
      mapId: typeof body.mapId === 'string' ? body.mapId : 'justice_city',
      maxPlayers: Number(body.maxPlayers) || 16,
      customBlueprint: body.customBlueprint ?? null,
    });
    res.status(out.status).json(out.data);
  });

  app.get('/api/mp/clans', async (_req, res) => {
    const out = await forwardMpJson('GET', '/api/clans');
    res.status(out.status).json(out.data);
  });

  app.get('/api/mp/leaderboard', async (_req, res) => {
    const out = await forwardMpJson('GET', '/api/leaderboard');
    res.status(out.status).json(out.data);
  });

  app.get('/api/mp/maps', async (_req, res) => {
    const out = await forwardMpJson('GET', '/api/maps');
    res.status(out.status).json(out.data);
  });

  // --- Cuentas y skins ---
  app.post('/api/mp/auth/login', async (req, res) => {
    const out = await forwardMpJson('POST', '/api/auth/login', req.body ?? {});
    res.status(out.status).json(out.data);
  });

  app.post('/api/mp/auth/register', async (req, res) => {
    const out = await forwardMpJson('POST', '/api/auth/register', req.body ?? {});
    res.status(out.status).json(out.data);
  });

  app.post('/api/mp/auth/refresh', async (req, res) => {
    const out = await forwardMpJson('POST', '/api/auth/refresh', req.body ?? {});
    res.status(out.status).json(out.data);
  });

  app.get('/api/mp/me', async (req, res) => {
    const out = await forwardMpJson('GET', '/api/me', undefined, authHeaders(req));
    res.status(out.status).json(out.data);
  });

  app.patch('/api/mp/profile', async (req, res) => {
    const out = await forwardMpJson('PATCH', '/api/profile', req.body ?? {}, authHeaders(req));
    res.status(out.status).json(out.data);
  });

  // --- Invitaciones de clan ---
  app.get('/api/mp/clans/invites', async (req, res) => {
    const out = await forwardMpJson('GET', '/api/clans/invites', undefined, authHeaders(req));
    res.status(out.status).json(out.data);
  });

  app.post('/api/mp/clans/invites/accept', async (req, res) => {
    const out = await forwardMpJson('POST', '/api/clans/invites/accept', req.body ?? {}, authHeaders(req));
    res.status(out.status).json(out.data);
  });

  app.post('/api/mp/clans/invites/decline', async (req, res) => {
    const out = await forwardMpJson('POST', '/api/clans/invites/decline', req.body ?? {}, authHeaders(req));
    res.status(out.status).json(out.data);
  });

  app.get('/api/mp/clans/captcha', async (_req, res) => {
    const out = await forwardMpJson('GET', '/api/clans/captcha');
    res.status(out.status).json(out.data);
  });

  app.post('/api/mp/clans', async (req, res) => {
    const out = await forwardMpJson('POST', '/api/clans', req.body ?? {}, authHeaders(req));
    res.status(out.status).json(out.data);
  });

  app.patch('/api/mp/clans', async (req, res) => {
    const out = await forwardMpJson('PATCH', '/api/clans', req.body ?? {}, authHeaders(req));
    res.status(out.status).json(out.data);
  });

  app.delete('/api/mp/clans', async (req, res) => {
    const out = await forwardMpJson('DELETE', '/api/clans', undefined, authHeaders(req));
    res.status(out.status).json(out.data);
  });

  app.post('/api/mp/clans/kick', async (req, res) => {
    const out = await forwardMpJson('POST', '/api/clans/kick', req.body ?? {}, authHeaders(req));
    res.status(out.status).json(out.data);
  });

  app.post('/api/mp/clans/role', async (req, res) => {
    const out = await forwardMpJson('POST', '/api/clans/role', req.body ?? {}, authHeaders(req));
    res.status(out.status).json(out.data);
  });

  app.post('/api/mp/clans/transfer', async (req, res) => {
    const out = await forwardMpJson('POST', '/api/clans/transfer', req.body ?? {}, authHeaders(req));
    res.status(out.status).json(out.data);
  });

  app.post('/api/mp/clans/leave', async (req, res) => {
    const out = await forwardMpJson('POST', '/api/clans/leave', req.body ?? {}, authHeaders(req));
    res.status(out.status).json(out.data);
  });

  app.get('/api/mp/clans/members', async (req, res) => {
    const out = await forwardMpJson('GET', '/api/clans/members', undefined, authHeaders(req));
    res.status(out.status).json(out.data);
  });

  app.get('/api/mp/friends', async (req, res) => {
    const out = await forwardMpJson('GET', '/api/friends', undefined, authHeaders(req));
    res.status(out.status).json(out.data);
  });

  app.post('/api/mp/friends', async (req, res) => {
    const out = await forwardMpJson('POST', '/api/friends', req.body ?? {}, authHeaders(req));
    res.status(out.status).json(out.data);
  });

  app.post('/api/mp/friends/respond', async (req, res) => {
    const out = await forwardMpJson('POST', '/api/friends/respond', req.body ?? {}, authHeaders(req));
    res.status(out.status).json(out.data);
  });

  app.delete('/api/mp/friends/:id', async (req, res) => {
    const out = await forwardMpJson(
      'DELETE',
      `/api/friends/${encodeURIComponent(req.params.id)}`,
      undefined,
      authHeaders(req)
    );
    res.status(out.status).json(out.data);
  });

  app.get('/api/mp/chat', async (req, res) => {
    const scope = req.query.scope === 'clan' ? 'clan' : 'global';
    const out = await forwardMpJson('GET', `/api/chat?scope=${scope}`, undefined, authHeaders(req));
    res.status(out.status).json(out.data);
  });

  app.post('/api/mp/chat', async (req, res) => {
    const out = await forwardMpJson('POST', '/api/chat', req.body ?? {}, authHeaders(req));
    res.status(out.status).json(out.data);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 64 * 1024,
  });

  server.on('upgrade', (request, socket, head) => {
    // Un socket sin listener de error tumbaba el proceso con ECONNRESET
    socket.on('error', () => socket.destroy());
    const pathname = (request.url || '').split('?')[0];
    if (pathname === '/mp-ws') {
      wss.handleUpgrade(request, socket, head, (clientWs) => {
        wss.emit('connection', clientWs, request);
      });
    } else {
      socket.destroy();
    }
  });

  // Peticiones malformadas no deben cerrar el servidor
  server.on('clientError', (_err, socket) => {
    socket.destroy();
  });

  wss.on('connection', (clientWs) => {
    const pendingToUpstream: string[] = [];
    let closed = false;
    const upstreamWs = new WebSocket(UPSTREAM_WS_URL, {
      handshakeTimeout: 15_000,
    });

    const closeBoth = () => {
      if (closed) return;
      closed = true;
      try {
        if (clientWs.readyState === WebSocket.OPEN || clientWs.readyState === WebSocket.CONNECTING) {
          clientWs.close();
        }
      } catch {
        // ignore
      }
      try {
        if (upstreamWs.readyState === WebSocket.OPEN || upstreamWs.readyState === WebSocket.CONNECTING) {
          upstreamWs.close();
        }
      } catch {
        // ignore
      }
    };

    upstreamWs.on('open', () => {
      while (pendingToUpstream.length > 0 && upstreamWs.readyState === WebSocket.OPEN) {
        const next = pendingToUpstream.shift();
        if (next) upstreamWs.send(next);
      }
    });

    upstreamWs.on('message', (data: RawData, isBinary: boolean) => {
      if (clientWs.readyState !== WebSocket.OPEN) return;
      clientWs.send(isBinary ? data : data.toString());
    });

    upstreamWs.on('error', (err) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(
          JSON.stringify({
            type: 'error',
            code: 'UPSTREAM_ERROR',
            message: err?.message || 'Error de conexión con servidor Render',
          })
        );
      }
      closeBoth();
    });

    upstreamWs.on('close', () => {
      closeBoth();
    });

    clientWs.on('message', (data: RawData) => {
      const text = typeof data === 'string' ? data : data.toString();
      if (upstreamWs.readyState === WebSocket.OPEN) {
        upstreamWs.send(text);
      } else if (upstreamWs.readyState === WebSocket.CONNECTING && pendingToUpstream.length < 32) {
        pendingToUpstream.push(text);
      }
    });

    clientWs.on('close', () => {
      closeBoth();
    });

    clientWs.on('error', () => {
      closeBoth();
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[Justice Rivals App] Servidor escuchando en http://0.0.0.0:${PORT}`);
    console.log(`[Multiplayer Upstream] ${UPSTREAM_HTTP_URL} -> ${UPSTREAM_WS_URL}`);
  });
}

void startServer();
