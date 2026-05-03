// Hono server for the tx-monitoring-app. Loads baselines and transactions once
// at boot, then serves REST endpoints to the React frontend. No live model
// fitting; scoring is pure TS using the pre-computed baselines.

import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';

import { DEFAULT_Z_SCORE_THRESHOLD, findAnomalies } from './anomaly.js';
import { loadBaselines, loadTransactions } from './baseline-loader.js';

const app = new Hono();

// Boot-time load. If either file is missing or fails validation, this throws
// before the server accepts any requests.
const baselines = loadBaselines();
const transactions = loadTransactions();

app.use('/api/*', cors());

// Health probe. Includes baseline metadata so a monitor can detect stale artifacts.
app.get('/health', (c) =>
  c.json({
    status: 'ok',
    baselineGeneratedAt: baselines.generated_at,
    transactionCount: transactions.length,
  }),
);

// All transactions for a user, newest first. Used by the feed view.
app.get('/api/transactions/:userId', (c) => {
  const userId = c.req.param('userId');
  const userTransactions = transactions
    .filter((transaction) => transaction.userId === userId)
    .sort((left, right) => right.date.localeCompare(left.date));

  return c.json({
    userId,
    transactions: userTransactions,
  });
});

// Anomalies for a user. ?threshold=N overrides the default z-score cutoff.
app.get('/api/anomalies/:userId', (c) => {
  const userId = c.req.param('userId');
  const thresholdParam = c.req.query('threshold');
  const threshold = thresholdParam ? Number(thresholdParam) : DEFAULT_Z_SCORE_THRESHOLD;

  if (!Number.isFinite(threshold)) {
    return c.json({ error: 'threshold must be a number' }, 400);
  }

  const userTransactions = transactions.filter((transaction) => transaction.userId === userId);
  const anomalies = findAnomalies(userTransactions, baselines, threshold);

  return c.json({
    userId,
    threshold,
    anomalies,
  });
});

const port = 8787;
serve({ fetch: app.fetch, port });
console.log(`tx-monitoring-api listening on http://localhost:${port}`);
