// Tira de temas a la derecha de las diapositivas, como en Holyrics:
// · Clic en un tema = se aplica a lo que tienes abierto: a ESA canción (no a todas), a la Biblia, o a lo demás.
// · «Guardar tema para el texto» = esa canción sale siempre con ese tema. Sin marcarlo, solo dura esta sesión.
// · Las diapositivas del centro se ven con el fondo y la letra del tema, para ver al instante cómo queda.
(() => {
  const TT = { items: new Map(), obs: null, clave: '' };
  // Están siempre a la derecha, en Estilo → Letra
  window.verTiraTemas = () => { verLado('estilo', 'letra'); pintarLista(); };

  const temaPorId = id => id && (D.temas || []).find(t => t.id === id);
  const cancionDe = p => p && p.tipo === 'cancion' ? (D.canciones || []).find(c => c.id === p.id) : null;
  // El tema con el que sale lo que está abierto (igual que en el proyector)
  function temaDe(p) {
    if (p && p.tipo === 'cancion') { const c = cancionDe(p); return temaPorId(temasTemporales[p.id]) || temaPorId(c && c.tema) || vivo.temaCanciones || vivo.tema || {}; }
    if (p && p.tipo === 'biblia') return vivo.temaBiblia || vivo.tema || {};
    return vivo.tema || {};
  }
  window.temaDe = temaDe;

  // A qué se aplica un tema cuando lo abierto no es una canción
  const alcanceDe = p => p && p.tipo === 'biblia' ? 'biblia' : p && (vivo.temaCanciones || vivo.temaBiblia) ? 'general' : 'todo';
  async function elegir(t) {
    const c = cancionDe(pres);
    if (c) {
      // El tema trae su propio fondo: si había un video o imagen puesto de fondo, se quita (así sale como en el Previo)
      if (!preparando && (vivo.fondo || vivo.fondoCanciones)) await enviar({ fondo: null, fondoCanciones: null, usarFondoTema: true });
      // Solo esta canción (como Holyrics)
      temasTemporales[c.id] = t.id; pres.temaId = t.id;
      if ($('ttGuardar').checked) {
        try { const g = await postJSON('/api/canciones', { ...c, tema: t.id }); Object.assign(c, g); } catch (e) { avisar(e.message, true); }
      }
      if (presVivo && presVivo.tipo === 'cancion' && presVivo.id === c.id) { presVivo.temaId = t.id; if (!preparando) alAire(presVivo, idxVivo); }
      avisar(`«${c.titulo}»: tema ${t.nombre}` + ($('ttGuardar').checked ? ' (guardado)' : ''));
    } else {
      const a = alcanceDe(pres), nota = await usarTema(t.id, a);
      avisar((a === 'biblia' ? 'Biblia: tema ' : a === 'general' ? 'Textos y avisos: tema ' : 'Tema en todo: ') + t.nombre + nota);
    }
    marcar(); pintarTemaDiapos();
  }
  async function todasLasCanciones(t) {
    const nota = await usarTema(t.id, 'canciones');
    avisar('Todas las canciones: tema ' + t.nombre + nota);
    marcar(); pintarTemaDiapos();
  }
  function verPrevio(t) {
    if (!window.previo) return elegir(t);
    const c = cancionDe(pres);
    const para = c ? `«${c.titulo}»` : ({ biblia: 'la Biblia', general: 'textos y avisos', todo: 'todo' })[alcanceDe(pres)];
    previo.mostrar({ nombre: t.nombre, tema: t, botones: [['Usar en ' + para, 'primario', () => elegir(t)], ...(c ? [['Todas las canciones', '', () => todasLasCanciones(t)]] : [])] });
    document.querySelectorAll('.tt-item.en-previo').forEach(n => n.classList.remove('en-previo'));
    const it = TT.items.get(t.id); if (it) it.nodo.classList.add('en-previo');
  }
  // «Guardar tema para el texto»
  $('ttGuardar').onchange = async e => {
    const c = cancionDe(pres); if (!c) return;
    try {
      if (e.target.checked) {
        const id = temaDe(pres).id;
        const g = await postJSON('/api/canciones', { ...c, tema: id }); Object.assign(c, g);
        avisar(`«${c.titulo}» sale siempre con el tema ${(temaPorId(id) || {}).nombre || ''}`);
      } else {
        const g = await postJSON('/api/canciones', { ...c, tema: '' }); Object.assign(c, g); delete c.tema;
        delete temasTemporales[c.id]; pres.temaId = '';
        if (presVivo && presVivo.tipo === 'cancion' && presVivo.id === c.id) { presVivo.temaId = ''; if (!preparando) alAire(presVivo, idxVivo); }
        avisar(`«${c.titulo}» vuelve al tema de las canciones`);
      }
    } catch (err) { avisar(err.message, true); }
    marcar(); pintarTemaDiapos();
  };
  // El tema de esta canción para todas las canciones
  $('ttTodas').onclick = () => { const t = temaDe(pres); if (t.id) return todasLasCanciones(t); };

  function item(t) {
    const clave = JSON.stringify(t);
    let info = TT.items.get(t.id);
    if (info && info.clave === clave) return info;
    if (info && info.parar) info.parar();
    const lienzo = el('div'), mini = el('div', { class: 'mini-tema' }, lienzo);
    mini.style.background = t.colorFondo || '#111';
    // Clic: se ve en el Previo (con movimiento) · doble clic: se pone de una vez
    const nodo = el('button', { type: 'button', class: 'tt-item', title: t.nombre + ' · clic: ver en el Previo · doble clic: usar', onclick: () => verPrevio(t), ondblclick: () => { if (window.previo) previo.cerrar(); elegir(t); },
      oncontextmenu: e => { e.preventDefault(); menuCtx(e.clientX, e.clientY, [['✓', 'Usar en lo que está abierto', () => elegir(t)], ['♪', 'Usar en todas las canciones', () => todasLasCanciones(t)], null, ['⏰', 'Programar a una hora…', () => programarTarea({ nombre: t.nombre, tipo: 'tema', valor: t.id })], ['★', 'Agregar a favoritos', () => agregarFavorito({ nombre: t.nombre, tipo: 'tema', valor: t.id })]]); } }, mini, el('div', { class: 'tt-n', text: t.nombre }));
    info = { clave, nodo, mini, lienzo, tema: t, hecho: false, parar: null };
    nodo._info = info;
    TT.items.set(t.id, info);
    return info;
  }
  function pintarFiltro() {
    const cats = [...new Set((D.temas || []).filter(t => t.incluido).map(t => t.categoria).filter(Boolean))];
    const antes = $('ttFiltro').value || 'Todos';
    $('ttFiltro').replaceChildren(...['Todos', 'Míos', ...cats].map(c => el('option', { value: c, text: c === 'Todos' ? 'Todos los temas' : c })));
    $('ttFiltro').value = [...$('ttFiltro').options].some(o => o.value === antes) ? antes : 'Todos';
  }
  const sinAcentos = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function pintarLista() {
    if (!D.temas) return;
    const busca = sinAcentos($('ttBuscar').value.trim());
    const clave = JSON.stringify([D.temas.map(t => t.id + (t.nombre || '')), $('ttFiltro').value, busca]);
    if (clave !== TT.clave) {
      TT.clave = clave;
      const f = $('ttFiltro').value || 'Todos';
      const lista = D.temas.filter(t => (f === 'Todos' || (f === 'Míos' ? !t.incluido : t.categoria === f)) && (!busca || sinAcentos(t.nombre + ' ' + (t.categoria || '')).includes(busca)));
      if (TT.obs) TT.obs.disconnect();
      TT.obs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && e.target._info) encolarTarjeta(e.target._info); }), { root: $('ttLista'), rootMargin: '300px' });
      $('ttLista').replaceChildren(...(lista.length ? lista.map(t => { const i = item(t); TT.obs.observe(i.nodo); return i.nodo; }) : [el('p', { class: 'pista', text: 'Ningún tema con ese nombre.' })]));
    }
    marcar();
  }
  function marcar() {
    const c = cancionDe(pres);
    $('ttGuardarFila').hidden = !c; $('ttTodas').hidden = !c;
    if (c) $('ttGuardar').checked = !!c.tema;
    const t = temaDe(pres);
    $('ttPara').replaceChildren(document.createTextNode(c ? 'Tema de esta canción:' : pres && pres.tipo === 'biblia' ? 'Tema de la Biblia:' : 'Tema:'), el('b', { text: t.nombre || '—' }));
    $('ttLista').querySelectorAll('.tt-item').forEach(n => { const uso = n._info.tema.id === t.id; n.classList.toggle('uso', uso && !(c && c.tema)); n.classList.toggle('cancion', uso && !!(c && c.tema)); });
  }
  $('ttFiltro').onchange = pintarLista;
  let buscarT = 0;
  $('ttBuscar').oninput = () => { clearTimeout(buscarT); buscarT = setTimeout(pintarLista, 150); };

  // ---------------------------------------------------------------- diapositivas con el tema
  // Una imagen chica del fondo de cada tema (se hace una vez y se guarda)
  const fondos = new Map();
  function fondoDe(t) {
    const f = t.fondo || '', clave = t.id + '|' + f + '|' + (t.colorFondo || '') + '|' + (t.colorRef || '');
    if (fondos.has(clave)) return fondos.get(clave);
    let v = t.colorFondo || '#000';
    try {
      if (f.startsWith('anim:')) {
        const c = document.createElement('canvas'); c.width = 320; c.height = 180;
        JC.fondoAnimado(c, f.slice(5), JC.coloresTema(t), { ancho: 320, alto: 180, unCuadro: true });
        v = `url(${c.toDataURL('image/jpeg', .75)})`;
      } else if (f.startsWith('estudio') && t.estudio && JC.miniaturaEstudio) {
        v = `url(${JC.miniaturaEstudio(t.estudio, 320, 180)})`;
      } else if (f && /\.(mp4|webm|mov|m4v)$/i.test(f)) {
        // video: se saca un cuadro y luego se vuelve a pintar
        const vid = document.createElement('video'); vid.muted = true; vid.preload = 'auto'; vid.src = '/medios/' + encodeURIComponent(f) + '#t=1';
        vid.addEventListener('loadeddata', () => { try { const c = document.createElement('canvas'); c.width = 320; c.height = 180; const x = c.getContext('2d'); const r = Math.max(320 / vid.videoWidth, 180 / vid.videoHeight); x.drawImage(vid, (320 - vid.videoWidth * r) / 2, (180 - vid.videoHeight * r) / 2, vid.videoWidth * r, vid.videoHeight * r); fondos.set(clave, `url(${c.toDataURL('image/jpeg', .75)})`); vid.removeAttribute('src'); pintarTemaDiapos(); if (window.pintarFondosLado) pintarFondosLado(true); } catch {} }, { once: true });
      } else if (f) v = `url("/medios/${encodeURIComponent(f)}")`;
    } catch {}
    fondos.set(clave, v);
    return v;
  }
  // Un fondo suelto ({tipo, src}) como si fuera un tema, para sacar su miniatura
  function comoTema(f, t) {
    const x = { id: 'fondo:' + (f.tipo || '') + ':' + f.src, colorFondo: t.colorFondo, colorRef: t.colorRef, colorLuz2: t.colorLuz2 };
    if (f.tipo === 'anim') x.fondo = 'anim:' + f.src;
    else if (f.tipo === 'estudio') { x.fondo = 'estudio:' + f.src; x.estudio = f.diseno; }
    else x.fondo = decodeURIComponent(String(f.src || '').replace(/^\/medios\//, ''));
    return x;
  }
  window.miniFondo = (f, t) => fondoDe(comoTema(f, t || {}));
  // Las diapositivas se ven lisas; en ⋮ se puede pedir que salgan con el fondo y la letra del tema
  let conTema = false; try { conTema = localStorage.getItem('jc-diapos-tema') === '1'; } catch {}
  $('chkDiaposTema').checked = conTema;
  $('chkDiaposTema').onchange = e => { conTema = e.target.checked; try { localStorage.setItem('jc-diapos-tema', conTema ? '1' : '0'); } catch {} pintarTemaDiapos(); };
  window.pintarTemaDiapos = () => {
    const cont = $('diapos');
    const pres = presCentro();
    const textos = conTema && pres && ['cancion', 'biblia', 'texto'].includes(pres.tipo);
    cont.classList.toggle('tematica', !!textos);
    if (!textos) return;
    const t = temaDe(pres), est = JC.estiloDe(t, pres.estilo, pres.tipo);
    // Si hay un video o imagen puesto de fondo (o uno solo para canciones), se ve ese, igual que en el proyector
    const suelto = vivo.sinFondo ? null : (pres.tipo === 'cancion' && vivo.fondoCanciones) || (pres.tipo === 'biblia' && vivo.fondoBiblia) || vivo.fondo;
    const fondo = suelto ? fondoDe(comoTema(suelto, t)) : fondoDe(t);
    const st = cont.style;
    st.setProperty('--fd', fondo);
    st.setProperty('--ff', JC.familia(est.fuente));
    st.setProperty('--fcol', est.color || '#fff');
    st.setProperty('--fref', est.colorRef || '#ddd');
    st.setProperty('--ftt', est.mayusculas ? 'uppercase' : 'none');
    st.setProperty('--fw', est.peso || 700);
    st.setProperty('--fo', JC.esClaro(t.colorFondo || '#000') ? '0' : '.15');
  };

  // Se revisa cada segundo, pero solo se repinta si algo cambió (tema puesto, canción abierta o lista de temas)
  let ultima = '';
  setInterval(() => {
    if (document.hidden || typeof vivo === 'undefined' || !vivo) return;
    const c = cancionDe(pres);
    const k = JSON.stringify([(D.temas || []).length, vivo.tema && vivo.tema.id, vivo.temaCanciones && vivo.temaCanciones.id, vivo.temaBiblia && vivo.temaBiblia.id, vivo.fondoCanciones && vivo.fondoCanciones.src, vivo.fondo && vivo.fondo.src, vivo.sinFondo, pres && pres.tipo, pres && pres.id, c && c.tema, pres && temasTemporales[pres.id]]);
    if (k === ultima) return; ultima = k;
    pintarTemaDiapos();
    if ($('ttFiltro').options.length < 2) pintarFiltro();
    pintarLista();
  }, 700);
})();
