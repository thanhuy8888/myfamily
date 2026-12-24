#!/bin/bash
# Dựng ../gia-dinh.apk. Cần: apt install aapt apksigner zipalign dalvik-exchange libandroid-23-java openjdk
# Dùng: KEYSTORE=duong/dan/khoa.jks KEYPASS=matkhau ./build.sh   (khóa ký giữ riêng, KHÔNG để trong repo)
# Sửa app thì tăng versionCode trong AndroidManifest.xml và ký bằng đúng khóa cũ, nếu không máy sẽ không cho cập nhật.
set -euo pipefail
cd "$(dirname "$0")"
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir "$T/c"
javac -nowarn --release 8 -cp "$JAR" -d "$T/c" src/MainActivity.java
dalvik-exchange --dex --min-sdk-version=24 --output="$T/classes.dex" "$T/c"
aapt package -f -M AndroidManifest.xml -S res -I "$JAR" -F "$T/a.apk"
(cd "$T" && aapt add a.apk classes.dex >/dev/null)
zipalign -f -p 4 "$T/a.apk" "$T/b.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYPASS --out ../gia-dinh.apk "$T/b.apk"
rm -f ../gia-dinh.apk.idsig
