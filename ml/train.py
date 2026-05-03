"""Train per-user, per-category baselines and write artifacts/baselines.json."""

import json
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

BASE_DIR = Path(__file__).resolve().parent

with (BASE_DIR / "data/raw/transactions.json").open(encoding="utf-8") as transactions_file:
    df = pd.read_json(transactions_file)

df = df[df.groupby(["userId", "category"])["amount"].transform(lambda s: s <= s.quantile(0.95))]

stats = (
    df.groupby(["userId", "category"])
    .agg(
        mean=("amount", "mean"),
        std=("amount", "std"),
        n=("amount", "count")
    )
    .reset_index()
)

users: dict = {}
for row in stats.itertuples(index=False):
    users.setdefault(row.userId, {"categories": {}})["categories"][row.category] = {
        "mean": float(row.mean),
        "std": float(row.std) if pd.notna(row.std) else 0.0,
        "n": int(row.n),
    }

payload = {
    "schema_version": "1",
    "generated_at": datetime.now(timezone.utc)
    .replace(microsecond=0)
    .isoformat()
    .replace("+00:00", "Z"),
    "users": users,
}

artifact_path = BASE_DIR / "artifacts/baselines.json"
artifact_path.parent.mkdir(parents=True, exist_ok=True)
with artifact_path.open("w", encoding="utf-8") as artifact_file:
    json.dump(payload, artifact_file, indent=2, sort_keys=True)
    artifact_file.write("\n")
