param(
    [Parameter(Mandatory=$true)]
    [ValidatePattern('^\d+\.\d+\.\d+$')]
    [string]$Version,
    [ValidateSet('frontend','backend','both')]
    [string]$Component='both',
    [ValidatePattern('^[a-z0-9_-]+$')]
    [string]$DockerUser='azeemsq2004'
)
$ErrorActionPreference='Stop'
Set-Location (Join-Path $PSScriptRoot '..')
foreach ($service in 'frontend','backend') {
    if ($Component -ne 'both' -and $service -ne $Component) {continue}
    $tag = "$DockerUser/clientops-${service}:$Version"
    docker build --build-arg "VERSION=$Version" -t $tag "./$service"
    if ($LASTEXITCODE) {throw "Build failed for $service"}
    docker push $tag
    if ($LASTEXITCODE) {throw "Push failed for $tag. Check docker login."}
    docker buildx imagetools inspect $tag
    if ($LASTEXITCODE) {throw "Could not verify $tag"}
}
