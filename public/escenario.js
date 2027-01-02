/* J.C. Lyrics · Escenario (lo que ve la plataforma, los avisos y el tiempo de la prédica) y Celular y músicos. */
(() => {
  const base = () => D.ips && D.ips[0] ? `http://${D.ips[0]}:${D.puerto || 4000}` : '';
  const hora = t => new Date(t).toLocaleTimeString('es-GT', { hour: 'numeric', minute: '2-digit' });
  const copiar = (t, que) => { navigator.clipboard?.writeText(t); avisar(`Copiado: ${t} (${que})`); };

  // ---------------- avisos a la plataforma
  const enviados = [];
  let nivel = '';
  window.avisarEscenario = (t, niv = '') => {
    t = String(t || '').trim(); if (!t) return;
    const n = Date.now(); enviados.unshift({ n, t, estado: 'Enviado' }); enviados.length = Math.min(enviados.length, 8); pintarEnviados();
    return enviar({ escenario: { mensaje: t, n, nivel: niv } });
  };
  window.avisoVisto = v => { const a = enviados.find(x => x.n === v.n); if (!a || a.estado === 'Visto') return; a.estado = v.como === 'visto' ? 'Visto' : 'En pantalla'; pintarEnviados(); };
  // Lo que el predicador manda desde su celular: se queda hasta que alguien lo cierra
  window.avisoDeCabina = t => {
    const c = el('div', { class: 'aviso-cabina', role: 'alert' }, icono('escenario'), el('div', {}, el('small', { text: 'Del predicador' }), el('b', { text: t })), el('button', { type: 'button', class: 'btn', text: 'Enterado', onclick: () => { c.remove(); enviar({ escenario: { mensaje: 'Enterado: ' + t, n: Date.now(), nivel: '', dura: 6 } }); } }));
    document.querySelectorAll('.aviso-cabina').forEach((x, i) => { if (i > 1) x.remove(); }); document.body.append(c);
  };

  const g = $('gEscenario');
  const seg = (ops, val, fn, clase = '') => { const d = el('div', { class: 'seg ' + clase }, ...ops.map(([v, t, c]) => el('button', { type: 'button', class: c || '', 'data-v': v, text: t, onclick: () => { d.marcar(v); fn(v); } }))); d.marcar = v => d.querySelectorAll('button').forEach(b => b.classList.toggle('activa', b.dataset.v === String(v))); d.marcar(val); return d; };
  const marco = el('div', { class: 'esc-marco' });
  const modo = seg([['', 'Automático'], ['musicos', 'Músicos'], ['predicador', 'Predicador']], '', v => enviar({ escenarioModo: v }));
  const campo = el('input', { id: 'escMensaje', placeholder: 'Escribe un aviso', maxlength: 80, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); mandar(); } } });
  const mandar = () => { if (!campo.value.trim()) return; avisarEscenario(campo.value, nivel); campo.value = ''; };
  const quitar = el('button', { type: 'button', class: 'btn', text: 'Quitar de la plataforma', hidden: true, onclick: () => enviar({ escenario: null }) });
  const TOQUES = [['Faltan 10 minutos', ''], ['Faltan 5 minutos', 'importante'], ['Ya es tiempo', 'urgente'], ['Repitan el coro', ''], ['Una vez más', ''], ['Último coro', ''], ['Suban el tono', ''], ['Bajen el volumen', ''], ['Acérquese al micrófono', ''], ['Esperen el video', ''], ['Sigue la ofrenda', ''], ['Terminar', 'importante']];
  const lista = el('div', { class: 'esc-enviados' });
  function pintarEnviados() { lista.replaceChildren(...(enviados.length ? enviados.slice(0, 3).map(a => el('div', {}, el('span', {}, el('b', { text: a.t }), el('small', { text: hora(a.n) })), el('i', { class: a.estado === 'Enviado' ? '' : 'ok', text: a.estado }))) : [el('p', { class: 'pista', text: 'Aquí ves si ya salió en la plataforma.' })])); }

  // ---------------- tiempo de la prédica
  let meta = 40;
  const numero = el('b', { class: 'esc-num' }), barra = el('i'), iniciar = el('button', { type: 'button', class: 'btn primario', onclick: () => {
    const c = vivo.cronometro; if (c && !c.pausa) return enviar({ cronometro: { ...c, pausa: Date.now() } });
    enviar({ cronometro: c ? { desde: c.desde + (Date.now() - c.pausa), meta: c.meta } : { desde: Date.now(), meta } });
  } }), quitarT = el('button', { type: 'button', class: 'btn', text: 'Quitar', onclick: () => enviar({ cronometro: null }) });
  const minutos = seg([[20, '20 min'], [30, '30 min'], [40, '40 min'], ['otro', 'Otro']], 40, async v => {
    if (v === 'otro') { const t = Number(await preguntar('¿Cuántos minutos?', String(meta))); if (!(t > 0 && t <= 240)) return minutos.marcar(meta); meta = t; minutos.querySelector('[data-v=otro]').textContent = `${t} min`; } else meta = Number(v);
    if (vivo.cronometro) enviar({ cronometro: { ...vivo.cronometro, meta } }); tiempo();
  });
  const mmss2 = s => { const a = Math.abs(Math.trunc(s)), h = Math.floor(a / 3600); return (s < 0 ? '−' : '') + (h ? h + ':' : '') + String(Math.floor(a / 60) % 60).padStart(2, '0') + ':' + String(a % 60).padStart(2, '0'); };
  function tiempo() {
    const c = vivo.cronometro, total = (c ? c.meta : meta) * 60, q = total - (c ? ((c.pausa || Date.now()) - c.desde) / 1000 : 0);
    numero.textContent = mmss2(q); numero.className = 'esc-num ' + (q <= 120 ? 'rojo' : q <= 600 ? 'amarillo' : 'verde');
    barra.style.left = Math.max(0, Math.min(100, (1 - q / total) * 100)) + '%';
    const rojo = Math.min(100, 120 / total * 100), ama = Math.min(100 - rojo, 480 / total * 100);
    barra.parentElement && (barra.parentElement.style.background = `linear-gradient(90deg, #3f9a66 ${100 - rojo - ama}%, #dca43c ${100 - rojo - ama}% ${100 - rojo}%, #dc2626 ${100 - rojo}%)`);
    iniciar.replaceChildren(icono(c && !c.pausa ? 'pausa' : 'jugar'), c ? c.pausa ? 'Seguir' : 'Pausa' : 'Iniciar'); quitarT.hidden = !c;
  }
  g.append(
    el('div', { class: 'esc-izq' },
      el('div', { class: 'tarjeta esc-ve' }, el('div', { class: 'serv-cab' }, el('h2', { text: 'Lo que ve la plataforma' }), el('span', { class: 'flex' }), modo), marco,
        el('div', { class: 'fila' }, el('button', { type: 'button', class: 'btn', id: 'escAbrir', onclick: () => window.open((typeof hostAparte === 'function' ? hostAparte('escenario') : '') + '/predicador', 'jc-escenario', 'popup,width=1280,height=720') }, icono('proyectar'), 'Abrir en otra pantalla'), el('button', { type: 'button', class: 'btn', id: 'escCopiar', text: 'Copiar dirección para tablet o TV', onclick: () => copiar((base() || location.origin) + '/predicador', 'ábrelo en la tablet o TV, en el mismo Wi-Fi') }))),
      el('div', { class: 'tarjeta' }, el('div', { class: 'serv-cab' }, el('h2', { text: 'Tiempo de la prédica' }), el('span', { class: 'flex' }), minutos, quitarT, iniciar), el('div', { class: 'esc-tiempo' }, numero, el('div', {}, el('div', { class: 'esc-barra' }, barra), el('p', { class: 'pista', text: 'Amarillo cuando faltan 10 minutos y rojo cuando faltan 2.' }))))),
    el('div', { class: 'tarjeta esc-der' }, el('h2', { text: 'Avisos a la plataforma' }), el('div', { class: 'fila' }, campo, el('button', { type: 'button', class: 'btn primario', text: 'Enviar', onclick: mandar })),
      seg([['', 'Normal'], ['importante', 'Importante', 'ama'], ['urgente', 'Urgente', 'rojo']], '', v => { nivel = v; }), quitar,
      el('b', { text: 'Con un toque' }), el('div', { class: 'esc-toques' }, ...TOQUES.map(([t, n]) => el('button', { type: 'button', class: 'btn ' + n, text: t, onclick: () => avisarEscenario(t, n) }))), el('b', { text: 'Enviados' }), lista));
  pintarEnviados();

  // ---------------- celular y músicos
  const ROLES = [['Operador', '/c', 'Cambia la letra, pone versículos y hace las Acciones. Pide el PIN.'], ['Músicos', '/musicos', 'La letra con acordes, lo que sigue y los avisos. Cada uno sube o baja el tono en su celular.'], ['Predicador', '/pulpito', 'El tiempo que queda, el versículo en pantalla y botones para avisar a la cabina.']];
  function pintarCelular() {
    const b = base();
    $('gCelular').replaceChildren(el('div', { class: 'tarjeta cel-todo' }, el('h2', { text: 'Celular y músicos' }),
      el('p', { class: 'pista', text: b ? 'Conecta el teléfono al mismo Wi-Fi de esta computadora, abre la cámara y apunta al código. Para tenerlo como app: Compartir, Agregar a inicio.' : 'Esta computadora no está conectada a una red. Conéctala al Wi-Fi para usar los celulares.' }),
      el('div', { class: 'cel-pin' }, 'PIN ', el('b', { text: D.ajustes.pin || '—' }), el('span', { class: 'pista', text: 'Lo piden el operador y los avisos del predicador.' })),
      b ? el('div', { class: 'cel-roles' }, ...ROLES.map(([n, r, t]) => el('div', { class: 'cel-rol' }, el('h3', { text: n }), el('img', { src: '/qr.svg?t=' + encodeURIComponent(b + r), alt: 'Código QR: ' + n }), el('p', { text: t }), el('button', { type: 'button', class: 'btn mini', title: 'Copiar la dirección', onclick: () => copiar(b + r, n) }, b.replace('http://', '') + r)))) : null,
      D.ips && D.ips.length > 1 ? el('p', { class: 'pista', text: 'Si no abre, prueba con: ' + D.ips.slice(1).map(ip => `${ip}:${D.puerto || 4000}/c`).join(' · ') }) : null));
  }

  window.alAbrirGrande = cual => {
    if (cual === 'celular') return pintarCelular();
    marco.replaceChildren(el('iframe', { src: '/predicador?vista=1', title: 'Lo que ve la plataforma', tabindex: '-1' })); tiempo();
  };
  window.alCerrarGrande = () => marco.replaceChildren(); // sin abrir no gasta nada
  setInterval(() => {
    const m = vivo.escenario; quitar.hidden = !(m && m.mensaje); modo.marcar(vivo.escenarioModo || '');
    if (!g.hidden) { if (vivo.cronometro && vivo.cronometro.meta !== meta) { meta = vivo.cronometro.meta || 40; minutos.marcar([20, 30, 40].includes(meta) ? meta : 'otro'); } tiempo(); }
  }, 300);
})();
