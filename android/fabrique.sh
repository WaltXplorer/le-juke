#!/bin/bash
# Fabrique Le-Juke.apk. Il faut : Java 17+ (JDK), curl, unzip, openssl.
# La clé de signature (cle.jks + cle.pass) n'est jamais envoyée sur GitHub.
# Garde-la : sans elle, une nouvelle version ne peut pas remplacer l'ancienne sur la tablette.
set -euo pipefail; cd "$(dirname "$0")"; unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS || true
mkdir -p outils; G=https://github.com
prend(){ [ -f "outils/$1" ] || curl -fsSL -o "outils/$1" "$2"; echo "$3  outils/$1" | sha256sum -c --quiet; }
prend apktool.jar $G/iBotPeaches/Apktool/releases/download/v2.11.1/apktool_2.11.1.jar 56d59c524fc764263ba8d345754d8daf55b1887818b15cd3b594f555d249e2db
prend signer.jar $G/patrickfav/uber-apk-signer/releases/download/v1.3.0/uber-apk-signer-1.3.0.jar e1299fd6fcf4da527dd53735b56127e8ea922a321128123b9c32d619bba1d835
prend d2j.zip $G/pxb1988/dex2jar/releases/download/v2.4/dex-tools-v2.4.zip ee7c45eb3c1d2474a6145d8d447e651a736a22d9664b6d3d3be5a5a817dda23a
unzip -joq outils/d2j.zip '*/lib/dx-30.0.2.jar' -d outils
(cd ../web && python3 assemble.py)
rm -rf out; mkdir -p out/stubs out/classes; cp -r projet out/projet; mkdir -p out/projet/assets/www; cp -r ../web/index.html ../web/f out/projet/assets/www/
javac -nowarn -Xlint:-options --release 8 -d out/stubs $(find stubs -name '*.java')
javac -nowarn -Xlint:-options --release 8 -cp out/stubs -d out/classes $(find src -name '*.java')
java -cp outils/dx-30.0.2.jar com.android.dx.command.Main --dex --min-sdk-version=26 --output=out/projet/classes.dex out/classes
java -jar outils/apktool.jar -q b out/projet -o out/brut.apk
if [ ! -f cle.jks ]; then openssl rand -hex 16 > cle.pass; keytool -genkeypair -keystore cle.jks -storepass "$(cat cle.pass)" -alias lejuke -keyalg RSA -keysize 2048 -validity 12000 -dname "CN=Le Juke" 2>/dev/null; fi
P="$(cat cle.pass)"; java -jar outils/signer.jar -a out/brut.apk --ks cle.jks --ksAlias lejuke --ksPass "$P" --ksKeyPass "$P" -o out/signe | grep -E 'verified|ERROR'
python3 controle.py out/signe/*.apk
cp out/signe/*.apk Le-Juke.apk; cp Le-Juke.apk ../Le-Juke.apk; echo "Prêt : android/Le-Juke.apk"
