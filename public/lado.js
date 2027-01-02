/* J.C. Lyrics · Columna derecha: Estilo (fondo, letra y posición), Nombres y Franja. */
(() => {
  const para = $('estPara');
  let pag = 'estilo', sub = 'fondo';
  window.verLado = (p = pag, s = sub) => {
    pag = p; sub = s;
    if (document.body.dataset.pder) document.querySelector(`.btn-der[data-panel=${document.body.dataset.pder}]`).click(); // Música o Capas lo taparían
    document.querySelectorAll('#segDer button').forEach(b => b.classList.toggle('activa', b.dataset.l === p));
    document.querySelectorAll('.lado-pag').forEach(x => { x.hidden = x.dataset.l !== p; });
    document.querySelectorAll('#estTabs button').forEach(b => b.classList.toggle('activa', b.dataset.e === s));
    document.querySelectorAll('.est-pag').forEach(x => { x.hidden = x.dataset.e !== s; });
  };
  document.querySelectorAll('#segDer button').forEach(b => b.onclick = () => verLado(b.dataset.l));
  document.querySelectorAll('#estTabs button').forEach(b => b.onclick = () => verLado('estilo', b.dataset.e));
  // «Para» sigue a lo que abres: una canción, la Biblia o lo demás
  window.ladoAlAbrir = p => { if (!p) return; para.value = p.tipo === 'cancion' ? 'canciones' : p.tipo === 'biblia' ? 'biblia' : 'todo'; marcarFondosLado(); };
  para.onchange = () => marcarFondosLado();

  // ---------------- fondos
  const rejilla = $('fondosLado');
  const claveF = f => f ? (f.tipo || '') + '|' + f.src : '';
  const obs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { obs.unobserve(e.target); ponerMini(e.target); } }), { root: rejilla, rootMargin: '150px' });
  const ponerMini = n => { n.firstElementChild.style.background = miniFondo(n._f, vivo.tema) + ' center / cover'; };
  const lista = () => [
    ...(D.medios || []).filter(m => m.tipo === 'imagen' || m.tipo === 'video').slice(0, 24).map(m => ({ src: m.src, tipo: m.tipo, nombre: m.titulo || m.nombre.replace(/\.[^.]+$/, '') })),
    ...(D.estudio || []).map(f => ({ tipo: 'estudio', src: f.id, nombre: f.nombre, diseno: f.diseno || f })),
    ...JC.FONDOS_ANIM.map(a => ({ tipo: 'anim', src: a.id, nombre: a.nombre })),
  ];
  let ultima = '';
  window.pintarFondosLado = forzar => {
    const l = lista(), k = JSON.stringify([l.map(claveF), vivo.tema && [vivo.tema.id, vivo.tema.colorFondo, vivo.tema.colorRef]]);
    if (k === ultima && !forzar) return marcarFondosLado();
    ultima = k; obs.disconnect();
    const delTema = el('button', { type: 'button', class: 'fondo-l', 'data-k': '', title: 'Usar el fondo que trae el tema', onclick: quitarFondo }, el('span', { class: 'fl-mini tema' }, icono('tema')), el('span', { text: 'El del tema' }));
    rejilla.replaceChildren(delTema, ...l.map(f => {
      const n = el('button', { type: 'button', class: 'fondo-l', 'data-k': claveF(f), title: f.nombre + (f.tipo === 'video' ? ' · video' : ''), onclick: () => elegir(f),
        oncontextmenu: e => { e.preventDefault(); menuCtx(e.clientX, e.clientY, [['👁', 'Ver en el Previo', () => verFondoEnPrevio(f, f.nombre)], ['▣', 'Usar de fondo para todo', () => usarFondo(f, 'todo')], ['♪', 'Solo en canciones', () => usarFondo(f, 'canciones')], ['▣', 'Solo en la Biblia', () => usarFondo(f, 'biblia')], null, ['⏰', 'Programar a una hora…', () => programarTarea({ nombre: f.nombre, tipo: 'fondo', fondo: f })], ['★', 'Agregar a favoritos', () => agregarFavorito({ nombre: f.nombre, tipo: 'fondo', fondo: f })]]); } },
        el('span', { class: 'fl-mini' }), el('span', { text: f.nombre }));
      n._f = f; obs.observe(n); return n;
    }));
    marcarFondosLado();
  };
  const elegir = f => preparando ? verFondoEnPrevio(f, f.nombre) : usarFondo(f, para.value);
  async function quitarFondo() {
    const cual = { canciones: { fondoCanciones: null }, biblia: { fondoBiblia: null }, todo: { fondo: null, fondoCanciones: null, fondoBiblia: null } }[para.value];
    // Si hay un fondo puesto para todo, también se quita: si no, seguiría saliendo ese
    await enviar({ ...cual, fondo: null, usarFondoTema: true, sinFondo: false }); avisar('Vuelve el fondo del tema');
  }
  window.marcarFondosLado = () => {
    const p = para.value, f = vivo.sinFondo ? undefined : (p === 'canciones' && vivo.fondoCanciones) || (p === 'biblia' && vivo.fondoBiblia) || vivo.fondo;
    const k = f === undefined ? null : claveF(f);
    rejilla.querySelectorAll('.fondo-l').forEach(n => n.classList.toggle('uso', n.dataset.k === k));
  };
  setInterval(() => { if (!document.hidden && D.medios) pintarFondosLado(); }, 1500);
  $('fondosTodos').onclick = () => { document.querySelector('#pestanas [data-p=medios]').click(); document.querySelector('#mediosCats [data-c=anim]').click(); };
  $('fondoSubir').onclick = () => $('archivoMedio').click();
  $('posLogo').onclick = () => $('btnLogos').click();

  // ---------------- nombres (tercio de abajo)
  const SEG = 8;
  const nombres = () => D.ajustes.nombres || [];
  const guardar = l => { D.ajustes.nombres = l; postJSON('/api/vivo', { nombres: l }).catch(e => avisar(e.message, true)); pintarNombres(); };
  window.mostrarNombre = n => { if (!n || !n.nombre) return; return enviar({ nombre: { nombre: n.nombre, cargo: n.cargo || '', hasta: Date.now() + SEG * 1000 } }); };
  const escrito = () => ({ nombre: $('nomNombre').value.trim(), cargo: $('nomCargo').value.trim() });
  $('nomMostrar').onclick = () => { const n = escrito(); if (!n.nombre) return avisar('Escribe el nombre', true); mostrarNombre(n); };
  $('nomGuardar').onclick = () => {
    const n = escrito(); if (!n.nombre) return avisar('Escribe el nombre', true);
    guardar([...nombres().filter(x => x.nombre !== n.nombre), n].slice(0, 60)); avisar(`${n.nombre} está guardado`);
  };
  $('nomQuitar').onclick = () => enviar({ nombre: null });
  function pintarNombres() {
    $('nomLista').replaceChildren(...nombres().map(n => el('li', {}, el('button', { type: 'button', class: 'nom-poner', title: 'Mostrar en la pantalla', onclick: () => mostrarNombre(n) }, el('b', { text: n.nombre }), n.cargo ? el('small', { text: n.cargo }) : null),
      el('button', { type: 'button', class: 'btn sutil redondo', title: 'Borrar', 'aria-label': 'Borrar ' + n.nombre, onclick: () => guardar(nombres().filter(x => x !== n)) }, icono('cerrar')))));
  }
  setInterval(() => { const n = vivo.nombre, hay = !!(n && n.hasta > Date.now()); $('nomQuitar').hidden = !hay; if (hay) $('nomQuitar').textContent = `Quitar a ${n.nombre}`; $('btnCintaVivo').textContent = vivo.cinta ? 'Actualizar' : 'Mostrar'; }, 400);

  // ---------------- franja
  let color = '';
  const valor = k => document.querySelector(`[data-franja=${k}] .activa`).dataset.v;
  window.franjaOpciones = () => ({ lugar: valor('lugar'), tam: Number(valor('tam')), color: color || undefined });
  document.querySelectorAll('[data-franja] button').forEach(b => b.onclick = () => { b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('activa', x === b)); });
  const COLORES = [['', 'El del tema'], ['#d6b26a', 'Dorado'], ['#e5484d', 'Rojo'], ['#4db8ff', 'Celeste'], ['#4ade80', 'Verde'], ['#ffffff', 'Blanco']];
  const pintarC = () => $('franjaColores').replaceChildren(...COLORES.map(([c, n]) => el('button', { type: 'button', class: c === color ? 'activo' : '', title: n, 'aria-label': n, style: c ? 'background:' + c : '', text: c ? '' : 'Tema', onclick: () => { color = c; pintarC(); } })));
  pintarC();

  window.iniciarLado = () => { pintarFondosLado(); pintarNombres(); verLado(); };
})();
