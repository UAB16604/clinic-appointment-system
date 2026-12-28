#!/usr/bin/env bash
# Run by Jenkins. Puts one image version on the Kubernetes server and waits until it is live.
# Needs: REGISTRY, TAG, AWS_REGION, APP_HOST, SSH_KEY
set -euo pipefail

on_app() {
  ssh -i "$SSH_KEY" -o StrictHostKeyChecking=accept-new -o UserKnownHostsFile="$HOME/.ssh_known_hosts" "ubuntu@$APP_HOST" "$@"
}

on_app 'kubectl apply -f -' < k8s/00-namespace.yaml

# Ansible made the passwords once, on the app server. They never leave it.
on_app 'kubectl -n clinic get secret clinic-secret >/dev/null 2>&1 ||
  kubectl -n clinic create secret generic clinic-secret --from-env-file=/opt/clinic/.env'

# ECR logins expire after 12 hours, so every deploy renews the pull secret.
aws ecr get-login-password --region "$AWS_REGION" | on_app "read -r pw
  kubectl -n clinic create secret docker-registry ecr-creds --docker-server='$REGISTRY' \
    --docker-username=AWS --docker-password=\"\$pw\" --dry-run=client -o yaml | kubectl apply -f -"

for file in k8s/[1-9]*.yaml; do
  cat "$file"
  echo '---'
done | sed "s#REGISTRY/#$REGISTRY/#; s#:TAG\$#:$TAG#" | on_app 'kubectl apply -f -'

for name in postgres backend frontend; do
  on_app "kubectl -n clinic rollout status deployment/$name --timeout=240s"
done
on_app 'curl -fsS --retry 10 --retry-delay 2 --retry-all-errors http://127.0.0.1:30080/api/health'
echo
