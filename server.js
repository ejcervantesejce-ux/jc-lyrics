// J.C. Lyrics — servidor local sin dependencias externas.
// Ejecutar:  node server.js        (abre el panel en el navegador)
//            node server.js --no-abrir
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const zlib = require('zlib');
const { exec } = require('child_process');
const crypto = require('crypto');

const NOMBRE_APP = 'J.C. Lyrics';
const VERSION = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8')).version; } catch { return '0.0.0'; } })();
// De dónde se descargan las versiones nuevas (repositorio de GitHub)
const REPO_ACTUALIZACIONES = 'ejcervantesejce-ux/jc-lyrics';
const PUERTO = Number(process.env.PUERTO || 4000);
const RAIZ = __dirname;
const PUB = path.join(RAIZ, 'public');
const DATOS = process.env.JC_DATOS || path.join(RAIZ, 'datos');   // en el programa instalado (Electron) los datos van en la carpeta del usuario
const EN_ELECTRON = !!process.versions.electron;
const MEDIOS = path.join(DATOS, 'medios');
const MUSICA = path.join(DATOS, 'musica');
const BIBLIAS = path.join(DATOS, 'biblias');
const LOGOS = path.join(DATOS, 'logos');
const FUENTES = path.join(DATOS, 'fuentes');

// ---------------------------------------------------------------- Datos
function asegurarCarpetas() {
  for (const d of [DATOS, MEDIOS, BIBLIAS, LOGOS, FUENTES]) fs.mkdirSync(d, { recursive: true });
  const iniLogos = path.join(RAIZ, 'datos-iniciales', 'logos');
  if (fs.existsSync(iniLogos) && fs.readdirSync(LOGOS).length === 0) {
    for (const f of fs.readdirSync(iniLogos)) copiarArchivo(path.join(iniLogos, f), path.join(LOGOS, f));
  }
  // Primera vez: copiar los medios de ejemplo (fondos de Navidad, etc.)
  const ini = path.join(RAIZ, 'datos-iniciales', 'medios');
  if (fs.existsSync(ini) && fs.readdirSync(MEDIOS).length === 0) {
    for (const f of fs.readdirSync(ini)) copiarArchivo(path.join(ini, f), path.join(MEDIOS, f));
  }
  // Medios nuevos que llegan con una actualización (por ejemplo, un video de invitación): se agregan una sola vez.
  // Nunca se reemplaza ni se borra lo que ya subiste, y si después lo borras no vuelve a aparecer.
  const nuevos = path.join(RAIZ, 'datos-iniciales', 'medios-nuevos');
  if (fs.existsSync(nuevos)) {
    const reg = path.join(DATOS, 'medios-entregados.json');
    let entregados = [];
    try { entregados = JSON.parse(fs.readFileSync(reg, 'utf8')); } catch {}
    let cambio = false;
    for (const f of fs.readdirSync(nuevos)) {
      if (entregados.includes(f)) continue;
      try { if (!fs.existsSync(path.join(MEDIOS, f))) copiarArchivo(path.join(nuevos, f), path.join(MEDIOS, f)); entregados.push(f); cambio = true; }
      catch (e) { console.error('No se pudo agregar', f, e.message); }
    }
    if (cambio) fs.writeFileSync(reg, JSON.stringify(entregados, null, 2));
  }
}
// Copia leyendo el archivo completo (funciona también dentro del programa instalado)
function copiarArchivo(de, a) { fs.writeFileSync(a, fs.readFileSync(de)); }

function leerJSON(nombre, porDefecto) {
  try { return JSON.parse(fs.readFileSync(path.join(DATOS, nombre), 'utf8')); }
  catch { return porDefecto; }
}
function guardarJSON(nombre, valor) {
  const tmp = path.join(DATOS, nombre + '.tmp');
  fs.writeFileSync(tmp, JSON.stringify(valor, null, 2));
  fs.renameSync(tmp, path.join(DATOS, nombre));
}

const { TEMAS: TEMAS_INCLUIDOS } = require('./public/temas-incluidos.js');
const TEMAS_INICIALES = [
  { id: 'sencillo', nombre: 'Sencillo', fondo: '', fondoVertical: '', colorFondo: '#13171b', fuente: 'Montserrat',
    color: '#ffffff', tamano: 96, mayusculas: false, sombra: true, posicion: 'centro', colorRef: '#d6b26a' },
  { id: 'navidad', nombre: 'Navidad', fondo: 'Fondo_Navidad_horizontal.jpg', fondoVertical: 'Fondo_Navidad_vertical.jpg',
    colorFondo: '#0b1512', fuente: 'Lora', color: '#ffffff', tamano: 96, mayusculas: false, sombra: true,
    posicion: 'centro', colorRef: '#f0d6a0' },
  { id: 'alabanza', nombre: 'Alabanza (letras grandes)', fondo: '', fondoVertical: '', colorFondo: '#000000', fuente: 'Anton',
    color: '#ffffff', tamano: 120, mayusculas: true, sombra: true, posicion: 'centro', colorRef: '#bbbbbb' },
];

const CANCION_EJEMPLO = {
  id: 'ejemplo', titulo: 'Canción de ejemplo (bórrame)', autor: '',
  letra: '[Verso 1]\nEsta es una canción de ejemplo\npara que veas cómo funciona\n\nCada línea en blanco\ncrea una diapositiva nueva\n\n[Coro]\nEscribe [Coro] o [Verso 2]\npara ponerle nombre a cada parte\n\nAsí el equipo sabe\ndónde va la canción',
};

// Salidas: cada una es una dirección que se abre en el proyector o se agrega a OBS como «Fuente de navegador»
const CAPAS = ['fondo', 'medio', 'texto', 'reloj', 'logo'];
const todas = () => Object.fromEntries(CAPAS.map(c => [c, true]));
const SALIDAS_INICIALES = [
  { id: 'proyector', nombre: 'Proyector del templo', formato: 'horizontal', camara: false, activa: true, obs: false, capas: todas() },
];
let canciones = [];
let temasUsuario = [];   // temas creados o importados por el usuario
const todosTemas = () => [...TEMAS_INCLUIDOS, ...temasUsuario];
const buscarTema = id => todosTemas().find(t => t.id === id);
let servicio = { titulo: 'Servicio', items: [] };
let ajustes = {};
let biblias = []; // [{abrev, nombre, archivo}]
let youtube = []; // [{id, titulo}]
let disenos = []; // diapositivas diseñadas por capas
let estudio = []; // fondos hechos en el Estudio de fondos
const cacheBiblia = new Map();

function cargarTodo() {
  canciones = leerJSON('canciones.json', [CANCION_EJEMPLO]);
  // Instalaciones nuevas: solo los temas incluidos. Las anteriores conservan sus temas como «Mis temas».
  temasUsuario = leerJSON('temas.json', []).filter(t => !TEMAS_INCLUIDOS.some(i => i.id === t.id));
  servicio = leerJSON('servicio.json', { titulo: 'Servicio', items: [] });
  youtube = leerJSON('youtube.json', []);
  disenos = leerJSON('disenos.json', []);
  estudio = leerJSON('estudio.json', []);
  ajustes = leerJSON('ajustes.json', { tema: 'estrella-belen', logo: false });
  if (!buscarTema(ajustes.tema)) ajustes.tema = 'estrella-belen';
  ajustes.perfiles ||= [];
  ajustes.ia ||= { motor: 'gratis', clave: '', modeloTexto: 'gemini-flash-latest', modeloImagen: 'gemini-3.1-flash-image' };
  if (!ajustes.pin) { ajustes.pin = String(crypto.randomInt(1000, 10000)); guardarJSON('ajustes.json', ajustes); }
  ajustes.salidas ||= SALIDAS_INICIALES;
  // Se quitaron las salidas de OBS y redes (Facebook, vertical, cámara): queda el proyector y las pantallas que agregues
  if (!ajustes.sinOBS) {
    ajustes.salidas = ajustes.salidas.filter(s => !s.obs && !s.camara && s.formato !== 'vertical');
    if (!ajustes.salidas.length) ajustes.salidas = SALIDAS_INICIALES;
    ajustes.sinOBS = true;
    try { guardarJSON('ajustes.json', ajustes); } catch {}
  }
  ajustes.logoCfg ||= { nombre: 'logo_LR_Peten_blanco.png', posicion: 'abajo-izq', tamano: 12 };
  biblias = leerJSON('biblias.json', []);
}

// ---------------------------------------------------------------- Estado en vivo
// Capas, como en ProPresenter: fondo, anuncio (medio a pantalla completa), texto, cuenta regresiva, logo, negro.
let vivo = {
  fondo: null,        // {src, tipo:'imagen'|'video'} o null = usa el fondo del tema
  usarFondoTema: true,
  sinFondo: false,   // F2: el fondo se oculta pero se recuerda cuál era
  medioPausa: false, medioBucle: true,
  anuncio: null,      // {src, tipo}
  texto: null,        // {texto, texto2, ref, ref2, etiqueta}
  siguiente: null,    // texto de la siguiente diapositiva (para el predicador)
  cuenta: null,       // {hasta: ms, titulo}
  logo: false,
  negro: false,
  tema: null,
  version: 0,
};

const clientesSSE = new Set();
let panelesAbiertos = 0;
let estadoPanel = {};
function difundirPanel() {
  const msg = `event: panel\ndata: ${JSON.stringify({ ...estadoPanel, panelAbierto: panelesAbiertos > 0 })}\n\n`;
  for (const res of clientesSSE) { try { res.write(msg); } catch { clientesSSE.delete(res); } }
}
// Estado del video al aire (tiempo, duración, sonido) que reporta el proyector; se reparte al panel y al celular
let estadoMedio = null, ultimoMedio = 0;
// ---------------------------------------------------------------- Mesa de transmisión (escenas, cámaras, audio, destinos)
let ultimoNivel = 0;
function difundirSSE(evento, datos) {
  const msg = `event: ${evento}\ndata: ${JSON.stringify(datos)}\n\n`;
  for (const res of clientesSSE) { try { res.write(msg); } catch { clientesSSE.delete(res); } }
}
const ESCENAS_TIPOS = ['programa', 'camaraLetra', 'camara', 'pip', 'camPip', 'dividida'];
function mesaTx() {
  const t = ajustes.transmision ||= {};
  const m = t.mesa ||= {};
  m.camaras ||= [0, 1, 2].map(() => ({ nombre: '', espejo: false }));
  m.escenas ||= [
    { id: 'e1', nombre: 'Pantalla', tipo: 'programa' },
    { id: 'e2', nombre: 'Cámara + letra', tipo: 'camaraLetra', cam: 0 },
    { id: 'e3', nombre: 'Cámara', tipo: 'camara', cam: 0 },
    { id: 'e4', nombre: 'Pantalla + cámara', tipo: 'pip', cam: 0 },
    { id: 'e5', nombre: 'Cámara + pantalla', tipo: 'camPip', cam: 0 },
    { id: 'e6', nombre: 'Dos cámaras', tipo: 'dividida', cam: 0, cam2: 1 },
  ];
  m.escena ||= 'e1';
  m.transicion ||= 'suave';
  m.audio ||= { entradas: [{ nombre: 'Consola', disp: '', vol: 1, mudo: false }, { nombre: 'Micrófono 2', disp: '', vol: 1, mudo: true }], maestro: 1, limitador: true, retraso: 0 };
  m.destinos ||= {
    tiktok: { nombre: 'TikTok', servidor: '', clave: '', formato: 'vertical', calidad: 'normal' },
    facebook: { nombre: 'Facebook', servidor: 'rtmps://live-api-s.facebook.com:443/rtmp/', clave: '', formato: 'horizontal', calidad: 'normal' },
    youtube: { nombre: 'YouTube', servidor: 'rtmp://a.rtmp.youtube.com/live2', clave: '', formato: 'horizontal', calidad: 'normal' },
  };
  return m;
}
// Lo que ven la Mac y la ventana invisible: las claves nunca salen completas
function mesaPublica(m) {
  const destinos = {};
  for (const [k, d] of Object.entries(m.destinos)) destinos[k] = { ...d, clave: '', tieneClave: !!d.clave, finClave: d.clave ? '…' + String(d.clave).slice(-4) : '' };
  return { ...m, destinos };
}
function cambiarMesa(m, d) {
  const num = (v, a, b, def) => Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : def;
  const txt = (v, n = 120) => String(v == null ? '' : v).slice(0, n);
  if (typeof d.escena === 'string' && m.escenas.some(e => e.id === d.escena)) m.escena = d.escena;
  if (d.transicion === 'suave' || d.transicion === 'corte') m.transicion = d.transicion;
  if (Array.isArray(d.camaras)) m.camaras = [0, 1, 2].map(i => ({ nombre: txt(d.camaras[i] && d.camaras[i].nombre, 200), espejo: !!(d.camaras[i] && d.camaras[i].espejo) }));
  if (Array.isArray(d.escenas)) {
    const es = d.escenas.slice(0, 12).map((e, i) => ({ id: txt(e.id, 20) || 'e' + Date.now().toString(36) + i, nombre: txt(e.nombre, 40) || 'Escena', tipo: ESCENAS_TIPOS.includes(e.tipo) ? e.tipo : 'programa', cam: num(e.cam, 0, 2, 0), cam2: num(e.cam2, 0, 2, 1) }));
    if (es.length) { m.escenas = es; if (!es.some(e => e.id === m.escena)) m.escena = es[0].id; }
  }
  if (d.audio && typeof d.audio === 'object') {
    const a = m.audio;
    if (Array.isArray(d.audio.entradas)) a.entradas = [0, 1].map(i => { const e = d.audio.entradas[i] || {}, v = a.entradas[i] || {}; return { nombre: txt(e.nombre ?? v.nombre, 30), disp: txt(e.disp ?? v.disp, 200), vol: num(e.vol ?? v.vol, 0, 3, 1), mudo: !!(e.mudo ?? v.mudo) }; });
    if ('maestro' in d.audio) a.maestro = num(d.audio.maestro, 0, 3, 1);
    if ('limitador' in d.audio) a.limitador = !!d.audio.limitador;
    if ('retraso' in d.audio) a.retraso = num(d.audio.retraso, 0, 2000, 0);
  }
  if (d.destinos && typeof d.destinos === 'object') {
    for (const [k, v] of Object.entries(d.destinos)) {
      if (!/^[a-z0-9-]{1,20}$/.test(k) || !v || typeof v !== 'object') continue;
      const x = m.destinos[k] ||= { nombre: k, servidor: '', clave: '', formato: 'horizontal', calidad: 'normal' };
      if ('nombre' in v) x.nombre = txt(v.nombre, 30);
      if ('servidor' in v) x.servidor = txt(v.servidor, 300).trim();
      if (typeof v.clave === 'string' && v.clave.trim()) x.clave = v.clave.trim().slice(0, 400); // vacía = no se cambia
      if (v.borrarClave) x.clave = '';
      if (v.formato === 'vertical' || v.formato === 'horizontal') x.formato = v.formato;
      if (v.calidad === 'normal' || v.calidad === 'alta') x.calidad = v.calidad;
    }
  }
}
function difundirTxMesa() { difundirSSE('txMesa', mesaPublica(mesaTx())); }

// Aviso al panel cuando empieza o termina una transmisión en vivo
function difundirTx() {
  const T = global.jcElectron && global.jcElectron.transmision;
  const msg = `event: transmision\ndata: ${JSON.stringify(T ? T.estado() : { activo: false })}\n\n`;
  for (const res of clientesSSE) { try { res.write(msg); } catch { clientesSSE.delete(res); } }
}
function difundirMedio() {
  const msg = `event: medio\ndata: ${JSON.stringify(estadoMedio)}\n\n`;
  for (const res of clientesSSE) { try { res.write(msg); } catch { clientesSSE.delete(res); } }
}
const esLocal = req => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
function difundir() {
  vivo.version++;
  vivo.tema = buscarTema(ajustes.tema) || TEMAS_INCLUIDOS[0];
  vivo.temaBiblia = ajustes.temaBiblia ? buscarTema(ajustes.temaBiblia) || null : null;
  vivo.temaCanciones = ajustes.temaCanciones ? buscarTema(ajustes.temaCanciones) || null : null;
  vivo.logo = !!ajustes.logo;
  vivo.logoCfg = ajustes.logoCfg;
  vivo.marco = ajustes.marco || {};
  vivo.salidas = ajustes.salidas;
  vivo.ajusteMedios = ajustes.ajusteMedios || 'difuminado';
  vivo.forzar = ajustes.forzar || {};
  vivo.audio = ajustes.audio || {};
  const msg = `data: ${JSON.stringify(vivo)}\n\n`;
  for (const res of clientesSSE) { try { res.write(msg); } catch { clientesSSE.delete(res); } }
}

// ---------------------------------------------------------------- Biblia
const LIBROS = ['Génesis', 'Éxodo', 'Levítico', 'Números', 'Deuteronomio', 'Josué', 'Jueces', 'Rut', '1 Samuel',
  '2 Samuel', '1 Reyes', '2 Reyes', '1 Crónicas', '2 Crónicas', 'Esdras', 'Nehemías', 'Ester', 'Job', 'Salmos',
  'Proverbios', 'Eclesiastés', 'Cantares', 'Isaías', 'Jeremías', 'Lamentaciones', 'Ezequiel', 'Daniel', 'Oseas',
  'Joel', 'Amós', 'Abdías', 'Jonás', 'Miqueas', 'Nahúm', 'Habacuc', 'Sofonías', 'Hageo', 'Zacarías', 'Malaquías',
  'Mateo', 'Marcos', 'Lucas', 'Juan', 'Hechos', 'Romanos', '1 Corintios', '2 Corintios', 'Gálatas', 'Efesios',
  'Filipenses', 'Colosenses', '1 Tesalonicenses', '2 Tesalonicenses', '1 Timoteo', '2 Timoteo', 'Tito', 'Filemón',
  'Hebreos', 'Santiago', '1 Pedro', '2 Pedro', '1 Juan', '2 Juan', '3 Juan', 'Judas', 'Apocalipsis'];
