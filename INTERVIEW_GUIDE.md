# Interview guide

## A five-minute walkthrough

1. Open the Compose demo. Show a company, its linked client and an assigned project. Explain why the dashboard counts vary by role.
2. Move a task and refresh. Show the board again. Explain that the browser updates optimistically, sends a PUT and refetches the database state even on failure.
3. Switch to the employee demo. Show the smaller scope. Open the API tests showing denied reads, writes and cross-workspace links.
4. Show Docker Hub tags, then run the read-only inspection commands in [Deployment](DEPLOYMENT.md). Point out the Services, Deployments, migration Job, StatefulSet and PVC.
5. Demonstrate replacement and scaling in the dedicated demo cluster. Explain the database interruption before replacing the database pod. Report only outcomes verified in [Project status](PROJECT_STATUS.md).

## Questions to practise

**Why a single API?**

The modules share permissions and transactional data. One API keeps deployment and local debugging simple. It can still scale horizontally because application records and session revocation state live in PostgreSQL.

**How does authentication work?**

Argon2id hashes passwords with salts. The API signs an expiring JWT, delivered in an HttpOnly, SameSite Strict cookie. Requests validate the signature, expiry and database session version. Logging out increments that version. A custom request header and no cross-origin permission help protect browser writes against CSRF.

**Can a user guess another team's ID?**

Knowing the ID grants no access. The API limits SQL queries by workspace and role, including checks on related IDs when saving records. A hidden record returns 404. An employee trying an admin operation receives 403.

**Why Alembic?**

A versioned migration makes schema creation reproducible. Compose waits for the migration service. The Kubernetes script waits for a single Job before deploying replicas. Future schema changes should remain compatible during a rolling update and use a new Job name.

**What does Docker Compose do here?**

It builds both app images, connects services over private DNS, orders startup with health checks and retains data in volumes. Nginx alone exposes a loopback port.

**Why separate frontend and backend images?**

Each can be built, tagged, deployed, scaled and rolled back independently. Multi-stage builds keep compilers and Node dependencies out of the Nginx runtime.

**How does a request reach PostgreSQL?**

Nginx proxies /api to the backend Service. Kubernetes selects a ready backend pod. SQLAlchemy connects through the postgres headless Service. The browser never needs database credentials.

**How do readiness and liveness differ?**

Readiness controls traffic. The API checks that it can query the migrated users table. Liveness checks the process without querying PostgreSQL so a database outage does not cause repeated API restarts.

**What heals a deleted pod?**

A Deployment manages a ReplicaSet that reconciles the desired pod count. Deleting a pod creates a replacement with a new identity. A liveness failure can instead restart a container in its existing pod.

**Why use a StatefulSet and PVC?**

The PostgreSQL pod has stable identity and mounts persistent storage. Replacing the pod reuses its database. One replica still means downtime during restart. A PVC is not a backup, and deleting the cluster can destroy its data.

**How do you prove an update happened?**

Compare the image tag, resolved digest, Deployment revision, readiness and the served version file. A rolling update allows one extra replica with zero planned unavailable replicas. Use rollout undo to return to the previous template.

**What limits scaling?**

Each API pod has its own connection pool. More replicas increase database connections and memory use. Measure latency, CPU, memory and database saturation before scaling. A single-node Minikube cluster demonstrates orchestration, not multi-node availability.

**How would you improve this for production?**

Use HTTPS, a private database network, independently rotated secrets, a restricted runtime database role, audited access, tested restores and CI checks. Add pagination and database-side summaries once record volume requires them.
