// Previo: antes de poner un tema o un fondo, se ve aquí con su movimiento y con la letra de la diapositiva.
// Nada sale al proyector hasta que tocas «Usar…».
(() => {
  const P = { parar: null, ro: null };
  const caja = $('previoPantalla'), lienzo = $('previoLienzo');
  const ajustar = () => escalar(caja, lienzo);
  P.ro = new ResizeObserver(ajustar); P.ro.observe(caja);

  // La letra de muestra: la diapositiva elegida (o la primera) de lo que está abierto
  function muestra() {
    if (pres && ['cancion', 'biblia', 'texto'].includes(pres.tipo) && pres.diapos && pres.diapos.length) {
      const d = pres.diapos[pres.objetivo ?? 0] || pres.diapos[0];
      if (d && d.texto) return { texto: d.texto, ref: d.ref || '', tipo: pres.tipo };
    }
    return { texto: 'Cuán grande es Él\nCuán grande es Él', ref: '', tipo: 'cancion' };
  }
  // Un fondo (de Medios, animado o del Estudio) sobre el tema de lo que está abierto
  function temaConFondo(base, f) {
    const t = { ...base };
    delete t.fondoVertical;
    if (f.tipo === 'anim') t.fondo = 'anim:' + f.src;
    else if (f.tipo === 'estudio') { t.fondo = 'estudio:' + f.src; t.estudio = f.diseno; }
    else t.fondo = decodeURIComponent(String(f.src || '').replace(/^\/medios\//, ''));
    return t;
  }
  function cerrar() {
    if (P.parar) { try { P.parar(); } catch {} P.parar = null; }
    lienzo.replaceChildren();
    $('previo').hidden = true;
    document.querySelectorAll('.en-previo').forEach(n => n.classList.remove('en-previo'));
  }
  // o: { nombre, tema } o { nombre, fondo }, y botones: [[texto, clase, acción]]
  function mostrar(o) {
    if (P.parar) { try { P.parar(); } catch {} P.parar = null; }
    const base = (window.temaDe ? temaDe(pres) : vivo.tema) || {};
    const t = o.fondo ? temaConFondo(base, o.fondo) : o.tema;
    $('previo').hidden = false;
    $('previoNombre').textContent = o.nombre || '';
    P.parar = JC.escena(lienzo, t, muestra(), { animar: true, escalaFondo: .3 });
    lienzo.querySelectorAll('video').forEach(v => { v.muted = true; v.play().catch(() => {}); });
    ajustar();
    $('previoBotones').replaceChildren(...(o.botones || []).map(([texto, clase, accion]) => el('button', { type: 'button', class: 'btn ' + (clase || ''), text: texto, onclick: () => { accion(); cerrar(); } })));
  }
  $('previoCerrar').onclick = cerrar;
  window.previo = { mostrar, cerrar };

  // Fondos animados (Imágenes y videos → Fondos animados): clic = previo
  const rejAnim = $('rejillaAnim');
  rejAnim.addEventListener('click', e => {
    const it = e.target.closest('.anim-item'); if (!it) return;
    e.stopPropagation();
    const i = [...rejAnim.children].indexOf(it), a = JC.FONDOS_ANIM[i]; if (!a) return;
    const f = { tipo: 'anim', src: a.id, nombre: a.nombre };
    mostrar({ nombre: a.nombre, fondo: f, botones: [['▣ Usar de fondo', 'primario', () => usarFondo(f, 'todo')], ['♪ Solo en canciones', '', () => usarFondo(f, 'canciones')]] });
  }, true);
  // Fondos del Estudio: clic = previo
  $('rejillaEstudio').addEventListener('click', e => {
    const it = e.target.closest('.medio-item'); if (!it) return;
    const i = [...$('rejillaEstudio').children].indexOf(it), fz = (D.estudio || [])[i]; if (!fz) return;
    e.stopPropagation();
    const f = { tipo: 'estudio', src: fz.id, nombre: fz.nombre, diseno: fz.diseno };
    mostrar({ nombre: fz.nombre, fondo: f, botones: [['▣ Usar de fondo', 'primario', () => { usarFondo(f, 'todo'); avisar('Fondo: ' + fz.nombre); }], ['♪ Solo en canciones', '', () => usarFondo(f, 'canciones')]] });
  }, true);
  // Imágenes y videos: botón «👁 Previo» de cada medio
  window.verMedioEnPrevio = m => {
    const f = { tipo: m.tipo, src: m.src };
    mostrar({ nombre: m.titulo || m.nombre, fondo: f, botones: [['▣ Usar de fondo', 'primario', () => usarFondo(f, 'todo')], ['♪ Solo en canciones', '', () => usarFondo(f, 'canciones')], ['▶ Al aire', '', () => proyectarMedio(m.nombre, m.titulo || m.nombre)]] });
  };
})();