const OSIS = ['Gen', 'Exod', 'Lev', 'Num', 'Deut', 'Josh', 'Judg', 'Ruth', '1Sam', '2Sam', '1Kgs', '2Kgs', '1Chr', '2Chr',
  'Ezra', 'Neh', 'Esth', 'Job', 'Ps', 'Prov', 'Eccl', 'Song', 'Isa', 'Jer', 'Lam', 'Ezek', 'Dan', 'Hos', 'Joel', 'Amos',
  'Obad', 'Jonah', 'Mic', 'Nah', 'Hab', 'Zeph', 'Hag', 'Zech', 'Mal', 'Matt', 'Mark', 'Luke', 'John', 'Acts', 'Rom',
  '1Cor', '2Cor', 'Gal', 'Eph', 'Phil', 'Col', '1Thess', '2Thess', '1Tim', '2Tim', 'Titus', 'Phlm', 'Heb', 'Jas', '1Pet',
  '2Pet', '1John', '2John', '3John', 'Jude', 'Rev'];
// Abreviaturas comunes en español que no salen solo por el inicio del nombre
const ALIAS = { gn: 1, ex: 2, lv: 3, nm: 4, dt: 5, jos: 6, jue: 7, jc: 7, rt: 8, sal: 19, sl: 19, pr: 20, prov: 20,
  ec: 21, ct: 22, cnt: 22, is: 23, jr: 24, lm: 25, ez: 26, dn: 27, os: 28, jl: 29, am: 30, abd: 31, jon: 32, mi: 33,
  nah: 34, hab: 35, sof: 36, hag: 37, zac: 38, mal: 39, mt: 40, mr: 41, mc: 41, lc: 42, jn: 43, hch: 44, ro: 45,
  ga: 48, ef: 49, flp: 50, fil: 50, col: 51, tit: 56, flm: 57, heb: 58, stg: 59, sant: 59, jud: 65, ap: 66, apoc: 66 };

const normal = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const LIBROS_N = LIBROS.map(normal);

function buscarLibro(txt) {
  const n = normal(txt);
  if (!n) return 0;
  if (ALIAS[n]) return ALIAS[n];
  // "1jn", "2co", "1 sam"
  const m = n.match(/^([123])(.*)$/);
  if (m) {
    const resto = m[2];
    if (ALIAS[resto]) {
      const base = LIBROS[ALIAS[resto] - 1].replace(/^\d /, '');
      const i = LIBROS.findIndex(l => l === `${m[1]} ${base}`);
      if (i >= 0) return i + 1;
    }
  }
  const i = LIBROS_N.findIndex(l => l.startsWith(n));
  return i >= 0 ? i + 1 : 0;
}

// "Juan 3:16-18", "jn 3 16", "1 co 13", "sal 23:1,4"
function interpretarCita(cita) {
  const t = String(cita).trim().replace(/\s+/g, ' ');
  const m = t.match(/^([123]?\s?[^\d:]+?)\s*(\d+)(?:\s*[:.\s]\s*(\d+)(?:\s*[-–]\s*(\d+))?)?\s*$/);
  if (!m) return null;
  const libro = buscarLibro(m[1]);
  if (!libro) return null;
  const cap = Number(m[2]);
  const v1 = m[3] ? Number(m[3]) : null;
  const v2 = m[4] ? Number(m[4]) : v1;
  return { libro, cap, v1, v2 };
}

function cargarBiblia(abrev) {
  if (cacheBiblia.has(abrev)) return cacheBiblia.get(abrev);
  const info = biblias.find(b => b.abrev === abrev);
  if (!info) return null;
  const datos = JSON.parse(fs.readFileSync(path.join(BIBLIAS, info.archivo), 'utf8'));
  cacheBiblia.set(abrev, datos);
  return datos;
}

function textoCita(abrev, cita) {
  const c = interpretarCita(cita);
  if (!c) return { error: 'No entendí la cita. Prueba así: Juan 3:16 o jn 3 16' };
  const b = cargarBiblia(abrev);
  if (!b) return { error: 'Primero importa una Biblia (botón «Importar Biblia»).' };
  const libro = b.libros[c.libro];
  if (!libro) return { error: `Esta versión no tiene ${LIBROS[c.libro - 1]}.` };
  const capitulo = libro[c.cap];
  if (!capitulo) return { error: `${LIBROS[c.libro - 1]} no tiene capítulo ${c.cap}.` };
  const numeros = Object.keys(capitulo).map(Number).sort((a, b) => a - b);
  const desde = c.v1 || numeros[0];
  const hasta = c.v2 || (c.v1 ? c.v1 : numeros[numeros.length - 1]);
  const versos = numeros.filter(n => n >= desde && n <= hasta).map(n => ({ n, texto: capitulo[n] }));
  if (!versos.length) return { error: `No encontré ese versículo en ${LIBROS[c.libro - 1]} ${c.cap}.` };
  return { libro: LIBROS[c.libro - 1], libroNum: c.libro, cap: c.cap, desde, hasta, version: abrev, versos };
}

// --- Importadores de Biblias: Zefania XML, Beblia XML, OSIS XML, JSON (FreeShow y genéricos), ZIP con cualquiera de ellos
const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
function entidades(t) {
  return t.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (_, e) => e[0] === '#'
    ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1)))
    : (ENTIDADES[e.toLowerCase()] ?? `&${e};`));
}
function limpiar(s) {
  let t = entidades(String(s).replace(/<(note|rf|gr|STYLE)[\s\S]*?<\/\1>/gi, '').replace(/<[^>]+>/g, ''));
  // Algunos archivos traen el texto escapado dos veces (&amp;quot;)
  if (/&(quot|amp|lt|gt|apos|nbsp|#\d+|#x[0-9a-f]+);/i.test(t)) t = entidades(t).replace(/<[^>]+>/g, '');
  return t.replace(/\s+/g, ' ').trim();
}
const atributo = (tag, nombre) => { const m = tag.match(new RegExp(`\\b${nombre}\\s*=\\s*["']([^"']*)["']`, 'i')); return m ? m[1] : null; };

function importarXML(xml) {
  const libros = {};
  let nombre = (xml.match(/<\w+\b[^>]*?\b(?:biblename|translation)\s*=\s*["']([^"']+)["']/i) || [])[1]
    || (xml.match(/<title>([^<]+)<\/title>/i) || [])[1] || '';
  const poner = (l, c, v, t) => {
    if (!l || !c || !v) return;
    const txt = limpiar(t); if (!txt) return;
    ((libros[l] ||= {})[c] ||= {})[v] = txt;
  };
  if (/<BIBLEBOOK/i.test(xml)) { // Zefania
    for (const mb of xml.matchAll(/<BIBLEBOOK\b([^>]*)>([\s\S]*?)<\/BIBLEBOOK>/gi)) {
      const l = Number(atributo(mb[1], 'bnumber'));
      for (const mc of mb[2].matchAll(/<CHAPTER\b([^>]*)>([\s\S]*?)<\/CHAPTER>/gi)) {
        const c = Number(atributo(mc[1], 'cnumber'));
        for (const mv of mc[2].matchAll(/<VERS\b([^>]*)>([\s\S]*?)<\/VERS>/gi)) poner(l, c, Number(atributo(mv[1], 'vnumber')), mv[2]);
      }
    }
  } else if (/osisID\s*=\s*["'][^"']+\.\d+\.\d+/i.test(xml)) { // OSIS
    for (const mv of xml.matchAll(/<verse\b[^>]*osisID\s*=\s*["']([^"'.]+)\.(\d+)\.(\d+)["'][^>]*?(?:\/>([\s\S]*?)<verse\b[^>]*eID[^>]*\/>|>([\s\S]*?)<\/verse>)/gi)) {
      const l = OSIS.findIndex(o => o.toLowerCase() === mv[1].toLowerCase()) + 1;
      poner(l, Number(mv[2]), Number(mv[3]), mv[4] ?? mv[5] ?? '');
    }
  } else if (/<b\s+n\s*=/i.test(xml) && /<c\s+n\s*=/i.test(xml)) { // OpenSong: <b n="Génesis"><c n="1"><v n="1">
    let orden = 0;
    for (const mb of xml.matchAll(/<b\b([^>]*)>([\s\S]*?)<\/b>/gi)) {
      orden++;
      const l = buscarLibro(atributo(mb[1], 'n') || '') || orden;
      for (const mc of mb[2].matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/gi)) {
        const c = Number(atributo(mc[1], 'n'));
        for (const mv of mc[2].matchAll(/<v\b([^>]*)>([\s\S]*?)<\/v>/gi)) poner(l, c, Number(atributo(mv[1], 'n')), mv[2]);
      }
    }
  } else { // Beblia y similares: <book number|bnumber><chapter number><verse number>
    let orden = 0;
    for (const mb of xml.matchAll(/<book\b([^>]*)>([\s\S]*?)<\/book>/gi)) {
      orden++;
      const l = Number(atributo(mb[1], 'number') || atributo(mb[1], 'bnumber') || atributo(mb[1], 'id')) || orden;
      for (const mc of mb[2].matchAll(/<chapter\b([^>]*)>([\s\S]*?)<\/chapter>/gi)) {
        const c = Number(atributo(mc[1], 'number') || atributo(mc[1], 'cnumber'));
        for (const mv of mc[2].matchAll(/<verse\b([^>]*)>([\s\S]*?)<\/verse>/gi)) poner(l, c, Number(atributo(mv[1], 'number') || atributo(mv[1], 'vnumber')), mv[2]);
      }
    }
  }
  return { nombre, libros };
}

// USFM (\id GEN, \c 1, \v 1 ...) y texto plano («Génesis 1:1 En el principio…»)
const USFM = ['GEN', 'EXO', 'LEV', 'NUM', 'DEU', 'JOS', 'JDG', 'RUT', '1SA', '2SA', '1KI', '2KI', '1CH', '2CH', 'EZR', 'NEH', 'EST', 'JOB', 'PSA', 'PRO', 'ECC', 'SNG', 'ISA', 'JER',
  'LAM', 'EZK', 'DAN', 'HOS', 'JOL', 'AMO', 'OBA', 'JON', 'MIC', 'NAM', 'HAB', 'ZEP', 'HAG', 'ZEC', 'MAL', 'MAT', 'MRK', 'LUK', 'JHN', 'ACT', 'ROM', '1CO', '2CO', 'GAL', 'EPH',
  'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT', 'PHM', 'HEB', 'JAS', '1PE', '2PE', '1JN', '2JN', '3JN', 'JUD', 'REV'];
function importarTexto(txt) {
  const libros = {};
  const poner = (l, c, v, t) => { t = limpiar(t); if (l && c && v && t) ((libros[l] ||= {})[c] ||= {})[v] = t; };
  if (/^\\id\s+\w{3}/m.test(txt)) { // USFM
    let l = 0, c = 0;
    for (const linea of txt.split(/\r?\n/)) {
      let m;
      if ((m = linea.match(/^\\id\s+(\w{3})/))) l = USFM.indexOf(m[1].toUpperCase()) + 1;
      else if ((m = linea.match(/^\\c\s+(\d+)/))) c = Number(m[1]);
      else if ((m = linea.match(/^\\v\s+(\d+)\S*\s+(.*)$/))) poner(l, c, Number(m[1]), m[2].replace(/\\f\s[\s\S]*?\\f\*/g, '').replace(/\\x\s[\s\S]*?\\x\*/g, '').replace(/\\w\s([^|\\]*)\|[^\\]*\\w\*/g, '$1').replace(/\\\+?\w+\*?/g, ''));
    }
    return { nombre: '', libros };
  }
  let actual = 0;
  for (const linea of txt.split(/\r?\n/)) { // «Juan 3:16 Porque de tal manera…» o «Juan 3:16	texto»
    const m = linea.match(/^\s*((?:[1-3]\s*)?[^\d\s:][^\d:]*?)\s+(\d+)\s*[:.]\s*(\d+)\s*[\t ]+(.+)$/);
    if (m) { actual = buscarLibro(m[1]) || actual; poner(buscarLibro(m[1]), Number(m[2]), Number(m[3]), m[4]); }
  }
  return { nombre: '', libros };
}

// Biblias en base de datos SQLite: MySword (.bbl.mybible), e-Sword (.bblx), MyBible (.SQLite3) y parecidas
const MYBIBLE = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 190, 220, 230, 240, 250, 260, 290, 300, 310, 330, 340, 350, 360, 370, 380, 390, 400, 410,
  420, 430, 440, 450, 460, 470, 480, 490, 500, 510, 520, 530, 540, 550, 560, 570, 580, 590, 600, 610, 620, 630, 640, 650, 660, 670, 680, 690, 700, 710, 720, 730];
function limpiarRTF(t) {
  return String(t).replace(/\{\\(?:\*|fonttbl|colortbl|stylesheet|info)[^{}]*\}/g, '').replace(/\\'([0-9a-f]{2})/gi, (_, h) => Buffer.from([parseInt(h, 16)]).toString('latin1'))
    .replace(/\\u(-?\d+)\??/g, (_, n) => String.fromCharCode((Number(n) + 65536) % 65536)).replace(/\\[a-z]+-?\d* ?/gi, '').replace(/[{}]/g, '');
}
function importarSQLite(buf, nombreArchivo) {
  let DatabaseSync;
  try { const aviso = process.emitWarning; process.emitWarning = () => {}; ({ DatabaseSync } = require('node:sqlite')); process.emitWarning = aviso; } catch { throw new Error('Para Biblias de MySword, e-Sword o MyBible hace falta Node.js 22.13 o más nuevo. Actualízalo desde nodejs.org.'); }
  const tmp = path.join(os.tmpdir(), 'jc-biblia-' + crypto.randomUUID() + '.db');
  fs.writeFileSync(tmp, buf);
  const db = new DatabaseSync(tmp, { readOnly: true });
  try {
    const tablas = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(t => t.name);
    const cols = t => db.prepare(`PRAGMA table_info("${t}")`).all().map(c => c.name);
    const libros = {};
    let nombre = '';
    const leerInfo = () => {
      for (const t of tablas) {
        const c = cols(t).map(x => x.toLowerCase());
        if (/^details$/i.test(t)) { const r = db.prepare(`SELECT * FROM "${t}" LIMIT 1`).get() || {}; nombre = r.Title || r.title || r.Description || r.Abbreviation || nombre; }
        if (/^info$/i.test(t) && c.includes('name') && c.includes('value')) { const r = db.prepare(`SELECT value FROM "${t}" WHERE name='description'`).get(); if (r) nombre = r.value; }
      }
    };
    leerInfo();
    // MyBible: verses(book_number, chapter, verse, text)
    const tv = tablas.find(t => /^verses$/i.test(t) && cols(t).map(x => x.toLowerCase()).includes('book_number'));
    if (tv) {
      for (const r of db.prepare(`SELECT book_number AS b, chapter AS c, verse AS v, text AS t FROM "${tv}"`).iterate()) {
        const l = MYBIBLE.indexOf(Number(r.b)) + 1;
        const t = limpiar(String(r.t || '').replace(/<f>[\s\S]*?<\/f>/gi, '').replace(/<S>[\s\S]*?<\/S>/g, '').replace(/<n>[\s\S]*?<\/n>/gi, ''));
        if (l && t) ((libros[l] ||= {})[r.c] ||= {})[r.v] = t;
      }
    } else { // MySword / e-Sword: Bible(Book, Chapter, Verse, Scripture) o cualquier tabla parecida
      const tb = tablas.find(t => { const c = cols(t).map(x => x.toLowerCase()); return c.includes('book') && c.includes('chapter') && c.includes('verse') && (c.includes('scripture') || c.includes('text')); });
      if (!tb) throw new Error(`«${nombreArchivo}» es una base de datos, pero no tiene versículos que yo reconozca.`);
      const c = cols(tb), col = n => c.find(x => x.toLowerCase() === n);
      const ctext = col('scripture') || col('text');
      for (const r of db.prepare(`SELECT "${col('book')}" AS b, "${col('chapter')}" AS c, "${col('verse')}" AS v, "${ctext}" AS t FROM "${tb}"`).iterate()) {
        let t = String(r.t || '');
        if (/\\[a-z]+/.test(t)) t = limpiarRTF(t);
        t = limpiar(t.replace(/<RF[^>]*>[\s\S]*?<Rf>/g, '').replace(/<TS>[\s\S]*?<Ts>/g, '').replace(/<W[GH]\d+[^>]*>/g, ''));
        const l = Number(r.b);
        if (l >= 1 && l <= 66 && t) ((libros[l] ||= {})[r.c] ||= {})[r.v] = t;
      }
    }
    return { nombre: limpiar(nombre), libros };
  } finally { try { db.close(); } catch {} fs.rmSync(tmp, { force: true }); }
}

// Texto con cualquier codificación: UTF-8, UTF-16 o Windows/Latin-1 (acentos)
function decodificar(buf) {
  if (buf[0] === 0xFF && buf[1] === 0xFE) return buf.slice(2).toString('utf16le');
  if (buf[0] === 0xFE && buf[1] === 0xFF) { const b = Buffer.from(buf.slice(2)); b.swap16(); return b.toString('utf16le'); }
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^\uFEFF/, ''); }
  catch { try { return new TextDecoder('windows-1252').decode(buf); } catch { return buf.toString('latin1'); } }
}

