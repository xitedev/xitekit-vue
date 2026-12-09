#!/usr/bin/env bash
# Every check CI runs, in the same order, without GitHub (docs/ci.md).
#
#   bash scripts/check-all.sh             everything: tools, ci, e2e, gitleaks
#   bash scripts/check-all.sh --no-e2e    everything but the browser tests
#   bash scripts/check-all.sh --tools     only check the tools CI needs (in the job container)
#   bash scripts/check-all.sh --gitleaks  only the secret scan (downloads a pinned gitleaks)
#   bash scripts/check-all.sh --trailers  no AI or co-author trailers in BASE..HEAD (default origin/main..HEAD)
#
# gitleaks: GITLEAKS_BIN, or gitleaks $GITLEAKS_VERSION on PATH, else the
# pinned linux x64 release is downloaded and checked against its sha256.
set -euo pipefail
cd "$(dirname "$0")/.."

GITLEAKS_VERSION=8.28.0
GITLEAKS_SHA256=a65b5253807a68ac0cafa4414031fd740aeb55f54fb7e55f386acb52e6a840eb

step() { printf '\n== %s\n' "$*"; }

tools() {
  local missing=0
  for tool in node npm git rg curl tar sha256sum; do
    if ! command -v "$tool" >/dev/null 2>&1; then
      echo "tool $tool missing (see docs/ci.md, Job container)" >&2
      missing=1
    fi
  done
  local want major
  want="$(tr -d '[:space:]' < .nvmrc)"
  major="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
  if [ "$major" -lt "$want" ]; then
    echo "node $want or later expected, found $major (see .nvmrc, package.json engines)" >&2
    missing=1
  fi
  return "$missing"
}

gitleaks_scan() {
  local bin="${GITLEAKS_BIN:-}"
  if [ -z "$bin" ] && command -v gitleaks >/dev/null 2>&1 && [ "$(gitleaks version 2>/dev/null)" = "$GITLEAKS_VERSION" ]; then
    bin="$(command -v gitleaks)"
  fi
  if [ -z "$bin" ]; then
    local dir archive
    dir="$(mktemp -d)"
    trap 'rm -rf "$dir"' RETURN
    archive="gitleaks_${GITLEAKS_VERSION}_linux_x64.tar.gz"
    curl -sSfL "https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/${archive}" -o "$dir/gitleaks.tgz"
    echo "${GITLEAKS_SHA256}  $dir/gitleaks.tgz" | sha256sum -c -
    tar -xzf "$dir/gitleaks.tgz" -C "$dir" gitleaks
    bin="$dir/gitleaks"
  fi
  "$bin" detect --source . --verbose --redact --exit-code 1
}

trailers() {
  local base="${BASE:-origin/main}" head="${HEAD:-HEAD}"
  git rev-parse --verify -q "${base}^{commit}" >/dev/null || { echo "BASE ${base} is not a commit" >&2; return 1; }
  git rev-parse --verify -q "${head}^{commit}" >/dev/null || { echo "HEAD ${head} is not a commit" >&2; return 1; }
  local bad=0 commit
  for commit in $(git rev-list "${base}..${head}"); do
    if git log -1 --format=%B "$commit" | grep -qiE '^[[:space:]]*(co-authored-by|made-with|generated-with|generated-by|claude-session)[[:space:]]*:|generated with \[?claude'; then
      echo "commit $commit carries an AI or co-author trailer, not allowed in this repo" >&2
      bad=1
    fi
  done
  return "$bad"
}

ci() {
  step install; npm ci
  step lint; npm run lint
  step check:spec; npm run check:spec
  step typecheck; npm run typecheck
  step test; npm test
  step build; npm run build
  step 'build playground'; npm run build -w @xitedev/xitekit-playground-vue-mock
  step 'typecheck playground'; npm run typecheck:playground
  step check:licenses; npm run check:licenses
  step check:scrub; npm run check:scrub
  step check:agents; npm run check:agents
  step check:pack; npm run check:pack
  step check:ci-image; npm run check:ci-image
}

e2e() {
  step 'e2e (chromium)'
  # The CI image already carries the browsers (PLAYWRIGHT_BROWSERS_PATH).
  if [ "${PLAYWRIGHT_BROWSERS_PATH:-}" != /ms-playwright ]; then
    npx playwright install chromium
  fi
  CI=true npm run e2e
}

case "${1:-}" in
  --tools) tools ;;
  --gitleaks) gitleaks_scan ;;
  --trailers) trailers ;;
  --no-e2e) tools; ci; step gitleaks; gitleaks_scan; step trailers; trailers ;;
  '') tools; ci; e2e; step gitleaks; gitleaks_scan; step trailers; trailers ;;
  *) echo "unknown option $1" >&2; exit 2 ;;
esac
