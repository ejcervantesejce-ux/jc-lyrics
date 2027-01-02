'use strict';
// ------------------------------------------------------------------ utilidades
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...hijos) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'text') e.textContent = v;
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : v);
  }
  for (const h of hijos.flat()) if (h != null) e.append(h);
  return e;
};
const normal = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
async function pedir(url, opciones = {}) {
  const r = await fetch(url, opciones);
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.error) throw new Error(d.error || 'Algo salió mal');
  return d;
}
const postJSON = (url, cuerpo) => pedir(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
function avisar(msg, error = false) {
  if (!error && sinAire() && Date.now() - frenado < 300) return;
  const a = el('div', { class: 'aviso' + (error ? ' error' : ''), text: msg });
  $('avisos').append(a);
  setTimeout(() => a.remove(), error ? 5000 : 2600);
}

// Pide un texto en una ventana propia (el programa instalado no tiene la del navegador). Devuelve null si se cancela.
function preguntar(titulo, valor = '') {
  return new Promise(ok => {
    const campo = el('input', { value: valor, maxlength: 60, 'aria-label': titulo });
    const d = el('dialog', { class: 'preguntar' }, el('form', { onsubmit: e => { e.preventDefault(); d.valor = campo.value.trim() || null; d.close(); } }, el('h3', { text: titulo }), campo,
      el('div', { class: 'botones' }, el('span', { class: 'flex' }), el('button', { type: 'button', class: 'btn', text: 'Cancelar', onclick: () => d.close() }), el('button', { type: 'submit', class: 'btn primario', text: 'Guardar' }))));
    d.addEventListener('close', () => { d.remove(); ok(d.valor || null); });
    document.body.append(d); d.showModal(); campo.select();
  });
}

// ------------------------------------------------------------------ estado
let D = { canciones: [], temas: [], servicio: { titulo: 'Servicio', items: [] }, ajustes: {}, biblias: [], medios: [] };
let vivo = {};                 // último estado recibido del servidor
let pres = null;               // presentación que se ve en el centro
let presVivo = null;           // presentación que está al aire
let idxVivo = -1;              // diapositiva al aire dentro de presVivo
let idxServicioSel = -1;       // punto del servicio abierto en el centro
let medioSel = new Set();
let carrusel = null;
// En «Preparar» nada de lo que se toque en el panel sale al aire. Lo que viene del celular, de una tarea programada
// o de «pasar solas» sí sale: pasa por conPermiso.
let preparando = false, permisoAire = 0;
const CONTENIDO = ['texto', 'anuncio', 'diseno', 'cuenta', 'negro', 'fondo', 'fondoCanciones', 'fondoBiblia', 'sinFondo', 'logo', 'cinta', 'nombre', 'medioCtl'];
const sinAire = () => preparando && !permisoAire;
let frenado = 0; // cuándo se frenó algo por estar en Preparar: el botón que lo pidió no debe decir después que salió
const avisarPreparar = () => { const t = Date.now(); if (t - frenado > 2000) { frenado = 0; avisar('Estás en Preparar: nada sale al aire. Pasa a «En vivo» para proyectar.'); } frenado = t; };
async function conPermiso(fn) { permisoAire++; try { return await fn(); } finally { permisoAire--; } }

// ------------------------------------------------------------------ presentaciones
// diapositiva = { etiqueta, texto, texto2, ref, medio:{src,tipo}, tramo, acordes }
// Los acordes van en la letra antes de la sílaba: «[Re]Santo, [La]santo». No se proyectan: los ven los músicos en su celular.
const RE_ACORDE = /^(Do|Re|Mi|Fa|Sol|La|Si|[A-G])(#|b|♯|♭)?(maj|min|m|M|sus|dim|aug|add|°|\+)?\d{0,2}((sus|add|maj|b|#)\d*)*(\/(Do|Re|Mi|Fa|Sol|La|Si|[A-G])(#|b|♯|♭)?)?$/;
const sinAcordes = l => l.replace(/\[([^\]]+)\]/g, (m, a) => RE_ACORDE.test(a.trim()) ? '' : m);
function diaposDeCancion(c) {
  const bloques = String(c.letra || '').replace(/\r/g, '').split(/\n\s*\n/);
  const out = [];
  let etiqueta = '', tramo = 0;
  for (const b of bloques) {
    const texto = [], conAcordes = [];
    for (const l of b.split('\n').map(l => l.trim())) {
      const m = l.match(/^\[([^\]]+)\]$/);
      if (m) { etiqueta = m[1].trim(); tramo++; continue; }
      if (!l) continue;
      const limpia = sinAcordes(l).replace(/ {2,}/g, ' ').trim();
      if (limpia) texto.push(limpia);
      conAcordes.push(l);
    }
    if (!texto.length) continue;
    const d = { etiqueta, texto: texto.join('\n'), tramo };
    if (conAcordes.some(l => sinAcordes(l) !== l)) d.acordes = conAcordes.join('\n');
    out.push(d);
  }
  return out;
}
// Las partes distintas de una canción (Verso 1, Coro…), para cantarlas en el orden de cada culto
function partesDeCancion(c) {
  const partes = [];
  for (const d of diaposDeCancion(c)) {
    const u = partes[partes.length - 1];
    if (u && u.tramo === d.tramo && d.etiqueta) u.diapos.push(d); // sin etiqueta, cada diapositiva es una parte
    else partes.push({ tramo: d.tramo, nombre: d.etiqueta || `Parte ${partes.length + 1}`, diapos: [d] });
  }
  const textoDe = x => x.diapos.map(d => d.texto).join('\n\n'), out = [];
  for (const x of partes) {
    if (out.some(o => o.nombre === x.nombre && textoDe(o) === textoDe(x))) continue; // el coro escrito dos veces es una sola parte
    const n = out.filter(o => o.nombre === x.nombre).length;
    out.push({ ...x, clave: n ? `${x.nombre} (${n + 1})` : x.nombre });
  }
  return out;
}
// orden = [{ parte, n }]. Si alguna parte ya no existe (se editó la letra), se salta
function diaposEnOrden(c, orden) {
  const partes = partesDeCancion(c), out = []; let tramo = 0;
  for (const o of orden) {
    const x = partes.find(q => q.clave === o.parte); if (!x) continue;
    for (let k = 0; k < (o.n || 1); k++) { tramo++; x.diapos.forEach(d => out.push({ ...d, etiqueta: x.nombre, tramo })); }
  }
  return out.length ? out : diaposDeCancion(c);
}

// Tema elegido para una canción en esta sesión (tira de temas, como Holyrics); si se marca «Guardar», queda en la canción
const temasTemporales = {};
const presCancion = (c, orden) => ({ tipo: 'cancion', titulo: c.titulo, id: c.id, orden: orden && orden.length ? orden : undefined, estilo: c.estilo || null, temaId: temasTemporales[c.id] || c.tema || '', diapos: orden && orden.length ? diaposEnOrden(c, orden) : diaposDeCancion(c) });
const sinAst = t => String(t || '').replace(/\{[^{}]*\}/g, '').replace(/\*/g, '');
// Texto con las *palabras resaltadas* en color (para las tarjetas del panel)
function textoConAcentos(t) {
  const f = document.createDocumentFragment();
  String(t || '').replace(/\{[^{}]*\}/g, '').split(/(\*[^*]+\*)/).forEach(p => { if (/^\*[^*]+\*$/.test(p)) f.append(el('b', { class: 'ac', text: p.slice(1, -1) })); else if (p) f.append(document.createTextNode(p.replace(/\*/g, ''))); });
  return f;
}

function partirLargo(t, max = 240) {
  if (t.length <= max) return [t];
  const mitad = t.length / 2;
  let mejor = -1;
  for (const sep of ['. ', '; ', ': ', ', ', ' ']) {
    let i = -1, cand = -1;
    while ((i = t.indexOf(sep, i + 1)) !== -1) if (cand < 0 || Math.abs(i - mitad) < Math.abs(cand - mitad)) cand = i;
    if (cand > t.length * 0.25 && cand < t.length * 0.75) { mejor = cand + sep.length - 1; break; }
  }
  if (mejor < 0) return [t];
  return [...partirLargo(t.slice(0, mejor + 1).trim(), max), ...partirLargo(t.slice(mejor + 1).trim(), max)];
}

// Cuántos versículos van en cada diapositiva (1, 2 o 3)
let porPantalla = 1; try { porPantalla = Number(localStorage.getItem('jc-versos')) || 1; } catch {}
const idxVerso = (p, n) => Math.max(0, p.diapos.findIndex(d => d.num === n || (d.versos && d.versos.includes(n))));
async function presDeBiblia(cita, version, version2, grupo = porPantalla) {
  const a = await pedir(`/api/biblia?version=${encodeURIComponent(version)}&cita=${encodeURIComponent(cita)}`);
  let b = null;
  if (version2 && version2 !== version) b = await pedir(`/api/biblia?version=${encodeURIComponent(version2)}&cita=${encodeURIComponent(cita)}`).catch(() => null);
  const diapos = [];
  for (let i = 0; grupo > 1 && i < a.versos.length; i += grupo) {
    const g = a.versos.slice(i, i + grupo), n1 = g[0].n, n2 = g[g.length - 1].n, rango = n1 === n2 ? n1 : `${n1}-${n2}`;
    const unir = vs => vs.map(v => `${v.n} ${v.texto}`).join(' ');
    diapos.push({ etiqueta: `v. ${rango}`, texto: unir(g), ...(b ? { texto2: unir(b.versos.filter(v => v.n >= n1 && v.n <= n2)) } : {}), ref: `${a.libro} ${a.cap}:${rango}  ·  ${version}${b ? ' / ' + version2 : ''}`, num: n1, versos: g.map(v => v.n) });
  }
  for (const v of grupo > 1 ? [] : a.versos) {
    const ref = `${a.libro} ${a.cap}:${v.n}  ·  ${version}${b ? ' / ' + version2 : ''}`;
    const v2 = b && b.versos.find(x => x.n === v.n);
    if (v2) diapos.push({ etiqueta: `v. ${v.n}`, texto: v.texto, texto2: v2.texto, ref, num: v.n });
    else {
      const partes = partirLargo(v.texto);
      partes.forEach((p, i) => diapos.push({ etiqueta: partes.length > 1 ? `v. ${v.n} (${i + 1}/${partes.length})` : `v. ${v.n}`, texto: p, ref, num: i === 0 ? v.n : '' }));
    }
  }
  const primero = a.versos[0].n, ultimo = a.versos[a.versos.length - 1].n;
  const capCompleto = !/[:.]\s*\d|\d\s+\d/.test(String(cita).replace(/^\s*[123]\s*/, ''));
  const titulo = `${a.libro} ${a.cap}${capCompleto ? '' : ':' + primero + (ultimo !== primero ? '-' + ultimo : '')} (${version}${b ? ' + ' + version2 : ''})`;
  return { tipo: 'biblia', titulo, diapos, cita, version, version2: b ? version2 : '', grupo: grupo > 1 ? grupo : undefined };
}

async function presDeItem(it) {
  if (it.tipo === 'cancion') {
    const c = D.canciones.find(x => x.id === it.id);
    if (!c) throw new Error(`La canción «${it.titulo}» ya no existe.`);
    return presCancion(c, it.orden);
  }
  if (it.tipo === 'biblia') {
    const p = await presDeBiblia(it.cita, it.version, it.version2, it.grupo || 1);
    if (it.verso) { p.objetivo = idxVerso(p, it.verso); p.verso = it.verso; }
    return p;
  }
  if (it.tipo === 'anuncios') return { tipo: 'anuncios', titulo: it.titulo, medios: it.medios, diapos: it.medios.map(n => diapoMedio(n)).filter(Boolean) };
  if (it.tipo === 'texto') return { tipo: 'texto', titulo: it.titulo, texto: it.texto, ref: it.ref, diapos: [{ etiqueta: 'Texto', texto: it.texto, ref: it.ref || '' }] };
  if (it.tipo === 'diseno') {
    const d = (D.disenos || []).find(x => x.id === it.id);
    if (!d) throw new Error(`El diseño «${it.titulo}» ya no existe.`);
    return presDiseno(d);
  }
  throw new Error('Tipo desconocido');
}

function diapoMedio(nombre) {
  const m = D.medios.find(x => x.nombre === nombre);
  return m ? { etiqueta: { video: 'Video', youtube: 'YouTube', imagen: 'Imagen' }[m.tipo], medio: { src: m.src, tipo: m.tipo, miniatura: m.miniatura }, nombre: m.titulo || nombre } : null;
}

function itemDePres(p) {
  if (p.tipo === 'cancion') return { tipo: 'cancion', id: p.id, titulo: p.titulo, orden: p.orden };
  if (p.tipo === 'biblia') return { tipo: 'biblia', cita: p.cita, version: p.version, version2: p.version2, titulo: p.titulo + (p.verso && !/:/.test(p.cita) ? ` · v. ${p.verso}` : ''), verso: p.verso || undefined, grupo: p.grupo };
  if (p.tipo === 'anuncios') return { tipo: 'anuncios', medios: p.medios, titulo: p.titulo };
  if (p.tipo === 'texto') return { tipo: 'texto', texto: p.texto, ref: p.ref, titulo: p.titulo };
  if (p.tipo === 'diseno') return { tipo: 'diseno', id: p.id, titulo: p.titulo };
}

const presCentro = () => pres;

function abrirPres(p, idxServicio = -1) {
  pres = p;
  idxServicioSel = idxServicio;
  pintarPres();
  pintarServicio();
  if (window.alAbrirPres) alAbrirPres(p);
}

// ------------------------------------------------------------------ al aire
function textoDiapo(d) { return d ? (d.medio ? `[${d.etiqueta}] ${d.nombre || ''}` : d.pagina ? `[${d.etiqueta}]` : sinAst(d.texto)) : ''; }
// Fondo propio de una canción (estilo «lyric video»): {tipo:'anim', src:'nubes', colorFondo, colorRef} o un archivo
function fondoDeEstilo(e) {
  if (!e || !e.fondo) return null;
  if (e.fondo.startsWith('anim:')) return { tipo: 'anim', src: e.fondo.slice(5), colorFondo: e.colorFondo, colorRef: e.colorRef };
  const m = D.medios.find(x => x.nombre === e.fondo);
  return m ? { src: m.src, tipo: m.tipo } : null;
}
let fondoPropio = false;   // la canción al aire puso su propio fondo
let revelados = null;      // modo «con cada toque»: palabras visibles

async function enviar(cambio) {
  if (sinAire() && CONTENIDO.some(k => k in cambio)) return avisarPreparar();
  try { await postJSON('/api/vivo', cambio); } catch (e) { avisar('No se pudo enviar a la pantalla: ' + e.message, true); }
}

// «Volver»: si estabas en una canción (o un texto) y pones un versículo o un anuncio, recuerda en qué diapositiva ibas
let volverA = null, ultimoVivo = null; // ultimoVivo: lo último que salió, aunque ya se haya limpiado la pantalla
function recordarVuelta(p) {
  const igual = q => q === p || mismoItem(itemDePres(q), itemDePres(p));
  if (p.tipo === 'cancion' || (volverA && igual(volverA.p))) { volverA = null; return; }
  const u = ultimoVivo;
  if (u && ['cancion', 'texto', 'diseno'].includes(u.p.tipo) && u.p.tipo !== p.tipo) volverA = { ...u };
}
function volver() {
  if (sinAire()) return avisarPreparar();
  if (!volverA) return avisar('Todavía no hay a dónde volver');
  let { p, i } = volverA;
  // Si la canción se editó mientras tanto, se usa como está ahora
  if (p.tipo === 'cancion') { const c = D.canciones.find(x => x.id === p.id); if (c) p = presCancion(c, p.orden); }
  i = Math.min(i, p.diapos.length - 1);
  volverA = null;
  abrirPres(p, D.servicio.items.findIndex(it => mismoItem(it, itemDePres(p))));
  alAire(p, i); pintarCanciones();
  // El cursor sale de las casillas de texto, para que las flechas pasen las diapositivas de una vez
  const soltar = () => { const a = document.activeElement; if (a && /INPUT|TEXTAREA/.test(a.tagName)) a.blur(); };
  soltar(); setTimeout(soltar, 120);
}
function pintarVolver() {
  $('btnVolver').hidden = !volverA;
  if (volverA) { $('btnVolverTxt').textContent = volverA.p.tipo === 'cancion' ? 'Volver a la canción' : 'Volver'; $('btnVolver').title = `Volver a ${volverA.p.titulo || 'lo anterior'} (V)`; }
}

function alAire(p, i) {
  if (!p || i < 0 || i >= p.diapos.length) return;
  if (sinAire()) return avisarPreparar();
  recordarVuelta(p); ultimoVivo = { p, i }; pintarVolver();
  presVivo = p; idxVivo = i; p.objetivo = i; if (p.diapos[i].num) p.verso = p.diapos[i].num;
  if (pres && pres !== p && mismoItem(itemDePres(pres), itemDePres(p))) pres.objetivo = i;
  const d = p.diapos[i];
  const sig = p.diapos[i + 1];
  const cambio = { negro: false, siguiente: sig ? textoDiapo(sig) : '' };
  // Si había cuenta regresiva, se apaga al poner algo al aire (se puede volver a encender en Capas)
  if (vivo.cuenta && vivo.cuenta.hasta > Date.now()) { memoria.cuenta = vivo.cuenta; cambio.cuenta = null; }
  revelados = null;
  if (d.medio && vivo.anuncio && vivo.anuncio.src === d.medio.src && /video|youtube/.test(d.medio.tipo || '')) { enviar({ medioCtl: { accion: 'reiniciar', n: Date.now() }, medioPausa: false }); marcarVivo(); return avisar('Video desde el inicio'); }
  if (d.medio) Object.assign(cambio, { anuncio: d.medio, texto: null, diseno: null });
  else if (d.pagina) Object.assign(cambio, { anuncio: null, texto: null, diseno: { pagina: d.pagina, n: Date.now() } });
  else {
    const est = p.estilo || null;
    const tx = { texto: d.texto, texto2: d.texto2 || '', ref: d.ref || '', etiqueta: d.etiqueta || '', tipo: p.tipo === 'biblia' ? 'biblia' : p.tipo === 'cancion' ? 'cancion' : 'texto' };
    if (d.num && !d.versos) tx.num = d.num;
    if (est) tx.estilo = est;
    // Tema guardado para esta canción (tira de temas → «Guardar tema para esta canción»)
    if (p.tipo === 'cancion' && p.temaId) { const tp = (D.temas || []).find(t => t.id === p.temaId); if (tp) tx.tema = tp; }
    if (est && est.velocidad === 'toque') { revelados = 1; tx.revelados = 1; }
    Object.assign(cambio, { anuncio: null, diseno: null, texto: tx });
  }
  // fondo propio de la canción (o volver al del tema)
  const fp = !d.medio && !d.pagina ? fondoDeEstilo(p.estilo) : null;
  if (fp) { cambio.fondo = fp; cambio.usarFondoTema = true; fondoPropio = true; }
  else if (fondoPropio) { cambio.fondo = null; fondoPropio = false; }
  enviar(cambio);
  marcarVivo();
  reiniciarCarrusel();
}

async function avanzar(paso) {
  const p = presVivo || pres;
  if (!p) return;
  if (sinAire()) return avisarPreparar();
  // modo «con cada toque»: primero aparecen las palabras una por una
  if (paso > 0 && revelados != null && vivo.texto && presVivo) {
    const total = JC.contarPalabras(vivo.texto.texto);
    if (revelados < total) { revelados++; return enviar({ texto: { ...vivo.texto, revelados } }); }
  }
  const nuevo = (presVivo ? idxVivo : -1) + paso;
  if (nuevo >= 0 && nuevo < p.diapos.length) return alAire(p, nuevo);
  if (paso > 0 && nuevo >= p.diapos.length) {
    if ($('chkCarrusel').checked) return alAire(p, 0); // carrusel: vuelve a empezar
    // Al terminar, pasa al siguiente punto del servicio
    const i = D.servicio.items.findIndex(it => mismoItem(it, presVivo && itemDePres(presVivo)));
    const sigItem = D.servicio.items[i + 1];
    if (i >= 0 && sigItem) {
      try { const np = await presDeItem(sigItem); abrirPres(np, i + 1); alAire(np, 0); } catch (e) { avisar(e.message, true); }
    } else avisar('Fin de esta presentación');
  }
}
const claveItem = x => JSON.stringify([x.tipo, x.id, x.cita, x.version, x.version2, x.texto, x.medios, x.orden, x.grupo]);
const mismoItem = (a, b) => !!(a && b && claveItem(a) === claveItem(b));

