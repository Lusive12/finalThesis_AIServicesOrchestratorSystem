# Smart Kiosk Web UI (`src/kiosk_web`)

Portrait (`9:16`) interactive kiosk frontend built with **React 19**, **TypeScript**, **Tailwind CSS v4**, and **Three.js / React Three Fiber**, designed for Chromium `--kiosk` mode and served by the FastAPI orchestrator (`src/orchestrator/main.py`).

## Features

- **9:16 Portrait Frame** — Scales responsively to `min(100vw, 56.25vh)` × `min(100vh, 177.78vw)` for vertical kiosk displays.
- **Interactive 3D Solar System ("Stasiun Orbit")** — Procedural GLSL shaders (no external texture files required for offline kiosk operation):
  - Central star represents the **Orchestrator**.
  - Orbiting planets represent the four AI services:
    1. `speech_llm` — Asisten percakapan
    2. `fashion_recommender` — Rekomendasi busana
    3. `virtual_tryon` — Cermin virtual
    4. `ai_photobooth` — Photobooth AI
- **Orchestration & GPU Lifecycle Flow** — `Standby` → `Hub (Orbit)` → `Docking` (polls `/api/services/{id}/status` and `/api/services/{id}/start`, showing GPU release/loading progress) → `Service Screen`.
- **Diagnostics Drawer (`OpsDrawer`)** — Tap the connection pill in the top bar to inspect WebSocket VRAM telemetry (`/ws/events`), service registry states (`/services`), and mode transition history.
- **Lite Fallback (`?lite`)** — Append `?lite` to the URL (e.g., `http://127.0.0.1:8000/kiosk/?lite`) to disable WebGL and use the lightweight SVG/CSS backdrop if needed.

## Prerequisites

- **Node.js** (tested with v22.x) and **npm**
- **Python 3.12+** with project dependencies installed in `.venv` (`pip install -r requirements.txt`)

## Setup & Build

Install frontend dependencies from `src/kiosk_web`:

```bash
cd src/kiosk_web
npm install
```

Type-check and build the production bundle (`src/kiosk_web/dist/`):

```bash
npm run build
```

Type-check only:

```bash
npm run typecheck
```

## Running the Application

### 1. Production Mode (Served by FastAPI Orchestrator)

After running `npm run build` in `src/kiosk_web`, start the FastAPI orchestrator from the repository root:

```bash
python run.py server
```

FastAPI automatically mounts `src/kiosk_web/dist` at `/kiosk/` and redirects `/` to `/kiosk/`.

Open in browser:
- `http://127.0.0.1:8000/kiosk/`

Or launch Chromium in Kiosk mode (Linux):

```bash
python run.py kiosk
```

### 2. Development Mode (Vite HMR + API Proxy)

Run the FastAPI backend in one terminal (from repo root):

```bash
python run.py server --reload
```

Run the Vite dev server in another terminal (from `src/kiosk_web`):

```bash
npm run dev
```

Vite serves the app at `http://127.0.0.1:5173` and proxies `/api`, `/services`, `/health`, and `/ws` to `http://127.0.0.1:8000` (configurable via `ORCHESTRATOR_URL` environment variable).

## Backend Mode (Mock vs Real Adapters)

By default, `KioskServices` (`src/orchestrator/kiosk_services.py`) runs in mock mode when `KIOSK_MOCK_MODE=true` (the default). To connect to real AI service adapters on ports `8001`–`8007`, set `KIOSK_MOCK_MODE=false` before starting `python run.py server`.
