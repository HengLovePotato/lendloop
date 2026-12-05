#!/bin/sh
# Apply migrations, optionally seed demo data, then start the server.
set -e
alembic upgrade head
if [ "${SEED_DEMO:-false}" = "true" ]; then
  python -m app.seed
fi
exec "$@"
