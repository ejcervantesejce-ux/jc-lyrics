/* J.C. Lyrics · Diseño A (estilo FreeShow): pestañas de arriba, columnas que se pueden ajustar,
   biblioteca abajo que sube y baja, estado «en vivo», barra de música pequeña y YouTube con Ctrl+V. */
(() => {
  const leer = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch { return d; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const principal = document.querySelector('.principal');

  // ---------------- pestañas de arriba
  document.querySelectorAll('#tabsApp button').forEach(b => {
    if (b.dataset.t === 'ajustes') return;           // config.js ya lo abre (btnConfig)
    b.onclick = () => {
      if (b.dataset.t === 'pantallas') return abrirConfig('pantallas');
      if (b.dataset.t === 'editar') {
        if (pres && pres.tipo === 'cancion') { const c = D.canciones.find(x => x.id === pres.id); if (c) return abrirEditorCancion(c); }
        if (pres && pres.tipo === 'diseno' && typeof abrirEditor === 'function') { const d = (D.disenos || []).find(x => x.id === pres.id); if (d) return abrirEditor(d); }
        return avisar('Abre primero una canción o un diseño para editarlo. Para una canción nueva: Canciones → + Nueva.');
      }
    };
  });

  // ---------------- columnas y biblioteca que se pueden ajustar (se recuerdan)
  const medidas = { izq: ['--ancho-izq', 180, 520, 280], der: ['--ancho-der', 260, 640, 350], cajon: ['--alto-cajon', 120, 640, innerHeight < 850 ? 220 : 290] };
  for (const [k, [v, , , def]] of Object.entries(medidas)) { const x = Number(leer('jc-' + k, def)); principal.style.setProperty(v, x + 'px'); }
  function arrastrar(asa, clave, calc) {
    const [v, min, max, def] = medidas[clave];
    asa.addEventListener('pointerdown', e => {
      e.preventDefault(); asa.setPointerCapture(e.pointerId); asa.classList.add('moviendo');
      document.querySelectorAll('iframe').forEach(f => f.style.pointerEvents = 'none');
      const mover = ev => { const x = Math.max(min, Math.min(max, calc(ev))); principal.style.setProperty(v, x + 'px'); guardar('jc-' + clave, Math.round(x)); };
      const soltar = () => { asa.classList.remove('moviendo'); asa.removeEventListener('pointermove', mover); document.querySelectorAll('iframe').forEach(f => f.style.pointerEvents = ''); };
      asa.addEventListener('pointermove', mover); asa.addEventListener('pointerup', soltar, { once: true });
    });
    asa.addEventListener('dblclick', () => { principal.style.setProperty(v, def + 'px'); guardar('jc-' + clave, def); });
  }
  const r = () => principal.getBoundingClientRect();
  arrastrar(document.querySelector('.divisor[data-d=izq]'), 'izq', ev => ev.clientX - r().left);
  arrastrar(document.querySelector('.divisor[data-d=der]'), 'der', ev => r().right - ev.clientX);
  arrastrar($('cajonAsa'), 'cajon', ev => r().bottom - ev.clientY);

  // Plegar o mostrar la biblioteca
  const plegar = si => { principal.classList.toggle('cajon-plegado', si); guardar('jc-cajon-plegado', si ? '1' : '0'); };
  plegar(leer('jc-cajon-plegado', '0') === '1');
  $('cajonPlegar').onclick = () => plegar(!principal.classList.contains('cajon-plegado'));
  document.querySelectorAll('#pestanas button').forEach(b => b.addEventListener('click', () => plegar(false)));
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && /^[1-6]$/.test(e.key)) plegar(false); }, true);

  // ---------------- «En vivo» arriba
  setInterval(() => {
    const v = (typeof vivo !== 'undefined' && vivo) || {};
    const hay = !!((v.texto && v.texto.texto) || v.anuncio || v.diseno || v.cuenta) && !v.negro;
    const ev = $('estadoVivo'); ev.classList.toggle('on', hay);
    $('estadoVivoTxt').textContent = v.negro ? 'Pantalla negra' : hay ? 'En vivo' : 'Sin nada al aire';
  }, 700);

  // ---------------- barra de música pequeña (abre la ventanita de Música)
  window.JCMusica = { actual: null };
  window.pintarMusMini = () => {
    if (window.publicarPanel) publicarPanel();
    const a = window.JCMusica.actual;
    $('musMini').classList.toggle('sonando', !!(a && a.sonando));
    $('musMiniNombre').textContent = a ? a.nombre : 'Música';
    $('musMiniSub').textContent = a ? (a.fuente + (a.sonando ? ' · sonando' : ' · en pausa')) : 'Spotify, YouTube o MP3';
    $('musMiniPlay').hidden = !a;
    $('musMiniPlay').textContent = a && a.sonando ? 'II' : '▶';
  };
  $('musMiniPlay').onclick = () => { const a = window.JCMusica.actual; if (a && a.alternar) a.alternar(); };
  $('musMiniAbrir').onclick = () => document.querySelector('.btn-der[data-panel=musica]').click();
  // Cerrar la ventanita de música al hacer clic fuera
  addEventListener('pointerdown', e => {
    const pop = document.querySelector('.pop-musica');
    if (pop && !pop.hidden && !pop.contains(e.target) && !$('musMini').contains(e.target) && !e.target.closest('.menu-ctx')) document.querySelector('.btn-der[data-panel=musica]').click();
  });

  // ---------------- YouTube: pega el link en cualquier parte y se proyecta (queda guardado en Imágenes y videos)
  const RE_YT = /^(https?:\/\/)?(www\.|m\.|music\.)?(youtube\.com\/(watch\?|shorts\/|live\/|embed\/)|youtu\.be\/)\S+$/i;
  addEventListener('paste', e => {
    const t = e.target;
    if (t && t.closest && t.closest('input, textarea, [contenteditable], dialog[open]')) return;
    const txt = (e.clipboardData && e.clipboardData.getData('text') || '').trim();
    if (!RE_YT.test(txt)) return;
    e.preventDefault();
    $('linkYouTube').value = txt;
    avisar('Cargando el video de YouTube…');
    $('btnYouTube').click();
  });
})();
// La ventanita de música aparece justo encima de su barra, sin taparla
(() => {
  const pop = document.querySelector('.pop-musica'); if (!pop) return;
  const ubicar = () => {
    if (pop.hidden) return;
    const r = $('musMini').getBoundingClientRect();
    pop.style.bottom = Math.max(8, innerHeight - r.top + 8) + 'px';
    pop.style.right = Math.max(8, innerWidth - r.right) + 'px';
    pop.style.maxHeight = Math.max(260, r.top - 64) + 'px';
  };
  new MutationObserver(ubicar).observe(pop, { attributes: true, attributeFilter: ['hidden'] });
  addEventListener('resize', ubicar); ubicar();
})();
