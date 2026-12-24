// Versículo por voz: escucha al que predica y ofrece la cita que acaba de decir. Todo pasa en esta computadora, sin internet.
// El reconocedor pesa mucho para ir en el instalador, así que se descarga una sola vez, cuando la iglesia lo activa.
//   · Motor: sherpa-onnx (licencia Apache 2.0)
//   · Voz:   parakeet-tdt-0.6b-v3 de NVIDIA (licencia CC BY 4.0)
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { fork, execFile } = require('child_process');
const { buscarCitas, versiculoSuelto } = require('./citas.js');

const VERSION_MOTOR = '2.0.4';
const plataforma = `${process.platform === 'win32' ? 'win' : process.platform}-${process.arch}`;
const HUELLA_MOTOR = {
  'win-x64': 'Lf1A2KpglbuiGpGDZYmZmsCmo52VzpKJD/3UU2ZGbva1vx2SdrOy6regSTJEJ5+qLS+eyJTYZ6O78gwWNFPR3g==',
  'darwin-arm64': 's4NckU2HXB+cdWVELMnSGcTEzPUXB4lHGipESIuCWnUdsLWE68YmGuxczykgaWqci5uHFp2Szd19YRcjsSAv4Q==',
  'darwin-x64': '5xy7EAeHETMxumpvH9XVNCu6ObK9SuSdqgYUoU73Ov3POAh7VM0axUGjPrfenRrdfkoomcs2jaTg48NvHama1Q==',
  'linux-x64': 'jN2ZD8zg7WNLJtE9+qBytyQ6okyppEEfnjOZYE2dRQL1fLlfCwpA94y2W1RoF99dI6KxYHanvWILIqs0jsRSBQ==',
}[plataforma];
const npm = nombre => `https://registry.npmjs.org/${nombre}/-/${nombre}-${VERSION_MOTOR}.tgz`;
const MODELO = 'sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8';
const DESCARGAS = [
  { url: npm('sherpa-onnx-node'), huella: ['sha512', 'VAwp1vsgjFH7k9OyLiAldKujzEGW7fUqXxBLgYfxIA4nQoJL5sHbpuMA+xfT0bo6XIIlOMPQUMTHaVR96++BhA=='], bytes: 30000, a: 'node_modules/sherpa-onnx-node' },
  { url: npm('sherpa-onnx-' + plataforma), huella: ['sha512', HUELLA_MOTOR], bytes: 9300000, a: `node_modules/sherpa-onnx-${plataforma}` },
  { url: `https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/${MODELO}.tar.bz2`, huella: ['sha256', 'orxQhmfhAWAk1KM1YnwfPYZqC55woief7SmbGOdW49E='], bytes: 488251891, a: 'modelo' },
];
const TOTAL = DESCARGAS.reduce((t, d) => t + d.bytes, 0);

const REPETIDA = 8000;          // la misma cita no se ofrece otra vez mientras se siga oyendo
const CONTEXTO = 5 * 60000;     // «versículo 17» se entiende del capítulo citado hace poco
const SIN_SONIDO = 15000;       // si el panel se cierra, el motor se apaga solo

/**
 * @param {string} carpeta  dónde se guarda el reconocedor
 * @param {{ libros: string[], biblia: () => ({ abrev: string, libros: object } | null), registrar: (error: string) => void }} app
 */
