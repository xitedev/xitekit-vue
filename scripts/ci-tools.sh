#!/usr/bin/env bash
# Tools the CI image lacks, installed inside the job container (docs/ci.md
# "Job container"): a pinned ripgrep release checked against its sha256.
# Never run on a host: it writes to /usr/local/bin.
set -euo pipefail

RG_VERSION=14.1.1
RG_SHA256=4cf9f2741e6c465ffdb7c26f38056a59e2a2544b51f7cc128ef28337eeae4d8e

if [ ! -f /.dockerenv ]; then
  echo "ci-tools.sh installs into /usr/local/bin and runs only inside the CI container" >&2
  exit 1
fi
if [ "$(uname -m)" != x86_64 ]; then
  echo "ci-tools.sh supports x86_64 only (the runners are linux x64)" >&2
  exit 1
fi

dir="$(mktemp -d)"
trap 'rm -rf "$dir"' EXIT
name="ripgrep-${RG_VERSION}-x86_64-unknown-linux-musl"
curl -sSfL "https://github.com/BurntSushi/ripgrep/releases/download/${RG_VERSION}/${name}.tar.gz" -o "$dir/rg.tgz"
echo "${RG_SHA256}  $dir/rg.tgz" | sha256sum -c -
tar -xzf "$dir/rg.tgz" -C "$dir" "${name}/rg"
install -m 0755 "$dir/${name}/rg" /usr/local/bin/rg
rg --version | head -1
