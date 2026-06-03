# Project Tracker Design

## Overview

A Linear-lite project tracker: single-repo Next.js 14 application with workspaces, projects, tasks (kanban board), comments, activity logs, real-time updates, and nightly digest emails.

## Boot Command

```bash
docker-compose up -d && pnpm install && pnpm prisma migrate deploy && pnpm dev
```

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 App Router |
| Language | TypeScript (strict) |
| ORM | Prisma + PostgreSQL |
| Styling | Tailwind CSS |
| Auth | jose (JWT), bcrypt (passwords) |
| Validation | Zod |
| Jobs | pg-boss |
| Testing | Vitest (unit + integration), Playwright (E2E) |
| Real-time | Server-Sent Events (SSE) |

## Architecture

**Monolithic All-in-One.** Next.js handles API routes, UI SSR, SSE endpoint, and pg-boss jobs all in one process. Auth uses short-lived access tokens (15min) + long-lived refresh tokens (30d, fixed expiry) in `httpOnly` cookies. Real-time SSE uses an in-memory `EventEmitter` pubsub per workspace. Jobs are started alongside the dev server.

**Rationale:** Single `pnpm dev` command, simplest Docker Compose setup, easiest to reason about. Job handlers and SSE pubsub are pure functions with injected dependencies — scaling out later is a ~20-line change.

## Project Layout

```
project-tracker/
├── docker-compose.yml          # postgres
├── prisma/
│   └── schema.prisma           # all models + indexes
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── (auth)/             # login, signup, reset
│   │   ├── (app)/              # authenticated shell
│   │   │   ├── page.tsx        # workspace dashboard
│   │   │   └── [workspaceId]/
│   │   │       ├── page.tsx    # project list
│   │   │       ├── projects/[projectId]/
│   │   │       │   └── page.tsx # task board (kanban)
│   │   │       └── settings/   # workspace settings, invites
│   │   ├── api/v1/...          # REST API routes
│   │   └── api/sse/...         # Server-Sent Events
│   ├── lib/                    # core modules
│   │   ├── auth/               # JWT (jose), password hash, tokens
│   │   ├── prisma.ts           # singleton client
│   │   ├── sse.ts              # EventEmitter pubsub
│   │   ├── jobs/               # pg-boss setup + handlers
│   │   └── validators/         # Zod schemas
│   └── __tests__/              # Vitest unit + integration tests
├── e2e/                        # Playwright tests
└── README.md, SECURITY.md
```

## Data Model (Prisma)

```prisma
model User {
  id            String   @id @default(uuid())
  email         String   @unique
  passwordHash  String
  createdAt     DateTime @default(now())
  refreshTokens RefreshToken[]
  memberships   WorkspaceMember[]
  tasksAssigned Task[]   @relation("TaskAssignee")
  comments      Comment[]
  activityLogs  ActivityLog[]
}

model RefreshToken {
  id        String   @id @default(uuid())
  userId    String
  tokenHash String   @unique
  expiresAt DateTime
  revoked   Boolean  @default(false)
  createdAt DateTime @default(now())
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model PasswordResetToken {
  id        String   @id @default(uuid())
  userId    String
  tokenHash String   @unique
  expiresAt DateTime
  used      Boolean  @default(false)
  createdAt DateTime @default(now())
}

model Workspace {
  id        String   @id @default(uuid())
  name      String
  slug      String   @unique
  createdAt DateTime @default(now())
  members   WorkspaceMember[]
  projects  Project[]
}

model WorkspaceMember {
  userId          String
  workspaceId     String
  role            WorkspaceRole
  lastDigestSentAt DateTime?
  createdAt       DateTime @default(now())
  user            User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  workspace       Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)

  @@id([userId, workspaceId])
}

enum WorkspaceRole {
  owner
  admin
  member
  viewer
}

model Project {
  id          String   @id @default(uuid())
  workspaceId String
  name        String
  description String?
  createdAt   DateTime @default(now())
  workspace   Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  tasks       Task[]
}

model Task {
  id          String    @id @default(uuid())
  projectId   String
  title       String
  description String?
  status      TaskStatus @default(todo)
  assigneeId  String?
  priority    Priority  @default(med)
  dueDate     DateTime?
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
  project     Project   @relation(fields: [projectId], references: [id], onDelete: Cascade)
  assignee    User?     @relation("TaskAssignee", fields: [assigneeId], references: [id])
  comments    Comment[]
  activityLogs ActivityLog[]
}

enum TaskStatus {
  todo
  in_progress
  in_review
  done
}

enum Priority {
  low
  med
  high
}

model Comment {
  id        String   @id @default(uuid())
  taskId    String
  authorId  String
  parentId  String?
  content   String
  createdAt DateTime @default(now())
  task      Task     @relation(fields: [taskId], references: [id], onDelete: Cascade)
  author    User     @relation(fields: [authorId], references: [id])
}

model ActivityLog {
  id        String      @id @default(uuid())
  taskId    String
  actorId   String?
  type      ActivityType
  meta      Json        @default("{}")
  createdAt DateTime    @default(now())
  task      Task        @relation(fields: [taskId], references: [id], onDelete: Cascade)
  actor     User?       @relation(fields: [actorId], references: [id])
}

enum ActivityType {
  created
  status_changed
  assigned
  unassigned
  commented
}
```

