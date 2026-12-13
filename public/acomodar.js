// Acomodar en la pantalla: mover y cambiar el tamaño de la letra y del logo arrastrándolos (como en OBS o FreeShow).
// Se guarda en % de la pantalla, así sirve igual en cualquier proyector.
(() => {
  const W = 1920, H = 1080;
  const esc = $('acEscena'), cajaL = $('acLetra'), cajaG = $('acLogo');
  let aspectoLogo = 1, enviarT = 0, pendiente = null, muestraPuesta = false;

  const temaVivo = () => (vivo && vivo.tema) || {};
  // Caja de la letra según el tema (cuando no se ha acomodado a mano)
  function letraDelTema() {
    const est = JC.estiloDe(temaVivo(), null, 'cancion');
    const z = JC.zona(est.posicion, { margenX: est.margenX });
    const top = z.top != null ? z.top : H - z.bottom - z.height;
    const alto = z.top != null && z.bottom != null ? H - z.top - z.bottom : z.height;
    return { x: z.left / W * 100, y: top / H * 100, w: (W - z.left - z.right) / W * 100, h: alto / H * 100 };
  }
  // Logo: tamaño (alto en % de la pantalla) y posición
  function logoActual() {
    const lc = vivo.logoCfg || {}, h = lc.tamano || 12, w = h * H / W * aspectoLogo, m = 5;
    const ml = vivo.marco && vivo.marco.logo;
    if (ml && lc.posicion !== 'centro') return { x: ml.x, y: ml.y, w, h };
    const [vert, lado] = (lc.posicion || 'abajo-izq').split('-');
    if (lc.posicion === 'centro') return { x: 50 - w / 2, y: 50 - h / 2, w, h };
    return { x: lado === 'der' ? 100 - w - m * H / W : m * H / W, y: vert === 'arriba' ? m : 100 - h - m, w, h };
  }
  const poner = (caja, r) => Object.assign(caja.style, { left: r.x + '%', top: r.y + '%', width: r.w + '%', height: r.h + '%' });
  function pintar() {
    poner(cajaL, (vivo.marco && vivo.marco.texto) || letraDelTema());
    poner(cajaG, logoActual());
    cajaG.hidden = !vivo.logo;
    cajaG.classList.toggle('en-centro', (vivo.logoCfg || {}).posicion === 'centro');
    cajaG.title = (vivo.logoCfg || {}).posicion === 'centro' ? 'Está en el centro: al moverlo pasa a quedar donde lo sueltes' : '';
  }
  // Se manda al proyector mientras arrastras (sin saturar)
  function mandar(c) {
    pendiente = { ...(pendiente || {}), ...c, marco: { ...((pendiente && pendiente.marco) || {}), ...(c.marco || {}) } };
    if (!c.marco) delete pendiente.marco;
    if (enviarT) return;
    enviarT = setTimeout(() => { enviarT = 0; const p = pendiente; pendiente = null; enviar(p); }, 90);
  }
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));

  function arrastrable(caja, tipo) {
    caja.addEventListener('pointerdown', ev => {
      ev.preventDefault();
      const asa = ev.target.classList.contains('ac-asa');
      const b = esc.getBoundingClientRect(), r0 = { x: parseFloat(caja.style.left), y: parseFloat(caja.style.top), w: parseFloat(caja.style.width), h: parseFloat(caja.style.height) };
      const x0 = ev.clientX, y0 = ev.clientY;
      caja.setPointerCapture(ev.pointerId); caja.classList.add('mueve');
      if (tipo === 'logo' && (vivo.logoCfg || {}).posicion === 'centro') vivo.logoCfg = { ...vivo.logoCfg, posicion: 'abajo-izq' }, mandar({ logoCfg: { posicion: 'abajo-izq' } });
      const mover = e => {
        const dx = (e.clientX - x0) / b.width * 100, dy = (e.clientY - y0) / b.height * 100;
        let r = { ...r0 };
        if (asa) {
          if (tipo === 'logo') { const h = lim(r0.h + dy, 3, 40); r.h = h; r.w = h * H / W * aspectoLogo; }
          else { r.w = lim(r0.w + dx, 10, 100 - r0.x); r.h = lim(r0.h + dy, 6, 100 - r0.y); }
        } else {
          r.x = lim(r0.x + dx, 0, 100 - r0.w); r.y = lim(r0.y + dy, 0, 100 - r0.h);
          // Se pega al centro de la pantalla si pasa cerca
          const centrado = Math.abs(r.x + r.w / 2 - 50) < 1.2;
          if (centrado) r.x = 50 - r.w / 2;
          $('acGuia').hidden = !centrado;
        }
        poner(caja, r);
        if (tipo === 'letra') mandar({ marco: { texto: { x: r.x, y: r.y, w: r.w, h: r.h } } });
        else mandar({ marco: { logo: { x: r.x, y: r.y } }, ...(asa ? { logoCfg: { tamano: Math.round(r.h * 10) / 10 } } : {}) });
      };
      const soltar = () => { caja.classList.remove('mueve'); $('acGuia').hidden = true; caja.removeEventListener('pointermove', mover); caja.removeEventListener('pointerup', soltar); caja.removeEventListener('pointercancel', soltar); };
      caja.addEventListener('pointermove', mover); caja.addEventListener('pointerup', soltar); caja.addEventListener('pointercancel', soltar);
    });
  }
  arrastrable(cajaL, 'letra'); arrastrable(cajaG, 'logo');

  // Si no hay nada al aire, se pone una letra de muestra para ver cómo queda (y se quita al cerrar)
  function ponerMuestra() {
    if (!$('acMuestra').checked || (vivo.texto && vivo.texto.texto) || vivo.anuncio || vivo.diseno) return;
    muestraPuesta = true;
    enviar({ texto: { texto: 'Cuán grande es Él\nCuán grande es Él', ref: '', tipo: 'cancion', etiqueta: 'Muestra' } });
  }
  function quitarMuestra() { if (muestraPuesta && vivo.texto && vivo.texto.etiqueta === 'Muestra') enviar({ texto: null }); muestraPuesta = false; }
  $('acMuestra').onchange = e => e.target.checked ? ponerMuestra() : quitarMuestra();

  $('btnAcomodar').onclick = () => {
    const lc = vivo.logoCfg || {};
    const img = new Image(); img.onload = () => { aspectoLogo = img.naturalWidth / img.naturalHeight || 1; pintar(); }; img.src = '/logos/' + encodeURIComponent(lc.nombre || '');
    $('acVista').src = (hostAparte('vista') || '') + '/salida/horizontal?vista=1';
    pintar();
    $('dlgAcomodar').showModal();
    ponerMuestra();
  };
  $('acResLetra').onclick = () => { enviar({ marco: { texto: null } }); setTimeout(pintar, 300); avisar('La letra vuelve a donde la pone el tema'); };
  $('acResLogo').onclick = () => { enviar({ marco: { logo: null } }); setTimeout(pintar, 300); avisar('El logo vuelve a su esquina'); };
  $('acListo').onclick = () => $('dlgAcomodar').close();
  $('dlgAcomodar').addEventListener('close', () => { quitarMuestra(); $('acVista').src = 'about:blank'; });
  // Si algo cambia mientras está abierta (otro tema, logo), se vuelven a dibujar las cajas
  let k = '';
  setInterval(() => {
    if (!$('dlgAcomodar').open || document.querySelector('.ac-caja.mueve')) return;
    const n = JSON.stringify([vivo.marco, vivo.logoCfg, vivo.logo, vivo.tema && vivo.tema.id]);
    if (n !== k) { k = n; pintar(); }
  }, 400);
})();
