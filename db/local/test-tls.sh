#!/usr/bin/env bash
set -euo pipefail

fixtures=$(mktemp -d .test-dist/postgres-tls.XXXXXX)
container=""
cleanup() {
  local status=$?
  if [[ "$status" -ne 0 ]]; then
    if [[ -s "$fixtures/openssl.log" ]]; then
      tail -5 "$fixtures/openssl.log" >&2
    fi
    if [[ -n "$container" ]]; then
      docker logs "$container" >&2 || true
    fi
  fi
  if [[ -n "$container" ]]; then
    docker rm --force --volumes "$container" >/dev/null
  fi
  rm -rf -- "$fixtures"
}
trap cleanup EXIT

openssl req -x509 -newkey rsa:2048 -noenc -days 2 -sha256 \
  -subj '/CN=Meal Manager Test Root' \
  -addext 'basicConstraints=critical,CA:TRUE,pathlen:1' \
  -addext 'keyUsage=critical,keyCertSign,cRLSign' \
  -keyout "$fixtures/root.key" -out "$fixtures/root.crt" 2>"$fixtures/openssl.log"

openssl req -new -newkey rsa:2048 -noenc -subj '/CN=Meal Manager Test Intermediate' \
  -keyout "$fixtures/intermediate.key" -out "$fixtures/intermediate.csr" 2>>"$fixtures/openssl.log"
cat > "$fixtures/intermediate.ext" <<'EXT'
basicConstraints=critical,CA:TRUE,pathlen:0
keyUsage=critical,keyCertSign,cRLSign
EXT
openssl x509 -req -days 2 -sha256 -in "$fixtures/intermediate.csr" \
  -CA "$fixtures/root.crt" -CAkey "$fixtures/root.key" -CAcreateserial \
  -extfile "$fixtures/intermediate.ext" -out "$fixtures/intermediate.crt"

openssl req -new -newkey rsa:2048 -noenc -subj '/CN=localhost' \
  -keyout "$fixtures/server.key" -out "$fixtures/server.csr" 2>>"$fixtures/openssl.log"
cat > "$fixtures/server.ext" <<'EXT'
basicConstraints=critical,CA:FALSE
keyUsage=critical,digitalSignature,keyEncipherment
extendedKeyUsage=serverAuth
subjectAltName=DNS:localhost
EXT
openssl x509 -req -days 2 -sha256 -in "$fixtures/server.csr" \
  -CA "$fixtures/intermediate.crt" -CAkey "$fixtures/intermediate.key" -CAcreateserial \
  -extfile "$fixtures/server.ext" -out "$fixtures/server.crt"
cat "$fixtures/server.crt" "$fixtures/intermediate.crt" > "$fixtures/server-chain.crt"

image=$(docker build --quiet db/local)
container=$(docker create --publish 127.0.0.1::5432 \
  --env POSTGRES_USER=postgres --env POSTGRES_PASSWORD=local-admin \
  --env POSTGRES_DB=meal_manager --entrypoint sh "$image" -ec '
    install -o postgres -m 0600 /tmp/test-server.key /tmp/postgres.key
    install -o postgres -m 0644 /tmp/test-server.crt /tmp/postgres.crt
    exec docker-entrypoint.sh postgres -c ssl=on \
      -c ssl_cert_file=/tmp/postgres.crt -c ssl_key_file=/tmp/postgres.key
  ')
docker cp "$fixtures/server.key" "$container:/tmp/test-server.key"
docker cp "$fixtures/server-chain.crt" "$container:/tmp/test-server.crt"
docker start "$container" >/dev/null

for ((attempt = 0; attempt < 30; attempt++)); do
  if docker exec "$container" pg_isready -h 127.0.0.1 -U postgres -d meal_manager >/dev/null; then
    break
  fi
  sleep 1
done
docker exec "$container" pg_isready -h 127.0.0.1 -U postgres -d meal_manager >/dev/null
address=$(docker port "$container" 5432/tcp)
POSTGRES_TLS_TEST_PORT="${address##*:}" POSTGRES_TLS_TEST_CA="$fixtures/root.crt" \
  node node_modules/jest/bin/jest.js --runInBand --testPathPatterns=/integration/postgres-tls
