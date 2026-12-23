'use strict';
// ------------------------------------------------------------------ Diseños: diapositivas por capas (estilo Canva)
// Usa lo que define panel.js: $, el, D, pedir, postJSON, avisar, abrirPres, pres, enviar, vivo
const ED = { d: null, pag: 0, sel: null, hist: [], fut: [], copia: null, escala: 1, sucio: false };
const nuevoId = () => Math.random().toString(36).slice(2, 10);
const clonar = o => JSON.parse(JSON.stringify(o));

const PLANTILLAS = {
  blanco: () => ({ fondo: { tipo: 'tema' }, elementos: [] }),
  titulo: () => ({ fondo: { tipo: 'tema' }, elementos: [
    { id: nuevoId(), tipo: 'texto', nombre: 'Título', texto: 'Título grande', x: 10, y: 30, w: 80, h: 22, fuente: 'Josefin Sans', tamano: 150, peso: 700, color: '#ffffff', alineacion: 'centro', mayusculas: true, efecto: 'sombra', animacion: 'video' },
    { id: nuevoId(), tipo: 'forma', nombre: 'Línea', figura: 'linea', x: 42, y: 55, w: 16, h: 2, relleno: '#d6b26a', grosor: 6, animacion: 'zoom', retraso: .6 },
    { id: nuevoId(), tipo: 'texto', nombre: 'Subtítulo', texto: 'Escribe aquí el subtítulo', x: 15, y: 60, w: 70, h: 12, fuente: 'Montserrat', tamano: 56, peso: 500, color: '#e9e2d0', alineacion: 'centro', efecto: 'sombra', animacion: 'subir', retraso: .9 }] }),
  anuncio: () => ({ fondo: { tipo: 'color', valor: '#13171b' }, elementos: [
    { id: nuevoId(), tipo: 'forma', nombre: 'Marco de la foto', figura: 'rect', x: 5, y: 10, w: 45, h: 80, relleno: '#2a3038', radio: 28, animacion: 'fundido' },
    { id: nuevoId(), tipo: 'texto', nombre: 'Título', texto: 'Retiro de jóvenes', x: 55, y: 18, w: 40, h: 26, fuente: 'Archivo Black', tamano: 110, peso: 400, color: '#ffffff', alineacion: 'izquierda', efecto: 'ninguno', animacion: 'palabras' },
    { id: nuevoId(), tipo: 'texto', nombre: 'Detalles', texto: 'Sábado 14 · 8:00 a. m.\nInscríbete con tu líder', x: 55, y: 50, w: 40, h: 22, fuente: 'Montserrat', tamano: 52, peso: 500, color: '#d6b26a', alineacion: 'izquierda', efecto: 'ninguno', animacion: 'subir', retraso: .8 }] }),
  bienvenida: () => ({ fondo: { tipo: 'anim', valor: 'nubes', color: '#2b2d30', acento: '#8c8f94' }, elementos: [
    ...(vivo.logoCfg && vivo.logoCfg.nombre ? [{ id: nuevoId(), tipo: 'imagen', nombre: 'Logo', src: '/logos/' + encodeURIComponent(vivo.logoCfg.nombre), x: 41, y: 12, w: 18, h: 34, ajuste: 'contain', animacion: 'zoom' }] : []),
    { id: nuevoId(), tipo: 'texto', nombre: 'Bienvenida', texto: 'Bienvenidos a *casa*', x: 10, y: 52, w: 80, h: 22, fuente: 'Josefin Sans', tamano: 130, peso: 700, color: '#ffffff', mayusculas: true, alineacion: 'centro', efecto: 'sombra', animacion: 'video', retraso: .5 }] }),
};

function presDiseno(d) {
  return { tipo: 'diseno', titulo: d.titulo, id: d.id, diapos: (d.paginas || []).map((pg, i) => ({ etiqueta: `Página ${i + 1}`, pagina: pg })) };
}

