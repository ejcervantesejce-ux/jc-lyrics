// J.C. Lyrics · Transmitir en vivo (TikTok, Facebook, YouTube…) sin OBS.
// Una ventana invisible dibuja lo que se transmite (la pantalla del programa, la cámara, o la cámara con la letra encima);
// cada cuadro pasa a ffmpeg, que lo convierte en video con el sonido elegido y lo manda por RTMP.
const { BrowserWindow, app } = require('electron');
const { spawn, execFile } = require('child_process');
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
    process.resourcesPath && path.join(process.resourcesPath, 'ffmpeg', exe), // si viene con la app
    path.join(__dirname, '..', 'ffmpeg', exe),                                 // en desarrollo
    // Windows: instalado con «winget install ffmpeg» o a mano en C:\ffmpeg
    ...(process.platform === 'win32' ? [path.join(L, 'Microsoft', 'WinGet', 'Links', exe), 'C:\\ffmpeg\\bin\\ffmpeg.exe', path.join(PF, 'ffmpeg', 'bin', exe), 'C:\\ProgramData\\chocolatey\\bin\\ffmpeg.exe'] : []),
    ...(process.platform === 'darwin' ? ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg'] : []),
    ...(process.platform === 'linux' ? ['/usr/bin/ffmpeg', '/usr/local/bin/ffmpeg'] : []),
  ].filter(Boolean);
  const hallado = candidatos.find(p => { try { return fs.statSync(p).isFile(); } catch { return false; } });
  if (hallado) return hallado;
  // winget a veces lo deja en su carpeta de paquetes; o está en el PATH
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

// ---------------------------------------------------------------- micrófonos y cámaras (nombres que entiende ffmpeg)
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
        let m = l.match(/"([^"]+)"\s*\((audio|video)\)/); // ffmpeg nuevo (Windows): "Nombre" (audio)
        if (m) { (m[2] === 'audio' ? audio : video).push(m[1]); continue; }
        m = l.match(/\]\s*"([^"]+)"\s*$/);               // ffmpeg viejo (Windows)
        if (m && seccion) { (seccion === 'audio' ? audio : video).push(m[1]); continue; }
        m = l.match(/\]\s*\[(\d+)\]\s*(.+)$/);              // Mac: [0] Nombre
        if (m && seccion && !/Capture screen/i.test(m[2])) (seccion === 'audio' ? audio : video).push(m[2].trim());
      }
      res({ ffmpeg: true, audio: [...new Set(audio)], video: [...new Set(video)] });
    });
  });
}

// ---------------------------------------------------------------- la transmisión
let tx = null;
const estadoVacio = () => ({ activo: false, conectando: false, inicio: 0, fps: 0, kbps: 0, error: '', reintentos: 0, cfg: null });
let estado = estadoVacio();

function argsFfmpeg(c, ancho, alto) {
  const a = ['-hide_banner', '-loglevel', 'warning', '-stats',
    // video: los cuadros que manda la ventana invisible (con la hora real, para que no se desfase del sonido)
    '-thread_queue_size', '64', '-use_wallclock_as_timestamps', '1', '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', `${ancho}x${alto}`, '-i', 'pipe:0'];
  // sonido: la consola o el micrófono elegido; si no, silencio (TikTok pide que haya pista de sonido)
  if (c.audio && process.platform === 'win32') a.push('-thread_queue_size', '1024', '-f', 'dshow', '-audio_buffer_size', '80', '-i', `audio=${c.audio}`);
  else if (c.audio && process.platform === 'darwin') a.push('-thread_queue_size', '1024', '-f', 'avfoundation', '-i', `:${c.audio}`);
  else a.push('-re', '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100'); // -re: el silencio va al ritmo del reloj (si no, se adelanta)
  const kb = KBPS[c.calidad] || KBPS.normal;
  a.push('-map', '0:v', '-map', '1:a',
    '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'zerolatency', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
    '-r', '30', '-g', '60', '-keyint_min', '60', '-sc_threshold', '0',
    '-b:v', kb + 'k', '-maxrate', kb + 'k', '-bufsize', (kb * 2) + 'k',
    '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2');
  if (c.audio && +c.retrasoAudio) a.push('-af', `adelay=${Math.round(+c.retrasoAudio)}:all=1`);
  a.push('-f', 'flv', destinoRTMP(c));
  return a;
}
function destinoRTMP(c) {
  const s = String(c.servidor || '').trim().replace(/\/+$/, ''), k = String(c.clave || '').trim();
  if (!k) return s;
  return s + '/' + k.replace(/^\/+/, '');
}

function urlPagina(c, puerto) {
  const p = new URLSearchParams({ fuente: c.fuente || 'programa', formato: c.formato || 'vertical', cam: c.camara || '', espejo: c.espejo ? '1' : '' });
  return `http://localhost:${puerto}/transmitir.html?${p}`;
}

