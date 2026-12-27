# Krikbuzz Live — System Architecture

## 1. High-Level System Diagram

```mermaid
flowchart LR
    Client["React + Vite Client<br/>(Vercel)"]
    REST["Express REST API<br/>(/api/*)"]
    WS["Native WebSocket Server<br/>(ws on /ws)"]
    Sim["Match Simulation Engine<br/>(Independent Worker Loop)"]
    Scoring["Cricket Scoring Engine<br/>(Pure Domain Rules)"]
    AI["Gemini AI Service<br/>(Async Commentary & Q&A)"]
    Redis[("Redis Cloud<br/>Pub/Sub + Distributed Lock")]
    Mongo[("MongoDB Atlas<br/>Matches, Balls, Users,<br/>Predictions, Chat")]

    Client -- "HTTPS (JWT Bearer)" --> REST
    Client -- "WSS (/ws?matchId=...&since=...)" --> WS

    REST --> Mongo
    REST --> AI
    REST -- "Publish chat / score events" --> Redis

    Sim -- "Acquire lease lock (SET NX PX)" --> Redis
    Sim -- "Calculate next legal/extra state" --> Scoring
    Scoring -- "1. Persist Ball + Match atomically" --> Mongo
    Sim -- "2. Publish ball event" --> Redis
    Sim -. "3. Async commentary enrichment (non-blocking)" .-> AI
    AI -. "Update ball commentary" .-> Mongo

    Redis -- "Fan-out to all backend instances" --> WS
    WS -- "Push seq-ordered ball & chat frames" --> Client
```

---

## 2. Core Architectural Principles & Engineering Decisions

### 2.1 Persist-Before-Broadcast with Monotonic Sequence Numbers
- **Problem:** In a real-time match with millions of fans, network drops, mobile tab switches, and multi-instance deployments can cause missed or out-of-order deliveries.
- **Decision:** Every delivery for a match is assigned a strictly increasing integer `seq` (`1, 2, 3, ...`) and persisted to MongoDB (enforced by a unique compound index `{ matchId: 1, seq: 1 }`) **before** being published to Redis / broadcast over WebSockets.
- **Benefit:** Any client reconnecting with `/ws?matchId=<id>&since=<lastSeq>` or polling `GET /api/matches/:id/balls?since=<lastSeq>` receives the exact missing suffix in ascending order with zero duplicates or gaps.

### 2.2 Independent Simulation Engine & Distributed Locking
- **Problem:** If the simulator ran inside request handlers or depended on a connected user/admin, the `demo` match would stall when no one is watching or duplicate balls if two Render instances boot simultaneously.
- **Decision:** The simulation loop starts automatically on backend boot (independent of WebSocket connections) and acquires a Redis lease lock (`SET lock:sim:<matchId> <instanceId> NX PX <ttl>`) before generating each delivery. On restart, the engine reads the latest `Match` and `Ball` (`seq`) from MongoDB to resume seamlessly.
- **Benefit:** Guarantees continuous availability for the `demo` match, survives restarts without losing history, and prevents split-brain duplicate deliveries across horizontally scaled instances.

### 2.3 Native WebSockets (`ws`) + Redis Pub/Sub Fan-Out
- **Problem:** Stateful WebSocket connections are pinned to individual Node.js instances. If Instance A runs the simulator and a fan is connected to Instance B, Instance B must still deliver the ball in milliseconds.
- **Decision:** Use the lightweight `ws` library mounted on the same Node `http.Server` as Express (no Socket.IO overhead) paired with dedicated Redis Pub/Sub publisher and subscriber clients. Each instance subscribes to match channels and broadcasts incoming events to its local socket registry, deduplicating/filtering by `matchId` and maintaining heartbeats (`ping`/`pong`) to reap dead sockets.

### 2.4 Non-Blocking AI Commentary (Decoupled from Score Updates)
- **Problem:** Calling an external LLM (Google Gemini) synchronously during ball generation adds 500ms–3s of variable latency and risks stalling the live scoreboard if the AI API rate-limits or fails.
- **Decision:** The scoring engine emits deterministic rule-based commentary immediately with the ball event. Gemini AI commentary enhancement and `POST /api/matches/:id/ask` run asynchronously behind a dedicated `aiService` on the backend (protecting the `GEMINI_API_KEY` from ever reaching the frontend).

### 2.5 Thin Controllers, Service Layer & Backend-Authoritative State
- **Decision:** Express routes and controllers only parse/validate HTTP input and serialize responses. All cricket rules (legal vs. illegal deliveries, strike rotation, end-of-over swap, run rate on legal balls, partnerships, prediction locking) live in pure backend services/engines.
- **Security:** Passwords are hashed with `bcrypt`, JWTs are verified in middleware, and signup explicitly assigns `role: "fan"`—never trusting client-supplied roles.

---

## 3. Repository Structure

```text
Krizbuzz/
├── ARCHITECTURE.md          # System diagram & engineering decisions
├── server/                  # Node.js + Express + ws backend (ES Modules)
│   └── src/
│       ├── app.js           # Express app, middleware, REST routes
│       ├── server.js        # HTTP server bootstrap + WS attachment + graceful shutdown
│       ├── config/          # Environment validation, MongoDB & Redis connections
│       ├── models/          # Mongoose schemas & compound indexes
│       ├── middleware/      # Auth (JWT/RBAC), request validation, error handling
│       ├── routes/          # Express routers
│       ├── controllers/     # Thin HTTP handlers
│       ├── services/        # Business logic (auth, match, prediction, chat, AI, email)
│       ├── engine/          # Cricket scoring rules & background match simulator
│       ├── ws/              # Native ws server, room registry & replay on connect
│       └── scripts/         # Admin seed script
└── client/                  # React + Vite + Tailwind CSS frontend (ES Modules)
```
