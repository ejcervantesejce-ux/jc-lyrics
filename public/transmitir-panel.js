// Panel · Transmitir en vivo: abre la Mesa de transmisión (aquí o desde la Mac) y muestra arriba si estás en vivo.
(() => {
  const fmtDur = ms => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
  let est = { transmisiones: [] }, sondeo = 0;
  const abrirMesa = () => { const w = window.open('/mesa', 'jc-mesa', 'popup,width=1280,height=860'); if (!w) location.href = '/mesa'; };
  $('btnTransmitir').onclick = abrirMesa;
  $('txAbrirMesa').onclick = abrirMesa;
  function pintar() {
    const vivos = (est.transmisiones || []).filter(t => !t.ensayo);
    const activo = vivos.find(t => t.activo), conectando = vivos.some(t => t.conectando);
    const b = $('btnTransmitir');
    b.classList.toggle('al-aire', !!activo); b.classList.toggle('conectando', !activo && conectando);
    $('btnTransmitirTxt').textContent = activo ? 'EN VIVO ' + fmtDur(activo.duracion || 0) + (vivos.length > 1 ? ' · ' + vivos.length : '') : conectando ? 'Conectando…' : 'Transmitir';
    b.title = vivos.length ? vivos.map(t => `${t.id}: ${t.activo ? 'en vivo' : 'conectando'}`).join(' · ') : 'Transmitir en vivo a TikTok, Facebook o YouTube (sin OBS)';
  }
  async function leer() { try { est = await (await fetch('/api/transmision')).json(); } catch {} pintar(); }
  function seguir() { clearInterval(sondeo); if ((est.transmisiones || []).some(t => !t.ensayo)) sondeo = setInterval(leer, 1000); }
  window.alEstadoTransmision = e => { est = { ...est, ...e }; pintar(); seguir(); };
  window.pintarTransmision = async () => {
    await leer();
    const ips = (D.ips || []).filter(Boolean), puerto = D.puerto || location.port;
    $('txDirecciones').replaceChildren(...(ips.length ? ips : ['IP-de-esta-compu']).map(ip => el('div', { class: 'tx-dir' }, el('code', { text: `http://${ip}:${puerto}/mesa` }),
      el('button', { type: 'button', class: 'btn mini', text: 'Copiar', onclick: () => { navigator.clipboard?.writeText(`http://${ip}:${puerto}/mesa`); avisar('Dirección copiada'); } }))),
      el('div', { class: 'pista', text: 'PIN: ' + (D.ajustes && D.ajustes.pin || '(Ajustes → Celular y PIN)') }));
    $('txFfmpeg').innerHTML = est.electron === false ? '⚠ Para transmitir usa la app J.C. Lyrics de Windows (no el navegador).'
      : est.ffmpeg ? '✓ Listo para transmitir (ffmpeg encontrado).' : '⚠ Falta <b>ffmpeg</b>, gratis: clic derecho en Inicio → Terminal → escribe <code>winget install ffmpeg</code> → Enter. Luego cierra y abre J.C. Lyrics.';
  };
  leer().then(seguir);
})();
