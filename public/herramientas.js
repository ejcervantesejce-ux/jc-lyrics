'use strict';
// ------------------------------------------------------------------ J.C. Lyrics 0.4: galería de temas, perfiles, Crear (IA, fondos, anuncios, QR) y Google Drive
// Usa lo que define panel.js: $, el, D, vivo, pedir, postJSON, avisar, enviar, abrirPres, alAire, pintarSelectTema, pintarMedios, pintarSelectsFondo,
// diapoMedio, listaFuentes, pintarAtajos, pintarVersiones; y de editor.js: abrirEditor, presDiseno, pintarDisenos, nuevoId.

const escalar = (caja, lienzo, base = 1920) => { const w = caja.clientWidth; if (w) lienzo.style.transform = `scale(${w / base})`; };
const leer = (o, ruta) => ruta.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
function escribir(o, ruta, v) {
  const ks = ruta.split('.'), ult = ks.pop();
  const dest = ks.reduce((a, k) => (a[k] && typeof a[k] === 'object' ? a[k] : (a[k] = {})), o);
  if (v === '' || v == null) delete dest[ult]; else dest[ult] = v;
}
function temaActivo() { return (vivo && vivo.tema) || D.temas.find(t => t.id === D.ajustes.tema) || D.temas[0] || {}; }
function alAireMedio(nombre) {
  const d = diapoMedio(nombre); if (!d) return;
  const p = { tipo: 'anuncios', titulo: d.nombre || nombre, medios: [nombre], diapos: [d] };
  abrirPres(p); alAire(p, 0);
}
async function subirGenerado(blob, nombre) {
  const r = await pedir('/api/medios/generado', { method: 'POST', headers: { 'x-nombre': encodeURIComponent(nombre) }, body: blob });
  D.medios = r.medios; pintarMedios(); pintarSelectsFondo();
  return r.nombre;
}
async function guardarDiseno(d) {
  const g = await postJSON('/api/disenos', d);
  D.disenos = D.disenos || [];
  const i = D.disenos.findIndex(x => x.id === g.id);
  if (i >= 0) D.disenos[i] = g; else D.disenos.push(g);
  pintarDisenos();
  return g;
}
function disenoAlAire(d) { const p = presDiseno(d); abrirPres(p); alAire(p, 0); }

// ------------------------------------------------------------------ menú «Crear»
$('btnCrear').onclick = e => { e.stopPropagation(); $('menuCrear').hidden = !$('menuCrear').hidden; };
document.addEventListener('click', e => {
  if (!e.target.closest('.menu-crear')) $('menuCrear').hidden = true;
  const b = e.target.closest('[data-crear]'); if (!b) return;
  $('menuCrear').hidden = true;
  ({ ia: () => abrirFondos('ia'), rapido: () => abrirFondos('rapido'), anuncio: abrirAnuncio, qr: abrirQR, drive: abrirDrive, estudio: () => window.abrirEstudio && abrirEstudio() })[b.dataset.crear]();
});

// ------------------------------------------------------------------ galería de temas
const MUESTRAS = {
  cancion: { tipo: 'cancion', texto: 'Santo, santo es el *Señor*\ntoda la tierra canta su gloria' },
  biblia: { tipo: 'biblia', texto: 'Jehová es mi pastor; nada me faltará.', ref: 'Salmos 23:1 · RV1909', num: 1 },
  texto: { tipo: 'texto', texto: 'Bienvenidos', ref: 'Servicio de Navidad · 7:00 p. m.' },
};
const G = { filtro: 'Todos', sel: null, muestra: 'cancion', vertical: false, editando: null, parar: null, mini: [], pestana: 'general' };

$('btnTemas').onclick = () => abrirGaleria();
function abrirGaleria(id) {
  G.sel = id || (vivo.tema && vivo.tema.id) || D.ajustes.tema;
  G.editando = null;
  $('dlgGaleria').showModal();
  pintarGaleria();
}
$('galCerrar').onclick = () => $('dlgGaleria').close();
$('dlgGaleria').addEventListener('close', () => { if (G.parar) G.parar(); G.parar = null; });

// Las tarjetas de la galería se hacen una sola vez y solo cuando se ven (así elegir y desplazarse va fluido)
G.tarjetas = new Map();
let obsTarjetas = null;
// Se dibujan de una en una, entre cuadro y cuadro, para que nunca se trabe el desplazamiento
const colaTarjetas = [];
let colaActiva = false;
function encolarTarjeta(info) {
  if (info.hecho || info.enCola) return;
  info.enCola = true; colaTarjetas.push(info);
  if (!colaActiva) { colaActiva = true; requestAnimationFrame(seguirCola); }
}
function seguirCola() {
  const t0 = performance.now();
  let n = 0; // una tarjeta por cuadro (el ajuste de la letra corre justo después)
  while (colaTarjetas.length && n < 1) { const i = colaTarjetas.shift(); i.enCola = false; if (i.nodo.isConnected) { dibujarTarjeta(i); n++; } }
  if (colaTarjetas.length) setTimeout(() => requestAnimationFrame(seguirCola), 16); else colaActiva = false;
}
function dibujarTarjeta(info) {
  if (info.hecho) return;
  info.hecho = true;
  info.parar = JC.escena(info.lienzo, info.tema, MUESTRAS.cancion, { estatico: true });
  requestAnimationFrame(() => escalar(info.mini, info.lienzo));
}
function tarjetaTema(t) {
  const clave = JSON.stringify(t);
  let info = G.tarjetas.get(t.id);
  if (info && info.clave === clave) return info;
  if (info && info.parar) info.parar();
  const lienzo = el('div'), mini = el('div', { class: 'mini-tema' }, lienzo);
  mini.style.background = t.colorFondo || '#111';
  const nombre = el('div', { class: 'tt-nombre' });
  const nodo = el('button', { type: 'button', class: 'tarjeta-tema', onclick: () => elegirTemaGaleria(t.id) },
    mini, nombre, el('div', { class: 'tt-cat', text: t.incluido ? t.categoria : 'Mío' }));
  info = { clave, nodo, mini, lienzo, nombre, tema: t, hecho: false, parar: null };
  nodo._info = info;
  G.tarjetas.set(t.id, info);
  return info;
}
function marcarTarjetas() {
  const uso = vivo.tema && vivo.tema.id, usoB = vivo.temaBiblia && vivo.temaBiblia.id, usoC = vivo.temaCanciones && vivo.temaCanciones.id;
  for (const [id, info] of G.tarjetas) {
    info.nodo.classList.toggle('sel', id === G.sel);
    const k = [id === uso, id === usoB, id === usoC].join();
    if (info.marcas === k) continue;
    info.marcas = k;
    info.nombre.replaceChildren(el('span', { text: info.tema.nombre }), id === uso ? el('i', { class: 'insignia', text: 'En uso' }) : '', id === usoC ? el('i', { class: 'insignia biblia', text: 'Canciones' }) : '', id === usoB ? el('i', { class: 'insignia biblia', text: 'Biblia' }) : '');
  }
}
function pintarGaleria() {
  const cats = ['Todos', ...TEMAS_INCLUIDOS.CATEGORIAS, ...(D.temas.some(t => !t.incluido) ? ['Mis temas'] : [])];
  $('galFiltros').replaceChildren(...cats.map(c => el('button', { type: 'button', class: c === G.filtro ? 'activo' : '', text: c, onclick: () => { G.filtro = c; pintarGaleria(); } })));
  const lista = D.temas.filter(t => G.filtro === 'Todos' || (t.categoria || 'Mis temas') === G.filtro);
  for (const id of [...G.tarjetas.keys()]) if (!D.temas.some(t => t.id === id)) { const i = G.tarjetas.get(id); if (i.parar) i.parar(); G.tarjetas.delete(id); }
  const nodos = lista.map(t => tarjetaTema(t).nodo);
  const rej = $('galRejilla');
  if (nodos.length !== rej.children.length || nodos.some((n, i) => rej.children[i] !== n)) rej.replaceChildren(...nodos);
  if (!obsTarjetas && 'IntersectionObserver' in window) obsTarjetas = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && e.target._info) { encolarTarjeta(e.target._info); obsTarjetas.unobserve(e.target); } }), { root: null, rootMargin: '300px' });
  for (const n of nodos) { if (n._info.hecho) continue; if (obsTarjetas) obsTarjetas.observe(n); else dibujarTarjeta(n._info); }
  const t = D.temas.find(x => x.id === G.sel) || lista[0] || D.temas[0];
  if (t) G.sel = t.id;
  pintarInfoGaleria();
}
function elegirTemaGaleria(id) {
  if (G.sel === id && !G.editando) return;
  G.sel = id; G.editando = null;
  pintarInfoGaleria();
}
function pintarInfoGaleria() {
  marcarTarjetas();
  const uso = vivo.tema && vivo.tema.id, usoB = vivo.temaBiblia && vivo.temaBiblia.id;
  const t = D.temas.find(x => x.id === G.sel);
  $('galInfo').hidden = !!G.editando; $('galEditor').hidden = !G.editando;
  if (!G.editando && t) {
    $('galNombre').textContent = t.nombre;
    $('galDesc').textContent = (t.descripcion || (t.incluido ? '' : 'Tema propio.')) + (t.incluido ? ' · Viene con la app.' : '');
    $('galEditar').textContent = t.incluido ? 'Duplicar y editar' : 'Editar';
    $('galBorrar').hidden = !!t.incluido;
    botonesGaleria();
  }
  if (G.editando) pintarEditorTema();
  pintarPreviaGaleria();
}
function pintarPreviaGaleria() {
  const t = G.editando || D.temas.find(x => x.id === G.sel); if (!t) return;
  if (G.parar) G.parar();
  const caja = $('galPrevia'), lienzo = $('galLienzo');
  caja.classList.toggle('vertical', G.vertical);
  G.parar = JC.escena(lienzo, t, MUESTRAS[G.muestra], { vertical: G.vertical, animar: true });
  requestAnimationFrame(() => escalar(caja, lienzo, G.vertical ? 1080 : 1920));
}
document.querySelectorAll('#galMuestra button').forEach(b => b.onclick = () => {
  document.querySelectorAll('#galMuestra button').forEach(x => x.classList.toggle('activa', x === b)); G.muestra = b.dataset.m; pintarPreviaGaleria();
});
document.querySelectorAll('#galFormato button').forEach(b => b.onclick = () => {
  document.querySelectorAll('#galFormato button').forEach(x => x.classList.toggle('activa', x === b)); G.vertical = b.dataset.f === 'v'; pintarPreviaGaleria();
});
$('galUsar').onclick = async () => { await enviar({ tema: G.sel, fondo: null, usarFondoTema: true }); D.ajustes.tema = G.sel; setTimeout(pintarGaleria, 150); avisar('Tema en uso: ' + $('galNombre').textContent); };
$('galUsarCanciones').onclick = async () => {
  const quitar = vivo.temaCanciones && vivo.temaCanciones.id === G.sel;
  await enviar({ temaCanciones: quitar ? '' : G.sel });
  setTimeout(pintarGaleria, 150);
  avisar(quitar ? 'Las canciones vuelven al tema general' : 'Tema de las canciones: ' + $('galNombre').textContent);
};
$('galUsarBiblia').onclick = async () => {
  const quitar = vivo.temaBiblia && vivo.temaBiblia.id === G.sel;
  await enviar({ temaBiblia: quitar ? '' : G.sel }); setTimeout(pintarGaleria, 150);
  avisar(quitar ? 'La Biblia usa el mismo tema que las canciones' : 'Los versículos usarán: ' + $('galNombre').textContent);
};
$('galEditar').onclick = () => {
  const t = D.temas.find(x => x.id === G.sel); if (!t) return;
  G.editando = JSON.parse(JSON.stringify(t));
  if (t.incluido) { delete G.editando.id; G.editando.nombre = t.nombre + ' (mío)'; }
  delete G.editando.incluido;
  G.pestana = 'general'; pintarGaleria();
};
$('galNuevo').onclick = () => {
  const base = D.temas.find(x => x.id === 'sencillo-negro') || D.temas[0];
  G.editando = JSON.parse(JSON.stringify(base)); delete G.editando.id; delete G.editando.incluido;
  G.editando.nombre = 'Mi tema'; G.editando.descripcion = ''; G.pestana = 'general'; pintarGaleria();
};
$('galExportar').onclick = () => { const a = el('a', { href: `/api/temas/${encodeURIComponent(G.sel)}/exportar`, download: '' }); document.body.append(a); a.click(); a.remove(); };
$('galBorrar').onclick = async () => {
  const t = D.temas.find(x => x.id === G.sel); if (!t || t.incluido) return;
  if (!confirm(`¿Borrar el tema «${t.nombre}»?`)) return;
  D.temas = (await pedir('/api/temas/' + encodeURIComponent(t.id), { method: 'DELETE' })).temas;
  G.sel = null; pintarSelectTema(); pintarGaleria();
};
$('galImportar').onclick = () => $('archivoTema').click();
$('archivoTema').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const r = await pedir('/api/temas/importar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: f });
    D.temas = r.temas; D.medios = r.medios; pintarMedios(); pintarSelectTema();
    G.sel = r.tema.id; G.filtro = 'Mis temas'; pintarGaleria(); avisar('Tema importado: ' + r.tema.nombre);
  } catch (err) { avisar(err.message, true); }
};

