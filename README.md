# tx-monitoring-app

Per-user anomaly detection for personal financial transactions. Three-layer demo showing Python training, Node serving, and React rendering.

## Architecture

- **`ml/`** - Python trainer. Computes per-user, per-category spending baselines (mean, std), exports `baselines.json`.
- **`api/`** - Node + TypeScript API (Hono). Loads the baseline artifact at boot, scores live transactions, exposes REST endpoints.
- **`web/`** - React + Vite frontend. Renders a transaction feed with anomaly badges.

The handoff between layers is a static model artifact (`ml/artifacts/baselines.json`). Python regenerates it on demand; Node hot-reloads at boot.

## Run locally

```bash
# 1. Train baselines from committed synthetic transactions
cd ml
pip install -r requirements.txt
python train.py

# (Optional) Regenerate the synthetic transactions
# python generate_transactions.py

# 2. Start the API
cd ../api
npm install
npm run dev   # http://localhost:8787

# Try it
# curl http://localhost:8787/api/anomalies/user_001

# 3. Start the web frontend
cd ../web
npm install
npm run dev   # http://localhost:5173
```

## Why these layers

The split mirrors how Python-trained, Node-served stacks run in fintech production. Python owns the iteration loop and the library ecosystem (scikit-learn, pandas, MLflow). Node owns request serving, low-latency JSON, and event-loop concurrency. The handoff is a static artifact regenerated on a cron, not a live RPC, which keeps the serving path simple and fast.

## Status

Phase 0: scaffolding only. See `AGENT.md` for design decisions and roadmap.
