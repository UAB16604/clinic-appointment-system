#!/usr/bin/env bash
# Checks the types, runs the backend tests with a real, empty PostgreSQL and writes coverage/lcov.info for SonarQube.
set -euo pipefail

name="unit-tests-$$"
trap 'docker rm --force --volumes "$name" >/dev/null 2>&1; docker network rm "$name" >/dev/null 2>&1' EXIT
password="$(openssl rand -hex 12)"

docker build --quiet --target test --tag clinic-backend-test app/backend
docker network create "$name" >/dev/null
docker run --detach --name "$name" --network "$name" --network-alias postgres \
  --env POSTGRES_USER=clinic --env POSTGRES_PASSWORD="$password" postgres:18-alpine >/dev/null
until docker exec "$name" pg_isready --quiet --host 127.0.0.1 --username clinic; do sleep 1; done

mkdir -p coverage
docker run --rm --network "$name" --user "$(id -u):$(id -g)" \
  --env DATABASE_URL="postgres://clinic:$password@postgres:5432/clinic" --volume "$PWD/coverage:/app/coverage" \
  clinic-backend-test npm run test:coverage
sed -i 's#^SF:#SF:app/backend/#' coverage/lcov.info
