/* J.C. Lyrics · Versículos favoritos: se guardan con la ☆ de cada versículo y se encuentran
   en Biblia → ★ Versículos favoritos, buscando por cita, por palabra o por etiqueta. */
(() => {
  const caja = $('versFav'), boton = $('btnVersFav');
  const lista = () => (D.ajustes && D.ajustes.versiculos) || [];
  const mismo = (a, b) => a.cita === b.cita && a.version === b.version;
  let filtro = ''; // etiqueta elegida
  function guardar(l) {
    D.ajustes.versiculos = l; pintarVersiculos(); marcarEstrellas();
    postJSON('/api/versiculos', { versiculos: l }).catch(e => avisar(e.message, true));
  }
  function alternar(v) {
    const l = lista();
    if (l.some(x => mismo(x, v))) { guardar(l.filter(x => !mismo(x, v))); return avisar(`${v.cita} ya no está en favoritos`); }
    if (l.length >= 500) return avisar('Ya tienes 500 versículos favoritos. Quita alguno primero.', true);
    guardar([v, ...l]); avisar(`${v.cita} está en tus versículos favoritos`);
  }
  const citaDe = d => String(d.ref || '').split('  ·  ')[0];
  // El texto completo de un versículo, aunque ocupe varias diapositivas
  const textoDe = (p, cita) => p.diapos.filter(d => citaDe(d) === cita).map(d => d.texto).join(' ');

  // ---------------- la ☆ de cada diapositiva
  window.estrellaVersiculo = (p, d) => {
    const cita = citaDe(d), b = el('button', { type: 'button', class: 'estrella', 'data-cita': cita, 'data-version': p.version,
      onclick: e => { e.stopPropagation(); alternar({ cita, version: p.version, texto: textoDe(p, cita), etiqueta: '' }); } });
    marcar(b); return b;
  };
  function marcar(b) {
    const si = lista().some(v => v.cita === b.dataset.cita && v.version === b.dataset.version);
    b.classList.toggle('si', si); b.replaceChildren(icono(si ? 'estrellaLlena' : 'estrella'));
    b.title = si ? 'Quitar de los versículos favoritos' : 'Guardar en los versículos favoritos';
    b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', si);
  }
  const marcarEstrellas = () => document.querySelectorAll('.estrella').forEach(marcar);

  // ---------------- usar uno: abre su capítulo con el versículo marcado, para poder seguir leyendo
  window.usarVersiculo = async (v, aire) => {
    const version = D.biblias.some(b => b.abrev === v.version) ? v.version : $('selVersion').value;
    if (!version) return avisar('Primero importa una Biblia.', true);
    try {
      const rango = /-\d+$/.test(v.cita), verso = Number((v.cita.match(/:(\d+)/) || [])[1]) || 1;
      const p = await presDeBiblia(rango ? v.cita : v.cita.replace(/:\d+$/, ''), version, $('selVersion2').value);
      abrirPres(p); marcarObjetivo(rango ? 0 : p.diapos.findIndex(d => d.num === verso));
      if (aire) alAire(p, p.objetivo || 0);
    } catch (e) { avisar(e.message, true); }
  };

  // ---------------- la lista (ocupa el lugar de los libros mientras está abierta)
  const buscar = el('input', { type: 'search', placeholder: 'Buscar: amor, ofrenda, salmos…', 'aria-label': 'Buscar en tus versículos favoritos', oninput: () => pintarVersiculos() });
  const guardarAbierto = el('button', { type: 'button', class: 'btn mini', onclick: () => { const v = abierto(); if (v) alternar(v); } });
  const chips = el('div', { class: 'vers-chips' }), ul = el('ul', { class: 'lista' });
  caja.append(el('div', { class: 'fila' }, buscar, guardarAbierto), chips, ul);
  // Lo que está abierto en el centro: el versículo marcado o el pasaje completo (16-18)
  function abierto() {
    if (!pres || pres.tipo !== 'biblia' || !pres.diapos.length) return null;
    if (/:\d+-\d+$/.test(pres.cita)) return { cita: pres.cita, version: pres.version, texto: pres.diapos.map(d => d.texto).join(' ').slice(0, 600), etiqueta: '' };
    const d = pres.diapos[pres.objetivo || 0], cita = citaDe(d);
    return { cita, version: pres.version, texto: textoDe(pres, cita), etiqueta: '' };
  }
  function pintarAbierto() {
    const v = abierto(), ya = v && lista().some(x => mismo(x, v));
    guardarAbierto.hidden = !v || ya; if (v) guardarAbierto.textContent = `Guardar ${v.cita}`;
  }
  const item = v => ({ tipo: 'biblia', cita: v.cita, version: v.version, version2: '', titulo: `${v.cita} (${v.version})` });
  async function etiquetar(v) {
    const t = await preguntar(`Etiqueta para ${v.cita} (por ejemplo: Ofrenda)`, v.etiqueta);
    if (t) guardar(lista().map(x => mismo(x, v) ? { ...x, etiqueta: t.slice(0, 30) } : x));
  }
  window.pintarVersiculos = () => {
    const l = lista(), etiquetas = [...new Set(l.map(v => v.etiqueta).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
    if (!etiquetas.includes(filtro)) filtro = '';
    $('versFavTxt').textContent = 'Favoritos' + (l.length ? ` (${l.length})` : '');
    pintarFavoritos();
    pintarAbierto();
    chips.hidden = !etiquetas.length;
    chips.replaceChildren(...['', ...etiquetas].map(t => el('button', { type: 'button', class: t === filtro ? 'activo' : '', text: t || 'Todos', onclick: () => { filtro = t; pintarVersiculos(); } })));
    const q = normal(buscar.value.trim()).split(/\s+/).filter(Boolean);
    const ver = l.filter(v => (!filtro || v.etiqueta === filtro) && (t => q.every(x => t.includes(x)))(normal([v.cita, v.etiqueta, v.texto].join(' '))));
    ul.replaceChildren(...(ver.length ? ver.map(v => {
      const li = el('li', { title: 'Clic: al aire (en Preparar, al Previo) · arrástralo al servicio', onclick: () => usarVersiculo(v, !preparando) },
        el('div', { class: 'vers-t' }, el('div', { class: 't' }, v.cita, el('span', { class: 'vers-v', text: v.version }), v.etiqueta ? el('span', { class: 'vers-e', text: v.etiqueta }) : null), el('div', { class: 'sub', text: v.texto })),
        ...[['Etiqueta', 'btn mini', () => etiquetar(v)], ['Quitar', 'btn mini sutil', () => alternar(v)]]
          .map(([text, clase, fn]) => el('button', { type: 'button', class: clase, text, onclick: e => { e.stopPropagation(); fn(); }, ondblclick: e => e.stopPropagation() })));
      arrastrable(li, () => item(v), { opciones: () => v.etiqueta ? [['×', 'Quitar la etiqueta', () => guardar(lista().map(x => mismo(x, v) ? { ...x, etiqueta: '' } : x))]] : [] });
      return li;
    }) : [el('li', { class: 'vacia', text: l.length ? 'Ninguno coincide con la búsqueda.' : 'Todavía no tienes versículos favoritos. Abre un capítulo y pulsa la estrella del versículo que quieras guardar.' })]));
  };
  window.versFavCerrado = () => { boton.classList.remove('activo'); boton.setAttribute('aria-pressed', false); };
  function mostrar(si) { if (si) areaBiblia('favs'); else if (!caja.hidden) { caja.hidden = true; pintarSelector(); } boton.classList.toggle('activo', si); boton.setAttribute('aria-pressed', si); if (si) pintarVersiculos(); }
  boton.onclick = () => { mostrar(caja.hidden); if (!caja.hidden) buscar.focus(); };
  // Al escribir una cita vuelven los libros y versículos
  $('citaBiblia').addEventListener('input', () => mostrar(false));
  $('diapos').addEventListener('click', pintarAbierto);
  new MutationObserver(() => { if (!caja.hidden) pintarAbierto(); }).observe($('tituloPres'), { childList: true });
})();