function iniciar(c, puerto) {
  if (tx) detener();
  const ff = rutaFfmpeg();
  if (!ff) throw new Error('Falta ffmpeg en esta computadora. En Windows abre «Terminal» y escribe: winget install ffmpeg (luego cierra y abre J.C. Lyrics).');
  if (!/^rtmps?:\/\//i.test(String(c.servidor || '').trim())) throw new Error('Pega la «URL del servidor» (empieza con rtmp://).');
  if (!String(c.clave || '').trim()) throw new Error('Pega la «Clave de transmisión».');
  const formato = c.formato === 'horizontal' ? 'horizontal' : 'vertical';
  const [ancho, alto] = MEDIDAS[formato][c.calidad === 'alta' ? 'alta' : 'normal'];

  const win = new BrowserWindow({
    show: false, width: ancho, height: alto, useContentSize: true, frame: false, paintWhenInitiallyHidden: true,
    webPreferences: { offscreen: true, backgroundThrottling: false, contextIsolation: true },
  });
  win.webContents.setAudioMuted(true);      // el sonido va por la consola/micrófono, no por la ventana
  win.webContents.setFrameRate(30);
  let cuadro = null;
  win.webContents.on('paint', (ev, sucio, img) => {
    try {
      const t = img.getSize();
      const im = t.width === ancho && t.height === alto ? img : img.resize({ width: ancho, height: alto, quality: 'good' });
      cuadro = im.toBitmap();
      tx && (tx.imagen = im);
    } catch {}
  });
  win.loadURL(urlPagina({ ...c, formato }, puerto));

  tx = { win, ff: null, timer: null, imagen: null, cfg: { ...c, formato }, detenida: false };
  estado = { ...estadoVacio(), conectando: true, inicio: Date.now(), cfg: publico(tx.cfg) };

  const arrancarFfmpeg = () => {
    if (!tx || tx.detenida) return;
    const proc = spawn(ff, argsFfmpeg(tx.cfg, ancho, alto), { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] });
    tx.ff = proc;
    let resto = '', ultimasLineas = [];
    proc.stderr.setEncoding('utf8');
    proc.stderr.on('data', d => {
      resto += d;
      const partes = resto.split(/\r|\n/); resto = partes.pop();
      for (const l of partes) {
        if (!l.trim()) continue;
        const m = l.match(/fps=\s*([\d.]+).*bitrate=\s*([\d.]+)kbits/);
        if (m) { estado.fps = +m[1]; estado.kbps = Math.round(+m[2]); if (estado.conectando) { estado.conectando = false; estado.activo = true; estado.error = ''; } continue; }
        ultimasLineas.push(l.trim()); if (ultimasLineas.length > 6) ultimasLineas.shift();
      }
    });
    proc.stdin.on('error', () => {});
    proc.on('exit', codigo => {
      if (!tx || tx.ff !== proc) return;
      tx.ff = null;
      if (tx.detenida) return;
      estado.activo = false;
      estado.error = traducirError(ultimasLineas.join(' · ')) || `Se cortó la transmisión (código ${codigo}).`;
      // Si se corta el internet, se vuelve a conectar sola (hasta 10 veces)
      if (estado.reintentos < 10) { estado.reintentos++; estado.conectando = true; setTimeout(arrancarFfmpeg, 3000); }
    });
  };
  arrancarFfmpeg();

  // 30 cuadros por segundo; si la letra no cambia, se repite el último cuadro
  tx.timer = setInterval(() => {
    const p = tx && tx.ff;
    if (!p || !cuadro || !p.stdin.writable) return;
    if (p.stdin.writableLength > cuadro.length * 3) return; // la computadora o el internet van lentos: se salta un cuadro
    try { p.stdin.write(cuadro); } catch {}
  }, 1000 / 30);
  return estadoPublico();
}

function traducirError(t) {
  if (!t) return '';
  if (/Could not find audio only device|Could not find audio|I\/O error.*dshow|audio=/i.test(t)) return 'No se encontró el micrófono o la consola elegida. Revisa «Sonido».';
  if (/Connection refused|Cannot open connection|Input\/output error|Broken pipe|Connection reset|timed out|Network is unreachable/i.test(t)) return 'No se pudo conectar con TikTok/el servidor. Revisa el internet y que la clave sea la nueva (TikTok cambia la clave en cada LIVE).';
  if (/Server error|NetStream|publish|403|401/i.test(t)) return 'El servidor no aceptó la clave. Copia la clave nueva desde LIVE Center.';
  return t.slice(0, 300);
}

function detener() {
  if (!tx) return estadoPublico();
  tx.detenida = true;
  clearInterval(tx.timer);
  if (tx.ff) { try { tx.ff.stdin.end(); } catch {} const p = tx.ff; setTimeout(() => { try { p.kill(); } catch {} }, 2500); }
  try { tx.win.destroy(); } catch {}
  tx = null;
  estado = { ...estadoVacio(), cfg: estado.cfg };
  return estadoPublico();
}

const publico = c => c && { destino: c.destino, fuente: c.fuente, formato: c.formato, calidad: c.calidad, camara: c.camara, audio: c.audio };
function estadoPublico() { return { ...estado, ffmpeg: !!rutaFfmpeg(), duracion: estado.inicio && (estado.activo || estado.conectando) ? Date.now() - estado.inicio : 0 }; }
// Miniatura de lo que se está mandando (para verla en el panel)
function vistaJPEG() {
  if (!tx || !tx.imagen) return null;
  try { const t = tx.imagen.getSize(); return tx.imagen.resize(t.width > t.height ? { width: 480 } : { height: 480 }).toJPEG(70); } catch { return null; }
}

app.on('before-quit', () => detener());

module.exports = { dispositivos, iniciar, detener, estado: estadoPublico, vistaJPEG, rutaFfmpeg, argsFfmpeg };