function reiniciarCarrusel() {
  clearInterval(carrusel); carrusel = null;
  if ($('chkCarrusel').checked && presVivo) carrusel = setInterval(() => conPermiso(() => avanzar(1)), Number($('selCarrusel').value) * 1000);
}

function marcarVivo() {
  document.querySelectorAll('.diapo').forEach(d => {
    const i = Number(d.dataset.i);
    const c = presCentro(), esta = c && presVivo && (c === presVivo || mismoItem(itemDePres(c), itemDePres(presVivo)));
    d.classList.toggle('vivo', !!esta && i === idxVivo);
  });
  const vivoEl = document.querySelector('.diapo.vivo');
  if (vivoEl) vivoEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  if (window.marcarVistas) marcarVistas();
  pintarServicio();
}

// ------------------------------------------------------------------ pintar centro
const ayudaInicio = $('diapos').querySelector('.vacio'); // los primeros pasos: se ven siempre que no hay nada abierto
function pintarPres() {
  const pres = presCentro(); // lo que se ve en el centro
  const cont = $('diapos');
  cont.innerHTML = '';
  $('btnEditarCancion').hidden = !(pres && (pres.tipo === 'cancion' || pres.tipo === 'diseno'));
  $('tituloPres').textContent = pres ? pres.titulo.replace(/ \([^)]*\)$/, m => pres.tipo === 'biblia' ? '' : m) : 'Nada abierto';
  cont.dataset.tipo = pres ? pres.tipo : '';
  if (window.pintarPartes) pintarPartes();
  if (!pres) return cont.append(ayudaInicio);
  if (!pres.diapos.length) {
    cont.append(el('div', { class: 'vacio' }, el('h2', { text: 'Sin diapositivas' }),
      el('p', { text: pres.tipo === 'cancion' ? 'Esta canción no tiene letra todavía. Ábrela con «Editar» para escribirla.' : 'No hay nada que mostrar.' })));
    return;
  }
  pres.diapos.forEach((d, i) => {
    const claseEti = normal(d.etiqueta || '').replace(/[^a-z]/g, '').replace(/\d/g, '');
    const tipoEti = ['coro', 'verso', 'puente', 'precoro'].find(k => claseEti.startsWith(k)) || '';
    const biblia = pres.tipo === 'biblia';
    const tarjeta = el('div', { class: 'diapo' + (d.pagina || d.medio ? ' con-medio' : ''), 'data-i': i, title: preparando ? 'Clic para verla en el Previo' : 'Clic para ponerla al aire', onclick: () => tocarDiapo(i) },
      el('div', { class: 'd-cab' }, biblia ? el('b', { text: d.versos && d.versos.length > 1 ? `${d.versos[0]}-${d.versos[d.versos.length - 1]}` : d.num || '…' }) : el('span', { class: 'num', text: i + 1 }),
        !biblia && d.etiqueta ? el('span', { class: 'eti ' + tipoEti, text: d.etiqueta }) : null,
        biblia && d.num && window.estrellaVersiculo ? estrellaVersiculo(pres, d) : null),
      d.pagina ? miniatura(d.pagina) :
      d.medio ? (d.medio.tipo === 'video' ? el('video', { src: d.medio.src, muted: true, preload: 'metadata' }) : el('img', { src: d.medio.tipo === 'youtube' ? d.medio.miniatura : d.medio.src, loading: 'lazy' }))
        : el('div', { class: 'tx' }, textoConAcentos(d.texto), d.texto2 ? el('div', { class: 'tx2', text: d.texto2 }) : null));
    arrastrable(tarjeta, () => {
      const it = itemDePres(pres); if (!it) return null;
      if (pres.tipo === 'biblia' && d.num) { it.verso = d.num; if (!/:/.test(pres.cita)) it.titulo = pres.titulo + ` · v. ${d.num}`; }
      return it;
    });
    cont.append(tarjeta);
  });
  marcarVivo();
}
// Un clic en una diapositiva: en vivo sale al aire; en Preparar se ve en el Previo
function tocarDiapo(i) {
  if (!pres) return;
  marcarObjetivo(i);
  const d = pres.diapos[i], c = pres.tipo === 'biblia' && leerCita(pres.cita);
  if (c && c.libro && d.num) { $('citaBiblia').value = `${libros()[c.libro - 1]} ${c.cap}:${d.num}`; $('campoCita').classList.remove('vacia'); marcarCitaProyectada(true); }
  if (!preparando) alAire(pres, i);
}

// ------------------------------------------------------------------ servicio
let guardarServicioT = null;
function guardarServicio() {
  clearTimeout(guardarServicioT);
  guardarServicioT = setTimeout(() => guardarServicioYa().catch(e => avisar(e.message, true)), 300);
}
// Guarda sin esperar (antes de abrir otro servicio, para no perder el último cambio)
function guardarServicioYa() { clearTimeout(guardarServicioT); return postJSON('/api/servicio', D.servicio); }

const ICO_TIPO = { cancion: 'cancion', biblia: 'biblia', anuncios: 'medios', texto: 'anuncio', diseno: 'diseno' };
const ICONOS = { cancion: 'Canción', biblia: 'Biblia', anuncios: 'Anuncios', texto: 'Texto', diseno: 'Diseño' };
let arrastre = -1;
function detalleItem(it) {
  const n = k => k === 1 ? '1 parte' : `${k} partes`;
  if (it.tipo === 'cancion') { const c = D.canciones.find(x => x.id === it.id); return !c ? 'Canción' : 'Canción · ' + (it.orden ? 'con su orden' : n(partesDeCancion(c).length)); }
  if (it.tipo === 'biblia') return 'Biblia · ' + it.version;
  if (it.tipo === 'anuncios' && it.medios.length === 1) { const m = D.medios.find(x => x.nombre === it.medios[0]); return m && m.tipo !== 'imagen' ? 'Video' : 'Imagen'; }
  return ICONOS[it.tipo] || it.tipo;
}
// ---------- Arrastrar y clic derecho (agregar al servicio desde cualquier lista) ----------
const TIPO_ARRASTRE = 'application/x-jc-item';
function agregarAlServicio(it, pos = D.servicio.items.length, abrir = false) {
  if (!it) return;
  pos = Math.max(0, Math.min(pos, D.servicio.items.length));
  D.servicio.items.splice(pos, 0, it);
  if (idxServicioSel >= pos) idxServicioSel++;
  if (abrir) idxServicioSel = pos;
  guardarServicio(); pintarServicio();
  avisar(`Agregado al servicio: ${it.titulo}`);
}
// Hace que un elemento de una lista se pueda arrastrar al servicio y tenga menú de clic derecho.
// dameItem() devuelve el elemento del servicio; dameOpciones() opciones extra del menú.
function arrastrable(nodo, dameItem, extras = {}) {
  nodo.draggable = true;
  nodo.addEventListener('dragstart', e => {
    const it = dameItem(); if (!it) return;
    e.dataTransfer.setData(TIPO_ARRASTRE, JSON.stringify(it));
    e.dataTransfer.setData('text/plain', it.titulo || '');
    e.dataTransfer.effectAllowed = 'copy';
    const f = el('div', { class: 'arrastre-fantasma', text: '+ ' + (it.titulo || 'Agregar') });
    document.body.append(f); e.dataTransfer.setDragImage(f, 10, 14); setTimeout(() => f.remove(), 0);
    $('listaServicio').classList.add('soltar');
  });
  nodo.addEventListener('dragend', () => $('listaServicio').classList.remove('soltar'));
  nodo.addEventListener('contextmenu', e => {
    const it = dameItem(); if (!it) return;
    e.preventDefault();
    menuCtx(e.clientX, e.clientY, [
      ['＋', 'Agregar al servicio', () => agregarAlServicio(it)],
      ['⤒', 'Agregar después del seleccionado', () => agregarAlServicio(it, idxServicioSel >= 0 ? idxServicioSel + 1 : D.servicio.items.length)],
      null,
      ['▶', 'Abrir', async () => { try { abrirPres(await presDeItem(it)); } catch (er) { avisar(er.message, true); } }],
      ['●', 'Poner al aire', async () => { try { const p = await presDeItem(it); abrirPres(p); alAire(p, p.objetivo || 0); } catch (er) { avisar(er.message, true); } }],
      ['⏰', 'Programar a una hora…', () => programarTarea({ nombre: it.titulo, tipo: 'item', item: it })],
      ['★', favDeItem(it).tipo === 'fondo' ? 'Agregar a favoritos (de fondo)' : 'Agregar a favoritos', () => agregarFavorito(favDeItem(it))],
      ...(favDeItem(it).tipo === 'fondo' ? [['★', 'Agregar a favoritos (pantalla completa)', () => agregarFavorito({ nombre: it.titulo, tipo: 'item', item: it })]] : []),
      ...(extras.opciones ? [null, ...extras.opciones()] : []),
    ]);
  });
}
const ICO_MENU = { '＋': 'agregar', '⤒': 'alservicio', '▶': 'jugar', '●': 'proyectar', '⏰': 'reloj', '★': 'estrella', '✎': 'editar', '▣': 'fondo', '♪': 'cancion', '♫': 'musica', '👁': 'prueba', '✦': 'tema', '×': 'cerrar', '←': 'izquierda', '→': 'derecha', '↑': 'subir', '☰': 'servicios' };
const icoMenu = i => ICO_MENU[i] ? icono(ICO_MENU[i]) : el('span', { class: 'ic', text: i });
function menuCtx(x, y, opciones) {
  document.querySelectorAll('.menu-ctx').forEach(m => m.remove());
  const m = el('div', { class: 'menu-ctx', role: 'menu' });
  for (const o of opciones) {
    if (!o) { m.append(el('hr')); continue; }
    const [ico, txt, fn, clase] = o;
    m.append(el('button', { type: 'button', class: clase || '', onclick: () => { m.remove(); fn(); } }, icoMenu(ico), el('span', { text: txt })));
  }
  document.body.append(m);
  const r = m.getBoundingClientRect();
  m.style.left = Math.min(x, innerWidth - r.width - 6) + 'px';
  m.style.top = Math.min(y, innerHeight - r.height - 6) + 'px';
  const cerrar = ev => { if (!m.contains(ev.target)) { m.remove(); removeEventListener('mousedown', cerrar, true); } };
  setTimeout(() => addEventListener('mousedown', cerrar, true));
  addEventListener('keydown', function esc(ev) { if (ev.key === 'Escape') { m.remove(); removeEventListener('keydown', esc); } });
}

// La lista del servicio recibe lo que se suelta (de otras listas o para cambiar el orden)
(function prepararSoltar() {
  const ol = $('listaServicio');
  const limpiarMarcas = () => ol.querySelectorAll('.marca-arriba,.marca-abajo').forEach(x => x.classList.remove('marca-arriba', 'marca-abajo'));
  function posicion(e) {
    const lis = [...ol.querySelectorAll('li:not(.vacia)')];
    for (let i = 0; i < lis.length; i++) { const r = lis[i].getBoundingClientRect(); if (e.clientY < r.top + r.height / 2) return { i, li: lis[i], arriba: true }; }
    return { i: lis.length, li: lis[lis.length - 1], arriba: false };
  }
  ol.addEventListener('dragover', e => {
    const tipos = [...e.dataTransfer.types];
    if (!tipos.includes(TIPO_ARRASTRE) && arrastre < 0) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = arrastre >= 0 ? 'move' : 'copy';
    limpiarMarcas(); ol.classList.add('soltar');
    const p = posicion(e); if (p.li) p.li.classList.add(p.arriba ? 'marca-arriba' : 'marca-abajo');
  });
  ol.addEventListener('dragleave', e => { if (!ol.contains(e.relatedTarget)) { limpiarMarcas(); if (arrastre < 0) ol.classList.remove('soltar'); } });
  ol.addEventListener('drop', e => {
    e.preventDefault(); limpiarMarcas(); ol.classList.remove('soltar');
    let { i } = posicion(e);
    if (arrastre >= 0) {
      const desde = arrastre; arrastre = -1;
      if (i > desde) i--;
      if (i === desde) return;
      const [m] = D.servicio.items.splice(desde, 1);
      D.servicio.items.splice(i, 0, m);
      if (idxServicioSel === desde) idxServicioSel = i;
      guardarServicio(); pintarServicio(); return;
    }
    const datos = e.dataTransfer.getData(TIPO_ARRASTRE);
    if (datos) { try { agregarAlServicio(JSON.parse(datos), i); } catch {} }
  });
})();