// Editor de temas: campos por pestaña
const SINO = [['', 'Igual que canciones'], ['true', 'Sí'], ['false', 'No']];
const PESOS = [['', 'Normal'], ['300', 'Fina'], ['400', 'Regular'], ['500', 'Media'], ['600', 'Semi gruesa'], ['700', 'Gruesa'], ['800', 'Muy gruesa']];
const POSICIONES = [['centro', 'Centro'], ['arriba', 'Arriba'], ['abajo', 'Abajo']];
const ALINEACIONES = [['centro', 'Centro'], ['izquierda', 'Izquierda'], ['derecha', 'Derecha']];
const ADORNOS = [['', 'Ninguno'], ['linea', 'Línea'], ['rombo', 'Línea con rombo'], ['estrella', 'Línea con estrella'], ['puntos', 'Tres puntos']];
const lista = arr => arr.map(a => [a.id, a.nombre]);
const VEL_TEMA = quieto => [...(quieto ? [['0', 'Quieto']] : []), ['0.5', 'Muy lenta'], ['0.75', 'Lenta'], ['', 'Normal'], ['1.5', 'Rápida'], ['2', 'Muy rápida']];
function camposTema() {
  const heredar = (ops) => [['', 'Igual que canciones'], ...ops];
  return {
    general: [
      ['fondo', 'Fondo', 'fondo'], ['fondoVertical', 'Fondo vertical (opcional)', 'fondo'],
      ['colorFondo', 'Color base', 'color'], ['colorRef', 'Color de luz y acento', 'color'], ['colorLuz2', 'Segundo color de luz', 'color'],
      ['deco.vineta', 'Viñeta (bordes oscuros)', 'rango', 0, 1, .05], ['deco.grano', 'Grano de película', 'rango', 0, 1, .05],
      ['deco.marco', 'Marco', 'sel', [['', 'Ninguno'], ['fino', 'Fino'], ['doble', 'Doble'], ['esquinas', 'Esquinas con rombo']]],
      ['deco.degradado', 'Sombra para leer mejor', 'sel', [['', 'Ninguna'], ['abajo', 'Abajo'], ['arriba', 'Arriba']]],
      ['velFondo', 'Velocidad del fondo', 'sel', VEL_TEMA(true)],
      ['deco.color', 'Color del marco', 'color'], ['transicion', 'Cambio entre diapositivas', 'sel', lista(JC.TRANSICIONES)],
      ['velTrans', 'Velocidad del cambio', 'sel', VEL_TEMA(false)],
    ],
    letras: [
      ['fuente', 'Letra', 'fuente'], ['fuenteAcento', 'Letra de las palabras *resaltadas*', 'fuente'],
      ['color', 'Color del texto', 'color'], ['estilo.acento', 'Color resaltado', 'color'],
      ['tamano', 'Tamaño máximo', 'rango', 50, 180, 1], ['peso', 'Grosor', 'sel', PESOS],
      ['espaciado', 'Espacio entre letras', 'rango', -.02, .4, .01], ['interlineado', 'Espacio entre líneas', 'rango', .9, 1.7, .02],
      ['mayusculas', 'MAYÚSCULAS', 'chk'], ['cursiva', 'Cursiva', 'chk'],
      ['efecto', 'Efecto', 'sel', lista(JC.EFECTOS)], ['estilo.animacion', 'Animación', 'sel', lista(JC.ANIMACIONES)], ['estilo.velocidad', 'Velocidad de la animación de las letras', 'sel', [['muylenta', 'Muy lenta'], ['lenta', 'Lenta'], ['', 'Normal'], ['rapida', 'Rápida'], ['muyrapida', 'Muy rápida']]],
      ['posicion', 'Posición', 'sel', POSICIONES], ['alineacion', 'Alineación', 'sel', ALINEACIONES], ['margenX', 'Margen a los lados', 'rango', 40, 500, 10],
    ],
    biblia: [
      ['biblia.fuente', 'Letra', 'fuente', 'Igual que canciones'], ['biblia.color', 'Color del texto', 'color'],
      ['biblia.tamano', 'Tamaño máximo', 'rango', 40, 150, 1], ['biblia.peso', 'Grosor', 'sel', heredar(PESOS.slice(1))],
      ['biblia.espaciado', 'Espacio entre letras', 'rango', -.02, .3, .01], ['biblia.interlineado', 'Espacio entre líneas', 'rango', .9, 1.8, .02],
      ['biblia.mayusculas', 'MAYÚSCULAS', 'sel', SINO], ['biblia.cursiva', 'Cursiva', 'sel', SINO], ['biblia.numeros', 'Número del versículo', 'sel', SINO],
      ['biblia.animacion', 'Animación', 'sel', heredar(lista(JC.ANIMACIONES))], ['biblia.posicion', 'Posición', 'sel', heredar(POSICIONES)],
      ['biblia.alineacion', 'Alineación', 'sel', heredar(ALINEACIONES)], ['biblia.ref.posicion', 'La cita va', 'sel', heredar([['abajo', 'Abajo del versículo'], ['arriba', 'Arriba del versículo']])],
    ],
    cita: [
      ['ref.fuente', 'Letra de la cita y subtítulos', 'fuente'], ['ref.color', 'Color', 'color'], ['ref.mayusculas', 'MAYÚSCULAS', 'chk'],
      ['ref.espaciado', 'Espacio entre letras', 'rango', 0, .5, .01], ['ref.tamano', 'Tamaño (comparado con el texto)', 'rango', .2, .7, .01],
      ['ref.posicion', 'Dónde va', 'sel', [['abajo', 'Abajo del texto'], ['arriba', 'Arriba del texto']]], ['ref.adorno', 'Adorno', 'sel', ADORNOS], ['ref.cursiva', 'Cursiva', 'chk'],
    ],
  };
}
let refrescarTemaT = null;
const refrescarTema = () => { clearTimeout(refrescarTemaT); refrescarTemaT = setTimeout(pintarPreviaGaleria, 120); };
function pintarEditorTema() {
  const t = G.editando;
  $('geNombre').value = t.nombre || '';
  document.querySelectorAll('#gePestanas button').forEach(b => b.classList.toggle('activa', b.dataset.g === G.pestana));
  const propio = t.estudio && String(t.fondo || '').startsWith('estudio:') && !(D.estudio || []).some(f => 'estudio:' + f.id === t.fondo) ? [[t.fondo, 'Del Estudio: el de este tema']] : [];
  const fondos = [['', 'Solo color'], ...propio, ...(D.estudio || []).map(f => ['estudio:' + f.id, 'Del Estudio: ' + f.nombre]), ...JC.FONDOS_ANIM.map(a => ['anim:' + a.id, 'En movimiento: ' + a.nombre]), ...D.medios.filter(m => m.tipo !== 'youtube').map(m => [m.nombre, m.nombre])];
  const campos = camposTema()[G.pestana].map(([ruta, nombre, tipo, a, b, c]) => {
    const v = leer(t, ruta);
    let control;
    if (tipo === 'color') {
      const heredado = !v && (ruta.startsWith('biblia.') || ruta.startsWith('ref.') || ruta === 'deco.color');
      control = el('div', { class: 'color-fila' }, el('input', { type: 'color', value: v || (ruta === 'biblia.color' ? t.color : ruta.startsWith('ref.') || ruta === 'deco.color' ? t.colorRef : ruta === 'estilo.acento' ? t.colorRef : '#ffffff') || '#ffffff',
        oninput: e => { escribir(t, ruta, e.target.value); e.target.parentElement.classList.remove('heredado'); refrescarTema(); } }),
        heredado ? el('span', { class: 'pista', text: 'automático' }) : null);
      if (heredado) control.classList.add('heredado');
    } else if (tipo === 'rango') {
      const valor = v != null && v !== '' ? v : '';
      const salida = el('span', { class: 'valor', text: valor === '' ? 'auto' : String(valor) });
      control = el('div', { class: 'rango-fila' }, el('input', { type: 'range', min: a, max: b, step: c, value: valor === '' ? (a + b) / 2 : valor,
        oninput: e => { escribir(t, ruta, Number(e.target.value)); salida.textContent = e.target.value; refrescarTema(); } }), salida,
        el('button', { type: 'button', class: 'mini-btn', title: 'Automático', text: '↺', onclick: () => { escribir(t, ruta, ''); pintarEditorTema(); refrescarTema(); } }));
    } else if (tipo === 'chk') {
      control = el('input', { type: 'checkbox', checked: !!v, onchange: e => { escribir(t, ruta, e.target.checked); refrescarTema(); } });
      return el('label', { class: 'chk' }, control, nombre);
    } else {
      const ops = tipo === 'fondo' ? fondos : tipo === 'fuente' ? [['', a || 'Automática'], ...listaFuentes()] : a;
      control = el('select', { onchange: e => {
        let x = e.target.value;
        if (x === 'true') x = true; else if (x === 'false') x = false; else if (/^\d+$/.test(x) && /peso/.test(ruta)) x = Number(x);
        escribir(t, ruta, x);
        if (tipo === 'fondo' && typeof x === 'string' && x.startsWith('estudio:')) { const f = (D.estudio || []).find(y => 'estudio:' + y.id === x); if (f) t.estudio = f.diseno; }
        refrescarTema();
      } }, ...ops.map(([val, txt]) => el('option', { value: String(val), text: txt })));
      control.value = v == null ? '' : String(v);
      if (/animacion$/.test(ruta) || ruta === 'transicion') { const sel = control; control = el('div', { class: 'sel-ver' }, sel); botonVisual(sel, ruta === 'transicion' ? 'trans' : 'anim'); }
    }
    return el('label', {}, nombre, control);
  });
  $('geCampos').replaceChildren(...campos);
}
document.querySelectorAll('#gePestanas button').forEach(b => b.onclick = () => { G.pestana = b.dataset.g; pintarEditorTema(); });
$('geNombre').oninput = e => { G.editando.nombre = e.target.value; };
$('geCancelar').onclick = () => { G.editando = null; pintarGaleria(); };
$('geSubirFuente').onclick = () => $('archivoFuente').click();
$('geGuardar').onclick = async () => {
  try {
    const r = await postJSON('/api/temas', G.editando);
    D.temas = r.temas; G.sel = r.tema.id; G.editando = null; G.filtro = 'Mis temas';
    pintarSelectTema();
    await enviar({ tema: r.tema.id, fondo: null, usarFondoTema: true });
    setTimeout(pintarGaleria, 150);
    avisar(`Tema «${r.tema.nombre}» guardado y en uso`);
  } catch (e) { avisar(e.message, true); }
};

