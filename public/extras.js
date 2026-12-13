/* J.C. Lyrics · columna derecha: paneles plegables, música de fondo y control desde el celular (0.4.5) */
(() => {
  const guardarLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const leerLS = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch { return d; } };

  // ------------------------------------------------ paneles plegables
  const botones = [...document.querySelectorAll('#barraDer .btn-der')];
  const paneles = Object.fromEntries([...document.querySelectorAll('.panel-der')].map(p => [p.dataset.p, p]));
  let abierto = leerLS('jc-panel-der', '');
  function mostrar(cual) {
    abierto = abierto === cual ? '' : cual;
    for (const [k, p] of Object.entries(paneles)) p.hidden = k !== abierto;
    botones.forEach(b => b.classList.toggle('activo', b.dataset.panel === abierto));
    guardarLS('jc-panel-der', abierto);
    if (abierto === 'celular') pintarCelular();
    // En pantallas bajas la columna se desplaza: que se vea el panel que se abrió
    if (abierto && paneles[abierto]) requestAnimationFrame(() => paneles[abierto].scrollIntoView({ block: 'nearest' }));
  }
  botones.forEach(b => b.onclick = () => mostrar(b.dataset.panel));
  { const a = abierto; abierto = ''; if (a && paneles[a]) mostrar(a); }
  // Atajo: C abre/cierra Capas
  addEventListener('keydown', e => {
    if (e.target.closest('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open], .editor-disenos:not([hidden])') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'c' || e.key === 'C') { mostrar('capas'); e.preventDefault(); }
  });

  // ------------------------------------------------ celular
  function pintarCelular() {
    const ips = (D.ips || []);
    const url = ips.length ? `http://${ips[0]}:${D.puerto || location.port || 4000}/c` : '';
    $('celQR').replaceChildren(url ? el('img', { src: '/qr.svg?t=' + encodeURIComponent(url), alt: 'Código QR del control para celular' }) : el('p', { class: 'pista', text: 'Esta computadora no está conectada a una red Wi-Fi.' }));
    $('celURL').replaceChildren(el('div', { class: 'cfg-pin', style: 'margin:0 0 4px' }, 'PIN ', el('b', { text: D.ajustes.pin || '—', style: 'font-size:22px' })), ...(ips.length ? [el('span', { class: 'pista', text: 'O escribe en el navegador del teléfono: ' }), ...ips.map(ip => el('div', {}, el('code', { text: `http://${ip}:${D.puerto || 4000}/c` })))] : []));
  }

  // ------------------------------------------------ música de fondo
  // Cada fuente suena en esta computadora con su propio volumen.
  let lista = leerLS('jc-musica', []);          // [{ id, fuente: 'yt'|'sp', ref, tipo, titulo, vol }]
  let volMp3 = leerLS('jc-musica-vol', {});     // nombre de archivo → volumen
  let archivos = [];
  const vivos = {};                             // id → { reproductor, sonando }
  const guardar = () => { guardarLS('jc-musica', lista); guardarLS('jc-musica-vol', volMp3); };

  function idYT(t) {
    const m = String(t).match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/) || String(t).match(/^([\w-]{11})$/);
    return m && m[1];
  }
  function listaYT(t) { const m = String(t).match(/[?&]list=([\w-]+)/); return m && m[1]; }
  function refSpotify(t) {
    let m = String(t).match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]+)/);
    if (m) return { tipo: m[1], id: m[2] };
    m = String(t).match(/^spotify:(track|album|playlist|episode|show|artist):([A-Za-z0-9]+)/);
    return m ? { tipo: m[1], id: m[2] } : null;
  }

  let ytListo = null;
  function cargarYT() {
    if (ytListo) return ytListo;
    ytListo = new Promise((ok, mal) => {
      if (window.YT && YT.Player) return ok();
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { prev && prev(); ok(); };
      const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => { ytListo = null; mal(new Error('No se pudo cargar YouTube. ¿Hay internet?')); };
      document.head.append(s);
    });
    return ytListo;
  }

  $('musPoner').onclick = async () => {
    const t = $('musLink').value.trim(); if (!t) return;
    const yt = idYT(t), lyt = listaYT(t), sp = null;
    let it;
    if (yt || lyt) it = { id: 'yt-' + (yt || lyt) + '-' + Date.now().toString(36), fuente: 'yt', ref: yt || '', lista: lyt || '', titulo: 'YouTube', vol: 60 };
    else if (sp) it = { id: 'sp-' + sp.id, fuente: 'sp', ref: sp.id, tipo: sp.tipo, titulo: 'Spotify · ' + ({ track: 'canción', album: 'álbum', playlist: 'lista', episode: 'episodio', show: 'podcast', artist: 'artista' }[sp.tipo] || sp.tipo), vol: 100 };
    else return avisar('Pega un link de YouTube (Compartir → Copiar enlace).', true);
    if (lista.some(x => x.id === it.id)) return avisar('Ese ya está en la lista.');
    lista.unshift(it); guardar(); $('musLink').value = '';
    pintar();
  };
  $('musLink').onkeydown = e => { if (e.key === 'Enter') $('musPoner').click(); };
  $('musArchivo').onclick = () => $('musArchivoIn').click();
  $('musArchivoIn').onchange = async e => {
    for (const f of e.target.files) {
      avisar(`Subiendo ${f.name}…`);
      try { archivos = (await pedir('/api/musica', { method: 'POST', headers: { 'x-nombre': encodeURIComponent(f.name) }, body: f })).musica; }
      catch (er) { avisar(er.message, true); }
    }
    e.target.value = ''; pintar(); avisar('Música lista');
  };
  // También se puede soltar un MP3 encima del panel
  const panelMus = paneles.musica;
  panelMus.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
  panelMus.addEventListener('drop', e => {
    const fs = [...e.dataTransfer.files].filter(f => /^audio\//.test(f.type) || /\.(mp3|m4a|wav|ogg|flac|aac|opus)$/i.test(f.name));
    if (!fs.length) return; e.preventDefault();
    $('musArchivoIn').onchange({ target: { files: fs, set value(v) {} } });
  });

  function marcarBoton() {
    const algo = Object.values(vivos).some(v => v.sonando);
    const b = botones.find(x => x.dataset.panel === 'musica');
    b.querySelector('.pto')?.remove();
    if (algo) b.append(el('span', { class: 'pto', title: 'Hay música sonando' }));
  }

  // Desvanecer: baja el volumen poco a poco y pausa
  function desvanecer(id, segundos = 4) {
    const v = vivos[id]; if (!v || !v.ponerVol) return;
    const inicio = v.leerVol(), pasos = segundos * 20; let k = 0;
    clearInterval(v.fade);
    v.fade = setInterval(() => {
      k++; v.ponerVol(Math.max(0, inicio * (1 - k / pasos)));
      if (k >= pasos) { clearInterval(v.fade); v.pausa(); v.ponerVol(inicio); }
    }, 50);
  }

  function filaVolumen(valor, alCambiar) {
    const r = el('input', { type: 'range', min: 0, max: 100, value: valor, title: 'Volumen' });
    const n = el('span', { text: valor + '%', style: 'width:36px;text-align:right' });
    r.oninput = () => { n.textContent = r.value + '%'; alCambiar(+r.value); };
    return el('div', { class: 'vol' }, el('span', { text: '🔊' }), r, n);
  }

  function itemYT(it) {
    const caja = el('div', { class: 'reproductor' }), destino = el('div');
    caja.append(destino);
    const v = vivos[it.id] || (vivos[it.id] = {});
    const btnPlay = el('button', { class: 'btn mini', text: '▶', title: 'Reproducir / pausa' });
    cargarYT().then(() => {
      v.reproductor = new YT.Player(destino, {
        height: '110', width: '100%',
        videoId: it.ref || undefined,
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1, origin: location.origin, ...(it.lista ? { listType: 'playlist', list: it.lista } : {}), ...(it.lista && !it.ref ? {} : {}) },
        events: {
          onReady: e => { e.target.setVolume(it.vol); if (it.tocar) { delete it.tocar; guardar(); e.target.playVideo(); } const d = e.target.getVideoData && e.target.getVideoData(); if (d && d.title && it.titulo === 'YouTube') { it.titulo = d.title; guardar(); nombre.textContent = d.title; } },
          onStateChange: e => { v.sonando = e.data === 1; btnPlay.textContent = v.sonando ? '❚❚' : '▶'; marcarBoton();
            if ((e.data === 1 || e.data === 2) && window.JCMusica) { JCMusica.actual = { nombre: it.titulo, fuente: 'YouTube', sonando: e.data === 1, alternar: () => (v.sonando ? v.reproductor.pauseVideo() : v.reproductor.playVideo()) }; window.pintarMusMini && pintarMusMini(); } if (e.data === 1) { const d = e.target.getVideoData(); if (d && d.title && d.title !== it.titulo) { it.titulo = d.title; guardar(); nombre.textContent = d.title; } } },
          onError: () => avisar('YouTube no deja reproducir ese video fuera de su página. Prueba con otro.', true),
        },
      });
    }).catch(er => caja.replaceChildren(el('p', { class: 'pista', text: er.message })));
    v.pausa = () => v.reproductor && v.reproductor.pauseVideo();
    v.ponerVol = x => v.reproductor && v.reproductor.setVolume(x);
    v.leerVol = () => (v.reproductor && v.reproductor.getVolume ? v.reproductor.getVolume() : it.vol);
    btnPlay.onclick = () => { if (!v.reproductor || !v.reproductor.getPlayerState) return; v.sonando ? v.reproductor.pauseVideo() : v.reproductor.playVideo(); };
    const nombre = el('span', { class: 'n', text: it.titulo, title: it.titulo });
    return { nombre, btnPlay, caja, vol: filaVolumen(it.vol, x => { it.vol = x; guardar(); v.ponerVol(x); }) };
  }

  function itemSP(it) {
    const alto = it.tipo === 'track' || it.tipo === 'episode' ? 80 : 152;
    const caja = el('div', { class: 'reproductor' }, el('iframe', { src: `https://open.spotify.com/embed/${it.tipo}/${it.ref}?utm_source=generator&theme=0`, height: alto, allow: 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture', loading: 'lazy' }));
    const nombre = el('span', { class: 'n', text: it.titulo });
    const nota = el('div', { class: 'vol pista', text: 'Spotify no deja controlar su volumen desde otra app: usa el de la computadora. Sin iniciar sesión en Spotify solo suenan 30 segundos.' });
    return { nombre, btnPlay: null, caja, vol: nota };
  }

  function itemMP3(nombreArchivo) {
    const id = 'mp3-' + nombreArchivo;
    const v = vivos[id] || (vivos[id] = {});
    if (!v.audio) { v.audio = new Audio('/musica/' + encodeURIComponent(nombreArchivo)); v.audio.preload = 'none'; v.audio.volume = (volMp3[nombreArchivo] ?? 70) / 100; audiosMusica.add(v.audio); aplicarAltavozMusica(); }
    const a = v.audio;
    const btnPlay = el('button', { class: 'btn mini', text: a.paused ? '▶' : '❚❚', title: 'Reproducir / pausa' });
    const repetir = el('button', { class: 'btn mini' + (a.loop ? ' activo' : ''), text: '🔁', title: 'Repetir' });
    repetir.onclick = () => { a.loop = !a.loop; repetir.classList.toggle('activo', a.loop); };
    const mini = son => { if (window.JCMusica) { JCMusica.actual = { nombre: nombreArchivo.replace(/\.[^.]+$/, ''), fuente: 'MP3', sonando: son, alternar: () => (a.paused ? a.play() : a.pause()) }; window.pintarMusMini && pintarMusMini(); } };
    a.onplay = () => { v.sonando = true; btnPlay.textContent = '❚❚'; marcarBoton(); mini(true); };
    a.onpause = a.onended = () => { v.sonando = false; btnPlay.textContent = '▶'; marcarBoton(); mini(false); };
    btnPlay.onclick = () => (a.paused ? a.play().catch(er => avisar(er.message, true)) : a.pause());
    v.pausa = () => a.pause(); v.ponerVol = x => { a.volume = x / 100; }; v.leerVol = () => a.volume * 100;
    const nombre = el('span', { class: 'n', text: nombreArchivo.replace(/\.[^.]+$/, ''), title: nombreArchivo });
    return { id, nombre, btnPlay, extra: repetir, vol: filaVolumen(Math.round(a.volume * 100), x => { volMp3[nombreArchivo] = x; guardar(); a.volume = x / 100; }) };
  }

  const cacheFilas = {};
  function pintar() {
    const cont = $('musLista');
    const filas = [];
    for (const it of lista) {
      if (!cacheFilas[it.id]) {
        const p = it.fuente === 'yt' ? itemYT(it) : itemSP(it);
        cacheFilas[it.id] = el('div', { class: 'mus-item' },
          el('span', { class: 'fuente ' + it.fuente, text: it.fuente === 'yt' ? 'YT' : 'SPOTIFY' }), p.nombre,
          el('span', { class: 'mus-ctl' }, p.btnPlay,
            p.btnPlay ? el('button', { class: 'btn mini', text: '↘', title: 'Bajar el volumen poco a poco y pausar', onclick: () => desvanecer(it.id) }) : null,
            el('button', { class: 'btn mini', text: '×', title: 'Quitar', onclick: () => {
              const v = vivos[it.id]; try { v && v.reproductor && v.reproductor.destroy(); } catch {}
              delete vivos[it.id]; delete cacheFilas[it.id];
              lista = lista.filter(x => x.id !== it.id); guardar(); pintar(); marcarBoton();
            } })),
          p.vol, p.caja);
      }
      filas.push(cacheFilas[it.id]);
    }
    for (const a of archivos) {
      const id = 'mp3-' + a;
      if (!cacheFilas[id]) {
        const p = itemMP3(a);
        cacheFilas[id] = el('div', { class: 'mus-item' },
          el('span', { class: 'fuente mp3', text: 'MP3' }), p.nombre,
          el('span', { class: 'mus-ctl' }, p.btnPlay, p.extra,
            el('button', { class: 'btn mini', text: '↘', title: 'Bajar el volumen poco a poco y pausar', onclick: () => desvanecer(id) }),
            el('button', { class: 'btn mini', text: '×', title: 'Borrar de la app', onclick: async () => {
              if (!confirm(`¿Borrar ${a} de la app?`)) return;
              vivos[id] && vivos[id].audio && vivos[id].audio.pause();
              delete vivos[id]; delete cacheFilas[id];
              archivos = (await pedir('/api/musica/' + encodeURIComponent(a), { method: 'DELETE' })).musica; pintar(); marcarBoton();
            } })),
          p.vol);
      }
      filas.push(cacheFilas[id]);
    }
    if (!filas.length) filas.push(el('p', { class: 'pista', text: 'Sube tus MP3 (también puedes soltarlos aquí). Los videos de YouTube están en Medios → En línea → «Escuchar».' }));
    cont.replaceChildren(...filas);
  }

  // Los reproductores de YouTube se crean solo cuando se abre el panel por primera vez (no gasta internet si no se usa)
  let pintado = false;
  const btnMus = botones.find(b => b.dataset.panel === 'musica');
  const primeraVez = async () => {
    if (pintado) return; pintado = true;
    try { archivos = (await pedir('/api/musica')).musica || []; } catch {}
    pintar();
  };
  btnMus.addEventListener('click', primeraVez);
  if (abierto === 'musica') primeraVez();
  // Desde Medios → En línea → «Escuchar»: agrega el video a la música y lo empieza a sonar
  window.escucharYouTubeMusica = async (url, titulo) => {
    const yt = idYT(url); if (!yt) return avisar('Ese link no es de YouTube.', true);
    let it = lista.find(x => x.fuente === 'yt' && x.ref === yt && !x.lista);
    if (it) { lista = lista.filter(x => x !== it); lista.unshift(it); }
    else { it = { id: 'yt-' + yt + '-' + Date.now().toString(36), fuente: 'yt', ref: yt, lista: '', titulo: titulo || 'YouTube', vol: 60 }; lista.unshift(it); }
    const v = vivos[it.id];
    if (v && v.reproductor && v.reproductor.playVideo) { v.reproductor.playVideo(); guardar(); }
    else { it.tocar = true; guardar(); }
    if (abierto !== 'musica') btnMus.click(); else if (!pintado) await primeraVez(); else pintar();
  };
})();

/* ---------- Letras desde Word, PDF o texto ---------- */
(() => {
  const ETIQUETAS = { coro: 'Coro', estribillo: 'Coro', chorus: 'Coro', verso: 'Verso', estrofa: 'Verso', verse: 'Verso', puente: 'Puente', bridge: 'Puente',
    precoro: 'Pre-coro', 'pre-coro': 'Pre-coro', 'pre coro': 'Pre-coro', prechorus: 'Pre-coro', 'pre-chorus': 'Pre-coro', intro: 'Intro', final: 'Final', outro: 'Final',
    interludio: 'Interludio', tag: 'Tag', vamp: 'Vamp', 'último coro': 'Coro final', 'coro final': 'Coro final', 'ultimo coro': 'Coro final' };
  const RE_ETI = new RegExp('^[\\[(]?\\s*(' + Object.keys(ETIQUETAS).sort((a, b) => b.length - a.length).map(k => k.replace('-', '\\-')).join('|') + ')\\s*(\\d+)?\\s*[\\])]?\\s*(x\\s*\\d+)?\\s*[:.\\-–]?\\s*(.*)$', 'i');
  const ACORDE = /^[A-G](#|b|♯|♭)?(m|maj|min|sus|dim|aug|add|M)?\d{0,2}(sus\d?|add\d+|maj\d*)?(\/[A-G](#|b)?)?$/;
  const ACORDE_LATINO = /^(Do|Re|Mi|Fa|Sol|La|Si)(#|b)?(m|7|maj7|m7|sus4|dim)?(\/(Do|Re|Mi|Fa|Sol|La|Si)(#|b)?)?$/;
  const normal = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  function limpiarLetra(texto, titulo) {
    let lineas = String(texto).replace(/\r\n?/g, '\n').replace(/[   ]/g, ' ').replace(/\t/g, ' ').replace(/\f/g, '\n\n').split('\n')
      .map(l => l.replace(/^[•·▪◦●\-–]\s+/, '').replace(/\s{2,}/g, ' ').trim());
    const salida = [];
    for (const l of lineas) {
      if (!l) { salida.push(''); continue; }
      if (/^(p[aá]gina\s*)?\d{1,3}(\s*(de|\/)\s*\d{1,3})?$/i.test(l)) continue;               // número de página
      const fichas = l.split(' ');
      if (fichas.every(f => ACORDE.test(f) || f === '|' || f === '-') || (fichas.length > 1 && fichas.every(f => ACORDE_LATINO.test(f)))) continue; // línea de acordes
      const m = l.match(RE_ETI);
      if (m && (m[4] === '' || /[:.\-–\])]/.test(l.slice(0, l.length - m[4].length)))) {
        const nombre = ETIQUETAS[m[1].toLowerCase()] + (m[2] ? ' ' + m[2] : '') + (m[3] ? ' ' + m[3].replace(/\s/g, '') : '');
        if (salida.length && salida[salida.length - 1] !== '') salida.push('');
        salida.push(`[${nombre}]`);
        if (m[4]) salida.push(m[4]);
        continue;
      }
      salida.push(l);
    }
    let t = salida.join('\n').replace(/\n{3,}/g, '\n\n').replace(/(\[[^\]\n]+\])\n\n/g, '$1\n').trim();
    // si la primera línea es el título, se quita
    const primera = t.split('\n')[0];
    if (titulo && normal(primera) === normal(titulo)) t = t.slice(primera.length).trim();
    return t;
  }

  let pdfjs = null;
  async function textoPDF(archivo) {
    if (!pdfjs) {
      pdfjs = await import('/vendor/pdfjs/pdf.min.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.mjs';
    }
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await archivo.arrayBuffer()), isEvalSupported: false }).promise;
    const paginas = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const c = await (await doc.getPage(n)).getTextContent();
      const lineas = []; let cur = '', prevY = null, prevX = 0;
      for (const it of c.items) {
        if (!('str' in it)) continue;
        const y = it.transform[5], x = it.transform[4], h = Math.abs(it.transform[3]) || it.height || 10;
        if (prevY !== null && Math.abs(y - prevY) > h * 0.5) {
          lineas.push(cur); cur = '';
          if (prevY - y > h * 1.9) lineas.push('');
        } else if (cur && x - prevX > h * 0.2 && !/\s$/.test(cur) && !/^\s/.test(it.str)) cur += ' ';
        cur += it.str;
        if (it.str || prevY === null) { prevY = y; prevX = x + (it.width || 0); }
      }
      lineas.push(cur);
      paginas.push(lineas.join('\n'));
    }
    return paginas.join('\n\n');
  }
  async function textoDe(archivo) {
    if (/\.pdf$/i.test(archivo.name) || archivo.type === 'application/pdf') return textoPDF(archivo);
    if (/\.txt$/i.test(archivo.name)) return archivo.text();
    const r = await pedir('/api/letras/texto', { method: 'POST', headers: { 'x-nombre': encodeURIComponent(archivo.name) }, body: archivo });
    return r.texto;
  }
  const tituloDe = nombre => nombre.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').replace(/\s+-\s+(letra|lyrics|acordes)$/i, '').trim();

  // Canciones de otros programas (Holyrics, FreeShow, ProPresenter, OpenLP, CCLI) y ZIP: las lee la app y las guarda todas
  const DE_PROGRAMA = /\.(show|pro|pro6|json|xml|usr|zip)$/i;
  async function importarDeProgramas(archivos) {
    let nuevas = 0, repetidas = 0, errores = [];
    for (const f of archivos) {
      avisar(`Leyendo ${f.name}…`);
      try { const r = await pedir('/api/canciones/importar', { method: 'POST', headers: { 'x-nombre': encodeURIComponent(f.name) }, body: f }); nuevas += r.nuevas; repetidas += r.repetidas; D.canciones = r.canciones; }
      catch (er) { errores.push(er.message); }
    }
    pintarCanciones();
    avisar((nuevas === 1 ? '1 canción nueva' : `${nuevas} canciones nuevas`) + (repetidas ? ` · ${repetidas} ya estaba${repetidas === 1 ? '' : 'n'}` : '') + (errores.length ? ` · no pude leer: ${errores.join('; ')}` : ''), !!errores.length && !nuevas);
  }
  window.importarDeProgramas = importarDeProgramas;
  async function importar(archivos) {
    archivos = [...archivos];
    if (!archivos.length) return;
    const deProg = archivos.filter(f => DE_PROGRAMA.test(f.name) || (archivos.length > 1 && /\.txt$/i.test(f.name)));
    if (deProg.length) { await importarDeProgramas(deProg); archivos = archivos.filter(f => !deProg.includes(f)); if (!archivos.length) return; }
    if (archivos.length === 1) {
      const f = archivos[0];
      try {
        avisar(`Leyendo ${f.name}…`);
        const titulo = tituloDe(f.name);
        const letra = limpiarLetra(await textoDe(f), titulo);
        if (!letra) return avisar('Ese archivo no tiene texto que se pueda leer (¿es una foto escaneada?).', true);
        abrirEditorCancion(null);
        $('cTitulo').value = titulo; $('cLetra').value = letra;
        $('cLetra').dispatchEvent(new Event('input'));
        avisar('Revisa la letra y pulsa Guardar');
      } catch (e) { avisar(e.message, true); }
      return;
    }
    let ok = 0;
    for (const f of archivos) {
      try {
        avisar(`Leyendo ${f.name}…`);
        const titulo = tituloDe(f.name);
        const letra = limpiarLetra(await textoDe(f), titulo);
        if (!letra) throw new Error('no tiene texto');
        const c = await postJSON('/api/canciones', { titulo, autor: '', letra });
        D.canciones.push(c); ok++;
      } catch (e) { avisar(`${f.name}: ${e.message}`, true); }
    }
    D.canciones.sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'));
    pintarCanciones();
    avisar(`${ok} canción${ok === 1 ? '' : 'es'} importada${ok === 1 ? '' : 's'}`);
  }
  window.JCLetras = { limpiarLetra, importar };

  $('btnSubirLetras').onclick = () => { $('archivoLetras').dataset.modo = 'lista'; $('archivoLetras').click(); };
  $('cDesdeArchivo').onclick = () => { $('archivoLetras').dataset.modo = 'editor'; $('archivoLetras').click(); };
  $('archivoLetras').onchange = async e => {
    const fs = [...e.target.files]; e.target.value = '';
    if (!fs.length) return;
    if (e.target.dataset.modo === 'editor') {
      try {
        const f = fs[0], titulo = $('cTitulo').value || tituloDe(f.name);
        const letra = limpiarLetra(await textoDe(f), titulo);
        if (!$('cTitulo').value) $('cTitulo').value = titulo;
        $('cLetra').value = ($('cLetra').value.trim() ? $('cLetra').value.trim() + '\n\n' : '') + letra;
        $('cLetra').dispatchEvent(new Event('input'));
      } catch (er) { avisar(er.message, true); }
      return;
    }
    importar(fs);
  };
  const lista = $('listaCanciones');
  lista.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); lista.classList.add('encima'); } });
  lista.addEventListener('dragleave', () => lista.classList.remove('encima'));
  lista.addEventListener('drop', e => {
    const fs = [...e.dataTransfer.files].filter(f => /\.(pdf|docx?|rtf|odt|txt|pages|show|pro|pro6|json|xml|usr|zip)$/i.test(f.name));
    lista.classList.remove('encima');
    if (!fs.length) return; e.preventDefault(); importar(fs);
  });
})();
document.getElementById('btnProyectar').onclick = () => proyectar();