function pintarServicio() {
  const ol = $('listaServicio');
  ol.innerHTML = '';
  $('tituloServicio').value = D.servicio.titulo || 'Servicio';
  if (!D.servicio.items.length) {
    ol.append(el('li', { class: 'vacia', text: 'Arrastra aquí canciones, versículos, imágenes o diseños. También con clic derecho → «Agregar al servicio».' }));
    publicarPanel();
    return;
  }
  const itemVivo = presVivo && itemDePres(presVivo);
  const enAire = itemVivo ? D.servicio.items.findIndex(it => mismoItem(it, itemVivo)) : -1, sigue = enAire >= 0 ? enAire + 1 : -1;
  const quitar = i => {
    D.servicio.items.splice(i, 1);
    if (idxServicioSel === i) idxServicioSel = -1; else if (idxServicioSel > i) idxServicioSel--;
    guardarServicio(); pintarServicio();
  };
  const mover = (i, d) => {
    const j = i + d; if (j < 0 || j >= D.servicio.items.length) return;
    const [m] = D.servicio.items.splice(i, 1); D.servicio.items.splice(j, 0, m);
    if (idxServicioSel === i) idxServicioSel = j; else if (idxServicioSel === j) idxServicioSel = i;
    guardarServicio(); pintarServicio();
  };
  D.servicio.items.forEach((it, i) => {
    const abrir = async () => { try { abrirPres(await presDeItem(it), i); } catch (e) { avisar(e.message, true); } };
    const li = el('li', {
      draggable: 'true', class: [i === idxServicioSel ? 'sel' : '', mismoItem(it, itemVivo) ? 'envivo' : ''].join(' '),
      title: 'Clic para abrir · doble clic al aire · arrastra para cambiar el orden · clic derecho para más',
      onclick: abrir,
      ondblclick: async () => { try { const p = await presDeItem(it); abrirPres(p, i); alAire(p, p.objetivo || 0); } catch (e) { avisar(e.message, true); } },
      ondragstart: e => { arrastre = i; li.classList.add('arrastrando'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', it.titulo || ''); },
      ondragend: () => { arrastre = -1; li.classList.remove('arrastrando'); ol.classList.remove('soltar'); },
      oncontextmenu: e => {
        e.preventDefault();
        menuCtx(e.clientX, e.clientY, [
          ['▶', 'Abrir', abrir],
          ['●', 'Poner al aire', async () => { try { const p = await presDeItem(it); abrirPres(p, i); alAire(p, p.objetivo || 0); } catch (er) { avisar(er.message, true); } }],
          null,
          ['↑', 'Subir', () => mover(i, -1)],
          ['↓', 'Bajar', () => mover(i, 1)],
          ['⧉', 'Duplicar', () => agregarAlServicio(JSON.parse(JSON.stringify(it)), i + 1)],
          ['⏰', 'Programar a una hora…', () => programarTarea({ nombre: it.titulo, tipo: 'item', item: it })],
          ['★', 'Agregar a favoritos', () => agregarFavorito({ nombre: it.titulo, tipo: 'item', item: JSON.parse(JSON.stringify(it)) })],
          null,
          ['×', 'Quitar del servicio', () => quitar(i), 'peligro'],
        ]);
      },
    },
    el('span', { class: 'ico' }, icono(ICO_TIPO[it.tipo] || 'cancion')),
    el('span', { class: 'n' }, el('b', { text: it.titulo }), el('small', { text: detalleItem(it) })),
    mismoItem(it, itemVivo) ? el('span', { class: 'eti-aire', text: 'Al aire' }) : i === sigue ? el('span', { class: 'eti-sigue', text: 'Sigue' }) : null,
    el('button', { class: 'x', title: 'Quitar del servicio', 'aria-label': 'Quitar del servicio', onclick: e => { e.stopPropagation(); quitar(i); } }, icono('cerrar')));
    ol.append(li);
  });
  publicarPanel();
}

arrastrable($('tituloPres'), () => presCentro() ? itemDePres(presCentro()) : null);
$('tituloPres').title = 'Arrastra este título al servicio para agregarlo';
$('btnAgregarServicio').onclick = () => {
  const p = presCentro(); if (!p) return;
  agregarAlServicio(itemDePres(p), D.servicio.items.length, true); pintarPartes();
};
$('tituloServicio').onchange = e => { D.servicio.titulo = e.target.value.trim() || 'Servicio'; guardarServicio(); };

// ------------------------------------------------------------------ canciones
function pintarCanciones() {
  const q = normal($('buscarCancion').value).trim();
  const ul = $('listaCanciones');
  ul.innerHTML = '';
  const lista = D.canciones.filter(c => !q || normal(c.titulo + ' ' + c.autor + ' ' + sinAcordes(c.letra || '')).includes(q));
  if (!lista.length) ul.append(el('li', { class: 'vacia', text: q ? 'No hay canciones con esa búsqueda.' : 'Todavía no hay canciones. Pulsa «+ Nueva» o «Subir…».' }));
  for (const c of lista) {
    const primera = sinAst((diaposDeCancion(c)[0] || {}).texto || '');
    const li = el('li', { class: pres && pres.tipo === 'cancion' && pres.id === c.id ? 'sel' : '',
      title: 'Clic para abrir · doble clic para lanzarla · clic derecho para editar y más · arrastra al servicio o a favoritos',
      onclick: () => { abrirPres(presCancion(c)); pintarCanciones(); },
      ondblclick: () => { const p = presCancion(c); abrirPres(p); alAire(p, 0); } },
      el('div', { class: 't', text: c.titulo }), el('div', { class: 'sub', text: c.autor ? `${c.autor} · ${primera.split('\n')[0]}` : primera.split('\n')[0] }),
      el('div', { class: 'acc' }, preparando ? null : el('button', { type: 'button', class: 'btn mini vivo', title: 'Poner al aire', 'aria-label': 'Poner al aire ' + c.titulo, onclick: e => { e.stopPropagation(); const p = presCancion(c); abrirPres(p); alAire(p, 0); } }, icono('jugar')), el('button', { type: 'button', class: 'btn mini', title: 'Agregar al servicio', 'aria-label': 'Agregar al servicio ' + c.titulo, onclick: e => { e.stopPropagation(); agregarAlServicio({ tipo: 'cancion', id: c.id, titulo: c.titulo }); } }, icono('agregar')), el('button', { type: 'button', class: 'btn mini', title: 'Editar', 'aria-label': 'Editar ' + c.titulo, onclick: e => { e.stopPropagation(); abrirEditorCancion(c); } }, icono('editar'))));
    arrastrable(li, () => ({ tipo: 'cancion', id: c.id, titulo: c.titulo }), { opciones: () => [['✎', 'Editar canción', () => abrirEditorCancion(c)]] });
    ul.append(li);
  }
}
$('buscarCancion').oninput = pintarCanciones;
$('buscarCancion').onkeydown = e => { if (e.key === 'Enter') { const li = $('listaCanciones').querySelector('li:not(.vacia)'); if (li) li.click(); } };

let cancionEditando = null;
function abrirEditorCancion(c) {
  cancionEditando = c || null;
  $('dlgCancionTitulo').textContent = c ? 'Editar canción' : 'Nueva canción';
  $('cTitulo').value = c ? c.titulo : '';
  $('cAutor').value = c ? c.autor : '';
  $('cLetra').value = c ? c.letra : '';
  $('cBorrar').hidden = !c;
  cargarEstilo(c && c.estilo);
  contarDiapos();
  $('dlgCancion').showModal();
  previaIdx = 0; dibujarPrevia();
  $('cTitulo').focus();
}
function contarDiapos() {
  const n = diaposDeCancion({ letra: $('cLetra').value }).length;
  $('cConteo').textContent = n ? `Se verán ${n} diapositiva${n === 1 ? '' : 's'}.` : '';
}
$('cLetra').oninput = () => { contarDiapos(); clearTimeout(previaT); previaT = setTimeout(dibujarPrevia, 500); };
document.querySelectorAll('[data-dividir]').forEach(b => b.onclick = () => {
  const n = Number(b.dataset.dividir);
  const salida = [];
  let grupo = [];
  for (const l of $('cLetra').value.replace(/\r/g, '').split('\n').map(x => x.trim()).filter(Boolean)) {
    if (/^\[.+\]$/.test(l)) { if (grupo.length) salida.push(grupo.join('\n')); grupo = []; salida.push(l); continue; }
    grupo.push(l);
    if (grupo.length === n) { salida.push(grupo.join('\n')); grupo = []; }
  }
  if (grupo.length) salida.push(grupo.join('\n'));
  // las etiquetas van pegadas a su primer bloque
  $('cLetra').value = salida.join('\n\n').replace(/(\[[^\]\n]+\])\n\n/g, '$1\n');
  contarDiapos();
});
$('btnNuevaCancion').onclick = () => abrirEditorCancion(null);
$('btnEditarCancion').onclick = () => {
  if (pres && pres.tipo === 'cancion') abrirEditorCancion(D.canciones.find(c => c.id === pres.id));
  if (pres && pres.tipo === 'diseno') abrirEditor((D.disenos || []).find(d => d.id === pres.id));
};
$('cGuardar').onclick = async () => {
  const datos = { id: cancionEditando && cancionEditando.id, titulo: $('cTitulo').value, autor: $('cAutor').value, letra: $('cLetra').value, estilo: leerEstilo(), tema: (cancionEditando && cancionEditando.tema) || '' };
  try {
    const c = await postJSON('/api/canciones', datos);
    const i = D.canciones.findIndex(x => x.id === c.id);
    if (i >= 0) D.canciones[i] = c; else D.canciones.push(c);
    D.canciones.sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'));
    D.servicio.items.forEach(it => { if (it.tipo === 'cancion' && it.id === c.id) it.titulo = c.titulo; });
    $('dlgCancion').close(); pintarServicio();
    const nueva = presCancion(c, pres && pres.id === c.id ? pres.orden : undefined);
    abrirPres(nueva, idxServicioSel);
    // si esta canción está al aire, se actualiza en pantalla con el estilo nuevo (y las flechas usan la versión nueva)
    if (presVivo && presVivo.tipo === 'cancion' && presVivo.id === c.id) { const nv = JSON.stringify(presVivo.orden) === JSON.stringify(nueva.orden) ? nueva : presCancion(c, presVivo.orden); alAire(nv, Math.min(idxVivo, nv.diapos.length - 1)); }
    pintarCanciones();
    avisar('Canción guardada');
  } catch (e) { avisar(e.message, true); }
};
$('cBorrar').onclick = async () => {
  if (!cancionEditando || !confirm(`¿Borrar «${cancionEditando.titulo}»? No se puede deshacer.`)) return;
  await pedir('/api/canciones/' + encodeURIComponent(cancionEditando.id), { method: 'DELETE' });
  D.canciones = D.canciones.filter(c => c.id !== cancionEditando.id);
  $('dlgCancion').close();
  if (pres && pres.id === cancionEditando.id) abrirPres(null);
  pintarCanciones();
};

// ------------------------------------------------------------------ estilo de cada canción (letras animadas)
let previaIdx = 0, previaT = null, pararPrevia = null, estiloBase = {}, revelarT = null;
const listaFuentes = () => [...JC.FUENTES.map(f => [f.nombre, f.nombre + (f.grupo === 'Con internet' ? ' (internet)' : '')]), ...(D.fuentesPropias || []).map(f => [f.nombre, f.nombre + ' (subida)'])];
const opciones = (sel, lista, primera) => { const v = sel.value; sel.replaceChildren(...(primera ? [el('option', { value: '', text: primera })] : []), ...lista.map(([a, b]) => el('option', { value: a, text: b }))); sel.value = v; };
const opcionesFondo = () => [...JC.FONDOS_ANIM.map(a => ['anim:' + a.id, 'Animado: ' + a.nombre]), ...D.medios.filter(m => m.tipo !== 'youtube').map(m => [m.nombre, m.nombre])];
function pintarSelectsEstilo() {
  opciones($('cPreset'), [...JC.PRESETS.map(p => [p.id, p.nombre]), ['propio', 'Personalizado']], 'Usar el estilo del tema');
  opciones($('eFuente'), listaFuentes(), 'La del tema');
  opciones($('eFuenteAcento'), listaFuentes(), 'La misma');
  opciones($('eAnimacion'), JC.ANIMACIONES.map(a => [a.id, a.nombre]), 'La del tema');
  opciones($('eTransicion'), JC.TRANSICIONES.map(a => [a.id, a.nombre]), 'La del tema');
  opciones($('eEfecto'), JC.EFECTOS.map(a => [a.id, a.nombre]), 'El del tema');
  opciones($('eFondo'), opcionesFondo(), 'El del tema');
}
const CAMPOS = { eFuente: 'fuente', eFuenteAcento: 'fuenteAcento', eAnimacion: 'animacion', eVelocidad: 'velocidad', eResaltar: 'resaltar', eTransicion: 'transicion',
  eColor: 'color', eAcento: 'acento', eEfecto: 'efecto', eTamano: 'tamano', ePosicion: 'posicion', eFondo: 'fondo', eColorFondo: 'colorFondo', eColorRef: 'colorRef' };
function cargarEstilo(est) {
  pintarSelectsEstilo();
  estiloBase = est ? { ...est } : {};
  const tema = (vivo && vivo.tema) || {};
  $('cPreset').value = est ? (est.preset || 'propio') : '';
  for (const [id, k] of Object.entries(CAMPOS)) {
    const v = est && est[k] != null ? est[k] : '';
    if ($(id).type === 'color') $(id).value = v || (k === 'color' ? tema.color || '#ffffff' : k === 'colorFondo' ? tema.colorFondo || '#13171b' : tema.colorRef || '#d6b26a');
    else $(id).value = v;
  }
  if (!$('eVelocidad').value) $('eVelocidad').value = 'normal';
  if (!$('eResaltar').value) $('eResaltar').value = 'marcadas';
  if (!$('ePosicion').value) $('ePosicion').value = 'centro';
  $('eMayus').checked = est ? !!est.mayusculas : !!tema.mayusculas;
  $('eCortas').checked = !!(est && est.lineasCortas);
  $('cDetalles').open = !!est && est.preset === 'propio';
}
function leerEstilo() {
  if (!$('cPreset').value) return null;
  const e = { ...estiloBase, preset: $('cPreset').value };
  for (const [id, k] of Object.entries(CAMPOS)) { const v = $(id).value; if (v === '') delete e[k]; else e[k] = $(id).type === 'number' ? Number(v) : v; }
  e.mayusculas = $('eMayus').checked;
  e.lineasCortas = $('eCortas').checked ? 16 : 0;
  return e;
}
$('cPreset').onchange = () => {
  const p = JC.PRESETS.find(x => x.id === $('cPreset').value);
  if (p) {
    cargarEstilo({ ...p.estilo, preset: p.id, fondo: p.fondo || '', colorFondo: p.colorFondo, colorRef: p.colorRef });
  } else if ($('cPreset').value === 'propio') { estiloBase = leerEstilo() || {}; $('cDetalles').open = true; }
  else cargarEstilo(null);
  dibujarPrevia();
};
Object.keys(CAMPOS).concat(['eMayus', 'eCortas']).forEach(id => $(id).addEventListener('change', () => {
  if ($('cPreset').value === '') $('cPreset').value = 'propio';
  else if ($('cPreset').value !== 'propio') { estiloBase = leerEstilo(); $('cPreset').value = 'propio'; }
  dibujarPrevia();
}));
const estiloFinal = (tema, propio) => JC.estiloDe(tema, propio, 'cancion');
function dibujarPrevia() {
  const lienzo = $('cLienzo'), caja0 = $('cPrevia');
  clearInterval(revelarT);
  const tema = (vivo && vivo.tema) || D.temas.find(t => t.id === D.ajustes.tema) || {};
  const est = estiloFinal(tema, leerEstilo());
  // El fondo solo se rehace si cambió (al escribir la letra, solo cambia el texto)
  const claveFondo = JSON.stringify([tema.id, tema.fondo, tema.colorFondo, tema.colorRef, tema.deco, est.fondo, est.colorFondo, est.colorRef]);
  const mismoFondo = lienzo.dataset.fondo === claveFondo && lienzo.isConnected && pararPrevia !== undefined;
  if (mismoFondo) { lienzo.querySelectorAll(':scope > :not([data-fondo])').forEach(x => x.remove()); }
  else { if (pararPrevia) { pararPrevia(); pararPrevia = null; } lienzo.innerHTML = ''; lienzo.dataset.fondo = claveFondo; }
  const diapos = diaposDeCancion({ letra: $('cLetra').value });
  if (!diapos.length) diapos.push({ texto: 'Jehová es mi *pastor*\ny nada me *faltará*' });
  previaIdx = Math.max(0, Math.min(previaIdx, diapos.length - 1));
  $('cPreviaTxt').textContent = `Diapositiva ${previaIdx + 1} de ${diapos.length}`;
  // fondo
  const f = est.fondo || (tema.fondo || '');
  if (!mismoFondo) {
    lienzo.style.background = (est.fondo && est.colorFondo) || tema.colorFondo || '#000';
    const marcar = x => { if (x && x.dataset) x.dataset.fondo = '1'; return x; };
    if (f.startsWith('anim:')) {
      const c = marcar(el('canvas', { style: 'position:absolute;inset:0;width:100%;height:100%' })); lienzo.append(c);
      pararPrevia = JC.fondoAnimado(c, f.slice(5), { fondo: (est.fondo && est.colorFondo) || tema.colorFondo, acento: (est.fondo && est.colorRef) || tema.colorRef, acento2: est.fondo ? '' : tema.colorLuz2 }, { ancho: 480, alto: 270, ligero: true });
    } else if (f && !f.startsWith('estudio:')) lienzo.append(marcar(el('img', { src: '/medios/' + encodeURIComponent(f), style: 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover' })));
    if (!est.fondo) { const dc = JC.decoracion(tema.deco, JC.coloresTema(tema)); if (dc) lienzo.append(marcar(dc)); }
  }
  // texto
  const caja = JC.cajaTexto({ texto: diapos[previaIdx].texto }, est);
  JC.ponerZona(caja, JC.zona(est.posicion, { margenX: est.margenX }), 1080);
  lienzo.append(caja);
  const s = caja0.clientWidth / 1920; lienzo.style.transform = `scale(${s})`;
  document.fonts.ready.then(() => {
    JC.ajustar(caja, est.tamano || 96);
    const t = caja.querySelector('.jc-t');
    if (est.velocidad === 'toque') { let n = 1; JC.revelar(t, n, est.animacion); const total = JC.contarPalabras(diapos[previaIdx].texto); revelarT = setInterval(() => { if (++n > total) return clearInterval(revelarT); JC.revelar(t, n, est.animacion); }, 650); }
    else JC.animar(t, est.animacion, est.velocidad, .1);
  });
}
$('cVerOtra').onclick = dibujarPrevia;
$('cPrevAnt').onclick = () => { previaIdx--; dibujarPrevia(); };
$('cPrevSig').onclick = () => { previaIdx++; dibujarPrevia(); };
$('dlgCancion').addEventListener('close', () => { if (pararPrevia) { pararPrevia(); pararPrevia = null; } clearInterval(revelarT); delete $('cLienzo').dataset.fondo; });
$('btnSubirFuente').onclick = () => $('archivoFuente').click();
$('archivoFuente').onchange = async e => {
  for (const f of e.target.files) {
    try { D.fuentesPropias = (await pedir('/api/fuentes', { method: 'POST', headers: { 'x-nombre': encodeURIComponent(f.name) }, body: f })).fuentesPropias; avisar(`Fuente lista: ${f.name}`); }
    catch (err) { avisar(err.message, true); }
  }
  e.target.value = '';
  document.querySelectorAll('link[data-jc-propias]').forEach(l => { l.href = '/fuentes-propias.css?v=' + Date.now(); });
  pintarSelectsEstilo();
};

// ------------------------------------------------------------------ multimedia: YouTube y fondos animados
// YouTube (Multimedia → En línea): «Guardar y proyectar» o «Solo guardar», con nombre opcional
async function guardarYouTube(proyectar) {
  const url = $('linkYouTube').value.trim();
  if (!url) return avisar('Pega primero el link del video.', true);
  try {
    const r = await postJSON('/api/youtube', { url, nombre: $('nombreYouTube').value.trim() });
    D.medios = r.medios; $('linkYouTube').value = ''; $('nombreYouTube').value = '';
    if ($('dlgLinea').open) $('dlgLinea').close();
    pintarMedios();
    const m = D.medios.find(x => x.nombre === r.nombre);
    if (proyectarMedio && proyectar) { proyectarMedio(r.nombre, m ? m.titulo : 'YouTube'); avisar(`En pantalla y guardado en Multimedia → En línea: ${m ? m.titulo : 'video de YouTube'}`); }
    else avisar(`Guardado en Multimedia → En línea: ${m ? m.titulo : 'video de YouTube'}`);
  } catch (e) { avisar(e.message, true); }
}
$('btnYouTube').onclick = () => guardarYouTube(true);
$('btnLineaGuardar').onclick = () => guardarYouTube(false);
$('btnLineaCancelar').onclick = () => $('dlgLinea').close();
$('btnAnadirLinea').onclick = () => { $('dlgLinea').showModal(); setTimeout(() => $('linkYouTube').focus(), 50); };
// Escuchar un video de YouTube como música de fondo (sin proyectar)
function escucharYouTube(m) {
  if (!window.escucharYouTubeMusica) return;
  escucharYouTubeMusica('https://www.youtube.com/watch?v=' + String(m.nombre).replace(/^yt:/, ''), m.titulo);
  avisar('Sonando de fondo: ' + (m.titulo || 'YouTube') + ' (en ♫ Música)');
}
function proyectarMedio(nombre, titulo) { const p = { tipo: 'anuncios', titulo: titulo || nombre, medios: [nombre], diapos: [diapoMedio(nombre)].filter(Boolean) }; abrirPres(p); alAire(p, 0); }
$('linkYouTube').onkeydown = e => { if (e.key === 'Enter') $('btnYouTube').click(); };
let pararesAnim = [];
let claveAnim = '', obsAnim = null;
function pintarAnim() {
  const tema = (vivo && vivo.tema) || {};
  // Se hacen una sola vez (y solo las que se ven); se rehacen si cambian los colores del tema
  const clave = JSON.stringify(JC.coloresTema(tema));
  if (clave === claveAnim && $('rejillaAnim').children.length) return;
  claveAnim = clave;
  pararesAnim.forEach(p => p()); pararesAnim = [];
  if (obsAnim) obsAnim.disconnect();
  obsAnim = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && e.target._dibujar) { e.target._dibujar(); e.target._dibujar = null; obsAnim.unobserve(e.target); } }), { rootMargin: '200px' }) : null;
  $('rejillaAnim').replaceChildren(...JC.FONDOS_ANIM.map(a => {
    const c = el('canvas', { width: 240, height: 135 });
    c.style.background = tema.colorFondo || '#111';
    // miniatura quieta; se mueve solo al pasar el mouse (así el panel no se pone lento)
    c._dibujar = () => pararesAnim.push(JC.fondoAnimado(c, a.id, JC.coloresTema(tema), { ancho: 240, alto: 135, unCuadro: true }));
    if (obsAnim) obsAnim.observe(c); else c._dibujar();
    let mov = null;
    c.addEventListener('mouseenter', () => { mov = JC.fondoAnimado(c, a.id, JC.coloresTema(tema), { ancho: 240, alto: 135 }); });
    c.addEventListener('mouseleave', () => { if (mov) mov(); mov = null; });
    return el('div', { class: 'medio-item anim-item', title: 'Clic: ponerlo de fondo (la letra sigue igual) · 👁: verlo en el Previo · clic derecho: solo en canciones', onclick: () => usarFondo({ tipo: 'anim', src: a.id, nombre: a.nombre }, 'todo'),
      oncontextmenu: e => { e.preventDefault(); menuCtx(e.clientX, e.clientY, [['▣', 'Usar de fondo para todo', () => usarFondo({ tipo: 'anim', src: a.id, nombre: a.nombre }, 'todo')], ['♪', 'Usar de fondo solo en canciones', () => usarFondo({ tipo: 'anim', src: a.id, nombre: a.nombre }, 'canciones')], ['⏰', 'Programar a una hora…', () => programarTarea({ nombre: a.nombre, tipo: 'fondo', fondo: { tipo: 'anim', src: a.id, nombre: a.nombre } })], ['★', 'Agregar a favoritos', () => agregarFavorito({ nombre: a.nombre, tipo: 'fondo', fondo: { tipo: 'anim', src: a.id, nombre: a.nombre } })]]); } },
      c, el('span', { class: 'nombre', text: a.nombre }),
      el('button', { type: 'button', class: 'btn mini ver-previo', text: 'Previo', title: 'Ver en el Previo, con su movimiento', onclick: e => { e.stopPropagation(); window.verFondoEnPrevio && verFondoEnPrevio({ tipo: 'anim', src: a.id, nombre: a.nombre }, a.nombre); } }));
  }));
}
// Controles del video al aire (o del video de fondo si no hay otro)
function controlVideo(accion, capa) {
  if (accion === 'silencio') { const v = !vivo.medioMudo; return enviar({ medioMudo: v, medioCtl: { accion, valor: v, n: Date.now(), capa } }); }
  if (accion === 'alternar') accion = vivo.medioPausa ? 'play' : 'pausa';
  if (accion === 'bucle') return enviar({ medioBucle: vivo.medioBucle === false });
  enviar({ medioCtl: { accion, n: Date.now(), capa }, medioPausa: accion === 'pausa' });
}
function pintarBarraVideo(nombreMedio) {
  const a = vivo.anuncio, f = !vivo.sinFondo && vivo.fondo;
  const enAire = a && /video|youtube/.test(a.tipo || '') ? a : null;
  const deFondo = !enAire && f && f.tipo === 'video' ? f : null;
  const v = enAire || deFondo;
  const barra = $('barraVideo'); barra.hidden = !v;
  if (!v) return;
  barra.dataset.capa = enAire ? 'anuncio' : 'fondo';
  $('bvNombre').textContent = (enAire ? '' : 'Fondo: ') + nombreMedio(v);
  $('bvPlay').textContent = vivo.medioPausa ? '▶' : '❚❚';
  $('bvPlay').title = vivo.medioPausa ? 'Reproducir' : 'Pausa';
  $('bvBucle').classList.toggle('on', vivo.medioBucle !== false);
  $('bvBucle').hidden = !enAire || a.tipo === 'youtube';
  $('bvMudo').textContent = vivo.medioMudo ? '🔇' : '🔊';
  $('bvMudo').hidden = !enAire;
}
document.querySelectorAll('#barraVideo [data-bv]').forEach(b => b.onclick = () => controlVideo(b.dataset.bv, $('barraVideo').dataset.capa));
// Tiempo del video al aire: arrastrar, ±10 s, ir a un minuto y volumen
const fmtT = s => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
const leerT = txt => { const p = String(txt).trim().replace(/[.,]/g, ':').split(':').map(Number); if (p.some(isNaN) || !p.length) return null; return p.reduce((a, n) => a * 60 + n, 0); };
let medioEst = null, arrastrandoBV = false, volT = 0;
const ctlMedio = (accion, valor) => enviar({ medioCtl: { accion, valor, n: Date.now(), capa: $('barraVideo').dataset.capa } });
document.querySelectorAll('#barraVideo [data-bv-mover]').forEach(b => b.onclick = () => ctlMedio('mover', +b.dataset.bvMover));
$('bvPos').addEventListener('input', () => { arrastrandoBV = true; if (medioEst && medioEst.dur) $('bvT').textContent = fmtT($('bvPos').value / 1000 * medioEst.dur); });
$('bvPos').addEventListener('change', () => { arrastrandoBV = false; if (medioEst && medioEst.dur) ctlMedio('ir', $('bvPos').value / 1000 * medioEst.dur); });
$('bvIr').addEventListener('keydown', e => { if (e.key !== 'Enter') return; const t = leerT(e.target.value); if (t === null) return avisar('Escribe el minuto así: 2:30', true); ctlMedio('ir', t); e.target.value = ''; e.target.blur(); avisar('Video en ' + fmtT(t)); });
$('bvVol').addEventListener('input', e => { clearTimeout(volT); volT = setTimeout(() => ctlMedio('volumen', +e.target.value), 120); });
function pintarEstadoMedio() {
  const d = medioEst, viejo = !d || Date.now() - (d.recibido || 0) > 4000;
  const t = d ? d.t + (d.pausa || viejo ? 0 : (Date.now() - d.recibido) / 1000) : 0;
  $('bvT').textContent = arrastrandoBV ? $('bvT').textContent : d ? fmtT(t) : '0:00';
  $('bvDur').textContent = d && d.dur ? fmtT(d.dur) : '--:--';
  $('bvPos').disabled = !(d && d.dur);
  if (!arrastrandoBV) $('bvPos').value = d && d.dur ? Math.round(Math.min(1, t / d.dur) * 1000) : 0;
  if (d && document.activeElement !== $('bvVol')) $('bvVol').value = d.mudo ? 0 : d.vol;
  const au = $('bvAudio');
  if (!d) { au.textContent = 'Esperando al proyector…'; au.className = 'bv-audio'; return; }
  if (d.audio === false) { au.textContent = 'Este video no tiene audio'; au.className = 'bv-audio no'; }
  else if (d.mudo) { au.textContent = '🔇 Sin sonido en el proyector'; au.className = 'bv-audio no'; }
  else { au.textContent = `🔊 Con sonido · ${d.vol}%`; au.className = 'bv-audio si'; }
}
setInterval(() => { if (!$('barraVideo').hidden) pintarEstadoMedio(); }, 500);

// ------------------------------------------------------------------ cerrar la app
$('btnCerrarApp').onclick = async () => {
  if (!confirm('¿Cerrar J.C. Lyrics por completo? El proyector dejará de recibir.')) return;
  try { await postJSON('/api/apagar', {}); } catch {}
  document.body.innerHTML = '<div style="display:grid;place-items:center;height:100vh;font:18px Montserrat,sans-serif;color:#ccc;background:#0e1114;text-align:center">J.C. Lyrics se cerró.<br>Puedes cerrar esta ventana.</div>';
  setTimeout(() => window.close(), 800);
};

// ------------------------------------------------------------------ biblia (búsqueda rápida como Holyrics)
const CAPITULOS = [50, 40, 27, 36, 34, 24, 21, 4, 31, 24, 22, 25, 29, 36, 10, 13, 10, 42, 150, 31, 12, 8, 66, 52, 5, 48, 12, 14, 3, 9, 1, 4, 7, 3, 3, 3, 2, 14, 4,
  28, 16, 24, 21, 28, 16, 16, 13, 6, 6, 4, 4, 5, 3, 6, 4, 3, 1, 13, 5, 5, 3, 5, 1, 1, 1, 22];
const ABREV = ['Gn', 'Ex', 'Lv', 'Nm', 'Dt', 'Jos', 'Jue', 'Rt', '1S', '2S', '1R', '2R', '1Cr', '2Cr', 'Esd', 'Neh', 'Est', 'Job', 'Sal', 'Pr', 'Ec', 'Cnt', 'Is', 'Jer', 'Lm', 'Ez', 'Dn', 'Os', 'Jl', 'Am', 'Abd', 'Jon', 'Mi', 'Nah', 'Hab', 'Sof', 'Hag', 'Zac', 'Mal',
  'Mt', 'Mr', 'Lc', 'Jn', 'Hch', 'Ro', '1Co', '2Co', 'Gá', 'Ef', 'Fil', 'Col', '1Ts', '2Ts', '1Ti', '2Ti', 'Tit', 'Flm', 'He', 'Stg', '1P', '2P', '1Jn', '2Jn', '3Jn', 'Jud', 'Ap'];
// Cuando varios libros empiezan igual, primero los que más se leen
const POPULARES = ['Juan', 'Salmos', 'Mateo', 'Romanos', 'Génesis', 'Isaías', 'Proverbios', 'Lucas', 'Marcos', 'Hechos', 'Efesios', 'Filipenses', 'Hebreos', 'Santiago',
  'Jeremías', '1 Corintios', '2 Corintios', 'Gálatas', 'Colosenses', '1 Juan', '1 Pedro', 'Apocalipsis', 'Éxodo', 'Josué', 'Daniel', 'Job', 'Jueces', 'Rut', '1 Samuel', 'Eclesiastés'];
const nb = s => normal(s).replace(/[^a-z0-9]/g, '');
let estructura = { version: '', libros: {} };
let candidatos = [], candIdx = 0;
const libros = () => D.libros || [];

function pintarVersiones() {
  const opts = D.biblias.map(b => el('option', { value: b.abrev, title: b.nombre, text: b.abrev }));
  const v1 = $('selVersion').value || D.ajustes.version || (D.biblias[0] && D.biblias[0].abrev);
  $('selVersion').replaceChildren(...(opts.length ? opts : [el('option', { value: '', text: 'Sin Biblias' })]));
  if (v1 && D.biblias.some(b => b.abrev === v1)) $('selVersion').value = v1;
  const v2 = $('selVersion2').value || D.ajustes.version2 || '';
  $('selVersion2').replaceChildren(el('option', { value: '', text: 'Sin 2.ª versión' }), ...D.biblias.map(b => el('option', { value: b.abrev, text: `+ ${b.abrev}` })));
  $('selVersion2').value = D.biblias.some(b => b.abrev === v2) ? v2 : '';
  $('listaVersiones').replaceChildren(...D.biblias.map(b => el('span', { class: 'chip' }, `${b.abrev} · ${b.libros} libros`,
    el('button', { title: 'Quitar esta versión', text: '×', onclick: async () => {
      if (!confirm(`¿Quitar la versión ${b.abrev}?`)) return;
      D.biblias = (await pedir('/api/biblias/' + encodeURIComponent(b.abrev), { method: 'DELETE' })).biblias; pintarVersiones();
    } }))));
  if (!D.biblias.length) $('pistaCita').innerHTML = 'Todavía no hay Biblias. Pulsa <b>⋮</b> abajo y luego <b>Importar Biblia…</b>, o <b>arrastra aquí</b> el ZIP o los archivos XML/JSON.'; else pintarPistaCita();
  cargarEstructura();
}
async function cargarEstructura() {
  const v = $('selVersion').value;
  if (!v) { estructura = { version: '', libros: {} }; return pintarSelector(); }
  if (estructura.version === v) return;
  try { estructura = { version: v, ...(await pedir('/api/biblia/estructura?version=' + encodeURIComponent(v))) }; } catch { estructura = { version: v, libros: {} }; }
  pintarSelector();
}
// Libros que empiezan con lo escrito: «ef» → Efesios, «1co» → 1 Corintios, «jn» → Juan
function librosQueEmpiezan(txt) {
  const n = nb(txt); if (!n) return [];
  const L = libros(), al = D.alias || {}, res = [];
  const m = n.match(/^([123])(.+)$/);
  if (m && al[m[2]]) { const base = L[al[m[2]] - 1].replace(/^\d /, ''); const i = L.indexOf(`${m[1]} ${base}`); if (i >= 0) res.push(i + 1); }
  if (al[n]) res.push(al[n]);
  const pop = l => { const i = POPULARES.indexOf(L[l - 1]); return i < 0 ? 100 + l : i; };
  const resto = L.map((l, i) => i + 1).filter(i => nb(L[i - 1]).startsWith(n) && !res.includes(i)).sort((a, b) => pop(a) - pop(b));
  return [...res, ...resto];
}
// Lee lo escrito: libro (texto y número), capítulo y versículos
function leerCita(valor) {
  const m = String(valor).match(/^\s*((?:[123]\s*)?[^\d:.,\s][^\d:.,]*?)\s*(?:(\d+)\s*(?:[:.,\s]\s*(\d+)?\s*(?:[-–]\s*(\d+))?)?)?\s*$/);
  if (!m) return null;
  const txt = m[1].trim();
  const exacto = libros().findIndex(l => nb(l) === nb(txt)) + 1;
  const libro = exacto || librosQueEmpiezan(txt)[0] || 0;
  return { txt, libro, exacto: !!exacto, cap: m[2] ? Number(m[2]) : null, v1: m[3] ? Number(m[3]) : null, v2: m[4] ? Number(m[4]) : null, espacio: /\s$/.test(valor) };
}
function versosDe(libro, cap) { const c = estructura.libros[libro]; return c ? c[cap - 1] || 0 : 0; }
function capsDe(libro) { const c = estructura.libros[libro]; return c ? c.length : CAPITULOS[libro - 1] || 0; }

function botonNum(n, activo, accion, doble) { return el('button', { type: 'button', class: 'num-btn' + (activo ? ' activo' : ''), text: n, onclick: accion, ondblclick: doble }); }
function pintarSelector() {
  const inp = $('citaBiblia'), comp = hayCompletado() && document.activeElement === inp;
  const cont = $('selectorBiblia'), c = leerCita(comp ? inp.value.slice(0, inp.selectionStart) : inp.value);
  const L = libros();
  const escrito = (comp ? inp.value.slice(0, inp.selectionStart) : inp.value).trim();
  if (escrito && (!c || (!c.libro && !comp))) { candidatos = []; return buscarPalabras(escrito); } // no es un libro: se buscan las palabras
  if (!c || !c.txt) { // sin nada escrito: todos los libros
    areaBiblia('selector');
    return pintarLibros();
  }
  if (comp || (!c.exacto && c.cap == null && !c.espacio)) { // escribiendo el libro: opciones
    candidatos = librosQueEmpiezan(c.txt).slice(0, 8);
    if (candIdx >= candidatos.length) candIdx = 0;
    areaBiblia('selector');
    return cont.replaceChildren(el('div', { class: 'cands' }, ...(candidatos.length ? candidatos.map((l, i) => el('button', { type: 'button', class: i === candIdx ? 'activo' : '', onclick: () => ponerCita(L[l - 1] + ' ') },
      el('b', { text: L[l - 1] }), el('span', { text: `${capsDe(l)} cap.` }))) : []), escrito.length >= 3 ? el('button', { type: 'button', class: 'buscar-pal', onclick: () => { candidatos = []; $('citaBiblia').value = escrito; $('citaBiblia').focus(); buscarPalabras(escrito); } }, el('span', { text: `Buscar «${escrito}» en los versículos` })) : null));
  }
  candidatos = [];
  const nombre = L[c.libro - 1];
  if (c.cap == null) { // libro listo: capítulos
    areaBiblia('selector');
    return cont.replaceChildren(el('div', { class: 'tit', text: `${nombre} · capítulo` }),
      el('div', { class: 'rejilla-num' }, ...Array.from({ length: capsDe(c.libro) }, (_, i) => botonNum(i + 1, false, () => ponerCita(`${nombre} ${i + 1} `)))));
  }
  // libro y capítulo: la lista de versículos (la llena abrirLoEscrito al abrir el capítulo)
  if (!D.biblias.length || (estructura.libros[c.libro] && !versosDe(c.libro, c.cap))) { areaBiblia('selector'); return cont.replaceChildren(el('p', { class: 'pista', text: D.biblias.length ? 'Ese capítulo no está en esta versión.' : 'Importa una Biblia para ver los versículos.' })); }
  areaBiblia('cap'); pintarLibros(c.libro);
}
function pintarLibros(abierto = 0) {
  const L = libros(), grupo = (ini, fin, titulo) => el('div', { class: 'grupo-libros' }, el('div', { class: 'tit', text: titulo }),
    el('div', { class: 'rejilla-libros' }, ...ABREV.slice(ini, fin).map((a, i) => el('button', { type: 'button', class: ini + i + 1 === abierto ? 'activo' : '', title: L[ini + i], text: a, onclick: () => ponerCita(L[ini + i] + ' ') }))));
  $('selectorBiblia').replaceChildren(grupo(0, 39, 'Antiguo Testamento'), grupo(39, 66, 'Nuevo Testamento'));
}

// ---------- lo que se ve debajo de la casilla: libros, resultados, el capítulo o los favoritos
function areaBiblia(cual) {
  $('selectorBiblia').hidden = cual !== 'selector' && cual !== 'cap'; $('resultadosBiblia').hidden = cual !== 'resultados';
  $('bibCap').hidden = cual !== 'cap'; $('versFav').hidden = cual !== 'favs';
  if (cual !== 'favs' && window.versFavCerrado) versFavCerrado();
}
window.pintarPistaCita = () => {
  if (!D.biblias.length) return;
  $('pistaCita').innerHTML = preparando ? '<b>Enter</b> lo muestra en el Previo · <b>Ctrl + Enter</b> lo agrega al servicio' : '<b>Enter</b> o un clic lo pone al aire · <b>↑ ↓</b> otro versículo · escribe el siguiente encima';
};
// ---------- buscar por palabras, en la misma casilla
const BP = { q: '', res: [], sel: 0 };
let buscarT = null;
function buscarPalabras(q) {
  areaBiblia('resultados'); clearTimeout(buscarT);
  if (q === BP.q) return pintarPalabras();
  BP.q = ''; BP.res = []; BP.sel = 0;
  const ul = $('resultadosBiblia'), v = $('selVersion').value;
  if (!v || q.length < 3) return ul.replaceChildren(el('li', { class: 'vacia', text: v ? 'Escribe una cita (ef 2 8) o al menos tres letras.' : 'Importa una Biblia para buscar.' }));
  ul.replaceChildren(el('li', { class: 'vacia', text: 'Buscando…' }));
  return new Promise(ok => { buscarT = setTimeout(async () => {
    try {
      const { resultados } = await pedir(`/api/biblia/buscar?version=${encodeURIComponent(v)}&q=${encodeURIComponent(q)}`);
      if ($('citaBiblia').value.trim() !== q) return;
      Object.assign(BP, { q, res: resultados, sel: 0 }); pintarPalabras();
    } catch (e) { avisar(e.message, true); } finally { ok(); }
  }, 180); });
}
function pintarPalabras() {
  $('resultadosBiblia').replaceChildren(...(BP.res.length ? BP.res.map((r, i) => el('li', { class: i === BP.sel ? 'sel' : '', title: preparando ? 'Clic para verlo en el Previo' : 'Clic para ponerlo al aire', onclick: () => usarPalabra(r) },
    el('div', { class: 't', text: r.cita }), el('div', { class: 'sub', text: r.texto }))) : [el('li', { class: 'vacia', text: 'Ningún versículo tiene esas palabras.' })]));
  const s = $('resultadosBiblia').children[BP.sel]; if (s && BP.sel) s.scrollIntoView({ block: 'nearest' });
}
async function usarPalabra(r) {
  await abrirCita(r.cita);
  if (!preparando && pres && pres.tipo === 'biblia') { alAire(pres, pres.objetivo || 0); marcarCitaProyectada(true); }
}
// ---------- el capítulo abierto se lee en el centro; aquí se cambia de capítulo
let capAbierto = null;
window.alAbrirCapitulo = p => {
  capAbierto = p; const i = $('citaBiblia'), c = leerCita(p.cita);
  if (document.activeElement !== i) { i.value = p.cita + (p.verso && !/:/.test(p.cita) ? ':' + p.verso : ''); $('campoCita').classList.remove('vacia'); marcarCitaProyectada(true); areaBiblia('cap'); pintarLibros(c && c.libro); }
  else if (!i.value || citaProyectada) { areaBiblia('cap'); pintarLibros(c && c.libro); }
  $('capTit').textContent = p.titulo.replace(/ \([^)]*\)$/, '').replace(/:.*$/, '');
  $('capAnt').disabled = !c || !c.libro || (c.libro === 1 && c.cap === 1); $('capSig').disabled = !c || !c.libro || (c.libro === 66 && c.cap >= capsDe(66));
};
// Cambiar cuántos versículos van juntos: se queda en el mismo versículo
async function ponerPorPantalla(n) {
  porPantalla = n; try { localStorage.setItem('jc-versos', n); } catch {}
  if (!pres || pres.tipo !== 'biblia') return;
  const verso = pres.verso || (pres.diapos[pres.objetivo || 0] || {}).num;
  try { const p = await presDeBiblia(pres.cita, pres.version, pres.version2); p.verso = pres.verso; p.objetivo = idxVerso(p, verso); vistaClave = ''; abrirPres(p); } catch (e) { avisar(e.message, true); }
}
function pasarCapitulo(d) {
  const c = capAbierto && leerCita(capAbierto.cita); if (!c || !c.libro) return;
  let l = c.libro, n = c.cap + d;
  if (n < 1) { l--; n = capsDe(l); } else if (n > capsDe(l)) { l++; n = 1; }
  if (l < 1 || l > 66) return;
  ponerCita(`${libros()[l - 1]} ${n}`);
}
$('capAnt').onclick = () => pasarCapitulo(-1); $('capSig').onclick = () => pasarCapitulo(1);
$('capTit').onclick = () => { const c = capAbierto && leerCita(capAbierto.cita); if (c && c.libro) ponerCita(libros()[c.libro - 1] + ' '); };
function ponerCita(v) { const i = $('citaBiblia'); i.value = v; try { marcarCitaProyectada(false); } catch {} $('campoCita').classList.toggle('vacia', !v); i.focus(); i.setSelectionRange(v.length, v.length); candIdx = 0; pintarSelector(); programarVista(); }

