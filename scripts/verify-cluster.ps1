# Run against the disposable ClientOps Minikube demo only.
$ErrorActionPreference = 'Stop'
function Invoke-ClientOpsKubectl {
    & kubectl --context clientops --namespace clientops @args
    if ($LASTEXITCODE -ne 0) { throw "kubectl failed: $args" }
}
function Wait-ClientOpsDeployment([string]$name) {
    Invoke-ClientOpsKubectl rollout status "deployment/$name" --timeout=10m
}
function Read-ClientOpsDatabaseId {
    Invoke-ClientOpsKubectl exec postgres-0 '--' psql -U clientops -Atc 'SELECT system_identifier FROM pg_control_system()'
}

Invoke-ClientOpsKubectl get 'pods,services,pvc' -o wide
Invoke-ClientOpsKubectl get pods -o 'custom-columns=NAME:.metadata.name,IMAGE:.spec.containers[0].image,ID:.status.containerStatuses[0].imageID'
$old = Invoke-ClientOpsKubectl get pod -l app=backend -o 'jsonpath={.items[0].metadata.name}'
Invoke-ClientOpsKubectl delete "pod/$old" --timeout=2m
Wait-ClientOpsDeployment backend
$new = Invoke-ClientOpsKubectl get pod -l app=backend -o 'jsonpath={.items[0].metadata.name}'
if (!$new -or $new -eq $old) { throw 'No replacement pod' }
Write-Output "Self-healing: $old -> $new"

Invoke-ClientOpsKubectl scale deployment/backend --replicas=3
Wait-ClientOpsDeployment backend
Invoke-ClientOpsKubectl get pods -l app=backend
$ready = Invoke-ClientOpsKubectl get deployment/backend -o 'jsonpath={.status.readyReplicas}'
if ($ready -ne '3') { throw 'Three replicas are not ready' }
Invoke-ClientOpsKubectl scale deployment/backend --replicas=1
Wait-ClientOpsDeployment backend

Invoke-ClientOpsKubectl set image deployment/frontend frontend=docker.io/azeemsq2004/clientops-frontend:1.0.1
Wait-ClientOpsDeployment frontend
Invoke-ClientOpsKubectl rollout history deployment/frontend
Invoke-ClientOpsKubectl get pods -l app=frontend -o wide

$before = Read-ClientOpsDatabaseId
$uid = Invoke-ClientOpsKubectl get pod postgres-0 -o 'jsonpath={.metadata.uid}'
Invoke-ClientOpsKubectl delete pod postgres-0 --timeout=3m
Invoke-ClientOpsKubectl rollout status statefulset/postgres --timeout=8m
Invoke-ClientOpsKubectl wait --for=condition=Ready pod/postgres-0 --timeout=5m
$after = Read-ClientOpsDatabaseId
$newUid = Invoke-ClientOpsKubectl get pod postgres-0 -o 'jsonpath={.metadata.uid}'
if (!$before -or $before -ne $after -or $newUid -eq $uid) { throw 'Database identity or replacement check failed' }
Write-Output "Same database $after, new pod $newUid"
Invoke-ClientOpsKubectl exec postgres-0 '--' psql -U clientops -c 'SELECT version_num FROM alembic_version'
Invoke-ClientOpsKubectl get 'pods,svc,pvc'
