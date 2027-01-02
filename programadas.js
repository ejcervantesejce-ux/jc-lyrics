// J.C. Lyrics · Tareas programadas: qué se presenta y a qué hora exacta.
// El servidor lleva el reloj y avisa al panel, que es quien sabe ponerlo al aire. Si hay varios paneles abiertos, solo uno la toma.
'use strict';
const TIPOS = ['item', 'fondo', 'tema', 'cuenta', 'accion'];
const MARGEN = 30000;              // si el panel se está recargando a esa hora, se intenta durante 30 s; después ya no sale tarde
const GUARDAR = 24 * 3600 * 1000;  // las que ya pasaron se ven un día

module.exports = function crear({ lista = [], guardar, lanzar, alCambiar = () => {}, nuevoId, ahora = Date.now }) {
  let reloj = null;
  const pendientes = () => lista.filter(t => t.estado === 'pendiente');
  const ordenar = () => lista.sort((a, b) => a.hora - b.hora);
  function cambio() { ordenar(); guardar(lista); alCambiar(lista); girar(); }
  function girar() {
    clearTimeout(reloj); reloj = null;
    const t = ahora();
    const tarde = pendientes().filter(x => t - x.hora > MARGEN);
    if (tarde.length) { for (const x of tarde) { x.estado = 'perdida'; x.error = 'J.C. Lyrics no estaba abierta a esa hora.'; } guardar(lista); alCambiar(lista); }
    const p = pendientes(); if (!p.length) return;
    const tocan = p.filter(x => x.hora <= t);
    for (const x of tocan) lanzar(x);
    // Como mucho un segundo de espera: así no afecta que se cambie la hora o se suspenda la computadora
    const falta = Math.min(1000, ...p.filter(x => x.hora > t).map(x => x.hora - t));
    reloj = setTimeout(girar, Math.max(1, falta));
  }
  const buscar = id => lista.find(x => x.id === id);
  const error = (msg, codigo = 400) => Object.assign(new Error(msg), { codigo });
  const api = {
    lista: () => lista,
    poner({ id, hora, tarea }) {
      hora = Math.round(Number(hora));
      if (!Number.isFinite(hora)) throw error('Elige la hora.');
      if (hora < ahora() - 1000) throw error('Esa hora ya pasó.');
      if (!tarea || typeof tarea !== 'object' || !TIPOS.includes(tarea.tipo) || !String(tarea.nombre || '').trim()) throw error('Elige qué se va a presentar.');
      if (JSON.stringify(tarea).length > 200000) throw error('Esa tarea es demasiado grande.');
      for (const x of lista.filter(x => x.estado !== 'pendiente' && ahora() - x.hora > GUARDAR)) lista.splice(lista.indexOf(x), 1);
      const limpia = { ...tarea, nombre: String(tarea.nombre).trim().slice(0, 120) };
      let t = id && buscar(id);
      if (id && !t) throw error('Esa tarea ya no existe.', 404);
      if (!t && pendientes().length >= 100) throw error('Ya hay 100 tareas programadas. Quita alguna primero.');
      if (t) { Object.assign(t, { hora, tarea: limpia, estado: 'pendiente' }); delete t.error; } else lista.push(t = { id: nuevoId(), hora, tarea: limpia, estado: 'pendiente' });
      cambio(); return t;
    },
    ya(id) { const t = buscar(id); if (!t) throw error('Esa tarea ya no existe.', 404); Object.assign(t, { hora: ahora(), estado: 'pendiente' }); delete t.error; cambio(); return t; },
    quitar(id) { const i = lista.findIndex(x => x.id === id); if (i >= 0) { lista.splice(i, 1); cambio(); } },
    // El primer panel que la toma es el que la pone al aire
    tomar(id) { const t = buscar(id); if (!t || t.estado !== 'pendiente' || t.hora > ahora()) return null; t.estado = 'hecha'; cambio(); return t; },
    fallo(id, msg) { const t = buscar(id); if (t && t.estado === 'hecha') { t.estado = 'fallo'; t.error = String(msg || 'No se pudo presentar.').slice(0, 200); cambio(); } },
    parar() { clearTimeout(reloj); },
  };
  ordenar(); alCambiar(lista); girar();
  return api;
};
