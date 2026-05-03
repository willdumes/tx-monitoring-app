import { useEffect, useMemo, useState } from 'react';

type UserId = 'user_001' | 'user_002';

interface Transaction {
  id: string;
  userId: string;
  amount: number;
  category: string;
  merchant: string;
  date: string;
}

interface Anomaly extends Transaction {
  zScore: number;
  baselineMean: number;
  baselineStd: number;
}

interface TransactionsResponse {
  userId: string;
  transactions: Transaction[];
}

interface AnomaliesResponse {
  userId: string;
  threshold: number;
  anomalies: Anomaly[];
}

const API_BASE_URL = 'http://localhost:8787';
const USERS: Array<{ id: UserId; label: string; relationship: string }> = [
  { id: 'user_001', label: 'User 1', relationship: 'Mom' },
  { id: 'user_002', label: 'User 2', relationship: 'Dad' },
];

const amountFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
});

function formatAmount(amount: number): string {
  return amountFormatter.format(amount);
}

function formatDate(date: string): string {
  return dateFormatter.format(new Date(`${date}T00:00:00`));
}

function formatCategory(category: string): string {
  return category.replaceAll('_', ' ');
}

function formatZScore(zScore: number | undefined): string {
  if (zScore === undefined) {
    return '-';
  }

  return `${zScore.toFixed(1)} sigma`;
}

export function App() {
  const [selectedUserId, setSelectedUserId] = useState<UserId>('user_001');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [anomalies, setAnomalies] = useState<Anomaly[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    async function loadDashboardData() {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const [transactionsResponse, anomaliesResponse] = await Promise.all([
          fetch(`${API_BASE_URL}/api/transactions/${selectedUserId}`),
          fetch(`${API_BASE_URL}/api/anomalies/${selectedUserId}`),
        ]);

        if (!transactionsResponse.ok || !anomaliesResponse.ok) {
          throw new Error('API request failed');
        }

        const transactionsPayload = (await transactionsResponse.json()) as TransactionsResponse;
        const anomaliesPayload = (await anomaliesResponse.json()) as AnomaliesResponse;

        setTransactions(transactionsPayload.transactions);
        setAnomalies(anomaliesPayload.anomalies);
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : 'Unknown API error');
      } finally {
        setIsLoading(false);
      }
    }

    void loadDashboardData();
  }, [selectedUserId]);

  const selectedUser = USERS.find((user) => user.id === selectedUserId);
  const anomalyByTransactionId = useMemo(
    () => new Map(anomalies.map((anomaly) => [anomaly.id, anomaly])),
    [anomalies],
  );
  const highestZScore = anomalies[0]?.zScore;

  return (
    <main className="app-shell">
      <section className="dashboard">
        <header className="topbar">
          <div>
            <p className="eyebrow">Family finance monitor</p>
            <h1>Transaction review</h1>
          </div>

          <div className="user-toggle" aria-label="Select user">
            {USERS.map((user) => (
              <button
                className={user.id === selectedUserId ? 'toggle-button active' : 'toggle-button'}
                key={user.id}
                onClick={() => setSelectedUserId(user.id)}
                type="button"
              >
                <span>{user.label}</span>
                <small>{user.relationship}</small>
              </button>
            ))}
          </div>
        </header>

        <section className="summary-grid" aria-label="Transaction summary">
          <div className="summary-tile">
            <span>Profile</span>
            <strong>{selectedUser?.relationship ?? selectedUserId}</strong>
          </div>
          <div className="summary-tile">
            <span>Transactions</span>
            <strong>{transactions.length}</strong>
          </div>
          <div className="summary-tile alert">
            <span>Flagged</span>
            <strong>{anomalies.length}</strong>
          </div>
          <div className="summary-tile">
            <span>Max score</span>
            <strong>{formatZScore(highestZScore)}</strong>
          </div>
        </section>

        <section className="ledger-panel">
          <div className="ledger-header">
            <div>
              <h2>Recent activity</h2>
              <p>Latest transactions for the selected profile.</p>
            </div>
          </div>

          {errorMessage ? <div className="status-message error">{errorMessage}</div> : null}
          {isLoading ? <div className="status-message">Loading transactions...</div> : null}

          {!isLoading && !errorMessage ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Merchant</th>
                    <th>Category</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Score</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((transaction) => {
                    const anomaly = anomalyByTransactionId.get(transaction.id);
                    const isAnomaly = anomaly !== undefined;

                    return (
                      <tr className={isAnomaly ? 'transaction-row anomaly' : 'transaction-row'} key={transaction.id}>
                        <td>{formatDate(transaction.date)}</td>
                        <td>
                          <div className="merchant-cell">
                            <strong>{transaction.merchant}</strong>
                            <span>{transaction.id}</span>
                          </div>
                        </td>
                        <td>{formatCategory(transaction.category)}</td>
                        <td className="amount-cell">{formatAmount(transaction.amount)}</td>
                        <td>
                          <span className={isAnomaly ? 'status-chip review' : 'status-chip'}>
                            {isAnomaly ? 'Review' : 'Normal'}
                          </span>
                        </td>
                        <td>{formatZScore(anomaly?.zScore)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>
      </section>
    </main>
  );
}
