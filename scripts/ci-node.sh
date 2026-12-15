#!/usr/bin/env bash
# The .nvmrc Node for CI jobs, installed inside the job container (docs/ci.md "Host state"):
# a pinned nodejs.org release (.tar.gz: the image has no xz) checked against its sha256 and unpacked into the container's
# /usr/local, ahead of the image's own Node on PATH. Replaces actions/setup-node, which on the
# self-hosted runner always installs into the host-mounted tool cache (/__w/_tool).
# Never run on a host: it writes to /usr/local.
set -euo pipefail

NODE_VERSION=22.23.5
NODE_SHA256=c54118104acc524633b5abe106bbf44a53126ec8b4e5fa105cb92b5d7de8a1a1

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
curl -sSfL "https://nodejs.org/dist/v${NODE_VERSION}/${name}.tar.gz" -o "$dir/node.tgz"
echo "${NODE_SHA256}  $dir/node.tgz" | sha256sum -c -
tar -xzf "$dir/node.tgz" -C /usr/local --strip-components=1 --no-same-owner \
  "${name}/bin" "${name}/lib" "${name}/include" "${name}/share"
hash -r
test "$(command -v node)" = /usr/local/bin/node
test "$(node --version)" = "v${NODE_VERSION}"
echo "node $(node --version) ($(command -v node)), npm $(npm --version)"