// ------------------------------------------------------------------ perfiles
function nombrePerfil() {
  const p = (D.ajustes.perfiles || []).find(x => x.id === D.ajustes.perfil);
  $('nombrePerfil').textContent = p ? p.nombre : 'Sin perfil';
}
function pintarPerfiles() {
  const ps = D.ajustes.perfiles || [];
  $('listaPerfiles').replaceChildren(...(ps.length ? ps.map(p => el('li', { class: 'perfil-fila' + (p.id === D.ajustes.perfil ? ' sel' : '') },
    el('div', { class: 'flex' }, el('div', { class: 't', text: p.nombre }), el('div', { class: 'sub', text: `Tema: ${(D.temas.find(t => t.id === (p.datos || {}).tema) || {}).nombre || '—'}${p.id === D.ajustes.perfil ? ' · en uso' : ''}` })),
    p.id === D.ajustes.perfil ? el('span', { class: 'insignia', text: 'En uso' }) : el('button', { type: 'button', class: 'btn primario mini', text: 'Usar', onclick: () => accionPerfil('usar', p.id) }),
    el('button', { type: 'button', class: 'btn mini', text: 'Renombrar', onclick: () => { const n = prompt('Nuevo nombre del perfil', p.nombre); if (n) accionPerfil('renombrar', p.id, n); } }),
    el('button', { type: 'button', class: 'btn mini peligro', text: '×', title: 'Borrar perfil', onclick: () => { if (confirm(`¿Borrar el perfil «${p.nombre}»?`)) accionPerfil('borrar', p.id); } })))
    : [el('li', { class: 'vacia', text: 'Todavía no hay perfiles. Deja todo como te gusta y crea uno abajo.' })]));
}
async function accionPerfil(accion, id, nombre) {
  try {
    const r = await postJSON('/api/perfiles', { accion, id, nombre });
    D.ajustes = r.ajustes;
    if (accion === 'usar') { // aplicar en el panel lo que trae el perfil
      atajos = { acciones: {}, propios: [], ...(D.ajustes.atajos || {}) }; pintarAtajos();
      $('selVersion').value = ''; $('selVersion2').value = ''; pintarVersiones();
      $('selAjuste').value = D.ajustes.ajusteMedios || 'difuminado';
      avisar('Perfil en uso: ' + (D.ajustes.perfiles.find(x => x.id === id) || {}).nombre);
    }
    nombrePerfil(); pintarPerfiles(); setTimeout(pintarSelectTema, 200);
  } catch (e) { avisar(e.message, true); }
}
$('btnPerfil').onclick = () => { pintarPerfiles(); $('dlgPerfiles').showModal(); $('nuevoPerfil').focus(); };
$('btnCrearPerfil').onclick = () => { const n = $('nuevoPerfil').value.trim(); if (!n) return avisar('Ponle un nombre al perfil.', true); $('nuevoPerfil').value = ''; accionPerfil('crear', null, n); };
$('nuevoPerfil').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('btnCrearPerfil').click(); } };

// ------------------------------------------------------------------ crear fondos: con IA o rápidos (sin internet)
const IDEAS = ['Cruz en una colina al amanecer con luz dorada', 'Luces de Navidad cálidas desenfocadas', 'Cielo con nubes doradas y rayos de luz', 'Montañas con niebla al amanecer, azul suave',
  'Campo de trigo al atardecer', 'Fondo abstracto de humo morado y azul', 'Pesebre con estrella brillante en la noche', 'Agua tranquila con reflejo de luz'];
const PALETAS = [['Noche', '#0a1628', '#e3bd72', '#8fb3ff'], ['Navidad', '#0c2a1e', '#c8102e', '#e6c36a'], ['Oro', '#0b0b0c', '#d9b66a', '#fff1c9'], ['Cielo', '#7fa6cc', '#ffffff', '#eef3f7'],
  ['Fuego', '#1a0606', '#ff5a1f', '#ffb020'], ['Bosque', '#0f2b22', '#d2b06a', '#86b89a'], ['Lila', '#24164a', '#a78bfa', '#f0abfc'], ['Mar', '#062a3a', '#2fb6c9', '#a6f0ff'],
  ['Sepia', '#e6d6b8', '#7a4a2a', '#c79a62'], ['Pastel', '#faf5ee', '#d98a9a', '#9fbf9f'], ['Morado', '#1e0b2c', '#a13a86', '#5a2d91'], ['Gris', '#16181b', '#7d8590', '#c9ced6']];
