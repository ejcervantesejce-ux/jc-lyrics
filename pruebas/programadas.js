// Prueba de las tareas programadas:  node pruebas/programadas.js
'use strict';
const assert = require('assert');
const crear = require('../programadas.js');
const espera = ms => new Promise(ok => setTimeout(ok, ms));
const tarea = nombre => ({ tipo: 'item', nombre, item: {} });
(async () => {
  let n = 0, guardado = null, lanzadas = [], desfase = 0;
  const ahora = () => Date.now() + desfase;
  const nueva = (lista = []) => crear({ lista, guardar: l => { guardado = JSON.parse(JSON.stringify(l)); }, lanzar: t => lanzadas.push([t.tarea.nombre, ahora() - t.hora, t.id]), nuevoId: () => 't' + ++n, ahora });
  let p = nueva();
  assert.throws(() => p.poner({ hora: ahora() - 5000, tarea: tarea('x') }), /ya pasó/);
  assert.throws(() => p.poner({ hora: 'x', tarea: tarea('x') }), /hora/);
  assert.throws(() => p.poner({ hora: ahora() + 5000, tarea: { tipo: 'otro', nombre: 'x' } }), /Elige/);

  // Sale a la hora, no antes, y la toma un solo panel
  const t = p.poner({ hora: ahora() + 1500, tarea: tarea('video') });
  await espera(1300); assert.equal(lanzadas.length, 0); assert.equal(p.tomar(t.id), null);
  await espera(300); assert.equal(lanzadas.length, 1); assert(lanzadas[0][1] >= 0 && lanzadas[0][1] < 60, 'retraso ' + lanzadas[0][1]);
  assert.equal(p.tomar(t.id).id, t.id); assert.equal(p.tomar(t.id), null);
  await espera(1100); assert.equal(lanzadas.length, 1);
  p.fallo(t.id, 'no existe'); assert.equal(guardado[0].estado, 'fallo');

  // Quitada no sale; editada sale a la hora nueva
  lanzadas = [];
  const a = p.poner({ hora: ahora() + 300, tarea: tarea('a') }), b = p.poner({ hora: ahora() + 300, tarea: tarea('b') });
  p.quitar(a.id); p.poner({ id: b.id, hora: ahora() + 800, tarea: tarea('b2') });
  await espera(500); assert.equal(lanzadas.length, 0);
  await espera(400); assert.deepEqual(lanzadas.map(x => x[0]), ['b2']);
  p.parar();

  // Al volver a abrir: la pendiente sigue; la de hace rato no sale tarde
  lanzadas = [];
  p = nueva([{ id: 'v', hora: ahora() - 60000, tarea: tarea('vieja'), estado: 'pendiente' }, { id: 'f', hora: ahora() + 400, tarea: tarea('futura'), estado: 'pendiente' }]);
  assert.equal(p.lista()[0].estado, 'perdida');
  await espera(500); assert.deepEqual(lanzadas.map(x => x[0]), ['futura']); p.tomar('f');

  // Si se adelanta el reloj de la computadora, sale en menos de un segundo
  lanzadas = []; p.poner({ hora: ahora() + 20000, tarea: tarea('reloj') }); desfase = 19900;
  await espera(1200); assert.equal(lanzadas[0][0], 'reloj'); p.parar();
  console.log('Todo bien');
})().catch(e => { console.error(e); process.exit(1); });
