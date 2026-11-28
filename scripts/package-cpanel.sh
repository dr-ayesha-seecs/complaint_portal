#!/usr/bin/env bash
# Build a self-contained bundle for cPanel "Setup Node.js App" (Phusion Passenger).
# Output: deploy/complaints-app.tar.gz containing server.js, .next/, public/ and a
# trimmed node_modules. Upload and extract it into the Node app root
# (for example ~/complaints_app), then restart the app in cPanel.
# No secrets are read or written by this script; set them in cPanel's env vars.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf .next deploy
# NEXT_PUBLIC_* values are compiled into the bundle, so set them at build time.
export NEXT_PUBLIC_APP_URL="${NEXT_PUBLIC_APP_URL:-https://complaints.mnsuam.edu.pk}"
export NEXT_PUBLIC_UNIVERSITY_SITE_URL="${NEXT_PUBLIC_UNIVERSITY_SITE_URL:-https://mnsuam.edu.pk}"
NEXT_OUTPUT=standalone NEXT_TELEMETRY_DISABLED=1 npx next build
STAGE=deploy/complaints-app
mkdir -p "$STAGE"
cp -a .next/standalone/. "$STAGE/"
mkdir -p "$STAGE/.next"
cp -a .next/static "$STAGE/.next/static"
cp -a public "$STAGE/public"
cp scripts/smtp-check.cjs "$STAGE/smtp-check.cjs"
# Passenger restarts the app when tmp/restart.txt changes.
mkdir -p "$STAGE/tmp"
# Never ship local databases or env files.
rm -rf "$STAGE/data" "$STAGE"/.env* 2>/dev/null || true
tar -C deploy -czf deploy/complaints-app.tar.gz complaints-app
echo "Bundle: deploy/complaints-app.tar.gz ($(du -h deploy/complaints-app.tar.gz | cut -f1))"
