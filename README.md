# tx-monitoring-app

Per-user anomaly detection for personal financial transactions. Three-layer demo showing Python training, Node serving, and React rendering.

## Architecture

- **`ml/`** - Python trainer. Computes per-user, per-category spending baselines (mean, std), exports `baselines.json`.
- **`api/`** - Node + TypeScript API (Hono). Loads the baseline artifact at boot, scores live transactions, exposes REST endpoints.
- **`web/`** - React + Vite frontend. Renders a transaction feed with anomaly badges.

The handoff between layers is a static model artifact (`ml/artifacts/baselines.json`). Python regenerates it on demand; Node loads it at boot.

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

## Demo over the public internet

Cloudflare Tunnel can share the local dashboard without deploying it. This is intended for short demos with the synthetic data in this repo.

```bash
# One-time install
brew install cloudflared

# In a third terminal, alongside the API and web dev servers above:
cloudflared tunnel --url http://localhost:5173
# prints a public URL like https://random-words.trycloudflare.com
```

Vite blocks unknown hostnames by default. If the tunnel page says the host is not allowed, restart the web dev server with the random hostname from the Cloudflare URL:

```bash
cd web
__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS=random-words.trycloudflare.com npm run dev
```

Do not commit random `trycloudflare.com` hostnames to source control. They change whenever the quick tunnel is recreated.

The Vite proxy forwards `/api/*` to the local Hono server, so one tunnel covers both UI and API. Ctrl+C in the `cloudflared` terminal kills the public URL; Mac sleep does too.

## Why these layers

The split mirrors how Python-trained, Node-served stacks run in fintech production. Python owns the iteration loop and the library ecosystem (scikit-learn, pandas, MLflow). Node owns request serving, low-latency JSON, and event-loop concurrency. The handoff is a static model artifact regenerated on a schedule, not a live RPC, which keeps the serving path simple and fast.
