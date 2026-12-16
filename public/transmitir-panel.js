// Panel · Transmitir en vivo (TikTok, Facebook, YouTube) sin OBS. El trabajo lo hace la app de escritorio.
(() => {
  const AYUDA = {
    tiktok: { servidor: '', formato: 'vertical', texto: 'En la computadora entra a <b>livecenter.tiktok.com/producer</b> (LIVE Center), prepara tu LIVE y copia la <b>URL del servidor</b> y la <b>Clave de transmisión</b>. TikTok cambia la clave cada vez que haces un LIVE: pega la nueva antes de empezar. Necesitas 1,000 seguidores y que TikTok te dé la clave.' },
    facebook: { servidor: 'rtmps://live-api-s.facebook.com:443/rtmp/', formato: 'horizontal', texto: 'En <b>facebook.com/live/producer</b> elige «Clave de transmisión» y cópiala. La URL del servidor ya está puesta.' },
    youtube: { servidor: 'rtmp://a.rtmp.youtube.com/live2', formato: 'horizontal', texto: 'En <b>studio.youtube.com</b> → Crear → Emitir en vivo, copia la «Clave de transmisión». La URL del servidor ya está puesta.' },
    otro: { servidor: '', formato: 'horizontal', texto: 'Pega la URL RTMP y la clave que te dé la plataforma.' },
  };
  let G = { destinos: {} }, est = { activo: false }, cargado = false, sondeo = 0, vistaT = 0;
  const fmtDur = ms => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };

  function ponerDestino(d, conDatos) {
    const a = AYUDA[d] || AYUDA.otro, g = (G.destinos || {})[d] || {};
    $('txAyuda').innerHTML = a.texto;
    if (conDatos) { $('txServidor').value = g.servidor || a.servidor; $('txClave').value = g.clave || ''; }
    $('txServidor').placeholder = a.servidor || 'rtmp://…';
  }
  function ponerFuente() {
    const cam = $('txFuente').value !== 'programa';
    $('txCamaraFila').hidden = !cam; $('txRetrasoFila').hidden = !cam;
  }
  $('txDestino').onchange = () => { ponerDestino($('txDestino').value, true); $('txFormato').value = (AYUDA[$('txDestino').value] || AYUDA.otro).formato; $('txVista').classList.toggle('horizontal', $('txFormato').value === 'horizontal'); };
  $('txFuente').onchange = ponerFuente;
  $('txFormato').onchange = () => $('txVista').classList.toggle('horizontal', $('txFormato').value === 'horizontal');
  $('txVerClave').onclick = () => { $('txClave').type = $('txClave').type === 'password' ? 'text' : 'password'; };
  $('txRetraso').oninput = e => $('txRetrasoN').textContent = e.target.value + ' ms';

  async function buscarDispositivos(elegido) {
    $('txAudio').replaceChildren(new Option('Buscando…', ''));
    try {
      const d = await (await fetch('/api/transmision/dispositivos')).json();
      if (d.error) throw new Error(d.error);
      const u = G.ultimo || {};
      $('txAudio').replaceChildren(new Option('Sin sonido (solo imagen)', ''), ...d.audio.map(n => new Option(n, n)));
      $('txAudio').value = d.audio.includes(elegido ? elegido.audio : u.audio) ? (elegido ? elegido.audio : u.audio) : (d.audio[0] || '');
      $('txCamara').replaceChildren(...(d.video.length ? d.video.map(n => new Option(n, n)) : [new Option('No encontré cámaras (abre Camo)', '')]));
      const cam = u.camara && d.video.includes(u.camara) ? u.camara : d.video.find(n => /camo/i.test(n)) || d.video[0] || '';
      $('txCamara').value = cam;
    } catch (e) { $('txAudio').replaceChildren(new Option('Sin sonido (solo imagen)', '')); $('txCamara').replaceChildren(new Option('—', '')); }
  }
  $('txRecargar').onclick = () => buscarDispositivos();

  function pintarEstado() {
    const b = $('btnTransmitir');
    b.classList.toggle('al-aire', !!est.activo); b.classList.toggle('conectando', !!est.conectando && !est.activo);
    $('btnTransmitirTxt').textContent = est.activo ? 'EN VIVO ' + fmtDur(est.duracion || 0) : est.conectando ? 'Conectando…' : 'Transmitir';
    const corriendo = est.activo || est.conectando;
    $('txIniciar').hidden = corriendo; $('txDetener').hidden = !corriendo;
    for (const id of ['txDestino', 'txServidor', 'txClave', 'txFuente', 'txCamara', 'txFormato', 'txCalidad', 'txAudio', 'txEspejo', 'txRetraso']) $(id).disabled = corriendo;
    const e = $('txEstado');
    if (est.activo) { e.className = 'tx-estado vivo'; e.textContent = `● En vivo · ${fmtDur(est.duracion || 0)} · ${est.fps || 0} cuadros/s · ${est.kbps || 0} kbps`; }
    else if (est.conectando) { e.className = 'tx-estado'; e.textContent = est.reintentos ? `Se cortó; volviendo a conectar (intento ${est.reintentos})… ${est.error || ''}` : 'Conectando…'; }
    else if (est.error) { e.className = 'tx-estado error'; e.textContent = est.error; }
    else { e.className = 'tx-estado'; e.textContent = 'Sin transmitir'; }
  }
  async function leerEstado() {
    try { const r = await (await fetch('/api/transmision')).json(); est = r; G = r.ajustes || G; return r; } catch { return null; }
  }
  // Miniatura de lo que se manda
  function refrescarVista() {
    clearTimeout(vistaT);
    if (!(est.activo || est.conectando) || !$('dlgConfig').open) return;
    const img = new Image();
    img.onload = () => { $('txVistaImg').src = img.src; $('txVistaTxt').hidden = true; };
    img.src = '/api/transmision/vista.jpg?t=' + Date.now();
    vistaT = setTimeout(refrescarVista, 1000);
  }
  function seguir() {
    clearInterval(sondeo);
    if (!(est.activo || est.conectando)) return;
    sondeo = setInterval(async () => { await leerEstado(); pintarEstado(); if (!(est.activo || est.conectando)) clearInterval(sondeo); }, 1000);
  }

  window.pintarTransmision = async () => {
    const r = await leerEstado();
    if (!r || !r.electron) {
      $('txAviso').innerHTML = '⚠ Transmitir en vivo solo funciona en la <b>app J.C. Lyrics de Windows</b> (no en el navegador).';
      $('txIniciar').disabled = true;
    } else if (!r.ffmpeg) {
      $('txAviso').innerHTML = '⚠ Falta <b>ffmpeg</b>, el programa gratuito que convierte la pantalla en video. Para instalarlo: abre <b>Terminal</b> en Windows (clic derecho en Inicio → Terminal), escribe <code>winget install ffmpeg</code>, presiona Enter, y luego cierra y abre J.C. Lyrics.';
      $('txIniciar').disabled = true;
    } else $('txIniciar').disabled = false;
    if (!cargado) {
      cargado = true;
      const u = G.ultimo || {};
      $('txDestino').value = u.destino || 'tiktok';
      $('txFuente').value = u.fuente || 'programa';
      $('txFormato').value = u.formato || (AYUDA[$('txDestino').value] || AYUDA.otro).formato;
      $('txCalidad').value = u.calidad || 'normal';
      $('txEspejo').checked = !!u.espejo;
      $('txRetraso').value = u.retrasoAudio || 0; $('txRetrasoN').textContent = $('txRetraso').value + ' ms';
      ponerDestino($('txDestino').value, true); ponerFuente();
      $('txVista').classList.toggle('horizontal', $('txFormato').value === 'horizontal');
      if (r && r.electron) buscarDispositivos();
    }
    pintarEstado(); seguir(); refrescarVista();
  };

  $('txIniciar').onclick = async () => {
    const c = { destino: $('txDestino').value, servidor: $('txServidor').value.trim(), clave: $('txClave').value.trim(), fuente: $('txFuente').value, formato: $('txFormato').value, calidad: $('txCalidad').value, camara: $('txCamara').value, audio: $('txAudio').value, espejo: $('txEspejo').checked, retrasoAudio: +$('txRetraso').value };
    if (!/^rtmps?:\/\//i.test(c.servidor)) return avisar('Pega la «URL del servidor» (empieza con rtmp://).', true);
    if (!c.clave) return avisar('Pega la «Clave de transmisión».', true);
    if (!c.audio && !confirm('No elegiste sonido: la transmisión irá sin audio. ¿Seguir así?')) return;
    try {
      est = await postJSON('/api/transmision/iniciar', c);
      (G.destinos ||= {})[c.destino] = { servidor: c.servidor, clave: c.clave }; G.ultimo = c;
      avisar('Conectando con ' + $('txDestino').selectedOptions[0].text + '…');
    } catch (e) { avisar(e.message, true); }
    pintarEstado(); seguir(); refrescarVista();
  };
  $('txDetener').onclick = async () => {
    if (!confirm('¿Terminar la transmisión en vivo?')) return;
    try { est = await postJSON('/api/transmision/detener', {}); } catch (e) { avisar(e.message, true); }
    pintarEstado(); $('txVistaImg').removeAttribute('src'); $('txVistaTxt').hidden = false;
    avisar('Transmisión terminada');
  };
  $('btnTransmitir').onclick = () => abrirConfig('vivo');
  // Avisos del servidor (empezó, terminó) y estado al abrir el panel
  window.alEstadoTransmision = e => { est = { ...est, ...e }; pintarEstado(); seguir(); };
  leerEstado().then(r => { if (r) { pintarEstado(); seguir(); } });
})();
