# Krikbuzz Live

Production-oriented real-time cricket match centre built with React, Vite, Tailwind CSS, Node.js, Express, Mongoose (MongoDB), native WebSockets (`ws`), Redis Pub/Sub, and Google Gemini AI.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the system diagram and engineering decisions.

## Quick Start (Local Development)

### 1. Backend (`server/`)
```bash
cd server
cp .env.example .env
# Edit .env with your MONGO_URI, JWT_SECRET, and optional REDIS_URL / GEMINI_API_KEY
npm install
npm run seed:admin   # Creates the initial admin account
npm run dev
```

### 2. Frontend (`client/`)
```bash
cd client
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173` — the permanent simulated **India vs Australia** (`demo`) match starts automatically on backend boot.

## Running Backend Tests
```bash
cd server
npm test
```

## Deployment
- **Frontend (Vercel):** Deploy `client/` with `VITE_API_URL=https://<your-render-url>/api` and `VITE_WS_URL=wss://<your-render-url>/ws`. SPA routing is configured in `client/vercel.json`.
- **Backend (Render):** Deploy `server/` using `render.yaml`, connecting MongoDB Atlas (`MONGO_URI`) and Redis Cloud (`REDIS_URL`).
