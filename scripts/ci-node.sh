#!/usr/bin/env bash
# The .nvmrc Node for CI jobs, installed inside the job container (docs/ci.md "Host state"):
# a pinned nodejs.org release checked against its sha256 and unpacked into the container's
# /usr/local, ahead of the image's own Node on PATH. Replaces actions/setup-node, which on the
# self-hosted runner always installs into the host-mounted tool cache (/__w/_tool).
# Never run on a host: it writes to /usr/local.
set -euo pipefail

NODE_VERSION=22.23.5
NODE_SHA256=cdeb8670a0c81f51b4dc4ac61919f9b1ad917b304bf8221eb939570663d240f8

if [ ! -f /.dockerenv ]; then
  echo "ci-node.sh installs into /usr/local and runs only inside the CI container" >&2
  exit 1
fi
if [ "$(uname -m)" != x86_64 ]; then
  echo "ci-node.sh supports x86_64 only (the runners are linux x64)" >&2
  exit 1
fi
want="$(tr -d '[:space:]v' < .nvmrc)"
case "$NODE_VERSION" in
  "$want" | "$want".*) ;;
  *) echo "ci-node.sh pins Node $NODE_VERSION but .nvmrc asks for $want: bump both" >&2; exit 1 ;;
esac

dir="$(mktemp -d)"
trap 'rm -rf "$dir"' EXIT
name="node-v${NODE_VERSION}-linux-x64"
curl -sSfL "https://nodejs.org/dist/v${NODE_VERSION}/${name}.tar.xz" -o "$dir/node.txz"
echo "${NODE_SHA256}  $dir/node.txz" | sha256sum -c -
tar -xJf "$dir/node.txz" -C /usr/local --strip-components=1 --no-same-owner \
  "${name}/bin" "${name}/lib" "${name}/include" "${name}/share"
hash -r
test "$(command -v node)" = /usr/local/bin/node
test "$(node --version)" = "v${NODE_VERSION}"
echo "node $(node --version) ($(command -v node)), npm $(npm --version)"
