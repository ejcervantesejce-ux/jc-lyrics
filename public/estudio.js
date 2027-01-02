/* J.C. Lyrics · Estudio de fondos: diseñar, guardar, usar y grabar fondos en movimiento */
(() => {
  const E = JC.ESTUDIO;
  if (!E) return;
  const dlg = $('dlgEstudio');
  let diseno = E.normalizar(), editando = null, parar = null, formato = 'h', miniT = 0;
  D.estudio = D.estudio || [];

  // ---------- vista en vivo
  function montarVista() {
    if (parar) parar();
    const c = $('esLienzo');
    const nuevo = c.cloneNode(); c.replaceWith(nuevo); // un lienzo nuevo por si cambia el formato
    const [w, h] = formato === 'v' ? [540, 960] : [960, 540];
    $('esVista').classList.toggle('vertical', formato === 'v');
    parar = JC.fondoEstudio(nuevo, diseno, { ancho: w, alto: h, exacto: true });
  }
  const refrescar = () => { if (parar && parar.actualizar) parar.actualizar(diseno); else montarVista(); };

  // ---------- controles
  function pintarLooks() {
    $('esLooks').replaceChildren(...E.LOOKS.map(l => {
      const b = el('button', { type: 'button', class: 'es-look' + (l.id === diseno.look ? ' sel' : ''), title: l.nombre, onclick: () => { diseno.look = l.id; marcar(); refrescar(); } },
        el('img', { alt: '' }), el('span', { text: l.nombre }));
      b.dataset.id = l.id;
      return b;
    }));
    pintarMinis();
  }
  // Las miniaturas de los estilos usan tus colores (se dibujan de a poco para no trabar)
  function pintarMinis() {
    const n = ++miniT;
    const botones = [...$('esLooks').children];
    let i = 0;
    const paso = () => {
      if (n !== miniT || i >= botones.length) return;
      const b = botones[i++];
      b.querySelector('img').src = JC.miniaturaEstudio({ ...diseno, look: b.dataset.id, texto: {} }, 192, 108);
      requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  }
  function pintarPaletas() {
    $('esPaletas').replaceChildren(...E.PALETAS.map(p => el('button', { type: 'button', class: 'es-paleta', title: p.nombre, onclick: () => { diseno.colores = p.colores.slice(); ponerColores(); refrescar(); pintarMinis(); } },
      ...p.colores.map(c => { const i = el('i'); i.style.background = c; return i; }), el('span', { text: p.nombre }))));
  }
  function ponerColores() { diseno.colores.forEach((c, i) => { $('esC' + i).value = c; }); }
  [0, 1, 2, 3].forEach(i => { $('esC' + i).oninput = e => { diseno.colores[i] = e.target.value; refrescar(); clearTimeout(pintarMinis._t); pintarMinis._t = setTimeout(pintarMinis, 400); }; });

  const rangos = [['esVel', 'vel'], ['esEscala', 'escala'], ['esDetalle', 'detalle'], ['esBrillo', 'brillo'], ['esGiro', 'giro']];
  rangos.forEach(([id, k]) => { $(id).oninput = e => { diseno[k] = Number(e.target.value); if (k === 'vel') $('esVelN').textContent = velTxt(); refrescar(); if (k !== 'vel') { clearTimeout(pintarMinis._t); pintarMinis._t = setTimeout(pintarMinis, 400); } }; });
  const velTxt = () => diseno.vel === 0 ? 'Quieto' : diseno.vel < .7 ? 'Lento' : diseno.vel <= 1.3 ? 'Normal' : 'Rápido';

  function pintarAcabados() {
    $('esAcabados').replaceChildren(...E.ACABADOS.filter(a => a.id).map(a => el('button', { type: 'button', text: a.nombre, class: (a.id === diseno.acabado || a.id === diseno.acabado2) ? 'activo' : '', onclick: () => {
      if (diseno.acabado === a.id) { diseno.acabado = diseno.acabado2; diseno.acabado2 = ''; }
      else if (diseno.acabado2 === a.id) diseno.acabado2 = '';
      else if (!diseno.acabado) diseno.acabado = a.id;
      else { diseno.acabado2 = diseno.acabado; diseno.acabado = a.id; }
      pintarAcabados(); refrescar();
    } })));
  }
  function pintarTextos() {
    $('esTextos').replaceChildren(...E.TEXTOS.filter(t => t.id).map(t => el('button', { type: 'button', text: t.nombre, class: diseno.texto.estilo === t.id ? 'activo' : '', onclick: () => {
      diseno.texto.estilo = diseno.texto.estilo === t.id ? '' : t.id;
      if (diseno.texto.estilo && !diseno.texto.palabra) { diseno.texto.palabra = 'SANTO'; $('esPalabra').value = 'SANTO'; }
      pintarTextos(); montarVista();
    } })));
  }
  $('esPalabra').oninput = e => { diseno.texto.palabra = e.target.value; if (diseno.texto.palabra && !diseno.texto.estilo) { diseno.texto.estilo = 'grande'; pintarTextos(); } clearTimeout($('esPalabra')._t); $('esPalabra')._t = setTimeout(montarVista, 250); };
  $('esFuente').onchange = e => { diseno.texto.fuente = e.target.value; cargarFuente().then(montarVista); };
  const cargarFuente = () => { if (JC.asegurarCSS) JC.asegurarCSS(); const f = diseno.texto.fuente || 'Montserrat'; return document.fonts ? Promise.race([document.fonts.load(`800 100px "${f}"`), new Promise(r => setTimeout(r, 2500))]).catch(() => {}) : Promise.resolve(); };

  function marcar() {
    document.querySelectorAll('#esLooks .es-look').forEach(b => b.classList.toggle('sel', b.dataset.id === diseno.look));
  }
  function ponerTodo() {
    $('esNombre').value = editando ? editando.nombre : '';
    ponerColores();
    rangos.forEach(([id, k]) => { $(id).value = diseno[k]; });
    $('esVelN').textContent = velTxt();
    $('esPalabra').value = diseno.texto.palabra || '';
    $('esFuente').value = diseno.texto.fuente || 'Montserrat';
    pintarLooks(); pintarAcabados(); pintarTextos(); montarVista();
    if (diseno.texto.palabra) cargarFuente().then(montarVista);
  }
  $('esFuente').replaceChildren(...(JC.FUENTES || []).map(f => { const n = Array.isArray(f) ? f[0] : (f.nombre || f); return new Option(n, n); }));
  document.querySelectorAll('.es-formato button').forEach(b => b.onclick = () => { formato = b.dataset.f; document.querySelectorAll('.es-formato button').forEach(x => x.classList.toggle('activa', x === b)); montarVista(); });
  $('esAzar').onclick = () => { const texto = diseno.texto; diseno = E.aleatorio(); diseno.texto = texto; editando = null; ponerTodo(); };

  // ---------- mis fondos
  function pintarMios() {
    const lista = D.estudio || [];
    $('esMios').replaceChildren(...(lista.length ? lista.map(f => el('div', { class: 'es-mio' + (editando && editando.id === f.id ? ' sel' : '') },
      el('img', { src: JC.miniaturaEstudio(f.diseno, 160, 90), title: 'Abrir para cambiarlo', onclick: () => { editando = f; diseno = E.normalizar(JSON.parse(JSON.stringify(f.diseno))); ponerTodo(); pintarMios(); } }),
      el('span', { text: f.nombre }),
      el('button', { type: 'button', class: 'x', title: 'Borrar', text: '×', onclick: async () => { if (!confirm(`¿Borrar «${f.nombre}»?`)) return; D.estudio = (await pedir('/api/estudio/' + encodeURIComponent(f.id), { method: 'DELETE' })).estudio; if (editando && editando.id === f.id) editando = null; pintarMios(); pintarRejillaEstudio(); } })))
      : [el('p', { class: 'pista', text: 'Aquí aparecen los fondos que guardes.' })]));
  }
  async function guardar() {
    const nombre = $('esNombre').value.trim() || (E.LOOKS.find(l => l.id === diseno.look) || {}).nombre || 'Mi fondo';
    const r = await postJSON('/api/estudio', { id: editando && editando.id, nombre, diseno, creado: editando && editando.creado });
    D.estudio = r.estudio; editando = r.fondo; $('esNombre').value = r.fondo.nombre;
    pintarMios(); pintarRejillaEstudio();
    return r.fondo;
  }
  $('esGuardar').onclick = async () => { try { const f = await guardar(); avisar(`«${f.nombre}» guardado en tus fondos`); } catch (e) { avisar(e.message, true); } };
  const usar = f => usarFondo({ tipo: 'estudio', src: f.id, nombre: f.nombre, diseno: f.diseno }, 'todo');
  $('esUsar').onclick = async () => { try { const f = await guardar(); usar(f); avisar('Fondo en pantalla: ' + f.nombre); } catch (e) { avisar(e.message, true); } };
  $('esTema').onclick = async () => {
    try {
      const f = await guardar();
      const base = { ...(vivo.tema || {}) };
      delete base.id; delete base.incluido; delete base.categoria;
      const [c0, , c2, c3] = diseno.colores;
      const tema = { ...base, nombre: f.nombre, fondo: 'estudio:' + f.id, fondoVertical: '', estudio: f.diseno, colorFondo: c0, colorRef: c2, colorLuz2: c3, estilo: { ...(base.estilo || {}), acento: c3 } };
      const r = await postJSON('/api/temas', tema);
      D.temas = r.temas;
      const nota = await usarTema(r.tema.id);
      avisar(`Tema «${r.tema.nombre}» creado y en uso en todo${nota}`);
    } catch (e) { avisar(e.message, true); }
  };

  // ---------- grabar un video que se repite sin cortes
  $('esGrabar').onclick = async () => {
    if (!window.MediaRecorder) return avisar('Esta computadora no puede grabar video desde la app', true);
    const dur = Number($('esDur').value) || 20;
    const [w, h] = formato === 'v' ? [1080, 1920] : [1920, 1080];
    const c = document.createElement('canvas');
    const vel = Math.max(.05, Number(diseno.vel ?? 1) || .05);
    const motor = JC.fondoEstudio(c, { ...diseno }, { ancho: w, alto: h, exacto: true, manual: true, grabar: true, lazo: dur * vel });
    if (!motor || !motor.cuadro) return avisar('No se pudo preparar la grabación', true);
    const tipos = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
    const mime = tipos.find(t => MediaRecorder.isTypeSupported(t)) || '';
    const stream = c.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: 14e6 });
    const partes = []; rec.ondataavailable = e => e.data.size && partes.push(e.data);
    const barra = $('esProgreso'); barra.hidden = false; $('esGrabar').disabled = true;
    const fin = new Promise(ok => { rec.onstop = ok; });
    rec.start(500);
    const t0 = performance.now();
    await new Promise(ok => {
      const paso = () => {
        const t = (performance.now() - t0) / 1000;
        motor.cuadro(Math.min(t, dur));
        barra.firstElementChild.style.width = Math.min(100, t / dur * 100) + '%';
        if (t >= dur) return ok();
        requestAnimationFrame(paso);
      };
      requestAnimationFrame(paso);
    });
    rec.stop(); await fin; motor.parar(); stream.getTracks().forEach(t => t.stop());
    barra.hidden = true; $('esGrabar').disabled = false;
    const ext = (rec.mimeType || mime).includes('mp4') ? 'mp4' : 'webm';
    const nombre = ($('esNombre').value.trim() || 'Fondo del Estudio').replace(/[^\p{L}\p{N} _-]/gu, '') + (formato === 'v' ? ' vertical' : '') + '.' + ext;
    const blob = new Blob(partes, { type: ext === 'mp4' ? 'video/mp4' : 'video/webm' });
    try {
      D.medios = (await pedir('/api/medios', { method: 'POST', headers: { 'x-nombre': encodeURIComponent(nombre) }, body: blob })).medios;
      if (window.pintarMedios) pintarMedios();
      avisar(`Video «${nombre}» guardado en Imágenes y videos`);
    } catch (e) { avisar('No se pudo guardar el video: ' + e.message, true); }
  };

  // ---------- abrir y cerrar
  window.abrirEstudio = (f) => {
    editando = f || null;
    diseno = E.normalizar(f ? JSON.parse(JSON.stringify(f.diseno)) : (diseno && diseno.look ? diseno : E.aleatorio()));
    if (!dlg.open) dlg.showModal();
    pintarPaletas(); pintarMios(); ponerTodo();
  };
  $('esCerrar').onclick = () => dlg.close();
  dlg.addEventListener('close', () => { if (parar) parar(); parar = null; miniT++; });

  // ---------- en la pestaña Imágenes y videos
  function pintarRejillaEstudio() {
    const r = $('rejillaEstudio'); if (!r) return;
    const lista = D.estudio || [];
    r.replaceChildren(...(lista.length ? lista.map(f => {
      const item = el('div', { class: 'medio-item', title: 'Clic: ponerlo de fondo (la letra sigue igual) · 👁: verlo en el Previo · clic derecho: más', onclick: () => { usar(f); avisar('Fondo: ' + f.nombre); },
        oncontextmenu: e => { e.preventDefault(); menuCtx(e.clientX, e.clientY, [['▣', 'Usar de fondo para todo', () => { usar(f); avisar('Fondo: ' + f.nombre); }], ['♪', 'Usar de fondo solo en canciones', () => usarFondo({ tipo: 'estudio', src: f.id, nombre: f.nombre, diseno: f.diseno }, 'canciones')], ['⏰', 'Programar a una hora…', () => programarTarea({ nombre: f.nombre, tipo: 'fondo', fondo: { tipo: 'estudio', src: f.id, nombre: f.nombre, diseno: f.diseno } })], ['★', 'Agregar a favoritos', () => agregarFavorito({ nombre: f.nombre, tipo: 'fondo', fondo: { tipo: 'estudio', src: f.id, nombre: f.nombre, diseno: f.diseno } })], ['✎', 'Abrir en el Estudio', () => abrirEstudio(f)], null, ['×', 'Borrar', async () => { if (!confirm(`¿Borrar «${f.nombre}»?`)) return; D.estudio = (await pedir('/api/estudio/' + encodeURIComponent(f.id), { method: 'DELETE' })).estudio; pintarRejillaEstudio(); }, 'peligro']]); } },
        el('img', { src: JC.miniaturaEstudio(f.diseno, 240, 135), loading: 'lazy' }), el('span', { class: 'n', text: f.nombre }),
        el('button', { type: 'button', class: 'btn mini ver-previo', text: 'Previo', title: 'Ver en el Previo, con su movimiento', onclick: e => { e.stopPropagation(); window.verFondoEnPrevio && verFondoEnPrevio({ tipo: 'estudio', src: f.id, nombre: f.nombre, diseno: f.diseno }, f.nombre); } }));
      return item;
    }) : [el('p', { class: 'pista', text: 'Diseña tus propios fondos en movimiento con el Estudio.' })]));
  }
  window.pintarRejillaEstudio = pintarRejillaEstudio;
  setTimeout(pintarRejillaEstudio, 300);
})();
