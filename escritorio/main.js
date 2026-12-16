/* J.C. Lyrics como programa de escritorio (Electron).
   Arranca el mismo servidor de siempre dentro del programa y muestra el panel en su propia ventana.
   Las salidas (proyector, TV) se abren a pantalla completa en la pantalla elegida, sin clic. */
const { app, BrowserWindow, screen, shell, Menu, session, dialog, desktopCapturer } = require('electron');
const path = require('path');
const http = require('http');

// Videos con sonido sin tener que hacer clic primero
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// La vista en vivo (vista.localhost) corre en su propio proceso: sus animaciones no frenan lo que escribes en el panel
app.commandLine.appendSwitch('site-per-process');

// Una sola copia del programa abierta
if (!app.requestSingleInstanceLock()) { app.quit(); return; }

let ventana = null, puerto = Number(process.env.PUERTO) || 4000;
const salidas = new Map();   // nombre de la ventana → BrowserWindow

// Los datos (canciones, Biblias, ajustes…) van en la carpeta del usuario, para que las actualizaciones no los toquen
process.env.JC_DATOS = path.join(app.getPath('userData'), 'datos');
process.argv.push('--no-abrir');

// ------------------------------------------------ actualizaciones (instalador desde GitHub)
let actualizador = null;
function cargarActualizador() {
  if (actualizador !== null) return actualizador;
  try { actualizador = require('electron-updater').autoUpdater; actualizador.autoDownload = true; actualizador.autoInstallOnAppQuit = true; }
  catch { actualizador = false; }
  return actualizador;
}

// Pantalla del teléfono: la ventana (o pantalla) que se eligió en el panel para mostrar en el proyector
let capturaElegida = '';
const transmision = require('./transmision');
global.jcElectron = {
  // Transmitir en vivo (TikTok, Facebook, YouTube) sin OBS
  transmision: {
    estado: () => transmision.estado(),
    dispositivos: () => transmision.dispositivos(),
    iniciar: c => transmision.iniciar(c, puerto),
    detener: id => transmision.detener(id),
    vista: id => transmision.vistaJPEG(id),
  },
  listo(p) { puerto = p; if (!ventana) crearVentana(); },
  // Ventanas abiertas en la computadora (con miniatura) para elegir la del teléfono
  async ventanas() {
    const fuentes = await desktopCapturer.getSources({ types: ['window', 'screen'], thumbnailSize: { width: 320, height: 180 }, fetchWindowIcons: false });
    return fuentes
      .filter(f => !/^J\.C\. Lyrics/i.test(f.name))
      .map(f => ({ id: f.id, nombre: f.name || 'Pantalla', pantalla: f.id.startsWith('screen:'), img: f.thumbnail && !f.thumbnail.isEmpty() ? f.thumbnail.toDataURL() : '' }));
  },
  elegirCaptura(id) { capturaElegida = String(id || ''); return { ok: true }; },
  // El panel pide abrir una salida (proyector) directamente, sin depender de las ventanas emergentes
  proyectar(url, nombre, punto) {
    const u = new URL(url);
    if (!/^(localhost|127\.0\.0\.1|.*\.localhost)$/.test(u.hostname) || !u.pathname.startsWith('/salida/')) throw new Error('Dirección no válida');
    abrirSalida(url, nombre, punto);
    return { ok: true };
  },
  errorServidor(e) {
    if (e.code === 'EADDRINUSE') {
      dialog.showErrorBox('J.C. Lyrics', `El puerto ${puerto} ya lo está usando otro programa (¿J.C. Lyrics abierta con el método anterior?). Ciérralo y vuelve a abrir.`);
    } else dialog.showErrorBox('J.C. Lyrics', String(e && e.message || e));
    app.quit();
  },
  async actualizar() {
    const au = cargarActualizador();
    if (!au) return { instalada: false, electron: true, mensaje: 'Este programa no puede actualizarse solo. Descarga la versión nueva desde la página de J.C. Lyrics.' };
    if (process.platform === 'darwin') {
      // En Mac, sin firma de Apple, el instalador no se puede cambiar solo: se abre la página de descarga
      shell.openExternal('https://github.com/ejcervantesejce-ux/jc-lyrics/releases/latest');
      return { instalada: false, electron: true, mensaje: 'Se abrió la página de descarga. Baja el .dmg nuevo y reemplaza la app.' };
    }
    const r = await au.checkForUpdates();
    if (!r || !r.updateInfo || r.updateInfo.version === app.getVersion()) return { instalada: false, electron: true, mensaje: 'El instalador de la versión nueva todavía se está preparando. Prueba en unos minutos.' };
    au.once('update-downloaded', () => au.quitAndInstall(false, true));
    return { instalada: false, electron: true, descargando: true, mensaje: `Descargando la versión ${r.updateInfo.version}… El programa se cerrará y se instalará solo.` };
  },
};

