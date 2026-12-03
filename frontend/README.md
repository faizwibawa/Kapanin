# Kapanin — React frontend

A React + TypeScript + Vite app served at `/app/` by NGINX on the demo VM.

## Production

Built via the multi-stage `deploy/proxy.Dockerfile`.  
The resulting NGINX image serves `/app/` and proxies `/api/*` to the Python
model app on port 8000 (internal). No `VITE_API_BASE_URL` is needed in
production — the app and API share the same origin.

## Local development

There are two ways to run the frontend locally with real model data.

### Option A — Python model server directly (fastest)

1. Create and activate a virtual environment from the repo root:
   ```bash
   python -m venv .venv
   # Windows:
   .venv\Scripts\activate
   # macOS / Linux:
   source .venv/bin/activate
   ```
2. Install model dependencies:
   ```bash
   pip install -r deploy/requirements.txt
   ```
3. Start the model server:
   ```bash
   python web/server.py
   # listens on http://127.0.0.1:8000
   ```
4. In a second terminal, start Vite:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   The Vite dev server proxies `/api` → `http://127.0.0.1:8000` automatically.
   The app is at `http://localhost:5173/app/`.

To use a different API port set `VITE_DEV_API_TARGET` in `frontend/.env.local`:
```
VITE_DEV_API_TARGET=http://127.0.0.1:8001
```

### Option B — Docker Compose stack

```bash
# From repo root:
docker compose up --build
# NGINX is at http://localhost:8080  → open http://localhost:8080/app/
```

For live frontend dev alongside Compose, run `npm run dev` and set:
```
VITE_DEV_API_TARGET=http://127.0.0.1:8080
```

## API base URL

`VITE_API_BASE_URL` is **not used** by the production pages (Dasbor,
Rekomendasi, Detail). All `/api` calls are relative. Leave it empty or omit
it entirely in production.

## Build & lint

```bash
npm run build   # tsc + vite build  (must pass error-free)
npm run lint    # oxlint
```

## Notes

- All model data is a synthetic simulation (~80 products, snapshot 2026-09-30).
  Every page carries a prominent note about this.
- Discount options are 0 / 5 / 10 / 15 %. An option is feasible only when
  the margin after discount is ≥ 5 % of the list price.
