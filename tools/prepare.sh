#!/usr/bin/env bash
# Usage: bash tools/prepare.sh <site address> <version>
# Copies site/ to _site/, fills in the address and adds the version to file names, so visitors never mix old and new files.
set -euo pipefail
url="${1%/}"; ver="$2"; cd "$(dirname "$0")/.."
rm -rf _site; cp -R site _site
perl -pi -e "s#__SITE__#$url#g; s#js/main\.js#js/main.js?v=$ver#" _site/index.html
perl -pi -e "s#(from '\.{1,2}/[\w./-]+\.js)'#\$1?v=$ver'#g; s#fetch\('assets/' \+ f\)#fetch('assets/' + f + '?v=$ver')#" _site/js/*.js
if grep -rq "__SITE__" _site; then echo "address was not filled in" >&2; exit 1; fi
grep -q "main.js?v=$ver" _site/index.html; grep -q "'?v=$ver')" _site/js/city.js
echo "ready: $(du -sh _site | cut -f1) for $url"
