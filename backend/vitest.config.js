import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: false,
    testTimeout: 30000,
    hookTimeout: 30000,
    fileParallelism: false,
    include: ['tests/**/*.test.js'],
    env: {
      NODE_ENV: 'test',
      PORT: '5000',
      CLIENT_URL: 'http://localhost:5173',
      JWT_SECRET: 'test-only-jwt-secret-key-do-not-use-in-production-32chars',
      JWT_EXPIRES_IN: '1h',
    },
  },
});
