// Encuentra citas bíblicas en lo que alguien va diciendo: «Juan capítulo tres, versículo dieciséis» → Juan 3:16.
// Recibe el texto del reconocedor de voz, que a veces escribe los números con letras y a veces con cifras.
'use strict';

const sinTildes = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Cada libro (1 a 66) con las formas en que se dice
const NOMBRES = {
  1: ['genesis'], 2: ['exodo'], 3: ['levitico'], 4: ['numeros'], 5: ['deuteronomio'], 6: ['josue'], 7: ['jueces'], 8: ['rut'],
  15: ['esdras'], 16: ['nehemias'], 17: ['ester'], 18: ['job'], 19: ['salmo', 'salmos'], 20: ['proverbio', 'proverbios'],
  21: ['eclesiastes'], 22: ['cantares', 'cantar'], 23: ['isaias'], 24: ['jeremias'], 25: ['lamentaciones'], 26: ['ezequiel'],
  27: ['daniel'], 28: ['oseas'], 29: ['joel'], 30: ['amos'], 31: ['abdias'], 32: ['jonas'], 33: ['miqueas'], 34: ['nahum'],
  35: ['habacuc'], 36: ['sofonias'], 37: ['hageo'], 38: ['zacarias'], 39: ['malaquias'], 40: ['mateo'], 41: ['marcos'],
  42: ['lucas'], 43: ['juan'], 44: ['hechos'], 45: ['romanos'], 48: ['galatas'], 49: ['efesios'], 50: ['filipenses'],
  51: ['colosenses'], 56: ['tito'], 57: ['filemon'], 58: ['hebreos'], 59: ['santiago'], 65: ['judas'], 66: ['apocalipsis'],
};
// Libros que se dicen con «primera», «segunda» o «tercera»: el número del primero y cuántos hay
const NUMERADOS = {
  samuel: [9, 2], reyes: [11, 2], cronicas: [13, 2], corintios: [46, 2], tesalonicenses: [52, 2], timoteo: [54, 2], pedro: [60, 2], juan: [62, 3],
};
const LIBRO_DE = new Map(Object.entries(NOMBRES).flatMap(([n, formas]) => formas.map(f => [f, Number(n)])));
const TODOS = [...new Set([...LIBRO_DE.keys(), ...Object.keys(NUMERADOS)])];

const ORDINALES = { primera: 1, primero: 1, primer: 1, '1a': 1, '1ra': 1, segunda: 2, segundo: 2, '2a': 2, '2da': 2, tercera: 3, tercero: 3, tercer: 3, '3a': 3, '3ra': 3 };
const UNIDADES = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9 };
const FIJOS = { diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
  veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26,
  veintisiete: 27, veintiocho: 28, veintinueve: 29 };
const DECENAS = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };

const CAPITULO = new Set(['capitulo', 'capitulos', 'cap']);
const VERSICULO = new Set(['versiculo', 'versiculos', 'verso', 'versos', 'vers', 'vs']);
const NEXO = new Set(['el', 'la', 'los', 'las', 'en', 'de', 'del', 'su', 'desde', 'y', ',']);
const HASTA = new Set(['al', 'a', 'hasta', '-']);
const ANTES_DEL_LIBRO = new Set(['de', 'del', 'a', 'al', 'los', 'las', 'la', 'el', 'segun', 'san', 'carta', 'epistola', 'libro', 'evangelio', 'apostol', 'pablo', 'profeta', ',']);

// ------------------------------------------------------------------ texto → piezas
// Una pieza es una palabra, un número ya leído ({ n, cifras }) o un signo
function piezas(texto) {
  const crudas = sinTildes(texto).replace(/(\d+)\s*[ºª°]/g, '$1a').match(/\d+(?:ra|da|a)\b|\d+|[a-zñ]+|[,.;:?!-]/g) || [];
  const out = [];
  for (let i = 0; i < crudas.length; i++) {
    const p = crudas[i];
    if (/^\d+$/.test(p)) { out.push({ n: Number(p), cifras: true }); continue; }
    let n = null, sig = i + 1;
    if (p === 'cien') n = 100;
    else if (p === 'ciento') {
      n = 100;
      const r = menorDeCien(crudas, sig);
      if (r) { n += r.n; sig = r.sig; }
    } else {
      const r = menorDeCien(crudas, i);
      if (r) { n = r.n; sig = r.sig; }
    }
    if (n != null) { out.push({ n, palabra: p }); i = sig - 1; } else out.push(p);
  }
  return out;
}
function menorDeCien(ps, i) {
  const p = ps[i];
  if (p in FIJOS) {
    if ((p === 'diez' || p === 'veinte') && ps[i + 1] === 'y' && ps[i + 2] in UNIDADES) return { n: FIJOS[p] + UNIDADES[ps[i + 2]], sig: i + 3 };
    return { n: FIJOS[p], sig: i + 1 };
  }
  if (p in DECENAS) return ps[i + 1] === 'y' && ps[i + 2] in UNIDADES ? { n: DECENAS[p] + UNIDADES[ps[i + 2]], sig: i + 3 } : { n: DECENAS[p], sig: i + 1 };
  if (p in UNIDADES) return { n: UNIDADES[p], sig: i + 1 };
  return null;
}
const esNum = x => !!x && typeof x === 'object';

