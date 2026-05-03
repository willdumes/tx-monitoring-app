// One-sided z-score scoring against per-(user, category) baselines.
// "One-sided" because for spending we flag charges ABOVE the baseline, not
// below. To catch both directions, switch to Math.abs(zScore) below.

import type { Anomaly, Baselines, Transaction } from './types.js';

export const DEFAULT_Z_SCORE_THRESHOLD = 2.5;

// Returns null when no baseline exists for this (user, category) pair (a real
// production fallback would consult a population baseline). Returns a low
// confidence Anomaly when the baseline has std=0 (only one training point),
// so the score is undefined but we still surface the transaction to the UI.
export function scoreTransaction(transaction: Transaction, baselines: Baselines): Anomaly | null {
  const userBaseline = baselines.users[transaction.userId];
  const categoryBaseline = userBaseline?.categories[transaction.category];

  if (!categoryBaseline) {
    return null;
  }

  if (categoryBaseline.std === 0) {
    return {
      ...transaction,
      zScore: 0,
      baselineMean: categoryBaseline.mean,
      baselineStd: 0,
      lowConfidence: true,
    };
  }

  const zScore = (transaction.amount - categoryBaseline.mean) / categoryBaseline.std;

  return {
    ...transaction,
    zScore,
    baselineMean: categoryBaseline.mean,
    baselineStd: categoryBaseline.std,
  };
}

// Keep transactions above the threshold OR flagged as low confidence (so the
// UI can show a "needs more data" badge). Sorted by zScore descending; low
// confidence rows fall to the bottom because their zScore is 0.
export function findAnomalies(
  transactions: Transaction[],
  baselines: Baselines,
  zScoreThreshold: number = DEFAULT_Z_SCORE_THRESHOLD,
): Anomaly[] {
  const scoredTransactions: Anomaly[] = [];

  for (const transaction of transactions) {
    const scoredTransaction = scoreTransaction(transaction, baselines);
    if (scoredTransaction && (scoredTransaction.lowConfidence || scoredTransaction.zScore >= zScoreThreshold)) {
      scoredTransactions.push(scoredTransaction);
    }
  }

  return scoredTransactions.sort((left, right) => right.zScore - left.zScore);
}