const FD = { modo: 'ia', resultado: null, semilla: 7, tiempo: 6, parar: null };
function abrirFondos(modo) {
  FD.modo = modo; FD.resultado = null;
  opciones($('frEstilo'), JC.FONDOS_ANIM.map(a => [a.id, a.nombre]));
  if (!$('frEstilo').value) $('frEstilo').value = 'destellos';
  const t = temaActivo();
  if (!$('frC1').dataset.listo) { $('frC1').value = t.colorFondo || '#0a1628'; $('frC2').value = t.colorRef || '#e3bd72'; $('frC3').value = t.colorLuz2 || '#8fb3ff'; $('frC1').dataset.listo = 1; }
  $('frPaletas').replaceChildren(...PALETAS.map(([n, a, b, c]) => el('button', { type: 'button', class: 'paleta', title: n, onclick: () => { $('frC1').value = a; $('frC2').value = b; $('frC3').value = c; pintarFondoRapido(); } },
    el('span', { style: `background:linear-gradient(135deg, ${a} 0 50%, ${b} 50% 75%, ${c} 75%)` }), n)));
  $('iaIdeas').replaceChildren(...IDEAS.map(i => el('button', { type: 'button', class: 'idea', text: i, onclick: () => { $('iaPrompt').value = i; } })));
  pintarAjustesIA();
  $('dlgFondos').showModal();
  modoFondos(modo);
}
function modoFondos(modo) {
  FD.modo = modo; FD.resultado = null;
  document.querySelectorAll('#fdModo button').forEach(b => b.classList.toggle('activa', b.dataset.m === modo));
  document.querySelectorAll('#dlgFondos [data-modo]').forEach(d => { d.hidden = d.dataset.modo !== modo; });
  $('fdAire').textContent = modo === 'rapido' ? 'Usar de fondo (en movimiento)' : 'Usar de fondo ahora';
  $('fdGuardar').textContent = modo === 'rapido' ? 'Guardar como imagen' : 'Guardar en Multimedia';
  if (FD.parar) { FD.parar(); FD.parar = null; }
  $('fdLienzo').innerHTML = '';
  $('fdNota').textContent = '';
  if (modo === 'rapido') pintarFondoRapido();
  else { $('fdLienzo').append(el('div', { class: 'fd-vacio', text: 'Aquí aparece el fondo que cree la IA' })); escalar($('fdPrevia'), $('fdLienzo')); }
  $('fdAire').disabled = $('fdGuardar').disabled = modo === 'ia';
}
document.querySelectorAll('#fdModo button').forEach(b => b.onclick = () => modoFondos(b.dataset.m));
$('dlgFondos').addEventListener('close', () => { if (FD.parar) FD.parar(); FD.parar = null; });
function coloresRapido() { return { fondo: $('frC1').value, acento: $('frC2').value, acento2: $('frC3').value }; }
function pintarFondoRapido() {
  if (FD.parar) FD.parar();
  const L = $('fdLienzo'); L.innerHTML = '';
  const c = el('canvas', { style: 'position:absolute;inset:0;width:100%;height:100%' });
  L.append(c, JC.decoracion({ vineta: Number($('frVineta').value), grano: Number($('frGrano').value) }, coloresRapido()));
  FD.parar = JC.fondoAnimado(c, $('frEstilo').value, coloresRapido(), { ancho: 960, alto: 540, semilla: FD.semilla, tiempo: FD.tiempo });
  requestAnimationFrame(() => escalar($('fdPrevia'), L));
  FD.resultado = { tipo: 'rapido' };
  $('fdAire').disabled = $('fdGuardar').disabled = false;
}
['frEstilo', 'frC1', 'frC2', 'frC3', 'frVineta', 'frGrano'].forEach(id => $(id).addEventListener('input', pintarFondoRapido));
$('frOtra').onclick = () => { FD.semilla = Math.floor(Math.random() * 1e6) + 1; FD.tiempo = Math.random() * 60; pintarFondoRapido(); };
// Imagen fija en Full HD del fondo rápido (con viñeta y grano)
function imagenRapida() {
  return new Promise(ok => {
    const c = document.createElement('canvas');
    JC.fondoAnimado(c, $('frEstilo').value, coloresRapido(), { ancho: 1920, alto: 1080, semilla: FD.semilla, tiempo: FD.tiempo + 3, unCuadro: true });
    const g = c.getContext('2d'), vin = Number($('frVineta').value), gr = Number($('frGrano').value);
    if (vin) { const r = g.createRadialGradient(960, 540, 1920 * (.3 - vin * .08), 960, 540, 1150); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(1, `rgba(0,0,0,${.35 + vin * .5})`); g.fillStyle = r; g.fillRect(0, 0, 1920, 1080); }
    if (gr) { const im = g.getImageData(0, 0, 1920, 1080), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 46 * gr; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(im, 0, 0); }
    c.toBlob(ok, 'image/jpeg', .92);
  });
}
$('fdAire').onclick = async () => {
  if (FD.modo === 'rapido') {
    const k = coloresRapido();
    enviar({ fondo: { tipo: 'anim', src: $('frEstilo').value, colorFondo: k.fondo, colorRef: k.acento, colorLuz2: k.acento2 }, usarFondoTema: true });
    fondoPropio = false; return avisar('Fondo en movimiento al aire');
  }
  if (FD.resultado && FD.resultado.nombre) { enviar({ fondo: { src: '/medios/' + encodeURIComponent(FD.resultado.nombre), tipo: 'imagen' }, usarFondoTema: true }); fondoPropio = false; avisar('Fondo cambiado'); }
};
$('fdGuardar').onclick = async () => {
  try {
    if (FD.modo === 'rapido') {
      const nombre = await subirGenerado(await imagenRapida(), `Fondo ${($('frEstilo').selectedOptions[0] || {}).textContent || ''}.jpg`);
      $('fdNota').textContent = `Guardado en Multimedia como «${nombre}». Desde ahí lo puedes usar de fondo o ponerlo en un tema.`;
    } else avisar('Ya está guardado en Multimedia.');
  } catch (e) { avisar(e.message, true); }
};
$('iaCrear').onclick = async () => {
  const prompt = $('iaPrompt').value.trim();
  if (!prompt) return avisar('Describe el fondo que quieres (o toca una idea).', true);
  $('fdCargando').hidden = false; $('iaCrear').disabled = true; $('fdNota').textContent = '';
  try {
    const r = await postJSON('/api/ia/imagen', { prompt, formato: $('iaFormato').value });
    D.medios = r.medios; pintarMedios(); pintarSelectsFondo();
    FD.resultado = { tipo: 'ia', nombre: r.nombre };
    $('fdLienzo').replaceChildren(el('img', { src: '/medios/' + encodeURIComponent(r.nombre), style: 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover' }));
    escalar($('fdPrevia'), $('fdLienzo'));
    $('fdAire').disabled = false; $('fdGuardar').disabled = true;
    $('fdNota').textContent = `Listo y guardado en Multimedia: «${r.nombre}».`;
  } catch (e) { avisar(e.message, true); $('fdNota').textContent = e.message; }
  finally { $('fdCargando').hidden = true; $('iaCrear').disabled = false; }
};
function pintarAjustesIA() {
  const ia = D.ajustes.ia || {};
  $('iaMotor').value = ia.motor || 'gratis';
  $('iaClave').value = ia.configurada ? '********' : '';
  $('iaModeloTexto').value = ia.modeloTexto || ''; $('iaModeloImagen').value = ia.modeloImagen || '';
  $('iaMotorTxt').textContent = ia.motor === 'gemini' && ia.configurada ? 'Gemini (tu clave)' : 'Gratis, sin cuenta · necesita internet';
}
$('iaAjustesBtn').onclick = () => { $('iaAjustes').hidden = !$('iaAjustes').hidden; };
$('iaGuardarAjustes').onclick = async () => {
  try {
    const r = await postJSON('/api/ia/ajustes', { motor: $('iaMotor').value, clave: $('iaClave').value, modeloTexto: $('iaModeloTexto').value, modeloImagen: $('iaModeloImagen').value });
    D.ajustes.ia = r.ia; pintarAjustesIA(); avisar('Ajustes de IA guardados');
    if (r.ia.motor === 'gemini' && !r.ia.configurada) avisar('Falta pegar la clave de Gemini.', true);
  } catch (e) { avisar(e.message, true); }
};

// ------------------------------------------------------------------ anuncio rápido
const DISENOS_ANUNCIO = [['centrado', 'Centrado'], ['izquierda', 'A la izquierda'], ['fecha', 'Fecha grande'], ['tarjeta', 'Tarjeta'], ['banda', 'Banda abajo'], ['foto', 'Foto al lado']];
const AN = { diseno: 'centrado', id: null, parar: null };
function abrirAnuncio() {
  AN.id = null;
  $('anDisenos').replaceChildren(...DISENOS_ANUNCIO.map(([id, n]) => el('button', { type: 'button', class: id === AN.diseno ? 'activo' : '', text: n, onclick: () => { AN.diseno = id; abrirAnuncio.pintarChips(); previaAnuncio(); } })));
  abrirAnuncio.pintarChips = () => $('anDisenos').querySelectorAll('button').forEach((b, i) => b.classList.toggle('activo', DISENOS_ANUNCIO[i][0] === AN.diseno));
  opciones($('anFondo'), [['tema', 'El del tema elegido'], ...D.medios.filter(m => m.tipo === 'imagen' || m.tipo === 'video').map(m => [m.nombre, m.nombre])]);
  if (!$('anFondo').value) $('anFondo').value = 'tema';
  opcionesTemas($('anTema'));
  $('anTema').value = temaActivo().id;
  $('dlgAnuncio').showModal();
  previaAnuncio();
}
$('dlgAnuncio').addEventListener('close', () => { if (AN.parar) AN.parar(); AN.parar = null; });
function datosAnuncio() {
  return { titulo: $('anTitulo').value.trim(), sub: $('anSub').value.trim(), fecha: $('anFecha').value.trim(), hora: $('anHora').value.trim(), lugar: $('anLugar').value.trim(), detalle: $('anDetalle').value.trim() };
}
// Arma la página del anuncio con las letras y colores del tema elegido
function armarAnuncio(d, diseno, tema, fondoSel, conLogo) {
  const est = JC.estiloDe(tema, null, 'texto'), R = est.ref || {};
  const fTit = tema.fuente || 'Montserrat', fRef = R.fuente || 'Montserrat';
  const cTit = tema.color || '#fff', cAc = (tema.estilo && tema.estilo.acento) || tema.colorRef || '#d6b26a', cRef = R.color || cAc;
  const claro = JC.esClaro(tema.colorFondo || '#000');
  const medio = fondoSel !== 'tema' ? D.medios.find(m => m.nombre === fondoSel) : null;
  let fondo;
  const fondoTema = () => (tema.fondo || '').startsWith('anim:') ? { tipo: 'anim', valor: tema.fondo.slice(5), color: tema.colorFondo, acento: tema.colorRef, acento2: tema.colorLuz2 }
    : tema.fondo ? { tipo: 'medio', valor: tema.fondo } : { tipo: 'color', valor: tema.colorFondo || '#000' };
  if (diseno === 'foto') fondo = { tipo: 'color', valor: tema.colorFondo || '#111' };
  else fondo = medio ? { tipo: 'medio', valor: medio.nombre, medioTipo: medio.tipo } : fondoTema();
  const E = [];
  const txt = (nombre, texto, x, y, w, h, extra = {}) => { if (texto) E.push({ id: nuevoId(), tipo: 'texto', nombre, texto, x, y, w, h, fuente: fTit, color: cTit, alineacion: 'centro', efecto: claro ? 'ninguno' : 'sombra', peso: tema.peso || 700, ...extra }); };
  const forma = (nombre, x, y, w, h, extra = {}) => E.push({ id: nuevoId(), tipo: 'forma', nombre, figura: 'rect', x, y, w, h, ...extra });
  const tit = { fuente: fTit, mayusculas: !!tema.mayusculas, espaciado: tema.espaciado, fuenteAcento: tema.fuenteAcento, acento: cAc, animacion: 'desenfoque' };
  const refE = { fuente: fRef, color: cRef, mayusculas: true, espaciado: Math.max(.12, R.espaciado || .2), peso: R.peso || 600, animacion: 'subir' };
  const cuando = [d.fecha, d.hora].filter(Boolean).join('  ·  ');
  if (medio && diseno !== 'foto') forma('Oscurecer foto', 0, 0, 100, 100, { relleno: 'rgba(0,0,0,.42)' });
  const logo = conLogo && vivo.logoCfg ? '/logos/' + encodeURIComponent(vivo.logoCfg.nombre) : null;
  if (diseno === 'centrado') {
    txt('Subtítulo', d.sub, 15, 17, 70, 8, { ...refE, tamano: 40 });
    txt('Título', d.titulo, 8, 27, 84, 30, { ...tit, tamano: 150 });
    forma('Línea', 44, 60, 12, 1, { figura: 'linea', relleno: cAc, grosor: 4, animacion: 'zoom', retraso: .5 });
    txt('Fecha y hora', cuando, 10, 64, 80, 9, { ...refE, color: cTit, tamano: 58, retraso: .6 });
    txt('Lugar', d.lugar, 10, 73, 80, 7, { ...refE, tamano: 38, retraso: .8 });
    txt('Detalle', d.detalle, 10, 81, 80, 7, { fuente: fRef, color: cTit, tamano: 36, peso: 400, animacion: 'subir', retraso: 1 });
    if (logo) E.push({ id: nuevoId(), tipo: 'imagen', nombre: 'Logo', src: logo, x: 46, y: 89, w: 8, h: 9, ajuste: 'contain', animacion: 'fundido', retraso: 1.2 });
  } else if (diseno === 'izquierda') {
    forma('Barra', 7, 22, .5, 56, { relleno: cAc, animacion: 'fundido' });
    txt('Subtítulo', d.sub, 10, 22, 60, 7, { ...refE, alineacion: 'izquierda', tamano: 36 });
    txt('Título', d.titulo, 10, 30, 70, 28, { ...tit, alineacion: 'izquierda', tamano: 140 });
    txt('Fecha y hora', cuando, 10, 61, 70, 8, { ...refE, color: cTit, alineacion: 'izquierda', tamano: 52, retraso: .6 });
    txt('Lugar', d.lugar, 10, 69, 70, 6, { ...refE, alineacion: 'izquierda', tamano: 34, retraso: .8 });
    txt('Detalle', d.detalle, 10, 76, 70, 6, { fuente: fRef, color: cTit, alineacion: 'izquierda', tamano: 34, peso: 400, animacion: 'subir', retraso: 1 });
    if (logo) E.push({ id: nuevoId(), tipo: 'imagen', nombre: 'Logo', src: logo, x: 84, y: 8, w: 9, h: 12, ajuste: 'contain', animacion: 'fundido' });
  } else if (diseno === 'fecha') {
    forma('Bloque de fecha', 7, 20, 27, 60, { relleno: cAc, radio: 26, animacion: 'zoom' });
    txt('Fecha', d.fecha || 'Pronto', 8, 26, 25, 30, { fuente: fTit, color: claro ? '#fff' : '#111', tamano: 120, peso: 800, mayusculas: true, efecto: 'ninguno', animacion: 'zoom', retraso: .2 });
    txt('Hora', d.hora, 8, 58, 25, 14, { fuente: fRef, color: claro ? '#fff' : '#111', tamano: 54, peso: 700, efecto: 'ninguno', animacion: 'subir', retraso: .5 });
    txt('Subtítulo', d.sub, 39, 22, 55, 7, { ...refE, alineacion: 'izquierda', tamano: 34 });
    txt('Título', d.titulo, 39, 30, 56, 30, { ...tit, alineacion: 'izquierda', tamano: 130 });
    txt('Lugar', d.lugar, 39, 63, 55, 7, { ...refE, alineacion: 'izquierda', tamano: 38, retraso: .8 });
    txt('Detalle', d.detalle, 39, 71, 55, 7, { fuente: fRef, color: cTit, alineacion: 'izquierda', tamano: 34, peso: 400, animacion: 'subir', retraso: 1 });
    if (logo) E.push({ id: nuevoId(), tipo: 'imagen', nombre: 'Logo', src: logo, x: 86, y: 82, w: 8, h: 11, ajuste: 'contain', animacion: 'fundido' });
  } else if (diseno === 'tarjeta') {
    forma('Tarjeta', 17, 14, 66, 72, { relleno: claro ? 'rgba(255,255,255,.72)' : 'rgba(8,10,14,.62)', radio: 34, grosor: 2, borde: cAc, animacion: 'zoom' });
    txt('Subtítulo', d.sub, 22, 21, 56, 7, { ...refE, tamano: 34 });
    txt('Título', d.titulo, 20, 29, 60, 28, { ...tit, tamano: 128 });
    txt('Fecha y hora', cuando, 22, 60, 56, 8, { ...refE, color: cTit, tamano: 50, retraso: .6 });
    txt('Lugar', d.lugar, 22, 68, 56, 6, { ...refE, tamano: 34, retraso: .8 });
    txt('Detalle', d.detalle, 22, 75, 56, 6, { fuente: fRef, color: cTit, tamano: 32, peso: 400, animacion: 'subir', retraso: 1 });
    if (logo) E.push({ id: nuevoId(), tipo: 'imagen', nombre: 'Logo', src: logo, x: 46, y: 88, w: 8, h: 9, ajuste: 'contain', animacion: 'fundido' });
  } else if (diseno === 'banda') {
    forma('Banda', 0, 60, 100, 32, { relleno: claro ? 'rgba(255,255,255,.82)' : 'rgba(6,8,11,.78)', animacion: 'subir' });
    forma('Línea', 0, 60, 100, .5, { relleno: cAc });
    txt('Título', d.titulo, 5, 63, 55, 18, { ...tit, alineacion: 'izquierda', tamano: 110 });
    txt('Subtítulo', d.sub, 5, 81, 55, 7, { ...refE, alineacion: 'izquierda', tamano: 34 });
    txt('Fecha y hora', cuando, 60, 64, 35, 10, { ...refE, color: cTit, alineacion: 'derecha', tamano: 54, retraso: .6 });
    txt('Lugar', d.lugar, 60, 75, 35, 7, { ...refE, alineacion: 'derecha', tamano: 36, retraso: .8 });
    txt('Detalle', d.detalle, 60, 82, 35, 7, { fuente: fRef, color: cTit, alineacion: 'derecha', tamano: 32, peso: 400, animacion: 'subir', retraso: 1 });
    if (logo) E.push({ id: nuevoId(), tipo: 'imagen', nombre: 'Logo', src: logo, x: 5, y: 7, w: 9, h: 13, ajuste: 'contain', animacion: 'fundido' });
  } else { // foto
    if (medio) E.push({ id: nuevoId(), tipo: 'imagen', nombre: 'Foto', src: medio.src, x: 0, y: 0, w: 48, h: 100, ajuste: 'cover', animacion: 'fundido' });
    else forma('Espacio para la foto', 0, 0, 48, 100, { relleno: JC.mezcla(tema.colorFondo || '#111', cAc, .25) });
    forma('Barra', 53, 24, .4, 52, { relleno: cAc });
    txt('Subtítulo', d.sub, 55, 23, 40, 7, { ...refE, alineacion: 'izquierda', tamano: 32 });
    txt('Título', d.titulo, 55, 31, 41, 28, { ...tit, alineacion: 'izquierda', tamano: 112 });
    txt('Fecha y hora', cuando, 55, 61, 40, 8, { ...refE, color: cTit, alineacion: 'izquierda', tamano: 46, retraso: .6 });
    txt('Lugar', d.lugar, 55, 69, 40, 6, { ...refE, alineacion: 'izquierda', tamano: 32, retraso: .8 });
    txt('Detalle', d.detalle, 55, 76, 40, 6, { fuente: fRef, color: cTit, alineacion: 'izquierda', tamano: 30, peso: 400, animacion: 'subir', retraso: 1 });
    if (logo) E.push({ id: nuevoId(), tipo: 'imagen', nombre: 'Logo', src: logo, x: 86, y: 83, w: 9, h: 12, ajuste: 'contain', animacion: 'fundido' });
  }
  return { fondo, elementos: E };
}
let anT = null;
function paginaAnuncio() {
  const tema = D.temas.find(t => t.id === $('anTema').value) || temaActivo();
  const pag = armarAnuncio(datosAnuncio(), AN.diseno, tema, $('anFondo').value, $('anLogo').checked);
  // Tamaño de la letra: el título y los demás textos por separado (la caja crece con la letra)
  const fT = (+$('anTamTit').value || 100) / 100, fO = (+$('anTamTxt').value || 100) / 100;
  for (const e of pag.elementos) {
    if (e.tipo !== 'texto' || !e.tamano) continue;
    const f = e.nombre === 'Título' ? fT : fO;
    if (f === 1) continue;
    e.tamano = Math.round(e.tamano * f);
    if (f > 1) { const nh = Math.min(100 - e.y, e.h * f); e.h = +nh.toFixed(1); const nw = Math.min(96, e.w * Math.min(f, 1.25)); e.x = +Math.max(2, e.x - (nw - e.w) / (e.alineacion === 'izquierda' ? 1e9 : 2)).toFixed(1); e.w = +nw.toFixed(1); }
  }
  return pag;
}
for (const [id, n] of [['anTamTit', 'anTamTitN'], ['anTamTxt', 'anTamTxtN']]) $(id).addEventListener('input', () => { $(n).textContent = $(id).value + '%'; previaAnuncio(); });
function previaAnuncio(e) {
  clearTimeout(anT);
  // Al escribir se espera a que hagas una pausa y no se repite la animación (así no se traba)
  const escribiendo = e && e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'file';
  anT = setTimeout(() => {
    if (AN.parar) AN.parar();
    const L = $('anLienzo'), tema = D.temas.find(t => t.id === $('anTema').value) || temaActivo();
    L.style.background = tema.colorFondo || '#000';
    AN.parar = JC.pagina(L, paginaAnuncio(), { animar: !escribiendo, colorFondo: tema.colorFondo, acento: tema.colorRef, acento2: tema.colorLuz2, ancho: 960, alto: 540 });
    escalar($('anPrevia'), L);
  }, escribiendo ? 400 : 120);
}
['anTitulo', 'anSub', 'anFecha', 'anHora', 'anLugar', 'anDetalle', 'anFondo', 'anTema', 'anLogo'].forEach(id => $(id).addEventListener('input', previaAnuncio));
async function guardarAnuncio() {
  const d = { id: AN.id || undefined, titulo: 'Anuncio · ' + (datosAnuncio().titulo || 'sin título'), paginas: [paginaAnuncio()] };
  const g = await guardarDiseno(d); AN.id = g.id; return g;
}
$('anAire').onclick = async () => { try { disenoAlAire(await guardarAnuncio()); avisar('Anuncio al aire'); } catch (e) { avisar(e.message, true); } };
$('anGuardar').onclick = async () => { try { const g = await guardarAnuncio(); avisar(`Guardado en Diseños: ${g.titulo}`); } catch (e) { avisar(e.message, true); } };
$('anEditar').onclick = async () => { try { const g = await guardarAnuncio(); $('dlgAnuncio').close(); abrirEditor(g); } catch (e) { avisar(e.message, true); } };
$('anIA').onclick = async () => {
  const pedido = $('anPedido').value.trim() || [datosAnuncio().titulo, datosAnuncio().fecha, datosAnuncio().hora, datosAnuncio().lugar].filter(Boolean).join(', ');
  if (!pedido) return avisar('Cuéntale a la IA de qué es el anuncio.', true);
  const b = $('anIA'); b.disabled = true; b.textContent = 'Escribiendo…';
  try {
    const r = await postJSON('/api/ia/texto', { pedido });
    for (const [k, id] of [['titulo', 'anTitulo'], ['subtitulo', 'anSub'], ['fecha', 'anFecha'], ['hora', 'anHora'], ['lugar', 'anLugar'], ['detalle', 'anDetalle']]) if (r[k]) $(id).value = r[k];
    previaAnuncio();
  } catch (e) { avisar(e.message, true); }
  finally { b.disabled = false; b.textContent = '✦ Escribir'; }
};

// ------------------------------------------------------------------ código QR
const QRS = { tipo: 'enlace', nombre: null, clave: '' };
function abrirQR() {
  opciones($('qrLogo'), (D.logos || []).map(l => [l.nombre, l.nombre]));
  if (vivo.logoCfg) $('qrLogo').value = vivo.logoCfg.nombre;
  $('dlgQR').showModal();
  pintarQR();
}
document.querySelectorAll('#qrTipo button').forEach(b => b.onclick = () => {
  QRS.tipo = b.dataset.t;
  document.querySelectorAll('#qrTipo button').forEach(x => x.classList.toggle('activa', x === b));
  document.querySelectorAll('#dlgQR [data-qr]').forEach(d => { d.hidden = d.dataset.qr !== QRS.tipo; });
  pintarQR();
});
function contenidoQR() {
  const esc = s => String(s).replace(/([\\;,:"])/g, '\\$1');
  if (QRS.tipo === 'enlace') { let u = $('qrEnlace').value.trim(); if (u && !/^[a-z]+:/i.test(u) && /\.[a-z]{2,}/i.test(u)) u = 'https://' + u; return u; }
  if (QRS.tipo === 'whatsapp') { const n = $('qrTel').value.replace(/\D/g, ''); return n ? `https://wa.me/${n}${$('qrMsj').value.trim() ? '?text=' + encodeURIComponent($('qrMsj').value.trim()) : ''}` : ''; }
  if (QRS.tipo === 'wifi') { const r = $('qrRed').value.trim(); return r ? `WIFI:T:${$('qrSeg').value};S:${esc(r)};${$('qrSeg').value === 'nopass' ? '' : 'P:' + esc($('qrClave').value) + ';'};` : ''; }
  return $('qrTexto').value.trim();
}
function cargarImg(src) { return new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = src; }); }
let qrT = null;
function pintarQR() { clearTimeout(qrT); qrT = setTimeout(dibujarQR, 120); }
async function dibujarQR() {
  const c = $('qrCanvas'), g = c.getContext('2d'), txt = contenidoQR();
  g.clearRect(0, 0, 1080, 1080);
  QRS.nombre = null;
  if (!txt) { g.fillStyle = '#1c2127'; g.fillRect(0, 0, 1080, 1080); g.fillStyle = '#8f98a3'; g.font = '600 44px Montserrat'; g.textAlign = 'center'; g.fillText('Escribe el enlace o el texto', 540, 550); $('qrNota').textContent = ''; return false; }
  const conLogo = $('qrConLogo').checked && $('qrLogo').value;
  let svg;
  try { svg = QR.svg(txt, { escala: 10, nivel: conLogo ? 'H' : 'M', estilo: $('qrForma').value, color: $('qrColor').value, fondo: $('qrFondo').value, margen: 4 }); }
  catch (e) { $('qrNota').textContent = e.message; return false; }
  const img = await cargarImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, 1080, 1080);
  if (conLogo) {
    try {
      const lg = await cargarImg('/logos/' + encodeURIComponent($('qrLogo').value));
      // ¿logo claro u oscuro? para elegir el fondo de la placa
      const t = document.createElement('canvas'); t.width = t.height = 40; const tg = t.getContext('2d'); tg.drawImage(lg, 0, 0, 40, 40);
      const px = tg.getImageData(0, 0, 40, 40).data; let s = 0, n = 0; for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 128) { s += px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11; n++; }
      const logoClaro = n && s / n > 170;
      const lado = 1080 * .24, x = 540 - lado / 2;
      g.fillStyle = logoClaro ? $('qrColor').value : $('qrFondo').value;
      g.beginPath(); g.roundRect(x, x, lado, lado, 36); g.fill();
      const k = Math.min((lado * .78) / lg.width, (lado * .78) / lg.height);
      g.imageSmoothingEnabled = true; g.drawImage(lg, 540 - lg.width * k / 2, 540 - lg.height * k / 2, lg.width * k, lg.height * k);
    } catch {}
  }
  $('qrNota').textContent = `Contenido: ${txt.length > 70 ? txt.slice(0, 70) + '…' : txt}`;
  return true;
}
['qrEnlace', 'qrTel', 'qrMsj', 'qrRed', 'qrClave', 'qrSeg', 'qrTexto', 'qrForma', 'qrColor', 'qrFondo', 'qrConLogo', 'qrLogo', 'qrTitulo'].forEach(id => $(id).addEventListener('input', pintarQR));
async function guardarQR() {
  if (!(await dibujarQR())) throw new Error('Escribe primero el enlace o el texto del QR.');
  const clave = contenidoQR() + '|' + [$('qrForma').value, $('qrColor').value, $('qrFondo').value, $('qrConLogo').checked, $('qrLogo').value].join();
  if (QRS.guardado && QRS.clave === clave) return QRS.guardado;
  const blob = await new Promise(ok => $('qrCanvas').toBlob(ok, 'image/png'));
  const titulo = $('qrTitulo').value.trim() || ({ enlace: 'Enlace', whatsapp: 'WhatsApp', wifi: 'Wifi', texto: 'Texto' })[QRS.tipo];
  QRS.guardado = await subirGenerado(blob, `QR ${titulo.replace(/[^\p{L}\p{N} ]/gu, '').slice(0, 40)}.png`); QRS.clave = clave;
  return QRS.guardado;
}
function paginaQR(nombre) {
  const tema = temaActivo(), est = JC.estiloDe(tema, null, 'texto');
  const E = [{ id: nuevoId(), tipo: 'imagen', nombre: 'Código QR', src: '/medios/' + encodeURIComponent(nombre), x: 50 - 31 * 1080 / 1920, y: 8, w: 62 * 1080 / 1920, h: 62, ajuste: 'contain', radio: 18, animacion: 'zoom' }];
  const titulo = $('qrTitulo').value.trim();
  if (titulo) E.push({ id: nuevoId(), tipo: 'texto', nombre: 'Título', texto: titulo, x: 8, y: 73, w: 84, h: 15, fuente: tema.fuente || 'Montserrat', tamano: 84, peso: tema.peso || 700, color: tema.color || '#fff', mayusculas: !!tema.mayusculas, alineacion: 'centro', efecto: JC.esClaro(tema.colorFondo || '#000') ? 'ninguno' : 'sombra', animacion: 'subir', retraso: .3 });
  return { fondo: { tipo: 'tema' }, elementos: E };
}
async function disenoQR() {
  const nombre = await guardarQR();
  return guardarDiseno({ titulo: 'QR · ' + ($('qrTitulo').value.trim() || nombre.replace(/\.png$/, '')), paginas: [paginaQR(nombre)] });
}
$('qrAire').onclick = async () => { try { disenoAlAire(await disenoQR()); avisar('Código QR al aire'); } catch (e) { avisar(e.message, true); } };
$('qrGuardar').onclick = async () => { try { const n = await guardarQR(); avisar(`Guardado en Multimedia: ${n}`); } catch (e) { avisar(e.message, true); } };
$('qrDiseno').onclick = async () => { try { const d = await disenoQR(); $('dlgQR').close(); abrirEditor(d); } catch (e) { avisar(e.message, true); } };
$('qrDescargar').onclick = async () => {
  if (!(await dibujarQR())) return avisar('Escribe primero el enlace o el texto del QR.', true);
  const a = el('a', { href: $('qrCanvas').toDataURL('image/png'), download: `QR ${($('qrTitulo').value.trim() || 'codigo').replace(/[^\p{L}\p{N} ]/gu, '')}.png` });
  document.body.append(a); a.click(); a.remove();
};

// ------------------------------------------------------------------ Google Drive
const DR = { ruta: null, sel: new Set() };
async function abrirDrive() {
  $('dlgDrive').showModal();
  $('driveLink').focus();
  let raices = [];
  try { raices = (await pedir('/api/drive/raices')).raices; } catch {}
  $('driveRaiz').replaceChildren(...(raices.length ? raices.map(r => el('option', { value: r.ruta, text: `${r.nombre} · ${r.ruta}` })) : [el('option', { value: '', text: 'No encontré Google Drive en esta computadora' })]));
  $('driveAyuda').innerHTML = raices.length ? 'Elige una carpeta, marca las fotos o videos y tráelos. También puedes ponerlos al aire directo.'
    : 'Instala <b>Google Drive para escritorio</b> (drive.google.com → Descargar) y abre sesión: tus carpetas aparecerán aquí. Si ya lo tienes, escribe abajo la ruta de la carpeta.';
  if (raices.length) explorarDrive(DR.ruta && raices.some(r => DR.ruta.startsWith(r.ruta)) ? DR.ruta : raices[0].ruta);
  else { $('driveNav').replaceChildren(); $('driveRejilla').replaceChildren(); }
}
$('driveRaiz').onchange = e => e.target.value && explorarDrive(e.target.value);
$('driveUsarRuta').onclick = async () => {
  const ruta = $('driveRuta').value.trim(); if (!ruta) return;
  try { await postJSON('/api/drive/carpeta', { ruta }); await abrirDrive(); } catch (e) { avisar(e.message, true); }
};
async function explorarDrive(ruta) {
  try {
    const r = await pedir('/api/drive/explorar?ruta=' + encodeURIComponent(ruta));
    DR.ruta = r.ruta; DR.sel.clear();
    $('driveNav').replaceChildren(
      r.padre ? el('button', { type: 'button', class: 'btn mini', text: '↑ Subir', onclick: () => explorarDrive(r.padre) }) : null,
      el('code', { text: r.ruta }),
      ...r.carpetas.map(c => el('button', { type: 'button', class: 'carpeta', text: '📁 ' + c, onclick: () => explorarDrive(r.ruta.replace(/[\\/]$/, '') + (r.ruta.includes('\\') ? '\\' : '/') + c) })));
    const sep = r.ruta.includes('\\') ? '\\' : '/';
    $('driveRejilla').replaceChildren(...(r.archivos.length ? r.archivos.map(a => {
      const ruta2 = r.ruta.replace(/[\\/]$/, '') + sep + a.nombre;
      const src = '/api/drive/archivo?ruta=' + encodeURIComponent(ruta2);
      const item = el('div', { class: 'medio-item', title: a.nombre, onclick: () => { DR.sel.has(ruta2) ? DR.sel.delete(ruta2) : DR.sel.add(ruta2); item.classList.toggle('sel'); marcaDrive(); } },
        a.tipo === 'video' ? el('video', { src: src + '#t=1', muted: true, preload: 'metadata' }) : el('img', { src, loading: 'lazy' }),
        el('span', { class: 'tipo', text: a.tipo === 'video' ? 'VIDEO' : 'IMG' }), el('span', { class: 'nombre', text: a.nombre }),
        el('button', { type: 'button', class: 'btn vivo mini al-aire', text: 'Al aire', onclick: async e => {
          e.stopPropagation();
          try { const x = await postJSON('/api/drive/importar', { rutas: [ruta2] }); D.medios = x.medios; pintarMedios(); if (x.nombres[0]) alAireMedio(x.nombres[0]); } catch (err) { avisar(err.message, true); }
        } }));
      return item;
    }) : [el('p', { class: 'pista', text: r.carpetas.length ? 'Abre una carpeta para ver sus fotos y videos.' : 'Esta carpeta no tiene fotos ni videos.' })]));
    marcaDrive();
  } catch (e) { avisar(e.message, true); }
}
function marcaDrive() { $('driveSel').textContent = DR.sel.size ? `${DR.sel.size} seleccionado${DR.sel.size > 1 ? 's' : ''}` : 'Clic en una foto o video para marcarlo'; $('driveImportar').disabled = !DR.sel.size; }
$('driveImportar').onclick = async () => {
  try { const r = await postJSON('/api/drive/importar', { rutas: [...DR.sel] }); D.medios = r.medios; pintarMedios(); pintarSelectsFondo(); avisar(`Listo: ${r.nombres.length} en Multimedia`); DR.sel.clear(); explorarDrive(DR.ruta); }
  catch (e) { avisar(e.message, true); }
};
$('driveTraer').onclick = async () => {
  const url = $('driveLink').value.trim(); if (!url) return avisar('Pega el link de Google Drive.', true);
  const b = $('driveTraer'); b.disabled = true; b.textContent = 'Descargando…';
  try {
    const r = await postJSON('/api/drive/link', { url });
    D.medios = r.medios; pintarMedios(); pintarSelectsFondo(); $('driveLink').value = '';
    avisar(r.nombres.length > 1 ? `Listo: ${r.nombres.length} archivos en Multimedia` : `Listo: ${r.nombres[0]}`);
    if ($('driveAire').checked && r.nombres[0]) alAireMedio(r.nombres[0]);
  } catch (e) { avisar(e.message, true); }
  finally { b.disabled = false; b.textContent = 'Traer a Multimedia'; }
};
$('driveLink').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('driveTraer').click(); } };

