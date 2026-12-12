/* J.C. Lyrics · Configuración (todo lo que va «por detrás» en un solo lugar) */
(() => {
  const leerLS = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch { return d; } };
  const guardarLS = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const dlg = $('dlgConfig');

  function seccion(s) {
    document.querySelectorAll('#cfgNav button').forEach(b => b.classList.toggle('activa', b.dataset.s === s));
    dlg.querySelectorAll('.config-sec').forEach(x => x.hidden = x.dataset.s !== s);
    guardarLS('jc-config-sec', s);
    if (s !== 'audio') pararEntrada();
    ({ pantallas: pintarPantallas, celular: pintarCelular, biblias: pintarBiblias, general: pintarGeneral, audio: pintarAudio })[s]?.();
  }
  document.querySelectorAll('#cfgNav button').forEach(b => b.onclick = () => seccion(b.dataset.s));
  window.abrirConfig = (s) => {
    $('cfgVersion').textContent = D.version ? 'Versión ' + D.version : '';
    dlg.showModal();
    seccion(s || leerLS('jc-config-sec', 'pantallas'));
  };
  $('btnConfig').onclick = () => abrirConfig();
  dlg.addEventListener('close', () => pararEntrada());

  // ---------------------------------------------------------------- Audio
  async function dispositivos(tipo) {
    try { return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === tipo && d.deviceId !== 'communications'); } catch { return []; }
  }
  async function pintarAudio() {
    const salidas = (await dispositivos('audiooutput')).filter(d => d.deviceId !== 'default');
    const conNombre = salidas.filter(d => d.label);
    $('cfgAudioNota').textContent = conNombre.length ? 'Si en Windows las bocinas y el jack aparecen como un solo altavoz, Windows decide por dónde sale. En Realtek se pueden separar en su panel de sonido.'
      : 'Para elegir el altavoz usa el programa instalado de J.C. Lyrics (en el navegador, Windows decide por dónde sale).';
    const opciones = sel => sel.replaceChildren(new Option('Altavoz predeterminado de Windows', ''), ...conNombre.map(d => new Option(d.label, d.label)));
    const audio = { ...(vivo.audio || {}) };
    const guardar = () => enviar({ audio });
    $('cfgAudioSalidas').replaceChildren(...(vivo.salidas || []).filter(s => !s.camara).map(s => {
      const cfg = audio[s.id] || { vol: 1, disp: '' };
      const sel = el('select', { onchange: e => { audio[s.id] = { ...(audio[s.id] || { vol: 1 }), disp: e.target.value }; guardar(); } });
      opciones(sel); sel.value = conNombre.some(d => d.label === cfg.disp) ? cfg.disp : '';
      const num = el('span', { class: 'pista', text: Math.round((cfg.vol ?? 1) * 100) + '%' });
      const rango = el('input', { type: 'range', min: 0, max: 100, value: Math.round((cfg.vol ?? 1) * 100), oninput: e => { num.textContent = e.target.value + '%'; audio[s.id] = { ...(audio[s.id] || { disp: '' }), vol: e.target.value / 100 }; clearTimeout(rango._t); rango._t = setTimeout(guardar, 150); } });
      return el('div', { class: 'cfg-audio-fila' }, el('b', { text: s.nombre }), el('span', { text: '🔈' }), rango, num, sel);
    }));
    const selM = $('cfgAltavozMusica'); opciones(selM);
    selM.value = leerLS('jc-altavoz-musica', '');
    selM.onchange = () => { guardarLS('jc-altavoz-musica', selM.value); window.aplicarAltavozMusica && aplicarAltavozMusica(); };
    const entradas = await dispositivos('audioinput');
    $('cfgEntrada').replaceChildren(new Option('Entrada predeterminada', ''), ...entradas.filter(d => d.deviceId !== 'default').map((d, i) => new Option(d.label || 'Entrada ' + (i + 1), d.deviceId)));
  }
  let entrada = null;
  function pararEntrada() {
    if (!entrada) return;
    cancelAnimationFrame(entrada.raf); entrada.stream.getTracks().forEach(t => t.stop()); entrada.ctx.close().catch(() => {});
    entrada = null; $('cfgEntradaProbar').textContent = 'Probar entrada'; $('cfgNivel').style.width = '0';
  }
  $('cfgEntradaProbar').onclick = async () => {
    if (entrada) return pararEntrada();
    try {
      const id = $('cfgEntrada').value;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: id ? { deviceId: { exact: id }, echoCancellation: false, noiseSuppression: false, autoGainControl: false } : { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const ctx = new AudioContext(), an = ctx.createAnalyser(); an.fftSize = 1024; ctx.resume().catch(() => {});
      ctx.createMediaStreamSource(stream).connect(an);
      const datos = new Float32Array(an.fftSize);
      entrada = { stream, ctx, raf: 0 };
      $('cfgEntradaProbar').textContent = 'Detener';
      const medir = () => { an.getFloatTimeDomainData(datos); let pico = 0; for (const x of datos) pico = Math.max(pico, Math.abs(x)); const db = 20 * Math.log10(pico || 1e-5); const n = Math.max(0, Math.min(1, (db + 60) / 60)); const b = $('cfgNivel'); b.style.width = (n * 100) + '%'; b.style.background = n > .92 ? '#ef3b45' : n > .75 ? '#e7c36a' : '#3ccf7a'; if (entrada) entrada.raf = requestAnimationFrame(medir); };
      medir();
      pintarAudio();
    } catch (e) { avisar('No se pudo abrir la entrada de audio: ' + e.message, true); }
  };
  // Desde otros lugares: abrir una ventana de la app cerrando esta
  const ir = fn => () => { dlg.close(); setTimeout(fn, 50); };

  // ---------------- Pantallas y salidas
  let pantallas = null;
  async function detectar(pedir) {
    if (!('getScreenDetails' in window)) { pantallas = [{ label: 'Esta pantalla', width: screen.width, height: screen.height, isPrimary: true, actual: true }]; return; }
    try {
      if (!pedir) { const st = await navigator.permissions.query({ name: 'window-management' }).catch(() => null); if (!st || st.state !== 'granted') return; }
      const d = await window.getScreenDetails();
      pantallas = d.screens.map((x, i) => ({ label: x.label || `Pantalla ${i + 1}`, width: x.width, height: x.height, isPrimary: x.isPrimary, actual: x === d.currentScreen, availLeft: x.availLeft, availTop: x.availTop, availWidth: x.availWidth, availHeight: x.availHeight }));
    } catch { if (pedir) avisar('El navegador no dejó ver las pantallas. Permite «Administrar ventanas» cuando lo pregunte.', true); }
  }
  async function pintarPantallas(pedir) {
    await detectar(pedir);
    const lista = (vivo.salidas || []).filter(s => !s.obs || s.id === 'proyector');
    const cont = $('cfgPantallas');
    if (!pantallas) {
      cont.replaceChildren(el('p', { class: 'pista', text: 'Pulsa «Detectar pantallas» para ver el proyector o la TV conectados (el navegador te pedirá permiso una vez).' }));
    } else {
      cont.replaceChildren(...pantallas.map(p => {
        const clave = p.label + '|' + p.width + 'x' + p.height;
        const sel = el('select', { onchange: e => { const asig = JSON.parse(leerLS('jc-pantallas', '{}')); for (const k in asig) if (asig[k] === clave) delete asig[k]; if (e.target.value) asig[e.target.value] = clave; guardarLS('jc-pantallas', JSON.stringify(asig)); avisar('Guardado'); } },
          el('option', { value: '', text: p.actual ? '— aquí está el panel —' : '— nada —' }), ...(vivo.salidas || []).map(s => el('option', { value: s.id, text: s.nombre })));
        const asig = JSON.parse(leerLS('jc-pantallas', '{}'));
        sel.value = Object.keys(asig).find(k => asig[k] === clave) || '';
        return el('div', { class: 'cfg-pantalla' + (p.actual ? ' actual' : '') },
          el('div', { class: 'ico', text: p.actual ? '💻' : '📽' }),
          el('div', { class: 'crece' }, el('b', { text: p.label + (p.isPrimary ? ' (principal)' : '') }), el('div', { class: 'pista', text: `${p.width} × ${p.height}${p.actual ? ' · aquí está el panel' : !sel.value && typeof esProyector === 'function' && esProyector(p.label) ? ' · proyector detectado: «Proyectar» va aquí solo' : ''}` })),
          el('label', { class: 'pista' }, 'Muestra ', sel),
          p.actual ? null : el('button', { type: 'button', class: 'btn mini primario', text: 'Proyectar aquí', onclick: () => { const id = sel.value || 'proyector'; const s = (vivo.salidas || []).find(x => x.id === id); proyectar(s, p); } }));
      }));
      if (pantallas.length === 1) cont.append(el('p', { class: 'pista', text: 'Solo hay una pantalla conectada. Conecta el proyector o la TV (en Mac: Ajustes del Sistema → Pantallas → «Extender») y pulsa «Detectar pantallas». Mientras tanto puedes practicar con la pantalla de prueba.' }));
    }
    $('cfgSalidas').replaceChildren(...(vivo.salidas || []).map(s => el('div', { class: 'cfg-fila' },
      el('span', { class: 'punto' + (s.activa !== false ? ' on' : '') }),
      el('b', { text: s.nombre }),
      el('span', { class: 'pista', text: `${({ vertical: 'Vertical 9:16', clasico: '4:3' })[s.formato] || '16:9'}${s.margen ? ' · margen ' + s.margen + '%' : ''}${s.camara ? ' · sobre cámara' : ''}${s.obs ? ' · OBS' : ''}` }),
      el('span', { class: 'flex' }),
      el('button', { type: 'button', class: 'btn mini', text: 'Proyectar', onclick: () => proyectar(s) }),
      el('button', { type: 'button', class: 'btn mini', text: 'Probar', onclick: ir(() => abrirPrueba(s.id)) }))));
    const ip = D.ips && D.ips[0];
    $('cfgOBS').replaceChildren(...(ip ? (vivo.salidas || []).map(s => { const u = `http://${ip}:${D.puerto || 4000}/salida/${encodeURIComponent(s.id)}`; return el('div', { class: 'cfg-fila' },
      el('b', { text: s.nombre, style: 'min-width:120px' }), el('code', { text: u, style: 'font-size:12px' }), el('span', { class: 'flex' }),
      el('button', { type: 'button', class: 'btn mini', text: 'Copiar', onclick: () => { navigator.clipboard?.writeText(u); avisar('Copiado'); } })); }).concat([el('div', { class: 'cfg-fila' },
      el('b', { text: 'Escenario', style: 'min-width:120px' }), el('code', { text: `http://${ip}:${D.puerto || 4000}/predicador`, style: 'font-size:12px' }), el('span', { class: 'flex' }),
      el('button', { type: 'button', class: 'btn mini', text: 'Copiar', onclick: () => { navigator.clipboard?.writeText(`http://${ip}:${D.puerto || 4000}/predicador`); avisar('Copiado'); } }))])
      : [el('p', { class: 'pista', text: 'Esta computadora no está conectada a una red.' })]));
    $('cfgAjuste').value = D.ajustes.ajusteMedios || 'difuminado';
  }
  $('cfgDetectar').onclick = () => pintarPantallas(true);
  $('cfgPrueba').onclick = ir(() => abrirPrueba());
  $('cfgEditarSalidas').onclick = ir(() => $('btnSalidas').click());
  $('cfgAjuste').onchange = e => { D.ajustes.ajusteMedios = e.target.value; if ($('selAjuste')) $('selAjuste').value = e.target.value; enviar({ ajusteMedios: e.target.value }); avisar('Listo'); };

  // ---------------- Celular y PIN
  function pintarCelular() {
    const url = D.ips && D.ips.length ? `http://${D.ips[0]}:${D.puerto}/c` : '';
    $('cfgQR').replaceChildren(url ? el('img', { src: '/qr.svg?t=' + encodeURIComponent(url), alt: 'Código QR del control para celular' }) : el('p', { class: 'pista', text: 'Esta computadora no está conectada a una red Wi-Fi.' }));
    $('cfgPin').textContent = D.ajustes.pin || '—';
    $('cfgURL').replaceChildren(...(D.ips || []).map(ip => el('div', {}, el('span', { class: 'pista', text: 'Dirección: ' }), el('code', { text: `http://${ip}:${D.puerto}/c` }))));
  }
  async function cambiarPin(pin) {
    try {
      const r = await postJSON('/api/pin/cambiar', pin ? { pin } : {});
      D.ajustes.pin = r.pin; pintarCelular(); $('cfgPinNuevo').value = '';
      avisar('PIN cambiado. Los teléfonos conectados tendrán que escribirlo de nuevo.');
    } catch (e) { avisar(e.message, true); }
  }
  $('cfgPinGuardar').onclick = () => cambiarPin($('cfgPinNuevo').value.trim());
  $('cfgPinAzar').onclick = () => cambiarPin('');

  // ---------------- Música
  $('cfgAbrirMusica').onclick = ir(() => { const b = document.querySelector('.btn-der[data-panel=musica]'); if (b && !b.classList.contains('activa')) b.click(); });
  $('cfgSpotify').onclick = () => $('cfgAbrirMusica').click();

  // ---------------- Biblias
  function pintarBiblias() {
    const pred = D.ajustes.version;
    $('cfgBiblias').replaceChildren(...(D.biblias.length ? D.biblias.map(b => el('div', { class: 'cfg-fila' },
      el('b', { text: b.abrev, style: 'min-width:70px' }), el('span', { text: b.nombre }), el('span', { class: 'pista', text: `${b.libros || 66} libros` }),
      el('span', { class: 'flex' }),
      b.abrev === pred ? el('span', { class: 'etiqueta-pred', text: 'Predeterminada' }) : el('button', { type: 'button', class: 'btn mini', text: 'Usar por defecto', onclick: () => { $('selVersion').value = b.abrev; $('selVersion').dispatchEvent(new Event('change')); setTimeout(pintarBiblias, 100); } })))
      : [el('p', { class: 'pista', text: 'Todavía no hay Biblias. Importa un archivo.' })]));
  }
  $('cfgImportarBiblia').onclick = () => $('archivoBiblia').click();
  const secB = dlg.querySelector('.config-sec[data-s=biblias]');
  secB.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
  secB.addEventListener('drop', async e => { e.preventDefault(); await importarBiblias([...e.dataTransfer.files]); pintarBiblias(); });
  $('archivoBiblia').addEventListener('change', () => setTimeout(() => { if (dlg.open) pintarBiblias(); }, 1500));

  // ---------------- General
  function pintarGeneral() {
    $('cfgVer2').textContent = `Tienes la versión ${D.version || '?'}.`;
    const instalada = matchMedia('(display-mode: standalone)').matches;
    $('cfgInstalarTxt').textContent = instalada ? 'Ya está instalada como aplicación.' : 'En Chrome: menú ⋮ → «Instalar J.C. Lyrics» (o «Transmitir, guardar y compartir → Instalar»).';
    $('cfgInstalar').hidden = instalada;
  }
  $('cfgRegistro').onclick = async () => {
    try { const r = await pedir('/api/registro'); $('cfgRegistroTxt').hidden = false; $('cfgRegistroTxt').textContent = r.registro.trim() ? r.registro.trim().split('\n').slice(-40).join('\n') : 'No hay errores anotados. 👍'; }
    catch (e) { avisar(e.message, true); }
  };
  $('cfgBuscarAct').onclick = ir(() => $('btnActualizar').click());
  $('cfgInstalar').onclick = () => { if (!(window.JCInstalar && JCInstalar())) avisar('En Chrome: menú ⋮ (arriba a la derecha) → «Instalar J.C. Lyrics».'); };
  $('cfgTemas').onclick = ir(() => $('btnTemas').click());
  $('cfgLogos').onclick = ir(() => $('btnLogos').click());
  $('cfgPerfiles').onclick = ir(() => $('btnPerfil').click());
  $('cfgAtajos').onclick = ir(() => $('btnAyuda').click());
  $('cfgIA').onclick = ir(() => document.querySelector('[data-crear="ia"]').click());

  // ---------------- Respaldo
  $('cfgImportarCanciones').onclick = () => { $('archivoLetras').dataset.modo = 'lista'; $('archivoLetras').click(); };
  $('cfgCargar').onclick = () => $('cfgRespaldoIn').click();
  $('cfgRespaldoIn').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (!confirm('¿Cargar este respaldo? Las canciones, diseños y temas que tengan el mismo nombre interno se reemplazan; lo demás se conserva.')) return;
    try {
      const r = await pedir('/api/respaldo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: f });
      avisar(`Respaldo cargado: ${r.canciones} canciones (${r.nuevas} nuevas). Recargando…`);
      setTimeout(() => location.reload(), 1500);
    } catch (er) { avisar(er.message, true); }
  };
})();
