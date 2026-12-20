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
newest() {
  npm view "$1" version --json | node -e '
    const semver = (v) => v.split(/[.-]/).slice(0, 3).map(Number)
    const versions = [].concat(JSON.parse(require("fs").readFileSync(0, "utf8") || "[]"))
    versions.sort((a, b) => { const [x, y] = [semver(a), semver(b)]; return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] })
    console.log(versions.at(-1) ?? "")
  '
}
# reka-ui moves with @nuxt/ui: its newest tested version is the one the
# newest in-range @nuxt/ui depends on, never a newer one beside it.
nuxt_range="$(node -p 'require("./package.json").peerDependencies["@nuxt/ui"]')"
nuxt_ui="$(newest "@nuxt/ui@${nuxt_range}")"
[ -n "$nuxt_ui" ] || { echo "no @nuxt/ui version in ${nuxt_range}" >&2; exit 1; }
reka="$(npm view "@nuxt/ui@${nuxt_ui}" dependencies.reka-ui)"
[ -n "$reka" ] || { echo "@nuxt/ui@${nuxt_ui} declares no reka-ui dependency" >&2; exit 1; }
pins=()
while IFS= read -r spec; do
  name="${spec%@*}"
  case "$name" in
    reka-ui) version="$reka" ;;
    @nuxt/ui) version="$nuxt_ui" ;;
    *) version="$(newest "$spec")" ;;
  esac
  [ -n "$version" ] || { echo "no version of $spec" >&2; exit 1; }
  pins+=("$name@$version")
done <<< "$peers"
# The root and the playground workspace pin exact peer versions. An
# `npm install --no-save` leaves those pins behind, so npm keeps the old
# copies beside the new ones (and `npm ls` reports them invalid). Rewrite
# the pins in this scratch copy instead and install from them; a peer no
# manifest lists (reka-ui) goes into the root devDependencies so it is
# installed at the chosen version, not at the one the lockfile holds.
echo "pinning the newest in-range peers: ${pins[*]}"
node -e '
  const fs = require("fs")
  const pins = new Map(process.argv.slice(1).map((pin) => {
    const at = pin.lastIndexOf("@")
    return [pin.slice(0, at), pin.slice(at + 1)]
  }))
  const workspaces = require("./package.json").workspaces ?? []
  if (!Array.isArray(workspaces) || workspaces.some((ws) => /[*?{}[\]!]/.test(ws))) {
    console.error("workspaces must be a plain list of directories")
    process.exit(1)
  }
  const files = ["package.json", ...workspaces.map((ws) => `${ws}/package.json`)]
  const pinned = new Set()
  const manifests = files.map((file) => [file, JSON.parse(fs.readFileSync(file, "utf8"))])
  for (const [, pkg] of manifests) {
    for (const field of ["dependencies", "devDependencies"]) {
      for (const name of Object.keys(pkg[field] ?? {})) {
        if (pins.has(name)) { pkg[field][name] = pins.get(name); pinned.add(name) }
      }
    }
  }
  const root = manifests[0][1]
  for (const [name, version] of pins) {
    if (!pinned.has(name)) root.devDependencies = { ...root.devDependencies, [name]: version }
  }
  for (const [file, pkg] of manifests) fs.writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n")
' "${pins[@]}"
npm install --no-audit --no-fund

# reka-ui must stay the one copy @nuxt/ui depends on: a second copy would
# split its injection contexts (the table's TooltipProvider). Inertia's
# core must be the one @inertiajs/vue3 uses (the renderer's visit interceptor).
for name in reka-ui @inertiajs/core vue; do
  if ! tree="$(npm ls --all --json "$name")"; then
    npm ls --all "$name" >&2 || true
    echo "npm ls reports a broken tree for $name" >&2
    exit 1
  fi
  versions="$(node -e '
    const name = process.argv[1]
    const seen = new Set()
    const walk = (deps) => { for (const [key, dep] of Object.entries(deps ?? {})) { if (key === name && dep.version) seen.add(dep.version); walk(dep.dependencies) } }
    walk(JSON.parse(require("fs").readFileSync(0, "utf8")).dependencies)
    console.log([...seen].join(" "))
  ' "$name" <<< "$tree")"
  echo "$name: $versions"
  if [ "$(wc -w <<< "$versions")" -ne 1 ]; then
    echo "$name resolves to more than one version ($versions)" >&2
    exit 1
  fi
  if [ "$name" = reka-ui ] && [ "$versions" != "$reka" ]; then
    echo "reka-ui resolves to $versions, not $reka (the version @nuxt/ui@${nuxt_ui} depends on)" >&2
    exit 1
  fi
done
installed_nuxt="$(node -p 'JSON.parse(require("fs").readFileSync("node_modules/@nuxt/ui/package.json", "utf8")).version')"
[ "$installed_nuxt" = "$nuxt_ui" ] || { echo "@nuxt/ui is $installed_nuxt, not $nuxt_ui" >&2; exit 1; }

npm run typecheck
npx vitest run
npm run build
npm run check:licenses
if [ "${1:-}" = "--e2e" ]; then
  npx playwright install chromium
  CI=true npm run e2e
fi
echo "peer range check passed (newest in range)"
