#!/bin/bash
# J.C. Lyrics — instalador para Mac.
# Crea la app «J.C. Lyrics» en esta misma Mac (así macOS la deja abrir sin problemas),
# la pone en Aplicaciones y la abre. Se puede volver a correr cuando quieras.

DIR="$(cd "$(dirname "$0")" && pwd)"
APP_NOMBRE="J.C. Lyrics"
echo ""
echo "  J.C. Lyrics — instalando"
echo "  Carpeta: $DIR"
echo ""

pausa() { echo ""; read -n 1 -s -r -p "  Presiona cualquier tecla para cerrar…"; echo ""; }

if [ ! -f "$DIR/server.js" ]; then
  echo "  ✗ No encuentro server.js en esta carpeta. Corre este instalador desde la carpeta JC-Lyrics."; pausa; exit 1
fi
case "$DIR" in
  */AppTranslocation/*|/private/var/folders/*)
    echo "  ✗ macOS abrió la carpeta en un lugar temporal."
    echo "    Mueve la carpeta JC-Lyrics a Documentos y vuelve a abrir este instalador."; pausa; exit 1;;
esac

# 1) Node.js
NODE="$(command -v node 2>/dev/null)"
if [ -z "$NODE" ]; then
  for n in /opt/homebrew/bin/node /usr/local/bin/node "$HOME/.nvm/versions/node"/*/bin/node; do [ -x "$n" ] && NODE="$n" && break; done
fi
if [ -z "$NODE" ]; then
  echo "  ✗ Falta Node.js. Se abrirá nodejs.org: descarga la versión LTS para macOS, instálala y vuelve a correr este instalador."
  open "https://nodejs.org"; pausa; exit 1
fi
echo "  ✓ Node.js $("$NODE" -v)  ($NODE)"

# 2) Quitar el bloqueo de «archivo descargado de internet» a toda la carpeta
xattr -dr com.apple.quarantine "$DIR" 2>/dev/null
chmod +x "$DIR"/*.command "$DIR"/*.sh 2>/dev/null
echo "  ✓ Permisos listos"

# 3) Crear la app con AppleScript (se compila aquí mismo, por eso macOS la acepta)
rm -rf "$DIR/J.C. Lyrics.app"   # la versión vieja que no abría
mkdir -p "$HOME/Applications"
APP="$HOME/Applications/$APP_NOMBRE.app"
TMP="$(mktemp -d)"
esc() { printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'; }
cat > "$TMP/jc.applescript" <<EOF
on run
	set carpeta to "$(esc "$DIR")"
	set nodo to "$(esc "$NODE")"
	try
		do shell script "test -f " & quoted form of (carpeta & "/server.js")
	on error
		display dialog "No encuentro la carpeta de J.C. Lyrics en:" & return & carpeta & return & return & "Si la moviste, abre la carpeta y vuelve a correr «Instalar en Mac»." buttons {"OK"} default button 1 with title "J.C. Lyrics" with icon caution
		return
	end try
	try
		do shell script "cd " & quoted form of carpeta & " && nohup " & quoted form of nodo & " server.js --app > /tmp/jc-lyrics.log 2>&1 &"
	on error e
		display dialog "No pude abrir J.C. Lyrics:" & return & e buttons {"OK"} default button 1 with title "J.C. Lyrics" with icon caution
	end try
end run
EOF
rm -rf "$APP"
if ! osacompile -o "$APP" "$TMP/jc.applescript"; then
  echo "  ✗ No pude crear la app. Puedes abrir J.C. Lyrics con «Iniciar con Terminal (Mac).command»."; pausa; exit 1
fi
cp "$DIR/public/img/icono.icns" "$APP/Contents/Resources/applet.icns" 2>/dev/null
/usr/libexec/PlistBuddy -c "Set :CFBundleName $APP_NOMBRE" "$APP/Contents/Info.plist" 2>/dev/null
/usr/libexec/PlistBuddy -c "Add :CFBundleIdentifier string gt.lrpeten.jclyrics" "$APP/Contents/Info.plist" 2>/dev/null || \
  /usr/libexec/PlistBuddy -c "Set :CFBundleIdentifier gt.lrpeten.jclyrics" "$APP/Contents/Info.plist" 2>/dev/null
codesign --force --deep -s - "$APP" >/dev/null 2>&1
touch "$APP"
# Acceso directo dentro de la carpeta también
rm -f "$DIR/$APP_NOMBRE"; ln -s "$APP" "$DIR/$APP_NOMBRE"
echo "  ✓ App creada en Aplicaciones (también la encuentras en Launchpad y Spotlight)"

# 4) Abrirla y comprobar que funciona
echo "  … Abriendo J.C. Lyrics"
open "$APP"
for i in $(seq 1 20); do
  sleep 1
  if curl -s -o /dev/null "http://localhost:4000/api/inicio"; then
    echo "  ✓ ¡Funciona! Se abrió la ventana del panel."
    echo "    Si no ves la ventana, abre Safari o Chrome en:  http://localhost:4000"
    echo ""
    echo "  Tip: con la app abierta, clic derecho en su ícono del Dock → Opciones → Mantener en el Dock."
    pausa; exit 0
  fi
done
echo "  ✗ La app no respondió. Esto dice el registro:"
echo "  ------------------------------------------------"
tail -n 25 /tmp/jc-lyrics.log 2>/dev/null | sed 's/^/    /'
echo "  ------------------------------------------------"
echo "  Toma una captura de esta ventana y mándasela a Claude."
pausa; exit 1