module.exports = function crearVoz(carpeta, app) {
  let motor = null, listo = false, error = '', instalando = null, ultimoSonido = 0, vigilante = null;
  let texto = '', citas = [], idCita = 0, vistas = new Map(), pendiente = '', ultima = null;

  const instalado = () => fs.existsSync(path.join(carpeta, 'completo-' + VERSION_MOTOR));
  const estado = () => ({ compatible: !!HUELLA_MOTOR, instalado: instalado(), instalando, activo: !!motor, listo, error, megas: Math.round(TOTAL / 1e6) });

  // ---------------------------------------------------------------- descarga
  async function bajar(d, destino, avance) {
    const r = await fetch(d.url);
    if (!r.ok) throw new Error(`La descarga respondió ${r.status}.`);
    const suma = crypto.createHash(d.huella[0]), archivo = await fs.promises.open(destino, 'w');
    try {
      for await (const parte of r.body) { suma.update(parte); await archivo.write(parte); avance(parte.length); }
    } finally { await archivo.close(); }
    if (suma.digest('base64') !== d.huella[1]) throw new Error('La descarga llegó dañada. Inténtalo otra vez.');
  }
  // Windows 10/11 y macOS traen un «tar» que abre .tgz y .tar.bz2
  const descomprimir = (archivo, destino) => new Promise((ok, mal) => {
    const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
    execFile(tar, ['-xf', archivo, '-C', destino, '--strip-components=1'], { windowsHide: true }, e => e ? mal(new Error('No se pudo abrir la descarga: ' + e.message)) : ok());
  });
  async function instalar() {
    if (instalando || instalado()) return;
    instalando = { porcentaje: 0, paso: 'Descargando' }; error = '';
    const nueva = carpeta + '.nueva';
    try {
      fs.rmSync(nueva, { recursive: true, force: true });
      let bajado = 0;
      for (const d of DESCARGAS) {
        const destino = path.join(nueva, d.a), archivo = path.join(nueva, 'descarga');
        fs.mkdirSync(destino, { recursive: true });
        instalando.paso = 'Descargando';
        await bajar(d, archivo, n => { bajado += n; instalando.porcentaje = Math.min(99, Math.floor(bajado / TOTAL * 100)); });
        instalando.paso = 'Preparando';
        await descomprimir(archivo, destino);
        fs.rmSync(archivo, { force: true });
      }
      fs.writeFileSync(path.join(nueva, 'completo-' + VERSION_MOTOR), '');
      fs.rmSync(carpeta, { recursive: true, force: true });
      fs.renameSync(nueva, carpeta);
    } catch (e) {
      error = /fetch failed|network|ENOTFOUND|terminated/i.test(e.message) ? 'Se cortó la descarga. Revisa el internet e inténtalo otra vez.' : e.message;
      app.registrar('instalar: ' + e.message);
      fs.rmSync(nueva, { recursive: true, force: true });
    }
    instalando = null;
  }

  // ---------------------------------------------------------------- escuchar
  function iniciar() {
    if (motor || !instalado()) return;
    error = ''; texto = ''; citas = []; vistas = new Map(); pendiente = ''; ultima = null; ultimoSonido = Date.now();
    const m = motor = fork(path.join(__dirname, 'motor.js').replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep), [carpeta],
      { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, execArgv: [], stdio: 'ignore', windowsHide: true });
    m.on('message', r => {
      if (m !== motor) return;
      if (r.tipo === 'listo') listo = true;
      else if (r.tipo === 'texto') leido(r.texto, r.fin);
      else if (r.tipo === 'error') { app.registrar(r.error); if (r.fatal) error = 'El reconocedor de voz no pudo abrirse en esta computadora.'; }
    });
    m.on('error', e => { app.registrar(e.message); if (m === motor) { error = 'El reconocedor de voz no pudo abrirse en esta computadora.'; parar(); } });
    m.on('exit', c => { if (m === motor) { if (!error) error = 'El reconocedor de voz se cerró. Vuelve a encenderlo.'; app.registrar('el motor se cerró con código ' + c); parar(); } });
    vigilante = setInterval(() => { if (Date.now() - ultimoSonido > SIN_SONIDO) parar(); }, 5000);
  }
  function parar() {
    clearInterval(vigilante);
    const m = motor; motor = null; listo = false;
    if (m) m.kill();
  }
  function sonido(buf) {
    ultimoSonido = Date.now();
    if (motor && listo && motor.connected) motor.send({ tipo: 'sonido', datos: buf.toString('base64') });
  }

  const versosDe = b => (l, c) => { const cap = b.libros[l] && b.libros[l][c]; return cap ? Math.max(...Object.keys(cap).map(Number)) : 0; };
  function leido(nuevo, fin) {
    if (nuevo.trim()) texto = nuevo.trim();
    const b = app.biblia(); if (!b) return;
    const ahora = Date.now(), halladas = buscarCitas(nuevo, versosDe(b));
    if (!halladas.length && ultima && ahora - ultima.t < CONTEXTO) {
      const s = versiculoSuelto(nuevo);
      if (s && s.v >= 1 && s.v <= versosDe(b)(ultima.libro, ultima.cap)) halladas.push({ libro: ultima.libro, cap: ultima.cap, v1: s.v, v2: s.v, exacto: true, abierta: s.abierta, contexto: true });
    }
    let enEspera = '';
    for (const c of halladas) {
      const clave = `${c.libro}:${c.cap}:${c.v1}-${c.v2}`;
      // La cita puede seguir («ciento… cinco»): se espera a la pausa, o a oírla igual dos veces.
      // Después de «Juan capítulo tres» casi siempre viene el versículo, así que ahí solo vale la pausa
      if (c.abierta && !fin && (pendiente !== clave || !c.v1)) { enEspera = clave; continue; }
      const vista = vistas.get(clave); vistas.set(clave, ahora);
      if (vista && ahora - vista < REPETIDA) continue;
      const seguida = ultima && ahora - ultima.t < REPETIDA && ultima.cap === c.cap ? ultima : null;
      // «Primera de Juan 1:9» se oye luego como «Juan 1:9», cuando el principio ya salió de la ventana
      if (seguida && c.libro === 43 && seguida.libro >= 62 && seguida.libro <= 64 && seguida.v1 === c.v1) continue;
      if (seguida && seguida.libro === c.libro && seguida.v1 && (!c.v1 || (seguida.v1 === c.v1 && seguida.v2 > c.v2))) continue; // la misma, menos completa
      const mejora = seguida && seguida.libro === c.libro && (!seguida.v1 || seguida.v1 === c.v1);
      const cap = b.libros[c.libro][c.cap], v1 = c.v1 || 1;
      ultima = { ...c, t: ahora };
      citas.push({
        id: ++idCita, reemplaza: mejora ? idCita - 1 : 0,
        cita: `${app.libros[c.libro - 1]} ${c.cap}${c.v1 ? ':' + c.v1 : ''}${c.v2 > c.v1 ? '-' + c.v2 : ''}`,
        texto: String(cap[v1] || '').slice(0, 220), segura: c.exacto && !c.contexto && !!c.v1,
      });
      citas = citas.slice(-20);
    }
    pendiente = enEspera;
  }

  const quitar = () => { parar(); fs.rmSync(carpeta, { recursive: true, force: true }); };
  const novedades = desde => ({ ...estado(), texto, citas: citas.filter(c => c.id > desde), id: idCita });
  process.on('exit', parar);
  return { estado, instalar, iniciar, parar, sonido, novedades, quitar, leido };
};