// ------------------------------------------------------------------ al iniciar
(function esperarDatos() {
  if (!D.ajustes || !D.temas.length) return setTimeout(esperarDatos, 150);
  nombrePerfil();
})();

// ------------------------------------------------------------------ actualizaciones (sin volver a instalar)
async function revisarAct(silencioso) {
  $('verActual').textContent = D.version || '';
  if (!silencioso) { $('actEstado').textContent = 'Buscando…'; $('actInstalar').hidden = true; $('actNovedades').hidden = true; }
  try {
    const r = await pedir('/api/actualizar/revisar');
    document.querySelector('#btnActualizar .punto-nuevo').hidden = !r.hay;
    $('btnActualizar').title = r.hay ? `Hay una versión nueva: ${r.nueva}` : 'Buscar actualizaciones';
    if (silencioso) { if (r.hay) avisar(`Hay una versión nueva de J.C. Lyrics (${r.nueva}). Toca ↻ arriba para actualizar.`); return; }
    $('actEstado').textContent = r.hay ? `Hay una versión nueva: ${r.nueva}` : 'Ya tienes la versión más nueva.';
    $('actInstalar').hidden = !r.hay;
    if (r.hay && r.novedades) { $('actNovedades').textContent = r.novedades.replace(/^## /gm, ''); $('actNovedades').hidden = false; }
  } catch (e) { if (!silencioso) $('actEstado').textContent = e.message; }
}
$('btnActualizar').onclick = () => { $('dlgActualizar').showModal(); revisarAct(false); };
$('actBuscar').onclick = () => revisarAct(false);
$('actInstalar').onclick = async () => {
  if (vivo.texto || vivo.anuncio || vivo.diseno) { if (!confirm('Hay algo al aire. Al actualizar, las pantallas se apagan unos segundos. ¿Seguir?')) return; }
  $('actInstalar').disabled = true; $('actEstado').textContent = 'Descargando e instalando…';
  try {
    const r = await postJSON('/api/actualizar/instalar', {});
    if (r.electron) { $('actEstado').textContent = r.mensaje || ''; if (!r.descargando) $('actInstalar').disabled = false; return; }
    if (!r.instalada) { $('actEstado').textContent = 'Ya tienes la versión más nueva.'; return; }
    $('actEstado').textContent = `Listo. Reiniciando con la versión ${r.nueva}…`;
    // esperar a que la app vuelva a responder con la versión nueva y recargar
    const t0 = Date.now();
    const esperar = async () => {
      try { const d = await pedir('/api/inicio'); if (d.version === r.nueva) return location.reload(); } catch {}
      if (Date.now() - t0 < 60000) setTimeout(esperar, 1000);
      else $('actEstado').textContent = 'Se actualizó, pero no volvió a abrir sola. Cierra la app y ábrela otra vez.';
    };
    setTimeout(esperar, 1500);
  } catch (e) { $('actEstado').textContent = e.message; $('actInstalar').disabled = false; }
};
setTimeout(() => revisarAct(true), 5000);

// ------------------------------------------------------------------ pantalla de prueba (dentro del panel)
const PF = { tam: 's' };
function abrirPrueba(ver) {
  const caja = $('pruebaFlotante');
  if (!caja.hidden && !ver) { caja.hidden = true; $('pfMarco').src = 'about:blank'; return; }
  caja.hidden = false;
  $('pfMarco').src = hostAparte('prueba') + '/monitor?mini=1' + (ver ? '&ver=' + encodeURIComponent(ver) : '');
  tamPrueba(PF.tam);
}
function tamPrueba(t) {
  PF.tam = t; const caja = $('pruebaFlotante');
  caja.classList.remove('s', 'm', 'l'); caja.classList.add(t); caja.style.width = ''; caja.style.height = '';
  caja.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('activo', b.dataset.t === t));
}
$('btnPrueba').onclick = () => abrirPrueba();
$('pfCerrar').onclick = () => { $('pruebaFlotante').hidden = true; $('pfMarco').src = 'about:blank'; };
$('pruebaFlotante').querySelectorAll('[data-t]').forEach(b => b.onclick = () => tamPrueba(b.dataset.t));
$('pfVentana').onclick = () => {
  const w = Math.min(1280, screen.availWidth - 80), h = Math.min(800, screen.availHeight - 80);
  window.open(hostAparte('prueba') + '/monitor', 'jc-prueba', `width=${w},height=${h}`);
};
{ // arrastrar la pantalla de prueba por su barra
  let ini = null;
  $('pfCab').addEventListener('pointerdown', e => { if (e.target.closest('button')) return; const r = $('pruebaFlotante').getBoundingClientRect(); ini = { x: e.clientX, y: e.clientY, l: r.left, t: r.top }; $('pfCab').setPointerCapture(e.pointerId); });
  $('pfCab').addEventListener('pointermove', e => {
    if (!ini) return; const c = $('pruebaFlotante');
    c.style.left = Math.max(0, Math.min(innerWidth - 120, ini.l + e.clientX - ini.x)) + 'px'; c.style.top = Math.max(0, Math.min(innerHeight - 40, ini.t + e.clientY - ini.y)) + 'px';
    c.style.right = 'auto'; c.style.bottom = 'auto';
  });
  $('pfCab').addEventListener('pointerup', () => { ini = null; });
}

// ------------------------------------------------------------------ elegir animación o transición viéndola (con vista previa)
const NOMBRE_ANIM = id => (JC.ANIMACIONES.find(a => a.id === id) || {}).nombre || id;
const NOMBRE_TRANS = id => (JC.TRANSICIONES.find(a => a.id === id) || {}).nombre || id;
function elegirVisual(tipo, actual, primera) {
  return new Promise(listo => {
    const tema = temaActivo();
    const est = JC.estiloDe(tema, null, 'cancion');
    const lista = tipo === 'anim' ? JC.ANIMACIONES : JC.TRANSICIONES;
    $('elTitulo').textContent = tipo === 'anim' ? 'Cómo aparecen las letras' : 'Cómo cambia de una diapositiva a otra';
    const timers = [];
    const opcionesT = [...(primera ? [{ id: '', nombre: primera }] : []), ...lista];
    $('elRejilla').replaceChildren(...opcionesT.map(o => {
      const lienzo = el('div'), esc = el('div', { class: 'escenario' }, lienzo);
      let n = 0, timer = null;
      const muestra = i => ({ texto: ['Santo es el *Señor*', 'Digno de *alabar*'][i % 2] });
      const pintar = (animar) => {
        const e2 = { ...est, animacion: tipo === 'anim' ? (o.id || est.animacion) : est.animacion };
        const caja = JC.cajaTexto(muestra(n), e2);
        JC.ponerZona(caja, JC.zona('centro', {}), 1080);
        if (tipo === 'trans' && animar) { [...lienzo.children].forEach(v => JC.salir(v, o.id || est.transicion)); lienzo.appendChild(caja); }
        else lienzo.replaceChildren(caja);
        JC.ajustar(caja, 150);
        if (animar) { if (tipo === 'anim') JC.animar(caja.querySelector('.jc-t'), e2.animacion, 'normal', .05); else JC.entrar(caja, o.id || est.transicion); }
      };
      const tile = el('button', { type: 'button', class: 'tile-elegir' + ((o.id || '') === (actual || '') ? ' sel' : ''), title: o.nombre,
        onclick: () => { cerrar(); listo(o.id); } }, esc, el('b', { text: o.nombre }));
      tile.addEventListener('mouseenter', () => { clearInterval(timer); pintar(true); timer = setInterval(() => { n++; pintar(true); }, tipo === 'anim' ? 2600 : 1700); timers.push(timer); });
      tile.addEventListener('mouseleave', () => clearInterval(timer));
      requestAnimationFrame(() => { lienzo.style.transform = `scale(${esc.clientWidth / 1920})`; pintar(false); });
      return tile;
    }));
    lienzoFondo();
    function lienzoFondo() { document.querySelectorAll('#elRejilla .escenario').forEach(e => { e.style.background = `radial-gradient(ellipse at 50% 40%, ${JC.mezcla(tema.colorFondo || '#111', tema.colorRef || '#888', .25)}, ${tema.colorFondo || '#0c1016'})`; }); }
    const cerrar = () => { timers.forEach(clearInterval); if ($('dlgElegir').open) $('dlgElegir').close('x'); };
    $('dlgElegir').addEventListener('close', function f() { $('dlgElegir').removeEventListener('close', f); timers.forEach(clearInterval); if ($('dlgElegir').returnValue !== 'x') listo(null); }, { once: true });
    $('dlgElegir').returnValue = '';
    $('dlgElegir').showModal();
  });
}
// Estilo rápido (manda sobre todo lo que sale al aire)
function pintarEstiloRapido() {
  const fz = (vivo && vivo.forzar) || {};
  $('erAnim').textContent = fz.animacion ? NOMBRE_ANIM(fz.animacion) : 'Como el tema o la canción';
  $('erTrans').textContent = fz.transicion ? NOMBRE_TRANS(fz.transicion) : 'Como el tema';
  $('erAnim').classList.toggle('forzado', !!fz.animacion); $('erTrans').classList.toggle('forzado', !!fz.transicion);
  const tema = vivo.tema || {};
  $('erTema').textContent = (tema.nombre || 'Tema') + ' · Editar';
  const f = vivo.fondo, nf = f ? (f.tipo === 'estudio' ? 'Estudio: ' + (f.nombre || '') : f.tipo === 'anim' ? ((JC.FONDOS_ANIM.find(x => x.id === f.src) || {}).nombre || f.src) : decodeURIComponent(String(f.src).split('/').pop())) : (tema.fondo ? (tema.fondo.startsWith('anim:') ? ((JC.FONDOS_ANIM.find(x => x.id === tema.fondo.slice(5)) || {}).nombre || '') : tema.fondo) + ' (del tema)' : 'Color del tema');
  $('erFondo').textContent = (vivo.sinFondo ? 'Oculto · ' : '') + nf + ' · Cambiar';
  if (vivo.fondoCanciones) $('erFondo').textContent += ' (canciones: ' + nombreMedioCorto(vivo.fondoCanciones) + ')';
  for (const k in velLocal) if (fz[k] === velLocal[k]) delete velLocal[k];
  for (const [id, k] of VEL_CTL) if (document.activeElement !== $(id) && !velEnvio[k] && !(k in velLocal)) ponerVel(id, k, fz[k] ?? 1);
}
$('erAnim').onclick = async () => { const fz = vivo.forzar || {}; const r = await elegirVisual('anim', fz.animacion, 'Como el tema o la canción'); if (r === null) return; await enviar({ forzar: { ...fz, animacion: r } }); avisar(r ? 'Letras: ' + NOMBRE_ANIM(r) : 'Letras como el tema'); };
$('erTrans').onclick = async () => { const fz = vivo.forzar || {}; const r = await elegirVisual('trans', fz.transicion, 'Como el tema'); if (r === null) return; await enviar({ forzar: { ...fz, transicion: r } }); avisar(r ? 'Transición: ' + NOMBRE_TRANS(r) : 'Transición como el tema'); };
// Velocidad del fondo, de las letras y de las transiciones (pasos de la barrita)
const VEL_PASOS = [[0, 'Quieto'], [.5, 'Muy lenta'], [.75, 'Lenta'], [1, 'Normal'], [1.5, 'Rápida'], [2, 'Muy rápida']];
const VEL_CTL = [['erVelFondo', 'velFondo'], ['erVelLetras', 'velLetras'], ['erVelTrans', 'velTrans']];
const velEnvio = {}, velLocal = {}; // velLocal: lo que se movió y aún no confirma el servidor
function pasoDeVel(v) { let m = 3, d = 9; VEL_PASOS.forEach(([x], i) => { if (Math.abs(x - v) < d) { d = Math.abs(x - v); m = i; } }); return m; }
function ponerVel(id, k, v) { const i = pasoDeVel(Number(v)); $(id).value = Math.max(Number($(id).min), i); etiquetaVel(id); }
function etiquetaVel(id) { const [v, n] = VEL_PASOS[Number($(id).value)] || VEL_PASOS[3]; const b = $(id + 'N'); b.textContent = n; b.classList.toggle('distinta', v !== 1); }
for (const [id, k] of VEL_CTL) {
  $(id).addEventListener('input', () => {
    etiquetaVel(id);
    clearTimeout(velEnvio[k]);
    velEnvio[k] = setTimeout(async () => { velLocal[k] = VEL_PASOS[Number($(id).value)][0]; await enviar({ forzar: { ...(vivo.forzar || {}), ...velLocal } }); velEnvio[k] = 0; }, 160);
  });
}
$('erTema').onclick = () => { abrirGaleria(vivo.tema && vivo.tema.id); };
$('erFondo').onclick = () => {
  const b = document.querySelector('#pestanas [data-p=medios]'); if (b) b.click();
  const pr = document.querySelector('.principal'); if (pr && pr.classList.contains('cajon-plegado')) $('cajonPlegar').click();
  setTimeout(() => { const r = $('rejillaAnim'); if (r && r.previousElementSibling) r.previousElementSibling.previousElementSibling.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 150);
};
$('erVelNormal').onclick = async () => { for (const k in velLocal) delete velLocal[k]; await enviar({ forzar: { ...(vivo.forzar || {}), velFondo: 1, velLetras: 1, velTrans: 1 } }); VEL_CTL.forEach(([id]) => { $(id).value = 3; etiquetaVel(id); }); avisar('Velocidad normal'); };
// Solo se vuelve a pintar si algo cambió (antes se repintaba cada 0.8 s aunque no hubiera cambios)
let claveER = '';
setInterval(() => {
  if (document.hidden || !vivo) return;
  const c = JSON.stringify([vivo.forzar, vivo.tema && vivo.tema.id, vivo.tema && vivo.tema.nombre, vivo.fondo, vivo.sinFondo, vivo.fondoCanciones, Object.keys(velLocal), Object.values(velEnvio)]);
  if (c === claveER) return; claveER = c; pintarEstiloRapido();
}, 800);
// Botón «Ver opciones» junto a los selectores de animación y transición (canción y temas)
function botonVisual(sel, tipo) {
  if (!sel || sel.dataset.visual) return;
  sel.dataset.visual = 1;
  const b = el('button', { type: 'button', class: 'btn mini ver-opc', text: '▶ Ver', title: 'Ver cómo se mueve cada opción',
    onclick: async () => { const r = await elegirVisual(tipo, sel.value, sel.options[0] && sel.options[0].value === '' ? sel.options[0].textContent : null); if (r === null) return; sel.value = r; sel.dispatchEvent(new Event('change', { bubbles: true })); } });
  if (sel.parentElement && sel.parentElement.classList.contains('sel-ver')) sel.insertAdjacentElement('afterend', b);
  else { const w = el('div', { class: 'sel-ver' }); sel.replaceWith(w); w.append(sel, b); }
}
botonVisual($('eAnimacion'), 'anim'); botonVisual($('eTransicion'), 'trans');

// ------------------------------------------------------------------ cinta de avisos
$('btnCintaVivo').onclick = () => { const t = $('cintaTexto').value.trim(); if (!t) return avisar('Escribe el aviso de la cinta.', true); enviar({ cinta: { texto: t, velocidad: Number($('cintaVel').value) } }); avisar('Cinta al aire'); };
$('btnCintaQuitar').onclick = () => { enviar({ cinta: null }); avisar('Cinta quitada'); };

// ------------------------------------------------------------------ buscar todo (Ctrl + K)
const BR = { res: [], sel: 0 };
function abrirBuscar() { $('dlgBuscar').showModal(); $('brTexto').value = ''; $('brTexto').focus(); buscarTodo(); }
$('btnBuscarTodo').onclick = abrirBuscar;
function buscarTodo() {
  const q = $('brTexto').value.trim(), n = normal(q);
  const res = [];
  if (q) {
    const c = leerCita(q);
    if (c && c.libro && c.cap != null && D.biblias.length) res.push({ tipo: 'Biblia', t: `${libros()[c.libro - 1]} ${c.cap}${c.v1 ? ':' + c.v1 : ''}${c.v2 ? '-' + c.v2 : ''}`, sub: $('selVersion').value, cita: true });
    for (const s of D.canciones) {
      const enTitulo = normal(s.titulo).includes(n), enLetra = !enTitulo && normal(s.letra || '').includes(n);
      if (enTitulo || enLetra) res.push({ tipo: 'Canción', t: s.titulo, sub: enLetra ? '…' + sinAst((s.letra || '').split('\n').find(l => normal(l).includes(n)) || '') : (s.autor || ''), cancion: s, peso: enTitulo ? 0 : 1 });
    }
    for (const m of D.medios) if (normal(m.titulo || m.nombre).includes(n)) res.push({ tipo: m.tipo === 'youtube' ? 'YouTube' : m.tipo === 'video' ? 'Video' : 'Imagen', t: m.titulo || m.nombre, medio: m });
    for (const d of D.disenos || []) if (normal(d.titulo).includes(n)) res.push({ tipo: 'Diseño', t: d.titulo, diseno: d });
    for (const t of D.temas) if (normal(t.nombre).includes(n)) res.push({ tipo: 'Tema', t: t.nombre, sub: t.categoria, tema: t });
  } else for (const s of D.canciones.slice(0, 8)) res.push({ tipo: 'Canción', t: s.titulo, sub: s.autor || '', cancion: s });
  res.sort((a, b) => (a.peso || 0) - (b.peso || 0));
  BR.res = res.slice(0, 40); BR.sel = 0;
  pintarBuscar();
}
function pintarBuscar() {
  $('brLista').replaceChildren(...(BR.res.length ? BR.res.map((r, i) => el('li', { class: i === BR.sel ? 'sel' : '', onclick: e => usarResultado(r, e.shiftKey) },
    el('div', { class: 'tipo-r', text: r.tipo }), el('div', { class: 't', text: r.t }), r.sub ? el('div', { class: 'sub', text: r.sub }) : null))
    : [el('li', { class: 'vacia', text: 'No encontré nada con eso.' })]));
  const s = $('brLista').children[BR.sel]; if (s) s.scrollIntoView({ block: 'nearest' });
}
async function usarResultado(r, alAireYa) {
  $('dlgBuscar').close();
  const pestana = p => document.querySelector(`#pestanas button[data-p="${p}"]`).click();
  if (r.cita) { pestana('biblia'); ponerCita(r.t); if (alAireYa) alAireCita(); else abrirLoEscrito(true); }
  else if (r.cancion) { pestana('canciones'); const p = presCancion(r.cancion); abrirPres(p); if (alAireYa) alAire(p, 0); }
  else if (r.medio) { pestana('medios'); if (alAireYa) alAireMedio(r.medio.nombre); else { const d = diapoMedio(r.medio.nombre); if (d) abrirPres({ tipo: 'anuncios', titulo: r.t, medios: [r.medio.nombre], diapos: [d] }); } }
  else if (r.diseno) { pestana('disenos'); const p = presDiseno(r.diseno); abrirPres(p); if (alAireYa) alAire(p, 0); }
  else if (r.tema) abrirGaleria(r.tema.id);
}
$('brTexto').addEventListener('input', buscarTodo);
$('brTexto').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); BR.sel = Math.max(0, Math.min(BR.res.length - 1, BR.sel + (e.key === 'ArrowDown' ? 1 : -1))); pintarBuscar(); }
  else if (e.key === 'Enter') { e.preventDefault(); const r = BR.res[BR.sel]; if (r) usarResultado(r, e.shiftKey); }
});
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); abrirBuscar(); }
  else if ((e.ctrlKey || e.metaKey) && /^[1-6]$/.test(e.key)) { e.preventDefault(); const b = document.querySelectorAll('#pestanas button')[Number(e.key) - 1]; if (b) b.click(); }
}, true);

