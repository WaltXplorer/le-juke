#!/bin/sh
# Construit l'installeur Windows depuis Linux. Demande Go, et NSIS (dossier donné par $NSIS).
set -e; cd "$(dirname "$0")"; V=$(python3 -c "import json;print(json.load(open('../version.json'))['v'])")
mkdir -p page/f /tmp/pcout; cp ../web/index.html page/; cp ../web/f/*.woff2 page/f/; cp ../Le-Juke-StreamDeck.streamDeckPlugin page/le-juke.streamDeckPlugin
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w -H windowsgui -X main.version=$V" -o /tmp/pcout/LeJuke.exe .
NSISDIR=$NSIS $NSIS/linux/makensis -V2 -INPUTCHARSET UTF8 -DVERSION=$V -DEXE=/tmp/pcout/LeJuke.exe -DSORTIE="$(pwd)/../Le-Juke-PC.exe" installeur.nsi
ls -la ../Le-Juke-PC.exe
