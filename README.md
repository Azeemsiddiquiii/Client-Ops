# ClientOps

ClientOps is a small multi-workspace client and project manager. A studio can manage companies and contacts, plan projects, assign tasks and track delivery on a Kanban board. The included local demo uses fictional records.

![Desktop dashboard](docs/dashboard.png)

[Task board](docs/tasks.png) · [Mobile dark theme](docs/mobile.png)

## Start on Windows

Install [Docker Desktop](https://www.docker.com/products/docker-desktop/) and start its Linux engine. Use PowerShell in the project directory. Python and PostgreSQL run inside containers.

```powershell
Set-Location C:\Users\HP\ClientOps
docker version
docker compose up --build
```

The first run downloads images and packages. Wait for the frontend to start, then open [ClientOps](http://127.0.0.1:8080). Use **Admin demo** to manage all demo records or **Employee demo** to see Maya's assigned work. These shortcuts work only with demo mode enabled and seeded users. All demo visitors share these records.

For a clean workspace, select **Create an account**, supply a workspace name and use a unique password of 10–128 characters. The first member of this new workspace is its admin. Create a company, a client, a project and then a task. Drag the task using its dotted handle, or open it and use Edit to change status. Click a table row to inspect related records. Delete dependants before their parents.

In Settings, an admin can generate an invitation code for an employee email. Share it privately. The recipient registers with the same email and selects **I have an invitation code**. Codes work once and expire after 48 hours. Employees see assigned projects, projects containing their own tasks, related contacts, their own tasks and their own activity. They can manage tasks for themselves within visible projects. Members can see their workspace directory.

The top-right menu contains Settings and Sign out. Sign out revokes all sessions for the account. Theme preference is saved in this browser.

## How it works

```mermaid
flowchart LR
  Browser -->|HTTP on loopback| Nginx
  Nginx -->|static files| React[React and Vite build]
  Nginx -->|/api/| API[FastAPI]
  API --> ORM[SQLAlchemy]
  ORM --> PG[(PostgreSQL)]
  Alembic --> PG
  PG --> Disk[(Named volume or PVC)]
```

- **frontend/** contains React, TypeScript, Tailwind CSS, Inter, Motion, Lucide, TanStack Query, Recharts and dnd-kit. Nginx serves the production assets and proxies requests to the API on the same origin.
- **backend/** contains FastAPI, schemas, SQLAlchemy models, Alembic revisions and the development seed. Each record is scoped to a workspace. The API checks the signed session and permissions on reads, writes and linked record IDs.
- **k8s/** contains raw Kubernetes manifests. **scripts/** contains Windows deployment and verification helpers. See [Deployment](DEPLOYMENT.md).
- [Project status](PROJECT_STATUS.md) lists verification results. [Interview guide](INTERVIEW_GUIDE.md) covers design decisions and a demo sequence.

### Metrics

The dashboard counts visible records from `GET /api/workspace`. Active projects are those marked In progress. Pending tasks include To do and In progress. Completed projects display 100%. Other project progress is a manual estimate capped at 99%. The chart groups all visible projects by status. Upcoming deadlines sorts unfinished projects by due date, earliest first.

### Configuration and data

No environment file is needed for local use. To configure a fresh installation, copy `.env.example` to `.env` and edit it before starting. Use `DEMO=false` for a clean installation. Seed runs only on an empty user table. Turning demo mode off disables demo login and preserves existing rows. `COOKIE_SECURE=false` supports local HTTP. Use HTTPS with secure cookies before any external exposure.

Compose generates a random password once in a named config volume. A custom password applies on the first run only. Keep the database and config volumes together. Session signing uses a domain-separated key derived from that random password. Changing the password requires coordinating PostgreSQL credentials and invalidates sessions.

```powershell
docker compose ps -a
docker compose logs --tail 50 backend migrate
docker compose down
docker compose up -d
```

The init and migrate containers should exit with code 0. Ordinary shutdown retains data. Avoid `down -v` because it deletes both volumes.

### Development and checks

Run these from the repository root with Compose running. Node 24 and Chrome are used for frontend work.

```powershell
docker compose run --rm --no-deps -v "${PWD}/backend/tests:/app/tests:ro" backend python -m pytest -q -p no:cacheprovider
docker compose exec backend alembic check
Invoke-RestMethod http://127.0.0.1:8080/api/health
Invoke-RestMethod http://127.0.0.1:8080/api/ready
Set-Location frontend
npm.cmd ci
npm.cmd run build
npm.cmd test
npm.cmd run dev
```

The database tests roll back changes. Browser tests require the local demo. They create and remove a temporary task and leave its activity history. The Vite dev server proxies to Compose on port 8080. Use [Swagger](http://127.0.0.1:8080/api/docs) to inspect endpoints and [OpenAPI JSON](http://127.0.0.1:8080/api/openapi.json) for the schema. For changes, use the app or an HTTP client with the session cookie and the custom `X-ClientOps: 1` header. The API rejects missing headers on writes, including Swagger's default write requests.

## Scope

Designed for a local portfolio demonstration. The single database needs backups for real use. Large workspaces would need pagination and server-side aggregates. Before public hosting, add TLS, independent managed signing secrets, rate limiting, account recovery, email verification, least-privilege database roles, monitoring and a backup plan. Never expose demo mode on a public server.