// ------------------------------------------------------------------ nombre del libro
function distancia(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let fila = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const nueva = [i];
    for (let j = 1; j <= b.length; j++) nueva[j] = Math.min(fila[j] + 1, nueva[j - 1] + 1, fila[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    fila = nueva;
  }
  return fila[b.length];
}
// El nombre exacto, o uno largo que el reconocedor escribió casi igual («ereos» → hebreos)
const parecidos = new Map();
function nombreDeLibro(p) {
  if (typeof p !== 'string') return null;
  if (LIBRO_DE.has(p) || p in NUMERADOS) return { nombre: p, exacto: true };
  if (p.length < 5) return null;
  if (!parecidos.has(p)) {
    // Hebreos pierde su «h» y su «b» con facilidad: se le perdonan dos letras, como a las palabras largas
    const permitidas = t => t === 'hebreos' || (p.length >= 8 && t.length >= 7) ? 2 : 1;
    const cerca = TODOS.filter(t => t.length >= 6).map(t => ({ t, d: distancia(p, t, 2) })).filter(x => x.d <= permitidas(x.t)).sort((a, b) => a.d - b.d);
    if (parecidos.size > 5000) parecidos.clear();
    parecidos.set(p, cerca.length && (cerca.length === 1 || cerca[0].d < cerca[1].d) ? { nombre: cerca[0].t, exacto: false } : null);
  }
  return parecidos.get(p);
}
// Lee el libro que está en la posición i, con el «primera de…» que tenga antes
function leerLibro(ps, i) {
  const hallado = nombreDeLibro(ps[i]);
  if (!hallado) return null;
  let j = i - 1, ordinal = 0;
  for (let k = 0; k < 6 && j >= 0 && typeof ps[j] === 'string' && ANTES_DEL_LIBRO.has(ps[j]); k++) j--;
  const antes = ps[j];
  if (typeof antes === 'string' && antes in ORDINALES) ordinal = ORDINALES[antes];
  else if (esNum(antes) && antes.cifras && antes.n <= 3 && !ps.slice(j + 1, i).includes(',') && !(CAPITULO.has(ps[j - 1]) || VERSICULO.has(ps[j - 1]) || esNum(ps[j - 1]))) ordinal = antes.n;
  const serie = NUMERADOS[hallado.nombre];
  if (serie && ordinal) return ordinal <= serie[1] ? { libro: serie[0] + ordinal - 1, exacto: hallado.exacto, ini: j } : null;
  if (!LIBRO_DE.has(hallado.nombre)) return null; // «Corintios trece», sin decir si es primera o segunda
  return { libro: LIBRO_DE.get(hallado.nombre), exacto: hallado.exacto, ini: i };
}

// ------------------------------------------------------------------ capítulo y versículos
// Salta «en el», comas y puntos. Devuelve la posición y qué palabra clave encontró
function saltar(ps, i, permitidos) {
  let clave = null, pausa = false;
  for (; i < ps.length; i++) {
    const p = ps[i];
    if (typeof p !== 'string') break;
    if (CAPITULO.has(p) || VERSICULO.has(p)) {
      const c = CAPITULO.has(p) ? 'cap' : 'ver';
      if (clave && clave !== c) break;
      clave = c;
    } else if (/^[.;:]$/.test(p)) pausa = true;
    else if (!permitidos.has(p)) break;
  }
  return { i, clave, pausa };
}

/**
 * Busca citas en el texto. `versosDe(libro, capitulo)` dice cuántos versículos hay (0 si no existe).
 * Cada resultado: { libro, cap, v1, v2, exacto, ini, abierta }
 *   v1 es null si solo se dijo el capítulo. `abierta`: la cita llega al final del texto y podría seguir.
 */
function buscarCitas(texto, versosDe) {
  const ps = piezas(texto), out = [];
  const alFinal = i => ps.slice(i).every(p => typeof p === 'string' && (NEXO.has(p) || HASTA.has(p) || CAPITULO.has(p) || VERSICULO.has(p) || /^\W$/.test(p)));
  const agregar = (l, cap, v, fin) => {
    const total = versosDe(l.libro, cap);
    if (!total || (v && (v.v1 < 1 || v.v1 > total))) return false;
    const v2 = v && v.v2 > v.v1 && v.v2 <= total ? v.v2 : v ? v.v1 : null;
    out.push({ libro: l.libro, cap, v1: v ? v.v1 : null, v2, exacto: l.exacto, ini: l.ini, abierta: alFinal(fin) });
    return true;
  };
  // Desde el primer versículo: «dieciséis», «del cuatro al siete», «ocho y nueve»
  const leerVersos = i => {
    const v = { v1: ps[i].n, v2: ps[i].n }; let fin = i + 1;
    const nexo = ps[fin] === ',' ? fin + 1 : fin;
    if (typeof ps[nexo] === 'string' && (HASTA.has(ps[nexo]) || ps[nexo] === 'y')) {
      let k = nexo + 1;
      while (typeof ps[k] === 'string' && (ps[k] === 'el' || ps[k] === 'la' || VERSICULO.has(ps[k]))) k++;
      if (esNum(ps[k]) && ps[k].n > v.v1 && (ps[nexo] !== 'y' || ps[k].n === v.v1 + 1)) { v.v2 = ps[k].n; fin = k + 1; }
    }
    return { v, fin };
  };
  // «316» o «4031»: el reconocedor pegó el capítulo con el versículo
  const separar = (libro, n) => {
    const t = String(n), ok = [];
    for (let k = 1; k < t.length; k++) if (t[k] !== '0' && Number(t.slice(k)) <= versosDe(libro, Number(t.slice(0, k)))) ok.push([Number(t.slice(0, k)), Number(t.slice(k))]);
    return ok.length === 1 ? ok[0] : null;
  };

  for (let i = 0; i < ps.length; i++) {
    const l = leerLibro(ps, i);
    if (!l) continue;

    // «capítulo tres de Juan, versículo dieciséis» y «versículo dieciséis del capítulo tres de Juan»
    let j = l.ini - 1;
    while (j >= 0 && typeof ps[j] === 'string' && ANTES_DEL_LIBRO.has(ps[j])) j--;
    if (j < l.ini - 1 && esNum(ps[j]) && CAPITULO.has(ps[j - 1])) {
      const cap = ps[j].n;
      const s = saltar(ps, i + 1, NEXO);
      if (s.clave === 'ver' && esNum(ps[s.i])) { const r = leerVersos(s.i); if (agregar(l, cap, r.v, r.fin)) { i = r.fin - 1; continue; } }
      let k = j - 2;
      while (k >= 0 && typeof ps[k] === 'string' && NEXO.has(ps[k])) k--;
      if (esNum(ps[k])) {
        let ini = k;
        while (ini > 0 && (esNum(ps[ini - 1]) || HASTA.has(ps[ini - 1]) || ps[ini - 1] === 'y')) ini--;
        while (!esNum(ps[ini])) ini++;
        if (VERSICULO.has(ps[ini - 1]) || VERSICULO.has(ps[ini - 2])) { if (agregar(l, cap, leerVersos(ini).v, i + 1)) continue; }
      }
      agregar(l, cap, null, i + 1);
      continue;
    }

    // «cantar de los cantares», «hechos de los apóstoles»
    let sig = i + 1;
    if (ps[sig] === 'de' && ps[sig + 1] === 'los' && ['cantares', 'apostoles'].includes(ps[sig + 2])) sig += 3;
    const a = saltar(ps, sig, NEXO);
    if (!esNum(ps[a.i]) || a.clave === 'ver') continue;
    const cap = ps[a.i].n;
    if (ps[a.i].cifras && !versosDe(l.libro, cap)) {
      const par = separar(l.libro, cap);
      if (par) { agregar(l, par[0], { v1: par[1], v2: par[1] }, a.i + 1); i = a.i; }
      continue;
    }
    const b = saltar(ps, a.i + 1, new Set([...NEXO, '-']));
    if (esNum(ps[b.i]) && b.clave !== 'cap') {
      // «Juan tres y cuatro» no es Juan 3:4
      const soloY = ps.slice(a.i + 1, b.i).includes('y') && !b.clave;
      const r = leerVersos(b.i);
      if (!soloY && agregar(l, cap, r.v, r.fin)) { i = r.fin - 1; continue; }
    }
    // Solo el capítulo: hace falta la palabra, porque «Juan tres» o «números dos» se dicen por otras razones
    if (a.clave === 'cap' || l.libro === 19) { agregar(l, cap, null, a.i + 1); i = a.i; }
    // La gente deja la cita a medias mientras busca: no se inventa el versículo
  }
  return out;
}

// «versículo diecisiete», sin libro: se entiende del capítulo que se está leyendo
function versiculoSuelto(texto) {
  const ps = piezas(texto);
  for (let i = ps.length - 1; i > 0; i--) if (esNum(ps[i]) && VERSICULO.has(ps[i - 1])) return { v: ps[i].n, abierta: ps.slice(i + 1).every(p => typeof p === 'string' && /^\W$/.test(p)) };
  return null;
}

module.exports = { buscarCitas, versiculoSuelto, piezas };
