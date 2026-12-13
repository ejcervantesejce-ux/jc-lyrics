// Tira de temas a la derecha de las diapositivas (como Holyrics): clic en un tema y queda puesto.
// «Usar en»: lo que está abierto (canción → canciones, Biblia → Biblia, lo demás → todo), o eligiendo dónde.
// «Guardar tema para esta canción»: esa canción sale siempre con ese tema; las demás siguen con el de canciones.
(() => {
  const TT = { items: new Map(), obs: null, clave: '' };
  let visible = true; try { visible = localStorage.getItem('jc:tira-temas') !== '0'; } catch {}
  const mostrar = v => {
    visible = v; $('tiraTemas').hidden = !v; $('ttAbrir').hidden = v;
    try { localStorage.setItem('jc:tira-temas', v ? '1' : '0'); } catch {}
    if (v) pintarLista();
  };
  $('ttCerrar').onclick = () => mostrar(false);
  $('ttAbrir').onclick = () => mostrar(true);

  const cancionAbierta = () => pres && pres.tipo === 'cancion' ? (D.canciones || []).find(c => c.id === pres.id) : null;
  function destino() {
    const d = $('ttDonde').value;
    if (d !== 'auto') return d;
    return pres && pres.tipo === 'cancion' ? 'canciones' : pres && pres.tipo === 'biblia' ? 'biblia' : 'todo';
  }
  function enUso() {
    const c = cancionAbierta();
    if (c && c.tema && $('ttGuardar').checked) return { id: c.tema, cancion: true };
    const d = destino(), t = d === 'canciones' ? (vivo.temaCanciones || vivo.tema) : d === 'biblia' ? (vivo.temaBiblia || vivo.tema) : vivo.tema;
    return { id: t && t.id };
  }
  const NOMBRE_DESTINO = { todo: 'todo', canciones: 'las canciones', biblia: 'la Biblia' };

  async function elegir(t) {
    const c = cancionAbierta();
    if (c && $('ttGuardar').checked) {
      try {
        const g = await postJSON('/api/canciones', { ...c, tema: t.id });
        Object.assign(c, g); pres.temaId = t.id;
        if (presVivo && presVivo.tipo === 'cancion' && presVivo.id === c.id) { presVivo.temaId = t.id; alAire(presVivo, idxVivo); }
        avisar(`«${c.titulo}» sale siempre con el tema ${t.nombre}`);
      } catch (e) { avisar(e.message, true); }
    } else {
      const d = destino();
      await enviar(d === 'canciones' ? { temaCanciones: t.id } : d === 'biblia' ? { temaBiblia: t.id } : { tema: t.id });
      avisar(`Tema ${t.nombre} en ${NOMBRE_DESTINO[d]}`);
    }
    marcar();
  }
  // Marcar o desmarcar «Guardar tema para esta canción»
  $('ttGuardar').onchange = async e => {
    const c = cancionAbierta(); if (!c) return;
    if (e.target.checked) {
      const id = (vivo.temaCanciones || vivo.tema || {}).id;
      try { const g = await postJSON('/api/canciones', { ...c, tema: id }); Object.assign(c, g); pres.temaId = id; avisar('Elige el tema para esta canción en la tira'); } catch (err) { avisar(err.message, true); }
    } else {
      try { const g = await postJSON('/api/canciones', { ...c, tema: '' }); Object.assign(c, g); delete c.tema; pres.temaId = ''; avisar(`«${c.titulo}» vuelve al tema de las canciones`); } catch (err) { avisar(err.message, true); }
      if (presVivo && presVivo.tipo === 'cancion' && presVivo.id === c.id) { presVivo.temaId = ''; alAire(presVivo, idxVivo); }
    }
    marcar();
  };
  $('ttDonde').onchange = () => marcar();

  function item(t) {
    const clave = JSON.stringify(t);
    let info = TT.items.get(t.id);
    if (info && info.clave === clave) return info;
    if (info && info.parar) info.parar();
    const lienzo = el('div'), mini = el('div', { class: 'mini-tema' }, lienzo);
    mini.style.background = t.colorFondo || '#111';
    const nodo = el('button', { type: 'button', class: 'tt-item', title: t.nombre, onclick: () => elegir(t) }, mini, el('div', { class: 'tt-n', text: t.nombre }));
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
  function pintarLista() {
    if (!visible || !D.temas) return;
    const clave = JSON.stringify([D.temas.map(t => t.id + (t.nombre || '')), $('ttFiltro').value]);
    if (clave !== TT.clave) {
      TT.clave = clave;
      const f = $('ttFiltro').value || 'Todos';
      const lista = D.temas.filter(t => f === 'Todos' || (f === 'Míos' ? !t.incluido : t.categoria === f));
      if (TT.obs) TT.obs.disconnect();
      TT.obs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && e.target._info) encolarTarjeta(e.target._info); }), { root: $('ttLista'), rootMargin: '300px' });
      $('ttLista').replaceChildren(...lista.map(t => { const i = item(t); TT.obs.observe(i.nodo); return i.nodo; }));
    }
    marcar();
  }
  function marcar() {
    const c = cancionAbierta();
    $('ttGuardarFila').hidden = !c;
    if (c) $('ttGuardar').checked = !!c.tema;
    const u = enUso();
    $('ttLista').querySelectorAll('.tt-item').forEach(n => { const id = n._info.tema.id; n.classList.toggle('uso', !u.cancion && id === u.id); n.classList.toggle('cancion', !!u.cancion && id === u.id); });
  }
  $('ttFiltro').onchange = pintarLista;
  // Se revisa cada segundo, pero solo se repinta si algo cambió (tema puesto, canción abierta o lista de temas)
  let ultima = '';
  setInterval(() => {
    if (!visible || document.hidden || typeof vivo === 'undefined' || !vivo) return;
    const c = cancionAbierta();
    const k = JSON.stringify([(D.temas || []).length, vivo.tema && vivo.tema.id, vivo.temaCanciones && vivo.temaCanciones.id, vivo.temaBiblia && vivo.temaBiblia.id, pres && pres.tipo, pres && pres.id, c && c.tema]);
    if (k === ultima) return; ultima = k;
    if ($('ttFiltro').options.length < 2) pintarFiltro();
    pintarLista();
  }, 1000);
  mostrar(visible);
})();
