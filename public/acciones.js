/* J.C. Lyrics · Acciones: un botón (o una tecla, o el celular) que hace varias cosas en orden. */
(() => {
  const lista = () => D.ajustes.acciones || [];
  const guardar = () => { postJSON('/api/vivo', { acciones: D.ajustes.acciones }).catch(e => avisar(e.message, true)); publicarPanel(); };
  const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const DE_FABRICA = () => [
    { id: 'alabanza', nombre: 'Empieza la alabanza', tecla: '', pasos: [{ tipo: 'musica', valor: 'bajar' }, { tipo: 'pantalla', valor: 'fondo' }, { tipo: 'servicio', valor: 'siguiente' }] },
    { id: 'predica', nombre: 'Empieza la prédica', tecla: '', pasos: [{ tipo: 'musica', valor: 'bajar' }, { tipo: 'pantalla', valor: 'fondo' }, { tipo: 'nombre', valor: '' }, { tipo: 'tiempo', valor: '40' }] },
    { id: 'ofrenda', nombre: 'Ofrenda', tecla: '', pasos: [{ tipo: 'pantalla', valor: 'fondo' }, { tipo: 'musica', valor: 'tocar' }] },
    { id: 'termina', nombre: 'Termina el culto', tecla: '', pasos: [{ tipo: 'tiempo', valor: '0' }, { tipo: 'pantalla', valor: 'logo' }, { tipo: 'musica', valor: 'tocar' }] },
  ];
  const min = l => l.map(n => [String(n), n === 1 ? '1 minuto' : `${n} minutos`]);
  const fondos = () => [...D.medios.filter(m => m.tipo === 'imagen' || m.tipo === 'video').map(m => ({ src: m.src, tipo: m.tipo, nombre: m.titulo || m.nombre })), ...JC.FONDOS_ANIM.map(a => ({ tipo: 'anim', src: a.id, nombre: a.nombre }))];
  // Cada paso: nombre, ícono, opciones (o texto libre) y lo que hace
  const PASOS = {
    musica: { nombre: 'Música de fondo', ic: 'musica', ops: () => [['bajar', 'Bajar poco a poco'], ['pausar', 'Pausar de una vez'], ['tocar', 'Tocar']], hacer: v => musicaTodo(v) },
    pantalla: { nombre: 'Pantalla', ic: 'imagen', ops: () => [['fondo', 'Solo el fondo, sin letra'], ['logo', 'El logo en grande'], ['negro', 'Negra']], hacer: pantalla },
    fondo: { nombre: 'Cambiar el fondo', ic: 'fondo', ops: () => fondos().map(f => [f.tipo + '|' + f.src, f.nombre]), hacer: v => { const f = fondos().find(x => x.tipo + '|' + x.src === v); if (!f) throw new Error('ese fondo ya no existe'); return enviar({ fondo: f, fondoCanciones: null, fondoBiblia: null, usarFondoTema: true, sinFondo: false }); } },
    tema: { nombre: 'Cambiar el tema', ic: 'tema', ops: () => D.temas.map(t => [t.id, t.nombre]), hacer: v => usarTema(v) },
    servicio: { nombre: 'Servicio', ic: 'alservicio', ops: () => [['siguiente', 'Poner lo que sigue al aire'], ['abrir', 'Solo abrir lo que sigue']], hacer: seguir },
    nombre: { nombre: 'Mostrar nombre', ic: 'perfil', vacio: 'Guarda nombres en Nombres', ops: () => (D.ajustes.nombres || []).map(n => [n.nombre, `${n.nombre}, 8 segundos`]), hacer: v => mostrarNombre((D.ajustes.nombres || []).find(n => n.nombre === v)) },
    tiempo: { nombre: 'Tiempo de la prédica', ic: 'reloj', ops: () => [...min([20, 30, 40, 45, 50, 60]), ['0', 'Quitar el tiempo']], hacer: v => enviar({ cronometro: Number(v) ? { desde: Date.now(), meta: Number(v) } : null }) },
    aviso: { nombre: 'Aviso al escenario', ic: 'escenario', libre: 'Escribe el aviso', hacer: v => v && avisarEscenario(v) },
    cuenta: { nombre: 'Cuenta regresiva', ic: 'cuenta', ops: () => min([1, 3, 5, 10, 15]), hacer: v => iniciarCuenta(Date.now() + Number(v) * 60000) },
    esperar: { nombre: 'Esperar', ic: 'cuenta', ops: () => [2, 4, 6, 8, 10, 15, 30].map(n => [String(n), `${n} segundos`]), hacer: v => new Promise(ok => setTimeout(ok, Number(v) * 1000)) },
  };
  async function pantalla(v) {
    if (v === 'negro') return enviar({ negro: true });
    await limpiarTodo();
    const centro = (vivo.logoCfg || {}).posicion === 'centro';
    if (v === 'logo') return enviar({ negro: false, logo: true, logoCfg: { posicion: 'centro' } });
    return enviar({ negro: false, sinFondo: false, ...(centro ? { logo: false } : {}) });
  }
  async function seguir(v) {
    const n = D.servicio.items; let i = presVivo || ultimoVivo ? n.findIndex(x => mismoItem(x, itemDePres(presVivo || ultimoVivo.p))) : -1;
    if (i < 0) i = idxServicioSel - 1;
    i = Math.max(0, i + 1); if (!n[i]) throw new Error('no hay más en el servicio');
    const p = await presDeItem(n[i]); abrirPres(p, i); if (v === 'siguiente') alAire(p, p.objetivo || 0);
  }
  let corriendo = 0;
  window.ejecutarAccion = async a => {
    if (!a) return;
    if (sinAire()) return avisarPreparar();
    const esta = ++corriendo, conP = permisoAire > 0, fallas = []; // otra acción detiene la que estaba esperando
    avisar(a.nombre);
    for (const p of a.pasos) {
      if (esta !== corriendo) return;
      const t = PASOS[p.tipo]; if (!t) continue;
      try { await (conP ? conPermiso(() => t.hacer(p.valor)) : t.hacer(p.valor)); } catch (e) { fallas.push(`${t.nombre}: ${e.message}`); }
    }
    if (fallas.length) avisar(fallas.join(' · '), true);
  };

  // ---------------- el botón de arriba: un toque y se hace
  $('btnAcciones').onclick = () => {
    const r = $('btnAcciones').getBoundingClientRect();
    menuCtx(r.left, r.bottom + 6, [...lista().map(a => ['▶', a.nombre + (a.tecla ? `  (${mostrarTecla(a.tecla)})` : ''), () => ejecutarAccion(a)]), ...(lista().length ? [null] : []), ['✎', 'Cambiar o crear acciones…', () => abrir()]]);
  };

  // ---------------- ventana para armarlas
  let sel = '';
  const cuerpo = el('div', { class: 'ac-cols' });
  const ventana = el('dialog', { class: 'ventana dlg-acciones', 'aria-label': 'Acciones' },
    el('div', { class: 'serv-cab' }, el('h2', { text: 'Acciones' }), el('span', { class: 'flex' }), el('button', { type: 'button', class: 'btn sutil redondo', 'aria-label': 'Cerrar', onclick: () => ventana.close() }, icono('cerrar'))),
    el('p', { class: 'pista', text: 'Varias cosas con un solo toque, desde la computadora o el celular. Se guardan solas.' }), cuerpo);
  document.body.append(ventana);
  function abrir() { if (!lista().some(a => a.id === sel)) sel = (lista()[0] || {}).id || ''; pintar(); ventana.showModal(); }
  const pasosTxt = n => n === 1 ? '1 paso' : `${n} pasos`;
  function pintar() {
    const a = lista().find(x => x.id === sel), cambio = () => { guardar(); pintar(); };
    const izq = el('div', { class: 'ac-lista' }, ...lista().map(x => el('button', { type: 'button', class: x.id === sel ? 'activa' : '', onclick: () => { sel = x.id; pintar(); } }, el('b', { text: x.nombre }), el('small', { text: pasosTxt(x.pasos.length) }))),
      el('button', { type: 'button', class: 'nueva', onclick: () => { const n = { id: nuevoId(), nombre: 'Nueva acción', tecla: '', pasos: [] }; lista().push(n); sel = n.id; cambio(); cuerpo.querySelector('.ac-nombre').select(); } }, icono('agregar'), 'Nueva acción'));
    if (!a) return cuerpo.replaceChildren(izq, el('p', { class: 'pista', text: 'Crea una acción para empezar.' }));
    const fila = (p, i) => {
      const t = PASOS[p.tipo]; if (!t) return null;
      let campo;
      if (t.libre) campo = el('input', { value: p.valor || '', placeholder: t.libre, maxlength: 80, onchange: e => { p.valor = e.target.value.trim(); guardar(); } });
      else {
        const ops = t.ops(); campo = el('select', { 'aria-label': t.nombre, onchange: e => { p.valor = e.target.value; guardar(); } }, ...(ops.some(o => o[0] === p.valor) ? [] : [el('option', { value: p.valor || '', text: ops.length ? 'Elige…' : t.vacio || 'Nada que elegir' })]), ...ops.map(([v, n]) => el('option', { value: v, text: n })));
        campo.value = p.valor || '';
      }
      return el('li', {}, el('span', { class: 'or-n', text: i + 1 }), icono(t.ic), el('b', { text: t.nombre }), campo,
        el('button', { type: 'button', class: 'btn sutil mini redondo', title: 'Subir', 'aria-label': 'Subir ' + t.nombre, disabled: i === 0, onclick: () => { [a.pasos[i - 1], a.pasos[i]] = [a.pasos[i], a.pasos[i - 1]]; cambio(); } }, icono('subirFila')),
        el('button', { type: 'button', class: 'btn sutil mini redondo', title: 'Quitar', 'aria-label': 'Quitar ' + t.nombre, onclick: () => { a.pasos.splice(i, 1); cambio(); } }, icono('cerrar')));
    };
    const agregar = el('button', { type: 'button', class: 'btn', onclick: () => { sel2.hidden = false; agregar.hidden = true; sel2.focus(); } }, icono('agregar'), 'Agregar paso');
    const sel2 = el('select', { hidden: true, 'aria-label': 'Qué paso agregar', onchange: e => { const t = PASOS[e.target.value], o = t.ops ? t.ops()[0] : null; a.pasos.push({ tipo: e.target.value, valor: o ? o[0] : '' }); cambio(); } }, el('option', { value: '', text: '¿Qué hace?' }), ...Object.entries(PASOS).map(([k, t]) => el('option', { value: k, text: t.nombre })));
    cuerpo.replaceChildren(izq, el('div', { class: 'ac-edit' },
      el('div', { class: 'ac-cab' }, el('input', { class: 'ac-nombre', value: a.nombre, maxlength: 40, 'aria-label': 'Nombre de la acción', onchange: e => { a.nombre = e.target.value.trim() || 'Acción'; cambio(); } }), el('span', { class: 'pista', text: 'Tecla' }),
        el('button', { type: 'button', class: 'btn', title: 'Toca para elegir una tecla (Borrar la quita)', text: a.tecla ? mostrarTecla(a.tecla) : 'Ninguna', onclick: async () => { const t = await capturarTecla(); if (t === null) return; const o = enUso(t, null, a); if (o) return avisar(`Esa tecla ya se usa para: ${o}`, true); a.tecla = t; cambio(); } })),
      el('p', { class: 'pista', text: 'Hace esto, en orden' }), el('ol', { class: 'ac-pasos' }, ...a.pasos.map(fila)),
      el('div', { class: 'botones' }, agregar, sel2, el('button', { type: 'button', class: 'btn sutil', text: 'Borrar acción', onclick: () => { if (!confirm(`¿Borrar «${a.nombre}»?`)) return; D.ajustes.acciones = lista().filter(x => x !== a); sel = (lista()[0] || {}).id || ''; cambio(); } }), el('span', { class: 'flex' }),
        el('button', { type: 'button', class: 'btn primario', onclick: () => { ventana.close(); ejecutarAccion(a); } }, icono('jugar'), 'Hacer ahora'))));
  }
  window.iniciarAcciones = () => { if (!D.ajustes.acciones) D.ajustes.acciones = DE_FABRICA(); publicarPanel(); };
})();
