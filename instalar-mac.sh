#!/bin/bash
# J.C. Lyrics — instalador para Mac.
# Crea la app «J.C. Lyrics» en esta misma Mac (así macOS la deja abrir sin problemas),
# la pone en Aplicaciones y la abre. Se puede volver a correr cuando quieras.
# La app se queda en el Dock con el logo mientras está abierta: clic en el ícono = mostrar la ventana.

DIR="$(cd "$(dirname "$0")" && pwd)"
APP_NOMBRE="J.C. Lyrics"
SILENCIOSO=0; [ "$1" = "--silencioso" ] && SILENCIOSO=1   # lo usa la app para renovarse sola después de una actualización

pausa() { [ $SILENCIOSO = 1 ] && return; echo ""; read -n 1 -s -r -p "  Presiona cualquier tecla para cerrar…"; echo ""; }
decir() { [ $SILENCIOSO = 1 ] || echo "$@"; }

decir ""
decir "  J.C. Lyrics — instalando"
decir "  Carpeta: $DIR"
decir ""

if [ ! -f "$DIR/server.js" ]; then
  decir "  ✗ No encuentro server.js en esta carpeta. Corre este instalador desde la carpeta JC-Lyrics."; pausa; exit 1
fi
case "$DIR" in
  */AppTranslocation/*|/private/var/folders/*)
    decir "  ✗ macOS abrió la carpeta en un lugar temporal."
    decir "    Mueve la carpeta JC-Lyrics a Documentos y vuelve a abrir este instalador."; pausa; exit 1;;
esac

# 1) Node.js
NODE="$(command -v node 2>/dev/null)"
if [ -z "$NODE" ]; then
  for n in /opt/homebrew/bin/node /usr/local/bin/node "$HOME/.nvm/versions/node"/*/bin/node; do [ -x "$n" ] && NODE="$n" && break; done
fi
if [ -z "$NODE" ]; then
  decir "  ✗ Falta Node.js. Se abrirá nodejs.org: descarga la versión LTS para macOS, instálala y vuelve a correr este instalador."
  [ $SILENCIOSO = 1 ] || open "https://nodejs.org"; pausa; exit 1
fi
decir "  ✓ Node.js $("$NODE" -v)  ($NODE)"

