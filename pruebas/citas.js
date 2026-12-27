// Prueba lo que entiende voz/citas.js.   node pruebas/citas.js
'use strict';
const { buscarCitas } = require('../voz/citas.js');
// Versículos por capítulo de los libros que se usan aquí; los demás capítulos se dan por buenos con 40
const REALES = { 19: { 23: 6, 119: 176, 103: 22 }, 23: { 40: 31, 4: 6 }, 43: { 3: 36, 1: 51 }, 46: { 13: 13 }, 54: { 3: 16 }, 55: { 3: 17 }, 66: { 2: 29 }, 45: { 8: 39 }, 58: { 11: 40 } };
const CAPS = { 1: 50, 4: 36, 19: 150, 23: 66, 40: 28, 43: 21, 45: 16, 46: 16, 47: 13, 49: 6, 50: 4, 54: 6, 55: 4, 58: 13, 62: 5, 64: 1, 66: 22, 44: 28, 22: 8, 65: 1 };
const versos = (l, c) => c < 1 || c > (CAPS[l] || 30) ? 0 : (REALES[l] || {})[c] || 40;
const di = t => buscarCitas(t, versos).map(c => `${c.libro} ${c.cap}${c.v1 ? ':' + c.v1 : ''}${c.v2 > c.v1 ? '-' + c.v2 : ''}${c.exacto ? '' : '?'}${c.abierta ? '…' : ''}`).join(' | ');

const CASOS = [
  ['Hermanos, abramos la Biblia en Juan tres dieciséis.', '43 3:16…'],
  ['Vamos a leer Juan capítulo tres, versículo dieciséis. Porque', '43 3:16'],
  ['Vamos a leer Juan capítulo 3, versículo 16.', '43 3:16…'],
  ['la primera carta a los Corintios, capítulo trece, versículos del cuatro al siete, dice', '46 13:4-7'],
  ['capítulo 13, versículos del 4 al 7', ''],
  ['primera de Corintios 13, versículos del 4 al 7.', '46 13:4-7…'],
  ['El Salmo veintitrés, verso uno, dice', '19 23:1'],
  ['Leamos en Salmo ciento diecinueve, versículo ciento cinco.', '19 119:105…'],
  ['Salmo ciento diecinueve, versículo ciento', '19 119:100…'],
  ['Salmos 119, versículo 105 y', '19 119:105…'],
  ['Como dice Apocalipsis 2.5, recuerda', '66 2:5'],
  ['segunda de Timoteo 3, dieciséis.', '55 3:16…'],
  ['segunda de Timoteo 316.', '55 3:16…'],
  ['En Efesios 2, 8 y 9, la palabra nos enseña.', '49 2:8-9'],
  ['En Efesios dos ocho y nueve, la palabra', '49 2:8-9'],
  ['Isaías 4031. Los que esperan', '23 40:31'],
  ['Isaías cuarenta treinta y uno, los que', '23 40:31'],
  ['Romanos 8, 28. Y sabemos', '45 8:28'],
  ['Filipenses 4:13. Todo lo puedo', '50 4:13'],
  ['Pómanos 8, 28 y sabemos', '45 8:28?'],
  ['Ereos 11-1. Después la fe', '58 11:1?'],
  ['Juan 3:16-18 dice', '43 3:16-18'],
  ['San Juan diez diez y seis', '43 10:16…'],
  ['primera de Juan uno nueve, si confesamos', '62 1:9'],
  ['1 Juan 1:9 si confesamos', '62 1:9'],
  ['tercera de Juan uno dos amado', '64 1:2'],
  ['en el capítulo tres de Juan, versículo dieciséis, dice', '43 3:16'],
  ['el versículo dieciséis del capítulo tres del evangelio de Juan dice', '43 3:16'],
  ['los versículos cuatro al siete del capítulo trece de primera de Corintios dicen', '46 13:4-7'],
  ['Hechos de los Apóstoles, capítulo dos, versículo cuatro, y fueron', '44 2:4'],
  ['Cantar de los Cantares dos cuatro, me llevó', '22 2:4'],
  ['Juan capítulo tres. Vamos a leer', '43 3'],
  ['el Salmo noventa y uno completo', '19 91'],
  ['Mateo once, versículo cuatro y luego Romanos ocho veintiocho, amén', '40 11:4 | 45 8:28'],
  // Lo que NO es una cita
  ['Hoy Juan tiene tres hijos y dieciséis nietos en la iglesia.', ''],
  ['Vamos a cantar dos coros y después oramos por los hermanos.', ''],
  ['Corintios trece cuatro', ''],
  ['Juan tres y cuatro hermanos más', ''],
  ['Juan tres', ''],
  ['los números dos y tres de la rifa', ''],
  ['Juan 3:99 dice', ''],
  ['Daniel, Marcos y los dos hermanos', ''],
  ['fueron muchos hechos', ''],
  ['nos vemos el domingo a las diez treinta', ''],
];
let mal = 0;
for (const [t, ok] of CASOS) { const r = di(t); if (r !== ok) { mal++; console.log(`✗ «${t}»\n    esperaba: ${ok || '(nada)'}\n    salió:    ${r || '(nada)'}`); } }
console.log(mal ? `${mal} de ${CASOS.length} fallan` : `✓ ${CASOS.length} frases bien`);
process.exit(mal ? 1 : 0);
