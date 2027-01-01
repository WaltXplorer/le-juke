#!/bin/sh
# Construit l'extension. Demande : npm i @elgato/cli @resvg/resvg-wasm esbuild (dossier donné par $OUTILS).
set -e; cd "$(dirname "$0")"; O=${OUTILS:-/tmp/sd}; P=fr.unclaim.lejuke.sdPlugin
NODE_PATH=$O/node_modules $O/node_modules/.bin/esbuild src/plugin.js --bundle --platform=node --format=esm --target=node24 --outfile=$P/bin/plugin.js --log-level=warning
echo '{"type":"module"}' > $P/bin/package.json
$O/node_modules/.bin/streamdeck validate $P --no-update-check
mkdir -p ../pc/page; $O/node_modules/.bin/streamdeck pack $P --output /tmp/sdpack --force --no-update-check >/dev/null
cp /tmp/sdpack/fr.unclaim.lejuke.streamDeckPlugin ../pc/page/le-juke.streamDeckPlugin; cp /tmp/sdpack/fr.unclaim.lejuke.streamDeckPlugin ../Le-Juke-StreamDeck.streamDeckPlugin; ls -la ../Le-Juke-StreamDeck.streamDeckPlugin
