import { getDatabaseStatus } from '../config/db.js';
import { env } from '../config/env.js';

export function getHealth(_req, res) {
  const database = getDatabaseStatus();
  const isDbConnected = database.state === 'connected';

  res.status(200).json({
    success: true,
    data: {
      service: 'jobtrack-api',
      status: isDbConnected ? 'ok' : 'degraded',
      environment: env.nodeEnv,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      database,
    },
  });
}
