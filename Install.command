#!/bin/sh
set -eu
cd "$(dirname "$0")"
# Node is installed under this checkout, with no system-wide PATH change.
case "$(uname -s)" in Darwin) system=darwin; ext=tar.gz;; Linux) system=linux; ext=tar.xz;; *) echo "Use Install.cmd on Windows"; exit 1;; esac
case "$(uname -m)" in arm64|aarch64) arch=arm64;; x86_64) arch=x64;; *) echo "Use Node 24 and the npm steps in README.md"; exit 1;; esac
target="node-v24.24.0-$system-$arch"
file="$target.$ext"
tools="$PWD/.motion/tools.nosync"
mkdir -p "$tools"
export PATH="$tools/$target/bin:$PATH"
if ! node -e 'const [x,y]=process.versions.node.split(".").map(Number);process.exit(x>=24||(x===22&&y>=19)?0:1)' 2>/dev/null || ! command -v npm >/dev/null; then
  tmp=$(mktemp -d "$tools/setup-XXXXXXXX")
  trap 'rm -rf "$tmp"' EXIT
  echo "Installing a private copy of Node.js 24"
  curl -fsSL --retry 2 "https://nodejs.org/dist/v24.24.0/$file" -o "$tmp/$file"
  expected=$(awk -v f="$file" '$2==f {print $1}' scripts/node.sha256)
  if command -v shasum >/dev/null; then hash=$(shasum -a 256 "$tmp/$file"); else hash=$(sha256sum "$tmp/$file"); fi
  [ -n "$expected" ] && [ "$(echo "$hash" | cut -c1-64)" = "$expected" ] || { echo "Invalid Node archive"; exit 1; }
  tar -xf "$tmp/$file" -C "$tmp"
  mv "$tmp/$target" "$tools/$target"
fi
npm ci --no-fund --no-audit
echo 'Full setup includes Blender and separately licensed Remotion. Review https://www.remotion.dev/license for commercial use.'
if [ "$#" = 0 ]; then
  if [ -t 0 ]; then printf 'Install the full toolkit? [Y/n] '; read -r answer || answer=n
    case "$answer" in n|N|no) set -- --base;; *) set -- --full;; esac
  else set -- --full; fi
fi
npm run setup -- "$@"
npm test
echo 'Setup complete. Reopen using Studio.command.'
case " $* " in *" --no-start "*) exit 0;; esac
exec npm start