function importarJSON(txt) {
  let d = JSON.parse(txt.replace(/^﻿/, ''));
  if (Array.isArray(d) && d.length === 2 && typeof d[0] === 'string') d = d[1]; // formato .fsb de FreeShow
  const libros = {};
  const nombre = d.name || d.nombre || d.metadata?.title || '';
  const lista = d.books || d.libros || (Array.isArray(d) ? d : []);
  lista.forEach((b, i) => {
    const l = Number(b.number ?? b.numero ?? b.id) || (i + 1);
    for (const [j, c] of (b.chapters || b.capitulos || []).entries()) {
      const cn = Number(c.number ?? c.numero ?? c.chapter) || (j + 1);
      for (const [k, v] of (c.verses || c.versos || c.versiculos || []).entries()) {
        const vn = Number(v.number ?? v.numero ?? v.verse) || (k + 1);
        const t = limpiar(typeof v === 'string' ? v : (v.text ?? v.texto ?? ''));
        if (t) ((libros[l] ||= {})[cn] ||= {})[vn] = t;
      }
    }
  });
  return { nombre, libros };
}

// ---------------------------------------------------------------- Importar canciones de otros programas
// Holyrics (TXT y JSON), FreeShow (.show), ProPresenter 6 (.pro6) y 7 (.pro), OpenLyrics/OpenLP (.xml),
// CCLI SongSelect (.usr), texto, y ZIP con cualquiera de ellos.
function rtfATexto(rtf) {
  // Lector pequeño de RTF: salta las partes que no son texto (tablas de letras y colores, imágenes…)
  const SALTAR = /^(fonttbl|colortbl|expandedcolortbl|stylesheet|info|pict|listtable|listoverridetable|rsidtbl|generator|xmlnstbl|mmathPr|themedata|colorschememapping|datastore|latentstyles|filetbl|revtbl)$/;
  let out = '', i = 0, pila = [{ saltar: false }], uc = 1;
  const est = () => pila[pila.length - 1];
  while (i < rtf.length) {
    const ch = rtf[i];
    if (ch === '{') { pila.push({ saltar: est().saltar }); i++; continue; }
    if (ch === '}') { if (pila.length > 1) pila.pop(); i++; continue; }
    if (ch === '\\') {
      const n = rtf[i + 1];
      if (n === '\\' || n === '{' || n === '}') { if (!est().saltar) out += n; i += 2; continue; }
      if (n === '*') { est().saltar = true; i += 2; continue; }
      if (n === "'") { if (!est().saltar) out += Buffer.from([parseInt(rtf.substr(i + 2, 2), 16)]).toString('latin1'); i += 4; continue; }
      if (n === '\n' || n === '\r') { if (!est().saltar) out += '\n'; i += 2; continue; }
      const m = /^\\([a-zA-Z]+)(-?\d+)? ?/.exec(rtf.slice(i, i + 40));
      if (!m) { i += 2; continue; }
      const pal = m[1], num = m[2];
      i += m[0].length;
      if (SALTAR.test(pal)) { est().saltar = true; continue; }
      if (est().saltar) continue;
      if (pal === 'par' || pal === 'line' || pal === 'sect' || pal === 'row') out += '\n';
      else if (pal === 'tab') out += ' ';
      else if (pal === 'uc') uc = Number(num) || 1;
      else if (pal === 'u') { out += String.fromCharCode((Number(num) + 65536) % 65536); i += uc; }
      else if (pal === 'emdash') out += '—'; else if (pal === 'endash') out += '–';
      else if (pal === 'lquote' || pal === 'rquote') out += "'"; else if (pal === 'ldblquote' || pal === 'rdblquote') out += '"';
      continue;
    }
    if (ch === '\r' || ch === '\n') { i++; continue; }
    if (!est().saltar) out += ch;
    i++;
  }
  return out.replace(/ /g, ' ').split('\n').map(l => l.trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
const ETIQ_CANCION = [[/^(coro|chorus|refr[aã]o|refrain|estribillo|c)\s*(\d*)$/i, 'Coro'], [/^(verso|verse|estrofa|estrofe|v)\s*(\d*)$/i, 'Verso'], [/^(puente|bridge|ponte|b)\s*(\d*)$/i, 'Puente'],
  [/^(pre-?\s?coro|pre-?\s?chorus|pr[eé]-?\s?refr[aã]o|p)\s*(\d*)$/i, 'Pre-coro'], [/^(intro|introdu[cç][aã]o|i)\s*(\d*)$/i, 'Intro'], [/^(final|outro|ending|e|fim|tag)\s*(\d*)$/i, 'Final'], [/^(interludio|interlude|instrumental)\s*(\d*)$/i, 'Interludio']];
function nombreEtiqueta(t) {
  const x = String(t || '').trim().replace(/[\[\]():]/g, '').trim();
  for (const [re, n] of ETIQ_CANCION) { const m = re.exec(x); if (m) return n + (m[2] ? ' ' + m[2] : ''); }
  return x;
}
// Une partes [{etiqueta, texto}] en la letra de J.C. Lyrics
function letraDePartes(partes) {
  const bloques = [];
  let ultima = null;
  for (const p of partes) {
    const txt = String(p.texto || '').replace(/\r/g, '').split('\n').map(l => l.trim()).join('\n').replace(/\n{2,}/g, '\n').trim();
    if (!txt) continue;
    const et = p.etiqueta ? nombreEtiqueta(p.etiqueta) : '';
    bloques.push((et && et !== ultima ? `[${et}]\n` : '') + txt);
    if (et) ultima = et;
  }
  return bloques.join('\n\n');
}
function cancionesDeTexto(nombre, txt) {
  // Holyrics TXT: 1.ª línea título, 2.ª (opcional) artista, línea en blanco entre diapositivas, [Coro] en su línea
  txt = String(txt).replace(/^﻿/, '').replace(/\r\n?/g, '\n').trim();
  const lineas = txt.split('\n');
  let titulo = path.basename(nombre, path.extname(nombre)).replace(/_/g, ' ').trim(), autor = '', cuerpo = txt;
  if (lineas.length > 2 && lineas[0].trim() && lineas[0].length < 80 && !/^\[/.test(lineas[0])) {
    if (lineas[1].trim() === '') { titulo = lineas[0].trim(); cuerpo = lineas.slice(2).join('\n'); }
    else if (lineas[2] !== undefined && lineas[2].trim() === '' && lineas[1].length < 60) { titulo = lineas[0].trim(); autor = lineas[1].trim(); cuerpo = lineas.slice(3).join('\n'); }
  }
  const partes = cuerpo.split(/\n\s*\n/).map(b => {
    const ls = b.split('\n');
    const m = /^\s*\[([^\]]+)\]\s*$/.exec(ls[0]) || /^\s*\(([^)]+)\)\s*$/.exec(ls[0]);
    return m ? { etiqueta: m[1], texto: ls.slice(1).join('\n') } : { texto: b };
  });
  return [{ titulo, autor, letra: letraDePartes(partes) }];
}
function cancionDeFreeShow(obj, nombre) {
  // FreeShow: ["id", { name, meta, slides: { id: { group, items: [{ lines: [{ text: [{ value }] }] }] } }, layouts: { id: { slides: [{ id }] } } }]
  const show = Array.isArray(obj) ? obj[1] : obj;
  if (!show || !show.slides) return null;
  const capa = show.layouts && (show.layouts[show.settings && show.settings.activeLayout] || Object.values(show.layouts)[0]);
  const orden = capa && Array.isArray(capa.slides) ? capa.slides.map(s => s.id) : Object.keys(show.slides);
  const partes = [];
  const textoDe = sl => (sl.items || []).map(it => (it.lines || []).map(l => (l.text || []).map(t => t.value || '').join('')).join('\n')).filter(Boolean).join('\n');
  for (const id of orden) {
    const sl = show.slides[id]; if (!sl) continue;
    partes.push({ etiqueta: sl.group || '', texto: textoDe(sl) });
    for (const hijo of sl.children || []) { const h = show.slides[hijo]; if (h) partes.push({ etiqueta: sl.group || '', texto: textoDe(h) }); }
  }
  return { titulo: show.name || path.basename(nombre, path.extname(nombre)), autor: (show.meta && (show.meta.artist || show.meta.author)) || '', letra: letraDePartes(partes) };
}
function cancionesDeJSON(nombre, txt) {
  const obj = JSON.parse(String(txt).replace(/^﻿/, ''));
  if (Array.isArray(obj) && obj.length === 2 && typeof obj[0] === 'string' && obj[1] && obj[1].slides) return [cancionDeFreeShow(obj, nombre)];
  if (obj && obj.slides && obj.layouts) return [cancionDeFreeShow(obj, nombre)];
  // Holyrics y otros JSON: una canción o una lista de canciones
  const lista = Array.isArray(obj) ? obj : (obj.songs || obj.musicas || obj.music || obj.lyrics_list || obj.canciones || obj.data || [obj]);
  const out = [];
  for (const c of [].concat(lista)) {
    if (!c || typeof c !== 'object') continue;
    const titulo = c.title || c.titulo || c.name || c.nome || '';
    let letra = '';
    const sl = c.slides || c.paragraphs || c.estrofas || c.lyrics && Array.isArray(c.lyrics) && c.lyrics;
    if (Array.isArray(sl)) letra = letraDePartes(sl.map(s => typeof s === 'string' ? { texto: s } : { etiqueta: s.slide_description || s.description || s.label || s.name || s.group || '', texto: s.text || s.texto || s.content || s.lyrics || '' }));
    else letra = String(c.lyrics || c.letra || c.text || c.content || c.paragraph || '');
    if (/^\s*\[|\n\s*\n/.test(letra) || !Array.isArray(sl)) letra = cancionesDeTexto('x', 'x\n\n' + letra)[0].letra;
    if (titulo && letra.trim()) out.push({ titulo: String(titulo).trim(), autor: String(c.artist || c.author || c.autor || c.artista || '').trim(), letra });
  }
  return out;
}
function cancionesDeXML(nombre, txt) {
  txt = String(txt).replace(/^﻿/, '');
  const ent = t => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, '&');
  // ProPresenter 6
  if (/<RVPresentationDocument/i.test(txt)) {
    const titulo = (/CCLISongTitle="([^"]*)"/.exec(txt) || [])[1] || path.basename(nombre, path.extname(nombre));
    const autor = (/CCLIAuthor="([^"]*)"/.exec(txt) || [])[1] || (/CCLIArtistCredits="([^"]*)"/.exec(txt) || [])[1] || '';
    const partes = [];
    const grupos = txt.split(/<RVSlideGrouping\b/i).slice(1);
    for (const g of grupos.length ? grupos : [txt]) {
      const etiqueta = ent((/^[^>]*\bname="([^"]*)"/i.exec(g) || [])[1] || '');
      for (const d of g.split(/<RVDisplaySlide\b/i).slice(1)) {
        const textos = [];
        for (const m of d.matchAll(/<NSString[^>]*rvXMLIvarName="(RTFData|PlainText)"[^>]*>([^<]*)<\/NSString>/gi)) {
          if (m[1] === 'PlainText' && textos.length) continue;
          try { const raw = Buffer.from(m[2].trim(), 'base64').toString('latin1'); textos.push(m[1] === 'RTFData' ? rtfATexto(raw) : Buffer.from(m[2].trim(), 'base64').toString('utf8')); } catch {}
        }
        if (!textos.length) for (const m of d.matchAll(/\bRTFData="([^"]*)"/gi)) { try { textos.push(rtfATexto(Buffer.from(m[1], 'base64').toString('latin1'))); } catch {} }
        partes.push({ etiqueta, texto: textos.filter(Boolean).join('\n') });
      }
    }
    return [{ titulo: ent(titulo), autor: ent(autor), letra: letraDePartes(partes) }];
  }
  // OpenLyrics (OpenLP, Worship Extreme, etc.)
  if (/<song\b[^>]*openlyrics/i.test(txt) || /<lyrics>[\s\S]*<verse/i.test(txt)) {
    const titulo = ent((/<title(?:\s[^>]*)?>([\s\S]*?)<\/title>/i.exec(txt) || [])[1] || path.basename(nombre, path.extname(nombre))).trim();
    const autor = ent((/<author(?:\s[^>]*)?>([\s\S]*?)<\/author>/i.exec(txt) || [])[1] || '').trim();
    const versos = {}, ordenDef = [];
    for (const m of txt.matchAll(/<verse\b([^>]*)>([\s\S]*?)<\/verse>/gi)) {
      const nm = (/name="([^"]*)"/i.exec(m[1]) || [])[1] || '';
      const cuerpo = [...m[2].matchAll(/<lines\b[^>]*>([\s\S]*?)<\/lines>/gi)].map(l => ent(l[1].replace(/<br\s*\/?>/gi, '\n').replace(/<chord[^>]*\/>/gi, '').replace(/<comment>[\s\S]*?<\/comment>/gi, '').replace(/<[^>]+>/g, ''))).join('\n');
      const letraNombre = { v: 'Verso', c: 'Coro', b: 'Puente', p: 'Pre-coro', i: 'Intro', e: 'Final', o: 'Final' }[nm[0] && nm[0].toLowerCase()] || nm;
      const num = (/\d+/.exec(nm) || [''])[0];
      versos[nm] = { etiqueta: letraNombre + (num && letraNombre !== nm ? ' ' + num : ''), texto: cuerpo };
      ordenDef.push(nm);
    }
    const orden = ((/<verseOrder>([\s\S]*?)<\/verseOrder>/i.exec(txt) || [])[1] || '').trim().split(/\s+/).filter(n => versos[n]);
    return [{ titulo, autor, letra: letraDePartes((orden.length ? orden : ordenDef).map(n => versos[n])) }];
  }
  return [];
}
function cancionesDePro7(nombre, buf) {
  // ProPresenter 7 guarda en binario (protobuf); el texto de cada diapositiva va en RTF adentro
  const s = buf.toString('latin1'), partes = [];
  let i = 0;
  while ((i = s.indexOf('{\\rtf', i)) >= 0) {
    let prof = 0, j = i;
    for (; j < s.length; j++) { const c = s[j]; if (c === '\\') { j++; continue; } if (c === '{') prof++; else if (c === '}') { prof--; if (!prof) break; } }
    const texto = rtfATexto(s.slice(i, j + 1));
    if (texto && !partes.some(p => p.texto === texto)) partes.push({ texto });
    i = j + 1;
  }
  if (!partes.length) throw new Error('No encontré letras en ese archivo de ProPresenter.');
  return [{ titulo: path.basename(nombre, path.extname(nombre)).replace(/_/g, ' '), autor: '', letra: letraDePartes(partes) }];
}
function cancionesDeUSR(nombre, txt) {
  // CCLI SongSelect (.usr): Title=, Author=, Fields=Verse 1/tChorus, Words=línea/nlínea/t…
  const campo = k => (new RegExp('^' + k + '=(.*)$', 'mi').exec(txt) || [])[1] || '';
  const nombres = campo('Fields').split('/t'), letras = campo('Words').split('/t');
  const partes = letras.map((w, k) => ({ etiqueta: nombres[k] || '', texto: w.replace(/\/n/g, '\n') }));
  return [{ titulo: campo('Title') || path.basename(nombre, path.extname(nombre)), autor: campo('Author').replace(/\|/g, ', '), letra: letraDePartes(partes) }];
}
function leerCancionesDe(nombre, buf, profundidad = 0) {
  const ext = path.extname(nombre).toLowerCase();
  if (buf.length > 3 && buf.readUInt32LE(0) === 0x04034b50) {
    if (profundidad > 2) return [];
    const out = [];
    for (const f of leerZIP(buf)) {
      if (BASURA(f.nombre)) continue;
      try { out.push(...leerCancionesDe(f.nombre, f.datos, profundidad + 1)); } catch {}
    }
    return out;
  }
  if (ext === '.pro') return cancionesDePro7(nombre, buf);
  if (['.docx', '.odt', '.rtf', '.doc', '.pages'].includes(ext)) return cancionesDeTexto(nombre, textoDeDocumento(nombre, buf));
  const txt = decodificar(buf);
  if (ext === '.usr' || /^\[File\]/m.test(txt) && /^Words=/m.test(txt)) return cancionesDeUSR(nombre, txt);
  if (/^\s*[\[{]/.test(txt) && ext !== '.txt') { try { return cancionesDeJSON(nombre, txt); } catch {} }
  if (/^\s*</.test(txt)) return cancionesDeXML(nombre, txt);
  return cancionesDeTexto(nombre, txt);
}
// ---- Letras desde Word, RTF, OpenDocument o texto (el PDF se lee en el navegador con pdf.js) ----
function xmlATexto(x, parrafo, salto) {
  const ent = t => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, '&');
  return ent(x.replace(parrafo, '\n').replace(salto, '\n').replace(/<w:tab\/>|<text:tab\/>/g, ' ').replace(/<[^>]+>/g, ''));
}
function textoDeDocumento(nombre, buf) {
  const ext = path.extname(nombre).toLowerCase();
  if (ext === '.docx' || ext === '.odt') {
    const zip = leerZIP(buf);
    if (ext === '.docx') {
      const doc = zip.find(f => f.nombre === 'word/document.xml');
      if (!doc) throw new Error('Ese Word parece dañado.');
      let x = doc.datos.toString('utf8');
      x = x.replace(/<w:delText[^>]*>[\s\S]*?<\/w:delText>/g, '');            // texto borrado con control de cambios
      return xmlATexto(x, /<\/w:p>|<w:p(?:\s[^>]*)?\/>/g, /<w:br[^>]*\/>|<w:cr\/>/g);
    }
    const doc = zip.find(f => f.nombre === 'content.xml');
    if (!doc) throw new Error('Ese documento parece dañado.');
    return xmlATexto(doc.datos.toString('utf8'), /<\/text:p>|<\/text:h>|<text:[ph](?:\s[^>]*)?\/>/g, /<text:line-break\/>/g);
  }
  if (ext === '.rtf') return limpiarRTF(buf.toString('latin1').replace(/\\par[d]?\b ?/g, '\n').replace(/\\line\b ?/g, '\n'));
  if (ext === '.doc' || ext === '.pages' || ext === '.wpd') {
    if (process.platform === 'darwin') {
      const tmp = path.join(os.tmpdir(), 'jc-letra-' + crypto.randomUUID() + ext);
      fs.writeFileSync(tmp, buf);
      try { return require('child_process').execFileSync('/usr/bin/textutil', ['-convert', 'txt', '-stdout', '-encoding', 'UTF-8', tmp], { timeout: 20000 }).toString('utf8'); }
      catch { throw new Error(`No pude leer ${nombre}. Ábrelo en Word y guárdalo como .docx.`); }
      finally { try { fs.unlinkSync(tmp); } catch {} }
    }
    throw new Error(`Los .doc antiguos no se pueden leer aquí. Ábrelo en Word y usa «Guardar como → .docx».`);
  }
  return decodificar(buf);   // .txt y parecidos
}
function leerZIP(buf) {
  const archivos = [];
  let fin = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { fin = i; break; }
  if (fin < 0) throw new Error('El ZIP parece dañado.');
  const total = buf.readUInt16LE(fin + 10);
  let p = buf.readUInt32LE(fin + 16);
  for (let n = 0; n < total; n++) {
    const metodo = buf.readUInt16LE(p + 10);
    const comp = buf.readUInt32LE(p + 20);
    const largoNombre = buf.readUInt16LE(p + 28), extra = buf.readUInt16LE(p + 30), coment = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const modo = buf.readUInt32LE(p + 38) >>> 16; // permisos de Unix (para que la app de Mac siga siendo ejecutable)
    const nombre = buf.slice(p + 46, p + 46 + largoNombre).toString('utf8');
    const ini = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const datos = buf.slice(ini, ini + comp);
    if (!nombre.endsWith('/') && !nombre.startsWith('__MACOSX')) {
      if (metodo === 0) archivos.push({ nombre, datos, modo });
      else if (metodo === 8) archivos.push({ nombre, datos: zlib.inflateRawSync(datos), modo });
      else throw new Error('Ese ZIP usa una compresión especial. Descomprímelo y vuelve a comprimirlo con clic derecho → «Comprimir».');
    }
    p += 46 + largoNombre + extra + coment;
  }
  return archivos;
}

// Lee un archivo de Biblia de cualquier formato conocido → { nombre, libros }
function leerBibliaDe(nombreArchivo, buf) {
  if (buf.slice(0, 16).toString('latin1') === 'SQLite format 3\0') return importarSQLite(buf, nombreArchivo);
  const txt = decodificar(buf);
  if (/^\s*[\[{]/.test(txt)) return importarJSON(txt);
  if (/^\s*</.test(txt)) return importarXML(txt);
  return importarTexto(txt);
}
// Siglas conocidas a partir del nombre del archivo o de la Biblia
const SIGLAS_BIBLIA = [
  [/reina.?valera.?(19)?60|rvr?.?1960|rv60/i, 'RVR1960'], [/reina.?valera.?(19)?09|rv.?1909/i, 'RV1909'], [/reina.?valera.?(19)?95|rvr?.?1995/i, 'RVR1995'],
  [/reina.?valera.?contempor|^rvc$/i, 'RVC'], [/reina.?valera.?g[oó]mez|rvg/i, 'RVG'], [/reina.?valera.?actualizada|rva.?2015/i, 'RVA2015'],
  [/nueva.?versi[oó]n.?internacional|^nvi$/i, 'NVI'], [/nueva.?traducci[oó]n.?viviente|^ntv$/i, 'NTV'], [/dios.?habla.?hoy|^dhh$/i, 'DHH'],
  [/traducci[oó]n.?en.?lenguaje.?actual|^tla$/i, 'TLA'], [/palabra.?de.?dios.?para.?todos|^pdt$/i, 'PDT'],
  [/nueva.?biblia.?de.?las.?am[eé]ricas|^nbla$/i, 'NBLA'], [/biblia.?de.?las.?am[eé]ricas|^lbla$/i, 'LBLA'],
  [/nueva.?biblia.?latinoamericana.?de.?hoy|nueva.?biblia.?de.?los.?hispanos|^nblh$/i, 'NBLH'], [/biblia.?latinoamericana.?de.?hoy/i, 'BLH'],
  [/latinoamericana.?95|^bl95$/i, 'BL95'], [/nueva.?biblia.?de.?jerusal[eé]n|^nbj$/i, 'NBJ'], [/biblia.?de.?jerusal[eé]n|jerusal[eé]n/i, 'BJ'],
  [/nueva.?biblia.?viva|^nbv$/i, 'NBV'], [/biblia.?textual|^btx/i, 'BTX'], [/jubilee|jbs/i, 'JBS'], [/king.?james|^kjv$/i, 'KJV'],
];
function huellaBiblia(libros) {
  const muestra = [libros[1]?.[1]?.[1], libros[19]?.[23]?.[1], libros[43]?.[3]?.[16], libros[66]?.[22]?.[21]].join('|');
  let n = 0; for (const l in libros) for (const c in libros[l]) n += Object.keys(libros[l][c]).length;
  return crypto.createHash('sha1').update(muestra + '#' + n).digest('hex').slice(0, 16);
}
function guardarBibliaNueva(nombreArchivo, datos) {
  const ext = path.extname(nombreArchivo).toLowerCase();
  const nLibros = Object.keys(datos.libros).length;
  const base = path.basename(nombreArchivo, ext).replace(/[_]+/g, ' ').trim();
  // ¿Ya está? (mismo texto con otro nombre)
  const huella = huellaBiblia(datos.libros);
  const igual = biblias.find(b => b.huella === huella);
  if (igual) return [{ ...igual, repetida: true, de: base }];
  let nombre = (datos.nombre && !/^(bible|biblia|untitled|xmlbible)$/i.test(datos.nombre) ? datos.nombre : base);
  const sigla = SIGLAS_BIBLIA.find(([re]) => re.test(base) || re.test(nombre))?.[1];
  const NOMBRE_DE = { RVR1960: 'Reina-Valera 1960', RVC: 'Reina-Valera Contemporánea', NVI: 'Nueva Versión Internacional', NTV: 'Nueva Traducción Viviente', DHH: 'Dios Habla Hoy', TLA: 'Traducción en Lenguaje Actual', LBLA: 'La Biblia de las Américas', NBLA: 'Nueva Biblia de las Américas', PDT: 'Palabra de Dios para Todos', KJV: 'King James Version' };
  if (sigla && NOMBRE_DE[sigla] && nombre.replace(/[^A-Z0-9]/gi, '').toUpperCase() === sigla) nombre = NOMBRE_DE[sigla];
  const abrev = (sigla || base.match(/rv\s*-?\s*1960|rvr\s*1960|rv60|tla|nvi|ntv|dhh|lbla|rv1909|rva/i)?.[0] || base).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || 'BIBLIA';
  let final = abrev, n = 2;
  while (biblias.some(b => b.abrev === final)) final = abrev + n++;
  const archivo = `${final}.json`;
  fs.writeFileSync(path.join(BIBLIAS, archivo), JSON.stringify({ nombre, libros: datos.libros }));
  const info = { abrev: final, nombre, archivo, libros: nLibros, huella };
  biblias.push(info);
  guardarJSON('biblias.json', biblias);
  return [info];
}
// RAR y 7z: se abren con el «tar» que traen macOS y Windows 10/11 (bsdtar)
function abrirConTar(buf, ext) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jc-biblias-'));
  const arch = path.join(tmp, 'archivo' + ext);
  fs.writeFileSync(arch, buf);
  const dir = path.join(tmp, 'x'); fs.mkdirSync(dir);
  const cp = require('child_process');
  const candidatos = process.platform === 'win32' ? [path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'), 'tar'] : ['/usr/bin/bsdtar', 'bsdtar', '/usr/bin/tar', 'tar'];
  let ok = false;
  for (const t of candidatos) { try { cp.execFileSync(t, ['-xf', arch, '-C', dir], { stdio: 'ignore', timeout: 120000 }); ok = true; break; } catch {} }
  const archivos = [];
  const recorrer = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const r = path.join(d, e.name); if (e.isDirectory()) recorrer(r); else archivos.push({ nombre: path.relative(dir, r).split(path.sep).join('/'), datos: fs.readFileSync(r) }); } };
  try { recorrer(dir); } catch {}
  fs.rmSync(tmp, { recursive: true, force: true });
  if (!ok || !archivos.length) throw new Error(`No pude abrir ese ${ext.slice(1).toUpperCase()} en esta computadora. Descomprímelo (doble clic) y arrastra la carpeta o un ZIP.`);
  return archivos;
}
const BASURA = n => { const b = path.basename(n); return n.startsWith('__MACOSX') || b.startsWith('._') || b === '.DS_Store' || /^(thumbs\.db|desktop\.ini|readme.*|license.*|leeme.*)$/i.test(b) || /\.(png|jpe?g|gif|pdf|html?|css|js|md|ini|exe|dll)$/i.test(b); };
function importarArchivoBiblia(nombreArchivo, buf, profundidad = 0) {
  const esZip = buf.readUInt32LE(0) === 0x04034b50;
  const esRar = buf.slice(0, 4).toString('latin1') === 'Rar!', es7z = buf.slice(0, 6).toString('latin1') === '7z\xBC\xAF\x27\x1C';
  if (esZip || esRar || es7z) {
    if (profundidad > 2) return [];
    const res = [], errores = [], sueltas = [];
    const contenido = esZip ? leerZIP(buf) : abrirConTar(buf, esRar ? '.rar' : '.7z');
    for (const f of contenido) {
      if (BASURA(f.nombre)) continue;
      try {
        if (f.datos.length > 6 && (f.datos.readUInt32LE(0) === 0x04034b50 || f.datos.slice(0, 4).toString('latin1') === 'Rar!')) { res.push(...importarArchivoBiblia(path.basename(f.nombre), f.datos, profundidad + 1)); continue; }
        const d = leerBibliaDe(f.nombre, f.datos);
        if (Object.keys(d.libros).length) sueltas.push({ nombre: f.nombre, d });
      } catch (e) { errores.push(`${path.basename(f.nombre)}: ${e.message}`); }
    }
    // Una Biblia partida en un archivo por libro (o por testamento) → se une en una sola
    const todosLibros = sueltas.flatMap(x => Object.keys(x.d.libros));
    const separados = new Set(todosLibros).size === todosLibros.length; // ningún libro se repite entre archivos
    if (sueltas.length >= 2 && separados) {
      const libros = {};
      for (const x of sueltas) Object.assign(libros, x.d.libros);
      res.push(...guardarBibliaNueva(nombreArchivo, { nombre: sueltas.find(x => x.d.nombre)?.d.nombre || path.basename(nombreArchivo, path.extname(nombreArchivo)), libros }));
    } else for (const x of sueltas) res.push(...guardarBibliaNueva(path.basename(x.nombre), x.d));
    if (!res.length) throw new Error('El archivo comprimido no trae Biblias que yo reconozca' + (errores.length ? ': ' + errores.slice(0, 3).join(' · ') : '.') + ' Mándame el archivo y agrego su formato.');
    return res;
  }
  const d = leerBibliaDe(nombreArchivo, buf);
  if (!Object.keys(d.libros).length) throw new Error(`No encontré versículos en «${nombreArchivo}». Puedo leer Zefania, OSIS, Beblia, OpenSong, USFM, FreeShow, MySword, e-Sword, MyBible, JSON y texto. Mándame el archivo y agrego su formato.`);
  return guardarBibliaNueva(nombreArchivo, d);
}

// ---------------------------------------------------------------- HTTP
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime',
  '.m4v': 'video/mp4', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.opus': 'audio/ogg', '.txt': 'text/plain; charset=utf-8' };
// ---- Que la app nunca se caiga por un error: se anota y sigue funcionando
const REGISTRO = path.join(DATOS, 'registro-errores.log');
function registrarError(donde, e) {
  const linea = `${new Date().toISOString()} [${VERSION}] ${donde}: ${(e && (e.stack || e.message)) || e}\n`;
  try { console.error(linea); fs.mkdirSync(DATOS, { recursive: true }); fs.appendFileSync(REGISTRO, linea); const st = fs.statSync(REGISTRO); if (st.size > 512 * 1024) fs.writeFileSync(REGISTRO, fs.readFileSync(REGISTRO, 'utf8').slice(-200 * 1024)); } catch {}
}
process.on('uncaughtException', e => { if (e && e.code === 'EADDRINUSE') { console.error(`\n  El puerto ya está en uso: J.C. Lyrics ya está abierta.\n`); process.exit(1); } registrarError('error no controlado', e); });
process.on('unhandledRejection', e => registrarError('promesa', e));
const esVideo = n => /\.(mp4|webm|mov|m4v)$/i.test(n);
const esImagen = n => /\.(png|jpe?g|gif|webp|svg)$/i.test(n);

function enviarArchivo(req, res, archivo) {
  fs.stat(archivo, (err, st) => {
    try {
      if (err || !st.isFile()) { res.writeHead(404); return res.end('No encontrado'); }
      const tipo = TIPOS[path.extname(archivo).toLowerCase()] || 'application/octet-stream';
      const rango = req.headers.range;
      const flujo = (op) => { const f = fs.createReadStream(archivo, op); f.on('error', () => { try { res.destroy(); } catch {} }); res.on('close', () => f.destroy()); f.pipe(res); };
      if (rango && (esVideo(archivo) || /^audio\//.test(tipo)) && st.size > 0) { // videos y audio necesitan rangos para adelantar y repetir
        const m = /bytes=(\d*)-(\d*)/.exec(rango) || [];
        let ini = m[1] === '' || m[1] == null ? NaN : Number(m[1]), fin = m[2] ? Number(m[2]) : st.size - 1;
        if (Number.isNaN(ini)) { ini = Math.max(0, st.size - (Number(m[2]) || 0)); fin = st.size - 1; } // «bytes=-500»: los últimos 500
        fin = Math.min(fin, st.size - 1);
        if (!(ini >= 0) || ini > fin) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
        res.writeHead(206, { 'Content-Type': tipo, 'Content-Range': `bytes ${ini}-${fin}/${st.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': fin - ini + 1 });
        return flujo({ start: ini, end: fin });
      }
      res.writeHead(200, { 'Content-Type': tipo, 'Content-Length': st.size, 'Cache-Control': 'no-cache', 'Accept-Ranges': 'bytes' });
      flujo();
    } catch (e) { registrarError('archivo', e); try { if (!res.headersSent) res.writeHead(500); res.end(); } catch {} }
  });
}

const json = (res, obj, codigo = 200) => { res.writeHead(codigo, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); };
function leerCuerpo(req, limite = 200 * 1024 * 1024) {
  return new Promise((ok, mal) => {
    const partes = []; let total = 0;
    req.on('data', c => { total += c.length; if (total > limite) { mal(new Error('Archivo demasiado grande')); req.destroy(); } else partes.push(c); });
    req.on('end', () => ok(Buffer.concat(partes)));
    req.on('error', mal);
  });
}
const cuerpoJSON = async req => JSON.parse((await leerCuerpo(req, 20 * 1024 * 1024)).toString('utf8') || '{}');
const nombreSeguro = n => path.basename(decodeURIComponent(n)).replace(/[^\p{L}\p{N} ._()-]/gu, '_');

function listaMedios() {
  const archivos = fs.readdirSync(MEDIOS).filter(n => esImagen(n) || esVideo(n)).sort((a, b) => a.localeCompare(b, 'es'))
    .map(n => ({ nombre: n, tipo: esVideo(n) ? 'video' : 'imagen', src: `/medios/${encodeURIComponent(n)}` }));
  const yt = youtube.map(v => ({ nombre: 'yt:' + v.id, titulo: v.titulo, tipo: 'youtube', src: v.id, miniatura: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg` }));
  return [...archivos, ...yt];
}

// Videos de YouTube guardados por link
function idYouTube(texto) {
  const t = String(texto || '').trim();
  const m = t.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/i) || t.match(/^([\w-]{11})$/);
  return m ? m[1] : null;
}
async function tituloYouTube(id) {
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 5000);
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}`, { signal: ctl.signal });
    clearTimeout(t);
    if (r.ok) return (await r.json()).title || null;
  } catch {}
  return null;
}
// Fuentes que sube el usuario (.ttf, .otf, .woff, .woff2)
const esFuente = n => /\.(ttf|otf|woff2?)$/i.test(n);
function listaFuentes() {
  return fs.readdirSync(FUENTES).filter(esFuente).sort().map(a => ({ archivo: a, nombre: a.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\s+(Regular|Normal)$/i, '').trim() }));
}
function cssFuentes() {
  const fmt = { ttf: 'truetype', otf: 'opentype', woff: 'woff', woff2: 'woff2' };
  return listaFuentes().map(f => `@font-face { font-family: '${f.nombre.replace(/'/g, '')}'; src: url('/fuentes-propias/${encodeURIComponent(f.archivo)}') format('${fmt[f.archivo.split('.').pop().toLowerCase()]}'); }`).join('\n') + '\n';
}

function listaLogos() {
  return fs.readdirSync(LOGOS).filter(esImagen).sort((a, b) => a.localeCompare(b, 'es'))
    .map(n => ({ nombre: n, src: `/logos/${encodeURIComponent(n)}` }));
}

// Guarda un archivo nuevo en Multimedia sin pisar otro con el mismo nombre. Devuelve el nombre final.
// ---------------------------------------------------------------- Spotify (reproductor dentro de la app)
// Se usa la cuenta del usuario con su propio «Client ID» de developer.spotify.com (gratis). El código PKCE no necesita clave secreta.
const SPOTIFY_ARCH = path.join(DATOS, 'spotify.json');
const SPOTIFY_PERMISOS = 'streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state user-read-currently-playing playlist-read-private playlist-read-collaborative user-library-read';
const redirSpotify = () => `http://127.0.0.1:${PUERTO}/spotify`;
let spotifyPendiente = null; // { verificador, estado }
const leerSpotify = () => { try { return JSON.parse(fs.readFileSync(SPOTIFY_ARCH, 'utf8')); } catch { return {}; } };
const guardarSpotify = d => { fs.mkdirSync(DATOS, { recursive: true }); fs.writeFileSync(SPOTIFY_ARCH, JSON.stringify(d)); };
async function pedirTokenSpotify(campos) {
  const r = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(campos), signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_description || j.error || `Spotify respondió ${r.status}`);
  return j;
}
async function tokenSpotify() {
  const d = leerSpotify();
  if (!d.clientId || !d.refresh) return null;
  if (d.access && d.vence > Date.now() + 60000) return d;
  const j = await pedirTokenSpotify({ grant_type: 'refresh_token', refresh_token: d.refresh, client_id: d.clientId });
  d.access = j.access_token; d.vence = Date.now() + (j.expires_in || 3600) * 1000; if (j.refresh_token) d.refresh = j.refresh_token;
  guardarSpotify(d);
  return d;
}
async function apiSpotify(req, res, p, m, url) {
  if (!esLocal(req)) return json(res, { error: 'Spotify solo se maneja desde la computadora.' }, 403);
  if (p === '/api/spotify/estado') {
    const d = leerSpotify();
    return json(res, { clientId: d.clientId || '', conectado: !!d.refresh, redirect: redirSpotify() });
  }
  if (p === '/api/spotify/config' && m === 'POST') {
    const b = await cuerpoJSON(req); const id = String(b.clientId || '').trim();
    if (!/^[0-9a-f]{32}$/i.test(id)) return json(res, { error: 'El Client ID son 32 letras y números. Cópialo de tu app en developer.spotify.com.' }, 400);
    const d = leerSpotify(); if (d.clientId !== id) { delete d.refresh; delete d.access; } d.clientId = id; guardarSpotify(d);
    return json(res, { ok: true });
  }
  if (p === '/api/spotify/login') {
    const d = leerSpotify();
    if (!d.clientId) { res.writeHead(302, { Location: '/' }); return res.end(); }
    const verificador = crypto.randomBytes(48).toString('base64url'), estado = crypto.randomBytes(12).toString('hex');
    spotifyPendiente = { verificador, estado };
    const reto = crypto.createHash('sha256').update(verificador).digest('base64url');
    const q = new URLSearchParams({ response_type: 'code', client_id: d.clientId, scope: SPOTIFY_PERMISOS, redirect_uri: redirSpotify(), state: estado, code_challenge_method: 'S256', code_challenge: reto, show_dialog: 'false' });
    res.writeHead(302, { Location: 'https://accounts.spotify.com/authorize?' + q });
    return res.end();
  }
  if (p === '/api/spotify/token') {
    try { const d = await tokenSpotify(); return json(res, d ? { access_token: d.access, vence: d.vence } : { conectado: false }); }
    catch (e) { return json(res, { error: 'No pude renovar la sesión de Spotify: ' + e.message + '. Conéctala de nuevo.', conectado: false }, 400); }
  }
  if (p === '/api/spotify/salir' && m === 'POST') {
    const d = leerSpotify(); delete d.refresh; delete d.access; guardarSpotify(d);
    return json(res, { ok: true });
  }
  return json(res, { error: 'No existe' }, 404);
}
async function volverDeSpotify(req, res, url) {
  const pagina = (ok, msg) => { res.writeHead(ok ? 200 : 400, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(`<!doctype html><meta charset="utf-8"><title>Spotify · J.C. Lyrics</title><body style="font:18px system-ui;background:#121212;color:#fff;display:grid;place-items:center;height:100vh;margin:0;text-align:center"><div><div style="font-size:54px">${ok ? '✓' : '⚠'}</div><p>${msg}</p><p style="color:#aaa;font-size:14px">Puedes cerrar esta ventana.</p></div><script>setTimeout(() => window.close(), ${ok ? 1500 : 60000})</script>`); };
  const code = url.searchParams.get('code'), estado = url.searchParams.get('state'), error = url.searchParams.get('error');
  if (error) return pagina(false, error === 'access_denied' ? 'No diste permiso a J.C. Lyrics en Spotify.' : 'Spotify dijo: ' + error);
  if (!spotifyPendiente || estado !== spotifyPendiente.estado) return pagina(false, 'Este enlace ya se usó. Vuelve a pulsar «Conectar Spotify» en J.C. Lyrics.');
  try {
    const d = leerSpotify();
    const j = await pedirTokenSpotify({ grant_type: 'authorization_code', code, redirect_uri: redirSpotify(), client_id: d.clientId, code_verifier: spotifyPendiente.verificador });
    spotifyPendiente = null;
    d.access = j.access_token; d.refresh = j.refresh_token; d.vence = Date.now() + (j.expires_in || 3600) * 1000;
    guardarSpotify(d);
    const msg = `event: spotify\ndata: {"conectado":true}\n\n`;
    for (const r of clientesSSE) { try { r.write(msg); } catch {} }
    return pagina(true, '¡Spotify quedó conectado con J.C. Lyrics!');
  } catch (e) { registrarError('spotify', e); return pagina(false, 'No se pudo conectar: ' + e.message); }
}
function listaMusica() {
  try { return fs.readdirSync(MUSICA).filter(n => /\.(mp3|m4a|aac|wav|ogg|flac|opus)$/i.test(n)).sort((a, b) => a.localeCompare(b, 'es')); } catch { return []; }
}
function guardarMedioDesde(nombre, escribir) {
  const limpio = nombreSeguro(nombre);
  let final = limpio, n = 2;
  while (fs.existsSync(path.join(MEDIOS, final))) final = limpio.replace(/(\.[^.]+)$/, ` (${n++})$1`);
  escribir(path.join(MEDIOS, final));
  return final;
}

// ---------------------------------------------------------------- Google Drive
// 1) Carpeta de «Google Drive para escritorio» en esta computadora (se detecta sola)
function raicesDrive() {
  const casa = os.homedir(), res = [];
  const agregar = (ruta, nombre) => { try { if (ruta && fs.existsSync(ruta) && fs.statSync(ruta).isDirectory() && !res.some(r => r.ruta === ruta)) res.push({ ruta, nombre }); } catch {} };
  if (ajustes.carpetaDrive) agregar(ajustes.carpetaDrive, 'Carpeta elegida');
  try { // Mac: ~/Library/CloudStorage/GoogleDrive-correo/Mi unidad
    const cs = path.join(casa, 'Library', 'CloudStorage');
    for (const d of fs.existsSync(cs) ? fs.readdirSync(cs) : []) if (/^GoogleDrive/i.test(d)) {
      const base = path.join(cs, d);
      for (const u of ['Mi unidad', 'My Drive']) agregar(path.join(base, u), `Google Drive (${d.replace(/^GoogleDrive-?/i, '') || 'Mac'})`);
      agregar(base, 'Google Drive');
    }
  } catch {}
  if (process.platform === 'win32') { // Windows: unidad G: (u otra letra) con «Mi unidad»
    for (const l of 'GHIJKLMNOPDEF') for (const u of ['Mi unidad', 'My Drive']) agregar(`${l}:\\${u}`, `Google Drive (${l}:)`);
  }
  for (const u of ['Google Drive', 'GoogleDrive', 'Mi unidad', 'My Drive']) agregar(path.join(casa, u), 'Google Drive');
  return res;
}
function rutaPermitida(ruta) {
  if (!ruta) return null;
  const r = path.resolve(String(ruta));
  return raicesDrive().some(x => r === x.ruta || r.startsWith(x.ruta.endsWith(path.sep) ? x.ruta : x.ruta + path.sep)) ? r : null;
}
// 2) Link compartido («Cualquier persona con el enlace»): archivo o carpeta
async function traer(url, ms = 60000, servicio = 'Google Drive') {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { redirect: 'follow', signal: ctl.signal, headers: { 'User-Agent': 'Mozilla/5.0 J.C. Lyrics' } }); }
  catch (e) { throw new Error(e.name === 'AbortError' ? `${servicio} tardó demasiado en responder.` : `No hay conexión a internet o ${servicio} no respondió.`); }
  finally { clearTimeout(t); }
}
const EXT_TIPO = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'video/mp4': '.mp4', 'video/webm': '.webm', 'video/quicktime': '.mov' };
async function bajarArchivoDrive(id, nombreSugerido) {
  const intentos = [`https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`, `https://drive.google.com/uc?export=download&id=${id}`];
  for (let u of intentos) {
    let r = await traer(u, 10 * 60000);
    let tipo = (r.headers.get('content-type') || '').split(';')[0];
    if (r.ok && tipo === 'text/html') { // página de aviso (archivo grande): buscar el botón «Descargar de todos modos»
      const html = await r.text();
      const uuid = (html.match(/name="uuid"\s+value="([^"]+)"/) || [])[1];
      if (!uuid) continue;
      r = await traer(`https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t&uuid=${uuid}`, 10 * 60000);
      tipo = (r.headers.get('content-type') || '').split(';')[0];
    }
    if (!r.ok || tipo === 'text/html') continue;
    const cd = r.headers.get('content-disposition') || '';
    let nombre = decodeURIComponent((cd.match(/filename\*=UTF-8''([^;]+)/i) || [])[1] || '') || (cd.match(/filename="([^"]+)"/i) || [])[1] || nombreSugerido || `Drive ${id.slice(0, 6)}`;
    if (!esImagen(nombre) && !esVideo(nombre)) nombre += EXT_TIPO[tipo] || '';
    if (!esImagen(nombre) && !esVideo(nombre)) throw new Error(`«${nombre}» no es una imagen ni un video.`);
    const buf = Buffer.from(await r.arrayBuffer());
    return guardarMedioDesde(nombre, dest => fs.writeFileSync(dest, buf));
  }
  throw new Error('No pude descargarlo. En Drive, pulsa «Compartir» y cambia el acceso a «Cualquier persona con el enlace».');
}
async function importarDeDrive(enlace) {
  const carpeta = (enlace.match(/\/folders\/([\w-]{15,})/) || [])[1];
  if (carpeta) {
    const r = await traer(`https://drive.google.com/embeddedfolderview?id=${carpeta}`);
    if (!r.ok) throw new Error('No pude abrir esa carpeta. Compártela como «Cualquier persona con el enlace».');
    const html = await r.text();
    const items = [];
    for (const mm of html.matchAll(/<div class="flip-entry" id="entry-([\w-]+)"[\s\S]*?<div class="flip-entry-title">([^<]*)<\/div>/g)) items.push({ id: mm[1], nombre: mm[2].replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"') });
    const medios = items.filter(x => esImagen(x.nombre) || esVideo(x.nombre)).slice(0, 60);
    if (!medios.length) throw new Error(items.length ? 'Esa carpeta no tiene imágenes ni videos (las subcarpetas no se abren).' : 'La carpeta está vacía o no es pública.');
    const nombres = [];
    for (const x of medios) { try { nombres.push(await bajarArchivoDrive(x.id, x.nombre)); } catch {} }
    if (!nombres.length) throw new Error('No pude descargar los archivos de esa carpeta.');
    return nombres;
  }
  if (/docs\.google\.com\/(presentation|document|spreadsheets)/.test(enlace)) throw new Error('Ese link es de Google Slides, Docs o Sheets. Descárgalo como imágenes (o súbelo a Drive como JPG/PNG) y pega ese link.');
  const id = (enlace.match(/\/d\/([\w-]{15,})/) || enlace.match(/[?&]id=([\w-]{15,})/) || [])[1];
  if (!id) throw new Error('No reconozco ese link de Google Drive. En Drive: clic derecho → Compartir → Copiar enlace.');
  return [await bajarArchivoDrive(id)];
}

// ---------------------------------------------------------------- Inteligencia artificial
// Gratis y sin cuenta: Pollinations. Con clave propia de Google AI Studio: Gemini.
const ESTILO_FONDO = 'church worship background, cinematic, soft light, high quality, no text, no letters, no words, no watermark, 16:9';
async function geminiPedir(modelo, cuerpo) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': ajustes.ia.clave }, body: JSON.stringify(cuerpo) }).catch(() => { throw new Error('No hay conexión a internet.'); });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(r.status === 400 && /API key/i.test(JSON.stringify(d)) ? 'La clave de Gemini no es válida. Revísala en «Ajustes de IA».'
    : r.status === 404 ? `Gemini no tiene el modelo «${modelo}». Cámbialo en «Ajustes de IA».`
    : r.status === 429 ? 'Gemini dice que llegaste al límite gratis por ahora. Prueba en un rato o usa el motor gratis.'
    : 'Gemini respondió con un error: ' + ((d.error && d.error.message) || r.status));
  return d;
}
async function imagenIA(prompt, vertical) {
  if (!prompt.trim()) throw new Error('Describe el fondo o anuncio que quieres.');
  const texto = `${prompt.trim()}. ${ESTILO_FONDO}`;
  const corto = 'IA - ' + prompt.trim().replace(/[^\p{L}\p{N} ]/gu, '').slice(0, 40).trim();
  if (ajustes.ia.motor === 'gemini' && ajustes.ia.clave) {
    const d = await geminiPedir(ajustes.ia.modeloImagen || 'gemini-3.1-flash-image', { contents: [{ parts: [{ text: texto }] }],
      generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: vertical ? '9:16' : '16:9' } } });
    const parte = ((d.candidates || [])[0]?.content?.parts || []).find(x => x.inlineData && !x.thought);
    if (!parte) throw new Error('Gemini no devolvió ninguna imagen. Prueba con otra descripción.');
    const ext = /png/.test(parte.inlineData.mimeType) ? '.png' : '.jpg';
    return guardarMedioDesde(corto + ext, dest => fs.writeFileSync(dest, Buffer.from(parte.inlineData.data, 'base64')));
  }
  const [w, h] = vertical ? [576, 1024] : [1024, 576];
  const r = await traer(`https://image.pollinations.ai/prompt/${encodeURIComponent(texto)}?width=${w}&height=${h}&seed=${crypto.randomInt(1, 999999)}&safe=true`, 120000, 'el servicio de imágenes');
  if (r.status === 402 || r.status === 429) throw new Error('El servicio gratis pide esperar un minuto entre imagen e imagen. Intenta de nuevo en un momento.');
  if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) throw new Error('El servicio gratis de imágenes no respondió. Intenta otra vez en un rato.');
  const buf = Buffer.from(await r.arrayBuffer());
  return guardarMedioDesde(corto + '.jpg', dest => fs.writeFileSync(dest, buf));
}
async function textoIA(pedido) {
  if (!pedido.trim()) throw new Error('Cuéntame de qué es el anuncio.');
  const sistema = 'Eres el encargado de anuncios de una iglesia cristiana evangélica en Guatemala. Escribe en español, con tono cálido y breve. ' +
    'Responde SOLO un JSON con: "titulo" (máximo 5 palabras), "subtitulo" (máximo 9 palabras), "fecha" (si la mencionan), "hora" (si la mencionan), "lugar" (si lo mencionan), "detalle" (una frase corta de invitación).';
  let txt;
  if (ajustes.ia.motor === 'gemini' && ajustes.ia.clave) {
    const d = await geminiPedir(ajustes.ia.modeloTexto || 'gemini-flash-latest', { systemInstruction: { parts: [{ text: sistema }] }, contents: [{ parts: [{ text: pedido }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: .8 } });
    txt = ((d.candidates || [])[0]?.content?.parts || []).map(x => x.text || '').join('');
  } else {
    const r = await traer(`https://text.pollinations.ai/${encodeURIComponent(pedido)}?json=true&system=${encodeURIComponent(sistema)}&seed=${crypto.randomInt(1, 99999)}`, 60000, 'el servicio de textos');
    if (r.status === 402 || r.status === 429) throw new Error('El servicio gratis pide esperar unos segundos. Intenta de nuevo en un momento.');
    if (!r.ok) throw new Error('El servicio gratis de textos no respondió. Intenta otra vez en un rato.');
    txt = await r.text();
  }
  const m = String(txt).match(/\{[\s\S]*\}/);
  let o; try { o = JSON.parse(m ? m[0] : txt); } catch { throw new Error('La IA respondió algo que no entendí. Intenta otra vez.'); }
  const limpio = v => String(v || '').replace(/\s+/g, ' ').trim().slice(0, 140);
  return { titulo: limpio(o.titulo), subtitulo: limpio(o.subtitulo), fecha: limpio(o.fecha), hora: limpio(o.hora), lugar: limpio(o.lugar), detalle: limpio(o.detalle) };
}


// ---------------------------------------------------------------- Actualizaciones (desde GitHub, sin reinstalar)
const compararVersion = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; };
const repoAct = () => (ajustes.actualizaciones && ajustes.actualizaciones.repo) || REPO_ACTUALIZACIONES;
const ramaAct = () => (ajustes.actualizaciones && ajustes.actualizaciones.rama) || 'main';
async function revisarActualizacion() {
  const base = process.env.JC_ACT_RAW || `https://raw.githubusercontent.com/${repoAct()}/${ramaAct()}/`;
  const r = await traer(base + 'package.json?t=' + Date.now(), 15000, 'GitHub');
  if (r.status === 404) throw new Error('Todavía no hay versiones publicadas para actualizar.');
  if (!r.ok) throw new Error('No pude revisar si hay versión nueva. Intenta más tarde.');
  const remota = (await r.json()).version;
  let novedades = '';
  try { const c = await traer(base + 'CAMBIOS.md?t=' + Date.now(), 15000, 'GitHub'); if (c.ok) novedades = await c.text(); } catch {}
  // solo lo nuevo desde mi versión
  const partes = novedades.split(/^## /m).slice(1).filter(p => compararVersion((p.match(/^\s*v?(\d+\.\d+\.\d+)/) || [])[1] || '0', VERSION) > 0).map(p => '## ' + p.trim());
  return { actual: VERSION, nueva: remota, hay: compararVersion(remota, VERSION) > 0, novedades: partes.join('\n\n').slice(0, 6000) };
}
async function instalarActualizacion() {
  const info = await revisarActualizacion();
  if (!info.hay) return info;
  const r = await traer(process.env.JC_ACT_ZIP || `https://codeload.github.com/${repoAct()}/zip/refs/heads/${ramaAct()}`, 10 * 60000, 'GitHub');
  if (!r.ok) throw new Error('No pude descargar la versión nueva.');
  const archivos = leerZIP(Buffer.from(await r.arrayBuffer()));
  // el ZIP de GitHub trae todo dentro de una carpeta «repo-rama/»
  const prefijo = (archivos[0] && archivos[0].nombre.split('/')[0] + '/') || '';
  if (!archivos.some(a => a.nombre === prefijo + 'server.js')) throw new Error('La descarga no parece ser J.C. Lyrics. No cambié nada.');
  // respaldo de la versión actual (por si algo sale mal)
  const respaldo = path.join(DATOS, 'respaldo-' + VERSION);
  fs.rmSync(respaldo, { recursive: true, force: true });
  for (const n of ['server.js', 'package.json', 'public']) if (fs.existsSync(path.join(RAIZ, n))) fs.cpSync(path.join(RAIZ, n), path.join(respaldo, n), { recursive: true });
  for (const a of archivos) {
    const rel = a.nombre.slice(prefijo.length);
    if (!rel || rel.startsWith('datos/') || rel.split('/').includes('..')) continue; // tus canciones, Biblias, temas y medios nunca se tocan
    const destino = path.join(RAIZ, rel);
    if (!destino.startsWith(RAIZ)) continue;
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(destino, a.datos);
    if (a.modo & 0o111) { try { fs.chmodSync(destino, 0o755); } catch {} }
  }
  return { ...info, instalada: true };
}
// Vuelve a abrir el servidor con la versión nueva (el panel se recarga solo)
function reiniciar() {
  const args = process.argv.slice(1).filter(a => a !== '--app' && a !== '--no-abrir').concat('--no-abrir');
  servidor.close();
  for (const c of clientesSSE) { try { c.end(); } catch {} }
  if (servidor.closeAllConnections) servidor.closeAllConnections();
  setTimeout(() => {
    const { spawn } = require('child_process');
    spawn(process.execPath, args, { cwd: RAIZ, detached: true, stdio: 'ignore', windowsHide: true, env: { ...process.env, JC_REINICIO: '1' } }).unref();
    process.exit(0);
  }, 400);
}

function ipsLocales() {
  return Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address);
}

async function api(req, res, url) {
  const p = url.pathname, m = req.method;

  // Desde otro aparato (celular), todo lo que cambia algo pide el PIN. En esta computadora no hace falta.
  if (m !== 'GET' && !esLocal(req) && String(req.headers['x-pin'] || '') !== ajustes.pin) {
    return json(res, { error: 'PIN incorrecto', pin: true }, 401);
  }
  if (p === '/api/pin' && m === 'POST') return json(res, { ok: true }); // solo sirve para comprobar el PIN
  // Cambiar el PIN del celular (solo desde esta computadora)
  if (p === '/api/pin/cambiar' && m === 'POST') {
    if (!esLocal(req)) return json(res, { error: 'Solo se cambia desde la computadora.' }, 403);
    const b = await cuerpoJSON(req);
    const nuevo = b.pin ? String(b.pin).trim() : String(crypto.randomInt(1000, 10000));
    if (!/^\d{4,8}$/.test(nuevo)) return json(res, { error: 'El PIN debe tener de 4 a 8 números.' }, 400);
    ajustes.pin = nuevo; guardarJSON('ajustes.json', ajustes);
    return json(res, { ok: true, pin: nuevo });
  }
  // Respaldo: canciones, servicio, diseños, temas propios y ajustes en un solo archivo
  if (p === '/api/respaldo' && m === 'GET') {
    if (!esLocal(req)) return json(res, { error: 'El respaldo solo se descarga desde la computadora.' }, 403);
    const fecha = new Date().toISOString().slice(0, 10);
    const datos = { app: NOMBRE_APP, version: VERSION, fecha: new Date().toISOString(), canciones, servicio, disenos, estudio, temas: temasUsuario, ajustes: { ...ajustes, ia: { ...ajustes.ia, clave: undefined }, transmision: undefined } }; // sin claves
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="JC Lyrics respaldo ${fecha}.json"` });
    return res.end(JSON.stringify(datos));
  }
  if (p === '/api/respaldo' && m === 'POST') {
    if (!esLocal(req)) return json(res, { error: 'El respaldo solo se carga desde la computadora.' }, 403);
    let r; try { r = JSON.parse((await leerCuerpo(req, 100 * 1024 * 1024)).toString('utf8')); } catch { return json(res, { error: 'Ese archivo no es un respaldo de J.C. Lyrics.' }, 400); }
    if (!r || !Array.isArray(r.canciones)) return json(res, { error: 'Ese archivo no es un respaldo de J.C. Lyrics.' }, 400);
    const unir = (lista, nuevos) => { let n = 0; for (const x of nuevos || []) { if (!x || !x.id) continue; const i = lista.findIndex(y => y.id === x.id); if (i >= 0) lista[i] = x; else { lista.push(x); n++; } } return n; };
    const nc = unir(canciones, r.canciones), nd = unir(disenos, r.disenos), nt = unir(temasUsuario, r.temas);
    canciones.sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'));
    if (Array.isArray(r.estudio)) { for (const f of r.estudio) if (f && f.id && !estudio.some(x => x.id === f.id)) estudio.push(f); guardarJSON('estudio.json', estudio); }
    guardarJSON('canciones.json', canciones); guardarJSON('disenos.json', disenos); guardarJSON('temas.json', temasUsuario);
    if (r.servicio && Array.isArray(r.servicio.items) && !servicio.items.length) { servicio = r.servicio; guardarJSON('servicio.json', servicio); }
    if (r.ajustes && typeof r.ajustes === 'object') {
      for (const k of ['tema', 'temaBiblia', 'temaCanciones', 'perfiles', 'perfil', 'logoCfg', 'atajos', 'salidas', 'ajusteMedios', 'version', 'version2', 'forzar', 'audio']) if (k in r.ajustes) ajustes[k] = r.ajustes[k];
      guardarJSON('ajustes.json', ajustes);
    }
    return json(res, { ok: true, canciones: r.canciones.length, nuevas: nc, disenos: nd, temas: nt });
  }

  if (p === '/api/eventos') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(`data: ${JSON.stringify({ ...vivo, tema: buscarTema(ajustes.tema) || TEMAS_INCLUIDOS[0], temaBiblia: ajustes.temaBiblia ? buscarTema(ajustes.temaBiblia) || null : null, temaCanciones: ajustes.temaCanciones ? buscarTema(ajustes.temaCanciones) || null : null, logo: !!ajustes.logo, logoCfg: ajustes.logoCfg, marco: ajustes.marco || {}, salidas: ajustes.salidas, ajusteMedios: ajustes.ajusteMedios || 'difuminado', forzar: ajustes.forzar || {}, audio: ajustes.audio || {} })}\n\n`);
    const esPanel = url.searchParams.get('rol') === 'panel';
    clientesSSE.add(res);
    if (esPanel) panelesAbiertos++;
    res.write(`event: panel\ndata: ${JSON.stringify({ ...estadoPanel, panelAbierto: panelesAbiertos > 0 })}\n\n`);
    if (esPanel) difundirPanel();
    const latido = setInterval(() => res.write(': latido\n\n'), 20000);
    req.on('close', () => {
      clearInterval(latido); clientesSSE.delete(res);
      if (esPanel) { panelesAbiertos--; difundirPanel(); }
    });
    return;
  }
  if (p === '/api/inicio' && m === 'GET') {
    const local = esLocal(req);
    return json(res, { canciones, temas: todosTemas(), servicio, ajustes: { ...ajustes, pin: local ? ajustes.pin : undefined, ia: { ...ajustes.ia, clave: undefined, configurada: !!ajustes.ia.clave } },
      drive: local ? { raices: raicesDrive() } : null, alias: ALIAS, version: VERSION,
      biblias, medios: listaMedios(), logos: listaLogos(), fuentesPropias: listaFuentes(), disenos, estudio, libros: LIBROS, ips: ipsLocales(), puerto: PUERTO, nombreApp: NOMBRE_APP });
  }
  // El panel publica lo que tiene abierto para que el celular lo vea
  if (p === '/api/panel-estado' && m === 'POST') {
    estadoPanel = await cuerpoJSON(req);
    difundirPanel();
    return json(res, { ok: true });
  }
  if (p === '/api/vivo' && m === 'POST') {
    const cambio = await cuerpoJSON(req);
    // Lo que cambie mientras un perfil está en uso, se guarda en ese perfil
    setImmediate(() => {
      const perfil = ajustes.perfil && ajustes.perfiles.find(x => x.id === ajustes.perfil);
      if (perfil && ['tema', 'temaBiblia', 'temaCanciones', 'logo', 'logoCfg', 'salidas', 'ajusteMedios', 'atajos', 'versiones'].some(k => k in cambio)) {
        perfil.datos = JSON.parse(JSON.stringify(Object.fromEntries(['tema', 'temaBiblia', 'temaCanciones', 'logo', 'logoCfg', 'salidas', 'ajusteMedios', 'atajos', 'version', 'version2'].map(k => [k, ajustes[k]]))));
        guardarJSON('ajustes.json', ajustes);
      }
    });
    if (cambio.fondo && !('sinFondo' in cambio)) vivo.sinFondo = false; // elegir un fondo lo vuelve a mostrar
    if ('anuncio' in cambio && !('medioPausa' in cambio)) vivo.medioPausa = false;
    if ('anuncio' in cambio && !('medioCtl' in cambio)) vivo.medioCtl = null; // las órdenes de un video no pasan al siguiente
    for (const k of ['fondo', 'fondoCanciones', 'usarFondoTema', 'sinFondo', 'medioPausa', 'medioBucle', 'anuncio', 'texto', 'siguiente', 'cuenta', 'negro', 'diseno', 'medioCtl', 'medioMudo', 'cinta', 'escenario', 'cronometro']) if (k in cambio) vivo[k] = cambio[k];
    if ('logo' in cambio) { ajustes.logo = !!cambio.logo; guardarJSON('ajustes.json', ajustes); }
    if (cambio.logoCfg) { ajustes.logoCfg = { ...ajustes.logoCfg, ...cambio.logoCfg }; guardarJSON('ajustes.json', ajustes); }
    // Posición y tamaño que acomodaste arrastrando en la pantalla (en % de la pantalla)
    if (cambio.marco && typeof cambio.marco === 'object') {
      const pc = (v, a = 0, b = 100) => Math.max(a, Math.min(b, Math.round(Number(v) * 10) / 10 || 0));
      const mz = { ...(ajustes.marco || {}) };
      if ('texto' in cambio.marco) { const t = cambio.marco.texto; mz.texto = t && typeof t === 'object' ? { x: pc(t.x), y: pc(t.y), w: pc(t.w, 5), h: pc(t.h, 5) } : null; }
      if ('logo' in cambio.marco) { const l = cambio.marco.logo; mz.logo = l && typeof l === 'object' ? { x: pc(l.x), y: pc(l.y) } : null; }
      ajustes.marco = mz; guardarJSON('ajustes.json', ajustes);
    }
    if (Array.isArray(cambio.salidas)) { ajustes.salidas = cambio.salidas; guardarJSON('ajustes.json', ajustes); }
    if (cambio.forzar && typeof cambio.forzar === 'object') { const vel = v => { v = Number(v); return Number.isFinite(v) && v >= 0 && v <= 3 ? v : 1; }; const fz = cambio.forzar; ajustes.forzar = { animacion: String(fz.animacion || ''), transicion: String(fz.transicion || ''), velFondo: vel(fz.velFondo ?? 1), velLetras: vel(fz.velLetras ?? 1) || 1, velTrans: vel(fz.velTrans ?? 1) || 1 }; guardarJSON('ajustes.json', ajustes); }
    // Audio: volumen y altavoz de cada pantalla ({ idSalida: { vol: 0..1, disp: 'nombre del altavoz' } })
    if (cambio.audio && typeof cambio.audio === 'object') {
      const a = {};
      for (const [k, v] of Object.entries(cambio.audio)) if (v && typeof v === 'object') a[String(k).slice(0, 60)] = { vol: Math.max(0, Math.min(1, Number(v.vol ?? 1))), disp: String(v.disp || '').slice(0, 200) };
      ajustes.audio = a; guardarJSON('ajustes.json', ajustes);
    }
    if (cambio.ajusteMedios) { ajustes.ajusteMedios = String(cambio.ajusteMedios); guardarJSON('ajustes.json', ajustes); }
    if (cambio.atajos && typeof cambio.atajos === 'object') { ajustes.atajos = cambio.atajos; guardarJSON('ajustes.json', ajustes); return json(res, { ok: true }); }
    if ('tema' in cambio && buscarTema(cambio.tema)) { ajustes.tema = cambio.tema; guardarJSON('ajustes.json', ajustes); }
    if ('temaBiblia' in cambio && (!cambio.temaBiblia || buscarTema(cambio.temaBiblia))) { ajustes.temaBiblia = cambio.temaBiblia || ''; guardarJSON('ajustes.json', ajustes); }
    if ('temaCanciones' in cambio && (!cambio.temaCanciones || buscarTema(cambio.temaCanciones))) { ajustes.temaCanciones = cambio.temaCanciones || ''; guardarJSON('ajustes.json', ajustes); }
    if ('versiones' in cambio) { ajustes.version = cambio.versiones.version || ''; ajustes.version2 = cambio.versiones.version2 || ''; guardarJSON('ajustes.json', ajustes); return json(res, { ok: true }); }
    difundir();
    return json(res, { ok: true });
  }
  // Control remoto desde el celular: el panel escucha estas órdenes y avanza
  if (p === '/api/control' && m === 'POST') {
    const orden = await cuerpoJSON(req);
    if (!panelesAbiertos) return json(res, { error: `Abre ${NOMBRE_APP} en la computadora para poder controlarlo.` }, 409);
    const msg = `event: control\ndata: ${JSON.stringify(orden)}\n\n`;
    for (const r of clientesSSE) { try { r.write(msg); } catch { clientesSSE.delete(r); } }
    return json(res, { ok: true });
  }
  if (p === '/api/canciones/importar' && m === 'POST') {
    const nombre = decodeURIComponent(req.headers['x-nombre'] || 'canciones.txt');
    let lista;
    try { lista = leerCancionesDe(nombre, await leerCuerpo(req, 300 * 1024 * 1024)); }
    catch (e) { return json(res, { error: `${nombre}: ${e.message}` }, 400); }
    const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    let nuevas = 0, repetidas = 0, vacias = 0;
    for (const c of lista) {
      if (!c || !c.titulo || !String(c.letra || '').trim()) { vacias++; continue; }
      if (canciones.some(x => norm(x.titulo) === norm(c.titulo) && norm(x.letra).slice(0, 200) === norm(c.letra).slice(0, 200))) { repetidas++; continue; }
      canciones.push({ id: crypto.randomUUID(), titulo: String(c.titulo).trim(), autor: String(c.autor || '').trim(), letra: String(c.letra) });
      nuevas++;
    }
    canciones.sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'));
    if (nuevas) guardarJSON('canciones.json', canciones);
    return json(res, { ok: true, nuevas, repetidas, vacias, canciones });
  }
  if (p === '/api/canciones' && m === 'POST') {
    const c = await cuerpoJSON(req);
    if (!c.titulo || !String(c.titulo).trim()) return json(res, { error: 'La canción necesita un título.' }, 400);
    const limpio = { id: c.id || crypto.randomUUID(), titulo: String(c.titulo).trim(), autor: String(c.autor || '').trim(), letra: String(c.letra || ''),
      estilo: c.estilo && typeof c.estilo === 'object' ? c.estilo : undefined,
      tema: typeof c.tema === 'string' && c.tema ? c.tema.slice(0, 120) : undefined };
    const i = canciones.findIndex(x => x.id === limpio.id);
    if (i >= 0) canciones[i] = limpio; else canciones.push(limpio);
    canciones.sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'));
    guardarJSON('canciones.json', canciones);
    return json(res, limpio);
  }
  if (p.startsWith('/api/canciones/') && m === 'DELETE') {
    const id = decodeURIComponent(p.split('/').pop());
    canciones = canciones.filter(c => c.id !== id);
    guardarJSON('canciones.json', canciones);
    return json(res, { ok: true });
  }
  if (p === '/api/servicio' && m === 'POST') {
    servicio = await cuerpoJSON(req);
    guardarJSON('servicio.json', servicio);
    return json(res, { ok: true });
  }
  if (p === '/api/temas' && m === 'POST') {
    const t = await cuerpoJSON(req);
    // Los temas incluidos no se cambian: se guarda una copia como tema propio
    if (!t.id || TEMAS_INCLUIDOS.some(i => i.id === t.id)) t.id = crypto.randomUUID();
    delete t.incluido;
    t.nombre = String(t.nombre || 'Tema sin nombre').trim() || 'Tema sin nombre';
    t.categoria = 'Mis temas';
    const i = temasUsuario.findIndex(x => x.id === t.id);
    if (i >= 0) temasUsuario[i] = t; else temasUsuario.push(t);
    guardarJSON('temas.json', temasUsuario);
    difundir();
    return json(res, { tema: t, temas: todosTemas() });
  }
  if (p.startsWith('/api/temas/') && p.endsWith('/exportar') && m === 'GET') {
    const t = buscarTema(decodeURIComponent(p.split('/')[3]));
    if (!t) return json(res, { error: 'Ese tema ya no existe.' }, 404);
    const archivos = {};
    for (const n of [t.fondo, t.fondoVertical]) {
      if (n && !n.startsWith('anim:') && fs.existsSync(path.join(MEDIOS, n)) && fs.statSync(path.join(MEDIOS, n)).size < 60 * 1024 * 1024) archivos[n] = fs.readFileSync(path.join(MEDIOS, n)).toString('base64');
    }
    const cuerpo = JSON.stringify({ formato: 'jc-lyrics-tema', version: 1, tema: { ...t, incluido: undefined }, archivos });
    res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(t.nombre.replace(/[^\p{L}\p{N} _-]/gu, '') || 'tema')}.jctema` });
    return res.end(cuerpo);
  }
  if (p === '/api/temas/importar' && m === 'POST') {
    let d;
    try { d = JSON.parse((await leerCuerpo(req, 150 * 1024 * 1024)).toString('utf8')); } catch { return json(res, { error: 'Ese archivo no es un tema de J.C. Lyrics (.jctema).' }, 400); }
    if (!d || d.formato !== 'jc-lyrics-tema' || !d.tema) return json(res, { error: 'Ese archivo no es un tema de J.C. Lyrics (.jctema).' }, 400);
    const t = d.tema;
    for (const [nombre, b64] of Object.entries(d.archivos || {})) {
      const n = nombreSeguro(nombre);
      if (!(esImagen(n) || esVideo(n))) continue;
      if (!fs.existsSync(path.join(MEDIOS, n))) fs.writeFileSync(path.join(MEDIOS, n), Buffer.from(String(b64), 'base64'));
    }
    t.id = crypto.randomUUID(); t.categoria = 'Mis temas'; delete t.incluido;
    if (temasUsuario.some(x => x.nombre === t.nombre)) t.nombre += ' (importado)';
    temasUsuario.push(t); guardarJSON('temas.json', temasUsuario);
    return json(res, { tema: t, temas: todosTemas(), medios: listaMedios() });
  }
  if (p.startsWith('/api/temas/') && m === 'DELETE') {
    const id = decodeURIComponent(p.split('/').pop());
    temasUsuario = temasUsuario.filter(t => t.id !== id);
    if (ajustes.tema === id) ajustes.tema = TEMAS_INCLUIDOS[0].id;
    if (ajustes.temaBiblia === id) ajustes.temaBiblia = '';
    if (ajustes.temaCanciones === id) ajustes.temaCanciones = '';
    guardarJSON('ajustes.json', ajustes);
    guardarJSON('temas.json', temasUsuario);
    difundir();
    return json(res, { ok: true, temas: todosTemas() });
  }
  // ---- Perfiles: cada uno guarda tema, logo, salidas, atajos y Biblias elegidas
  if (p === '/api/perfiles' && m === 'POST') {
    const o = await cuerpoJSON(req);
    const CLAVES = ['tema', 'temaBiblia', 'temaCanciones', 'logo', 'logoCfg', 'salidas', 'ajusteMedios', 'atajos', 'version', 'version2'];
    const foto = () => JSON.parse(JSON.stringify(Object.fromEntries(CLAVES.map(k => [k, ajustes[k]]))));
    const perfil = ajustes.perfiles.find(x => x.id === o.id);
    if (o.accion === 'crear') {
      const nuevo = { id: crypto.randomUUID(), nombre: String(o.nombre || 'Perfil nuevo').trim() || 'Perfil nuevo', datos: foto() };
      ajustes.perfiles.push(nuevo); ajustes.perfil = nuevo.id;
    } else if (!perfil) return json(res, { error: 'Ese perfil ya no existe.' }, 404);
    else if (o.accion === 'guardar') perfil.datos = foto();
    else if (o.accion === 'renombrar') perfil.nombre = String(o.nombre || perfil.nombre).trim() || perfil.nombre;
    else if (o.accion === 'borrar') { ajustes.perfiles = ajustes.perfiles.filter(x => x !== perfil); if (ajustes.perfil === perfil.id) ajustes.perfil = ''; }
    else if (o.accion === 'usar') {
      for (const k of CLAVES) if (perfil.datos[k] !== undefined) ajustes[k] = JSON.parse(JSON.stringify(perfil.datos[k]));
      if (!buscarTema(ajustes.tema)) ajustes.tema = TEMAS_INCLUIDOS[0].id;
      ajustes.perfil = perfil.id;
    }
    guardarJSON('ajustes.json', ajustes);
    difundir();
    return json(res, { ok: true, ajustes: { ...ajustes, ia: { ...ajustes.ia, clave: undefined, configurada: !!ajustes.ia.clave } } });
  }
  // ---- Google Drive: por link compartido o desde la carpeta de Drive en esta computadora
  if (p === '/api/drive/link' && m === 'POST') {
    const { url: enlace } = await cuerpoJSON(req);
    try { const nombres = await importarDeDrive(String(enlace || '')); return json(res, { ok: true, nombres, medios: listaMedios() }); }
    catch (e) { return json(res, { error: e.message }, 400); }
  }
  if (p.startsWith('/api/drive/') && !esLocal(req)) return json(res, { error: 'La carpeta de Drive solo se puede abrir desde la computadora.' }, 403);
  if (p === '/api/drive/raices' && m === 'GET') return json(res, { raices: raicesDrive() });
  if (p === '/api/drive/carpeta' && m === 'POST') {
    const { ruta } = await cuerpoJSON(req);
    const r = path.resolve(String(ruta || '').replace(/^~(?=$|[\\/])/, os.homedir()));
    if (!fs.existsSync(r) || !fs.statSync(r).isDirectory()) return json(res, { error: 'No encontré esa carpeta en esta computadora.' }, 400);
    ajustes.carpetaDrive = r; guardarJSON('ajustes.json', ajustes);
    return json(res, { ok: true, raices: raicesDrive() });
  }
  if (p === '/api/drive/explorar' && m === 'GET') {
    const r = rutaPermitida(url.searchParams.get('ruta'));
    if (!r) return json(res, { error: 'Esa carpeta no está permitida.' }, 403);
    try {
      const items = fs.readdirSync(r, { withFileTypes: true }).filter(x => !x.name.startsWith('.'));
      const carpetas = items.filter(x => x.isDirectory()).map(x => x.name).sort((a, b) => a.localeCompare(b, 'es'));
      const archivos = items.filter(x => x.isFile() && (esImagen(x.name) || esVideo(x.name))).map(x => ({ nombre: x.name, tipo: esVideo(x.name) ? 'video' : 'imagen' })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      return json(res, { ruta: r, padre: rutaPermitida(path.dirname(r)) && path.dirname(r) !== r ? path.dirname(r) : null, carpetas, archivos });
    } catch (e) { return json(res, { error: 'No pude abrir esa carpeta: ' + e.message }, 400); }
  }
  if (p === '/api/drive/archivo' && m === 'GET') {
    const r = rutaPermitida(url.searchParams.get('ruta'));
    if (!r) { res.writeHead(403); return res.end(); }
    return enviarArchivo(req, res, r);
  }
  if (p === '/api/drive/importar' && m === 'POST') {
    const { rutas } = await cuerpoJSON(req);
    const nombres = [];
    for (const ru of rutas || []) {
      const r = rutaPermitida(ru);
      if (!r || !(esImagen(r) || esVideo(r))) continue;
      nombres.push(guardarMedioDesde(path.basename(r), dest => fs.copyFileSync(r, dest)));
    }
    return json(res, { ok: true, nombres, medios: listaMedios() });
  }
  // ---- IA: fondos y textos para anuncios
  if (p === '/api/ia/ajustes' && m === 'POST') {
    if (!esLocal(req)) return json(res, { error: 'Solo desde la computadora.' }, 403);
    const o = await cuerpoJSON(req);
    for (const k of ['motor', 'modeloTexto', 'modeloImagen']) if (o[k]) ajustes.ia[k] = String(o[k]).trim();
    if (typeof o.clave === 'string' && o.clave !== '********') ajustes.ia.clave = o.clave.trim();
    guardarJSON('ajustes.json', ajustes);
    return json(res, { ok: true, ia: { ...ajustes.ia, clave: undefined, configurada: !!ajustes.ia.clave } });
  }
  if (p === '/api/ia/imagen' && m === 'POST') {
    const o = await cuerpoJSON(req);
    try { const nombre = await imagenIA(String(o.prompt || ''), o.formato === 'vertical'); return json(res, { ok: true, nombre, medios: listaMedios() }); }
    catch (e) { return json(res, { error: e.message }, 400); }
  }
  if (p === '/api/ia/texto' && m === 'POST') {
    const o = await cuerpoJSON(req);
    try { return json(res, { ok: true, ...(await textoIA(String(o.pedido || ''))) }); }
    catch (e) { return json(res, { error: e.message }, 400); }
  }
  // Imagen que el panel genera (fondos rápidos sin internet, códigos QR, anuncios) → Multimedia
  if (p === '/api/medios/generado' && m === 'POST') {
    const nombre = nombreSeguro(req.headers['x-nombre'] || 'imagen.png');
    if (!esImagen(nombre)) return json(res, { error: 'Debe ser una imagen.' }, 400);
    const buf = await leerCuerpo(req, 40 * 1024 * 1024);
    const final = guardarMedioDesde(nombre, dest => fs.writeFileSync(dest, buf));
    return json(res, { ok: true, nombre: final, medios: listaMedios() });
  }
  if (p === '/api/medios' && m === 'POST') {
    const nombre = nombreSeguro(req.headers['x-nombre'] || 'archivo');
    if (!esImagen(nombre) && !esVideo(nombre)) return json(res, { error: 'Solo se aceptan imágenes (jpg, png, webp, gif) o videos (mp4, webm, mov).' }, 400);
    let destino;
    const final = guardarMedioDesde(nombre, d => { destino = d; });
    await new Promise((ok, mal) => { const w = fs.createWriteStream(destino); req.pipe(w); w.on('finish', ok); w.on('error', mal); });
    return json(res, { ok: true, nombre: final, medios: listaMedios() });
  }
  if (p === '/api/letras/texto' && m === 'POST') {
    const nombre = decodeURIComponent(req.headers['x-nombre'] || 'letra.txt');
    try { return json(res, { texto: textoDeDocumento(nombre, await leerCuerpo(req, 30 * 1024 * 1024)) }); }
    catch (e) { return json(res, { error: e.message }, 400); }
  }
  // ---- Música de fondo (MP3 y demás audio de la computadora) ----
  if (p === '/api/musica' && m === 'GET') return json(res, { musica: listaMusica() });
  if (p === '/api/musica' && m === 'POST') {
    const nombre = nombreSeguro(req.headers['x-nombre'] || 'cancion.mp3');
    if (!/\.(mp3|m4a|aac|wav|ogg|flac|opus)$/i.test(nombre)) return json(res, { error: 'Solo se aceptan archivos de audio (mp3, m4a, wav, ogg, flac).' }, 400);
    fs.mkdirSync(MUSICA, { recursive: true });
    let final = nombre, k = 1;
    while (fs.existsSync(path.join(MUSICA, final))) final = nombre.replace(/(\.[^.]+)$/, ` (${++k})$1`);
    await new Promise((ok, mal) => { const w = fs.createWriteStream(path.join(MUSICA, final)); req.pipe(w); w.on('finish', ok); w.on('error', mal); });
    return json(res, { ok: true, nombre: final, musica: listaMusica() });
  }
  if (p.startsWith('/api/musica/') && m === 'DELETE') {
    try { fs.unlinkSync(path.join(MUSICA, nombreSeguro(p.slice(12)))); } catch {}
    return json(res, { ok: true, musica: listaMusica() });
  }
  if (p === '/api/youtube' && m === 'POST') {
    const { url: enlace, nombre } = await cuerpoJSON(req);
    const id = idYouTube(enlace);
    if (!id) return json(res, { error: 'No reconozco ese link de YouTube. Cópialo con «Compartir → Copiar enlace».' }, 400);
    const propio = String(nombre || '').trim().slice(0, 80);
    const ya = youtube.find(v => v.id === id);
    if (!ya) { youtube.push({ id, titulo: propio || (await tituloYouTube(id)) || `Video de YouTube (${id})` }); guardarJSON('youtube.json', youtube); }
    else if (propio) { ya.titulo = propio; guardarJSON('youtube.json', youtube); }
    return json(res, { ok: true, nombre: 'yt:' + id, medios: listaMedios() });
  }
  if (p.startsWith('/api/youtube/') && m === 'DELETE') {
    const id = decodeURIComponent(p.split('/').pop()).replace(/^yt:/, '');
    youtube = youtube.filter(v => v.id !== id); guardarJSON('youtube.json', youtube);
    return json(res, { ok: true, medios: listaMedios() });
  }
  if (p === '/api/fuentes' && m === 'POST') {
    const nombre = nombreSeguro(req.headers['x-nombre'] || 'fuente.ttf');
    if (!esFuente(nombre)) return json(res, { error: 'La fuente debe ser un archivo .ttf, .otf, .woff o .woff2.' }, 400);
    await new Promise((ok, mal) => { const w = fs.createWriteStream(path.join(FUENTES, nombre)); req.pipe(w); w.on('finish', ok); w.on('error', mal); });
    return json(res, { ok: true, fuentesPropias: listaFuentes() });
  }
  if (p.startsWith('/api/fuentes/') && m === 'DELETE') {
    fs.rmSync(path.join(FUENTES, nombreSeguro(p.split('/').pop())), { force: true });
    return json(res, { ok: true, fuentesPropias: listaFuentes() });
  }
  // Estudio de fondos: guardar, cambiar y borrar fondos diseñados
  if (p === '/api/estudio' && m === 'POST') {
    const f = await cuerpoJSON(req);
    if (!f || typeof f.diseno !== 'object') return json(res, { error: 'Falta el diseño' }, 400);
    const item = { id: f.id || 'est-' + crypto.randomUUID().slice(0, 8), nombre: String(f.nombre || 'Mi fondo').trim().slice(0, 60) || 'Mi fondo', diseno: f.diseno, creado: f.creado || Date.now() };
    const i = estudio.findIndex(x => x.id === item.id);
    if (i >= 0) estudio[i] = item; else estudio.unshift(item);
    guardarJSON('estudio.json', estudio);
    return json(res, { ok: true, fondo: item, estudio });
  }
  if (p.startsWith('/api/estudio/') && m === 'DELETE') {
    const id = decodeURIComponent(p.split('/').pop());
    estudio = estudio.filter(x => x.id !== id); guardarJSON('estudio.json', estudio);
    return json(res, { ok: true, estudio });
  }
  if (p === '/api/disenos' && m === 'POST') {
    const d = await cuerpoJSON(req);
    d.id ||= crypto.randomUUID();
    d.titulo = String(d.titulo || 'Diseño sin nombre').trim() || 'Diseño sin nombre';
    if (!Array.isArray(d.paginas) || !d.paginas.length) d.paginas = [{ fondo: { tipo: 'tema' }, elementos: [] }];
    const i = disenos.findIndex(x => x.id === d.id);
    if (i >= 0) disenos[i] = d; else disenos.push(d);
    guardarJSON('disenos.json', disenos);
    return json(res, d);
  }
  if (p.startsWith('/api/disenos/') && m === 'DELETE') {
    const id = decodeURIComponent(p.split('/').pop());
    disenos = disenos.filter(d => d.id !== id); guardarJSON('disenos.json', disenos);
    return json(res, { ok: true });
  }
  // Transmitir en vivo (TikTok, Facebook, YouTube) sin OBS. El motor está en la app de Windows;
  // la «Mesa de transmisión» se maneja desde esta computadora o desde otra (la Mac) por el Wi-Fi, con el PIN.
  if (p.startsWith('/api/transmision')) {
    const local = esLocal(req);
    if (!local && String(req.headers['x-pin'] || url.searchParams.get('pin') || '') !== ajustes.pin) return json(res, { error: 'PIN incorrecto', pin: true }, 401);
    const T = global.jcElectron && global.jcElectron.transmision;
    const mesa = mesaTx();
    if (p === '/api/transmision' && m === 'GET') return json(res, { electron: !!T, ...(T ? T.estado() : { ffmpeg: false, transmisiones: [] }), mesa: mesaPublica(mesa) });
    if (p === '/api/transmision/mesa' && m === 'POST') {
      const d = await cuerpoJSON(req);
      cambiarMesa(mesa, d || {});
      guardarJSON('ajustes.json', ajustes);
      difundirTxMesa();
      return json(res, { ok: true, mesa: mesaPublica(mesa) });
    }
    // El sonido que mide la ventana invisible (para los medidores de la mesa)
    if (p === '/api/transmision/niveles' && m === 'POST') {
      if (!local) return json(res, { error: 'No' }, 403);
      const d = await cuerpoJSON(req);
      if (Date.now() - ultimoNivel > 120) { ultimoNivel = Date.now(); difundirSSE('txNiveles', d); }
      return json(res, { ok: true });
    }
    // Aviso de la ventana invisible: ya cambió de escena (para medir qué tan rápido responde)
    if (p === '/api/transmision/aplicada' && m === 'POST') { const d = await cuerpoJSON(req); difundirSSE('txAplicada', d); return json(res, { ok: true }); }
    if (!T) return json(res, { error: 'El motor de transmisión está en la app J.C. Lyrics de Windows. Ábrela allá para transmitir.' }, 400);
    if (p === '/api/transmision/dispositivos' && m === 'GET') { try { return json(res, await T.dispositivos()); } catch (e) { return json(res, { error: e.message }, 500); } }
    if (p === '/api/transmision/vista.jpg' && m === 'GET') {
      const img = T.vista(url.searchParams.get('d'));
      if (!img) { res.writeHead(204); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' }); return res.end(img);
    }
    if (p === '/api/transmision/iniciar' && m === 'POST') {
      const d = await cuerpoJSON(req);
      const id = String(d.id || 'tiktok'), dest = mesa.destinos[id];
      if (!dest) return json(res, { error: 'Ese destino no existe.' }, 400);
      try { await T.iniciar({ id, servidor: dest.servidor, clave: dest.clave, formato: dest.formato, calidad: dest.calidad, ensayo: !!d.ensayo }); difundirTx(); return json(res, T.estado()); }
      catch (e) { return json(res, { error: e.message }, 400); }
    }
    if (p === '/api/transmision/detener' && m === 'POST') { const d = await cuerpoJSON(req); const r = T.detener(d && d.id ? String(d.id) : undefined); difundirTx(); return json(res, r); }
    return json(res, { error: 'No encontrado' }, 404);
  }
  // Pantalla del teléfono (app de escritorio): lista de ventanas para capturar y elegir cuál
  if (p === '/api/capturas' && m === 'GET') {
    if (!esLocal(req)) return json(res, { error: 'Solo desde la computadora.' }, 403);
    if (!(EN_ELECTRON && global.jcElectron && global.jcElectron.ventanas)) return json(res, { electron: false, ventanas: [] });
    try { return json(res, { electron: true, ventanas: await global.jcElectron.ventanas() }); } catch (e) { return json(res, { error: e.message }, 500); }
  }
  if (p === '/api/captura' && m === 'POST') {
    if (!esLocal(req)) return json(res, { error: 'Solo desde la computadora.' }, 403);
    if (!(EN_ELECTRON && global.jcElectron && global.jcElectron.elegirCaptura)) return json(res, { electron: false });
    const { id } = await cuerpoJSON(req);
    return json(res, global.jcElectron.elegirCaptura(id));
  }
  if (p === '/api/medio-estado' && m === 'POST') {
    const d = await cuerpoJSON(req);
    const num = v => Number.isFinite(+v) ? Math.max(0, +v) : 0;
    estadoMedio = d && d.tipo ? { tipo: String(d.tipo).slice(0, 20), clave: String(d.clave || '').slice(0, 300), t: num(d.t), dur: num(d.dur), pausa: !!d.pausa, mudo: !!d.mudo, vol: Math.min(100, num(d.vol)), audio: d.audio === true ? true : d.audio === false ? false : null, capa: d.capa === 'fondo' ? 'fondo' : 'anuncio', hora: Date.now() } : null;
    if (Date.now() - ultimoMedio > 400 || !estadoMedio) { ultimoMedio = Date.now(); difundirMedio(); }
    return json(res, { ok: true });
  }
  // App de escritorio: abrir la salida en el proyector directamente (sin ventana emergente que se pueda bloquear)
  if (p === '/api/proyectar' && m === 'POST') {
    if (!esLocal(req)) return json(res, { error: 'Solo desde la computadora.' }, 403);
    if (!(EN_ELECTRON && global.jcElectron && global.jcElectron.proyectar)) return json(res, { electron: false });
    const { url: dir, nombre, x, y } = await cuerpoJSON(req);
    try { return json(res, global.jcElectron.proyectar(String(dir), String(nombre || 'jc-proyectar'), Number.isFinite(x) ? { x: x + 20, y: (y || 0) + 20 } : null)); }
    catch (e) { return json(res, { error: e.message }, 400); }
  }
  if (p === '/api/actualizar/revisar' && m === 'GET') {
    try { return json(res, await revisarActualizacion()); } catch (e) { return json(res, { error: e.message, actual: VERSION }, 400); }
  }
  if (p === '/api/actualizar/instalar' && m === 'POST') {
    if (!esLocal(req)) return json(res, { error: 'Solo se puede actualizar desde la computadora.' }, 403);
    // En el programa instalado, la actualización la hace el instalador (descarga la versión nueva y la instala al cerrar)
    if (EN_ELECTRON && global.jcElectron) { try { return json(res, await global.jcElectron.actualizar()); } catch (e) { return json(res, { error: e.message }, 400); } }
    try {
      const r = await instalarActualizacion();
      json(res, r);
      if (r.instalada) { console.log(`\n  Actualizado a la versión ${r.nueva}. Reiniciando…\n`); setTimeout(reiniciar, 300); }
      return;
    } catch (e) { return json(res, { error: e.message }, 400); }
  }
  if (p === '/api/ping') return json(res, { ok: true, version: VERSION });
  if (p.startsWith('/api/spotify/')) return apiSpotify(req, res, p, m, url);
  if (p === '/api/registro' && m === 'GET') {
    if (!esLocal(req)) return json(res, { error: 'Solo desde la computadora.' }, 403);
    let t = ''; try { t = fs.readFileSync(REGISTRO, 'utf8').slice(-20000); } catch {}
    return json(res, { registro: t });
  }
  if (p === '/api/apagar' && m === 'POST') {
    if (!esLocal(req)) return json(res, { error: 'Solo se puede cerrar desde la computadora.' }, 403);
    // Los lanzadores viejos de Mac pedían cerrar la app justo cuando se estaba reiniciando por una actualización: se ignora
    if (/curl/i.test(req.headers['user-agent'] || '') && process.uptime() < 30) { registrarError('apagado', 'Se ignoró un pedido de cierre del lanzador recién reiniciada'); return json(res, { ok: true, ignorado: true }); }
    json(res, { ok: true });
    console.log('\n  J.C. Lyrics se cerró desde el panel.\n');
    registrarError('apagado', `Se pidió cerrar la app (${req.headers['user-agent'] || '?'})`);
    setTimeout(() => process.exit(0), 300);
    return;
  }
  if (p === '/api/logos' && m === 'POST') {
    const nombre = nombreSeguro(req.headers['x-nombre'] || 'logo.png');
    if (!esImagen(nombre)) return json(res, { error: 'El logo debe ser una imagen (PNG con fondo transparente es lo mejor).' }, 400);
    await new Promise((ok, mal) => { const w = fs.createWriteStream(path.join(LOGOS, nombre)); req.pipe(w); w.on('finish', ok); w.on('error', mal); });
    return json(res, { ok: true, logos: listaLogos(), nombre });
  }
  if (p.startsWith('/api/logos/') && m === 'DELETE') {
    fs.rmSync(path.join(LOGOS, nombreSeguro(p.split('/').pop())), { force: true });
    return json(res, { ok: true, logos: listaLogos() });
  }
  if (p.startsWith('/api/medios/') && m === 'DELETE') {
    const nombre = nombreSeguro(p.split('/').pop());
    fs.rmSync(path.join(MEDIOS, nombre), { force: true });
    return json(res, { ok: true, medios: listaMedios() });
  }
  if (p === '/api/biblias' && m === 'POST') {
    try {
      const buf = await leerCuerpo(req);
      const nuevas = importarArchivoBiblia(nombreSeguro(req.headers['x-nombre'] || 'biblia.xml'), buf);
      return json(res, { ok: true, nuevas, biblias });
    } catch (e) { return json(res, { error: e.message }, 400); }
  }
  if (p.startsWith('/api/biblias/') && m === 'DELETE') {
    const abrev = decodeURIComponent(p.split('/').pop());
    const b = biblias.find(x => x.abrev === abrev);
    if (b) fs.rmSync(path.join(BIBLIAS, b.archivo), { force: true });
    biblias = biblias.filter(x => x.abrev !== abrev); cacheBiblia.delete(abrev);
    guardarJSON('biblias.json', biblias);
    return json(res, { ok: true, biblias });
  }
  if (p === '/api/biblia/estructura' && m === 'GET') { // cuántos capítulos y versículos tiene cada libro (para la búsqueda rápida)
    const b = cargarBiblia(url.searchParams.get('version'));
    if (!b) return json(res, { libros: {} });
    const libros = {};
    for (const [l, caps] of Object.entries(b.libros)) {
      const max = Math.max(...Object.keys(caps).map(Number));
      libros[l] = Array.from({ length: max }, (_, i) => caps[i + 1] ? Math.max(...Object.keys(caps[i + 1]).map(Number)) : 0);
    }
    return json(res, { libros });
  }
  if (p === '/api/biblia' && m === 'GET') {
    return json(res, textoCita(url.searchParams.get('version'), url.searchParams.get('cita') || ''));
  }
  if (p === '/api/biblia/buscar' && m === 'GET') { // búsqueda por palabra
    const b = cargarBiblia(url.searchParams.get('version'));
    const q = normal(url.searchParams.get('q') || '');
    if (!b || q.length < 3) return json(res, { resultados: [] });
    const palabras = (url.searchParams.get('q') || '').split(/\s+/).map(normal).filter(Boolean);
    const out = [];
    for (const [l, caps] of Object.entries(b.libros)) for (const [c, vs] of Object.entries(caps)) for (const [v, t] of Object.entries(vs)) {
      const nt = normal(t);
      if (palabras.every(w => nt.includes(w))) { out.push({ cita: `${LIBROS[l - 1]} ${c}:${v}`, texto: t }); if (out.length >= 60) return json(res, { resultados: out }); }
    }
    return json(res, { resultados: out });
  }
  json(res, { error: 'Ruta desconocida' }, 404);
}

const servidor = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const p = decodeURIComponent(url.pathname);
    if (p.startsWith('/api/')) return await api(req, res, url);
    if (p === '/' || p === '/panel') return enviarArchivo(req, res, path.join(PUB, 'panel.html'));
    if (p.startsWith('/salida')) return enviarArchivo(req, res, path.join(PUB, 'salida.html'));
    if (p === '/predicador') return enviarArchivo(req, res, path.join(PUB, 'predicador.html'));
    if (p === '/monitor' || p === '/prueba') return enviarArchivo(req, res, path.join(PUB, 'monitor.html'));
    if (p === '/control' || p === '/c') return enviarArchivo(req, res, path.join(PUB, 'control.html'));
    if (p === '/mesa' || p === '/m') return enviarArchivo(req, res, path.join(PUB, 'mesa.html')); // Mesa de transmisión (desde la Mac)
    if (p === '/fuentes-propias.css') { res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'no-cache' }); return res.end(cssFuentes()); }
    if (p.startsWith('/fuentes-propias/')) return enviarArchivo(req, res, path.join(FUENTES, nombreSeguro(url.pathname.slice(17))));
    if (p === '/qr.svg') { res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-cache' }); return res.end(require('./public/qr.js').svg(url.searchParams.get('t') || '', 6)); }
    if (p.startsWith('/logos/')) return enviarArchivo(req, res, path.join(LOGOS, nombreSeguro(url.pathname.slice(7))));
    if (p === '/spotify') return await volverDeSpotify(req, res, url);
    if (p.startsWith('/musica/')) return enviarArchivo(req, res, path.join(MUSICA, nombreSeguro(url.pathname.slice(8))));
    if (p.startsWith('/medios/')) return enviarArchivo(req, res, path.join(MEDIOS, nombreSeguro(url.pathname.slice(8))));
    const archivo = path.normalize(path.join(PUB, p));
    if (!archivo.startsWith(PUB)) { res.writeHead(403); return res.end(); }
    return enviarArchivo(req, res, archivo);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) json(res, { error: 'Error interno: ' + e.message }, 500);
  }
});

