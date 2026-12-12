#!/usr/bin/env bash
# Fetch the two prebuilt playback frameworks used by the native app.
# Both are gitignored; CI runs this before generating the Xcode project.
set -euo pipefail
cd "$(dirname "$0")/.."

NUVIO_VERSION="0.1.7"
NUVIO_ZIP_SHA="be47a8726c00b990baecd5a41cfe0ba4cc4065d50cdc56020d44c710ee6f5b87"
VLC_VERSION="3.7.3-319ed2c0-79128878"
VLC_XZ_SHA="0d04059906962ddc9a7bd1ebaa12e1f9ae85eb2466116a97a2f46886dd27a0a9"

verify() {
  echo "$1  $2" | shasum -a 256 -c - >/dev/null || {
    echo "Checksum mismatch for $2" >&2
    rm -f "$2"
    exit 1
  }
}

mkdir -p Vendor/NuvioEngine Vendor/MobileVLCKit

if [ ! -d Vendor/NuvioEngine/NuvioEngine.xcframework ]; then
  echo "Downloading Nuvio Engine $NUVIO_VERSION"
  curl -fL --retry 3 -o /tmp/nuvio-engine.zip \
    "https://github.com/NuvioMedia/nuvio-engine/releases/download/v${NUVIO_VERSION}/nuvio-engine-apple-${NUVIO_VERSION}.zip"
  verify "$NUVIO_ZIP_SHA" /tmp/nuvio-engine.zip
  rm -rf /tmp/nuvio-engine-unpack
  mkdir -p /tmp/nuvio-engine-unpack
  unzip -q /tmp/nuvio-engine.zip -d /tmp/nuvio-engine-unpack
  cp -R "/tmp/nuvio-engine-unpack/nuvio-engine-apple-${NUVIO_VERSION}/NuvioEngine.xcframework" Vendor/NuvioEngine/
  cp "/tmp/nuvio-engine-unpack/nuvio-engine-apple-${NUVIO_VERSION}/"*LICENSE* Vendor/NuvioEngine/ 2>/dev/null || true
  rm -rf /tmp/nuvio-engine.zip /tmp/nuvio-engine-unpack
fi

if [ ! -d Vendor/MobileVLCKit/MobileVLCKit.xcframework ]; then
  echo "Downloading MobileVLCKit $VLC_VERSION (~250 MB)"
  curl -fL --retry 3 -o /tmp/mobilevlc.tar.xz \
    "https://download.videolan.org/pub/cocoapods/prod/MobileVLCKit-${VLC_VERSION}.tar.xz"
  verify "$VLC_XZ_SHA" /tmp/mobilevlc.tar.xz
  rm -rf /tmp/mobilevlc
  mkdir -p /tmp/mobilevlc
  tar -xf /tmp/mobilevlc.tar.xz -C /tmp/mobilevlc
  cp -R /tmp/mobilevlc/MobileVLCKit-binary/MobileVLCKit.xcframework Vendor/MobileVLCKit/
  rm -rf /tmp/mobilevlc.tar.xz /tmp/mobilevlc
fi

echo "Playback frameworks ready."
