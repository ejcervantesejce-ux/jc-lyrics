// J.C. Lyrics · Transmitir en vivo (TikTok, Facebook, YouTube…) sin OBS.
// Por cada destino, una ventana invisible dibuja la escena (programa, cámaras, cámara con letra…) y mezcla el sonido.
// Los cuadros pasan a ffmpeg por su entrada; el sonido, por una conexión local; ffmpeg lo manda por RTMP.
// Se pueden tener varios destinos a la vez (TikTok vertical + Facebook horizontal). Se maneja desde la «Mesa de transmisión».
const { BrowserWindow, app, ipcMain } = require('electron');
const { spawn, execFile } = require('child_process');
const net = require('net');
const path = require('path');
const fs = require('fs');

const MEDIDAS = {
  vertical: { normal: [720, 1280], alta: [1080, 1920] },
  horizontal: { normal: [1280, 720], alta: [1920, 1080] },
};
const KBPS = { normal: 2500, alta: 4500 };

// ---------------------------------------------------------------- dónde está ffmpeg
function rutaFfmpeg() {
  const exe = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
  const L = process.env.LOCALAPPDATA || '', PF = process.env.ProgramFiles || 'C:\\Program Files';
  const candidatos = [
    process.resourcesPath && path.join(process.resourcesPath, 'ffmpeg', exe),
    path.join(__dirname, '..', 'ffmpeg', exe),
    // Windows: instalado con «winget install ffmpeg» o a mano en C:\ffmpeg
    ...(process.platform === 'win32' ? [path.join(L, 'Microsoft', 'WinGet', 'Links', exe), 'C:\\ffmpeg\\bin\\ffmpeg.exe', path.join(PF, 'ffmpeg', 'bin', exe), 'C:\\ProgramData\\chocolatey\\bin\\ffmpeg.exe'] : []),
    ...(process.platform === 'darwin' ? ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg'] : []),
    ...(process.platform === 'linux' ? ['/usr/bin/ffmpeg', '/usr/local/bin/ffmpeg'] : []),
  ].filter(Boolean);
  const hallado = candidatos.find(p => { try { return fs.statSync(p).isFile(); } catch { return false; } });
  if (hallado) return hallado;
  if (process.platform === 'win32' && L) {
    try {
      const base = path.join(L, 'Microsoft', 'WinGet', 'Packages');
      for (const d of fs.readdirSync(base).filter(n => /ffmpeg/i.test(n))) {
        const raiz = path.join(base, d);
        for (const sub of fs.readdirSync(raiz)) { const f = path.join(raiz, sub, 'bin', exe); if (fs.existsSync(f)) return f; }
      }
    } catch {}
  }
  for (const dir of String(process.env.PATH || '').split(path.delimiter)) {
    const f = dir && path.join(dir.replace(/^"|"$/g, ''), exe);
    try { if (f && fs.statSync(f).isFile()) return f; } catch {}
  }
  return '';
}

// ---------------------------------------------------------------- micrófonos y cámaras conectados a esta computadora
function dispositivos() {
  const ff = rutaFfmpeg();
  if (!ff) return Promise.resolve({ ffmpeg: false, audio: [], video: [] });
  const args = process.platform === 'win32' ? ['-hide_banner', '-list_devices', 'true', '-f', 'dshow', '-i', 'dummy']
    : process.platform === 'darwin' ? ['-hide_banner', '-f', 'avfoundation', '-list_devices', 'true', '-i', ''] : null;
  if (!args) return Promise.resolve({ ffmpeg: true, audio: [], video: [] });
  return new Promise(res => {
    execFile(ff, args, { windowsHide: true, timeout: 15000, encoding: 'utf8' }, (err, so, se) => {
      const audio = [], video = [];
      let seccion = '';
      for (const l of String(se || '').split(/\r?\n/)) {
        if (/DirectShow video devices|AVFoundation video devices/i.test(l)) { seccion = 'video'; continue; }
        if (/DirectShow audio devices|AVFoundation audio devices/i.test(l)) { seccion = 'audio'; continue; }
        if (/Alternative name/i.test(l)) continue;
        let m = l.match(/"([^"]+)"\s*\((audio|video)\)/);
        if (m) { (m[2] === 'audio' ? audio : video).push(m[1]); continue; }
        m = l.match(/\]\s*"([^"]+)"\s*$/);
        if (m && seccion) { (seccion === 'audio' ? audio : video).push(m[1]); continue; }
        m = l.match(/\]\s*\[(\d+)\]\s*(.+)$/);
        if (m && seccion && !/Capture screen/i.test(m[2])) (seccion === 'audio' ? audio : video).push(m[2].trim());
      }
      res({ ffmpeg: true, audio: [...new Set(audio)], video: [...new Set(video)] });
    });
  });
}