# 2) Quitar el bloqueo de «archivo descargado de internet» a toda la carpeta
xattr -dr com.apple.quarantine "$DIR" 2>/dev/null
chmod +x "$DIR"/*.command "$DIR"/*.sh 2>/dev/null
decir "  ✓ Permisos listos"

# 3) Crear la app con AppleScript (se compila aquí mismo, por eso macOS la acepta)
rm -rf "$DIR/J.C. Lyrics.app"   # la versión vieja que no abría
mkdir -p "$HOME/Applications"
APP="$HOME/Applications/$APP_NOMBRE.app"
TMP="$(mktemp -d)"
esc() { printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'; }
CARPETA_AS="$(esc "$DIR")"
NODO_AS="$(esc "$NODE")"
cat > "$TMP/jc.applescript" <<FIN_APPLESCRIPT
-- J.C. Lyrics: arranca la app, abre su ventana y se queda en el Dock con el logo.
-- Clic en el ícono del Dock = volver a mostrar la ventana. Salir = apagar la app.
property carpeta : "$CARPETA_AS"
property nodo : "$NODO_AS"
property puerto : "4000"
property seguirEncendida : false
property fallos : 0

on run
	iniciar()
end run

-- Enlaces jclyrics:// (la ventana de la app los usa para encender J.C. Lyrics si estaba apagada)
on open location direccionURL
	iniciar()
end open location

on reopen
	if funcionando() then
		abrirVentana()
	else
		iniciar()
	end if
end reopen

on iniciar()
	try
		do shell script "test -f " & quoted form of (carpeta & "/server.js")
	on error
		display dialog "No encuentro la carpeta de J.C. Lyrics en:" & return & carpeta & return & return & "Si la moviste, abre la carpeta y vuelve a correr el instalador." buttons {"OK"} default button 1 with title "J.C. Lyrics" with icon caution
		quit
		return
	end try
	if not funcionando() then
		do shell script "cd " & quoted form of carpeta & " && nohup " & quoted form of nodo & " server.js --no-abrir > /tmp/jc-lyrics.log 2>&1 &"
		repeat 80 times
			delay 0.25
			if funcionando() then exit repeat
		end repeat
	end if
	if funcionando() then
		abrirVentana()
	else
		display dialog "J.C. Lyrics no pudo arrancar." & return & "Abre «Iniciar con Terminal (Mac)» en la carpeta para ver el error." buttons {"OK"} default button 1 with title "J.C. Lyrics" with icon caution
		quit
	end if
end iniciar

on funcionando()
	try
		do shell script "curl -s -o /dev/null --max-time 4 http://localhost:" & puerto & "/api/ping"
		return true
	on error
		return false
	end try
end funcionando

on abrirVentana()
	set direccion to "http://localhost:" & puerto
	-- Si J.C. Lyrics está instalada como app de Chrome (con su propio ícono), se abre esa y este lanzador se retira del Dock
	set appWeb to ""
	try
		set appWeb to do shell script "ls -d ~/Applications/'Chrome Apps.localized'/'J.C. Lyrics'*.app ~/Applications/'Edge Apps.localized'/'J.C. Lyrics'*.app 2>/dev/null | head -1"
	end try
	if appWeb is not "" then
		do shell script "open " & quoted form of appWeb
		set seguirEncendida to true
		quit
		return
	end if
	repeat with nav in {"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"}
		try
			do shell script "test -x " & quoted form of (nav as text)
			do shell script "nohup " & quoted form of (nav as text) & " --app=" & direccion & " --window-size=1600,900 --autoplay-policy=no-user-gesture-required > /dev/null 2>&1 &"
			return
		end try
	end repeat
	open location direccion
end abrirVentana

on idle
	if seguirEncendida then return 60
	-- Si cerraste la app desde el botón «Cerrar» del panel, el ícono también se va.
	-- Se espera a que falle varias veces seguidas (la computadora pudo estar ocupada un momento)
	-- y en ese caso NO se manda a apagar nada.
	if funcionando() then
		set fallos to 0
	else
		set fallos to fallos + 1
		if fallos > 3 then
			set seguirEncendida to true
			quit
		end if
	end if
	return 10
end idle

on quit
	if seguirEncendida then
		continue quit
		return
	end if
	try
		do shell script "curl -s -X POST --max-time 2 http://localhost:" & puerto & "/api/apagar > /dev/null"
	end try
	continue quit
end quit
FIN_APPLESCRIPT
# Si el lanzador anterior está abierto, se cierra sin apagar J.C. Lyrics (las versiones viejas a veces la apagaban solas)
pkill -f "$APP/Contents/MacOS/applet" 2>/dev/null
sleep 0.5
rm -rf "$APP"
if ! osacompile -s -o "$APP" "$TMP/jc.applescript"; then
  decir "  ✗ No pude crear la app. Puedes abrir J.C. Lyrics con «Iniciar con Terminal (Mac).command»."; pausa; exit 1
fi
cp "$DIR/public/img/icono.icns" "$APP/Contents/Resources/applet.icns" 2>/dev/null
/usr/libexec/PlistBuddy -c "Set :CFBundleName $APP_NOMBRE" "$APP/Contents/Info.plist" 2>/dev/null
/usr/libexec/PlistBuddy -c "Add :CFBundleIdentifier string gt.lrpeten.jclyrics" "$APP/Contents/Info.plist" 2>/dev/null || \
  /usr/libexec/PlistBuddy -c "Set :CFBundleIdentifier gt.lrpeten.jclyrics" "$APP/Contents/Info.plist" 2>/dev/null
# Enlaces jclyrics:// abren este lanzador
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes array" "$APP/Contents/Info.plist" 2>/dev/null
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0 dict" "$APP/Contents/Info.plist" 2>/dev/null
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0:CFBundleURLName string gt.lrpeten.jclyrics" "$APP/Contents/Info.plist" 2>/dev/null
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes array" "$APP/Contents/Info.plist" 2>/dev/null
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes:0 string jclyrics" "$APP/Contents/Info.plist" 2>/dev/null
echo "4" > "$APP/Contents/Resources/jc-lanzador"   # versión del lanzador (la app la renueva sola si cambia)
codesign --force --deep -s - "$APP" >/dev/null 2>&1
touch "$APP"
# Acceso directo dentro de la carpeta también
rm -f "$DIR/$APP_NOMBRE"; ln -s "$APP" "$DIR/$APP_NOMBRE"
decir "  ✓ App creada en Aplicaciones (también la encuentras en Launchpad y Spotlight)"
[ $SILENCIOSO = 1 ] && exit 0

# 4) Abrirla y comprobar que funciona
echo "  … Abriendo J.C. Lyrics"
open "$APP"
for i in $(seq 1 25); do
  sleep 1
  if curl -s -o /dev/null "http://localhost:4000/api/panel-estado"; then
    echo "  ✓ ¡Funciona! Se abrió la ventana del panel."
    echo "    Si no ves la ventana, abre Safari o Chrome en:  http://localhost:4000"
    echo ""
    echo "  Tip: con la app abierta, clic derecho en su ícono del Dock → Opciones → Mantener en el Dock."
    echo "       Si cierras la ventana, toca el ícono del Dock y vuelve a aparecer."
    pausa; exit 0
  fi
done
echo "  ✗ La app no respondió. Esto dice el registro:"
echo "  ------------------------------------------------"
tail -n 25 /tmp/jc-lyrics.log 2>/dev/null | sed 's/^/    /'
echo "  ------------------------------------------------"
echo "  Toma una captura de esta ventana y mándasela a Claude."
pausa; exit 1
