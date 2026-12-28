#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
repo=azeemsq2004
tag=1.0.1-arm64
profile=clientops-mac
case "${1:-}" in
  publish)
    for service in backend frontend; do
      image="$repo/clientops-$service:$tag"
      docker buildx build --platform linux/arm64 --build-arg VERSION=1.0.1 --push -t "$image" "./$service"
      docker buildx imagetools inspect "$image"
    done
    exit 0 ;;
  deploy) ;;
  *) echo "Run bash mac-kubernetes.sh publish or bash mac-kubernetes.sh deploy"; exit 2 ;;
esac
minikube start -p "$profile" --driver=docker --cpus=2 --memory=3680mb
k() { kubectl --context "$profile" -n clientops "$@"; }
apply_release() {
  sed -E "s#(clientops-(frontend|backend)):[0-9.]+#\1:$tag#g; s/migrate-101/migrate-101-arm64/g" "k8s/$1.yaml" | k apply -f -
}
k apply -f k8s/namespace.yaml
existing=$(k get secret clientops-db --ignore-not-found -o name)
if [[ -z "$existing" ]]; then
  password=$(openssl rand -hex 32)
  printf 'apiVersion: v1\nkind: Secret\nmetadata: {name: clientops-db}\nstringData:\n  POSTGRES_PASSWORD: "%s"\n' "$password" | k create -f -
  unset password
fi
k apply -f k8s/configmap.yaml -f k8s/postgres.yaml
k rollout status statefulset/postgres --timeout=15m
apply_release migrate
k wait --for=condition=complete job/migrate-101-arm64 --timeout=15m
apply_release backend
apply_release frontend
k rollout status deployment/backend --timeout=15m
k rollout status deployment/frontend --timeout=15m
k get pods,services,pvc
echo "Open http://127.0.0.1:8081 in a private window. Leave this terminal open."
k port-forward service/frontend 8081:8080
