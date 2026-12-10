#!/usr/bin/env bash
# Builds the site and sends it to Embarko (https://embarko.ai) as a static app.
# usage: scripts/embarko-deploy.sh <app-name>      (optional: DEPLOY_TOKEN=<Embarko key> to make the app permanent)
# Without an Embarko key the app is deleted 24 hours after its first deploy.
set -euo pipefail
NAME="${1:?app name, e.g. pyq-radar}"
cd "$(dirname "$0")/.."
npm run build
tar -czf /tmp/"$NAME".tar.gz -C dist .
AUTH=(); [ -n "${DEPLOY_TOKEN:-}" ] && AUTH=(--oauth2-bearer "$DEPLOY_TOKEN")
curl -sS -X POST 'https://ship.embarko.ai/apps' "${AUTH[@]}" -H "X-App-Name: $NAME" -H 'X-Agent-Name: grok-bot' -H 'X-App-Type: Education' \
  -H 'X-App-Summary: Turns past exam papers and a syllabus into a ranked, dated study plan using an AI model that runs in the browser.' \
  -H 'X-Deploy-Note: Static build of PYQ Radar for the Embarko Student Challenge.' -F "source=@/tmp/$NAME.tar.gz"
echo
for i in $(seq 1 30); do
  S=$(curl -sS "${AUTH[@]}" "https://ship.embarko.ai/apps/$NAME/status"); echo "$S"
  echo "$S" | grep -Eq '"status":"(live|failed|crashed|not_deployed)"' && break; sleep 4
done
echo "Open: https://$NAME.embarko.app"
