/* J.C. Lyrics · Las dos vistas del panel: «Preparar» (nada sale al aire) y «En vivo», la biblioteca que se abre
   sobre las columnas, los menús, el Previo de Preparar, el color de la cuenta regresiva y el lugar de la letra. */
(() => {
  const leer = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const cuerpo = document.body, pestanas = $('pestanas');
  const TITULOS = { canciones: 'Canciones', biblia: 'Biblia', medios: 'Imágenes y videos', disenos: 'Anuncios y textos', texto: 'Anuncios y textos', cuenta: 'Cuenta regresiva' };
  const activa = () => pestanas.querySelector('.activa').dataset.p;

  // ---------------- biblioteca
  // En vivo: Biblia y Anuncios van angostas, sobre el servicio, y las diapositivas siguen a la vista. Las demás van anchas.
  let cerrarT = 0;
  function ponerBib(p) {
    const antes = cuerpo.dataset.bib || '';
    clearTimeout(cerrarT); cuerpo.dataset.bib = p;
    if (p) $('cajonTitulo').textContent = TITULOS[p];
    pestanas.querySelector('[data-p=texto]').classList.toggle('activa-par', p === 'disenos' || (preparando && activa() === 'disenos'));
    document.querySelectorAll('.seg-bib button').forEach(b => b.classList.toggle('activa', b.dataset.ir === p));
    // Al abrir la Biblia el centro vuelve a la canción; al cerrarla, también
    if (!preparando && antes !== p && (antes === 'biblia' || p === 'biblia') && pres && pres.tipo === 'biblia' && presFija) {
      if (antes === 'biblia') { pres = presFija.p; idxServicioSel = presFija.idx; }
      pintarPres(); pintarServicio();
    }
  }
  window.alAbrirBiblioteca = p => ponerBib(p);
  window.cerrarBiblioteca = () => { if (!preparando && cuerpo.dataset.bib) ponerBib(''); };
  $('cajonCerrar').onclick = cerrarBiblioteca;
  // Otro clic en la misma pestaña la cierra
  pestanas.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !e.isTrusted || preparando) return;
    const p = cuerpo.dataset.bib; if (p === b.dataset.p || (p === 'disenos' && b.dataset.p === 'texto')) { e.stopPropagation(); cerrarBiblioteca(); }
  }, true);
  document.querySelectorAll('.seg-bib button').forEach(b => b.onclick = () => pestanas.querySelector(`[data-p=${b.dataset.ir}]`).click());
  // Lo que se abre desde una biblioteca ancha queda tapado por ella: se cierra sola (con un momento, por si es doble clic)
  window.alAbrirPres = p => {
    clave = ''; pintarPrep(); subtitulo();
    if (p && p.tipo === 'biblia' && window.alAbrirCapitulo) alAbrirCapitulo(p);
    if (!preparando && /^(canciones|medios|cuenta)$/.test(cuerpo.dataset.bib || '')) { clearTimeout(cerrarT); cerrarT = setTimeout(cerrarBiblioteca, 350); }
  };

  // ---------------- Preparar / En vivo
  function ponerVista(v) {
    preparando = v === 'preparar'; cuerpo.dataset.vista = v; guardar('jc-vista', v);
    document.querySelectorAll('#vistas button').forEach(b => { b.classList.toggle('activa', b.dataset.v === v); b.setAttribute('aria-pressed', b.dataset.v === v); });
    if (preparando) $('cajonBarra').prepend(pestanas); else $('bibBarra').append(pestanas);
    (preparando ? $('prepTira') : $('centroCuerpo')).append($('tiraTemas'));
    if (window.verTiraTemas) verTiraTemas(false);
    if (window.previo) previo.cerrar();
    cuerpo.dataset.bib = ''; ponerBib(preparando ? activa() : '');
    clave = ''; pintarPres(); pintarPrep(); pintarCanciones(); if (window.pintarPistaCita) pintarPistaCita();
  }
  document.querySelectorAll('#vistas button').forEach(b => b.onclick = () => { ponerVista(b.dataset.v); b.blur(); });
  $('btnIrVivo').onclick = () => ponerVista('vivo');
  $('estadoVivo').onclick = () => ponerVista('vivo');

  // ---------------- menús
  for (const [boton, menu] of [['btnMas', 'menuMas'], ['btnPresMas', 'menuPres']]) {
    const ver = si => { $(menu).hidden = !si; $(boton).setAttribute('aria-expanded', si); };
    $(boton).onclick = () => ver($(menu).hidden);
    $(menu).addEventListener('click', e => { if (e.target.closest('button')) ver(false); });
    addEventListener('pointerdown', e => { if (!$(menu).hidden && !e.target.closest('.menu-mas-caja')) ver(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && !$(menu).hidden) { e.stopImmediatePropagation(); e.preventDefault(); ver(false); $(boton).focus(); } }, true);
  }
  $('mpTemas').onclick = () => verTiraTemas();
  $('prepTema').onclick = () => verTiraTemas();
  $('mmProgramar').onclick = () => $('btnProgramar').click();
  $('crearCerrar').onclick = () => $('dlgCrear').close();
  // Los paneles de la derecha llevan su botón de cerrar
  document.querySelectorAll('.panel-der').forEach(p => {
    const b = el('button', { type: 'button', class: 'btn sutil redondo pd-cerrar', title: 'Cerrar', 'aria-label': 'Cerrar', onclick: () => document.querySelector(`.btn-der[data-panel=${p.dataset.p}]`).click() }, icono('cerrar'));
    p.prepend(b);
  });

  // ---------------- lo que dice el encabezado del centro y la Salida
  const NOMBRE = { cancion: 'Canción', biblia: 'Biblia', anuncios: 'Imágenes y videos', texto: 'Texto', diseno: 'Diseño' };
  function subtitulo() {
    const p = presCentro(); if (!p) { $('presSub').textContent = ''; return; }
    const it = itemDePres(p), i = D.servicio.items.findIndex(x => mismoItem(x, it));
    $('presSub').textContent = [NOMBRE[p.tipo], i >= 0 ? `${i + 1} de ${D.servicio.items.length} del servicio` : '', p.diapos.length ? 'Un clic pone la diapositiva al aire' : ''].filter(Boolean).join(' · ');
  }
  function etiquetaSalida() {
    const hay = !!((vivo.texto && vivo.texto.texto) || vivo.anuncio || vivo.diseno || cuentaCorre()) && !vivo.negro, t = vivo.texto;
    $('etiSalida').hidden = !hay;
    $('etiSalida').textContent = 'Al aire' + (!hay ? '' : t && t.etiqueta && !vivo.anuncio ? ' · ' + (t.tipo === 'biblia' ? String(t.ref || '').split('  ·  ')[0] : t.etiqueta) : '');
  }
  window.marcarVistas = () => { subtitulo(); pintarPrep(); if (window.marcarVersos) marcarVersos(); };

  // ---------------- Previo de «Preparar»
  let clave = '', parar = null;
  const caja = $('prepPantalla'), lienzo = $('prepLienzo');
  new ResizeObserver(() => escalar(caja, lienzo)).observe(caja);
  function pintarPrep() {
    if (!preparando) { if (parar) { parar(); parar = null; } clave = ''; return; }
    const i = pres ? Math.max(0, Math.min(pres.objetivo || 0, pres.diapos.length - 1)) : 0, d = pres && pres.diapos[i];
    const t = (window.temaDe && temaDe(pres)) || {};
    $('prepTit').textContent = pres ? pres.titulo : 'Elige algo de la biblioteca o del servicio';
    $('prepNum').textContent = d ? `${d.etiqueta ? d.etiqueta + ' · ' : ''}${i + 1} de ${pres.diapos.length}` : '';
    $('prepAnt').disabled = !d || i === 0; $('prepSig').disabled = !d || i >= pres.diapos.length - 1;
    $('prepAcc').hidden = !d; $('prepEditar').hidden = !pres || !/^(cancion|diseno)$/.test(pres.tipo);
    $('prepTema').hidden = !pres || !!(d && (d.medio || d.pagina)); $('prepTemaTxt').textContent = 'Tema: ' + (t.nombre || '—');
    const k = d ? JSON.stringify([d, t.id, pres.estilo, (vivo.forzar || {}).posicion]) : 'nada';
    if (k === clave) return; clave = k;
    if (parar) { parar(); parar = null; }
    caja.querySelectorAll('.prep-medio').forEach(n => n.remove()); lienzo.replaceChildren(); lienzo.removeAttribute('style');
    if (!d) return;
    if (d.medio) return caja.append(d.medio.tipo === 'video' ? el('video', { class: 'prep-medio', src: d.medio.src + '#t=1', muted: true, controls: true, preload: 'metadata' }) : el('img', { class: 'prep-medio', src: d.medio.tipo === 'youtube' ? d.medio.miniatura : d.medio.src }));
    if (d.pagina) { const m = miniatura(d.pagina); m.classList.add('prep-medio'); return caja.append(m); }
    const e = pres.estilo, con = e && e.fondo ? { ...t, fondo: e.fondo, colorFondo: e.colorFondo || t.colorFondo, colorRef: e.colorRef || t.colorRef } : t;
    parar = JC.escena(lienzo, con, { texto: d.texto, texto2: d.texto2, ref: d.ref || '', num: d.num, tipo: pres.tipo }, { escalaFondo: .3, estilo: e, posicion: pres.tipo === 'cancion' && (vivo.forzar || {}).posicion });
    lienzo.querySelectorAll('video').forEach(v => { v.muted = true; v.play().catch(() => {}); });
    escalar(caja, lienzo);
  }
  window.pasarPrevio = n => { if (pres && pres.diapos.length) marcarObjetivo((pres.objetivo || 0) + n); };
  $('prepAnt').onclick = () => pasarPrevio(-1); $('prepSig').onclick = () => pasarPrevio(1);
  $('prepAgregar').onclick = () => agregarAlServicio(itemDePres(pres));
  $('prepFav').onclick = () => agregarFavorito(favDeItem(itemDePres(pres)));
  $('prepProg').onclick = () => programarTarea({ nombre: pres.titulo, tipo: 'item', item: itemDePres(pres) });
  $('prepEditar').onclick = () => $('btnEditarCancion').click();
  setInterval(() => { if (preparando && !document.hidden) pintarPrep(); }, 700); // por si cambió el tema

  // ---------------- color de los números de la cuenta regresiva
  const COLORES = [['', 'El del tema'], ['#ffffff', 'Blanco'], ['#d6b26a', 'Dorado'], ['#ffd400', 'Amarillo'], ['#ff8a3d', 'Naranja'], ['#ff4b4b', 'Rojo'], ['#4ade80', 'Verde'], ['#4db8ff', 'Celeste'], ['#c79bff', 'Lila']];
  let color = leer('jc-cuenta-color', '');
  window.colorCuenta = () => color;
  function ponerColor(c) { color = c; guardar('jc-cuenta-color', c); pintarColores(c); if (cuentaCorre()) conPermiso(() => enviar({ cuenta: { ...vivo.cuenta, color: c } })); }
  document.querySelectorAll('.colores-cuenta').forEach(n => n.append(
    ...COLORES.map(([c, nombre]) => el('button', { type: 'button', 'data-color': c, title: nombre, 'aria-label': 'Números: ' + nombre, style: c ? 'background:' + c : '', text: c ? '' : 'Tema', onclick: () => ponerColor(c) })),
    el('input', { type: 'color', title: 'Otro color', 'aria-label': 'Otro color para los números', value: color || '#ffffff', onchange: e => ponerColor(e.target.value) })));
  function pintarColores(c) {
    document.querySelectorAll('.colores-cuenta button').forEach(b => b.classList.toggle('activo', b.dataset.color === c));
    document.querySelectorAll('.colores-cuenta input').forEach(i => { i.classList.toggle('activo', !COLORES.some(x => x[0] === c)); if (c && document.activeElement !== i) i.value = c; });
  }
  pintarColores(color);
  $('bcPausa').onclick = () => pausarCuenta();
  document.querySelectorAll('[data-bc]').forEach(b => b.onclick = () => ajustarCuenta(Number(b.dataset.bc)));
  setInterval(() => {
    const c = vivo.cuenta, ms = cuentaCorre() ? (c.pausa != null ? c.pausa : c.hasta - Date.now()) : 0;
    $('barraCuenta').hidden = !(ms > 0);
    if (ms > 0) { $('bcTiempo').textContent = mmss(ms); $('bcPausa').textContent = c.pausa != null ? 'Seguir' : 'Pausa'; }
  }, 250);

  // ---------------- dónde va la letra de las canciones
  document.querySelectorAll('#posLetra button').forEach(b => b.onclick = async () => {
    await enviar({ forzar: { ...(vivo.forzar || {}), posicion: b.dataset.pos } });
    avisar({ arriba: 'La letra de las canciones sale solo en la parte de arriba', centro: 'La letra de las canciones sale en el centro', abajo: 'La letra de las canciones sale en la parte de abajo' }[b.dataset.pos] || 'La letra de las canciones va donde la pone cada tema');
  });

  // Lo llama panel.js cada vez que cambia algo al aire
  window.pintarRapidos = () => {
    const pos = (vivo.forzar || {}).posicion || '';
    document.querySelectorAll('#posLetra button').forEach(b => { b.classList.toggle('activa', b.dataset.pos === pos); b.setAttribute('aria-pressed', b.dataset.pos === pos); });
    $('diapos').dataset.letra = presCentro() && presCentro().tipo === 'cancion' ? pos : '';
    if (cuentaCorre()) pintarColores(vivo.cuenta.color || '');
    etiquetaSalida();
  };

  ponerVista(leer('jc-vista', 'vivo') === 'preparar' ? 'preparar' : 'vivo');
  addEventListener('load', () => { clave = ''; pintarPrep(); });
})();