// Miniatura de una página (lienzo 1920×1080 escalado al ancho de su contenedor)
function miniatura(pagina, ancho) {
  const caja = el('div', { class: 'mini-pag' });
  const lienzo = el('div', { class: 'mini-lienzo' });
  const tema = (vivo && vivo.tema) || D.temas.find(t => t.id === D.ajustes.tema) || {};
  lienzo.style.background = tema.colorFondo || '#000';
  caja.append(lienzo);
  const parar = JC.pagina(lienzo, pagina, { animar: false, colorFondo: tema.colorFondo, acento: tema.colorRef, ancho: 480, alto: 270 });
  const escalar = () => { const w = ancho || caja.clientWidth; if (w) lienzo.style.transform = `scale(${w / 1920})`; };
  requestAnimationFrame(escalar);
  if (!ancho && window.ResizeObserver) new ResizeObserver(escalar).observe(caja);
  caja._parar = parar;
  return caja;
}

// ------------------------------------------------------------------ lista de diseños (pestaña)
function pintarDisenos() {
  const ul = $('listaDisenos');
  if (!ul) return;
  ul.innerHTML = '';
  if (!(D.disenos || []).length) ul.append(el('li', { class: 'vacia', text: 'Todavía no hay diseños. Crea uno con una plantilla.' }));
  for (const d of D.disenos || []) {
    const li = el('li', { class: 'item-diseno' + (pres && pres.tipo === 'diseno' && pres.id === d.id ? ' sel' : ''),
      onclick: () => { abrirPres(presDiseno(d)); pintarDisenos(); }, ondblclick: () => abrirEditor(d) },
      miniatura(d.paginas[0], 96),
      el('div', {}, el('div', { class: 't', text: d.titulo }), el('div', { class: 'sub', text: `${d.paginas.length} página${d.paginas.length > 1 ? 's' : ''} · doble clic para editar` })));
    if (typeof arrastrable === 'function') arrastrable(li, () => ({ tipo: 'diseno', id: d.id, titulo: d.titulo }), { opciones: () => [['✎', 'Editar diseño', () => abrirEditor(d)]] });
    ul.append(li);
  }
}

// ------------------------------------------------------------------ editor
function abrirEditor(d, plantilla) {
  ED.d = d ? clonar(d) : { titulo: 'Diseño nuevo', paginas: [(PLANTILLAS[plantilla] || PLANTILLAS.blanco)()] };
  ED.pag = 0; ED.sel = null; ED.hist = []; ED.fut = []; ED.sucio = !d;
  $('edTitulo').value = ED.d.titulo;
  $('dlgDiseno').showModal();
  pintarEditor();
}
const pagina = () => ED.d.paginas[ED.pag];
const elSel = () => pagina().elementos.find(e => e.id === ED.sel) || null;
function guardarHist() { ED.hist.push(JSON.stringify(ED.d)); if (ED.hist.length > 80) ED.hist.shift(); ED.fut = []; ED.sucio = true; }
function deshacer() { if (!ED.hist.length) return; ED.fut.push(JSON.stringify(ED.d)); ED.d = JSON.parse(ED.hist.pop()); ED.pag = Math.min(ED.pag, ED.d.paginas.length - 1); pintarEditor(); }
function rehacer() { if (!ED.fut.length) return; ED.hist.push(JSON.stringify(ED.d)); ED.d = JSON.parse(ED.fut.pop()); pintarEditor(); }

function pintarEditor() {
  pintarPaginas(); pintarLienzo(); pintarCapas(); pintarPropiedades();
  $('edDeshacer').disabled = !ED.hist.length; $('edRehacer').disabled = !ED.fut.length;
}

function pintarPaginas() {
  const ul = $('edPaginas'); ul.innerHTML = '';
  ED.d.paginas.forEach((pg, i) => ul.append(el('li', { class: i === ED.pag ? 'sel' : '', onclick: () => { ED.pag = i; ED.sel = null; pintarEditor(); } },
    el('span', { class: 'n', text: i + 1 }), miniatura(pg, 150))));
}

