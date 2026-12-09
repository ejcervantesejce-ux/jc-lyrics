#!/bin/bash
# Abre J.C. Lyrics mostrando la Terminal (útil si algo falla: aquí se ven los mensajes)
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then echo "Falta instalar Node.js: https://nodejs.org (versión LTS)"; read -n 1; exit 1; fi
node server.js --app
