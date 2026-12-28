# Deploying ClientOps

Use PowerShell from the repository root. All workloads in this guide run on this laptop. Docker Hub stores the public images. Git remains local.

## 1. Check the environment

```powershell
Set-Location C:\Users\HP\ClientOps
docker version
docker compose version
docker info --format '{{.MemTotal}}'
kubectl version --client
minikube version
docker compose up --build -d
docker compose ps -a
Invoke-RestMethod http://127.0.0.1:8080/api/ready
```

Look for both Docker client and server versions, two successful one-shot containers (init and migrate), a healthy database and API, and a frontend serving port 8080. Compose uses local images. Kubernetes uses the public registry. The two databases are independent.

On this 16 GB laptop Docker Desktop was allocated about 6 GB. The Minikube node uses 2 CPUs and 3680 MB. To free memory after testing Compose, use `docker compose stop`. Resume with `docker compose up -d`. Check storage with `docker system df` before large downloads.

## 2. Docker Hub

1. Go to [Docker Hub](https://hub.docker.com/), create a free personal account if needed, verify your email and sign in. Use the Docker ID, not your display name.
2. For a new namespace, create two public repositories named **clientops-frontend** and **clientops-backend**. The supplied manifests use **azeemsq2004**. If using another account, update all image references in the manifests and verification script.
3. Run `docker login` and follow Docker's browser sign-in prompt. Alternatively use `docker login -u azeemsq2004` and enter a Docker Hub access token with write permission at the hidden password prompt. Never paste a token into source, chat or command arguments.
4. Follow the release example below for fresh repositories. For subsequent releases choose new version tags to preserve prior releases.

```powershell
docker build -t clientops-frontend:build --build-arg VERSION=1.0.0 ./frontend
docker build -t clientops-backend:build --build-arg VERSION=1.0.1 ./backend
docker tag clientops-frontend:build azeemsq2004/clientops-frontend:1.0.0
docker tag clientops-backend:build azeemsq2004/clientops-backend:1.0.1
docker push azeemsq2004/clientops-frontend:1.0.0
docker push azeemsq2004/clientops-backend:1.0.1
docker buildx imagetools inspect azeemsq2004/clientops-frontend:1.0.0
docker buildx imagetools inspect azeemsq2004/clientops-backend:1.0.1
```

Build creates an image. Tag names the local image for a repository. Push uploads layers and a manifest. Inspect queries Docker Hub for its digest. Confirm tags on the [frontend](https://hub.docker.com/r/azeemsq2004/clientops-frontend/tags) and [backend](https://hub.docker.com/r/azeemsq2004/clientops-backend/tags) pages. Each index includes a platform-specific manifest, so a pod's image ID may refer to the platform digest.

The helper below builds, pushes and inspects a second frontend release. Its version file changes from 1.0.0 to 1.0.1. Skip publishing when using existing tags. The RemoteSigned setting applies only to the child PowerShell process running these local scripts.

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\publish.ps1 -Version 1.0.1 -Component frontend
```

## 3. Start the cluster

```powershell
minikube start -p clientops --driver=docker --cpus=2 --memory=3680mb
minikube status -p clientops
kubectl --context clientops get nodes
kubectl kustomize k8s
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\deploy.ps1
```

The initial download can be large. Wait for a Ready node. The render command checks manifest assembly locally. The deployment script explicitly targets the clientops context, creates the namespace, creates a random password Secret only when absent, and starts PostgreSQL with a 2 GiB claim. It waits for the Alembic Job before starting the API and web Deployments. Reapplying the script restores the 1.0.0 baseline for the rollout demo.

Never apply the example Secret with its placeholder value. The real Secret is generated in memory and sent to Kubernetes via standard input. Restrict access to cluster credentials. A Kubernetes Secret alone does not provide encryption at rest.

```mermaid
flowchart TB
  Hub[Docker Hub] -->|versioned pull| F
  Hub -->|versioned pull| B
  Hub -->|backend image| Job
  subgraph clientops
    Web[Frontend Service] --> F[Frontend Deployment]
    F --> API[Backend Service]
    API --> B[Backend Deployment]
    B --> DB[Postgres Service]
    Job[Migration Job] --> DB
    DB --> PG[PostgreSQL StatefulSet]
    PG --> PVC[PersistentVolumeClaim]
  end
  Browser -->|port forward 8081| Web
```

## 4. Inspect and open

```powershell
kubectl --context clientops -n clientops get pods,services,pvc,jobs -o wide
kubectl --context clientops -n clientops get events --sort-by=.metadata.creationTimestamp
kubectl --context clientops -n clientops get pods -o 'custom-columns=NAME:.metadata.name,IMAGE:.spec.containers[0].image,ID:.status.containerStatuses[0].imageID'
kubectl --context clientops -n clientops port-forward service/frontend 8081:8080
```

The forwarding command runs in the foreground. Leave it open. Visit [the Kubernetes app](http://127.0.0.1:8081) in a private window and register an account. Kubernetes has demo access disabled. Browser cookies are shared across ports on the same hostname, so use separate browser profiles for concurrent Compose and cluster sessions.

In a second terminal, verify the API and served release.

```powershell
Invoke-RestMethod http://127.0.0.1:8081/api/ready
Invoke-RestMethod http://127.0.0.1:8081/version.txt
```

Optional automated Chrome test for a disposable cluster. This registers a new fictional workspace and creates one company, client, project and task. It keeps these records for the storage demonstration. The generated password stays in the test process. Register a separate account for your own use.

```powershell
Push-Location frontend
npm.cmd ci
$env:CLIENTOPS_URL = 'http://127.0.0.1:8081'
$env:CLIENTOPS_CREATE_WORKSPACE = 'yes'
npm.cmd test -- cluster.spec.ts
Remove-Item Env:CLIENTOPS_CREATE_WORKSPACE,Env:CLIENTOPS_URL
Pop-Location
```

## 5. Demonstrate reconciliation and persistence

These exercises replace pods in the **local demo cluster**. The single database will briefly be unavailable. Run the verification script once or follow its equivalent manual steps below.

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\verify-cluster.ps1
```

**Self-healing** — compare backend names before and after deletion. The Deployment maintains one ready pod.

```powershell
kubectl --context clientops -n clientops get pods -l app=backend
kubectl --context clientops -n clientops delete pod -l app=backend
kubectl --context clientops -n clientops rollout status deployment/backend
kubectl --context clientops -n clientops get pods -l app=backend
```

**Scaling** — increase the replica count, verify three ready pods and return to one to save memory.

```powershell
kubectl --context clientops -n clientops scale deployment/backend --replicas=3
kubectl --context clientops -n clientops rollout status deployment/backend
kubectl --context clientops -n clientops get pods -l app=backend
kubectl --context clientops -n clientops scale deployment/backend --replicas=1
```

**Rolling update** — change the frontend pod template to the second image. Wait for readiness and inspect history. Restart the port-forward command after the old frontend disappears and check version.txt again.

```powershell
kubectl --context clientops -n clientops set image deployment/frontend frontend=docker.io/azeemsq2004/clientops-frontend:1.0.1
kubectl --context clientops -n clientops rollout status deployment/frontend
kubectl --context clientops -n clientops rollout history deployment/frontend
```

To roll back if needed, run `kubectl --context clientops -n clientops rollout undo deployment/frontend`. For a permanent upgrade, update the deployment YAML and use a new migration Job name if schema changes are needed.

**Storage** — create a client first. Record the count, replace the database pod, check the bound claim, and confirm the client is still visible. The script additionally compares pod UIDs and the PostgreSQL system identifier.

```powershell
kubectl --context clientops -n clientops exec postgres-0 -- psql -U clientops -c 'SELECT count(*) FROM clients'
kubectl --context clientops -n clientops delete pod postgres-0
kubectl --context clientops -n clientops rollout status statefulset/postgres
kubectl --context clientops -n clientops get pvc
kubectl --context clientops -n clientops exec postgres-0 -- psql -U clientops -c 'SELECT count(*) FROM clients'
```

## Troubleshooting and shutdown

| Symptom | Action |
|---|---|
| Docker named pipe missing | Start Docker Desktop and wait for the Linux engine. Check `docker context show`. |
| Minikube reports insufficient memory | Increase Docker's memory allocation, restart Docker, verify its memory and retry the same profile. |
| Startup pauses after the node image downloads | Check Docker Desktop for a file-sharing request for the Minikube preload cache. The startup log is in `$HOME\.minikube\logs\lastStart.txt`. |
| Docker push times out on a dependency layer | Retry with BuildKit, for example `docker buildx build --push -t azeemsq2004/clientops-backend:NEW_VERSION ./backend`. Use a new version and verify the registry digest. |
| ImagePullBackOff | Inspect pod events with `kubectl --context clientops -n clientops describe pod POD_NAME`. Check public visibility, image name, tag, network and registry limits. |
| API unavailable | Check `kubectl --context clientops -n clientops logs deployment/backend` and `kubectl --context clientops -n clientops logs job/migrate-101`. |
| Pending database | Inspect `kubectl --context clientops -n clientops describe pvc clientops-data` and the Minikube storage provisioner. |
| Port busy | Use another local port, for example `8082:8080`, or set APP_PORT for Compose. |
| Credentials rejected after a change | Existing volumes retain original credentials. Restore the original Secret or perform a coordinated password change. |
| Session lost after switching environments | Use a private browser window for the second environment and sign in again. |

Stop a foreground port forward with Ctrl+C. If the existing background forward already serves port 8081, no second forward is required. Inspect it with `Get-CimInstance Win32_Process -Filter "name='kubectl.exe'" | Select-Object ProcessId,CommandLine`. To close only that forward, verify its command contains `clientops` and `port-forward service/frontend 8081:8080` and use `Stop-Process -Id PROCESS_ID` with the matching number.

Use `minikube stop -p clientops` to conserve memory and retain the profile. Use `minikube start -p clientops` to resume it. Deleting the namespace, PVC or profile risks losing data.

## Local Git

```powershell
git status
git log -1 --oneline
```

The repository stays local by choice. To publish later, create an empty GitHub repository, review the tracked files for secrets, and only then add its URL with `git remote add origin YOUR_REPOSITORY_URL` and run `git push -u origin main`.