// Autocompletar el libro dentro del campo (lo que falta queda seleccionado)
function completar() {
  const i = $('citaBiblia'), v = i.value;
  if (!/^\s*(?:[123]\s*)?[a-zñáéíóúü ]+$/i.test(v) || /\s$/.test(v)) return;
  const c = librosQueEmpiezan(v); if (!c.length) return;
  const nombre = libros()[c[candIdx] ? c[candIdx] - 1 : c[0] - 1];
  // cuántas letras del nombre corresponden a lo escrito
  let k = 0; while (k < nombre.length && nb(nombre.slice(0, k)) !== nb(v)) k++;
  if (nb(nombre.slice(0, k)) !== nb(v)) { if (nb(v).length >= 2) return; k = v.length; }
  if (!nb(nombre).startsWith(nb(v))) return; // es una abreviatura (jn → Juan): se acepta con espacio
  i.value = nombre; i.setSelectionRange(k, nombre.length);
}
const hayCompletado = () => { const i = $('citaBiblia'); return i.selectionStart > 0 && i.selectionStart < i.selectionEnd && i.selectionEnd === i.value.length; };
// «la» + espacio se completa como Lamentaciones; si lo que sigue es otra palabra («la paz»), vuelve a lo escrito y se busca
let porEspacio = null;
function aceptarLibro(extra = ' ') {
  const c = leerCita($('citaBiblia').value.slice(0, $('citaBiblia').selectionStart) || $('citaBiblia').value);
  const l = candidatos[candIdx] || (c && c.libro);
  if (!l) return false;
  const i = $('citaBiblia'); porEspacio = extra === ' ' && hayCompletado() ? { crudo: i.value.slice(0, i.selectionStart), libro: libros()[l - 1] + ' ' } : null;
  ponerCita(libros()[l - 1] + extra);
  return true;
}

