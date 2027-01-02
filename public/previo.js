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
    return { texto: 'Santo, santo, santo,\nSeñor omnipotente', ref: '', tipo: 'cancion' };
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
    lienzo.replaceChildren(); $('previoBotones').replaceChildren();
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

  // Fondos animados y del Estudio: botón de cada uno
  window.verFondoEnPrevio = (f, nombre) => mostrar({ nombre, fondo: f, botones: [['Usar de fondo', 'primario', () => usarFondo(f, 'todo')], ['Solo en canciones', '', () => usarFondo(f, 'canciones')], ['Solo en la Biblia', '', () => usarFondo(f, 'biblia')]] });
  // Multimedia: botón «Previo» de cada medio
  window.verMedioEnPrevio = m => {
    const f = { tipo: m.tipo, src: m.src };
    mostrar({ nombre: m.titulo || m.nombre, fondo: f, botones: [['Usar de fondo', 'primario', () => usarFondo(f, 'todo')], ['Solo en canciones', '', () => usarFondo(f, 'canciones')], ['Solo en la Biblia', '', () => usarFondo(f, 'biblia')], ['Al aire', '', () => proyectarMedio(m.nombre, m.titulo || m.nombre)]] });
  };
})();