// ------------------------------------------------ ventanas
function crearVentana() {
  ventana = new BrowserWindow({
    width: 1600, height: 950, minWidth: 1100, minHeight: 680, backgroundColor: '#17181f', title: 'J.C. Lyrics',
    icon: path.join(__dirname, '..', 'public', 'img', 'icono-512.png'),
    webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false },
  });
  ventana.maximize();
  ventana.loadURL(`http://localhost:${puerto}/`);
  ventana.on('closed', () => { try { transmision.detener(); } catch {} ventana = null; for (const w of salidas.values()) if (!w.isDestroyed()) w.close(); app.quit(); });
  prepararVentanasHijas(ventana.webContents);
}

// Ventanas que abre el panel: las salidas van a pantalla completa en la pantalla indicada; los enlaces de internet, al navegador
function prepararVentanasHijas(wc) {
  wc.setWindowOpenHandler(({ url, features, frameName }) => {
    const u = new URL(url);
    const local = /^(localhost|127\.0\.0\.1|.*\.localhost)$/.test(u.hostname);
    if (!local) { shell.openExternal(url); return { action: 'deny' }; }
    if (u.pathname.startsWith('/salida/') || frameName.startsWith('jc-proyectar')) {
      const f = Object.fromEntries(String(features || '').split(',').map(x => x.split('=')).filter(x => x.length === 2).map(([k, v]) => [k.trim(), Number(v)]));
      const punto = Number.isFinite(f.left) ? { x: f.left + 20, y: (f.top || 0) + 20 } : null;
      abrirSalida(url, frameName || u.pathname, punto);
      return { action: 'deny' };
    }
    return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, backgroundColor: '#000000', webPreferences: { backgroundThrottling: false } } };
  });
}
function abrirSalida(url, nombre, punto) {
  // Pantalla: la que pidió el panel; si no, la que no es la principal
  const todas = screen.getAllDisplays(), principal = screen.getPrimaryDisplay();
  const esProyector = d => /epson|proyector|projector|beamer|benq|optoma|vivitek|viewsonic|infocus|\bpj\b/i.test(String(d.label || ''));
  const destino = (punto && screen.getDisplayNearestPoint(punto)) || todas.find(d => d.id !== principal.id && esProyector(d)) || todas.find(d => d.id !== principal.id) || principal;
  let w = salidas.get(nombre);
  if (w && !w.isDestroyed()) { w.setFullScreen(false); w.setBounds(destino.bounds); w.loadURL(url); w.setFullScreen(true); w.focus(); return; }
  w = new BrowserWindow({
    x: destino.bounds.x, y: destino.bounds.y, width: destino.bounds.width, height: destino.bounds.height,
    frame: false, backgroundColor: '#000000', autoHideMenuBar: true, title: 'J.C. Lyrics · Salida',
    webPreferences: { backgroundThrottling: false, sandbox: true },
  });
  w.setFullScreen(true);
  w.loadURL(url);
  // Esc o doble clic dentro de la salida la cierra o la saca de pantalla completa (lo maneja la página); aquí: tecla F11
  w.webContents.on('before-input-event', (e, inp) => { if (inp.type === 'keyDown' && inp.key === 'F11') w.setFullScreen(!w.isFullScreen()); });
  w.on('closed', () => salidas.delete(nombre));
  salidas.set(nombre, w);
}

