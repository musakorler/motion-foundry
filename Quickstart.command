#!/bin/sh
set -eu
cd "$(dirname "$0")"
# Base install for the welcome page, the two examples and local editing.
if [ -f .motion/base-0.7.0 ] && [ -f node_modules/hyperframes/package.json ]; then
  if [ "${1-}" = --no-start ]; then exit 0; fi
  exec sh Studio.command
fi
sh Install.command --base --no-start
touch .motion/base-0.7.0
if [ "${1-}" = --no-start ]; then exit 0; fi
exec sh Studio.command
