import express from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import dotenv from 'dotenv';
import cors from 'cors';

import { PluginRegistry } from './src/server/services/plugins';
import { createLocalDirectorAdapter } from './src/server/services/aiService';
import { RenderQueueOrchestrator } from './src/server/services/jobOrchestrator';
import { ensureDefaultProjectSeeded } from './src/server/services/projectStore';
import { createStudioRouter } from './src/server/routes/studioRoutes';
import { createLogger } from './src/shared/logger';

dotenv.config();

const log = createLogger('StudioServer');

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: { origin: '*' },
  });

  const PORT = 3000;

  app.use(cors());
  app.use(express.json({ limit: '25mb' }));

  // Initialize modular services
  const pluginRegistry = new PluginRegistry();
  pluginRegistry.registerAiAdapter(createLocalDirectorAdapter());

  const renderOrchestrator = new RenderQueueOrchestrator();
  renderOrchestrator.attachSocketServer(io);

  ensureDefaultProjectSeeded();

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'knocks-studio-orchestrator',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api', createStudioRouter(pluginRegistry, renderOrchestrator));

  // Vite middleware in development, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    log.info(`KNOCKS STUDIO server listening on port ${PORT}`, {
      env: process.env.NODE_ENV || 'development',
    });
  });
}

startServer();