// ---------------------------------------------------------------- ¿con qué se convierte el video?
// Primero se intenta con la tarjeta de video (casi no usa el procesador); si no hay, con el procesador (x264).
const X264 = { nombre: 'libx264', texto: 'el procesador', extra: ['-preset', 'veryfast', '-tune', 'zerolatency', '-profile:v', 'high', '-pix_fmt', 'yuv420p'] };
const HARDWARE = [
  { nombre: 'h264_nvenc', texto: 'la tarjeta NVIDIA', extra: ['-preset', 'p4', '-tune', 'll', '-rc', 'cbr', '-bf', '0', '-pix_fmt', 'yuv420p'] },
  { nombre: 'h264_qsv', texto: 'el video de Intel', extra: ['-preset', 'veryfast', '-bf', '0', '-pix_fmt', 'nv12'] },
  { nombre: 'h264_amf', texto: 'la tarjeta AMD', extra: ['-usage', 'lowlatency', '-rc', 'cbr', '-bf', '0', '-pix_fmt', 'nv12'] },
  { nombre: 'h264_videotoolbox', texto: 'el chip de la Mac', extra: ['-realtime', '1', '-pix_fmt', 'nv12'] },
];
let codificador = null;
function elegirCodificador(ff) {
  if (codificador) return Promise.resolve(codificador);
  const probar = c => new Promise(res => execFile(ff, ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=640x360:r=30', '-frames:v', '10', '-c:v', c.nombre, ...c.extra, '-f', 'null', '-'], { windowsHide: true, timeout: 10000 }, err => res(!err)));
  return (async () => {
    for (const c of HARDWARE) if (await probar(c)) return (codificador = c);
    return (codificador = X264);
  })();
}

// ---------------------------------------------------------------- ffmpeg
// entradaVideo: 'raw' (cuadros BGRA de la app) o 'mjpeg' (pruebas)
function argsFfmpeg(c, ancho, alto, entradaVideo = 'raw') {
  // cola corta: si la compu va lenta se saltan cuadros en vez de acumular atraso en el live
  const a = ['-hide_banner', '-loglevel', 'warning', '-stats', '-thread_queue_size', entradaVideo === 'raw' ? '8' : '64', '-use_wallclock_as_timestamps', '1'];
  // video: los cuadros de la ventana invisible, con la hora real (para que no se desfase del sonido)
  if (entradaVideo === 'mjpeg') a.push('-f', 'mjpeg', '-i', 'pipe:0');
  else a.push('-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', `${ancho}x${alto}`, '-i', 'pipe:0');
  // sonido: ya mezclado (consola, micrófonos, volumen, retraso) por la ventana invisible; llega por una conexión local
  if (c.puertoAudio) a.push('-thread_queue_size', '1024', '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', `tcp://127.0.0.1:${c.puertoAudio}`);
  else a.push('-re', '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000'); // -re: el silencio va al ritmo del reloj
  const kb = KBPS[c.calidad] || KBPS.normal, cod = c.codificador || X264;
  a.push('-map', '0:v', '-map', '1:a',
    '-vf', `scale=${ancho}:${alto}`,
    '-c:v', cod.nombre, ...cod.extra,
    '-r', '30', '-g', '60', '-keyint_min', '60', '-sc_threshold', '0',
    '-b:v', kb + 'k', '-maxrate', kb + 'k', '-bufsize', (kb * 2) + 'k',
    '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2', '-af', 'aresample=async=1000',
    '-f', 'flv', destinoRTMP(c));
  return a;
}
function destinoRTMP(c) {
  const s = String(c.servidor || '').trim().replace(/\/+$/, ''), k = String(c.clave || '').trim();
  return k ? s + '/' + k.replace(/^\/+/, '') : s;
}
function traducirError(t) {
  if (!t) return '';
  if (/Connection refused|Cannot open connection|Input\/output error|Broken pipe|Connection reset|timed out|Network is unreachable/i.test(t)) return 'No se pudo conectar con el servidor. Revisa el internet y que la clave sea la nueva (TikTok cambia la clave en cada LIVE).';
  if (/Server error|NetStream|publish|403|401/i.test(t)) return 'El servidor no aceptó la clave. Copia la clave nueva.';
  return t.slice(0, 300);
}

// ---------------------------------------------------------------- transmisiones (una por destino)
const txs = new Map(); // id del destino → { win, ff, timer, imagen, cfg, estado, audioSrv, audioSock, detenida }

// Sonido: la ventana invisible lo manda aquí y se pasa a la conexión de ffmpeg de ese destino
ipcMain.on('jc-tx-audio', (ev, buf) => {
  for (const t of txs.values()) {
    if (!t.win || t.win.isDestroyed() || ev.sender !== t.win.webContents) continue;
    const s = t.audioSock;
    if (!s || s.destroyed || s.writableLength > 192000) return; // ffmpeg atrasado: se salta un pedacito en vez de acumular
    try { s.write(Buffer.from(buf)); } catch {}
    return;
  }
});
function servidorAudio(t) {
  return new Promise((res, rej) => {
    const srv = net.createServer(s => {
      if (t.audioSock) { try { t.audioSock.destroy(); } catch {} }
      t.audioSock = s; s.setNoDelay(true);
      s.on('error', () => {}); s.on('close', () => { if (t.audioSock === s) t.audioSock = null; });
    });
    srv.on('error', rej);
    srv.listen(0, '127.0.0.1', () => { t.audioSrv = srv; res(srv.address().port); });
  });
}

const estadoVacio = () => ({ activo: false, conectando: false, ensayo: false, inicio: 0, fps: 0, kbps: 0, error: '', reintentos: 0 });

// c: { id, servidor, clave, formato, calidad, ensayo }  (ensayo = solo armar la escena para verla, sin mandar nada)
async function iniciar(c, puerto) {
  const id = String(c.id || 'tiktok');
  if (txs.has(id)) detener(id);
  const ensayo = !!c.ensayo;
  const ff = rutaFfmpeg();
  if (!ensayo) {
    if (!ff) throw new Error('Falta ffmpeg en la computadora de Windows. Abre Terminal y escribe: winget install ffmpeg (luego cierra y abre J.C. Lyrics).');
    if (!/^rtmps?:\/\//i.test(String(c.servidor || '').trim())) throw new Error('Falta la «URL del servidor» (empieza con rtmp://).');
    if (!String(c.clave || '').trim()) throw new Error('Falta la «Clave de transmisión».');
  }
  const formato = c.formato === 'horizontal' ? 'horizontal' : 'vertical';
  const [ancho, alto] = MEDIDAS[formato][c.calidad === 'alta' ? 'alta' : 'normal'];

  const t = { id, win: null, ff: null, timer: null, imagen: null, cfg: { ...c, id, formato }, estado: { ...estadoVacio(), ensayo, conectando: !ensayo, inicio: Date.now() }, audioSrv: null, audioSock: null, detenida: false };
  txs.set(id, t);
  if (!ensayo) {
    try { t.cfg.puertoAudio = await servidorAudio(t); } catch { t.cfg.puertoAudio = 0; }
    t.cfg.codificador = await elegirCodificador(ff);
    t.estado.codificador = t.cfg.codificador.texto;
  }

  const win = new BrowserWindow({
    show: false, width: ancho, height: alto, useContentSize: true, frame: false, paintWhenInitiallyHidden: true,
    webPreferences: { offscreen: true, backgroundThrottling: false, contextIsolation: true, preload: path.join(__dirname, 'transmision-preload.js') },
  });
  t.win = win;
  win.webContents.setAudioMuted(true); // la mezcla va a ffmpeg, no a las bocinas
  win.webContents.setFrameRate(30);
  let cuadro = null;
  win.webContents.on('paint', (ev, sucio, img) => {
    try {
      const s = img.getSize();
      const im = s.width === ancho && s.height === alto ? img : img.resize({ width: ancho, height: alto, quality: 'good' });
      if (!ensayo) cuadro = im.toBitmap();
      t.imagen = im;
    } catch {}
  });
  win.loadURL(`http://localhost:${puerto}/transmitir.html?${new URLSearchParams({ formato, destino: id, ensayo: ensayo ? '1' : '' })}`);
  if (ensayo) return estadoDe(id);

  const arrancar = () => {
    if (t.detenida) return;
    const proc = spawn(ff, argsFfmpeg(t.cfg, ancho, alto), { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] });
    t.ff = proc; proc.inicio = Date.now();
    let resto = '';
    const ultimas = [];
    proc.stderr.setEncoding('utf8');
    proc.stderr.on('data', d => {
      resto += d;
      const partes = resto.split(/\r|\n/); resto = partes.pop();
      for (const l of partes) {
        if (!l.trim()) continue;
        const m = l.match(/fps=\s*([\d.]+).*bitrate=\s*([\d.]+)kbits/);
        if (m) { t.estado.fps = +m[1]; t.estado.kbps = Math.round(+m[2]); if (t.estado.conectando) { t.estado.conectando = false; t.estado.activo = true; t.estado.error = ''; } continue; }
        ultimas.push(l.trim()); if (ultimas.length > 6) ultimas.shift();
      }
    });
    proc.stdin.on('error', () => {});
    proc.on('exit', codigo => {
      if (t.ff !== proc) return;
      t.ff = null;
      if (t.detenida) return;
      // Si la tarjeta de video falló enseguida, se sigue con el procesador
      if (Date.now() - proc.inicio < 6000 && t.cfg.codificador !== X264) { codificador = X264; t.cfg.codificador = X264; t.estado.codificador = X264.texto; return setTimeout(arrancar, 500); }
      t.estado.activo = false;
      t.estado.error = traducirError(ultimas.join(' · ')) || `Se cortó la transmisión (código ${codigo}).`;
      // Si se corta el internet, se vuelve a conectar sola (hasta 10 veces)
      if (t.estado.reintentos < 10) { t.estado.reintentos++; t.estado.conectando = true; setTimeout(arrancar, 3000); }
    });
  };
  arrancar();
  // 30 cuadros por segundo; si nada cambia en la escena, se repite el último cuadro
  t.timer = setInterval(() => {
    const p = t.ff;
    if (!p || !cuadro || !p.stdin.writable) return;
    if (p.stdin.writableLength > cuadro.length * 3) return; // va lento: se salta un cuadro
    try { p.stdin.write(cuadro); } catch {}
  }, 1000 / 30);
  return estadoDe(id);
}

function detener(id) {
  const ids = id ? [String(id)] : [...txs.keys()];
  for (const k of ids) {
    const t = txs.get(k); if (!t) continue;
    t.detenida = true;
    clearInterval(t.timer);
    if (t.ff) { try { t.ff.stdin.end(); } catch {} const p = t.ff; setTimeout(() => { try { p.kill(); } catch {} }, 2500); }
    try { t.win && t.win.destroy(); } catch {}
    try { t.audioSock && t.audioSock.destroy(); } catch {}
    try { t.audioSrv && t.audioSrv.close(); } catch {}
    txs.delete(k);
  }
  return estado();
}

function estadoDe(id) {
  const t = txs.get(id); if (!t) return null;
  const e = t.estado;
  return { id, formato: t.cfg.formato, calidad: t.cfg.calidad || 'normal', ...e, duracion: e.inicio && (e.activo || e.conectando || e.ensayo) ? Date.now() - e.inicio : 0 };
}
function estado() {
  const lista = [...txs.keys()].map(estadoDe).filter(Boolean);
  return { ffmpeg: !!rutaFfmpeg(), transmisiones: lista, activo: lista.some(x => x.activo), conectando: lista.some(x => x.conectando) };
}
// Miniatura de lo que se está mandando a ese destino
function vistaJPEG(id) {
  const t = txs.get(String(id || '')) || [...txs.values()][0];
  if (!t || !t.imagen) return null;
  try { const s = t.imagen.getSize(); return t.imagen.resize(s.width > s.height ? { width: 480 } : { height: 480 }).toJPEG(70); } catch { return null; }
}

app.on('before-quit', () => detener());

module.exports = { dispositivos, iniciar, detener, estado, vistaJPEG, rutaFfmpeg, argsFfmpeg, _codificador: () => elegirCodificador(rutaFfmpeg()) };
