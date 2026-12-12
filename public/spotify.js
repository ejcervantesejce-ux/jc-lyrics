/* J.C. Lyrics · Spotify dentro de la app: buscar, tus listas, play/pausa, anterior/siguiente, volumen.
   Usa el «Web Playback SDK» de Spotify: J.C. Lyrics aparece como un altavoz más de tu cuenta (hace falta Spotify Premium). */
(() => {
  const caja = $('spCaja');
  let estado = { clientId: '', conectado: false, redirect: '' };
  let reproductor = null, dispositivo = null, ahora = null, volumen = 60, token = null, tokenVence = 0, errorCuenta = '';
  try { volumen = Number(localStorage.getItem('jc-spotify-vol') || 60); } catch {}

  async function darToken() {
    if (token && tokenVence > Date.now() + 60000) return token;
    const r = await pedir('/api/spotify/token');
    if (!r.access_token) { estado.conectado = false; pintar(); throw new Error('Spotify no está conectado'); }
    token = r.access_token; tokenVence = r.vence; return token;
  }
  async function api(ruta, op = {}) {
    const t = await darToken();
    const r = await fetch('https://api.spotify.com/v1' + ruta, { ...op, headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json', ...(op.headers || {}) } });
    if (r.status === 204 || r.status === 202) return null;
    const j = await r.json().catch(() => null);
    if (!r.ok) {
      const msg = (j && j.error && (j.error.message || j.error)) || ('Spotify respondió ' + r.status);
      if (r.status === 403 && /premium/i.test(msg)) throw new Error('Para reproducir dentro de J.C. Lyrics Spotify pide cuenta Premium.');
      if (r.status === 404 && /device/i.test(msg)) throw new Error('El reproductor de J.C. Lyrics todavía no está listo. Espera unos segundos.');
      throw new Error(msg);
    }
    return j;
  }

  // ---------------- reproductor (SDK)
  let sdkCargando = null;
  function cargarSDK() {
    if (sdkCargando) return sdkCargando;
    sdkCargando = new Promise((ok, mal) => {
      if (window.Spotify && Spotify.Player) return ok();
      window.onSpotifyWebPlaybackSDKReady = ok;
      const s = document.createElement('script'); s.src = 'https://sdk.scdn.co/spotify-player.js';
      s.onerror = () => { sdkCargando = null; mal(new Error('No se pudo cargar Spotify. ¿Hay internet?')); };
      document.head.append(s);
    });
    return sdkCargando;
  }
  let falloCarga = false;
  async function encender() {
    if (reproductor || falloCarga) return;
    try { await cargarSDK(); } catch (e) { falloCarga = true; errorCuenta = e.message; pintar(); return; }
    reproductor = new Spotify.Player({ name: 'J.C. Lyrics', volume: volumen / 100, getOAuthToken: cb => darToken().then(cb).catch(() => {}) });
    reproductor.addListener('ready', ({ device_id }) => { dispositivo = device_id; errorCuenta = ''; pintar(); });
    reproductor.addListener('not_ready', () => { dispositivo = null; pintar(); });
    reproductor.addListener('account_error', () => { errorCuenta = 'Spotify solo deja reproducir dentro de otras apps con cuenta Premium. Con tu cuenta puedes usar el reproductor sencillo: pega un enlace de Spotify arriba.'; pintar(); });
    reproductor.addListener('authentication_error', () => { errorCuenta = 'La sesión de Spotify venció. Pulsa «Conectar de nuevo».'; pintar(); });
    reproductor.addListener('initialization_error', ({ message }) => { errorCuenta = 'Este navegador no puede reproducir Spotify (' + message + '). Usa Google Chrome.'; pintar(); });
    reproductor.addListener('playback_error', ({ message }) => avisar('Spotify: ' + message, true));
    reproductor.addListener('player_state_changed', st => {
      ahora = st; pintarAhora(); marcar();
      const t = st && st.track_window && st.track_window.current_track;
      if (t && window.JCMusica) { window.JCMusica.actual = { nombre: t.name, fuente: 'Spotify · ' + t.artists.map(a => a.name).join(', '), sonando: !st.paused, alternar: () => reproductor.togglePlay() }; window.pintarMusMini && pintarMusMini(); }
    });
    reproductor.connect();
  }
  function marcar() {
    const b = document.querySelector('.btn-der[data-panel=musica]'); if (!b) return;
    const sonando = ahora && !ahora.paused;
    b.classList.toggle('sp-sonando', !!sonando);
  }

  async function tocar(cuerpo) {
    try {
      if (!dispositivo) throw new Error('El reproductor de J.C. Lyrics todavía no está listo. Espera unos segundos.');
      await api('/me/player/play?device_id=' + dispositivo, { method: 'PUT', body: JSON.stringify(cuerpo) });
    } catch (e) { avisar(e.message, true); }
  }
  let fade = null;
  function desvanecer() {
    if (!reproductor) return; clearInterval(fade);
    const ini = volumen; let k = 0;
    fade = setInterval(() => { k++; reproductor.setVolume(Math.max(0, ini * (1 - k / 80)) / 100); if (k >= 80) { clearInterval(fade); reproductor.pause(); reproductor.setVolume(ini / 100); } }, 50);
  }

  // ---------------- dibujo
  const fmt = ms => { const s = Math.floor((ms || 0) / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function pintarAhora() {
    const z = $('spAhora'); if (!z) return;
    const t = ahora && ahora.track_window && ahora.track_window.current_track;
    if (!t) { z.replaceChildren(el('div', { class: 'pista', text: dispositivo ? 'Busca una canción o elige una de tus listas.' : 'Encendiendo el reproductor…' })); return; }
    z.replaceChildren(
      el('img', { src: (t.album.images.slice(-1)[0] || t.album.images[0] || {}).url || '', alt: '' }),
      el('div', { class: 'sp-t' }, el('b', { text: t.name }), el('span', { text: t.artists.map(a => a.name).join(', ') })));
    $('spPlay').textContent = ahora.paused ? '▶' : '❚❚';
    $('spBarra').max = ahora.duration; $('spBarra').value = ahora.position;
    $('spTiempo').textContent = fmt(ahora.position) + ' / ' + fmt(ahora.duration);
  }
  setInterval(() => { if (ahora && !ahora.paused && $('spBarra')) { ahora.position = Math.min(ahora.duration, ahora.position + 1000); $('spBarra').value = ahora.position; $('spTiempo').textContent = fmt(ahora.position) + ' / ' + fmt(ahora.duration); } }, 1000);

  function filaResultado(img, titulo, sub, accion) {
    return el('button', { type: 'button', class: 'sp-res', onclick: accion },
      el('img', { src: img || '', alt: '' }), el('span', {}, el('b', { text: titulo }), el('small', { text: sub })));
  }
  async function buscar(q) {
    const z = $('spResultados'); if (!q.trim()) { z.replaceChildren(); return; }
    z.replaceChildren(el('p', { class: 'pista', text: 'Buscando…' }));
    try {
      const r = await api('/search?type=track,playlist&limit=8&q=' + encodeURIComponent(q));
      const filas = [];
      for (const t of (r.tracks && r.tracks.items) || []) if (t) filas.push(filaResultado((t.album.images.slice(-1)[0] || {}).url, t.name, t.artists.map(a => a.name).join(', '), () => tocar({ uris: [t.uri] })));
      const listas = ((r.playlists && r.playlists.items) || []).filter(Boolean).slice(0, 4);
      if (listas.length) filas.push(el('div', { class: 'sp-sub', text: 'Listas' }), ...listas.map(l => filaResultado((l.images && l.images.slice(-1)[0] || {}).url, l.name, 'Lista · ' + ((l.owner && l.owner.display_name) || ''), () => tocar({ context_uri: l.uri }))));
      z.replaceChildren(...(filas.length ? filas : [el('p', { class: 'pista', text: 'No encontré nada.' })]));
    } catch (e) { z.replaceChildren(el('p', { class: 'pista', text: e.message })); }
  }
  async function misListas() {
    const z = $('spResultados'); z.replaceChildren(el('p', { class: 'pista', text: 'Cargando tus listas…' }));
    try {
      const r = await api('/me/playlists?limit=30');
      const filas = [filaResultado('', 'Canciones que te gustan', 'Tu biblioteca', async () => {
        try { const g = await api('/me/tracks?limit=50'); const uris = g.items.map(x => x.track && x.track.uri).filter(Boolean); if (uris.length) tocar({ uris }); } catch (e) { avisar(e.message, true); }
      })];
      for (const l of (r.items || []).filter(Boolean)) filas.push(filaResultado((l.images && l.images.slice(-1)[0] || {}).url, l.name, `${(l.tracks && l.tracks.total) || ''} canciones`, () => tocar({ context_uri: l.uri })));
      z.replaceChildren(...filas);
    } catch (e) { z.replaceChildren(el('p', { class: 'pista', text: e.message })); }
  }

  function pintar() {
    if (!estado.clientId && !pintar.verPasos) {
      caja.replaceChildren(el('div', { class: 'sp-config' },
        el('div', { class: 'sp-cab' }, el('span', { class: 'sp-logo', text: '●' }), el('b', { text: 'Spotify' }), el('span', { class: 'flex' }),
          el('button', { type: 'button', class: 'btn mini sp-verde', text: 'Conectar', onclick: () => { pintar.verPasos = true; pintar(); } })),
        el('p', { class: 'pista', style: 'margin:0', text: 'Busca canciones, cambia y controla el volumen aquí mismo (se configura una sola vez).' })));
      return;
    }
    if (!estado.clientId) {
      // Paso único: crear la «app» gratis en Spotify y pegar el Client ID
      caja.replaceChildren(el('div', { class: 'sp-config' },
        el('div', { class: 'sp-cab' }, el('span', { class: 'sp-logo', text: '●' }), el('b', { text: 'Spotify dentro de J.C. Lyrics' })),
        el('p', { class: 'pista', text: 'Para buscar canciones, cambiar de canción y controlar el volumen aquí mismo, conéctalo una vez (5 minutos):' }),
        el('ol', { class: 'cel-pasos' },
          el('li', {}, 'Entra a ', el('a', { href: 'https://developer.spotify.com/dashboard', target: '_blank', text: 'developer.spotify.com/dashboard' }), ' con tu cuenta y pulsa ', el('b', { text: 'Create app' }), '.'),
          el('li', {}, 'Nombre: J.C. Lyrics. En ', el('b', { text: 'Redirect URIs' }), ' pega esto y pulsa Add:', el('div', { class: 'sp-copiar' }, el('code', { text: estado.redirect }), el('button', { type: 'button', class: 'btn mini', text: 'Copiar', onclick: () => { navigator.clipboard?.writeText(estado.redirect); avisar('Copiado'); } }))),
          el('li', {}, 'Marca ', el('b', { text: 'Web API' }), ' y ', el('b', { text: 'Web Playback SDK' }), ', acepta y guarda.'),
          el('li', {}, 'Abre la app que creaste, copia el ', el('b', { text: 'Client ID' }), ' y pégalo aquí:')),
        el('div', { class: 'fila' }, el('input', { id: 'spClient', placeholder: 'Client ID (32 letras y números)', style: 'flex:1;min-width:0' }),
          el('button', { type: 'button', class: 'btn primario', text: 'Guardar', onclick: async () => {
            try { await postJSON('/api/spotify/config', { clientId: $('spClient').value }); await cargarEstado(); } catch (e) { avisar(e.message, true); }
          } })),
        el('p', { class: 'pista', text: 'Hace falta Spotify Premium para que suene dentro de la app. Sin Premium, pega un enlace de Spotify arriba (reproductor sencillo).' })));
      return;
    }
    if (!estado.conectado) {
      caja.replaceChildren(el('div', { class: 'sp-config' },
        el('div', { class: 'sp-cab' }, el('span', { class: 'sp-logo', text: '●' }), el('b', { text: 'Spotify' })),
        el('div', { class: 'fila' }, el('button', { type: 'button', class: 'btn primario sp-verde', text: 'Conectar Spotify', onclick: () => window.open(`http://127.0.0.1:${location.port || 4000}/api/spotify/login`, 'spotify-login', 'popup,width=520,height=760') }),
          el('button', { type: 'button', class: 'btn sutil mini', text: 'Cambiar Client ID', onclick: async () => { estado.clientId = ''; pintar(); } }))));
      return;
    }
    caja.replaceChildren(el('div', { class: 'sp-reproductor' },
      el('div', { class: 'sp-cab' }, el('span', { class: 'sp-logo', text: '●' }), el('b', { text: 'Spotify' }), el('span', { class: 'flex' }),
        el('span', { class: 'pista', text: dispositivo ? 'listo' : 'encendiendo…' }),
        el('button', { type: 'button', class: 'btn sutil mini', title: 'Desconectar Spotify', text: 'Salir', onclick: async () => { await postJSON('/api/spotify/salir', {}); reproductor?.disconnect(); reproductor = null; dispositivo = null; estado.conectado = false; pintar(); } })),
      errorCuenta ? el('p', { class: 'sp-error' }, errorCuenta, falloCarga ? el('button', { type: 'button', class: 'btn mini', text: 'Reintentar', style: 'margin-left:6px', onclick: () => { falloCarga = false; errorCuenta = ''; pintar(); } }) : null) : null,
      el('div', { class: 'sp-ahora', id: 'spAhora' }),
      el('input', { type: 'range', id: 'spBarra', class: 'sp-barra', min: 0, max: 1, value: 0, onchange: e => reproductor && reproductor.seek(+e.target.value) }),
      el('div', { class: 'sp-ctl' },
        el('button', { type: 'button', class: 'btn mini', text: '⏮', title: 'Anterior', onclick: () => reproductor && reproductor.previousTrack() }),
        el('button', { type: 'button', class: 'btn mini sp-play', id: 'spPlay', text: '▶', title: 'Reproducir / pausa', onclick: () => reproductor && reproductor.togglePlay() }),
        el('button', { type: 'button', class: 'btn mini', text: '⏭', title: 'Siguiente', onclick: () => reproductor && reproductor.nextTrack() }),
        el('button', { type: 'button', class: 'btn mini', text: '↘', title: 'Bajar poco a poco y pausar', onclick: desvanecer }),
        el('span', { class: 'pista', id: 'spTiempo', text: '' })),
      el('div', { class: 'vol' }, el('span', { text: '🔊' }), el('input', { type: 'range', min: 0, max: 100, value: volumen, oninput: e => { volumen = +e.target.value; e.target.nextSibling.textContent = volumen + '%'; reproductor && reproductor.setVolume(volumen / 100); try { localStorage.setItem('jc-spotify-vol', volumen); } catch {} } }), el('span', { text: volumen + '%', style: 'width:36px;text-align:right' })),
      el('div', { class: 'fila sp-buscar' }, el('input', { id: 'spBuscar', placeholder: 'Buscar canción, artista o lista…', onkeydown: e => { if (e.key === 'Enter') buscar(e.target.value); } }),
        el('button', { type: 'button', class: 'btn mini', text: 'Buscar', onclick: () => buscar($('spBuscar').value) }),
        el('button', { type: 'button', class: 'btn mini', text: 'Mis listas', onclick: misListas })),
      el('div', { class: 'sp-resultados', id: 'spResultados' })));
    pintarAhora();
    encender();
  }
  async function cargarEstado() {
    try { estado = await pedir('/api/spotify/estado'); } catch { return; }
    pintar();
  }
  // Cuando se conecta en la ventanita de Spotify, el servidor avisa
  window.addEventListener('jc-spotify', cargarEstado);
  const btn = document.querySelector('.btn-der[data-panel=musica]');
  let listo = false;
  const primera = () => { if (!listo) { listo = true; cargarEstado(); } };
  btn && btn.addEventListener('click', primera);
  if (!$('spCaja').closest('[hidden]')) primera();
  // También desde Ajustes → Música
  window.JCSpotify = { recargar: cargarEstado };
})();