/* ---------- Instalar como aplicación (ícono propio en el Dock / menú Inicio, sin pestañas) ---------- */
(() => {
  if ('serviceWorker' in navigator && (location.hostname === 'localhost' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('/sw.js').catch(() => {});
  const instalada = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: window-controls-overlay)').matches;
  let evento = null;
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); evento = e;
    let omitida = false; try { omitida = localStorage.getItem('jc-instalar-omitir') === '1'; } catch {}
    if (instalada || omitida || document.getElementById('bannerInstalar')) return;
    const b = el('div', { class: 'banner-instalar', id: 'bannerInstalar' },
      el('img', { src: '/img/icono-192.png', alt: '' }),
      el('div', {}, el('b', { text: 'Instala J.C. Lyrics como aplicación' }), el('div', { class: 'pista', text: 'Con su propio ícono en el Dock y en Aplicaciones, en su ventana, sin pestañas.' })),
      el('button', { class: 'btn primario', text: 'Instalar', onclick: async () => {
        if (!evento) return; evento.prompt(); const r = await evento.userChoice; evento = null; b.remove();
        if (r.outcome === 'accepted') avisar('¡Listo! Desde ahora abre J.C. Lyrics con su ícono.');
      } }),
      el('button', { class: 'btn sutil', text: 'Ahora no', onclick: () => { b.remove(); try { localStorage.setItem('jc-instalar-omitir', '1'); } catch {} } }));
    document.body.append(b);
  });
  addEventListener('appinstalled', () => document.getElementById('bannerInstalar')?.remove());
  window.JCInstalar = () => { if (evento) { evento.prompt(); return true; } return false; };
})();
if (hostAparte('vista')) $('vistaPrevia').src = hostAparte('vista') + '/salida/horizontal?vista=1';

