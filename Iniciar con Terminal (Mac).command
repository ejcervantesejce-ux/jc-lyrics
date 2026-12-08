#!/bin/bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null; then echo "Falta instalar Node.js: https://nodejs.org"; read; exit 1; fi
node server.js