// Menú sencillo (en Mac hace falta para copiar y pegar)
function menu() {
  const plantilla = [
    ...(process.platform === 'darwin' ? [{ role: 'appMenu', label: 'J.C. Lyrics' }] : []),
    { label: 'Editar', submenu: [{ role: 'undo', label: 'Deshacer' }, { role: 'redo', label: 'Rehacer' }, { type: 'separator' }, { role: 'cut', label: 'Cortar' }, { role: 'copy', label: 'Copiar' }, { role: 'paste', label: 'Pegar' }, { role: 'selectAll', label: 'Seleccionar todo' }] },
    { label: 'Ver', submenu: [{ role: 'reload', label: 'Recargar' }, { role: 'togglefullscreen', label: 'Pantalla completa' }, { type: 'separator' }, { role: 'zoomIn', label: 'Más grande' }, { role: 'zoomOut', label: 'Más pequeño' }, { role: 'resetZoom', label: 'Tamaño normal' }, { type: 'separator' }, { role: 'toggleDevTools', label: 'Herramientas de desarrollo' }] },
    { label: 'Ventana', submenu: [{ role: 'minimize', label: 'Minimizar' }, { role: 'close', label: 'Cerrar ventana' }] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(plantilla));
}

app.on('second-instance', () => { if (ventana) { if (ventana.isMinimized()) ventana.restore(); ventana.focus(); } });
app.on('window-all-closed', () => app.quit());

app.whenReady().then(() => {
  menu();
  // Permisos que usa la app: ver las pantallas conectadas, pantalla completa, portapapeles
  const permitidos = new Set(['window-management', 'fullscreen', 'clipboard-read', 'clipboard-sanitized-write', 'media', 'notifications']);
  // La cámara NUNCA: de «media» solo se permite el audio (probar el micrófono y elegir altavoces)
  //    (excepto la captura de la pantalla del teléfono, solo en las ventanas del proyector y solo si la elegiste en el panel)
  const esSalida = (wc, detalles) => { try { return /\/salida\//.test((detalles && (detalles.requestingUrl || detalles.securityOrigin)) || (wc && wc.getURL()) || ''); } catch { return false; } };
  // La cámara solo se usa en la ventana invisible de «Transmitir en vivo», cuando eliges transmitir la cámara
  const esTransmision = (wc, detalles) => { try { return /\/transmitir\.html/.test((detalles && (detalles.requestingUrl || detalles.securityOrigin)) || '') || /\/transmitir\.html/.test((wc && wc.getURL()) || ''); } catch { return false; } };
  const sinCamara = (permiso, detalles, wc) => {
    if (permiso === 'display-capture') return !!capturaElegida && esSalida(wc, detalles);
    if (permiso !== 'media') return true;
    const tipos = (detalles && (detalles.mediaTypes || (detalles.mediaType ? [detalles.mediaType] : []))) || [];
    if (esTransmision(wc, detalles)) return true;
    return !tipos.includes('video') || (!!capturaElegida && esSalida(wc, detalles) && (!detalles || !detalles.mediaTypes || detalles.mediaTypes.length === 1));
  };
  session.defaultSession.setPermissionRequestHandler((wc, permiso, cb, detalles) => cb((permitidos.has(permiso) || permiso === 'display-capture') && sinCamara(permiso, detalles, wc)));
  session.defaultSession.setPermissionCheckHandler((wc, permiso, origen, detalles) => (permitidos.has(permiso) || permiso === 'display-capture') && sinCamara(permiso, detalles, wc));
  // La captura (getDisplayMedia) entrega directo la ventana elegida, sin preguntar; nunca la cámara
  try {
    session.defaultSession.setDisplayMediaRequestHandler((req, cb) => {
      if (!capturaElegida) return cb({});
      desktopCapturer.getSources({ types: ['window', 'screen'], thumbnailSize: { width: 0, height: 0 } })
        .then(fs => { const f = fs.find(x => x.id === capturaElegida); cb(f ? { video: f } : {}); })
        .catch(() => cb({}));
    });
  } catch (e) { console.error('captura:', e); }
  // Y por si acaso, Electron no entrega ninguna cámara al pedir la lista de dispositivos
  try { session.defaultSession.setDevicePermissionHandler(() => false); } catch {}
  app.on('web-contents-created', (_, wc) => prepararVentanasHijas(wc));
  // Primera vez: traer canciones, Biblias, medios y ajustes de la versión anterior (la que se abría con el ícono de la carpeta)
  const fs = require('fs');
  if (!fs.existsSync(process.env.JC_DATOS)) {
    const r = dialog.showMessageBoxSync({ type: 'question', title: 'J.C. Lyrics', message: '¿Ya usabas J.C. Lyrics en esta computadora?',
      detail: 'Si la abrías antes desde su carpeta, puedo traer tus canciones, Biblias, imágenes, videos, temas y ajustes.',
      buttons: ['Sí, traer mis datos…', 'No, empezar de cero'], defaultId: 0, cancelId: 1 });
    if (r === 0) {
      const sel = dialog.showOpenDialogSync({ title: 'Elige la carpeta «J.C. Lyrics» de antes (la que tiene la carpeta «datos»)', properties: ['openDirectory'] });
      if (sel && sel[0]) {
        const origen = fs.existsSync(path.join(sel[0], 'datos')) ? path.join(sel[0], 'datos') : sel[0];
        try {
          if (!fs.existsSync(path.join(origen, 'canciones.json')) && !fs.existsSync(path.join(origen, 'ajustes.json'))) throw new Error('En esa carpeta no encontré los datos de J.C. Lyrics (canciones.json).');
          fs.cpSync(origen, process.env.JC_DATOS, { recursive: true });
          dialog.showMessageBoxSync({ type: 'info', title: 'J.C. Lyrics', message: '¡Listo! Tus datos están en el programa.' });
        } catch (e) { dialog.showMessageBoxSync({ type: 'warning', title: 'J.C. Lyrics', message: 'No pude traer los datos', detail: e.message + '\n\nPuedes intentarlo después con Ajustes → Respaldo.' }); }
      }
    }
  }
  // Arranca el servidor de siempre (avisa con jcElectron.listo cuando ya escucha)
  require(path.join(__dirname, '..', 'server.js'));
  // Revisa actualizaciones del instalador en Windows al abrir
  if (process.platform === 'win32' && app.isPackaged) { const au = cargarActualizador(); if (au) au.checkForUpdatesAndNotify().catch(() => {}); }
});