let vistaT = null, vistaClave = '';
function programarVista() { clearTimeout(vistaT); vistaT = setTimeout(() => abrirLoEscrito().catch(() => {}), 260); }
// Abre el capítulo en el centro y marca el versículo (o solo el rango, si se escribió 16-18)
async function abrirLoEscrito(forzar) {
  const c = leerCita($('citaBiblia').value);
  const v = $('selVersion').value;
  if (!c || !c.libro || c.cap == null || !v) return null;
  const nombre = libros()[c.libro - 1];
  const rango = c.v2 && c.v1 && c.v2 > c.v1;
  const cita = rango ? `${nombre} ${c.cap}:${c.v1}-${c.v2}` : `${nombre} ${c.cap}`;
  const clave = [cita, v, $('selVersion2').value].join('|');
  if (forzar || clave !== vistaClave || !pres || pres.tipo !== 'biblia') {
    const p = await presDeBiblia(cita, v, $('selVersion2').value);
    vistaClave = clave;
    p.verso = c.v1 || undefined; abrirPres(p);
  }
  marcarObjetivo(rango ? 0 : idxVerso(pres, c.v1 || 1));
  return pres;
}
function marcarObjetivo(i) {
  if (!pres) return;
  pres.objetivo = Math.max(0, Math.min(i, pres.diapos.length - 1));
  const d = pres.diapos[pres.objetivo];
  if (d && d.num) pres.verso = d.num;
  const t = document.querySelector(`.diapo[data-i="${pres.objetivo}"]`); if (t) t.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  if (window.marcarVistas) marcarVistas();
}
async function alAireCita() {
  try {
    clearTimeout(vistaT);
    const p = await abrirLoEscrito();
    if (!p) return avisar('Escribe libro, capítulo y versículo. Ejemplo: ef 2 8', true);
    if (!preparando) alAire(p, p.objetivo || 0);
  } catch (e) { avisar(e.message, true); }
}
async function abrirCita(cita) { // usado por atajos, celular y búsqueda por palabra
  const v = $('selVersion').value;
  if (!v) return avisar('Primero importa una Biblia.', true);
  try {
    const c = leerCita(cita);
    if (c && c.libro && c.cap != null && !(c.v2 && c.v2 > (c.v1 || 0))) { ponerCita(`${libros()[c.libro - 1]} ${c.cap}${c.v1 ? ':' + c.v1 : ''}`); await abrirLoEscrito(true); }
    else abrirPres(await presDeBiblia(cita, v, $('selVersion2').value));
  } catch (e) { avisar(e.message, true); }
}

$('citaBiblia').addEventListener('input', e => {
  const pe = porEspacio, i = e.target; porEspacio = null;
  if (pe && i.value.startsWith(pe.libro) && /^[^\d\s]$/.test(i.value.slice(pe.libro.length))) i.value = pe.crudo + ' ' + i.value.slice(pe.libro.length);
  else if (e.inputType && e.inputType.startsWith('insert') && e.inputType !== 'insertFromPaste') completar();
  pintarSelector(); programarVista();
});
$('citaBiblia').addEventListener('focus', pintarSelector);
let citaProyectada = false;
function marcarCitaProyectada(si) { citaProyectada = si; $('citaBiblia').classList.toggle('proyectada', si); }
function borrarCita() { const i = $('citaBiblia'); i.value = ''; marcarCitaProyectada(false); i.focus(); candIdx = 0; pintarSelector(); $('campoCita').classList.add('vacia'); }
$('borrarCita').onclick = borrarCita;
$('citaBiblia').addEventListener('input', e => $('campoCita').classList.toggle('vacia', !e.target.value));
$('citaBiblia').addEventListener('keydown', e => {
  // Ya proyectada: lo que escribas reemplaza la cita anterior (sin borrar tecla por tecla)
  if (e.key === 'Escape' && citaProyectada && volverA) { e.preventDefault(); e.stopPropagation(); return volver(); } // versículo leído: de regreso a la canción
  if (e.key === 'Escape' && e.target.value) { e.preventDefault(); e.stopPropagation(); borrarCita(); return; }
  if (citaProyectada && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { e.target.value = ''; marcarCitaProyectada(false); }
  else if (citaProyectada && e.key === 'Backspace') { e.preventDefault(); borrarCita(); return; }
  const comp = hayCompletado();
  if (comp && (e.key === ' ' || e.key === 'Tab' || e.key === 'ArrowRight')) { e.preventDefault(); aceptarLibro(); return; }
  if (comp && /^\d$/.test(e.key)) { e.preventDefault(); aceptarLibro(' ' + e.key); return; }
  if (e.key === ' ' && !comp) { // «jn» + espacio → Juan
    const c = leerCita(e.target.value);
    if (c && !c.exacto && c.cap == null && c.libro && !/\s$/.test(e.target.value)) { e.preventDefault(); ponerCita(libros()[c.libro - 1] + ' '); return; }
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const paso = e.key === 'ArrowDown' ? 1 : -1;
    if (!$('resultadosBiblia').hidden) { BP.sel = Math.max(0, Math.min(BP.res.length - 1, BP.sel + paso)); return pintarPalabras(); }
    if (candidatos.length > 1) { candIdx = (candIdx + paso + candidatos.length) % candidatos.length; const v = e.target.value.slice(0, e.target.selectionStart); e.target.value = v; completar(); pintarSelector(); return; }
    if (pres && pres.tipo === 'biblia' && pres.objetivo != null) {
      const estabaAlAire = presVivo === pres && idxVivo === pres.objetivo;
      marcarObjetivo(pres.objetivo + paso);
      const d = pres.diapos[pres.objetivo], c = leerCita(e.target.value);
      if (d && d.num && c && c.libro && c.cap) { e.target.value = `${libros()[c.libro - 1]} ${c.cap}:${d.num}`; pintarSelector(); }
      if (estabaAlAire) alAire(pres, pres.objetivo);
    }
    return;
  }
  if (e.key === 'Enter') {
    e.preventDefault();
    if (comp) { aceptarLibro(); return; }
    if (e.ctrlKey || e.metaKey) { abrirLoEscrito().then(p => { if (p) agregarAlServicio(itemDePres(p)); }); return; }
    if (!$('resultadosBiblia').hidden) { const r = BP.q === e.target.value.trim() && BP.res[BP.sel]; if (r) usarPalabra(r); return; }
    alAireCita();
    marcarCitaProyectada(true);
  }
});
$('selVersion').onchange = $('selVersion2').onchange = () => {
  enviar({ versiones: { version: $('selVersion').value, version2: $('selVersion2').value } });
  D.ajustes.version = $('selVersion').value; D.ajustes.version2 = $('selVersion2').value;
  cargarEstructura();
  if (pres && pres.tipo === 'biblia') { vistaClave = ''; abrirLoEscrito(true).then(p => { if (!p && pres && pres.cita) abrirCita(pres.cita); }); }
};
$('btnImportarBiblia').onclick = () => $('archivoBiblia').click();
async function importarBiblias(archivos) {
  for (const f of archivos) {
    avisar(`Importando ${f.name}…`);
    try {
      const r = await pedir('/api/biblias', { method: 'POST', headers: { 'x-nombre': encodeURIComponent(f.name) }, body: f });
      D.biblias = r.biblias;
      const nuevas = r.nuevas.filter(n => !n.repetida), rep = r.nuevas.filter(n => n.repetida);
      avisar((nuevas.length ? `${nuevas.length === 1 ? 'Lista' : nuevas.length + ' Biblias listas'}: ${nuevas.map(n => n.abrev).join(', ')}` : 'No había Biblias nuevas')
        + (rep.length ? ` · ${rep.length} ya estaba${rep.length > 1 ? 'n' : ''} (${rep.map(n => n.de + ' = ' + n.abrev).join(', ')})` : ''));
    } catch (err) { avisar(`${f.name}: ${err.message}`, true); }
  }
  estructura.version = '';
  pintarVersiones();
}
$('archivoBiblia').onchange = async e => { await importarBiblias([...e.target.files]); e.target.value = ''; };
// Arrastrar el ZIP o los archivos de Biblia encima de la pestaña Biblia
{
  const zona = $('p-biblia');
  const esArchivo = e => [...(e.dataTransfer?.types || [])].includes('Files');
  zona.addEventListener('dragover', e => { if (!esArchivo(e)) return; e.preventDefault(); zona.classList.add('soltar'); });
  zona.addEventListener('dragleave', e => { if (!zona.contains(e.relatedTarget)) zona.classList.remove('soltar'); });
  zona.addEventListener('drop', e => {
    if (!esArchivo(e)) return;
    e.preventDefault(); zona.classList.remove('soltar');
    const fs = [...e.dataTransfer.files].filter(f => !/\.(png|jpe?g|gif|mp4|mov|pdf)$/i.test(f.name));
    if (!fs.length) return avisar('Suelta aquí el archivo o el ZIP de la Biblia.', true);
    importarBiblias(fs);
  });
}

// ------------------------------------------------------------------ medios
let catMedios = 'todo', obsVideos = null;
function pintarCatMedios() {
  document.querySelectorAll('#mediosCats button').forEach(b => b.classList.toggle('activa', b.dataset.c === catMedios));
  document.querySelectorAll('#p-medios [data-para]').forEach(x => { x.hidden = !x.dataset.para.split(' ').includes(catMedios); });
  if (catMedios === 'anim') pintarAnim();
  if (catMedios === 'estudio' && window.pintarRejillaEstudio) pintarRejillaEstudio();
}
document.querySelectorAll('#mediosCats button').forEach(b => b.onclick = () => { catMedios = b.dataset.c; pintarCatMedios(); pintarMedios(); });
// Pantalla del teléfono: elegir la ventana de «Pantalla inalámbrica» y mandarla al proyector
async function buscarPantallas() {
  const g = $('rejillaPantallas');
  g.replaceChildren(el('p', { class: 'pista', text: 'Buscando ventanas…' }));
  try {
    const r = await (await fetch('/api/capturas')).json();
    if (r.electron === false) return g.replaceChildren(el('p', { class: 'pista', text: 'Esto solo funciona en la app J.C. Lyrics de Windows (no en el navegador).' }));
    const vs = (r.ventanas || []).sort((a, b) => (/inal|wireless|conectar|connect|smart ?view|android|teléfono|phone/i.test(b.nombre) ? 1 : 0) - (/inal|wireless|conectar|connect|smart ?view|android|teléfono|phone/i.test(a.nombre) ? 1 : 0) || a.pantalla - b.pantalla);
    if (!vs.length) return g.replaceChildren(el('p', { class: 'pista', text: 'No encontré ventanas. Abre primero «Pantalla inalámbrica» y conecta el teléfono.' }));
    g.replaceChildren(...vs.map(v => el('div', { class: 'medio-item', title: v.nombre },
      v.img ? el('img', { src: v.img }) : el('div', { class: 'sin-img', text: '🖥' }),
      el('span', { class: 'nombre', text: (v.pantalla ? '🖥 ' : '') + v.nombre }),
      el('div', { class: 'menu-medio' },
        el('button', { class: 'btn vivo', text: 'Al aire', onclick: async () => {
          try {
            await postJSON('/api/captura', { id: v.id });
            await enviar({ anuncio: { tipo: 'pantalla', src: v.id, titulo: v.nombre, nombre: 'pantalla:' + v.id, n: Date.now() }, texto: null, diseno: null, negro: false });
            presVivo = null; idxVivo = -1; marcarVivo();
            avisar('En el proyector: ' + v.nombre);
          } catch (e) { avisar(e.message, true); }
        } })))));
  } catch (e) { g.replaceChildren(el('p', { class: 'pista', text: 'No se pudo buscar: ' + e.message })); }
}
$('btnBuscarPantallas').onclick = buscarPantallas;
$('btnQuitarPantalla').onclick = () => { if (vivo.anuncio && vivo.anuncio.tipo === 'pantalla') enviar({ anuncio: null }); postJSON('/api/captura', { id: '' }).catch(() => {}); avisar('Pantalla del teléfono quitada'); };
function marcarSeleccion() {
  document.querySelectorAll('#rejillaMedios .medio-item').forEach(it => { const s = medioSel.has(it.dataset.nombre); it.classList.toggle('sel', s); it.querySelector('.marca-sel').textContent = s ? '✓' : ''; });
  $('btnVerAnuncios').disabled = !medioSel.size;
  $('btnVerAnuncios').textContent = medioSel.size ? `Ver ${medioSel.size} seleccionado${medioSel.size > 1 ? 's' : ''} como anuncios` : 'Ver seleccionados como anuncios';
}
function pintarMedios() {
  const g = $('rejillaMedios');
  g.innerHTML = '';
  const cuenta = t => D.medios.filter(m => m.tipo === t).length;
  $('nMedTodo').textContent = D.medios.length; $('nMedImagen').textContent = cuenta('imagen'); $('nMedVideo').textContent = cuenta('video'); $('nMedLinea').textContent = cuenta('youtube');
  const lista = D.medios.filter(m => catMedios === 'todo' || (catMedios === 'linea' ? m.tipo === 'youtube' : m.tipo === catMedios));
  if (!lista.length) g.append(el('p', { class: 'pista', text: catMedios === 'linea' ? 'Aún no hay videos de YouTube. Toca «Añadir» y pega el link.' : 'Aún no hay medios. Sube imágenes de anuncios o fondos en video.' }));
  if (obsVideos) obsVideos.disconnect();
  obsVideos = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && e.target.dataset.src) { e.target.src = e.target.dataset.src; delete e.target.dataset.src; obsVideos.unobserve(e.target); } }), { rootMargin: '200px' }) : null;
  for (const m of lista) {
    const vid = m.tipo === 'video' ? el('video', { muted: true, preload: 'metadata' }) : null;
    if (vid) { if (obsVideos) { vid.dataset.src = m.src + '#t=1'; obsVideos.observe(vid); } else vid.src = m.src + '#t=1'; }
    // Clic en el cuadrito = ese video o imagen queda de FONDO (la letra y el tema siguen igual), como en Holyrics
    const item = el('div', { class: 'medio-item' + (medioSel.has(m.nombre) ? ' sel' : ''), title: m.tipo === 'youtube' ? m.titulo || m.nombre : (m.titulo || m.nombre) + ' · clic: ponerlo de fondo (la letra sigue igual) · clic derecho: más',
      onclick: e => { if (m.tipo === 'youtube' || e.target.closest('button, .marca-sel')) return; usarFondo({ src: m.src, tipo: m.tipo }, 'todo'); marcarFondoMedios(); } },
      vid || el('img', { src: m.tipo === 'youtube' ? m.miniatura : m.src, loading: 'lazy' }),
      el('span', { class: 'marca-sel', text: medioSel.has(m.nombre) ? '✓' : '', title: 'Seleccionar para anuncios', onclick: e => {
        e.stopPropagation(); medioSel.has(m.nombre) ? medioSel.delete(m.nombre) : medioSel.add(m.nombre); marcarSeleccion(); } }),
      el('span', { class: 'tipo', text: { video: 'VIDEO', youtube: 'YOUTUBE', imagen: 'IMG' }[m.tipo] }),
      el('span', { class: 'nombre', text: m.titulo || m.nombre }),
      el('span', { class: 'marca-fondo', text: 'FONDO' }),
      el('div', { class: 'menu-medio' },
        el('button', { class: 'btn vivo', text: m.tipo === 'youtube' ? 'Al aire' : 'Pantalla completa', title: 'Taparlo todo con este video o imagen (para anuncios)', onclick: () => { const p = { tipo: 'anuncios', titulo: m.nombre, medios: [m.nombre], diapos: [diapoMedio(m.nombre)] }; abrirPres(p); alAire(p, 0); } }),
        m.tipo === 'youtube' ? el('button', { class: 'btn', text: 'Escuchar', title: 'Música de fondo (solo suena en la computadora)', onclick: () => escucharYouTube(m) })
          : el('button', { class: 'btn', 'aria-label': 'Ver en el Previo', title: 'Previo: ver cómo queda de fondo, con su movimiento, antes de ponerlo', onclick: e => { e.stopPropagation(); window.verMedioEnPrevio && verMedioEnPrevio(m); } }, icono('prueba'))));
    item.dataset.nombre = m.nombre;
    arrastrable(item, () => {
      const nombres = medioSel.has(m.nombre) && medioSel.size > 1 ? D.medios.map(x => x.nombre).filter(n => medioSel.has(n)) : [m.nombre];
      return { tipo: 'anuncios', medios: nombres, titulo: nombres.length > 1 ? `Anuncios (${nombres.length})` : (m.titulo || m.nombre) };
    }, { opciones: () => [...(m.tipo === 'youtube' ? [['♫', 'Escuchar de fondo (sin proyectar)', () => escucharYouTube(m)]] : [['▣', 'Usar de fondo para todo', () => usarFondo({ src: m.src, tipo: m.tipo }, 'todo')], ['♪', 'Usar de fondo solo en canciones', () => usarFondo({ src: m.src, tipo: m.tipo }, 'canciones')], ['👁', 'Ver en el Previo', () => window.verMedioEnPrevio && verMedioEnPrevio(m)], ['✦', m.tipo === 'video' ? 'Hacer tema con este video' : 'Hacer tema con esta imagen', () => temaDesdeMedio(m)]]),
      null, ['×', 'Borrar', async () => {
        if (!confirm(`¿Borrar ${m.titulo || m.nombre}?`)) return;
        D.medios = (await pedir((m.tipo === 'youtube' ? '/api/youtube/' : '/api/medios/') + encodeURIComponent(m.nombre), { method: 'DELETE' })).medios;
        medioSel.delete(m.nombre); pintarMedios();
      }, 'peligro']] });
    g.append(item);
  }
  marcarSeleccion();
  marcarFondoMedios();
}
// Marca cuál video o imagen está puesto de fondo (FONDO, o FONDO ♪ si es solo en canciones)
function marcarFondoMedios() {
  const fondo = vivo && !vivo.sinFondo && vivo.fondo && vivo.fondo.src, fc = vivo && vivo.fondoCanciones && vivo.fondoCanciones.src;
  document.querySelectorAll('#rejillaMedios .medio-item').forEach(it => {
    const m = (D.medios || []).find(x => x.nombre === it.dataset.nombre); if (!m) return;
    const es = m.src === fondo, esC = m.src === fc;
    it.classList.toggle('es-fondo', es || esC);
    const b = it.querySelector('.marca-fondo'); if (b) b.textContent = es ? 'FONDO' : esC ? 'FONDO (canciones)' : '';
  });
}
window.marcarFondoMedios = marcarFondoMedios;
setInterval(() => { if (!document.hidden && $('p-medios') && $('p-medios').classList.contains('activa')) marcarFondoMedios(); }, 800);
$('btnVerAnuncios').onclick = () => {
  const nombres = D.medios.map(m => m.nombre).filter(n => medioSel.has(n));
  abrirPres({ tipo: 'anuncios', titulo: `Anuncios (${nombres.length})`, medios: nombres, diapos: nombres.map(diapoMedio).filter(Boolean) });
};
async function subir(archivos) {
  for (const f of archivos) {
    avisar(`Subiendo ${f.name}…`);
    try { D.medios = (await pedir('/api/medios', { method: 'POST', headers: { 'x-nombre': encodeURIComponent(f.name) }, body: f })).medios; }
    catch (e) { avisar(`${f.name}: ${e.message}`, true); }
  }
  pintarMedios(); pintarSelectsFondo();
}
$('btnSubir').onclick = () => $('archivoMedio').click();
$('archivoMedio').onchange = e => { subir([...e.target.files]); e.target.value = ''; };
const zona = $('zonaSoltar');
zona.ondragover = e => { e.preventDefault(); zona.classList.add('encima'); };
zona.ondragleave = () => zona.classList.remove('encima');
zona.ondrop = e => { e.preventDefault(); zona.classList.remove('encima'); subir([...e.dataTransfer.files]); };

// ------------------------------------------------------------------ texto rápido
function presTexto() {
  const t = $('textoRapido').value.trim();
  if (!t) { avisar('Escribe algo primero.', true); return null; }
  const tam = +($('tamTexto').dataset.propio ? $('tamTexto').value : 0);
  return { tipo: 'texto', titulo: t.split('\n')[0].slice(0, 40), texto: t, ref: $('refRapida').value.trim(), estilo: tam ? { tamano: tam } : null, diapos: [{ etiqueta: 'Texto', texto: t, ref: $('refRapida').value.trim() }] };
}
// Tamaño de la letra del texto rápido («Del tema» = el que trae el tema). Si ya está al aire, cambia en vivo.
(() => {
  const r = $('tamTexto');
  const temaTam = () => ((vivo && vivo.tema && (vivo.tema.estilo && vivo.tema.estilo.tamano || vivo.tema.tamano)) || 96);
  const pintar = () => { $('tamTextoN').textContent = r.dataset.propio ? r.value : 'del tema'; $('tamTextoTema').disabled = !r.dataset.propio; };
  let t0 = 0;
  const aplicar = () => { pintar(); try { localStorage.setItem('jc:tam-texto', r.dataset.propio ? r.value : ''); } catch {}
    clearTimeout(t0); t0 = setTimeout(() => { if (presVivo && presVivo.tipo === 'texto' && vivo.texto && vivo.texto.tipo === 'texto') { const p = presTexto(); if (p) { abrirPres(p); alAire(p, 0); } } }, 250); };
  let guardado = ''; try { guardado = localStorage.getItem('jc:tam-texto') || ''; } catch {}
  if (guardado) { r.value = guardado; r.dataset.propio = '1'; } else r.value = temaTam();
  r.addEventListener('input', () => { r.dataset.propio = '1'; aplicar(); });
  $('tamTextoMenos').onclick = () => { r.dataset.propio = '1'; r.value = +r.value - 8; aplicar(); };
  $('tamTextoMas').onclick = () => { r.dataset.propio = '1'; r.value = +r.value + 8; aplicar(); };
  $('tamTextoTema').onclick = () => { delete r.dataset.propio; r.value = temaTam(); aplicar(); };
  pintar();
})();
$('btnTextoVivo').onclick = () => { const p = presTexto(); if (p) { abrirPres(p); alAire(p, 0); } };
$('btnTextoServicio').onclick = () => { const p = presTexto(); if (p) { abrirPres(p); $('btnAgregarServicio').click(); } };

