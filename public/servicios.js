/* J.C. Lyrics · Servicios preparados: cada servicio tiene nombre, fecha y su propia lista.
   Se arma días antes, se revisa que no falte nada y se abre el día que toca. Cambiar de servicio no toca lo que está al aire. */
(() => {
  const dia = f => new Date(f + 'T12:00:00');
  const clave = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hoy = () => clave(new Date());
  const enPalabras = f => dia(f).toLocaleDateString('es-GT', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
  const proximoDomingo = () => { const d = new Date(); d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7)); return clave(d); };
  const puntos = s => s.items.length === 1 ? '1 punto' : `${s.items.length} puntos`;
  const todos = () => [D.servicio, ...(D.servicios || [])];
  // Primero lo que viene (lo más cercano arriba), después los que no tienen fecha y al final los que ya pasaron
  const orden = (a, b) => {
    const g = s => !s.fecha ? 1 : s.fecha >= hoy() ? 0 : 2, x = g(a) - g(b);
    return x || (g(a) === 2 ? b.fecha.localeCompare(a.fecha) : (a.fecha || a.titulo).localeCompare(b.fecha || b.titulo));
  };

  async function mandar(orden) {
    await guardarServicioYa();
    const antes = D.servicio.id, r = await postJSON('/api/servicios', orden);
    D.servicio = r.servicio; D.servicios = r.servicios;
    if (D.servicio.id !== antes) idxServicioSel = -1;
    pintarServicio(); avisoServicioDeHoy();
  }

  // ---------------- revisar que no falte nada antes de empezar
  async function revisar(s) {
    const faltas = [];
    for (const it of s.items) {
      try {
        if (it.tipo === 'anuncios') { const no = it.medios.filter(n => !D.medios.some(m => m.nombre === n)); if (no.length) throw new Error(`no está el archivo ${no.join(', ')}`); }
        if (it.tipo === 'biblia' && !D.biblias.some(b => b.abrev === it.version)) throw new Error(`La versión ${it.version} no está en esta computadora.`);
        if (!(await presDeItem(it)).diapos.length) throw new Error('No tiene letra ni contenido.');
      } catch (e) { faltas.push(`${it.titulo}: ${e.message}`); }
    }
    return faltas;
  }

  // ---------------- nombre, fecha y de dónde copiar
  function formulario({ titulo, s, copiarDe = '' }) {
    return new Promise(ok => {
      const nombreDe = f => f ? enPalabras(f).replace(/^./, c => c.toUpperCase()) : 'Servicio';
      const fecha = el('input', { type: 'date', value: s ? s.fecha : proximoDomingo() });
      const nombre = el('input', { value: s ? s.titulo : nombreDe(fecha.value), maxlength: 80 });
      let propio = !!s; nombre.oninput = () => { propio = true; };
      fecha.onchange = () => { if (!propio) nombre.value = nombreDe(fecha.value); };
      const conPuntos = todos().filter(x => x.items.length).sort(orden);
      const copia = s || !conPuntos.length ? null : el('select', {}, el('option', { value: '', text: 'Una lista vacía' }), ...conPuntos.map(x => el('option', { value: x.id, text: `Copia de «${x.titulo}» (${puntos(x)})` })));
      if (copia) copia.value = copiarDe;
      let res = null;
      const d = el('dialog', { class: 'preguntar serv-form' }, el('form', { onsubmit: e => { e.preventDefault(); res = { titulo: nombre.value.trim() || nombreDe(fecha.value), fecha: fecha.value, copiarDe: copia ? copia.value : '' }; d.close(); } },
        el('h3', { text: titulo }), el('label', {}, 'Fecha', fecha), el('label', {}, 'Nombre', nombre), copia ? el('label', {}, 'Empezar con', copia) : null,
        el('div', { class: 'botones' }, el('span', { class: 'flex' }), el('button', { type: 'button', class: 'btn', text: 'Cancelar', onclick: () => d.close() }), el('button', { type: 'submit', class: 'btn primario', text: s ? 'Guardar' : 'Crear' }))));
      d.addEventListener('close', () => { d.remove(); ok(res); });
      document.body.append(d); d.showModal();
    });
  }

  // ---------------- la ventana con todos los servicios
  const cuerpo = el('div', { class: 'serv-lista' });
  const ventana = el('dialog', { class: 'ventana serv-dlg', 'aria-label': 'Servicios preparados' },
    el('div', { class: 'serv-cab' }, el('h2', { text: 'Servicios preparados' }), el('span', { class: 'flex' }), el('button', { type: 'button', class: 'btn primario', text: '+ Preparar otro', onclick: () => nuevo() })),
    el('p', { class: 'pista', text: 'Se guardan solos mientras los armas. Abrir otro no cambia lo que está al aire.' }), cuerpo,
    el('div', { class: 'botones' }, el('span', { class: 'flex' }), el('button', { type: 'button', class: 'btn', text: 'Cerrar', onclick: () => ventana.close() })));
  document.body.append(ventana);
  const conAviso = fn => async () => { try { await fn(); } catch (e) { avisar(e.message, true); } };
  const nuevo = (copiarDe) => conAviso(async () => {
    const r = await formulario({ titulo: 'Preparar un servicio', copiarDe }); if (!r) return;
    await mandar({ accion: 'nuevo', ...r }); ventana.close(); avisar(`«${D.servicio.titulo}» está abierto: agrégale canciones y versículos`);
  })();
  function fila(s) {
    const abierto = s === D.servicio, res = el('div', { class: 'serv-res', role: 'status', hidden: true });
    const b = (text, fn, clase = '') => el('button', { type: 'button', class: 'btn mini ' + clase, text, onclick: conAviso(fn) });
    return el('div', { class: 'serv-fila' + (abierto ? ' abierto' : '') + (s.fecha && s.fecha < hoy() ? ' pasado' : '') },
      el('div', { class: 'serv-datos' }, el('b', { text: s.titulo }), s.fecha === hoy() ? el('i', { class: 'serv-marca', text: 'HOY' }) : null, abierto ? el('i', { class: 'serv-marca ab', text: 'ABIERTO' }) : null,
        el('div', { class: 'pista', text: `${s.fecha ? enPalabras(s.fecha) : 'Sin fecha'} · ${puntos(s)}` })),
      el('div', { class: 'serv-bot' },
        abierto ? null : b('Abrir', async () => { await mandar({ accion: 'abrir', id: s.id }); ventana.close(); avisar(`Abierto: ${s.titulo}`); }, 'primario'),
        b('Revisar', async () => {
          res.hidden = false; res.className = 'serv-res'; res.textContent = 'Revisando…';
          if (!s.items.length) { res.textContent = 'Todavía no tiene nada.'; return; }
          const f = await revisar(s); res.classList.add(f.length ? 'mal' : 'bien');
          res.replaceChildren(...(f.length ? f.map(t => el('div', { text: '⚠ ' + t })) : [`✓ Todo está listo (${puntos(s)})`]));
        }),
        b('Nombre y fecha', async () => { const r = await formulario({ titulo: 'Nombre y fecha', s }); if (r) { await mandar({ accion: 'editar', id: s.id, titulo: r.titulo, fecha: r.fecha }); pintar(); } }),
        b('Copiar', () => nuevo(s.id)),
        b('Borrar', async () => { if (s.items.length && !confirm(`¿Borrar «${s.titulo}»? No se puede recuperar.`)) return; await mandar({ accion: 'borrar', id: s.id }); pintar(); }, 'peligro')), res);
  }
  const pintar = () => cuerpo.replaceChildren(...todos().sort(orden).map(fila));
  $('btnServicios').onclick = () => { pintar(); ventana.showModal(); };

  // ---------------- si hoy toca otro servicio, se ofrece abrirlo
  window.avisoServicioDeHoy = () => {
    const s = D.servicio.fecha === hoy() ? null : (D.servicios || []).find(x => x.fecha === hoy());
    const b = $('servHoy'); b.hidden = !s; if (!s) return;
    b.textContent = `Hoy toca «${s.titulo}» · Abrir`;
    b.onclick = conAviso(() => mandar({ accion: 'abrir', id: s.id }));
  };
  setInterval(() => D.servicio && avisoServicioDeHoy(), 60000);
})();
