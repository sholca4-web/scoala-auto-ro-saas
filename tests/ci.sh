#!/usr/bin/env bash
set -euo pipefail
trap 'echo "::error::Pas eșuat la linia $LINENO din tests/ci.sh"' ERR
export NEXT_TELEMETRY_DISABLED=1
node tests/plan.mjs
node tests/recovery.mjs
shopt -s nullglob
node tests/run.mjs tests/storage.sql db/[0-9]*.sql supabase/migrations/*.sql tests/security.sql tests/devices.sql tests/platform.sql tests/fleet.sql tests/arr.sql tests/scale.sql
export NEXT_PUBLIC_SUPABASE_URL='' NEXT_PUBLIC_SUPABASE_ANON_KEY=''
npm run build
node tests/arr-adapter.mjs
node_modules/.bin/serve out -l 3000 --no-clipboard &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
curl -fsS --retry 10 --retry-connrefused --retry-delay 1 http://localhost:3000/ -o /dev/null
npm run test:ui
node tests/library.mjs
node tests/folder.mjs
node tests/appearance.mjs
npm run test:design
node tests/folio.mjs
node tests/catalog.mjs
node tests/commercial.mjs
node tests/scans.mjs
