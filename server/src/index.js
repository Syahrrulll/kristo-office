import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { avatarsDir, getDiscordConfig } from './db.js';
import { DiscordBridge } from './discord-bridge.js';
import { attachMuseMcpAndPoppy } from './mcp.js';
import { OfficeRealtime } from './realtime.js';
import { createApiRouter } from './routes.js';
import { TunnelManager } from './tunnel.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3001);

const app = express();
app.set('trust proxy', 1);
app.use(cors());
app.use(express.json({ limit: '8mb' }));

// Serve custom uploaded character avatars dynamically with no-cache
app.use(
  '/uploads/avatars',
  express.static(avatarsDir, {
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'no-store');
    },
  })
);

const httpServer = http.createServer(app);
const realtime = new OfficeRealtime(httpServer);

const tunnel = new TunnelManager(PORT, () => {
  realtime.broadcastState();
});

const discord = new DiscordBridge(realtime, getDiscordConfig, () => {
  realtime.broadcastState();
});

realtime.attachIntegrations({ tunnel, discord });

// Auto-connect Discord bridge on boot if previously enabled by Kristo
const savedDiscord = getDiscordConfig();
if (savedDiscord?.enabled && savedDiscord?.botToken) {
  discord.start();
}

app.use('/api', createApiRouter(realtime, { tunnel, discord }));
attachMuseMcpAndPoppy(app, realtime);

// Serve built React frontend when present (for single-port production run)
const clientDistDir = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDistDir)) {
  app.use(express.static(clientDistDir));
  app.get('*', (req, res, next) => {
    if (
      req.path.startsWith('/api') ||
      req.path.startsWith('/ws') ||
      req.path.startsWith('/uploads') ||
      req.path.startsWith('/mcp') ||
      req.path.startsWith('/.well-known')
    ) {
      return next();
    }
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
}

const HOST = process.env.HOST || '0.0.0.0';
httpServer.listen(PORT, HOST, () => {
  console.log(`[Kristo Office] Server aktif di http://${HOST}:${PORT} (WS: /ws, MCP: /mcp)`);
});