## Auth & Authorization

### Auth Flow

- **Signup/Login:** Password hashed with `bcrypt`. On success, issue:
  - Access token: 15min, JWT (jose HS256), returned in JSON body.
  - Refresh token: 30d fixed expiry, stored as hash in `RefreshToken` table, delivered via `httpOnly` + `Secure` + `SameSite=strict` cookie.
- **Token refresh:** Client calls `POST /auth/refresh` when access token expires. Server validates refresh token hash (exists, not revoked, not expired) and issues a new access token. Refresh token stays the same.
- **Logout:** Revokes refresh token in DB and clears the cookie.
- **Password reset:** Generates a 1-hour token, stores hash in `PasswordResetToken`. "Email" is `console.log` (mocked provider).

### RBAC

Roles: `owner > admin > member > viewer`

| Action | owner | admin | member | viewer |
|---|---|---|---|---|
| Create workspace | ✓ | — | — | — |
| Invite members | ✓ | ✓ | — | — |
| Manage member roles | ✓ | ✓ | — | — |
| Remove members | ✓ | admin can remove member/viewer | — | — |
| Create project | ✓ | ✓ | ✓ | — |
| Edit project | ✓ | ✓ | ✓ | — |
| Delete project | ✓ | ✓ | — | — |
| Create task | ✓ | ✓ | ✓ | — |
| Edit task | ✓ | ✓ | ✓ | — |
| Change status | ✓ | ✓ | ✓ | — |
| Assign/unassign | ✓ | ✓ | ✓ | — |
| Add comment | ✓ | ✓ | ✓ | — |
| Delete own comment | ✓ | ✓ | ✓ | ✓ |
| Delete others' comment | ✓ | admin can delete member/viewer | — | — |
| View everything | ✓ | ✓ | ✓ | ✓ |

Middleware (`withAuth`) attaches `{ userId, workspaceId, role }` to request context. API handlers use `requireRole(minRole)` before executing.

### Tenant Isolation Enforcement

Every database query that touches a workspace-scoped resource includes an explicit `workspaceId` filter. No global queries. A query helper `withTenant(query, workspaceId)` enforces this. API routes validate `workspaceId` and membership at the edge — 403 before any DB touch if invalid.

## API Design

### Convention

- Base path: `/api/v1/`
- JSON envelope: `{ data: T \| null, error: { code: string, message: string } \| null }`
- HTTP status: 200 (success), 201 (created), 400 (validation), 401 (unauth), 403 (forbidden), 404 (not found), 409 (conflict), 500 (server error)

### Endpoints