// Velocidad también a la mano en la galería de temas (es la misma de ✨ Estilo)
[['galVelLetras', 'velLetras', false], ['galVelFondo', 'velFondo', true], ['galVelTrans', 'velTrans', false]].forEach(([id, k, quieto]) => {
  const sel = $(id);
  sel.replaceChildren(...VEL_PASOS.filter(([v]) => quieto || v > 0).map(([v, n]) => new Option(n, String(v))));
  sel.onchange = async () => { velLocal[k] = Number(sel.value); await enviar({ forzar: { ...(vivo.forzar || {}), ...velLocal } }); avisar('Velocidad: ' + sel.selectedOptions[0].text); };
  setInterval(() => { if (document.activeElement !== sel && $('dlgGaleria').open) { const v = (vivo.forzar || {})[k] ?? 1; sel.value = String(VEL_PASOS[pasoDeVel(Number(v))][0]); } }, 800);
});

// Los botones «En uso / En canciones / En la Biblia» se actualizan solos cuando cambia el estado
function botonesGaleria() {
  const t = D.temas.find(x => x.id === G.sel); if (!t) return;
  const uso = vivo.tema && vivo.tema.id, usoB = vivo.temaBiblia && vivo.temaBiblia.id, usoC = vivo.temaCanciones && vivo.temaCanciones.id;
  $('galUsar').textContent = t.id === uso ? '✓ En uso' : 'Usar para todo';
  $('galUsarBiblia').textContent = t.id === usoB ? '✓ En la Biblia (quitar)' : 'Usar solo en la Biblia';
  $('galUsarCanciones').textContent = t.id === usoC ? '✓ En canciones (quitar)' : 'Usar solo en canciones';
}
window.alCambiarVivoGaleria = () => { if ($('dlgGaleria').open && !G.editando) { botonesGaleria(); marcarTarjetas(); } };
