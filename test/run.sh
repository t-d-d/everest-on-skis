#!/bin/sh
# test/run.sh out.png "js"   env: W, H (viewport), T (timeout, s), THREE_JS (local three.module.js, if the CDN is out of reach)
out=$(realpath -m "$1"); cd "$(dirname "$0")"; export NODE_PATH=${NODE_PATH:-$(npm root -g)}
timeout "${T:-110}" node shot.js "$out" "$(cat helpers.txt)$2" "${W:-960}" "${H:-540}" | grep -v -e Driver -e ERR_FAILED
