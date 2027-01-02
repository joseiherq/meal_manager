#!/usr/bin/env bash
set -euo pipefail

fixtures=$(mktemp -d .test-dist/postgres-tls.XXXXXX)
container=""
app_container=""
production_image=${1:-}
cleanup() {
  local status=$?
  if [[ "$status" -ne 0 ]]; then
    if [[ ! -s "$fixtures/server-chain.crt" && -s "$fixtures/openssl.log" ]]; then
      tail -5 "$fixtures/openssl.log" >&2
    fi
    if [[ -n "$container" ]]; then
      docker logs "$container" >&2 || true
    fi
  fi
  if [[ -n "$app_container" ]]; then
    if [[ "$status" -ne 0 ]]; then
      docker logs "$app_container" >&2 || true
    fi
    docker rm --force "$app_container" >/dev/null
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

if [[ -n "$production_image" ]]; then
  NODE_ENV=production NODE_EXTRA_CA_CERTS="$fixtures/root.crt" \
    DATABASE_MIGRATION_URL="postgresql://meal_migrator:local-migrator@localhost:${address##*:}/meal_manager?sslmode=verify-full" \
    node dist/database/migrate.js
  docker exec -i -e PGPASSWORD=local-migrator "$container" \
    psql -v ON_ERROR_STOP=1 -U meal_migrator -d meal_manager < db/local/mcp-fixtures.sql

  node scripts/mcp-fixture-members.cjs > "$fixtures/members.env"
  export MCP_LOCAL_MEMBERS
  MCP_LOCAL_MEMBERS=$(env -u MCP_LOCAL_MEMBERS node --env-file "$fixtures/members.env" -p 'process.env.MCP_LOCAL_MEMBERS')
  export MCP_CLIENT_TOKEN
  MCP_CLIENT_TOKEN=$(node -p 'JSON.parse(process.env.MCP_LOCAL_MEMBERS)[0].token')

  # The app shares only this disposable database container's network. Both
  # services can use localhost with certificate identity verification enabled.
  app_container=$(docker create --network "container:$container" \
    --env MCP_LOCAL_MEMBERS --env NODE_EXTRA_CA_CERTS=/tmp/test-root.crt \
    --env 'DATABASE_URL=postgresql://meal_runtime:local-runtime@localhost:5432/meal_manager?sslmode=verify-full' \
    "$production_image")
  docker cp "$fixtures/root.crt" "$app_container:/tmp/test-root.crt"
  docker start "$app_container" >/dev/null
  test "$(docker exec "$app_container" id -u)" -ne 0

  docker exec "$app_container" node -e '
    (async () => {
      for (let attempt = 0; attempt < 30; attempt++) {
        const response = await fetch("http://127.0.0.1:3000/health", {
          signal: AbortSignal.timeout(1000),
        }).catch(() => undefined);
        if (response?.ok && (await response.json()).status === "ok") return;
        await new Promise(resolve => setTimeout(resolve, 200));
      }
      process.exitCode = 1;
    })();
  '
  docker exec -i --env MCP_CLIENT_TOKEN "$app_container" node - list \
    < scripts/mcp-client.cjs > "$fixtures/tools.json"
  node -e 'const fs = require("node:fs"); const tools = JSON.parse(fs.readFileSync(process.argv[1])).tools;
    if (tools.length !== 3 || !tools.some(({ name }) => name === "pantry_add_stock")) {
      console.error("Production MCP discovery returned unexpected tools");
      process.exitCode = 1;
    }' "$fixtures/tools.json"
  operation_id=$(node -p 'crypto.randomUUID()')
  docker exec -i --env MCP_CLIENT_TOKEN "$app_container" node - pantry_add_stock \
    "{\"ingredient\":\"rice\",\"quantity\":\"0.125\",\"unit\":\"kg\",\"operationId\":\"$operation_id\"}" \
    < scripts/mcp-client.cjs > "$fixtures/stock.json"
  node -e 'const fs = require("node:fs"); const { balance } = JSON.parse(fs.readFileSync(process.argv[1])).structuredContent;
    if (balance.quantity !== "125" || balance.unit !== "g") {
      console.error("Production MCP write returned an unexpected balance");
      process.exitCode = 1;
    }' "$fixtures/stock.json"
  persisted=$(docker exec -e PGPASSWORD=local-migrator "$container" \
    psql -v ON_ERROR_STOP=1 -At -U meal_migrator -d meal_manager \
    -c "SELECT execution_path FROM pantry.operations WHERE operation_id = '$operation_id'")
  test "$persisted" = direct
  echo "Production MCP image passed discovery and persisted a write over verified PostgreSQL TLS."

  docker stop --time 10 "$app_container" >/dev/null
  exit_code=$(docker inspect --format '{{.State.ExitCode}}' "$app_container")
  case "$exit_code" in
    0|143) echo "Production MCP image stopped on SIGTERM (exit $exit_code)." ;;
    *) echo "Unexpected exit code after SIGTERM: $exit_code" >&2; exit 1 ;;
  esac
fi
