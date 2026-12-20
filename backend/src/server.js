import app from './app.js';
import { env } from './config/env.js';
import { connectDB, disconnectDB, sanitizeErrorMessage } from './config/db.js';

let server;
let shuttingDown = false;

async function gracefulShutdown(signal, exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log(`\n[server] Received ${signal}. Shutting down gracefully...`);

  const forceExitTimer = setTimeout(() => {
    console.error('[server] Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
      console.log('[server] HTTP server closed');
    }

    await disconnectDB();
    console.log('[db] MongoDB connection closed');
    process.exit(exitCode);
  } catch (err) {
    console.error('[server] Error during shutdown:', sanitizeErrorMessage(err));
    process.exit(1);
  }
}

async function startServer() {
  try {
    await connectDB(env.mongoUri);
    console.log('[db] Connected to MongoDB');
  } catch (err) {
    const safeMessage = sanitizeErrorMessage(err);
    if (env.isProduction) {
      console.error('[db] Failed to connect to MongoDB in production:', safeMessage);
      process.exit(1);
    }
    console.warn(`[db] Warning: MongoDB is not connected yet: ${safeMessage}`);
    console.warn('[db] API will start in degraded mode so /api/health remains reachable.');
  }

  server = app.listen(env.port, () => {
    console.log(`[server] JobTrack API listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });
}

process.on('SIGINT', () => gracefulShutdown('SIGINT', 0));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM', 0));

process.on('unhandledRejection', (reason) => {
  console.error('[server] Unhandled promise rejection:', sanitizeErrorMessage(reason));
  gracefulShutdown('unhandledRejection', 1);
});

process.on('uncaughtException', (err) => {
  console.error('[server] Uncaught exception:', sanitizeErrorMessage(err));
  gracefulShutdown('uncaughtException', 1);
});

startServer();