// ------------------------------------------------------------------ cuenta regresiva
// Cómo se ve la cuenta, según lo elegido en Cuenta regresiva
const opcionesCuenta = () => ({ titulo: $('cuentaTitulo').value.trim(), estilo: (document.querySelector('#cuentaEstilos .activo') || {}).dataset?.e || 'grande', gigante: $('cuentaGigante').checked, logoGrande: $('cuentaLogo').checked, final: $('cuentaFinal').value.trim(), color: window.colorCuenta ? colorCuenta() : '' });
function iniciarCuenta(hasta, opciones = opcionesCuenta()) {
  if (sinAire()) return avisarPreparar();
  // La cuenta regresiva va sola sobre el fondo: quita letra y anuncios
  enviar({ cuenta: { hasta, desde: Date.now(), total: hasta - Date.now(), ...opciones }, negro: false, texto: null, anuncio: null, siguiente: '' });
  clearInterval(carrusel); carrusel = null;
  presVivo = null; idxVivo = -1; marcarVivo();
}
// Lo que se cambie mientras corre se ve al momento y el tiempo sigue igual
const cuentaCorre = () => !!(vivo.cuenta && (vivo.cuenta.pausa != null || vivo.cuenta.hasta > Date.now()));
function cambiarCuenta(c) { if (cuentaCorre()) return enviar({ cuenta: { ...vivo.cuenta, ...c } }); }
for (const [id, k] of [['cuentaTitulo', 'titulo'], ['cuentaFinal', 'final'], ['cuentaGigante', 'gigante'], ['cuentaLogo', 'logoGrande']]) $(id).addEventListener('change', () => cambiarCuenta({ [k]: opcionesCuenta()[k] }));
$('btnCuentaIniciar').onclick = () => {
  const h = $('cuentaHora').value;
  if (h) {
    const [hh, mm] = h.split(':').map(Number);
    const d = new Date(); d.setHours(hh, mm, 0, 0);
    if (d < new Date()) d.setDate(d.getDate() + 1); // ya pasó hoy: es mañana (por ejemplo, 00:00 de Año Nuevo)
    return iniciarCuenta(d.getTime());
  }
  const seg = Math.max(0, Number($('cuentaMin').value) || 0) * 60 + Math.max(0, Math.min(59, Number($('cuentaSeg').value) || 0));
  iniciarCuenta(Date.now() + Math.max(5, seg || 300) * 1000);
};
// Cambiar el tiempo mientras corre (o en pausa)
function ajustarCuenta(seg) {
  const c = vivo.cuenta; if (!c) return;
  if (c.pausa != null) return enviar({ cuenta: { ...c, pausa: Math.max(1000, c.pausa + seg * 1000), total: Math.max(1000, (c.total || c.pausa) + seg * 1000) } });
  if (c.hasta <= Date.now()) return;
  enviar({ cuenta: { ...c, hasta: Math.max(Date.now() + 1000, c.hasta + seg * 1000), total: Math.max(1000, (c.total || c.hasta - c.desde) + seg * 1000) } });
}
function pausarCuenta() {
  const c = vivo.cuenta; if (!c) return;
  if (c.pausa != null) { const { pausa, ...resto } = c; return enviar({ cuenta: { ...resto, hasta: Date.now() + pausa, desde: Date.now() + pausa - (c.total || pausa) } }); }
  if (c.hasta > Date.now()) enviar({ cuenta: { ...c, pausa: c.hasta - Date.now() } });
}
document.querySelectorAll('#cuentaAjuste [data-aj]').forEach(b => b.onclick = () => ajustarCuenta(Number(b.dataset.aj)));
$('btnCuentaPausa').onclick = pausarCuenta;
document.querySelectorAll('#cuentaRapida [data-min]').forEach(b => b.onclick = () => { $('cuentaMin').value = b.dataset.min; $('cuentaSeg').value = 0; $('cuentaHora').value = ''; iniciarCuenta(Date.now() + Number(b.dataset.min) * 60000); });
$('btnCuentaDetener').onclick = () => enviar({ cuenta: null });
document.querySelectorAll('#cuentaEstilos button').forEach(b => b.onclick = () => {
  document.querySelectorAll('#cuentaEstilos button').forEach(x => x.classList.toggle('activo', x === b));
  // si ya está contando, cambia el estilo en vivo
  cambiarCuenta({ estilo: b.dataset.e });
});
const mmss = ms => { const s = Math.ceil(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
setInterval(() => {
  $('reloj').textContent = new Date().toLocaleTimeString('es-GT', { hour: 'numeric', minute: '2-digit' });
  const c = vivo.cuenta;
  const ms = c ? (c.pausa != null ? c.pausa : c.hasta - Date.now()) : 0;
  $('cuentaRestante').textContent = ms > 0 ? mmss(ms) + (c.pausa != null ? ' · en pausa' : '') : '';
  $('cuentaAjuste').hidden = !(ms > 0);
  $('btnCuentaPausa').textContent = c && c.pausa != null ? 'Seguir' : 'Pausa';
  $('capaRelojD').textContent = ms > 0 ? `${c.titulo ? c.titulo + ' ' : ''}${mmss(ms)}` : (memoria.cuenta && memoria.cuenta.hasta > Date.now() ? 'Apagado · sigue contando' : '—');
  $('capaReloj').classList.toggle('on', ms > 0);
}, 500);

// ------------------------------------------------------------------ capas (como en ProPresenter)
// Al apagar una capa se guarda lo que tenía, para volver a encenderla igual.
const memoria = { texto: null, anuncio: null, cuenta: null };
function alternarCapa(capa) {
  if (capa === 'texto') {
    if (vivo.texto || vivo.diseno) { memoria.texto = { texto: vivo.texto, diseno: vivo.diseno, siguiente: vivo.siguiente }; enviar({ texto: null, diseno: null, siguiente: '' }); }
    else if (memoria.texto) enviar({ texto: memoria.texto.texto, diseno: memoria.texto.diseno ? { ...memoria.texto.diseno, n: Date.now() } : null, siguiente: memoria.texto.siguiente, negro: false });
  } else if (capa === 'medio') {
    if (vivo.anuncio) { memoria.anuncio = vivo.anuncio; enviar({ anuncio: null }); }
    else if (memoria.anuncio) enviar({ anuncio: memoria.anuncio, negro: false });
  } else if (capa === 'reloj') {
    if (vivo.cuenta && vivo.cuenta.hasta > Date.now()) { memoria.cuenta = vivo.cuenta; enviar({ cuenta: null }); }
    else if (memoria.cuenta && memoria.cuenta.hasta > Date.now()) enviar({ cuenta: memoria.cuenta });
  } else if (capa === 'logo') alternarLogo();
  else if (capa === 'fondo') alternarFondo();
}
const limpiarTexto = () => alternarCapa('texto');
const limpiarTodo = () => {
  if (sinAire()) return avisarPreparar();
  if (vivo.texto || vivo.diseno) memoria.texto = { texto: vivo.texto, diseno: vivo.diseno, siguiente: vivo.siguiente };
  if (vivo.anuncio) memoria.anuncio = vivo.anuncio;
  revelados = null;
  const listo = enviar({ texto: null, anuncio: null, diseno: null, cuenta: null, nombre: null, siguiente: '' });
  idxVivo = -1; presVivo = null; clearInterval(carrusel); marcarVivo();
  return listo;
};
document.querySelectorAll('[data-primero]').forEach(b => b.onclick = () => ({ biblia: () => abrirConfig('biblias'), canciones: () => abrirConfig('respaldo'), celular: () => document.querySelector('.btn-der[data-panel=celular]').click() })[b.dataset.primero]());
$('btnVolver').onclick = () => volver();
const alternarNegro = () => enviar({ negro: !vivo.negro });
const alternarLogo = () => enviar({ logo: !vivo.logo });
// F2: oculta el fondo y al volver pone el MISMO que estaba (no el del tema)
const alternarFondo = () => {
  if (!vivo.sinFondo && (vivo.fondo || vivo.usarFondoTema !== false)) return enviar({ sinFondo: true });
  enviar(vivo.fondo || vivo.usarFondoTema !== false ? { sinFondo: false } : { sinFondo: false, usarFondoTema: true });
};
$('btnQuitarTexto').onclick = limpiarTexto;
$('btnLimpiar').onclick = limpiarTodo;
$('btnNegro').onclick = alternarNegro;
$('btnLogo').onclick = alternarLogo;
$('btnQuitarFondo').onclick = alternarFondo;
document.querySelectorAll('.interruptor[data-capa]').forEach(b => b.onclick = () => alternarCapa(b.dataset.capa));

function pintarBotonesCapas() {
  $('btnNegro').classList.toggle('on', !!vivo.negro);
  $('btnLogo').classList.toggle('on', !!vivo.logo);
  const hayFondo = !vivo.sinFondo && !!(vivo.fondo || vivo.usarFondoTema !== false);
  $('btnQuitarFondo').classList.toggle('on', hayFondo);
  // filas de capas
  const corto = t => String(t || '').replace(/\n/g, ' / ');
  $('capaTexto').classList.toggle('on', !!(vivo.texto || vivo.diseno));
  const descTexto = m => m.texto ? corto(sinAst(m.texto.texto)) : m.diseno ? 'Diseño' : '';
  $('capaTextoD').textContent = vivo.texto || vivo.diseno ? descTexto(vivo) : memoria.texto ? 'Apagado: ' + descTexto(memoria.texto) : '—';
  $('capaMedio').classList.toggle('on', !!vivo.anuncio);
  const nombreMedio = a => a.tipo === 'pantalla' ? (a.titulo || 'Pantalla del teléfono') : a.tipo === 'estudio' ? 'Estudio: ' + (a.nombre || 'fondo') : a.tipo === 'youtube' ? 'YouTube: ' + ((D.medios.find(m => m.src === a.src) || {}).titulo || a.src) : a.tipo === 'anim' ? 'Animado: ' + ((JC.FONDOS_ANIM.find(x => x.id === a.src) || {}).nombre || a.src) : decodeURIComponent(String(a.src).split('/').pop());
  $('capaMedioD').textContent = vivo.anuncio ? nombreMedio(vivo.anuncio) : memoria.anuncio ? 'Apagado: ' + nombreMedio(memoria.anuncio) : '—';
  $('capaFondo').classList.toggle('on', hayFondo);
  const tema = vivo.tema || {};
  const descFondo = vivo.fondo ? nombreMedio(vivo.fondo) : vivo.usarFondoTema !== false ? (tema.fondo ? tema.fondo.replace(/^anim:/, 'Animado: ') : 'Color del tema') + ' (tema)' : 'Sin fondo';
  $('capaFondoD').textContent = vivo.sinFondo ? 'Oculto: ' + descFondo : descFondo;
  if (vivo.fondoCanciones) $('capaFondoD').textContent += ' · Canciones: ' + nombreMedioCorto(vivo.fondoCanciones);
  pintarBarraVideo(nombreMedio);
  $('capaLogo').classList.toggle('on', !!vivo.logo);
  { const lc = vivo.logoCfg; const POS = { 'arriba-izq': '↖', 'arriba-der': '↗', 'abajo-izq': '↙', 'abajo-der': '↘', centro: 'Centro' };
    $('capaLogoD').textContent = lc ? (POS[lc.posicion || 'abajo-izq'] || '') + (lc.pie ? ' · ' + lc.pie.replace(/^PRSA?\.\s*/i, '').replace(/\b(\p{L})(\p{L}*)/gu, (m, a, b) => a + b.toLowerCase()) : '') : ''; }
  document.querySelector('[data-capa="texto"]').disabled = !vivo.texto && !vivo.diseno && !memoria.texto;
  document.querySelector('[data-capa="medio"]').disabled = !vivo.anuncio && !memoria.anuncio;
  document.querySelector('[data-capa="reloj"]').disabled = !(vivo.cuenta && vivo.cuenta.hasta > Date.now()) && !(memoria.cuenta && memoria.cuenta.hasta > Date.now());
  if ($('dlgLogos').open) pintarLogos();
}

// ------------------------------------------------------------------ logos
function pintarLogos() {
  const cfg = vivo.logoCfg || {};
  $('rejillaLogos').replaceChildren(...(D.logos || []).map(l => el('div', { class: 'logo-item' + (cfg.nombre === l.nombre ? ' sel' : ''), title: l.nombre,
    onclick: () => enviar({ logoCfg: { nombre: l.nombre }, logo: true }) },
    el('img', { src: l.src }),
    el('button', { type: 'button', class: 'x', text: '×', title: 'Borrar', onclick: async e => {
      e.stopPropagation();
      if (!confirm(`¿Borrar el logo ${l.nombre}?`)) return;
      D.logos = (await pedir('/api/logos/' + encodeURIComponent(l.nombre), { method: 'DELETE' })).logos; pintarLogos();
    } }))));
  document.querySelectorAll('#esquinasLogo button').forEach(b => b.classList.toggle('activa', b.dataset.pos === (cfg.posicion || 'abajo-izq')));
  pintarPies();
  const fijos = [...document.querySelectorAll('#logoCentro button')].map(b => b.dataset.pie);
  document.querySelectorAll('#logoCentro button').forEach(b => b.classList.toggle('activo', (cfg.pie || '') === b.dataset.pie));
  if (document.activeElement !== $('logoPieTxt')) $('logoPieTxt').value = fijos.includes(cfg.pie || '') ? '' : (cfg.pie || '');
  $('logoFondoAzul').checked = cfg.fondo !== false;
  if (document.activeElement !== $('tamLogo')) $('tamLogo').value = cfg.tamano || 12;
}
$('btnLogos').onclick = () => { pintarLogos(); $('dlgLogos').showModal(); };
// 1) dónde va (esquinas o centro) y 2) con o sin nombre debajo: se combinan como quieras
document.querySelectorAll('#esquinasLogo button').forEach(b => b.onclick = () => enviar({ logoCfg: { posicion: b.dataset.pos }, logo: true }));
$('logoPieTxt').onchange = e => enviar({ logoCfg: { pie: e.target.value.trim() }, logo: true });
$('logoFondoAzul').onchange = e => enviar({ logoCfg: { fondo: e.target.checked } });
$('tamLogo').oninput = e => enviar({ logoCfg: { tamano: Number(e.target.value) }, logo: true });
$('btnSubirLogo').onclick = () => $('archivoLogo').click();
$('archivoLogo').onchange = async e => {
  for (const f of e.target.files) {
    try {
      const r = await pedir('/api/logos', { method: 'POST', headers: { 'x-nombre': encodeURIComponent(f.name) }, body: f });
      D.logos = r.logos; enviar({ logoCfg: { nombre: r.nombre }, logo: true });
    } catch (err) { avisar(err.message, true); }
  }
  e.target.value = ''; pintarLogos();
};

// ------------------------------------------------------------------ temas (la galería está en herramientas.js)
function opcionesTemas(sel, primera) {
  const grupos = {};
  for (const t of D.temas) (grupos[t.categoria || 'Mis temas'] ||= []).push(t);
  const orden = [...(window.TEMAS_INCLUIDOS ? TEMAS_INCLUIDOS.CATEGORIAS : []), 'Mis temas'];
  const hijos = Object.keys(grupos).sort((a, b) => (orden.indexOf(a) + 99) % 99 - (orden.indexOf(b) + 99) % 99)
    .map(g => el('optgroup', { label: g }, ...grupos[g].map(t => el('option', { value: t.id, text: t.nombre }))));
  sel.replaceChildren(...(primera ? [el('option', { value: '', text: primera })] : []), ...hijos);
}
// Poner un tema. alcance: 'todo' (canciones, Biblia y avisos), 'canciones', 'biblia' o 'general' (lo que no tiene tema aparte).
// Todos los caminos (tira, galería, celular, atajos, Estudio) pasan por aquí, para que el resultado sea siempre el mismo.
// Con id vacío se quita el tema aparte de las canciones o de la Biblia.
async function usarTema(id, alcance = 'todo') {
  // En Preparar: un tema para todo cambia también lo que ya se ve en el proyector, así que se pregunta
  if (sinAire()) {
    if (!confirm('Este tema también cambia lo que se ve en el proyector ahora mismo. ¿Cambiarlo?')) return new Promise(() => {}); // no se sigue
    return conPermiso(() => usarTema(id, alcance));
  }
  const cambio = alcance === 'canciones' ? { temaCanciones: id } : alcance === 'biblia' ? { temaBiblia: id } : alcance === 'general' ? { tema: id } : { tema: id, temaCanciones: '', temaBiblia: '' };
  // El tema trae su propio fondo: si había un video o imagen puesto de fondo, se quita (si no, cambiaría la letra y no el fondo)
  if (id) { Object.assign(cambio, { fondo: null, usarFondoTema: true }, alcance === 'biblia' || alcance === 'general' ? {} : { fondoCanciones: null }, alcance === 'canciones' || alcance === 'general' ? {} : { fondoBiblia: null }); fondoPropio = false; }
  await enviar(cambio);
  if (alcance === 'biblia' || alcance === 'general') return '';
  // Las canciones que tenían un tema solo por hoy vuelven al de todas; las que lo tienen guardado se quedan con el suyo
  for (const k in temasTemporales) delete temasTemporales[k];
  for (const p of new Set([pres, presVivo])) {
    if (!p || p.tipo !== 'cancion') continue;
    const c = D.canciones.find(x => x.id === p.id), propio = (c && c.tema) || '';
    if ((p.temaId || '') === propio) continue;
    p.temaId = propio;
    if (p === presVivo) alAire(presVivo, idxVivo);
  }
  const c = pres && pres.tipo === 'cancion' && D.canciones.find(x => x.id === pres.id);
  return c && c.tema && c.tema !== id ? ` · «${c.titulo}» sigue con su tema guardado` : '';
}
window.usarTema = usarTema;
function pintarSelectsFondo() {
  opciones($('eFondo'), opcionesFondo(), 'El del tema');
}

// ------------------------------------------------------------------ salidas
const CAPAS_SALIDA = [['fondo', 'Fondo'], ['medio', 'Imagen/video'], ['texto', 'Texto'], ['reloj', 'Reloj'], ['logo', 'Logo']];
let salidas = [];
const urlSalida = s => `${location.origin}/salida/${encodeURIComponent(s.id)}`;
// Chrome solo abre 6 conexiones a la vez con una misma dirección. La vista previa, la pantalla de prueba y cada proyector
// usan su propia dirección (*.localhost) para que los videos y la conexión en vivo no se estorben.
function hostAparte(nombre) {
  const chromium = !!(navigator.userAgentData && navigator.userAgentData.brands.some(b => /Chromium|Chrome|Edge|Brave|Opera/.test(b.brand)));
  if (!chromium || !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return '';
  return `${location.protocol}//${nombre.toLowerCase().replace(/[^a-z0-9-]/g, '-')}.localhost:${location.port || 80}`;
}
// Abre la salida en la otra pantalla (proyector o TV), del tamaño de esa pantalla
// Nombres con los que Windows y Mac muestran un proyector
const esProyector = n => /epson|proyector|projector|beamer|benq|optoma|vivitek|viewsonic|infocus|hitachi|nec\b|panasonic|\bpj\b|lcd.?pj/i.test(String(n || ''));
async function proyectar(s, pantallaElegida) {
  const todas = salidas.length ? salidas : ((typeof vivo !== 'undefined' && vivo.salidas) || []);
  s = s || todas.find(x => x.activa !== false && x.formato !== 'vertical') || todas[0];
  if (!s) return avisar('No hay salidas. Crea una en Ajustes → Pantallas.', true);
  let pos = null, hayOtra = null;
  if (pantallaElegida && pantallaElegida.availWidth) { pos = { left: pantallaElegida.availLeft, top: pantallaElegida.availTop, width: pantallaElegida.availWidth, height: pantallaElegida.availHeight }; hayOtra = true; }
  else try {
    if ('getScreenDetails' in window) {
      const d = await window.getScreenDetails();
      // ¿Esta salida tiene una pantalla asignada en Configuración?
      let asig = {}; try { asig = JSON.parse(localStorage.getItem('jc-pantallas') || '{}'); } catch {}
      const elegida = asig[s.id] && d.screens.find(x => (x.label + '|' + x.width + 'x' + x.height) === asig[s.id]);
      // Si no la elegiste a mano: el proyector (Epson u otro) se reconoce por su nombre
      const proyector = !elegida && d.screens.find(x => x !== d.currentScreen && esProyector(x.label));
      const otra = elegida || proyector || d.screens.find(x => x !== d.currentScreen && !x.isPrimary) || d.screens.find(x => x !== d.currentScreen);
      if (proyector && !/Electron/.test(navigator.userAgent)) avisar('Proyector detectado: ' + proyector.label);
      hayOtra = !!otra;
      if (otra) pos = { left: otra.availLeft, top: otra.availTop, width: otra.availWidth, height: otra.availHeight };
    } else if (screen.isExtended === false) hayOtra = false;
  } catch {}
  if (hayOtra === false) { avisar('No encontré otra pantalla conectada. Te abro la pantalla de prueba.'); return abrirPrueba(s.id); }
  const p = pos || { left: screen.availLeft + 40, top: 40, width: 960, height: 540 };
  const dir = hostAparte('p-' + s.id) + '/salida/' + encodeURIComponent(s.id);
  // En la app de Windows/Mac se abre directo (no hay ventanas emergentes que se puedan bloquear)
  if (/Electron/.test(navigator.userAgent)) {
    try {
      const r = await postJSON('/api/proyectar', { url: new URL(dir, location.href).href, nombre: 'jc-proyectar-' + s.id, x: pos ? pos.left : null, y: pos ? pos.top : null });
      if (r && r.ok) return avisar('Proyectando en la otra pantalla');
    } catch (e) { console.warn('proyectar:', e.message); }
  }
  const w = window.open(dir, 'jc-proyectar-' + s.id, `popup,left=${p.left},top=${p.top},width=${p.width},height=${p.height}`);
  if (/Electron/.test(navigator.userAgent)) return avisar('Proyectando en la otra pantalla');
  if (!w) return avisar('El navegador bloqueó la ventana. En la barra de direcciones, toca el ícono de ventana bloqueada y elige «Permitir siempre».', true);
  avisar(pos ? 'Haz un clic en la pantalla del proyector: se pone en pantalla completa y se activa el sonido.' : 'Arrastra la ventana a la otra pantalla y haz clic en ella para pantalla completa.');
}
function guardarSalidas() { enviar({ salidas }); }
function pintarSalidas() {
  const filas = salidas.map((s, i) => el('tr', {},
    el('td', {}, el('button', { type: 'button', class: 'interruptor' + (s.activa !== false ? ' on' : ''), title: 'Encender o apagar esta salida',
      onclick: () => { s.activa = s.activa === false; guardarSalidas(); pintarSalidas(); } })),
    el('td', {}, el('input', { type: 'text', value: s.nombre, onchange: e => { s.nombre = e.target.value.trim() || 'Salida'; guardarSalidas(); } })),
    el('td', {}, (() => { const sel = el('select', { onchange: e => { s.formato = e.target.value; guardarSalidas(); pintarSalidas(); } },
      el('option', { value: 'horizontal', text: 'Horizontal 16:9' }), el('option', { value: 'clasico', text: 'Proyector antiguo 4:3' })); sel.value = s.formato || 'horizontal'; return sel; })(),
      el('label', { class: 'pista', title: 'Achica la imagen si el proyector o la TV cortan los bordes', style: 'display:block;margin-top:4px' }, 'Margen ',
        el('input', { type: 'range', min: 0, max: 15, value: s.margen || 0, style: 'width:80px;vertical-align:middle', oninput: e => { s.margen = +e.target.value; e.target.nextSibling.textContent = ' ' + s.margen + '%'; }, onchange: () => guardarSalidas() }), el('span', { text: ' ' + (s.margen || 0) + '%' }))),
    el('td', {}, el('div', { class: 'capitas' }, ...CAPAS_SALIDA.map(([k, n]) => el('label', {},
      el('input', { type: 'checkbox', checked: s.capas[k] !== false, onchange: e => { s.capas[k] = e.target.checked; guardarSalidas(); } }), n)))),
    el('td', {},
      el('button', { type: 'button', class: 'btn mini primario', text: 'Proyectar', title: 'Abrirla en la otra pantalla (proyector o TV)', onclick: () => proyectar(s) }), ' ',
      el('a', { class: 'btn mini', href: urlSalida(s), target: '_blank', text: 'Abrir' }), ' ',
      el('button', { type: 'button', class: 'btn mini', text: 'Probar', title: 'Verla en la pantalla de prueba (sin otra pantalla conectada)', onclick: () => abrirPrueba(s.id) }), ' ',
      el('button', { type: 'button', class: 'btn mini peligro', text: '×', title: 'Quitar salida', onclick: () => {
        if (!confirm(`¿Quitar la salida «${s.nombre}»?`)) return; salidas.splice(i, 1); guardarSalidas(); pintarSalidas(); } }))));
  $('tablaSalidas').replaceChildren(el('tr', {}, ...['', 'Nombre', 'Formato', 'Capas que muestra', ''].map(t => el('th', { text: t }))), ...filas,
    el('tr', {}, el('td'), el('td', { text: 'Pantalla del predicador' }), el('td', { text: 'Cualquiera' }), el('td'), el('td', { class: 'pista', text: 'Letra actual, la siguiente y el reloj' }), el('td'),
      el('td', {}, el('code', { text: '/predicador' })), el('td', {}, el('a', { class: 'btn mini', href: '/predicador', target: '_blank', text: 'Abrir' }))));
}
$('btnNuevaSalida').onclick = () => {
  let n = salidas.length + 1, id;
  do id = 'salida-' + n++; while (salidas.some(s => s.id === id));
  salidas.push({ id, nombre: 'Salida nueva', formato: 'horizontal', activa: true, capas: { fondo: true, medio: true, texto: true, reloj: true, logo: true } });
  guardarSalidas(); pintarSalidas();
};
function abrirSalidas() {
  salidas = JSON.parse(JSON.stringify(vivo.salidas || []));
  pintarSalidas();
  $('dlgSalidas').showModal();
}


// pestañas
document.querySelectorAll('#pestanas button').forEach(b => b.onclick = () => {
  document.querySelectorAll('#pestanas button').forEach(x => x.classList.toggle('activa', x === b));
  document.querySelectorAll('.pestana').forEach(p => p.classList.toggle('activa', p.id === 'p-' + b.dataset.p));
  if (b.dataset.p === 'medios') pintarCatMedios();
  if (b.dataset.p === 'disenos') pintarDisenos();
  if (window.alAbrirBiblioteca) alAbrirBiblioteca(b.dataset.p);
  const foco = { canciones: 'buscarCancion', biblia: 'citaBiblia', texto: 'textoRapido' }[b.dataset.p];
  if (foco) { $(foco).focus(); if (foco !== 'textoRapido') $(foco).select(); }
});
$('chkCarrusel').onchange = $('selCarrusel').onchange = reiniciarCarrusel;

// ------------------------------------------------------------------ teclado y atajos (los asigna el usuario)
const ACCIONES = [
  { id: 'siguiente', nombre: 'Siguiente diapositiva', tecla: 'Espacio', fn: () => avanzar(1) },
  { id: 'anterior', nombre: 'Diapositiva anterior', tecla: '', fn: () => avanzar(-1) },
  { id: 'volver', nombre: 'Volver a la canción (después de un versículo o anuncio)', tecla: 'V', fn: () => volver() },
  { id: 'vozAire', nombre: 'Poner al aire el versículo que se oyó (Versículo por voz)', tecla: 'Y', fn: () => window.vozAlAire && vozAlAire() },
  { id: 'lanzar', nombre: 'Lanzar desde el inicio lo que está abierto', tecla: 'F5', fn: () => (pres ? alAire(pres, pres.objetivo || 0) : avisar('Primero abre una canción o un versículo')) },
  { id: 'texto', nombre: 'Quitar / poner texto', tecla: 'F3', fn: () => alternarCapa('texto') },
  { id: 'medio', nombre: 'Quitar / poner imagen o video', tecla: 'F4', fn: () => alternarCapa('medio') },
  { id: 'fondo', nombre: 'Quitar / poner fondo', tecla: 'F2', fn: () => alternarFondo() },
  { id: 'negro', nombre: 'Pantalla negra', tecla: 'B', fn: () => alternarNegro() },
  { id: 'logo', nombre: 'Mostrar / ocultar logo', tecla: 'L', fn: () => alternarLogo() },
  { id: 'reloj', nombre: 'Quitar / poner reloj', tecla: '', fn: () => alternarCapa('reloj') },
  { id: 'limpiarTodo', nombre: 'Limpiar todo', tecla: 'Escape', fn: () => limpiarTodo() },
  { id: 'servicioSig', nombre: 'Abrir el siguiente punto del servicio', tecla: 'N', fn: () => saltarServicio(1) },
  { id: 'servicioAnt', nombre: 'Abrir el punto anterior del servicio', tecla: 'P', fn: () => saltarServicio(-1) },
  { id: 'carrusel', nombre: 'Encender / apagar «pasar solas»', tecla: '', fn: () => { $('chkCarrusel').checked = !$('chkCarrusel').checked; reiniciarCarrusel(); avisar($('chkCarrusel').checked ? 'Pasan solas' : 'Pasar solas: apagado'); } },
];
const TIPOS_ATAJO = { medio: 'Mostrar', fondo: 'Fondo', cancion: 'Canción', servicio: 'Servicio', texto: 'Texto', cita: 'Versículo', cuenta: 'Reloj', logo: 'Logo', tema: 'Tema' };
let atajos = { acciones: {}, propios: [] };
const teclaDe = id => (id in atajos.acciones ? atajos.acciones[id] : (ACCIONES.find(a => a.id === id) || {}).tecla) || '';

function nombreTecla(e) {
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return '';
  let k = e.key === ' ' ? 'Espacio' : e.key.length === 1 ? e.key.toUpperCase() : e.key;
  if (/^Digit\d$/.test(e.code) && (e.shiftKey || e.altKey)) k = e.code.slice(5);
  return (e.ctrlKey || e.metaKey ? 'Ctrl+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey && k.length > 1 ? 'Shift+' : e.shiftKey && /^\d$/.test(k) ? 'Shift+' : '') + k;
}
const mostrarTecla = t => (t || '').replace('Escape', 'Esc').replace('ArrowRight', '→').replace('ArrowLeft', '←');

async function saltarServicio(paso) {
  const n = D.servicio.items.length; if (!n) return;
  const i = Math.min(n - 1, Math.max(0, (idxServicioSel < 0 ? (paso > 0 ? -1 : n) : idxServicioSel) + paso));
  try { abrirPres(await presDeItem(D.servicio.items[i]), i); } catch (e) { avisar(e.message, true); }
}

async function ejecutarPropio(a) {
  try {
    if (a.tipo === 'medio' || a.tipo === 'fondo') {
      const m = D.medios.find(x => x.nombre === a.valor); if (!m) return avisar(`Ya no existe ${a.valor}`, true);
      if (a.tipo === 'fondo') return enviar({ fondo: { src: m.src, tipo: m.tipo }, usarFondoTema: true });
      const p = { tipo: 'anuncios', titulo: m.nombre, medios: [m.nombre], diapos: [diapoMedio(m.nombre)] }; abrirPres(p); return alAire(p, 0);
    }
    if (a.tipo === 'cancion') {
      const c = D.canciones.find(x => x.id === a.valor); if (!c) return avisar('Esa canción ya no existe', true);
      const p = presCancion(c); abrirPres(p); return alAire(p, 0);
    }
    if (a.tipo === 'servicio') { const it = D.servicio.items[Number(a.valor) - 1]; if (!it) return avisar(`El servicio no tiene punto ${a.valor}`, true); const p = await presDeItem(it); abrirPres(p, Number(a.valor) - 1); return alAire(p, 0); }
    if (a.tipo === 'texto') { const p = { tipo: 'texto', titulo: a.texto.split('\n')[0].slice(0, 40), texto: a.texto, ref: '', diapos: [{ etiqueta: 'Texto', texto: a.texto }] }; abrirPres(p); return alAire(p, 0); }
    if (a.tipo === 'cita') { await abrirCita(a.texto); if (pres && pres.tipo === 'biblia') alAire(pres, 0); return; }
    if (a.tipo === 'cuenta') { $('cuentaHora').value = ''; return iniciarCuenta(Date.now() + Number(a.valor) * 60000); }
    if (a.tipo === 'logo') return enviar({ logoCfg: { nombre: a.valor }, logo: true });
    if (a.tipo === 'tema') return usarTema(a.valor);
  } catch (e) { avisar(e.message, true); }
}

function describirPropio(a) {
  const pref = TIPOS_ATAJO[a.tipo] + ': ';
  if (a.tipo === 'cancion') return pref + ((D.canciones.find(c => c.id === a.valor) || {}).titulo || '(borrada)');
  if (a.tipo === 'servicio') return `Punto ${a.valor} del servicio`;
  if (a.tipo === 'texto' || a.tipo === 'cita') return pref + a.texto;
  if (a.tipo === 'cuenta') return `Cuenta regresiva de ${a.valor} min`;
  if (a.tipo === 'tema') return pref + ((D.temas.find(t => t.id === a.valor) || {}).nombre || a.valor);
  return pref + a.valor;
}

function guardarAtajos() { D.ajustes.atajos = atajos; enviar({ atajos }); pintarAtajos(); }
function enUso(t, salvoAccion, salvoPropio) {
  if (!t) return null;
  const a = ACCIONES.find(x => x.id !== salvoAccion && teclaDe(x.id) === t); if (a) return a.nombre;
  const p = atajos.propios.find(x => x !== salvoPropio && x.tecla === t); if (p) return describirPropio(p);
  const c = (D.ajustes.acciones || []).find(x => x !== salvoPropio && x.tecla === t); if (c) return 'Acción: ' + c.nombre;
  return null;
}
function capturarTecla() {
  return new Promise(ok => {
    // Es una ventana propia: así sale encima de la de atajos (antes quedaba tapada)
    $('captura').classList.add('activa'); $('captura').showModal();
    const h = e => {
      e.preventDefault(); e.stopPropagation();
      if (e.key === 'Escape' && !e.ctrlKey && !e.shiftKey && !e.altKey) return fin(null);
      if (e.key === 'Backspace') return fin('');
      const t = nombreTecla(e); if (t) fin(t);
    };
    const fin = v => { document.removeEventListener('keydown', h, true); $('captura').classList.remove('activa'); if ($('captura').open) $('captura').close(); ok(v); };
    $('captura').oncancel = e => { e.preventDefault(); fin(null); };
    document.addEventListener('keydown', h, true);
  });
}
const chipTecla = t => el('span', { class: 'tecla' + (t ? '' : ' vacia'), text: t ? mostrarTecla(t) : 'sin tecla' });

function pintarAtajos() {
  $('tablaAcciones').replaceChildren(...ACCIONES.map(a => el('tr', {}, el('td', {}, chipTecla(teclaDe(a.id))), el('td', { text: a.nombre }),
    el('td', {}, el('button', { type: 'button', class: 'btn mini', text: 'Cambiar', onclick: async () => {
      const t = await capturarTecla(); if (t === null) return;
      const otro = enUso(t, a.id);
      if (otro && !confirm(`«${mostrarTecla(t)}» ya se usa para: ${otro}. ¿Usarla aquí de todos modos?`)) return;
      atajos.acciones[a.id] = t; guardarAtajos();
    } })))));
  $('tablaPropios').replaceChildren(...(atajos.propios.length ? atajos.propios.map((a, i) => el('tr', {}, el('td', {}, chipTecla(a.tecla)), el('td', { text: describirPropio(a) }),
    el('td', {}, el('button', { type: 'button', class: 'btn mini', text: 'Tecla', onclick: async () => { const t = await capturarTecla(); if (t === null) return; a.tecla = t; guardarAtajos(); } }), ' ',
      el('button', { type: 'button', class: 'btn mini peligro', text: '×', title: 'Borrar atajo', onclick: () => { atajos.propios.splice(i, 1); guardarAtajos(); } })))) :
    [el('tr', {}, el('td', { class: 'pista', colspan: '3', text: 'Todavía no tienes atajos propios. Crea uno abajo.' }))]));
  document.querySelectorAll('kbd[data-acc]').forEach(k => { const t = teclaDe(k.dataset.acc); k.textContent = mostrarTecla(t); k.hidden = !t; });
}
function pintarOpcionesAtajo() {
  const tipo = $('atTipo').value;
  const conTexto = tipo === 'texto' || tipo === 'cita';
  $('atValorL').hidden = conTexto; $('atTextoL').hidden = !conTexto;
  $('atTextoN').textContent = tipo === 'cita' ? 'Cita (ej. Juan 3:16)' : 'Texto';
  let ops = [];
  if (tipo === 'medio' || tipo === 'fondo') ops = D.medios.filter(m => tipo === 'medio' || m.tipo !== 'youtube').map(m => [m.nombre, m.titulo || m.nombre]);
  else if (tipo === 'cancion') ops = D.canciones.map(c => [c.id, c.titulo]);
  else if (tipo === 'servicio') ops = Array.from({ length: Math.max(9, D.servicio.items.length) }, (_, i) => [String(i + 1), `Punto ${i + 1}${D.servicio.items[i] ? ' (ahora: ' + D.servicio.items[i].titulo + ')' : ''}`]);
  else if (tipo === 'cuenta') ops = [1, 2, 3, 5, 10, 15, 20, 30].map(n => [String(n), `${n} minutos`]);
  else if (tipo === 'logo') ops = (D.logos || []).map(l => [l.nombre, l.nombre]);
  else if (tipo === 'tema') ops = D.temas.map(t => [t.id, t.nombre]);
  $('atValor').replaceChildren(...ops.map(([v, n]) => el('option', { value: v, text: n })));
}
$('atTipo').onchange = pintarOpcionesAtajo;
$('btnNuevoAtajo').onclick = async () => {
  const tipo = $('atTipo').value;
  const nuevo = { tipo, valor: $('atValor').value, texto: $('atTexto').value.trim() };
  if ((tipo === 'texto' || tipo === 'cita') ? !nuevo.texto : !nuevo.valor) return avisar('Elige o escribe qué debe hacer el atajo.', true);
  const t = await capturarTecla(); if (!t) return;
  const otro = enUso(t);
  if (otro && !confirm(`«${mostrarTecla(t)}» ya se usa para: ${otro}. ¿Usarla aquí de todos modos?`)) return;
  nuevo.tecla = t; atajos.propios.push(nuevo); $('atTexto').value = ''; guardarAtajos();
  avisar(`Listo: ${mostrarTecla(t)} → ${describirPropio(nuevo)}`);
};
$('btnAtajosDefecto').onclick = () => { if (confirm('¿Volver las acciones a sus teclas de fábrica? Tus atajos propios se quedan.')) { atajos.acciones = {}; guardarAtajos(); } };
function abrirAtajos() { pintarAtajos(); pintarOpcionesAtajo(); $('dlgAyuda').showModal(); }

document.addEventListener('keydown', e => {
  if ($('captura').classList.contains('activa')) return;
  const escribiendo = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.querySelector('dialog[open]');
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
    const activa = document.querySelector('.pestana.activa input');
    if (activa) { e.preventDefault(); activa.focus(); activa.select(); }
    return;
  }
  if (e.key === 'Escape' && document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName) && !document.querySelector('dialog[open]')) { document.activeElement.blur(); return; }
  if (escribiendo) return;
  const t = nombreTecla(e); if (!t) return;
  if (preparando && !['N', 'P'].includes(t)) { // aquí las flechas pasan el Previo y los atajos de «En vivo» no hacen nada
    const paso = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ' ': 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (paso) { e.preventDefault(); if (window.pasarPrevio) pasarPrevio(paso); }
    else if (ACCIONES.some(a => teclaDe(a.id) === t) || atajos.propios.some(a => a.tecla === t)) { e.preventDefault(); if (t !== 'Escape') avisarPreparar(); }
    return;
  }
  const accion = (D.ajustes.acciones || []).find(a => a.tecla === t);
  if (accion) { e.preventDefault(); return ejecutarAccion(accion); }
  const propio = atajos.propios.find(a => a.tecla === t);
  if (propio) { e.preventDefault(); return ejecutarPropio(propio); }
  const acc = ACCIONES.find(a => teclaDe(a.id) === t);
  if (acc) { e.preventDefault(); return acc.fn(); }
  const k = e.key;
  if (k === 'Enter') { if (/^(BUTTON|SUMMARY|A)$/.test(document.activeElement.tagName)) return; e.preventDefault(); return enviarPrevio(); }
  if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown') { e.preventDefault(); avanzar(1); }
  else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp') { e.preventDefault(); avanzar(-1); }
  else if (/^[1-9]$/.test(t) && presCentro()) alAire(presCentro(), Number(t) - 1);
});

// ------------------------------------------------------------------ control desde el celular
let publicarT = null;
// Lo que tocan los músicos: la canción al aire o, si ahora hay otra cosa, la que está abierta o la última que salió
const ultimaCancion = () => presVivo && presVivo.tipo === 'cancion' ? { p: presVivo } : pres && pres.tipo === 'cancion' ? { p: pres } : ultimoVivo && ultimoVivo.p.tipo === 'cancion' ? ultimoVivo : null;
function publicarPanel() {
  clearTimeout(publicarT);
  publicarT = setTimeout(() => {
    const aqui = !!(pres && presVivo && (pres === presVivo || mismoItem(itemDePres(pres), itemDePres(presVivo))));
    postJSON('/api/panel-estado', {
      titulo: pres ? pres.titulo : '', tipo: pres ? pres.tipo : '',
      diapos: pres ? pres.diapos.map(d => ({ etiqueta: d.etiqueta || '', texto: d.texto ? sinAst(d.texto).slice(0, 200) : d.pagina ? d.etiqueta : '', medio: d.medio ? (d.medio.miniatura || d.medio.src) : null })) : [],
      idxVivo: aqui ? idxVivo : -1, vivoTitulo: presVivo ? presVivo.titulo : '',
      servicio: D.servicio.items.map(it => ({ titulo: it.titulo, tipo: it.tipo })), idxServicio: idxServicioSel,
      musica: window.JCMusica && JCMusica.actual ? { nombre: JCMusica.actual.nombre, fuente: JCMusica.actual.fuente, sonando: !!JCMusica.actual.sonando } : null,
      estudio: (D.estudio || []).map(f => ({ id: f.id, nombre: f.nombre })),
      musicos: (q => q ? { titulo: q.p.titulo, idx: presVivo === q.p ? idxVivo : -1, diapos: q.p.diapos.map(d => ({ etiqueta: d.etiqueta || '', tramo: d.tramo, texto: sinAst(d.texto), acordes: d.acordes ? sinAst(d.acordes) : '' })) } : null)(ultimaCancion()),
      acciones: (D.ajustes.acciones || []).map(a => ({ id: a.id, nombre: a.nombre })),
      volver: volverA ? volverA.p.titulo || 'lo anterior' : '', favoritos: (D.ajustes.favoritos || []).map(f => ({ nombre: f.nombre, tipo: f.tipo === 'item' ? f.item.tipo : f.tipo })),
    }).catch(() => {});
  }, 120);
}

const manejarControl = o => conPermiso(() => hacerControl(o));
async function hacerControl(o) {
  try {
    switch (o.accion) {
      case 'siguiente': return avanzar(1);
      case 'anterior': return avanzar(-1);
      case 'irA': return pres && alAire(pres, Number(o.i));
      case 'limpiarTexto': return limpiarTexto();
      case 'limpiarTodo': return limpiarTodo();
      case 'negro': return alternarNegro();
      case 'logo': return alternarLogo();
      case 'capa': return alternarCapa(o.capa);
      case 'abrirItem': {
        const it = D.servicio.items[o.idx]; if (!it) return;
        const p = await presDeItem(it); abrirPres(p, Number(o.idx)); if (o.aire) alAire(p, 0); return;
      }
      case 'abrirCancion': {
        const c = D.canciones.find(x => x.id === o.id); if (!c) return;
        const p = presCancion(c);
        abrirPres(p); pintarCanciones(); if (o.aire) alAire(p, 0); return;
      }
      case 'cita': {
        if (o.version) $('selVersion').value = o.version;
        await abrirCita(o.cita); if (o.aire && pres && pres.tipo === 'biblia') alAire(pres, pres.objetivo || 0); return;
      }
      case 'texto': {
        const t = String(o.texto || '').trim(); if (!t) return;
        const p = { tipo: 'texto', titulo: t.split('\n')[0].slice(0, 40), texto: t, ref: o.ref || '', diapos: [{ etiqueta: 'Texto', texto: t, ref: o.ref || '' }] };
        abrirPres(p); alAire(p, 0); return;
      }
      case 'medio': {
        D.medios = (await pedir('/api/inicio')).medios; pintarMedios(); pintarSelectsFondo();
        const m = D.medios.find(x => x.nombre === o.nombre); if (!m) return;
        if (o.como === 'fondo') return enviar({ fondo: { src: m.src, tipo: m.tipo }, usarFondoTema: true });
        const p = { tipo: 'anuncios', titulo: m.nombre, medios: [m.nombre], diapos: [diapoMedio(m.nombre)] };
        abrirPres(p); alAire(p, 0); avisar(m.tipo === 'video' ? 'Video enviado desde el celular' : 'Imagen enviada desde el celular'); return;
      }
      case 'video': {
        const accion = o.orden;
        if (['play', 'pausa', 'reiniciar', 'silencio', 'alternar', 'bucle'].includes(accion)) controlVideo(accion, $('barraVideo').dataset.capa);
        if ((accion === 'mover' || accion === 'ir' || accion === 'volumen') && Number.isFinite(+o.valor)) ctlMedio(accion, +o.valor);
        return;
      }
      case 'volver': return volver();
      case 'accion': return ejecutarAccion((D.ajustes.acciones || []).find(a => a.id === o.id));
      case 'avisoCabina': return avisoDeCabina(String(o.texto || '').slice(0, 80));
      case 'favorito': return usarFavorito((D.ajustes.favoritos || [])[Number(o.i)]);
      case 'versiculo': return usarVersiculo(o, true);
      case 'agregarServicio': return $('btnAgregarServicio').click();
      // Desde el celular: cualquier acción de los atajos (fondo, servicio siguiente, etc.)
      case 'atajo': { const a = ACCIONES.find(x => x.id === o.id); return a && a.fn(); }
      case 'youtube': { // link de YouTube mandado desde el celular
        try { const r = await postJSON('/api/youtube', { url: String(o.url || '') }); D.medios = r.medios; pintarMedios(); const m = D.medios.find(x => x.nombre === r.nombre); proyectarMedio(r.nombre, m ? m.titulo : 'YouTube'); } catch (e) { avisar(e.message, true); }
        return;
      }
      case 'musica': { const m = window.JCMusica && JCMusica.actual; if (m && m.alternar) { m.alternar(); setTimeout(publicarPanel, 400); } return; }
      case 'tema': { // tema elegido desde el celular
        const t = D.temas.find(x => x.id === o.id); if (o.id && !t) return;
        return usarTema(o.id || '', ['canciones', 'biblia'].includes(o.alcance) ? o.alcance : 'todo');
      }
      case 'cuentaAjuste': return ajustarCuenta(Number(o.seg) || 0);
      case 'cuentaPausa': return pausarCuenta();
      case 'cuenta': { $('cuentaHora').value = ''; if (o.titulo != null) $('cuentaTitulo').value = o.titulo; return iniciarCuenta(Date.now() + Math.max(5, Number(o.seg) || 300) * 1000); }
    }
  } catch (e) { avisar(e.message, true); }
}

// ------------------------------------------------------------------ inicio
async function iniciar() {
  D = await pedir('/api/inicio');
  pintarCanciones(); pintarVersiones(); pintarMedios(); pintarServicio(); pintarSelectsFondo();
  atajos = { acciones: {}, propios: [], ...(D.ajustes.atajos || {}) };
  pintarSelectsEstilo(); pintarSelectsFondo();
  if (typeof pintarDisenos === 'function') pintarDisenos();
  $('selAjuste').value = D.ajustes.ajusteMedios || 'difuminado';
  pintarAtajos(); pintarIglesia(); pintarFavoritos(); pintarVersiculos(); avisoServicioDeHoy(); iniciarLado(); iniciarAcciones(); pintarPieServicio();
  if (!(D.ajustes.iglesia && D.ajustes.iglesia.lista)) abrirIglesia(true); // iglesia nueva: bienvenida
  const es = new EventSource('/api/eventos?rol=panel');
  es.onmessage = ev => { vivo = JSON.parse(ev.data); if (window.pintarRapidos) pintarRapidos(); if (window.JC && JC.velocidades) JC.velocidades(vivo.forzar, vivo.tema); pintarBotonesCapas(); if (window.alCambiarVivoGaleria) alCambiarVivoGaleria(); marcarFavoritos(); };
  es.addEventListener('visto', ev => avisoVisto(JSON.parse(ev.data)));
  es.addEventListener('control', ev => manejarControl(JSON.parse(ev.data)));
  es.addEventListener('programadas', ev => recibirProgramadas(JSON.parse(ev.data)));
  es.addEventListener('lanzar', ev => lanzarProgramada(JSON.parse(ev.data).id));
  es.addEventListener('medio', ev => { medioEst = JSON.parse(ev.data); if (medioEst) medioEst.recibido = Date.now(); if (!$('barraVideo').hidden) pintarEstadoMedio(); });
  let caidaDesde = 0, timerCaida = null;
  es.onopen = () => {
    publicarPanel();
    if (caidaDesde) {
      const largo = Date.now() - caidaDesde > 12000;
      caidaDesde = 0; clearTimeout(timerCaida); $('bannerConexion')?.remove();
      if (largo) return location.reload();          // la app se reinició: recargar para tener todo al día
      avisar('Conectado otra vez');
    }
  };
  es.onerror = () => {
    if (caidaDesde) return;
    caidaDesde = Date.now();
    // Un corte de un segundo no se muestra; si sigue, aparece un aviso fijo (sin repetirse)
    timerCaida = setTimeout(function mostrar() {
      if (!caidaDesde) return;
      const larga = Date.now() - caidaDesde > 10000;
      let b = $('bannerConexion');
      if (!b) { b = el('div', { id: 'bannerConexion', class: 'banner-conexion' }); document.body.append(b); }
      const mac = /Mac/.test(navigator.platform || '');
      b.replaceChildren(el('span', { class: 'pto-rojo' }),
        el('div', {}, el('b', { text: larga ? 'J.C. Lyrics no responde' : 'Reconectando…' }),
          el('div', { class: 'pista', text: larga ? (mac ? 'Ábrela de nuevo con su ícono (o pulsa Encender). Esta ventana se conectará sola.' : 'Ábrela de nuevo con su ícono. Esta ventana se conectará sola.') : 'Un momento, se está volviendo a conectar.' })),
        larga && mac ? el('button', { class: 'btn primario', text: 'Encender', onclick: () => { location.href = 'jclyrics://abrir'; } }) : null);
      timerCaida = setTimeout(mostrar, 3000);
    }, 3000);
  };
}
iniciar().catch(e => avisar('No se pudo iniciar: ' + e.message, true));

// ------------------------------------------------------------------ estilo y animación solo para una parte de la letra
// Envuelve lo seleccionado con {etiquetas}…{/}. Si ya tenía etiquetas, agrega o quita esa.
document.querySelectorAll('#barraPartes [data-tag]').forEach(b => b.onclick = () => {
  const ta = $('cLetra'), tag = b.dataset.tag;
  let i = ta.selectionStart, j = ta.selectionEnd;
  const v = ta.value;
  if (i === j) {
    // sin selección: toma la palabra donde está el cursor
    while (i > 0 && !/\s/.test(v[i - 1])) i--;
    while (j < v.length && !/\s/.test(v[j])) j++;
  }
  // si la selección cae dentro de una parte con estilo, tomar la parte completa
  const antes = v.lastIndexOf('{', i), cierre = v.indexOf('{/}', i);
  if (antes >= 0 && v[antes + 1] !== '/' && v.indexOf('}', antes) < i && (cierre >= j - 3) && v.lastIndexOf('{/}', i) < antes) { i = antes; j = cierre + 3; }
  let sel = v.slice(i, j);
  if (!sel.trim()) return avisar('Selecciona primero una palabra o una línea de la letra.', true);
  const m = sel.match(/^\{([^{}\/]*)\}([\s\S]*)\{\/\}$/);
  let tags = m ? m[1].split(/\s+/).filter(Boolean) : [], cuerpo = m ? m[2] : sel.replace(/\{[^{}]*\}/g, '');
  if (!tag) tags = [];
  else if (tags.includes(tag)) tags = tags.filter(x => x !== tag);
  else {
    const animaciones = JC.ANIM_PARTE;
    if (animaciones.includes(tag)) tags = tags.filter(x => !animaciones.includes(x)); // una sola animación por parte
    tags.push(tag);
  }
  const nuevo = tags.length ? `{${tags.join(' ')}}${cuerpo}{/}` : cuerpo;
  ta.setRangeText(nuevo, i, j, 'select');
  ta.focus();
  if ($('cPreset').value === '') { $('cPreset').value = 'propio'; }
  contarDiapos(); dibujarPrevia();
});

// ------------------------------------------------------------------ cómo se ajustan las imágenes y videos que no son Full HD
$('selAjuste').onchange = e => { enviar({ ajusteMedios: e.target.value }); avisar('Listo: así se mostrarán las imágenes y videos'); };

// Altavoz de la música MP3 del panel (Ajustes → Audio)
const audiosMusica = new Set();
async function aplicarAltavozMusica() {
  let nombre = ''; try { nombre = localStorage.getItem('jc-altavoz-musica') || ''; } catch {}
  let id = '';
  if (nombre && navigator.mediaDevices) { try { const d = (await navigator.mediaDevices.enumerateDevices()).find(x => x.kind === 'audiooutput' && x.label === nombre); id = d ? d.deviceId : ''; } catch {} }
  audiosMusica.forEach(a => { if (a.setSinkId && a.sinkId !== id) a.setSinkId(id).catch(() => {}); });
}
window.aplicarAltavozMusica = aplicarAltavozMusica;

// ------------------------------------------------------------------ tema a partir de un video o imagen
// Mira un cuadro del video, saca sus colores y arma un tema con letra que se lea bien encima.
async function temaDesdeMedio(m) {
  try {
    avisar('Mirando los colores…');
    const cuadro = await new Promise((ok, mal) => {
      const el = m.tipo === 'video' ? Object.assign(document.createElement('video'), { muted: true, preload: 'auto', crossOrigin: 'anonymous' }) : new Image();
      const listo = () => ok(el);
      if (m.tipo === 'video') { el.onloadeddata = () => { el.currentTime = Math.min(2, (el.duration || 4) / 3); }; el.onseeked = listo; }
      else el.onload = listo;
      el.onerror = () => mal(new Error('No se pudo abrir el archivo'));
      el.src = m.src;
      setTimeout(() => mal(new Error('El archivo tardó mucho en abrir')), 12000);
    });
    const c = document.createElement('canvas'); c.width = 64; c.height = 36;
    const x = c.getContext('2d'); x.drawImage(cuadro, 0, 0, 64, 36);
    const px = x.getImageData(0, 0, 64, 36).data;
    let r = 0, g = 0, b = 0, lum = 0, n = 0, mejor = null, sat = -1, centro = 0, nc = 0;
    for (let i = 0; i < px.length; i += 4) {
      const R = px[i], G = px[i + 1], B = px[i + 2], L = (0.2126 * R + 0.7152 * G + 0.0722 * B) / 255;
      r += R; g += G; b += B; lum += L; n++;
      const mx = Math.max(R, G, B), mn = Math.min(R, G, B), S = mx ? (mx - mn) / mx : 0;
      if (S * (mx / 255) > sat && mx > 90) { sat = S * (mx / 255); mejor = [R, G, B]; }
      const p = i / 4, cx = p % 64, cy = Math.floor(p / 64);
      if (cx > 12 && cx < 52 && cy > 8 && cy < 28) { centro += L; nc++; }
    }
    const hex = a => '#' + a.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
    const prom = [r / n, g / n, b / n], claro = centro / nc > .55;
    const oscuro = hex(prom.map(v => v * .35));
    const acento = mejor ? hex(mejor) : '#d6b26a';
    const nombre = String(m.nombre || 'Video').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 40);
    const tema = {
      nombre, fondo: m.nombre, colorFondo: oscuro, colorRef: acento,
      color: claro ? '#111111' : '#ffffff', fuente: 'Montserrat', peso: '800', tamano: 100,
      efecto: claro ? 'ninguno' : 'sombra', animacion: 'palabras', transicion: 'fundido', posicion: 'centro', alineacion: 'centro',
      estilo: { acento },
      deco: { vineta: claro ? 0 : .35, degradado: centro / nc > .35 && !claro ? 'abajo' : '' },
    };
    const res = await postJSON('/api/temas', tema);
    D.temas = res.temas;
    const nota = await usarTema(res.tema.id);
    avisar(`Tema «${res.tema.nombre}» creado y en uso en todo${nota}. Puedes ajustarlo en Temas → Editar.`);
  } catch (e) { avisar('No se pudo hacer el tema: ' + e.message, true); }
}

// Fondo para todo, o solo para las letras de las canciones
function usarFondo(f, alcance) {
  if (alcance === 'canciones') { enviar({ fondoCanciones: f, sinFondo: false }); return avisar('Fondo de las canciones: ' + nombreMedioCorto(f)); }
  if (alcance === 'biblia') { enviar({ fondoBiblia: f, sinFondo: false }); return avisar('Fondo de la Biblia: ' + nombreMedioCorto(f)); }
  enviar({ fondo: f, fondoCanciones: null, fondoBiblia: null, usarFondoTema: true, sinFondo: false }); fondoPropio = false;
  avisar('Fondo: ' + nombreMedioCorto(f));
}
window.usarFondo = usarFondo;
const nombreMedioCorto = f => f.nombre || (f.tipo === 'anim' ? ((JC.FONDOS_ANIM.find(x => x.id === f.src) || {}).nombre || f.src) : decodeURIComponent(String(f.src || '').split('/').pop()));

setTimeout(() => { if ($('mediosCats')) pintarCatMedios(); }, 0);

// ------------------------------------------------------------------ escribir sin trabas
// Mientras escribes (o con una ventana encima de la vista), la vista en vivo del panel deja quieto su fondo.
// Lo que sale al proyector no cambia; la vista vuelve a moverse sola 1.5 s después de dejar de escribir.
(() => {
  let pausada = false, t = 0;
  const avisarVista = p => { if (p === pausada) return; pausada = p; try { $('vistaPrevia').contentWindow.postMessage({ jcPausaVista: p }, '*'); } catch {} };
  const escribiendo = el => el && (el.tagName === 'TEXTAREA' || el.isContentEditable || (el.tagName === 'INPUT' && /^(text|search|url|number|)$/.test(el.type)));
  const hayVentana = () => !!document.querySelector('dialog[open]');
  const revisar = () => avisarVista(hayVentana());
  addEventListener('input', e => { if (!escribiendo(e.target)) return; avisarVista(true); clearTimeout(t); t = setTimeout(revisar, 1500); }, true);
  addEventListener('focusout', () => { clearTimeout(t); t = setTimeout(revisar, 1500); }, true);
  new MutationObserver(() => { clearTimeout(t); t = setTimeout(revisar, 50); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
  $('vistaPrevia').addEventListener('load', () => { const p = pausada; pausada = !p; avisarVista(p); });
})();
