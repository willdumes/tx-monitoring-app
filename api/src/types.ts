// Shared interfaces between the API and the JSON artifacts written by ml/train.py.
// Keep in sync with baselines.json (schema_version "1") and transactions.json.

export interface Transaction {
  id: string;
  userId: string;
  amount: number;
  category: string;
  merchant: string;
  date: string;
}

// Per-category baseline. n is the count after outlier filtering in train.py.
export interface CategoryBaseline {
  mean: number;
  std: number;
  n: number;
}

export interface UserBaseline {
  categories: Record<string, CategoryBaseline>;
}

// Top-level shape of ml/artifacts/baselines.json.
export interface Baselines {
  schema_version: string;
  generated_at: string;
  users: Record<string, UserBaseline>;
}

// A scored transaction. lowConfidence is true when the baseline has std=0
// (only one training observation), so the z-score is not meaningful and the
// UI should render a "needs more data" badge instead of a sigma value.
export interface Anomaly extends Transaction {
  zScore: number;
  baselineMean: number;
  baselineStd: number;
  lowConfidence?: boolean;
}
