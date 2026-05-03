// Loads and validates the JSON artifacts that cross the Python -> Node boundary
// at server boot. If either file is missing, malformed, or has the wrong
// schema_version, this throws loudly rather than letting the server start with
// bad data.

import { readFileSync } from 'node:fs';

import type { Baselines, Transaction } from './types.js';

// Paths are resolved relative to this source file so the API can be started
// from any cwd. Layout assumes the standard repo: api/ and ml/ are siblings.
const transactionsPath = new URL('../../ml/data/raw/transactions.json', import.meta.url);
const baselinesPath = new URL('../../ml/artifacts/baselines.json', import.meta.url);

function readJsonFile(path: URL): unknown {
  const rawJson = readFileSync(path, 'utf-8');
  return JSON.parse(rawJson);
}

// Narrow `unknown` to a plain object (excludes arrays and null).
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Validate one transaction row against the boundary schema. Throws on shape mismatch.
function parseTransaction(value: unknown): Transaction {
  if (!isRecord(value)) {
    throw new Error('Transaction row must be an object');
  }

  const { id, userId, amount, category, merchant, date } = value;
  if (
    typeof id !== 'string' ||
    typeof userId !== 'string' ||
    typeof amount !== 'number' ||
    typeof category !== 'string' ||
    typeof merchant !== 'string' ||
    typeof date !== 'string'
  ) {
    throw new Error('Transaction row does not match the expected schema');
  }

  return { id, userId, amount, category, merchant, date };
}

// Load and validate ml/data/raw/transactions.json (a JSON array of Transaction rows).
export function loadTransactions(): Transaction[] {
  const rawTransactions = readJsonFile(transactionsPath);
  if (!Array.isArray(rawTransactions)) {
    throw new Error('transactions.json must contain a JSON array');
  }

  return rawTransactions.map(parseTransaction);
}

// Load and validate ml/artifacts/baselines.json. Enforces schema_version === "1"
// so that any drift between Python and Node fails fast at boot rather than
// producing silently wrong scores.
export function loadBaselines(): Baselines {
  const rawBaselines = readJsonFile(baselinesPath);
  if (!isRecord(rawBaselines)) {
    throw new Error('baselines.json must contain a JSON object');
  }

  if (
    typeof rawBaselines.schema_version !== 'string' ||
    typeof rawBaselines.generated_at !== 'string' ||
    !isRecord(rawBaselines.users)
  ) {
    throw new Error('baselines.json does not match the expected top-level schema');
  }

  if (rawBaselines.schema_version !== '1') {
    throw new Error(
      `Unsupported baselines schema_version: ${rawBaselines.schema_version} (expected "1")`,
    );
  }

  return rawBaselines as unknown as Baselines;
}
