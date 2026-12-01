#!/bin/sh
set -e
echo "Applying database migrations…"
node node_modules/prisma/build/index.js migrate deploy
if [ -n "$ADMIN_EMAIL" ] && [ -n "$ADMIN_PASSWORD" ]; then
  node node_modules/tsx/dist/cli.mjs prisma/seed.ts || echo "Seed skipped"
fi
exec "$@"