function pintarLienzo() {
  const esc = $('edEscenario');
  const lienzo = $('edLienzo');
  if (lienzo._parar) lienzo._parar();
  const tema = (vivo && vivo.tema) || {};
  lienzo.style.background = tema.colorFondo || '#000';
  lienzo._parar = JC.pagina(lienzo, pagina(), { animar: false, colorFondo: tema.colorFondo, acento: tema.colorRef, ancho: 960, alto: 540 });
  // fondo del tema (imagen) como referencia
  if ((pagina().fondo || {}).tipo === 'tema' && tema.fondo && !tema.fondo.startsWith('anim:')) {
    lienzo.insertBefore(el('img', { src: '/medios/' + encodeURIComponent(tema.fondo), style: 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.9' }), lienzo.firstChild);
  }
  lienzo.querySelectorAll('.jc-el').forEach(n => {
    const e = pagina().elementos.find(x => x.id === n.dataset.id);
    n.style.cursor = e && e.bloqueado ? 'default' : 'move';
    n.addEventListener('pointerdown', ev => iniciarArrastre(ev, e.id, 'mover'));
    n.addEventListener('dblclick', () => { const t = $('pTexto'); if (t) { t.focus(); t.select(); } });
  });
  escalarLienzo();
  pintarSeleccion();
  void esc;
}
function escalarLienzo() {
  const esc = $('edEscenario');
  const w = esc.clientWidth, h = esc.clientHeight;
  const s = Math.min(w / 1920, h / 1080) || .4;
  ED.escala = s;
  const lienzo = $('edLienzo');
  lienzo.style.transform = `translate(${(w - 1920 * s) / 2}px, ${(h - 1080 * s) / 2}px) scale(${s})`;
  pintarSeleccion();
}
function pintarSeleccion() {
  const capa = $('edSeleccion'); capa.innerHTML = '';
  const e = elSel(); if (!e) return;
  const esc = $('edEscenario'), s = ED.escala;
  const ox = (esc.clientWidth - 1920 * s) / 2, oy = (esc.clientHeight - 1080 * s) / 2;
  const caja = el('div', { class: 'sel-caja' + (e.bloqueado ? ' bloqueado' : '') });
  Object.assign(caja.style, { left: ox + e.x / 100 * 1920 * s + 'px', top: oy + e.y / 100 * 1080 * s + 'px', width: e.w / 100 * 1920 * s + 'px', height: e.h / 100 * 1080 * s + 'px', transform: e.rot ? `rotate(${e.rot}deg)` : '' });
  if (!e.bloqueado) for (const h of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']) {
    const m = el('span', { class: 'asa ' + h });
    m.addEventListener('pointerdown', ev => iniciarArrastre(ev, e.id, h));
    caja.append(m);
  }
  capa.append(caja);
}

let arr = null;
function iniciarArrastre(ev, id, modo) {
  ev.preventDefault(); ev.stopPropagation();
  ED.sel = id;
  const e = elSel();
  pintarCapas(); pintarPropiedades(); pintarSeleccion();
  if (!e || e.bloqueado) return;
  arr = { modo, x0: ev.clientX, y0: ev.clientY, orig: { x: e.x, y: e.y, w: e.w, h: e.h }, movido: false };
  addEventListener('pointermove', moverArrastre); addEventListener('pointerup', finArrastre, { once: true });
}
function moverArrastre(ev) {
  if (!arr) return;
  const e = elSel(); if (!e) return;
  const dx = (ev.clientX - arr.x0) / (1920 * ED.escala) * 100, dy = (ev.clientY - arr.y0) / (1080 * ED.escala) * 100;
  if (!arr.movido && Math.abs(dx) + Math.abs(dy) < .3) return;
  if (!arr.movido) { guardarHist(); arr.movido = true; }
  const o = arr.orig, m = arr.modo;
  const guias = [];
  if (m === 'mover') {
    let x = o.x + dx, y = o.y + dy;
    // imán al centro y a los bordes
    const iman = (v, w, objetivo, eje) => { for (const [t, pos] of [[objetivo, 'c'], [0, 'i'], [100, 'f']]) {
      const cand = pos === 'c' ? t - w / 2 : pos === 'i' ? t : t - w;
      if (Math.abs(v - cand) < .9) { guias.push([eje, pos === 'c' ? t : pos === 'i' ? 0 : 100]); return cand; } } return v; };
    if (!ev.shiftKey) { x = iman(x, o.w, 50, 'x'); y = iman(y, o.h, 50, 'y'); }
    e.x = +x.toFixed(2); e.y = +y.toFixed(2);
  } else {
    let { x, y, w, h } = o;
    if (m.includes('e')) w = Math.max(1, o.w + dx);
    if (m.includes('s')) h = Math.max(1, o.h + dy);
    if (m.includes('w')) { w = Math.max(1, o.w - dx); x = o.x + o.w - w; }
    if (m.includes('n')) { h = Math.max(1, o.h - dy); y = o.y + o.h - h; }
    if (ev.shiftKey && m.length === 2 && e.tipo === 'imagen') { const r = o.h / o.w; h = w * r * 1920 / 1080 / (1920 / 1080); if (m.includes('n')) y = o.y + o.h - h; }
    Object.assign(e, { x: +x.toFixed(2), y: +y.toFixed(2), w: +w.toFixed(2), h: +h.toFixed(2) });
  }
  const nodo = $('edLienzo').querySelector(`.jc-el[data-id="${e.id}"]`);
  if (nodo) Object.assign(nodo.style, { left: e.x + '%', top: e.y + '%', width: e.w + '%', height: e.h + '%' });
  pintarSeleccion();
  const g = $('edGuias'); g.innerHTML = '';
  const esc = $('edEscenario'), s = ED.escala, ox = (esc.clientWidth - 1920 * s) / 2, oy = (esc.clientHeight - 1080 * s) / 2;
  for (const [eje, v] of guias) g.append(el('div', { class: 'guia ' + eje, style: eje === 'x' ? `left:${ox + v / 100 * 1920 * s}px;top:${oy}px;height:${1080 * s}px` : `top:${oy + v / 100 * 1080 * s}px;left:${ox}px;width:${1920 * s}px` }));
}
function finArrastre() {
  removeEventListener('pointermove', moverArrastre);
  $('edGuias').innerHTML = '';
  if (arr && arr.movido) { pintarPropiedades(); pintarPaginas(); }
  arr = null;
}

// ------------------------------------------------------------------ capas
function pintarCapas() {
  const ul = $('edCapas'); ul.innerHTML = '';
  const els = pagina().elementos;
  if (!els.length) ul.append(el('li', { class: 'vacia', text: 'Agrega texto, imágenes o formas con los botones de arriba.' }));
  [...els].reverse().forEach(e => {
    const i = els.indexOf(e);
    const ico = { texto: 'T', imagen: '▣', forma: e.figura === 'elipse' ? '●' : e.figura === 'linea' ? '—' : '■' }[e.tipo];
    ul.append(el('li', { class: e.id === ED.sel ? 'sel' : '', onclick: () => { ED.sel = e.id; pintarCapas(); pintarPropiedades(); pintarSeleccion(); } },
      el('span', { class: 'ico', text: ico }),
      el('span', { class: 'n', text: e.nombre || (e.tipo === 'texto' ? JC.sinMarcas(e.texto).split('\n')[0] : e.tipo) }),
      el('button', { type: 'button', class: 'mini-btn', title: 'Subir', text: '↑', onclick: ev => { ev.stopPropagation(); mover(i, 1); } }),
      el('button', { type: 'button', class: 'mini-btn', title: 'Bajar', text: '↓', onclick: ev => { ev.stopPropagation(); mover(i, -1); } }),
      el('button', { type: 'button', class: 'mini-btn' + (e.visible === false ? ' off' : ''), title: 'Mostrar u ocultar', text: e.visible === false ? '◌' : '👁', onclick: ev => { ev.stopPropagation(); guardarHist(); e.visible = e.visible === false; pintarEditor(); } }),
      el('button', { type: 'button', class: 'mini-btn' + (e.bloqueado ? ' on' : ''), title: 'Bloquear', text: e.bloqueado ? '🔒' : '🔓', onclick: ev => { ev.stopPropagation(); guardarHist(); e.bloqueado = !e.bloqueado; pintarEditor(); } })));
  });
}
function mover(i, dir) {
  const els = pagina().elementos, j = i + dir;
  if (j < 0 || j >= els.length) return;
  guardarHist(); [els[i], els[j]] = [els[j], els[i]]; pintarEditor();
}

// ------------------------------------------------------------------ propiedades
function campo(etiqueta, control) { return el('label', { class: 'prop' }, el('span', { text: etiqueta }), control); }
function entrada(e, k, tipo = 'number', extra = {}) {
  const i = el('input', { type: tipo, value: e[k] ?? (tipo === 'color' ? ({ color: '#ffffff', relleno: '#d6b26a', borde: '#ffffff', valor: '#13171b' }[k] || '#d6b26a') : ''), ...extra });
  i.addEventListener('focus', () => guardarHist(), { once: true });
  i.addEventListener('input', () => { e[k] = tipo === 'number' || tipo === 'range' ? Number(i.value) : i.value; refrescar(k); });
  return i;
}
function selector(e, k, opciones, alCambiar) {
  const s = el('select', {}, ...opciones.map(([v, n]) => el('option', { value: v, text: n })));
  s.value = e[k] ?? opciones[0][0];
  s.onchange = () => { guardarHist(); e[k] = s.value; refrescar(k); if (alCambiar) alCambiar(); };
  return s;
}
function casilla(e, k, texto) {
  const c = el('input', { type: 'checkbox' }); c.checked = !!e[k];
  c.onchange = () => { guardarHist(); e[k] = c.checked; refrescar(k); };
  return el('label', { class: 'chk' }, c, texto);
}
let refrescarT = null;
function refrescar() { clearTimeout(refrescarT); refrescarT = setTimeout(() => { pintarLienzo(); pintarCapas(); pintarPaginas(); }, 60); }
const opcionesFuentes = () => [...JC.FUENTES.map(f => [f.nombre, f.nombre + (f.grupo === 'Con internet' ? ' (internet)' : '')]), ...(D.fuentesPropias || []).map(f => [f.nombre, f.nombre + ' (subida)'])];

function pintarPropiedades() {
  const cont = $('edProps'); cont.innerHTML = '';
  const e = elSel();
  if (!e) {
    const f = pagina().fondo || (pagina().fondo = { tipo: 'tema' });
    cont.append(el('h4', { text: 'Fondo de esta página' }),
      campo('Tipo', selector(f, 'tipo', [['tema', 'El del tema'], ['color', 'Color'], ['medio', 'Imagen o video'], ['anim', 'Animado']], pintarPropiedades)));
    if (f.tipo === 'color') cont.append(campo('Color', entrada(f, 'valor', 'color')));
    if (f.tipo === 'medio') cont.append(campo('Archivo', selector(f, 'valor', D.medios.filter(m => m.tipo !== 'youtube').map(m => [m.nombre, m.nombre]))));
    if (f.tipo === 'anim') {
      if (!f.valor) f.valor = 'nubes';
      cont.append(campo('Animación', selector(f, 'valor', JC.FONDOS_ANIM.map(a => [a.id, a.nombre]))), el('div', { class: 'dos' }, campo('Color base', entrada(f, 'color', 'color')), campo('Color de luz', entrada(f, 'acento', 'color'))));
    }
    cont.append(el('p', { class: 'pista', text: 'Clic en un elemento para cambiarlo. Arrástralo para moverlo y usa los cuadritos de las esquinas para cambiar el tamaño. Shift desactiva el imán.' }));
    return;
  }
  cont.append(el('h4', { text: { texto: 'Texto', imagen: 'Imagen', forma: 'Forma' }[e.tipo] }));
  if (e.tipo === 'texto') {
    const ta = el('textarea', { id: 'pTexto', rows: 3 }); ta.value = e.texto || '';
    ta.addEventListener('focus', () => guardarHist(), { once: true });
    ta.oninput = () => { e.texto = ta.value; refrescar(); };
    cont.append(campo('Texto (usa *asteriscos* para resaltar)', ta),
      el('div', { class: 'dos' }, campo('Letra', selector(e, 'fuente', opcionesFuentes())), campo('Letra resaltada', selector(e, 'fuenteAcento', [['', 'La misma'], ...opcionesFuentes()]))),
      el('div', { class: 'tres' }, campo('Tamaño', entrada(e, 'tamano', 'number', { min: 10, max: 400 })), campo('Color', entrada(e, 'color', 'color')), campo('Resaltado', entrada(e, 'acento', 'color'))),
      el('div', { class: 'tres' }, campo('Grosor', selector(e, 'peso', [['400', 'Normal'], ['600', 'Semi'], ['700', 'Negrita'], ['900', 'Extra']])),
        campo('Alinear', selector(e, 'alineacion', [['centro', 'Centro'], ['izquierda', 'Izquierda'], ['derecha', 'Derecha']])),
        campo('Efecto', selector(e, 'efecto', JC.EFECTOS.map(x => [x.id, x.nombre])))),
      el('div', { class: 'dos' }, casilla(e, 'mayusculas', 'MAYÚSCULAS'), campo('Interlineado', entrada(e, 'interlineado', 'number', { step: .05, min: .6, max: 3 }))),
      campo('Animación', selector(e, 'animacion', JC.ANIMACIONES.map(x => [x.id, x.nombre]))));
  } else if (e.tipo === 'imagen') {
    const opciones = [...D.medios.filter(m => m.tipo !== 'youtube').map(m => [m.src, m.nombre]), ...(D.logos || []).map(l => [l.src, 'Logo: ' + l.nombre])];
    cont.append(campo('Imagen', selector(e, 'src', opciones)),
      el('div', { class: 'dos' }, campo('Ajuste', selector(e, 'ajuste', [['cover', 'Llenar (recorta)'], ['contain', 'Completa']])), campo('Esquinas', entrada(e, 'radio', 'number', { min: 0, max: 400 }))),
      casilla(e, 'sombra', 'Sombra'),
      campo('Animación', selector(e, 'animacion', JC.ENTRADAS.map(x => [x.id, x.nombre]))));
  } else {
    cont.append(campo('Figura', selector(e, 'figura', [['rect', 'Rectángulo'], ['elipse', 'Círculo / óvalo'], ['linea', 'Línea']])),
      el('div', { class: 'tres' }, campo('Relleno', entrada(e, 'relleno', 'color')), campo('Borde', entrada(e, 'borde', 'color')), campo('Grosor', entrada(e, 'grosor', 'number', { min: 0, max: 80 }))),
      campo('Esquinas', entrada(e, 'radio', 'number', { min: 0, max: 400 })),
      campo('Animación', selector(e, 'animacion', JC.ENTRADAS.map(x => [x.id, x.nombre]))));
  }
  cont.append(el('div', { class: 'tres' }, campo('Retraso (s)', entrada(e, 'retraso', 'number', { step: .1, min: 0, max: 20 })),
    campo('Velocidad', selector(e, 'velocidad', [['normal', 'Normal'], ['lenta', 'Lenta'], ['rapida', 'Rápida']])),
    campo('Opacidad', entrada(e, 'opacidad', 'range', { min: 0, max: 1, step: .05 }))));
  if (e.opacidad == null) cont.lastChild.querySelector('input[type=range]').value = 1;
  cont.append(el('div', { class: 'cuatro' }, campo('X %', entrada(e, 'x')), campo('Y %', entrada(e, 'y')), campo('Ancho %', entrada(e, 'w')), campo('Alto %', entrada(e, 'h'))),
    campo('Girar (grados)', entrada(e, 'rot', 'number', { min: -180, max: 180 })),
    el('div', { class: 'fila' },
      el('button', { type: 'button', class: 'btn', text: 'Duplicar', onclick: duplicar }),
      el('button', { type: 'button', class: 'btn', text: 'Centrar', onclick: () => { guardarHist(); e.x = +(50 - e.w / 2).toFixed(2); e.y = +(50 - e.h / 2).toFixed(2); pintarEditor(); } }),
      el('button', { type: 'button', class: 'btn peligro', text: 'Borrar', onclick: borrarSel })));
}

function agregar(tipo, extra = {}) {
  guardarHist();
  const base = { id: nuevoId(), tipo, x: 30, y: 35, w: 40, h: 30, animacion: 'ninguna' };
  const porTipo = {
    texto: { nombre: 'Texto', texto: 'Escribe tu texto', fuente: 'Montserrat', tamano: 90, peso: 700, color: '#ffffff', acento: '#d6b26a', alineacion: 'centro', efecto: 'sombra', x: 15, y: 38, w: 70, h: 24 },
    imagen: { nombre: 'Imagen', ajuste: 'cover', radio: 0, src: (D.medios.find(m => m.tipo === 'imagen') || {}).src || '/img/logo.png' },
    forma: { nombre: 'Forma', figura: 'rect', relleno: '#d6b26a', borde: '#ffffff', grosor: 0, radio: 24 },
  };
  const e = { ...base, ...porTipo[tipo], ...extra };
  if (e.figura === 'linea') Object.assign(e, { nombre: 'Línea', h: 2, y: 49, grosor: 6 });
  if (e.figura === 'elipse') Object.assign(e, { nombre: 'Círculo', w: 20, h: 35.5, x: 40, y: 32 });
  pagina().elementos.push(e);
  ED.sel = e.id; pintarEditor();
}
function duplicar() {
  const e = elSel(); if (!e) return;
  guardarHist();
  const c = { ...clonar(e), id: nuevoId(), x: e.x + 2, y: e.y + 2 };
  pagina().elementos.push(c); ED.sel = c.id; pintarEditor();
}
function borrarSel() {
  const e = elSel(); if (!e) return;
  guardarHist();
  pagina().elementos = pagina().elementos.filter(x => x.id !== e.id); ED.sel = null; pintarEditor();
}

// ------------------------------------------------------------------ eventos del editor
$('edTexto').onclick = () => agregar('texto');
$('edImagen').onclick = () => agregar('imagen');
$('edRect').onclick = () => agregar('forma', { figura: 'rect' });
$('edCirculo').onclick = () => agregar('forma', { figura: 'elipse' });
$('edLinea').onclick = () => agregar('forma', { figura: 'linea' });
$('edDeshacer').onclick = deshacer;
$('edRehacer').onclick = rehacer;
$('edEscenario').addEventListener('pointerdown', ev => { if (ev.target.closest('.jc-el') || ev.target.closest('.asa')) return; ED.sel = null; pintarCapas(); pintarPropiedades(); pintarSeleccion(); });
$('edProbar').onclick = () => {
  const lienzo = $('edLienzo');
  if (lienzo._parar) lienzo._parar();
  const tema = (vivo && vivo.tema) || {};
  lienzo._parar = JC.pagina(lienzo, pagina(), { animar: true, colorFondo: tema.colorFondo, acento: tema.colorRef, ancho: 960, alto: 540 });
  $('edSeleccion').innerHTML = '';
  setTimeout(() => pintarLienzo(), 4500);
};
$('edPagNueva').onclick = () => { guardarHist(); ED.d.paginas.splice(ED.pag + 1, 0, PLANTILLAS.blanco()); ED.pag++; ED.sel = null; pintarEditor(); };
$('edPagDuplicar').onclick = () => { guardarHist(); const c = clonar(pagina()); c.elementos.forEach(e => (e.id = nuevoId())); ED.d.paginas.splice(ED.pag + 1, 0, c); ED.pag++; ED.sel = null; pintarEditor(); };
$('edPagBorrar').onclick = () => { if (ED.d.paginas.length < 2) return avisar('El diseño necesita al menos una página.', true); guardarHist(); ED.d.paginas.splice(ED.pag, 1); ED.pag = Math.max(0, ED.pag - 1); ED.sel = null; pintarEditor(); };
$('edPagSubir').onclick = () => { const i = ED.pag; if (i < 1) return; guardarHist(); const p = ED.d.paginas; [p[i - 1], p[i]] = [p[i], p[i - 1]]; ED.pag--; pintarEditor(); };
$('edPagBajar').onclick = () => { const i = ED.pag, p = ED.d.paginas; if (i >= p.length - 1) return; guardarHist(); [p[i + 1], p[i]] = [p[i], p[i + 1]]; ED.pag++; pintarEditor(); };
$('edTitulo').oninput = e => { ED.d.titulo = e.target.value; ED.sucio = true; };
$('edGuardar').onclick = async () => {
  try {
    const g = await postJSON('/api/disenos', ED.d);
    ED.d = clonar(g); ED.sucio = false;
    D.disenos = D.disenos || [];
    const i = D.disenos.findIndex(x => x.id === g.id);
    if (i >= 0) D.disenos[i] = g; else D.disenos.push(g);
    pintarDisenos();
    if (!pres || pres.tipo !== 'diseno' || pres.id === g.id) abrirPres(presDiseno(g));
    avisar('Diseño guardado');
  } catch (err) { avisar(err.message, true); }
};
$('edCerrar').onclick = () => { if (ED.sucio && !confirm('¿Cerrar sin guardar los cambios?')) return; $('dlgDiseno').close(); };
$('dlgDiseno').addEventListener('cancel', ev => { if (ED.sucio && !confirm('¿Cerrar sin guardar los cambios?')) ev.preventDefault(); });
$('edBorrarDiseno').onclick = async () => {
  if (!ED.d.id) return $('dlgDiseno').close();
  if (!confirm(`¿Borrar el diseño «${ED.d.titulo}»?`)) return;
  await pedir('/api/disenos/' + encodeURIComponent(ED.d.id), { method: 'DELETE' });
  D.disenos = D.disenos.filter(x => x.id !== ED.d.id);
  ED.sucio = false; $('dlgDiseno').close(); pintarDisenos();
  if (pres && pres.tipo === 'diseno' && pres.id === ED.d.id) abrirPres(null);
};
addEventListener('resize', () => { if ($('dlgDiseno').open) escalarLienzo(); });
$('dlgDiseno').addEventListener('keydown', ev => {
  const escribiendo = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  const ctrl = ev.ctrlKey || ev.metaKey;
  if (ctrl && ev.key.toLowerCase() === 'z' && !escribiendo) { ev.preventDefault(); ev.shiftKey ? rehacer() : deshacer(); return; }
  if (ctrl && ev.key.toLowerCase() === 'y' && !escribiendo) { ev.preventDefault(); rehacer(); return; }
  if (ctrl && ev.key.toLowerCase() === 's') { ev.preventDefault(); $('edGuardar').click(); return; }
  if (escribiendo) return;
  const e = elSel();
  if (ctrl && ev.key.toLowerCase() === 'd') { ev.preventDefault(); duplicar(); return; }
  if (ctrl && ev.key.toLowerCase() === 'c' && e) { ED.copia = clonar(e); return; }
  if (ctrl && ev.key.toLowerCase() === 'v' && ED.copia) { guardarHist(); const c = { ...clonar(ED.copia), id: nuevoId(), x: ED.copia.x + 2, y: ED.copia.y + 2 }; pagina().elementos.push(c); ED.sel = c.id; pintarEditor(); return; }
  if (!e) return;
  if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); borrarSel(); return; }
  const paso = ev.shiftKey ? 2 : .25;
  const d = { ArrowLeft: [-paso, 0], ArrowRight: [paso, 0], ArrowUp: [0, -paso], ArrowDown: [0, paso] }[ev.key];
  if (d && !e.bloqueado) { ev.preventDefault(); guardarHist(); e.x = +(e.x + d[0]).toFixed(2); e.y = +(e.y + d[1]).toFixed(2); pintarLienzo(); pintarPropiedades(); }
});

// Nuevo diseño con plantilla
document.querySelectorAll('[data-plantilla]').forEach(b => b.onclick = () => abrirEditor(null, b.dataset.plantilla));
