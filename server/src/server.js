import http from 'node:http';
import { createApp } from './app.js';
import { env, validateRuntimeEnv } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { closeRedis, initRedis } from './config/redis.js';
import { closeWebSocketServer, initWebSocketServer } from './ws/wsServer.js';
import { initSimulationEngine, stopSimulationEngine } from './engine/simulationService.js';

let server = null;

const bootstrap = async () => {
  validateRuntimeEnv();
  await connectDatabase();
  await initRedis();

  const app = createApp();
  server = http.createServer(app);

  await initWebSocketServer(server);

  server.listen(env.port, async () => {
    console.log(`Krikbuzz Live server listening on port ${env.port} (${env.nodeEnv})`);
    await initSimulationEngine();
  });
};

const shutdown = async (signal) => {
  console.log(`Received ${signal}. Gracefully shutting down...`);
  stopSimulationEngine();
  await closeWebSocketServer();
  await closeRedis();
  if (server) {
    await new Promise((resolve) => server.close(() => resolve()));
  }
  await disconnectDatabase();
  process.exit(0);
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

bootstrap().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
