#!/usr/bin/env zsh
# Deploy the game page to Google Cloud Storage.
# Text files are uploaded gzipped with Content-Encoding: gzip, so browsers
# unzip them transparently.
# Usage: ./deploy.sh [bucket]

set -e
BUCKET="${GAME_BUCKET:-pazadarozhniki-game}"
if [[ -n "$1" ]]; then
  BUCKET="$1"
fi
cd "$(dirname "$0")"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

upload_gzipped() { # source -> destination in bucket -> mime type -> cache-control
  local src="$1" dest="$2" mime="$3" cache="$4"
  local gz="$TMP/$(basename "$dest").gzupload"
  gzip -c -9 "$src" > "$gz"
  gcloud storage cp "$gz" "gs://$BUCKET/$dest" \
    --content-type="$mime" --content-encoding=gzip --cache-control="$cache"
}

upload_gzipped index.html index.html text/html       "public, max-age=60"
upload_gzipped game.js    game.js    text/javascript "public, max-age=300"
upload_gzipped game.css   game.css   text/css        "public, max-age=300"

for rom in rom/*; do
  gcloud storage cp "$rom" "gs://$BUCKET/$rom" \
    --content-type=application/octet-stream --cache-control="public, max-age=86400"
done

echo "done: https://storage.googleapis.com/$BUCKET/index.html"
