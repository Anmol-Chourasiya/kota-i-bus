# Kota Live Bus Tracker — Complete Engineering & Architecture Documentation

> **Live City-Bus Tracking & Smart Journey Planning Platform for Kota, Rajasthan**  
> *(Architected for Multi-City Expansion across Jaipur, Udaipur, Jodhpur & Ajmer)*

---

## Approved Technology Stack

| Layer | Technology Choice |
| :--- | :--- |
| **Passenger Mobile App & PWA** | Ionic 8 + Angular 18+ (Standalone + Signals) + Capacitor 6 + MapLibre GL |
| **Driver Telemetry App (Android)** | Ionic 8 + Angular 18+ + Capacitor 6 (Foreground GPS Service + SQLite Offline Queue) |
| **Admin & Fleet Command Portal** | Angular 18+ SPA + MapLibre GL |
| **Backend Services & API** | Node.js 22 LTS + Express.js (TypeScript) + Zod |
| **Real-Time Streaming** | Socket.IO v4 + `@socket.io/redis-adapter` |
| **Primary Spatial Database** | PostgreSQL 16 + PostGIS + `pg_trgm` (Daily Partitioned Telemetry History) |
| **Hot State, Geo & Event Bus** | Redis 7 (Hashes, Geo, Sorted Sets, Pub/Sub, Streams → Kafka-ready abstraction) |
| **Notifications & Storage** | Firebase Cloud Messaging (FCM) + S3 / Cloudflare R2 |

---

## Documentation Suite Index

Read the documents in sequence for the full Forward Deployed Engineer (FDE) blueprint from business vision down to SQL DDL, APIs, and Angular/Express code modules:

| # | Document | File Link | Key Contents |
| :-: | :--- | :--- | :--- |
| **00** | **FDE Requirements Analysis & Field Strategy** | [`docs/00-FDE-REQUIREMENTS-ANALYSIS.md`](./docs/00-FDE-REQUIREMENTS-ANALYSIS.md) | Hinglish-to-engineering translation, 12 Kota field gaps (MIUI Doze mode, dual-direction routes, GPS drift, map billing), 8 ADRs, Kota ground discovery checklist |
| **01** | **BRD / BDR (Business Requirements & Design)** | [`docs/01-BRD-BDR.md`](./docs/01-BRD-BDR.md) | Vision, 4 personas, KPIs/SLAs, Hybrid Deployment Model rationale, 4-phase scope matrix, 10 operational Business Rules (`BR-01..BR-10`), cloud TCO & monetization |
| **02** | **PRD / PDR (Product Requirements & Design)** | [`docs/02-PRD-PDR.md`](./docs/02-PRD-PDR.md) | Detailed FRs across Passenger App (`FR-P01..P29`), Driver App (`FR-D01..D13`), Admin Portal (`FR-A01..A14`), user flows, wireframes, NFRs, edge cases |
| **03** | **Epics, User Stories & Sprint Backlog** | [`docs/03-EPICS-AND-STORIES.md`](./docs/03-EPICS-AND-STORIES.md) | 12 Epics, 45 granular User Stories with Gherkin Acceptance Criteria, Fibonacci estimates, 10-sprint (20-week) roadmap, DoR/DoD |
| **04** | **System Design & HLD** | [`docs/04-SYSTEM-DESIGN-HLD.md`](./docs/04-SYSTEM-DESIGN-HLD.md) | End-to-end architecture & sequence diagrams, hybrid ingestion pipeline, direction-aware map matching, ETA v1/v2 formulas, Socket.IO room fan-out, 1-transfer interchange solver, capacity math |
| **05** | **Microservices Architecture & Event Catalog** | [`docs/05-MICROSERVICES-ARCHITECTURE.md`](./docs/05-MICROSERVICES-ARCHITECTURE.md) | Modular Monolith → Microservices zero-rewrite evolution, 9 bounded-context services + API Gateway, inter-service matrix, exact JSON event schemas, resilience patterns |
| **06** | **LLD, Modules, DB Schemas & API Contracts** | [`docs/06-LLD-MODULES-DB-APIS.md`](./docs/06-LLD-MODULES-DB-APIS.md) | ER diagram, production PostgreSQL+PostGIS SQL DDL, Redis keyspace design, complete REST & Socket.IO API specs, ETA TypeScript code, Nx Ionic/Angular + Express module blueprint, Driver offline SQLite/Foreground GPS design |

---

## Immediate Recommended Next Steps

1. **Week 1 Field Audit in Kota:** Execute the checklist in [`00-FDE-REQUIREMENTS-ANALYSIS.md`](./docs/00-FDE-REQUIREMENTS-ANALYSIS.md) — confirm KCTSL / e-bus OEM GPS API access vs. Driver App pilot, and capture real GPX traces for 3 Golden Corridors (e.g., *Talwandi ↔ Railway Station*).
2. **Scaffold the Workspace (`US-101`):** Initialize the Nx monorepo (`passenger-app`, `driver-app`, `admin-portal`, `backend`) with Docker Compose (PostgreSQL 16 + PostGIS + Redis 7) and run the SQL migrations from `06-LLD-MODULES-DB-APIS.md`.
3. **Build Phase 1 + GPS Simulator Early:** Ship the Static Kota Transit App + Admin Portal first, and build the **Synthetic GPS Replay Simulator (`US-504`)** alongside Phase 2 so live tracking, ETA smoothing, and WebSocket fan-out are battle-tested before putting drivers on the road.
