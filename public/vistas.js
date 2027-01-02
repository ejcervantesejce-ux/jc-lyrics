/* J.C. Lyrics · El tablero: menú de la izquierda, «Preparar» (nada sale al aire) y «En vivo», el Previo y su botón Enviar,
   las pantallas grandes, el color de la cuenta regresiva y el lugar de la letra. */
(() => {
  const leer = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const cuerpo = document.body, pestanas = $('pestanas');
  const TITULOS = { canciones: 'Canciones', biblia: 'Biblia', medios: 'Multimedia', disenos: 'Anuncios', texto: 'Anuncios', cuenta: 'Cuenta regresiva' };

  // ---------------- menú: el servicio y cada biblioteca ocupan la misma columna; las pantallas grandes, todo el ancho
  function marcarMenu() {
    const b = cuerpo.dataset.bib || '', g = cuerpo.dataset.grande || '';
    $('navServicio').classList.toggle('activa', !b && !g);
    pestanas.querySelectorAll('button').forEach(x => x.classList.toggle('en-uso', !g && (x.dataset.p === b || (b === 'disenos' && x.dataset.p === 'texto'))));
    document.querySelectorAll('.lado .btn-der').forEach(x => x.classList.toggle('en-uso', x.dataset.panel === g));
  }
  function ponerBib(p) {
    cuerpo.dataset.bib = p; cerrarGrande();
    if (p) $('cajonTitulo').textContent = TITULOS[p];
    document.querySelectorAll('.seg-bib button').forEach(b => b.classList.toggle('activa', b.dataset.ir === p));
    marcarMenu();
  }
  window.alAbrirBiblioteca = p => ponerBib(p);
  window.cerrarBiblioteca = () => ponerBib('');
  $('navServicio').onclick = () => ponerBib('');
  const irBib = p => pestanas.querySelector(`[data-p=${p}]`).click();
  document.querySelectorAll('.seg-bib button').forEach(b => b.onclick = () => irBib(b.dataset.ir));
  document.querySelectorAll('[data-ir-bib]').forEach(b => b.onclick = () => irBib(b.dataset.irBib));
  function cerrarGrande() { cuerpo.dataset.grande = ''; document.querySelectorAll('.grande').forEach(g => { g.hidden = true; }); if (window.alCerrarGrande) alCerrarGrande(); }
  window.verGrande = cual => {
    const abrir = cuerpo.dataset.grande !== cual; cerrarGrande();
    if (abrir) { cuerpo.dataset.grande = cual; document.querySelector(`.grande[data-g=${cual}]`).hidden = false; if (window.alAbrirGrande) alAbrirGrande(cual); }
    marcarMenu();
  };
  // Lo que se abre (una canción, un favorito…) se ve en el centro: una pantalla grande no debe taparlo
  window.alAbrirPres = p => {
    if (cuerpo.dataset.grande) { cerrarGrande(); marcarMenu(); }
    if (p && p.tipo === 'biblia' && window.alAbrirCapitulo) alAbrirCapitulo(p);
    clave = ''; marcarVistas(); if (window.ladoAlAbrir) ladoAlAbrir(p);
  };
  // Mientras se arrastra algo de una biblioteca, el servicio se asoma al lado para soltarlo ahí
  addEventListener('dragstart', e => { if (e.target.closest && e.target.closest('.cajon')) setTimeout(() => cuerpo.classList.add('servicio-asoma')); });
  addEventListener('dragend', () => cuerpo.classList.remove('servicio-asoma'));
  // Después de un clic el botón suelta el teclado: así Enter envía el Previo y no repite el botón
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button, summary'); if (e.detail && b && !b.closest('dialog') && document.activeElement === b) b.blur(); });

  // ---------------- Preparar / En vivo
  function ponerVista(v) {
    preparando = v === 'preparar'; cuerpo.dataset.vista = v; guardar('jc-vista', v);
    document.querySelectorAll('#vistas button').forEach(b => { b.classList.toggle('activa', b.dataset.v === v); b.setAttribute('aria-pressed', b.dataset.v === v); });
    if (window.previo) previo.cerrar();
    clave = ''; pintarPres(); pintarCanciones(); marcarVistas(); if (window.pintarPistaCita) pintarPistaCita();
  }
  document.querySelectorAll('#vistas button').forEach(b => b.onclick = () => { ponerVista(b.dataset.v); b.blur(); });
  $('btnIrVivo').onclick = () => ponerVista('vivo');

  // ---------------- menús
  for (const [boton, menu] of [['navPantallas', 'menuPantallas'], ['navApariencia', 'menuApariencia'], ['navAjustes', 'menuAjustes'], ['btnPresMas', 'menuPres']]) {
    const ver = si => {
      $(menu).hidden = !si; $(boton).setAttribute('aria-expanded', si); $(boton).classList.toggle('abierto', si);
      if (si && $(menu).classList.contains('menu-lado')) { const r = $(boton).getBoundingClientRect(), m = $(menu); m.style.left = r.right + 8 + 'px'; m.style.top = Math.max(8, Math.min(r.top, innerHeight - m.offsetHeight - 12)) + 'px'; }
    };
    $(boton).setAttribute('aria-haspopup', 'true'); $(boton).setAttribute('aria-expanded', false);
    $(boton).onclick = () => ver($(menu).hidden);
    $(menu).addEventListener('click', e => { if (e.target.closest('button')) ver(false); });
    addEventListener('pointerdown', e => { if (!$(menu).hidden && !$(menu).contains(e.target) && !$(boton).contains(e.target)) ver(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && !$(menu).hidden) { e.stopImmediatePropagation(); e.preventDefault(); ver(false); $(boton).focus(); } }, true);
  }
  $('mpTemas').onclick = () => verTiraTemas();
  $('crearCerrar').onclick = () => $('dlgCrear').close();
  // Música y Capas llevan su botón de cerrar
  document.querySelectorAll('.panel-der').forEach(p => {
    const b = el('button', { type: 'button', class: 'btn sutil redondo pd-cerrar', title: 'Cerrar', 'aria-label': 'Cerrar', onclick: () => document.querySelector(`.btn-der[data-panel=${p.dataset.p}]`).click() }, icono('cerrar'));
    p.prepend(b);
  });

  // ---------------- encabezados
  const NOMBRE = { cancion: 'Canción', biblia: 'Biblia', anuncios: 'Multimedia', texto: 'Texto', diseno: 'Diseño' };
  const soloRef = t => String(t || '').split('  ·  ')[0];
  const aqui = () => !!(pres && presVivo && (pres === presVivo || mismoItem(itemDePres(pres), itemDePres(presVivo))));
  function encabezado() {
    const it = pres && itemDePres(pres), i = it ? D.servicio.items.findIndex(x => mismoItem(x, it)) : -1;
    $('presSub').textContent = pres ? [NOMBRE[pres.tipo], i >= 0 ? `${i + 1} de ${D.servicio.items.length} del servicio` : ''].filter(Boolean).join(' · ') : '';
    $('btnAgregarServicio').hidden = !pres || i >= 0 && pres.tipo !== 'biblia';
    for (const b of ['prepAnt', 'prepSig', 'prepFav', 'prepProg', 'mpTemas']) $(b).disabled = !pres;
    $('btnEnviar').disabled = !pres;
  }
  function etiquetaSalida() {
    const t = vivo.texto, hay = !!((t && t.texto) || vivo.anuncio || vivo.diseno || cuentaCorre());
    $('etiSalida').hidden = !hay && !vivo.negro; $('etiSalida').textContent = vivo.negro ? 'Pantalla negra' : 'Al aire';
    $('salidaNom').textContent = vivo.negro || !hay ? '' : t && t.tipo === 'biblia' && !vivo.anuncio ? soloRef(t.ref) : presVivo ? presVivo.titulo : cuentaCorre() ? 'Cuenta regresiva' : '';
    cuerpo.classList.toggle('al-aire', hay || !!vivo.negro);
  }

  // ---------------- Previo: lo que saldrá al tocar Enviar.
  // En vivo, si lo abierto está al aire, es la diapositiva que sigue (o la que elegiste después); si no, la elegida.
  window.previoActual = () => {
    if (!pres || !pres.diapos.length) return null;
    const n = pres.diapos.length, o = Math.max(0, Math.min(pres.objetivo || 0, n - 1));
    if (preparando || !aqui() || idxVivo < 0) return { i: o };
    if (pres.objetivo != null && o !== idxVivo) return { i: o };
    return idxVivo + 1 < n ? { i: idxVivo + 1, sigue: true } : { i: -1, sigue: true };
  };
  window.enviarPrevio = () => {
    if (preparando) return avisarPreparar();
    const a = previoActual(); if (!a) return avisar('Primero abre una canción, un versículo o una imagen');
    if (a.sigue) return avanzar(1);
    alAire(pres, a.i);
  };
  window.marcarVistas = () => {
    encabezado(); pintarPrep(); etiquetaSalida();
    const a = previoActual();
    document.querySelectorAll('.diapo').forEach(x => x.classList.toggle('enprevio', !!a && Number(x.dataset.i) === a.i));
    if (window.marcarPartes) marcarPartes();
  };
  let clave = '', parar = null;
  const caja = $('prepPantalla'), lienzo = $('prepLienzo');
  new ResizeObserver(() => escalar(caja, lienzo)).observe(caja);
  // El fondo con el que saldría en el proyector: uno suelto, el de las canciones, el de la Biblia o el del tema
  function conFondo(t, tipo) {
    if (vivo.sinFondo) return { ...t, fondo: '', deco: null };
    const f = (tipo === 'cancion' && vivo.fondoCanciones) || (tipo === 'biblia' && vivo.fondoBiblia) || vivo.fondo;
    if (!f) return t;
    return { ...t, fondo: f.tipo === 'anim' ? 'anim:' + f.src : f.tipo === 'estudio' ? 'estudio:' + f.src : decodeURIComponent(String(f.src || '').replace(/^\/medios\//, '')), estudio: f.diseno || t.estudio, colorFondo: f.colorFondo || t.colorFondo, colorRef: f.colorRef || t.colorRef };
  }
  function pintarPrep() {
    const a = previoActual(), d = a && pres.diapos[a.i], t = (window.temaDe && temaDe(pres)) || {};
    const sigue = a && a.i < 0 ? D.servicio.items[D.servicio.items.findIndex(x => mismoItem(x, itemDePres(pres))) + 1] : null;
    const esta = a && a.i < 0 && D.servicio.items.some(x => mismoItem(x, itemDePres(pres)));
    $('prepNum').textContent = d ? (pres.tipo === 'biblia' ? soloRef(d.ref) : d.etiqueta || `${a.i + 1} de ${pres.diapos.length}`) : '';
    $('prepFin').hidden = !!d;
    $('prepFin').textContent = !pres ? 'Aquí ves lo que vas a enviar' : esta && sigue ? `Sigue: ${sigue.titulo}` : a && a.i < 0 ? 'Era la última' : '';
    const base = d && !d.medio && !d.pagina ? conFondo(t, pres.tipo) : t;
    const k = d ? JSON.stringify([d, base.id, base.fondo, base.colorFondo, pres.estilo, (vivo.forzar || {}).posicion, t.color, t.fuente]) : 'nada';
    if (k === clave) return; clave = k;
    if (parar) { parar(); parar = null; }
    caja.querySelectorAll('.prep-medio').forEach(n => n.remove()); lienzo.replaceChildren(); lienzo.removeAttribute('style');
    if (!d) return;
    if (d.medio) return caja.append(d.medio.tipo === 'video' ? el('video', { class: 'prep-medio', src: d.medio.src + '#t=1', muted: true, preload: 'metadata' }) : el('img', { class: 'prep-medio', src: d.medio.tipo === 'youtube' ? d.medio.miniatura : d.medio.src }));
    if (d.pagina) { const m = miniatura(d.pagina); m.classList.add('prep-medio'); return caja.append(m); }
    const e = pres.estilo, con = e && e.fondo ? { ...base, fondo: e.fondo, colorFondo: e.colorFondo || t.colorFondo, colorRef: e.colorRef || t.colorRef } : base;
    parar = JC.escena(lienzo, con, { texto: d.texto, texto2: d.texto2, ref: d.ref || '', num: d.versos ? '' : d.num, tipo: pres.tipo }, { escalaFondo: .3, estilo: e, posicion: pres.tipo === 'cancion' && (vivo.forzar || {}).posicion });
    lienzo.querySelectorAll('video').forEach(v => { v.muted = true; v.play().catch(() => {}); });
    escalar(caja, lienzo);
  }
  setInterval(() => { if (!document.hidden) pintarPrep(); }, 700); // por si cambió el tema
  window.pasarPrevio = n => { if (pres && pres.diapos.length) marcarObjetivo((pres.objetivo || 0) + n); };
  $('btnEnviar').onclick = () => enviarPrevio();
  $('prepAnt').onclick = () => preparando || !aqui() ? pasarPrevio(-1) : avanzar(-1);
  $('prepSig').onclick = () => preparando ? pasarPrevio(1) : aqui() ? avanzar(1) : enviarPrevio();
  $('prepFav').onclick = () => agregarFavorito(favDeItem(itemDePres(pres)));
  $('prepProg').onclick = () => programarTarea({ nombre: pres.titulo, tipo: 'item', item: itemDePres(pres) });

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
    if (cuentaCorre()) pintarColores(vivo.cuenta.color || '');
    etiquetaSalida();
  };

  ponerVista(leer('jc-vista', 'vivo') === 'preparar' ? 'preparar' : 'vivo');
  ponerBib('');
  addEventListener('load', () => { clave = ''; pintarPrep(); });
})();
