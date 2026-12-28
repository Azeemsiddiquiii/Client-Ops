$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
function Invoke-ClientOpsKubectl {
    & kubectl --context clientops --namespace clientops @args
    if ($LASTEXITCODE -ne 0) { throw "kubectl failed: $args" }
}
Invoke-ClientOpsKubectl apply -f k8s/namespace.yaml
$existing = Invoke-ClientOpsKubectl get secret clientops-db --ignore-not-found -o name
if (-not $existing) {
    $bytes = New-Object byte[] 36
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($bytes)
    $rng.Dispose()
    $secret = @{
        kind = 'Secret'
        apiVersion = 'v1'
        metadata = @{name = 'clientops-db'}
        stringData = @{POSTGRES_PASSWORD = [Convert]::ToBase64String($bytes)}
    }
    $secret | ConvertTo-Json | kubectl --context clientops -n clientops create -f -
    if ($LASTEXITCODE -ne 0) { throw 'Could not initialize database secret' }
}
Invoke-ClientOpsKubectl apply -f k8s/configmap.yaml -f k8s/postgres.yaml
Invoke-ClientOpsKubectl rollout status statefulset/postgres --timeout=15m
Invoke-ClientOpsKubectl apply -f k8s/migrate.yaml
Invoke-ClientOpsKubectl wait --for=condition=complete job/migrate-101 --timeout=15m
Invoke-ClientOpsKubectl apply -f k8s/backend.yaml -f k8s/frontend.yaml
Invoke-ClientOpsKubectl rollout status deployment/backend --timeout=15m
Invoke-ClientOpsKubectl rollout status deployment/frontend --timeout=15m
Invoke-ClientOpsKubectl get 'pods,services,pvc'
