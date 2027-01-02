/* J.C. Lyrics · Barra de favoritos: lo que más usas, siempre a la vista y a un clic.
   Se agrega con clic derecho → «Agregar a favoritos» o arrastrando a la barra. */
(() => {
  const ICO = { cancion: 'cancion', biblia: 'biblia', anuncios: 'medios', texto: 'anuncio', diseno: 'diseno', fondo: 'fondo', tema: 'tema' };
  const lista = () => (D && D.ajustes && D.ajustes.favoritos) || [];
  const guardar = l => { D.ajustes.favoritos = l; enviar({ favoritos: l }); pintarFavoritos(); publicarPanel(); };
  const clave = f => JSON.stringify([f.tipo, f.item, f.fondo && f.fondo.src, f.valor]);
  const tipoDe = f => (f.tipo === 'item' ? f.item.tipo : f.tipo);
  // f: { nombre, tipo: 'item'|'fondo'|'tema', item | fondo | valor }
  window.agregarFavorito = f => {
    if (!f || !f.nombre) return;
    const l = lista();
    if (l.some(x => clave(x) === clave(f))) return avisar(`«${f.nombre}» ya está en favoritos`);
    if (l.length >= 40) return avisar('Ya tienes 40 favoritos. Quita alguno primero.', true);
    guardar([...l, f]); avisar(`${f.nombre} está en favoritos`);
  };
  window.usarFavorito = async f => {
    if (!f) return;
    try {
      if (f.tipo === 'fondo') return usarFondo(f.fondo, 'todo');
      if (f.tipo === 'tema') {
        const t = D.temas.find(x => x.id === f.valor); if (!t) return avisar('Ese tema ya no existe', true);
        const nota = await usarTema(t.id); return avisar('Tema en todo: ' + t.nombre + nota);
      }
      const p = await presDeItem(f.item); if (!p.diapos.length) return avisar('Ese favorito ya no existe', true);
      abrirPres(p); if (!preparando) alAire(p, p.objetivo || 0);
    } catch (e) { avisar(e.message, true); }
  };
  function alAireAhora(f) {
    if (f.tipo === 'fondo') return !!(vivo.fondo && !vivo.sinFondo && vivo.fondo.src === f.fondo.src);
    if (f.tipo === 'tema') return !!(vivo.tema && vivo.tema.id === f.valor && !vivo.temaCanciones);
    return !!(presVivo && mismoItem(f.item, itemDePres(presVivo)));
  }
  window.marcarFavoritos = () => { const l = lista(); document.querySelectorAll('.favoritos .fav[data-i]').forEach(n => { const f = l[n.dataset.i]; if (f) n.classList.toggle('al-aire', alAireAhora(f)); }); };
  const barra = $('favoritos');
  // Un versículo guardado, a un clic: en vivo sale al aire; en Preparar se ve en el Previo
  const chipVersiculo = v => el('button', { type: 'button', class: 'fav f-biblia', title: v.texto, text: v.cita, onclick: () => usarVersiculo(v, !preparando) });
  window.chipVersiculo = chipVersiculo;
  window.pintarFavoritos = () => {
    const l = lista();
    const botones = l.map((f, i) => {
      const n = el('button', { type: 'button', 'data-i': i, class: 'fav f-' + tipoDe(f), title: f.nombre + ' · clic: ' + (f.tipo === 'fondo' ? 'ponerlo de fondo' : f.tipo === 'tema' ? 'usar este tema en todo' : 'ponerlo al aire') + ' · clic derecho: más', onclick: () => usarFavorito(f),
        oncontextmenu: e => { e.preventDefault(); const mover = d => { const c = [...l], j = i + d; if (j < 0 || j >= c.length) return; [c[i], c[j]] = [c[j], c[i]]; guardar(c); };
          menuCtx(e.clientX, e.clientY, [['⏰', 'Programar a una hora…', () => programarTarea(f)], ['✎', 'Cambiar el nombre', async () => { const t = await preguntar('Nombre en la barra', f.nombre); if (t) guardar(l.map((x, k) => k === i ? { ...x, nombre: t.slice(0, 40) } : x)); }],
            ['←', 'Mover a la izquierda', () => mover(-1)], ['→', 'Mover a la derecha', () => mover(1)], null, ['×', 'Quitar de favoritos', () => guardar(l.filter((_, k) => k !== i)), 'peligro']]); } },
        icono(ICO[tipoDe(f)] || 'estrella'), el('span', { class: 'fav-n', text: f.nombre }));
      return n;
    });
    // Dos grupos: los versículos (con los guardados con su estrella) y todo lo demás
    const esVers = b => tipoDe(l[b.dataset.i]) === 'biblia', guardados = (D.ajustes.versiculos || []).slice(0, 12).map(chipVersiculo);
    $('favVers').replaceChildren(...botones.filter(esVers), ...guardados);
    $('favLista').replaceChildren(...botones.filter(b => !esVers(b)));
    $('favGrupoV').hidden = !$('favVers').children.length; $('favGrupoC').classList.toggle('nada', !$('favLista').children.length);
    barra.classList.toggle('nada', $('favGrupoV').hidden && !$('favLista').children.length);
    marcarFavoritos();
  };
  // Un elemento de las listas (canción, versículo, imagen…) convertido en favorito
  window.favDeItem = it => {
    if (it.tipo === 'anuncios' && it.medios.length === 1) {
      const m = D.medios.find(x => x.nombre === it.medios[0]);
      if (m && m.tipo !== 'youtube') return { nombre: it.titulo, tipo: 'fondo', fondo: { src: m.src, tipo: m.tipo, nombre: it.titulo } };
    }
    return { nombre: it.titulo, tipo: 'item', item: it };
  };
  barra.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes(TIPO_ARRASTRE)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; barra.classList.add('soltar'); } });
  barra.addEventListener('dragleave', e => { if (!barra.contains(e.relatedTarget)) barra.classList.remove('soltar'); });
  barra.addEventListener('drop', e => { barra.classList.remove('soltar'); const d = e.dataTransfer.getData(TIPO_ARRASTRE); if (!d) return; e.preventDefault(); try { agregarFavorito(favDeItem(JSON.parse(d))); } catch {} });
})();
// Mientras se arrastra algo, la barra de favoritos se muestra aunque esté vacía
addEventListener('dragstart', () => setTimeout(() => document.body.classList.add('arrastrando-algo')));
addEventListener('dragend', () => document.body.classList.remove('arrastrando-algo'));
