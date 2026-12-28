# ClientOps on Apple Silicon

Install Docker Desktop for Apple silicon from https://docs.docker.com/desktop/setup/install/mac-install/ and start it. In Terminal, type cd followed by a space, drag this folder into Terminal and press Return.

## Show the app

Run these commands in the folder.

    docker compose up --build -d
    docker compose ps
    open http://127.0.0.1:8080

Click Admin demo. Move a task, refresh, open Tasks again and show its saved status. The first startup downloads dependencies, so rehearse in advance. Return later with docker compose up -d. Use docker compose stop to conserve memory. Data lives on the Mac.

## Optional Kubernetes demo

Use Docker Desktop with about 6 GB available. Stop Compose first. Install Minikube and kubectl if missing. With Homebrew installed, run brew install minikube kubectl. The script needs Docker Desktop, kubectl, minikube and openssl.

The publish command builds native Linux ARM64 images and uploads them to the two public azeemsq2004 Docker Hub repositories with tag 1.0.1-arm64. It leaves the Windows demo tags unchanged. Run it once with the correct Docker account before deploying.

    docker compose stop
    docker login -u azeemsq2004
    bash mac-kubernetes.sh publish
    bash mac-kubernetes.sh deploy

The deploy command starts a dedicated clientops-mac profile, updates the active kubectl context, deploys from Docker Hub and forwards the frontend. Open http://127.0.0.1:8081 in a private window and create an account. Kubernetes uses a separate database with demo access disabled. Leave Terminal open. In a second Terminal, show the workloads with the following command.

    kubectl --context clientops-mac -n clientops get pods,svc,pvc

Press Control+C in the forwarding terminal when finished. Stop the cluster with minikube stop -p clientops-mac. Next time run bash mac-kubernetes.sh deploy from this folder. The PowerShell instructions elsewhere in this project apply to Windows.
