# ClientOps verification log

Local verification on Windows, 28 December 2026

| Area | Evidence |
|---|---|
| Compose | Built frontend and backend. Init and migration exited 0. PostgreSQL and FastAPI healthy. Nginx served the UI and proxied /api/ready on 8080. |
| Database | Alembic revision 6d39819acbbc at head, drift check clean. PostgreSQL retained all eight activity rows through the restart check. |
| API | Two integration tests passed with PostgreSQL rollback transactions. Includes sign-in, token revocation, invitations, cross-workspace denial, employee access and all four resource lifecycles. |
| UI | Chrome desktop and mobile tests passed against Compose. Verified Kanban movement after reload, task deletion, sign out, mobile navigation, theme and employee restrictions. |
| Docker Hub frontend | Registry confirmed 1.0.0 and 1.0.1. |
| Docker Hub backend | Original 1.0.0 upload timed out. Revised 1.0.1 passed tests with secure cookies and was published through BuildKit. Use 1.0.1. |
| Kubernetes | Minikube v1.39.0 with Kubernetes v1.37.0. Node Ready. Kustomize render, server dry run, deployment script and live checks passed. |
| Git | Local only. No GitHub remote requested. |

## Docker Hub index digests

| Image | SHA-256 |
|---|---|
| azeemsq2004/clientops-frontend:1.0.0 | `3887b2762b1d1e956c4bb1975ee7c32ffd08d64b99e8a6195765cdedcaa735fd` |
| azeemsq2004/clientops-frontend:1.0.1 | `b88f1c44da6df50bc562b475737f063fa4f0b0e11497c4fb9ddba1714d908301` |
| azeemsq2004/clientops-backend:1.0.1 | `3a24bf808b2da05037c4f6ba1f1e3e8f2982f09b5f6aae74d28efd2010d9ad89` |

## Live cluster results

- The migration Job completed. Kubernetes reported successful Docker Hub pulls. Registry index digests matched the running containers. No application image was imported into Minikube.
- Chrome loaded the app on port 8081. The test registered a workspace, created a company, client, project and task, searched for the client, checked its associated project, changed the client's name, signed out and signed in again.
- After deletion, backend-5574b44fc4-vzw7n was replaced by backend-5574b44fc4-99m67. Three backend replicas simultaneously reached Ready. The final replica count is one.
- The frontend changed from 1.0.0 to 1.0.1 in a rolling update. After reconnecting port forwarding, /version.txt served 1.0.1 and /api/ready returned ready.
- The PostgreSQL pod UID changed while database identifier 7724231780092756009 and the 2 GiB claim persisted. Client 1, Sam Lee Taylor, was present both before and after replacement.
- Compose uses development demo access. Minikube has demo mode off. A separate account is required there. The test account has a random, unretained password.

[Captured verification output](docs/cluster-verification.txt) includes pod images, services, scaling, revision history and storage checks. Resource names and IP addresses will differ on a new installation.

The original upload timed out, and Docker Desktop needed access to the Minikube cache. The first deployment script run reached healthy workloads but misinterpreted a comma-separated kubectl argument during its final listing. Quoting that argument fixed the issue. The full deployment script passed on rerun.

## Known limits

Local HTTP only. Single-node storage, no database failover, no external email delivery. The invitation flow uses privately shared codes. The included HTTP test client raises a Starlette deprecation warning. A future dependency update should migrate to its supported replacement. No production security or load audit was performed.