| Method | Path | Role | Description |
|---|---|---|---|
| POST | `/auth/signup` | — | Create account |
| POST | `/auth/login` | — | Login |
| POST | `/auth/logout` | any | Revoke refresh, clear cookie |
| POST | `/auth/refresh` | any | New access token from refresh cookie |
| POST | `/auth/reset-password` | — | Request reset (console.log) |
| POST | `/auth/reset-password/confirm` | — | Confirm with token + new password |
| GET | `/workspaces` | any | List my workspaces |
| POST | `/workspaces` | any | Create workspace (become owner) |
| POST | `/workspaces/:id/invite` | admin+ | Generate invite link |
| POST | `/workspaces/join` | any | Join via invite token |
| GET | `/workspaces/:id/members` | member+ | List members |
| PATCH | `/workspaces/:id/members/:userId` | admin+ | Update role |
| DELETE | `/workspaces/:id/members/:userId` | admin+ | Remove member |
| GET | `/workspaces/:id/projects` | viewer+ | List projects |
| POST | `/workspaces/:id/projects` | member+ | Create project |
| GET | `/projects/:id` | viewer+ | Get project |
| PATCH | `/projects/:id` | member+ | Update project |
| DELETE | `/projects/:id` | admin+ | Delete project |
| GET | `/projects/:id/tasks` | viewer+ | List tasks |
| POST | `/projects/:id/tasks` | member+ | Create task |
| GET | `/tasks/:id` | viewer+ | Get task |
| PATCH | `/tasks/:id` | member+ | Update task (incl. status) |
| DELETE | `/tasks/:id` | admin+ | Delete task |
| POST | `/tasks/:id/comments` | member+ | Add comment |
| DELETE | `/comments/:id` | owner or admin+ | Delete comment |
| GET | `/tasks/:id/activity` | viewer+ | Activity log |

## Real-Time (SSE)

- Endpoint: `GET /api/sse/workspaces/:workspaceId?token=<accessToken>`
- Server maintains an `EventEmitter` per workspace.
- On connection: validate token, check membership, subscribe to events.
- Events: `task:created`, `task:updated`, `task:deleted`, `comment:created`, `comment:deleted`.
- After every mutating DB write, emit to workspace channel. Clients auto-reconnect.

## Status State Machine

Allowed transitions:
- `todo` → `in_progress`
- `in_progress` → `in_review`
- `in_review` → `done`
- `done` → `in_progress` (reopen)

All others rejected with 400.

Single source of truth: `canTransition(from: TaskStatus, to: TaskStatus): boolean`.

## Activity Log

Append-only. Every mutating action writes an `ActivityLog` row:

| `type` | Trigger | `meta` |
|---|---|---|
| `created` | Task creation | — |
| `status_changed` | Status update | `{ from, to }` |
| `assigned` | Assignee set | `{ to: userId }` |
| `unassigned` | Assignee cleared | `{ from: userId }` |
| `commented` | Comment added | `{ commentId }` |

Queried via `GET /tasks/:id/activity`, ordered `createdAt DESC`. Never updated, never deleted.

## Background Jobs

### pg-boss Setup

- Queue table auto-managed by pg-boss in Postgres.
- Job handlers registered at app startup.
- Jobs are idempotent.

### Nightly Digest Job

**Name:** `digest:send`
**Schedule:** Daily at 09:00 UTC via pg-boss `sendAfter`.

**Per user per workspace:**
1. Find tasks in their workspaces with activity since `lastDigestSentAt` (or since joined, for first digest).
2. Group by workspace → project → task.
3. Compose plaintext summary.
4. **Mock send:** `console.log` with `[DIGEST]` prefix.
5. Update `WorkspaceMember.lastDigestSentAt`.

## UI

- **Workspace switcher:** Dropdown in nav, lists all user workspaces.
- **Project list:** Grid/list of projects in selected workspace.
- **Task board (kanban):** Columns per status (`todo`, `in_progress`, `in_review`, `done`). Drag-and-drop to move tasks between columns (calls PATCH API).
- **Task detail panel:** Slide-over or modal. Shows title, description, status, assignee, priority, due date, comments (threaded one level), activity log.

## Testing

### Critical Test Coverage

1. **State machine enforcement:**
   - All allowed transitions succeed.
   - All disallowed transitions return 400.
   - `done` → `in_progress` specifically tested (reopen).

2. **Authorization / tenant isolation:**
   - User A cannot read/write workspace B's resources.
   - Viewer cannot create tasks.
   - Member cannot delete projects.
   - Cross-workspace queries return empty/403.

3. **Digest job composition:**
   - Only includes activity since last digest.
   - Groups correctly by workspace/project.
   - Handles first-digest case.
   - Skips users with no activity.
   - Console output contains expected task titles.

### Test Stack

- **Vitest:** Unit tests for pure functions (state machine, Zod validators, job composition). Integration tests for API routes with test database.
- **Playwright:** E2E for critical user flows — signup → create workspace → create project → create task → move task → add comment.

## Documentation

- **README:** Setup instructions, boot command, environment variables, test commands.
- **SECURITY.md:** How tenant isolation is enforced (query-level `workspaceId` filtering, edge validation, no global queries, RBAC middleware).