asegurarCarpetas();
cargarTodo();
// Abre el panel. Con --app, como ventana propia (sin barra del navegador) usando Edge o Chrome si están instalados.
function abrirVentana(url) {
  const app = process.argv.includes('--app');
  let cmd;
  if (process.platform === 'win32') {
    cmd = app ? `start "" msedge --app="${url}" --window-size=1600,900 || start "" chrome --app="${url}" || start "" "${url}"` : `start "" "${url}"`;
  } else if (process.platform === 'darwin') {
    // ventana propia (sin pestañas) con Chrome, Edge o Brave; si no hay, el navegador normal
    const navs = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'];
    const nav = navs.find(n => fs.existsSync(n));
    cmd = app && nav ? `nohup "${nav}" --app="${url}" --window-size=1600,900 > /dev/null 2>&1 &` : `open "${url}"`;
  } else cmd = `xdg-open "${url}"`;
  exec(cmd, () => {});
}

// Mac: si la app del Dock es de una versión anterior, se renueva sola (después de actualizar con ↻)
function renovarLanzadorMac() {
  if (EN_ELECTRON) return;
  if (process.platform !== 'darwin') return;
  try {
    const app = path.join(os.homedir(), 'Applications', 'J.C. Lyrics.app');
    if (!fs.existsSync(app) || !fs.existsSync(path.join(RAIZ, 'instalar-mac.sh'))) return;
    const marca = path.join(app, 'Contents', 'Resources', 'jc-lanzador');
    if (fs.existsSync(marca) && fs.readFileSync(marca, 'utf8').trim() === '4') return;
    const { spawn } = require('child_process');
    spawn('bash', [path.join(RAIZ, 'instalar-mac.sh'), '--silencioso'], { cwd: RAIZ, detached: true, stdio: 'ignore' }).unref();
    console.log('  Renovando el ícono de la app en Aplicaciones…');
  } catch {}
}

