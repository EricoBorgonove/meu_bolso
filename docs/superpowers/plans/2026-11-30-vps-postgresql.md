# Meu Bolso VPS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Run the existing Meu Bolso flows on three separate services with an empty PostgreSQL database.

**Architecture:** The Next.js server forwards the session cookie to an internal Node.js API. The API owns authentication and all financial reads. Docker Compose runs the database, an explicit migration job, the API and the frontend.

**Tech Stack:** Next.js, Node.js, TypeScript, Express, PostgreSQL, Docker Compose.

**Spec:** [Approved design](../specs/2026-11-30-vps-postgresql-design.md)

## Global Constraints

- Keep API and database ports internal. Publish the frontend on loopback for the HTTPS proxy.
- Use distinct runtime and migration database roles. Use an empty database and keep credentials out of Git and images.
- Keep transaction, category and budget editing in the next delivery.

## Review Focus

- A second account receives independent balances, budgets and transactions.
- Invalid and missing sessions redirect to login. A service outage is displayed as an error.
- A cross-account category assignment cannot be stored.
- Month/day boundaries respect the configured timezone and decimal amounts are calculated in PostgreSQL.
- Running migrations again preserves existing rows.

---

### Task 1: Database and API

- [x] Add and run the failing PostgreSQL integration test in `backend/test/api.test.mjs`.
- [x] Implement the initial schema and migration runner in `backend/migrations` and `backend/src/migrate.ts`.
- [x] Implement `/v1/auth/{register,login,logout,session}`, `/v1/{dashboard,transactions,budgets}` and `/health` in the standalone Express service.
- [x] Build the backend and run the integration test with two accounts and an isolated PostgreSQL instance.

### Task 2: Next.js integration

- [x] Replace Supabase and frontend JWT signing with a server-only HTTP client used by the existing pages and auth actions.
- [x] Verify unauthenticated redirect, session cookie forwarding, authenticated data rendering and the API failure screen in a running frontend.
- [x] Run lint, production build and dependency audits for both packages.

### Task 3: Compose and operation

- [x] Build separate frontend and backend images. Use `compose.yaml` for service dependencies, migration task, networks, healthchecks and volume.
- [x] Document installation with secrets, HTTPS proxy, updates, backups and restoration in `README.md`.
- [x] Check `docker compose config --quiet` with disposable settings.
- [x] Execute a Compose smoke test with the exact production images.

## Verification

- Frontend and backend lint, production builds and production dependency audits passed.
- The PostgreSQL integration test verified account isolation, ownership constraints and period boundaries.
- A browser test over local HTTPS verified registration, login, logout, private routes, secure cookies and recovery after a simulated API outage.
- Docker Compose started all services. The browser still displayed a test transaction after a repeated migration and recreation of both application containers. API and PostgreSQL had no ports published.
- A PostgreSQL dump restored successfully into a separate test database and preserved runtime read permissions.
