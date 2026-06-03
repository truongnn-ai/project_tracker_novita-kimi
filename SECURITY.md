# Security

## Tenant Isolation

Tenant isolation is enforced at three layers:

### 1. API Boundary Validation
Every authenticated API request is validated by `withWorkspaceAuth()`, which checks that the requesting user is a member of the target workspace. If not, the request returns 403 before any database query is executed.

### 2. Query-Level Filtering
Every database query that accesses workspace-scoped resources (projects, tasks, comments, activity logs) includes an explicit `workspaceId` filter through the relationship chain (`task.project.workspaceId`, etc.). There are no unscoped global queries.

### 3. RBAC Middleware
The `requireRole()` helper enforces role-based access control on every mutating endpoint. Roles are: `owner > admin > member > viewer`.

### Defense in Depth
- Passwords are hashed with bcrypt (12 rounds)
- JWT access tokens are short-lived (15 minutes)
- Refresh tokens are stored as SHA-256 hashes in the database and delivered via httpOnly cookies
- Password reset tokens are single-use and expire after 1 hour
- No sensitive data is logged