servidor.listen(PUERTO, '0.0.0.0', () => {
  renovarLanzadorMac();
  if (EN_ELECTRON && global.jcElectron) global.jcElectron.listo(PUERTO);
  const panel = `http://localhost:${PUERTO}`;
  console.log(`\n  ${NOMBRE_APP} está funcionando`);
  console.log(`  Panel del operador:   ${panel}`);
  console.log(`  Salida horizontal:    ${panel}/salida/horizontal`);
  console.log(`  Salida vertical:      ${panel}/salida/vertical`);
  for (const ip of ipsLocales()) console.log(`  Control por celular:  http://${ip}:${PUERTO}/control   (PIN: ${ajustes.pin})`);
  console.log('\n  Deja esta ventana abierta mientras usas la app. Para cerrar: Ctrl + C\n');
  if (!process.argv.includes('--no-abrir')) {
    abrirVentana(panel);
  }
});
let reintentos = 0;
servidor.on('error', e => {
  // después de actualizar, la versión vieja puede tardar un momento en soltar el puerto
  if (e.code === 'EADDRINUSE' && process.env.JC_REINICIO && reintentos++ < 20) { setTimeout(() => servidor.listen(PUERTO, '0.0.0.0'), 500); return; }
  if (e.code === 'EADDRINUSE' && process.argv.includes('--app')) { abrirVentana(`http://localhost:${PUERTO}`); setTimeout(() => process.exit(0), 1500); return; }
  if (e.code === 'EADDRINUSE') console.error(`\n  El puerto ${PUERTO} ya está en uso. ¿La app ya está abierta en otra ventana?\n`);
  else console.error(e);
  if (EN_ELECTRON && global.jcElectron) return global.jcElectron.errorServidor(e);
  process.exit(1);
});

module.exports = { interpretarCita, importarXML, importarJSON, buscarLibro };
