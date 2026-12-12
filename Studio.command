#!/bin/sh
set -eu
cd "$(dirname "$0")"
for d in "$PWD"/.motion/tools.nosync/node-v*/bin; do
 if [ -x "$d/node" ]; then export PATH="$d:$PATH"; break; fi
done
if [ ! -f node_modules/hyperframes/package.json ]; then exec sh Install.command; fi
exec node src/cli.js studio