/* ---------- Monitor de escenario: mensajes y cronómetro ---------- */
(() => {
  const url = () => (D.ips && D.ips[0] ? `http://${D.ips[0]}:${D.puerto || 4000}` : location.origin) + '/predicador';
  $('escAbrir').onclick = () => window.open((typeof hostAparte === 'function' ? hostAparte('escenario') : '') + '/predicador', 'jc-escenario', 'popup,width=1280,height=720');
  $('escCopiar').onclick = () => { navigator.clipboard?.writeText(url()); avisar('Copiado: ' + url() + ' (ábrelo en la tablet o TV del escenario, en el mismo Wi-Fi)'); };
  const enviarMsg = t => { enviar({ escenario: t ? { mensaje: t, n: Date.now() } : null }); avisar(t ? 'Mensaje enviado al escenario' : 'Mensaje quitado'); };
  $('escEnviar').onclick = () => enviarMsg($('escMensaje').value.trim());
  $('escMensaje').onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); enviarMsg(ev.target.value.trim()); } };
  $('escQuitar').onclick = () => { $('escMensaje').value = ''; enviarMsg(''); };
  for (const t of ['Repetir el coro', 'Una vez más', 'Último coro', 'Subir tono', 'Bajar volumen', 'Terminar', '5 minutos', '1 minuto']) {
    $('escRapidos').append(el('button', { type: 'button', text: t, onclick: () => { $('escMensaje').value = t; enviarMsg(t); } }));
  }
  const cr = () => (vivo && vivo.cronometro) || null;
  $('cronoIniciar').onclick = () => {
    const c = cr(), meta = Number($('cronoMeta').value) || 0;
    if (c && c.pausa) enviar({ cronometro: { desde: c.desde + (Date.now() - c.pausa), meta } });   // seguir después de la pausa
    else enviar({ cronometro: { desde: Date.now(), meta } });
    avisar('Cronómetro en marcha (se ve en el monitor de escenario)');
  };
  $('cronoPausa').onclick = () => { const c = cr(); if (c && !c.pausa) enviar({ cronometro: { ...c, pausa: Date.now() } }); };
  $('cronoQuitar').onclick = () => enviar({ cronometro: null });
})();
