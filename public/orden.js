/* J.C. Lyrics · Las partes de la canción: botones para saltar, el orden en que se canta en cada culto y los acordes del editor. */
(() => {
  const tono = n => { const t = normal(n || '').replace(/[^a-z]/g, ''); return ['precoro', 'coro', 'verso', 'puente'].find(k => t.startsWith(k)) || 'otra'; };
  const punto = n => el('i', { class: 'pt ' + tono(n) });

  // ---------------- la fila de partes (o cuántos versículos por pantalla)
  let tramos = [];
  window.pintarPartes = () => {
    const c = $('partes'); tramos = [];
    c.hidden = !pres || !/^(cancion|biblia)$/.test(pres.tipo); if (c.hidden) return c.replaceChildren();
    if (pres.tipo === 'biblia') return c.replaceChildren(el('span', { class: 'pista', text: 'Versículos por pantalla' }), el('div', { class: 'seg chico' }, ...[1, 2, 3].map(n => el('button', { type: 'button', class: (pres.grupo || 1) === n ? 'activa' : '', text: n, onclick: () => ponerPorPantalla(n) }))));
    pres.diapos.forEach((d, i) => { const u = tramos[tramos.length - 1]; if (!u || u.tramo !== d.tramo) tramos.push({ tramo: d.tramo, desde: i, hasta: i, nombre: d.etiqueta }); else u.hasta = i; });
    c.replaceChildren(...(tramos.length > 1 || tramos[0] && tramos[0].nombre ? tramos.map(t => el('button', { type: 'button', class: 'parte', 'data-desde': t.desde, 'data-hasta': t.hasta, title: preparando ? 'Ver en el Previo' : 'Poner al aire', onclick: () => tocarDiapo(t.desde) }, punto(t.nombre), t.nombre || `Parte ${t.desde + 1}`)) : []),
      el('button', { type: 'button', class: 'parte orden' + (pres.orden ? ' puesto' : ''), title: 'En qué orden se canta en este culto', onclick: abrirOrden }, pres.orden ? 'Orden de hoy…' : 'Orden…'));
  };
  window.marcarPartes = () => {
    const v = document.querySelector('.diapo.vivo'), i = v ? Number(v.dataset.i) : -1;
    $('partes').querySelectorAll('.parte[data-desde]').forEach(b => b.classList.toggle('vivo', i >= Number(b.dataset.desde) && i <= Number(b.dataset.hasta)));
  };

  // ---------------- ventana del orden
  function abrirOrden() {
    const cancion = D.canciones.find(c => c.id === pres.id); if (!cancion) return;
    const partes = partesDeCancion(cancion), p = pres, idx = idxServicioSel;
    const escrita = () => { const l = []; for (const d of diaposDeCancion(cancion)) { const x = partes.find(q => q.diapos.some(y => y.texto === d.texto && (y.etiqueta || '') === (d.etiqueta || ''))); if (x && !(l.length && l[l.length - 1].t === d.tramo && l[l.length - 1].parte === x.clave)) l.push({ parte: x.clave, n: 1, t: d.tramo }); } return l.map(({ parte, n }) => ({ parte, n })); };
    let orden = p.orden ? p.orden.map(o => ({ ...o })) : escrita(), cambiado = !!p.orden, arr = -1;
    const izq = el('div', { class: 'or-lista' }), der = el('ol', { class: 'or-lista' });
    const poner = x => { orden.push({ parte: x.clave, n: 1 }); cambiado = true; pintar(); der.scrollTop = der.scrollHeight; };
    function pintar() {
      der.replaceChildren(...(orden.length ? orden.map((o, i) => el('li', { class: 'or-fila', draggable: 'true', title: 'Arrastra para cambiar el orden',
        ondragstart: e => { arr = i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', o.parte); }, ondragend: () => { arr = -1; },
        ondragover: e => { if (arr >= 0) e.preventDefault(); }, ondrop: e => { e.preventDefault(); if (arr < 0 || arr === i) return; const [m] = orden.splice(arr, 1); orden.splice(i, 0, m); cambiado = true; pintar(); } },
        el('span', { class: 'or-n', text: i + 1 }), punto(o.parte), el('b', { text: o.parte }), el('span', { class: 'flex' }),
        o.n > 1 ? el('button', { type: 'button', class: 'or-veces', title: 'Una vez menos', text: `${o.n} veces`, onclick: () => { o.n--; cambiado = true; pintar(); } }) : null,
        el('button', { type: 'button', class: 'btn sutil mini', text: 'Repetir', onclick: () => { o.n = Math.min(9, (o.n || 1) + 1); cambiado = true; pintar(); } }),
        el('button', { type: 'button', class: 'btn sutil mini redondo', title: 'Subir', 'aria-label': 'Subir ' + o.parte, disabled: i === 0, onclick: () => { [orden[i - 1], orden[i]] = [orden[i], orden[i - 1]]; cambiado = true; pintar(); } }, icono('subirFila')),
        el('button', { type: 'button', class: 'btn sutil mini redondo', title: 'Quitar', 'aria-label': 'Quitar ' + o.parte, onclick: () => { orden.splice(i, 1); cambiado = true; pintar(); } }, icono('cerrar')))) : [el('li', { class: 'pista', text: 'Toca las partes de la izquierda en el orden en que se cantan.' })]));
      guardar.disabled = !orden.length;
    }
    izq.append(...partes.map(x => el('button', { type: 'button', class: 'or-fila', title: 'Agregar al final', onclick: () => poner(x) }, punto(x.nombre), el('span', { class: 'or-t' }, el('b', { text: x.clave }), el('small', { text: sinAst(x.diapos[0].texto).split('\n')[0] })), icono('agregar'))));
    const coro = partes.find(x => tono(x.nombre) === 'coro');
    const conCoro = el('button', { type: 'button', class: 'btn mini', text: 'Coro después de cada verso', hidden: !coro, onclick: () => { orden = partes.filter(x => x !== coro).flatMap(x => tono(x.nombre) === 'precoro' ? [{ parte: x.clave, n: 1 }] : [{ parte: x.clave, n: 1 }, { parte: coro.clave, n: 1 }]); cambiado = true; pintar(); } });
    const guardar = el('button', { type: 'button', class: 'btn primario', text: 'Guardar orden', onclick: () => { d.close(); aplicar(p, cancion, cambiado ? orden : undefined, idx); } });
    const d = el('dialog', { class: 'ventana dlg-orden', 'aria-label': 'Orden de la canción' },
      el('div', { class: 'serv-cab' }, el('h2', { text: '¿En qué orden la van a cantar?' }), el('span', { class: 'flex' }), el('button', { type: 'button', class: 'btn sutil redondo', 'aria-label': 'Cerrar', onclick: () => d.close() }, icono('cerrar'))),
      el('p', { class: 'pista', text: `${cancion.titulo}. Solo cambia en este servicio; la letra guardada queda igual.` }),
      el('div', { class: 'or-cols' }, el('div', {}, el('div', { class: 'or-cab' }, el('b', { text: 'Partes de la canción' })), izq), el('div', {}, el('div', { class: 'or-cab' }, el('b', { text: 'Así se canta' }), el('span', { class: 'flex' }), conCoro), der)),
      el('div', { class: 'botones' }, el('span', { class: 'flex' }), el('button', { type: 'button', class: 'btn', text: 'Como está escrita', onclick: () => { d.close(); aplicar(p, cancion, undefined, idx); } }), guardar));
    d.addEventListener('close', () => d.remove()); pintar(); document.body.append(d); d.showModal();
  }
  function aplicar(p, cancion, orden, idx) {
    const items = D.servicio.items, es = it => it && it.tipo === 'cancion' && it.id === p.id;
    let i = es(items[idx]) ? idx : items.findIndex(it => mismoItem(it, itemDePres(p))); if (i < 0) i = items.findIndex(es);
    const nueva = presCancion(cancion, orden), alAireEsta = presVivo && presVivo.tipo === 'cancion' && mismoItem(itemDePres(presVivo), itemDePres(p));
    if (i >= 0) { if (orden) items[i].orden = orden; else delete items[i].orden; guardarServicio(); }
    // Si se está cantando, sigue en la misma diapositiva y solo cambia lo que viene
    if (alAireEsta && idxVivo >= 0) {
      const t = presVivo.diapos[idxVivo].texto, cerca = nueva.diapos.map((d, k) => d.texto === t ? k : -1).filter(k => k >= 0).sort((a, b) => Math.abs(a - idxVivo) - Math.abs(b - idxVivo))[0];
      presVivo = nueva; idxVivo = cerca ?? -1; nueva.objetivo = cerca ?? 0; if (ultimoVivo) ultimoVivo = { p: nueva, i: Math.max(0, idxVivo) };
      enviar({ siguiente: textoDiapo(nueva.diapos[idxVivo + 1]) });
    }
    abrirPres(nueva, i);
    avisar(!orden ? 'Se canta como está escrita' : i >= 0 ? 'Orden guardado para este servicio' : 'Orden puesto. Agrega la canción al servicio para que se guarde.');
  }

  // ---------------- acordes escritos arriba de la letra → dentro de la letra
  window.acordesALaLetra = texto => {
    const L = texto.replace(/\r/g, '').split('\n'), out = [];
    const soloAcordes = l => l.trim() && l.trim().split(/\s+/).every(x => RE_ACORDE.test(x) || /^[|\-–]$/.test(x));
    for (let i = 0; i < L.length; i++) {
      const sig = L[i + 1];
      if (!soloAcordes(L[i]) || !sig || !sig.trim() || soloAcordes(sig) || /^\s*\[[^\]]+\]\s*$/.test(sig)) { out.push(L[i]); continue; }
      let r = sig.replace(/\s+$/, ''); const ac = [...L[i].matchAll(/\S+/g)].filter(m => RE_ACORDE.test(m[0]));
      for (const m of ac.reverse()) { if (m.index > r.length) r = r.padEnd(m.index); r = r.slice(0, m.index) + `[${m[0]}]` + r.slice(m.index); }
      out.push(r); i++;
    }
    return out.join('\n');
  };
  const b = el('button', { type: 'button', class: 'btn mini', title: 'Si pegaste la letra con los acordes arriba de cada línea, los mete en su lugar. No se proyectan: los ven los músicos en su celular.', onclick: () => {
    const antes = $('cLetra').value, r = acordesALaLetra(antes);
    if (r === antes) return avisar('No encontré líneas de acordes arriba de la letra. También puedes escribirlos así: [Re]Santo, [La]santo', true);
    $('cLetra').value = r; $('cLetra').dispatchEvent(new Event('input')); avisar('Acordes en su lugar. En la pantalla no salen: los ven los músicos.');
  } }, icono('musica'), 'Acordes');
  $('cDesdeArchivo').insertAdjacentElement('afterend', b);
})();
