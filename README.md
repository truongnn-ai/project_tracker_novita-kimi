# Project Tracker

A Linear-lite project tracker built with Next.js 14, Prisma, PostgreSQL, and Tailwind CSS.

## Quick Start

```bash
# 1. Start PostgreSQL
docker-compose up -d

# 2. Install dependencies
pnpm install

# 3. Run migrations
pnpm prisma migrate deploy

# 4. Start dev server
pnpm dev
```

Visit http://localhost:3000

## Environment Variables

Copy `.env.example` to `.env` and adjust as needed:

- `DATABASE_URL` — PostgreSQL connection string
- `JWT_SECRET` — Secret for signing JWTs (min 32 chars)

## Testing

```bash
# Unit + integration tests
pnpm test

# E2E tests
pnpm test:e2e
```

## Architecture

- **Monolithic Next.js 14** — API routes, SSR UI, SSE, and pg-boss jobs in one process
- **Auth** — jose JWT (15min access) + bcrypt password hashing + httpOnly refresh cookies (30d)
- **Real-time** — Server-Sent Events with in-memory EventEmitter pubsub
- **Jobs** — pg-boss for nightly digest emails (mocked to console)
- **Tenant isolation** — Every DB query filters by workspaceId; RBAC enforced at API boundary
