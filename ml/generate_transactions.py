"""Generate synthetic per-user transactions and write to data/raw/transactions.json.

Each category has population-level priors over (mean, std). Each user samples
their own per-category (mean, std) from those priors, so different users see
different "normal" amounts even within the same category. This is a simple
hierarchical structure: category priors -> per-user baselines -> transactions.

A small number of hand-crafted anomalies are injected near the end of the time
range so they show up as recent transactions in the dashboard demo.

Run from the ml/ directory:

    python generate_transactions.py
"""
from __future__ import annotations

import json
from datetime import datetime, timedelta
from pathlib import Path

import numpy as np


# Population-level priors. For each category:
#   user_mean: (loc, scale) for sampling each user's mean spend
#   user_std:  (loc, scale) for sampling each user's spend std
#   merchants: shared pool of merchants for that category
CATEGORY_PRIORS: dict[str, dict] = {
    "groceries": {
        "user_mean": (100.0, 30.0),
        "user_std":  (22.0, 5.0),
        "merchants": ["Whole Foods", "Trader Joe's", "Safeway", "Costco"],
    },
    "restaurants": {
        "user_mean": (45.0, 15.0),
        "user_std":  (15.0, 4.0),
        "merchants": ["Chipotle", "Panera", "Olive Garden", "Sweetgreen", "Cheesecake Factory"],
    },
    "gas": {
        "user_mean": (45.0, 12.0),
        "user_std":  (10.0, 3.0),
        "merchants": ["Shell", "Chevron", "Exxon"],
    },
    "utilities": {
        "user_mean": (140.0, 35.0),
        "user_std":  (28.0, 6.0),
        "merchants": ["PG&E", "Comcast", "Verizon", "AT&T"],
    },
    "entertainment": {
        "user_mean": (28.0, 12.0),
        "user_std":  (12.0, 4.0),
        "merchants": ["Netflix", "Spotify", "AMC", "Ticketmaster"],
    },
    "coffee": {
        "user_mean": (7.0, 2.0),
        "user_std":  (2.5, 0.8),
        "merchants": ["Starbucks", "Blue Bottle", "Peet's"],
    },
}

USERS: list[str] = ["user_001", "user_002"]


# Hand-crafted anomalies. days_ago is measured from end_date.
ANOMALIES: list[dict] = [
    {"userId": "user_001", "amount": 890.00,  "category": "groceries",     "merchant": "Unknown Vendor", "days_ago": 3},
    {"userId": "user_001", "amount": 250.00,  "category": "restaurants",   "merchant": "Carbone",        "days_ago": 7},
    {"userId": "user_002", "amount": 1200.00, "category": "utilities",     "merchant": "Unknown Wire",   "days_ago": 5},
    {"userId": "user_002", "amount": 400.00,  "category": "entertainment", "merchant": "VIP Tickets",    "days_ago": 2},
]


def sample_user_baseline(rng: np.random.Generator) -> dict[str, tuple[float, float, list[str]]]:
    """Draw per-category (mean, std) for one user from the population priors."""
    baseline: dict[str, tuple[float, float, list[str]]] = {}
    for category, p in CATEGORY_PRIORS.items():
        mean = float(rng.normal(*p["user_mean"]))
        std = max(1.0, float(rng.normal(*p["user_std"])))
        baseline[category] = (mean, std, p["merchants"])
    return baseline


def generate(seed: int = 42) -> list[dict]:
    rng = np.random.default_rng(seed)
    end_date = datetime(2026, 5, 1)
    start_date = end_date - timedelta(days=90)
    span_days = (end_date - start_date).days

    user_baselines = {user_id: sample_user_baseline(rng) for user_id in USERS}

    transactions: list[dict] = []
    tx_id = 0

    for user_id, categories in user_baselines.items():
        for category, (mean, std, merchants) in categories.items():
            n_tx = int(rng.integers(20, 36))
            for _ in range(n_tx):
                tx_id += 1
                amount = max(1.0, float(rng.normal(mean, std)))
                date = start_date + timedelta(days=int(rng.integers(0, span_days)))
                merchant = str(rng.choice(merchants))
                transactions.append({
                    "id": f"tx_{tx_id:04d}",
                    "userId": user_id,
                    "amount": round(amount, 2),
                    "category": category,
                    "merchant": merchant,
                    "date": date.strftime("%Y-%m-%d"),
                })

    for anom in ANOMALIES:
        tx_id += 1
        date = end_date - timedelta(days=int(anom["days_ago"]))
        transactions.append({
            "id": f"tx_{tx_id:04d}",
            "userId": anom["userId"],
            "amount": float(anom["amount"]),
            "category": anom["category"],
            "merchant": anom["merchant"],
            "date": date.strftime("%Y-%m-%d"),
        })

    transactions.sort(key=lambda t: t["date"])
    return transactions


def main() -> None:
    out = Path(__file__).parent / "data" / "raw" / "transactions.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    transactions = generate()
    with open(out, "w") as f:
        json.dump(transactions, f, indent=2)
    print(f"Wrote {len(transactions)} transactions to {out}")
    counts: dict[str, int] = {}
    for t in transactions:
        counts[t["userId"]] = counts.get(t["userId"], 0) + 1
    for user, n in sorted(counts.items()):
        print(f"  {user}: {n} transactions")


if __name__ == "__main__":
    main()
