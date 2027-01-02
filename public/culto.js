/* J.C. Lyrics · Antes del culto (anuncios que salen solos a su hora) y Equipo (quién sirve cada día). */
(() => {
  const clave = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hoy = () => clave(new Date());
  const corta = f => f ? new Date(f + 'T12:00:00').toLocaleDateString('es-GT', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/,|\./g, '') : 'Sin fecha';
  const h12 = h => { const [a, b] = h.split(':').map(Number); return `${a % 12 || 12}:${String(b).padStart(2, '0')}`; };
  const aLas = h => { const [a, b] = h.split(':').map(Number), d = new Date(); d.setHours(a, b, 0, 0); return d.getTime(); };
  const existe = x => x.medio ? D.medios.find(m => m.nombre === x.medio) : (D.disenos || []).find(d => d.id === x.diseno);

  // ---------------- el reloj: qué anuncio toca se calcula con la hora, así dos paneles abiertos coinciden
  let jugando = null, parados = new Set(); // jugando: { k, i, n, t }
  const id = (s, a) => [s.id, s.fecha, a.desde, a.hasta].join('|');
  const esNuestro = e => e.medio ? vivo.anuncio && vivo.anuncio.src === existe(e).src : !!(vivo.diseno && vivo.diseno.antes === e.diseno);
  const hayAlgo = () => !!(vivo.texto || vivo.anuncio || vivo.diseno || cuentaCorre() || vivo.negro);
  const mandar = e => { const x = existe(e); return conPermiso(() => enviar(e.medio ? { anuncio: { src: x.src, tipo: x.tipo, miniatura: x.miniatura }, texto: null, diseno: null, negro: false, siguiente: '' } : { diseno: { pagina: presDiseno(x).diapos[0].pagina, antes: e.diseno, n: Date.now() }, anuncio: null, texto: null, negro: false, siguiente: '' })); };
  function latido() {
    const s = D.servicio, a = s && s.antes; pintarPieServicio();
    if (!a || !a.activo || !a.desde || !a.hasta || s.fecha !== hoy()) { jugando = null; return; }
    const k = id(s, a), ini = aLas(a.desde), fin = aLas(a.hasta), t = Date.now(), l = a.elementos.filter(existe);
    if (jugando && jugando.k === k && t >= fin) { jugando = null; parados.add(k); return terminar(a); }
    if (t < ini || t >= fin || !l.length || parados.has(k)) return;
    const i = Math.floor((t - ini) / (a.segundos * 1000)) % l.length;
    if (!jugando) {
      if (l.some(esNuestro)) { jugando = { k, i, t }; return; } // otro panel ya lo está pasando
      if (hayAlgo()) return;                                    // hay algo puesto a mano: no se tapa
      jugando = { k, i, t }; mandar(l[i]); return avisar('Empezaron los anuncios de antes del culto');
    }
    // Si alguien puso otra cosa o limpió la pantalla, los anuncios ya no vuelven solos
    if (t - jugando.t > 2000 && !l.some(esNuestro)) { jugando = null; parados.add(k); return avisar('Los anuncios de antes del culto se detuvieron'); }
    if (i !== jugando.i && l.length > 1) { jugando = { k, i, t }; mandar(l[i]); }
  }
  function terminar(a) {
    if (a.fin === 'nada') return;
    conPermiso(async () => { await enviar({ anuncio: null, diseno: null }); if (a.fin === 'cuenta') iniciarCuenta(Date.now() + 5 * 60000); });
  }
  setInterval(() => { if (D.servicio && D.servicio.id) latido(); }, 1000);

  window.pintarPieServicio = () => {
    const s = D.servicio, a = s.antes, ya = a && parados.has(id(s, a));
    $('antesTxt').textContent = jugando ? 'Saliendo ahora' : a && a.activo && a.elementos.length ? ya && s.fecha === hoy() ? 'Ya terminó' : `${a.elementos.length === 1 ? '1 anuncio' : a.elementos.length + ' anuncios'} de ${h12(a.desde)} a ${h12(a.hasta)}` : 'Anuncios que salen solos';
    $('btnAntes').classList.toggle('saliendo', !!jugando);
    const e = Object.values(s.equipo || {}).filter(Boolean); $('equipoTxt').textContent = e.length ? [...new Set(e)].join(', ') : 'Quién sirve ese día';
  };

  // ---------------- ventana de Antes del culto
  $('btnAntes').onclick = () => {
    const s = D.servicio, a = { activo: true, desde: '', hasta: '', segundos: 10, fin: 'cuenta', elementos: [], ...(s.antes || {}) };
    a.desde ||= '09:30'; a.hasta ||= '09:55'; a.elementos = [...a.elementos];
    const de = x => x.medio ? 'm|' + x.medio : 'd|' + x.diseno, tiene = x => a.elementos.findIndex(y => de(y) === de(x));
    const fecha = el('input', { type: 'date', value: s.fecha || hoy() }), desde = el('input', { type: 'time', value: a.desde }), hasta = el('input', { type: 'time', value: a.hasta });
    const cada = el('select', {}, ...[5, 8, 10, 15, 20, 30].map(n => el('option', { value: n, text: `${n} segundos` }))); cada.value = [5, 8, 10, 15, 20, 30].includes(a.segundos) ? a.segundos : 10;
    const fin = el('select', {}, el('option', { value: 'cuenta', text: 'Empieza una cuenta regresiva de 5 minutos' }), el('option', { value: 'fondo', text: 'Queda solo el fondo' }), el('option', { value: 'nada', text: 'Se queda el último anuncio' })); fin.value = a.fin;
    const todo = [...(D.disenos || []).map(d => ({ diseno: d.id, n: d.nombre || d.titulo || 'Diseño', d })), ...D.medios.filter(m => m.tipo === 'imagen' || m.tipo === 'video').map(m => ({ medio: m.nombre, n: m.titulo || m.nombre, m }))];
    const rej = el('div', { class: 'antes-rej' });
    const pintar = () => rej.replaceChildren(...(todo.length ? todo.map(x => { const i = tiene(x); return el('button', { type: 'button', class: i >= 0 ? 'si' : '', 'aria-pressed': i >= 0, onclick: () => { if (i >= 0) a.elementos.splice(i, 1); else a.elementos.push(x.medio ? { medio: x.medio } : { diseno: x.diseno }); pintar(); } },
      el('span', { class: 'ar-img' }, x.d ? miniatura(presDiseno(x.d).diapos[0].pagina) : x.m.tipo === 'video' ? el('video', { src: x.m.src + '#t=1', preload: 'metadata', muted: true }) : el('img', { src: x.m.src, loading: 'lazy', alt: '' }), i >= 0 ? el('i', { text: i + 1 }) : null), el('span', { text: x.n })); }) : [el('p', { class: 'pista', text: 'Todavía no hay imágenes ni anuncios. Súbelos en Multimedia o créalos en Anuncios.' })]));
    const guardar = activo => {
      if (activo && !a.elementos.length) return avisar('Toca los anuncios que quieres que salgan', true);
      if (activo && !(desde.value && hasta.value && desde.value < hasta.value)) return avisar('Revisa las horas: debe terminar después de empezar', true);
      if (activo && !fecha.value) return avisar('Elige el día', true);
      s.antes = { ...a, activo, desde: desde.value, hasta: hasta.value, segundos: Number(cada.value), fin: fin.value }; if (activo) s.fecha = fecha.value;
      parados.delete(id(s, s.antes)); guardarServicio(); pintarPieServicio(); d.close();
      if (activo) avisar(`Listo: salen solos el ${corta(s.fecha)} a las ${h12(s.antes.desde)}, con J.C. Lyrics abierta`); else if (jugando) { jugando = null; conPermiso(() => enviar({ anuncio: null, diseno: null })); }
    };
    const d = el('dialog', { class: 'ventana dlg-antes', 'aria-label': 'Antes del culto' },
      el('div', { class: 'serv-cab' }, el('h2', { text: 'Antes del culto' }), el('span', { class: 'flex' }), el('button', { type: 'button', class: 'btn sutil redondo', 'aria-label': 'Cerrar', onclick: () => d.close() }, icono('cerrar'))),
      el('p', { class: 'pista', text: 'Mientras llega la gente, tus anuncios salen solos uno tras otro. Si pones otra cosa al aire, se detienen.' }),
      el('div', { class: 'antes-datos' }, el('label', {}, 'Día', fecha), el('label', {}, 'Empieza', desde), el('label', {}, 'Termina', hasta), el('label', {}, 'Cada uno dura', cada), el('label', {}, 'Al terminar', fin)),
      el('b', { text: 'Toca los que quieres, en orden' }), rej,
      el('div', { class: 'botones' }, s.antes && s.antes.activo ? el('button', { type: 'button', class: 'btn', text: jugando ? 'Detener y apagar' : 'Apagar', onclick: () => guardar(false) }) : null, el('span', { class: 'flex' }), el('button', { type: 'button', class: 'btn', text: 'Cancelar', onclick: () => d.close() }), el('button', { type: 'button', class: 'btn primario', text: 'Guardar', onclick: () => guardar(true) })));
    d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal(); pintar();
  };

  // ---------------- Equipo
  const FUNCIONES = ['Predica', 'Dirige la alabanza', 'Músicos', 'Sonido', 'Pantallas', 'Transmisión', 'Bienvenida'];
  $('btnEquipo').onclick = () => {
    const eq = D.ajustes.equipo = { funciones: FUNCIONES, ...(D.ajustes.equipo || {}) };
    const servs = [D.servicio, ...(D.servicios || [])].filter(s => s === D.servicio || (s.fecha && s.fecha >= hoy())).sort((a, b) => (a.fecha || '0').localeCompare(b.fecha || '0')).slice(0, 5);
    const ajustar = () => postJSON('/api/vivo', { equipo: eq }).catch(e => avisar(e.message, true));
    const guardar = async s => {
      if (s === D.servicio) { guardarServicio(); return pintarPieServicio(); }
      try { const r = await postJSON('/api/servicios', { accion: 'editar', id: s.id, titulo: s.titulo, fecha: s.fecha, equipo: s.equipo }); D.servicios = r.servicios.map(x => x.id === s.id ? s : x); } catch (e) { avisar(e.message, true); }
    };
    const gente = el('datalist', { id: 'equipoGente' });
    const nombres = () => gente.replaceChildren(...[...new Set([D.servicio, ...(D.servicios || [])].flatMap(s => Object.values(s.equipo || {})).concat((D.ajustes.nombres || []).map(n => n.nombre)))].filter(Boolean).map(n => el('option', { value: n })));
    const tabla = el('table', { class: 'equipo' });
    const pintar = () => { nombres(); tabla.replaceChildren(el('thead', {}, el('tr', {}, el('th'), ...servs.map(s => el('th', {}, el('b', { text: s.titulo }), el('small', { text: corta(s.fecha) }))), el('th'))),
      el('tbody', {}, ...eq.funciones.map(f => el('tr', {}, el('th', { text: f }), ...servs.map(s => el('td', {}, el('input', { list: 'equipoGente', value: (s.equipo || {})[f] || '', maxlength: 120, placeholder: '—', 'aria-label': `${f}, ${s.titulo}`, onchange: e => { s.equipo = { ...(s.equipo || {}), [f]: e.target.value.trim() }; if (!s.equipo[f]) delete s.equipo[f]; guardar(s); nombres(); } }))),
        el('td', {}, el('button', { type: 'button', class: 'btn sutil mini redondo', title: 'Quitar esta función', 'aria-label': 'Quitar ' + f, onclick: () => { eq.funciones = eq.funciones.filter(x => x !== f); ajustar(); pintar(); } }, icono('cerrar'))))))); };
    const texto = () => servs.filter(s => Object.keys(s.equipo || {}).length).map(s => `*${s.titulo}*${s.fecha ? ` (${corta(s.fecha)})` : ''}\n` + eq.funciones.filter(f => s.equipo[f]).map(f => `${f}: ${s.equipo[f]}`).join('\n')).join('\n\n');
    const d = el('dialog', { class: 'ventana dlg-equipo', 'aria-label': 'Equipo' },
      el('div', { class: 'serv-cab' }, el('h2', { text: 'Equipo' }), el('span', { class: 'flex' }), el('button', { type: 'button', class: 'btn sutil redondo', 'aria-label': 'Cerrar', onclick: () => d.close() }, icono('cerrar'))),
      el('p', { class: 'pista', text: 'Quién sirve en cada servicio. Los próximos se preparan en Servicios. Se guarda solo.' }), el('div', { class: 'equipo-caja' }, tabla), gente,
      el('div', { class: 'botones' }, el('button', { type: 'button', class: 'btn', onclick: async () => { const f = await preguntar('Nombre de la función'); if (f && !eq.funciones.includes(f)) { eq.funciones = [...eq.funciones, f]; ajustar(); pintar(); } } }, icono('agregar'), 'Otra función'), el('span', { class: 'flex' }),
        el('button', { type: 'button', class: 'btn primario', text: 'Copiar para WhatsApp', onclick: () => { const t = texto(); if (!t) return avisar('Todavía no hay nadie anotado', true); navigator.clipboard?.writeText(t); avisar('Copiado. Pégalo en el grupo.'); } })));
    d.addEventListener('close', () => d.remove()); pintar(); document.body.append(d); d.showModal();
  };
})();
