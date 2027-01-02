/* J.C. Lyrics · Columnas que se pueden ajustar, estado «al aire», barra de música pequeña y YouTube con Ctrl+V. */
(() => {
  const leer = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch { return d; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const principal = document.querySelector('.principal');

  document.querySelector('#tabsApp [data-t=pantallas]').onclick = () => abrirConfig('pantallas');

  // ---------------- columnas que se pueden ajustar (se recuerdan)
  const medidas = { izq: ['--ancho-izq', 230, 520, 256], der: ['--ancho-der', 230, 480, 250] };
  for (const [k, [v, , , def]] of Object.entries(medidas)) { const x = Number(leer('jc3-' + k, def)); principal.style.setProperty(v, x + 'px'); }
  function arrastrar(asa, clave, calc) {
    const [v, min, max, def] = medidas[clave];
    asa.addEventListener('pointerdown', e => {
      e.preventDefault(); asa.setPointerCapture(e.pointerId); asa.classList.add('moviendo');
      document.querySelectorAll('iframe').forEach(f => f.style.pointerEvents = 'none');
      const mover = ev => { const x = Math.max(min, Math.min(max, calc(ev))); principal.style.setProperty(v, x + 'px'); guardar('jc3-' + clave, Math.round(x)); };
      const soltar = () => { asa.classList.remove('moviendo'); asa.removeEventListener('pointermove', mover); document.querySelectorAll('iframe').forEach(f => f.style.pointerEvents = ''); };
      asa.addEventListener('pointermove', mover); asa.addEventListener('pointerup', soltar, { once: true });
    });
    asa.addEventListener('dblclick', () => { principal.style.setProperty(v, def + 'px'); guardar('jc3-' + clave, def); });
  }
  const r = () => principal.getBoundingClientRect();
  arrastrar(document.querySelector('.divisor[data-d=izq]'), 'izq', ev => ev.clientX - document.querySelector('.izq, .cajon').parentElement.querySelector('.lado').getBoundingClientRect().right - 10);
  arrastrar(document.querySelector('.divisor[data-d=der]'), 'der', ev => r().right - ev.clientX);

  // ---------------- barra de música pequeña (abre la ventanita de Música)
  window.JCMusica = { actual: null };
  window.pintarMusMini = () => {
    if (window.publicarPanel) publicarPanel();
    const a = window.JCMusica.actual;
    $('musMini').hidden = !a;
    $('musMini').classList.toggle('sonando', !!(a && a.sonando));
    $('musMiniNombre').textContent = a ? a.nombre : 'Música';
    $('musMiniSub').textContent = a ? (a.fuente + (a.sonando ? ' · sonando' : ' · en pausa')) : 'Tu música MP3';
    $('musMiniPlay').hidden = !a;
    $('musMiniPlay').textContent = a && a.sonando ? 'II' : '▶';
  };
  $('musMiniPlay').onclick = () => { const a = window.JCMusica.actual; if (a && a.alternar) a.alternar(); };
  $('musMiniAbrir').onclick = () => document.querySelector('.btn-der[data-panel=musica]').click();
  // ---------------- YouTube: pega el link en cualquier parte y se proyecta (queda guardado en Multimedia)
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
