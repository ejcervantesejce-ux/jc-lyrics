/* J.C. Lyrics · Programar tarea: un video, una imagen, una cuenta regresiva o lo que sea, a una hora exacta.
   El servidor lleva el reloj (programadas.js); aquí se elige qué sale y se pone al aire cuando toca. */
(() => {
  let lista = [], cola = Promise.resolve();
  const AVISO = 30000; // medio minuto antes se avisa, por si hay que cancelarla
  const copia = x => JSON.parse(JSON.stringify(x));
  const pendientes = () => lista.filter(t => t.estado === 'pendiente');
  const horaTxt = ms => { const d = new Date(ms); return d.toLocaleTimeString('es-GT', { hour: 'numeric', minute: '2-digit', ...(d.getSeconds() ? { second: '2-digit' } : {}) }); };
  function diaTxt(ms) {
    const d0 = new Date(); d0.setHours(0, 0, 0, 0);
    const d1 = new Date(ms); d1.setHours(0, 0, 0, 0);
    const n = Math.round((d1 - d0) / 86400000);
    return n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : n === -1 ? 'Ayer' : new Date(ms).toLocaleDateString('es-GT', { weekday: 'long', day: 'numeric', month: 'long' });
  }
  function faltaTxt(ms) {
    const s = Math.max(0, Math.ceil((ms - Date.now()) / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
    return h >= 48 ? `faltan ${Math.floor(h / 24)} días` : h ? `faltan ${h} h ${m} min` : m ? `faltan ${m} min ${s % 60} s` : `faltan ${s} s`;
  }
  const pedirLista = async (url, op) => { recibirProgramadas((await pedir(url, op)).lista); };
  const mandar = (ruta, datos) => pedirLista('/api/programadas' + ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos) });
  const conAviso = fn => async () => { try { await fn(); } catch (e) { avisar(e.message, true); } };
  const quitar = t => conAviso(() => pedirLista('/api/programadas/' + encodeURIComponent(t.id), { method: 'DELETE' }));
  const yaMismo = t => conAviso(() => mandar('/ya', { id: t.id }));

  // ---------------- poner al aire cuando toca
  const ACCIONES_PROG = { limpiar: ['Limpiar todo', () => limpiarTodo()], negro: ['Pantalla negra', () => enviar({ negro: true })], sinNegro: ['Quitar la pantalla negra', () => enviar({ negro: false })] };
  async function presentar(t) {
    const f = t.tarea;
    if (f.tipo === 'accion') return ACCIONES_PROG[f.valor][1]();
    if (f.tipo === 'cuenta') { const { seg, ...opciones } = f.cuenta; return iniciarCuenta(t.hora + seg * 1000, opciones); } // termina exacta aunque empiece con un instante de retraso
    if (f.tipo === 'tema') { if (!D.temas.some(x => x.id === f.valor)) throw new Error('Ese tema ya no existe.'); return usarTema(f.valor); }
    if (f.tipo === 'fondo') {
      if (/^(imagen|video)$/.test(f.fondo.tipo) && !D.medios.some(m => m.src === f.fondo.src)) throw new Error('Ese archivo ya no está en Imágenes y videos.');
      return usarFondo(f.fondo, 'todo');
    }
    const p = await presDeItem(f.item);
    if (!p.diapos.length) throw new Error(f.item.tipo === 'anuncios' ? 'Ese archivo ya no está en Imágenes y videos.' : 'No hay nada que mostrar.');
    abrirPres(p); alAire(p, Math.max(0, p.objetivo || 0));
  }
  window.lanzarProgramada = id => {
    cola = cola.then(async () => {
      const { tarea: t } = await postJSON('/api/programadas/tomar', { id }); if (!t) return; // ya la tomó otra ventana
      try { await conPermiso(() => presentar(t)); avisar(`${t.tarea.nombre}`); }
      catch (e) { avisar(`No salió «${t.tarea.nombre}»: ${e.message}`, true); await postJSON('/api/programadas/fallo', { id, error: e.message }); }
    }).catch(() => {});
  };

  // ---------------- ventana con la lista
  let dlg = null;
  function abrirLista() {
    if (dlg) return;
    const d = dlg = el('dialog', { class: 'preguntar prog-dialogo' });
    d.addEventListener('close', () => { d.remove(); if (dlg === d) dlg = null; });
    document.body.append(d); pintarLista(); d.showModal();
  }
  function pintarLista() {
    if (!dlg) return;
    const fila = t => {
      const pend = t.estado === 'pendiente';
      return el('li', { class: 'prog-' + t.estado },
        el('div', { class: 'prog-hora' }, el('b', { text: horaTxt(t.hora) }), el('small', { text: diaTxt(t.hora) })),
        el('div', { class: 'prog-que' }, el('b', { text: t.tarea.nombre }),
          el('small', { text: pend ? faltaTxt(t.hora) : t.estado === 'hecha' ? 'Ya salió' : 'No salió: ' + t.error, 'data-falta': pend ? t.hora : null })),
        el('button', { type: 'button', class: 'btn mini', text: t.estado === 'hecha' ? 'Repetir ya' : 'Lanzar ya', onclick: yaMismo(t) }),
        el('button', { type: 'button', class: 'btn mini', text: pend ? 'Editar' : 'Otra hora', onclick: () => { dlg.close(); formulario(t.tarea, pend ? t : null); } }),
        el('button', { type: 'button', class: 'btn mini peligro', text: '×', title: 'Quitar', 'aria-label': 'Quitar ' + t.tarea.nombre, onclick: quitar(t) }));
    };
    const pasadas = lista.filter(t => t.estado !== 'pendiente').reverse();
    dlg.replaceChildren(el('h3', { text: 'Tareas programadas' }),
      pendientes().length ? el('ul', { class: 'prog-lista' }, pendientes().map(fila)) : el('p', { class: 'pista', text: 'No hay nada programado. También puedes hacer clic derecho en un video, una imagen, una canción o lo que quieras y elegir «Programar a una hora…».' }),
      ...(pasadas.length ? [el('h4', { text: 'Ya pasaron' }), el('ul', { class: 'prog-lista' }, pasadas.map(fila))] : []),
      el('p', { class: 'pista', text: 'J.C. Lyrics tiene que estar abierta a esa hora.' }),
      el('div', { class: 'botones' }, el('button', { type: 'button', class: 'btn primario', text: 'Programar tarea', onclick: () => { dlg.close(); formulario(); } }), el('span', { class: 'flex' }), el('button', { type: 'button', class: 'btn', text: 'Cerrar', onclick: () => dlg.close() })));
  }

  // ---------------- ventana para programar
  const item = it => ({ nombre: it.titulo, tipo: 'item', item: it });
  // Cada clase de tarea: [valor, nombre, tarea]
  const CLASES = {
    medio: ['Video o imagen (pantalla completa)', () => D.medios.map(m => item({ tipo: 'anuncios', medios: [m.nombre], titulo: m.titulo || m.nombre }))],
    cuenta: ['Cuenta regresiva'],
    cancion: ['Canción', () => D.canciones.map(c => item({ tipo: 'cancion', id: c.id, titulo: c.titulo }))],
    cita: ['Versículo'],
    texto: ['Texto o aviso'],
    diseno: ['Diseño', () => (D.disenos || []).map(d => item({ tipo: 'diseno', id: d.id, titulo: d.titulo || d.nombre || 'Diseño' }))],
    servicio: ['Algo del servicio', () => D.servicio.items.map(it => item(copia(it)))],
    fondo: ['Fondo (la letra sigue igual)', () => [...D.medios.filter(m => m.tipo !== 'youtube').map(m => ({ tipo: m.tipo, src: m.src, nombre: m.titulo || m.nombre })), ...(D.estudio || []).map(f => ({ tipo: 'estudio', src: f.id, nombre: f.nombre, diseno: f.diseno })), ...JC.FONDOS_ANIM.map(a => ({ tipo: 'anim', src: a.id, nombre: a.nombre }))].map(fondo => ({ nombre: fondo.nombre, tipo: 'fondo', fondo }))],
    tema: ['Tema', () => D.temas.map(t => ({ nombre: t.nombre, tipo: 'tema', valor: t.id }))],
    accion: ['Limpiar o pantalla negra', () => Object.entries(ACCIONES_PROG).map(([valor, [nombre]]) => ({ nombre, tipo: 'accion', valor }))],
  };
  const dos = n => String(n).padStart(2, '0');
  const fechaISO = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
  const nombreCuenta = s => 'Cuenta regresiva de ' + (s % 60 ? `${Math.floor(s / 60)}:${dos(s % 60)}` : `${s / 60} min`);

  // elegida: lo que se marcó con clic derecho. editar: la tarea que se está cambiando.
  function formulario(elegida = null, editar = null) {
    const esCuenta = elegida && elegida.tipo === 'cuenta';
    const clase = el('select', {}, elegida && !esCuenta ? el('option', { value: 'elegida', text: elegida.nombre }) : null,
      ...Object.entries(CLASES).map(([v, [n]]) => el('option', { value: v, text: n })));
    if (esCuenta) clase.value = 'cuenta';
    const c0 = esCuenta ? elegida.cuenta : null;
    const min = el('input', { type: 'number', min: 0, max: 600, value: c0 ? Math.floor(c0.seg / 60) : 5 }), seg = el('input', { type: 'number', min: 0, max: 59, value: c0 ? c0.seg % 60 : 0 });
    const tit = el('input', { value: c0 ? c0.titulo : $('cuentaTitulo').value, list: 'titulosCuenta', maxlength: 80 });
    const cual = el('select'), cita = el('input', { placeholder: 'Juan 3:16' }), texto = el('textarea', { rows: 3, placeholder: '¡Bienvenidos!' });
    const inicial = new Date(editar ? editar.hora : Math.ceil((Date.now() + 60000) / 300000) * 300000);
    const hora = el('input', { type: 'time', step: 1, required: true, value: `${dos(inicial.getHours())}:${dos(inicial.getMinutes())}:${dos(inicial.getSeconds())}` });
    const dia = el('input', { type: 'date', required: true, min: fechaISO(new Date()), value: fechaISO(inicial) });
    let diaPropio = !!editar, opciones = [];
    const resumen = el('p', { class: 'prog-resumen', role: 'status' });
    const campos = el('div');
    const segundos = () => Math.max(0, Number(min.value) || 0) * 60 + Math.max(0, Math.min(59, Number(seg.value) || 0));
    function cuando() {
      if (!hora.value || !dia.value) return NaN;
      const [h, m, s = 0] = hora.value.split(':').map(Number), [a, me, d] = dia.value.split('-').map(Number);
      return new Date(a, me - 1, d, h, m, s).getTime();
    }
    function pintarResumen() {
      // Si no se eligió el día, una hora que ya pasó es la de mañana
      if (!diaPropio && hora.value) { const hoy = new Date(); dia.value = fechaISO(hoy); if (cuando() <= Date.now()) { hoy.setDate(hoy.getDate() + 1); dia.value = fechaISO(hoy); } }
      const t = cuando(), mal = !(t > Date.now());
      resumen.classList.toggle('mal', mal);
      resumen.textContent = Number.isNaN(t) ? 'Elige la hora.' : mal ? 'Esa hora ya pasó.' : `${diaTxt(t)} a las ${horaTxt(t)} · ${faltaTxt(t)}` + (clase.value === 'cuenta' ? `. Llega a cero a las ${horaTxt(t + segundos() * 1000)}` : '');
    }
    function pintarCampos() {
      const v = clase.value;
      if (v === 'elegida') campos.replaceChildren();
      else if (v === 'cuenta') campos.replaceChildren(el('div', { class: 'prog-fila' }, el('label', {}, 'Minutos', min), el('label', {}, 'Segundos', seg)), el('label', {}, 'Título', tit),
        el('p', { class: 'pista', text: 'El estilo y el mensaje final son los que tienes elegidos en Cuenta regresiva.' }));
      else if (v === 'cita') campos.replaceChildren(el('label', {}, 'Cita', cita));
      else if (v === 'texto') campos.replaceChildren(el('label', {}, 'Texto', texto));
      else {
        opciones = CLASES[v][1]();
        cual.replaceChildren(...opciones.map((o, i) => el('option', { value: i, text: o.nombre })));
        campos.replaceChildren(opciones.length ? el('label', {}, 'Cuál', cual) : el('p', { class: 'pista', text: 'Todavía no tienes nada de esto.' }));
      }
      pintarResumen();
    }
    async function tarea() {
      const v = clase.value;
      if (v === 'elegida') return elegida;
      if (v === 'cuenta') {
        const s = segundos(); if (s < 5) throw new Error('La cuenta regresiva debe durar al menos 5 segundos.');
        return { nombre: nombreCuenta(s), tipo: 'cuenta', cuenta: { ...(c0 || opcionesCuenta()), seg: s, titulo: tit.value.trim() } };
      }
      if (v === 'cita') {
        const ver = $('selVersion').value; if (!ver) throw new Error('Primero importa una Biblia.');
        if (!cita.value.trim()) throw new Error('Escribe la cita.');
        return item(itemDePres(await presDeBiblia(cita.value.trim(), ver, $('selVersion2').value)));
      }
      if (v === 'texto') { const t = texto.value.trim(); if (!t) throw new Error('Escribe el texto.'); return item({ tipo: 'texto', texto: t, ref: '', titulo: t.split('\n')[0].slice(0, 40) }); }
      const o = opciones[Number(cual.value)]; if (!o) throw new Error('Elige qué se va a presentar.');
      return o;
    }
    const d = el('dialog', { class: 'preguntar prog-dialogo' }, el('form', { onsubmit: async e => {
      e.preventDefault();
      try {
        const t = await tarea(), h = cuando();
        if (!(h > Date.now())) { pintarResumen(); throw new Error('Esa hora ya pasó.'); }
        await mandar('', { id: editar ? editar.id : undefined, hora: h, tarea: t });
        d.close(); avisar(`${t.nombre}: ${diaTxt(h).toLowerCase()} a las ${horaTxt(h)}`);
      } catch (er) { resumen.classList.add('mal'); resumen.textContent = er.message; }
    } }, el('h3', { text: editar ? 'Cambiar la tarea' : 'Programar tarea' }),
      el('label', {}, 'Qué se presenta', clase), campos,
      el('div', { class: 'prog-fila' }, el('label', {}, 'Hora (con segundos)', hora), el('label', {}, 'Día', dia)),
      resumen,
      el('div', { class: 'botones' }, el('button', { type: 'button', class: 'btn sutil', text: 'Ver lo programado', onclick: () => { d.close(); abrirLista(); } }), el('span', { class: 'flex' }),
        el('button', { type: 'button', class: 'btn', text: 'Cancelar', onclick: () => d.close() }), el('button', { type: 'submit', class: 'btn primario', text: editar ? 'Guardar' : 'Programar' }))));
    clase.onchange = pintarCampos; dia.oninput = () => { diaPropio = true; pintarResumen(); };
    for (const x of [hora, min, seg]) x.oninput = pintarResumen;
    const cada = setInterval(() => { if (!resumen.classList.contains('mal')) pintarResumen(); }, 1000);
    d.addEventListener('close', () => { clearInterval(cada); d.remove(); });
    pintarCampos(); document.body.append(d); d.showModal(); (elegida ? hora : clase).focus();
  }
  // f: { nombre, tipo: 'item'|'fondo'|'tema'|'cuenta', item | fondo | valor | cuenta }, igual que un favorito
  window.programarTarea = f => formulario(f ? copia(f) : null);

  // ---------------- aviso de lo que está por salir, y próxima hora en el botón
  const avisos = el('div', { class: 'prog-avisos' });
  document.body.append(avisos);
  let puestos = '';
  function pulso() {
    const p = pendientes(), prox = p[0];
    $('progProxima').textContent = prox ? (diaTxt(prox.hora) === 'Hoy' ? '' : diaTxt(prox.hora).split(' ')[0] + ' ') + horaTxt(prox.hora) + (p.length > 1 ? ` +${p.length - 1}` : '') : '';
    const cerca = p.filter(t => t.hora - Date.now() < AVISO), clave = JSON.stringify(cerca.map(t => [t.id, t.hora, t.tarea.nombre]));
    if (clave !== puestos) {
      puestos = clave;
      avisos.replaceChildren(...cerca.map(t => el('div', { class: 'prog-aviso', role: 'status' }, el('div', {}, el('small', { text: faltaTxt(t.hora), 'data-falta': t.hora }), el('b', { text: t.tarea.nombre })),
        el('button', { type: 'button', class: 'btn mini vivo', text: 'Lanzar ya', onclick: yaMismo(t) }), el('button', { type: 'button', class: 'btn mini', text: 'Cancelar', onclick: quitar(t) }))));
    }
    document.querySelectorAll('.prog-aviso [data-falta], .prog-dialogo [data-falta]').forEach(n => { n.textContent = faltaTxt(Number(n.dataset.falta)); });
  }
  window.recibirProgramadas = l => { lista = l; pintarLista(); pulso(); };
  setInterval(pulso, 500);

  $('btnProgramar').onclick = () => lista.length ? abrirLista() : formulario();
  $('btnCuentaProgramar').onclick = () => {
    const s = Math.max(5, (Number($('cuentaMin').value) || 0) * 60 + (Number($('cuentaSeg').value) || 0));
    formulario({ nombre: nombreCuenta(s), tipo: 'cuenta', cuenta: { ...opcionesCuenta(), seg: s } });
  };
  // Clic derecho donde no hay otro menú: programar cualquier cosa
  addEventListener('contextmenu', e => {
    if (e.defaultPrevented || e.target.closest('input, textarea, select, [contenteditable], dialog, a')) return;
    e.preventDefault();
    menuCtx(e.clientX, e.clientY, [['⏰', 'Programar tarea…', () => formulario()], ...(lista.length ? [['☰', 'Ver lo programado', abrirLista]] : [])]);
  });
  // Por si el servidor avisó antes de que cargara esta parte
  pedirLista('/api/programadas').catch(() => {});
})();
