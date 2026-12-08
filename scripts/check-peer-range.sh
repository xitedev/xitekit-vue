#!/usr/bin/env bash
# Tests the newest peer versions inside the declared ^ranges (docs/ci.md).
# The lockfile pins the minimum of each range, which every normal run tests;
# this script copies the tracked files to a scratch directory, installs the
# newest in-range peers there, checks that Inertia and reka-ui resolve to one
# copy each, and runs typecheck, vitest, the library build and the licence
# check. Nothing in this checkout changes. Run it before a release and when a
# peer publishes a new version.
#
#   bash scripts/check-peer-range.sh          typecheck, vitest, build, licences
#   bash scripts/check-peer-range.sh --e2e    also the Playwright suite
set -euo pipefail
case "${1:-}" in
  ''|--e2e) ;;
  *) echo "unknown option $1" >&2; exit 2 ;;
esac
cd "$(dirname "$0")/.."

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
git checkout-index -a --prefix="$work/"
cd "$work"

npm ci --no-audit --no-fund
peers="$(node -e '
  const peers = require("./package.json").peerDependencies
  for (const [name, range] of Object.entries(peers)) console.log(`${name}@${range}`)
')"
[ -n "$peers" ] || { echo "no peers read from package.json" >&2; exit 1; }
# reka-ui moves with @nuxt/ui: its newest tested version is the one the
# newest in-range @nuxt/ui depends on, never a newer one beside it.
nuxt_range="$(node -p 'require("./package.json").peerDependencies["@nuxt/ui"]')"
nuxt_ui="$(npm view "@nuxt/ui@${nuxt_range}" version --json | node -e '
  const semver = (v) => v.split(/[.-]/).slice(0, 3).map(Number)
  const versions = [].concat(JSON.parse(require("fs").readFileSync(0, "utf8") || "[]"))
  versions.sort((a, b) => { const [x, y] = [semver(a), semver(b)]; return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] })
  console.log(versions.at(-1) ?? "")
')"
[ -n "$nuxt_ui" ] || { echo "no @nuxt/ui version in ${nuxt_range}" >&2; exit 1; }
reka="$(npm view "@nuxt/ui@${nuxt_ui}" dependencies.reka-ui)"
[ -n "$reka" ] || { echo "@nuxt/ui@${nuxt_ui} declares no reka-ui dependency" >&2; exit 1; }
specs=()
# shellcheck disable=SC2086 # one spec per line, no spaces inside
for spec in ${peers}; do
  case "$spec" in reka-ui@*|@nuxt/ui@*) ;; *) specs+=("$spec") ;; esac
done
set -- "${specs[@]}" "@nuxt/ui@${nuxt_ui}" "reka-ui@${reka}"
echo "installing the newest in-range peers: $*"
npm install --no-audit --no-fund --no-save "$@"

# reka-ui must stay the one copy @nuxt/ui depends on: a second copy would
# split its injection contexts (the table's TooltipProvider). Inertia's
# core must be the one @inertiajs/vue3 uses (the renderer's visit interceptor).
for name in reka-ui @inertiajs/core vue; do
  versions="$(npm ls --all --json "$name" 2>/dev/null | node -e '
    const name = process.argv[1]
    const seen = new Set()
    const walk = (deps) => { for (const [key, dep] of Object.entries(deps ?? {})) { if (key === name && dep.version) seen.add(dep.version); walk(dep.dependencies) } }
    walk(JSON.parse(require("fs").readFileSync(0, "utf8")).dependencies)
    console.log([...seen].join(" "))
  ' "$name")"
  echo "$name: $versions"
  if [ "$(wc -w <<< "$versions")" -ne 1 ]; then
    echo "$name resolves to more than one version ($versions)" >&2
    exit 1
  fi
done

npm run typecheck
npx vitest run
npm run build
npm run check:licenses
if [ "${1:-}" = "--e2e" ]; then
  npx playwright install chromium
  CI=true npm run e2e
fi
echo "peer range check passed (newest in range)"
