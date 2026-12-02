#!/usr/bin/env bash
# Run on AWS Ubuntu (e.g. Lightsail) once to enable Word/Excel/PPT → PDF on the server.
set -euo pipefail

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Run with: sudo bash backend/scripts/install-libreoffice-ubuntu.sh"
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y libreoffice-writer libreoffice-calc libreoffice-impress \
  fonts-noto fonts-noto-cjk

echo "LibreOffice installed. Restart the Velora API (pm2/systemd) and try Word → PDF again."
soffice --headless --version || true