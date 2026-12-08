// Generador de códigos QR propio (modo byte, corrección L/M/Q/H, versiones 1 a 40). Funciona en Node y en el navegador.
(function (raiz) {
  'use strict';
  // Por nivel de corrección y versión (1 a 40): [palabras de corrección por bloque, bloques g1, datos g1, bloques g2, datos g2]
  const TABLA = {"L":[null,[7,1,19,0,0],[10,1,34,0,0],[15,1,55,0,0],[20,1,80,0,0],[26,1,108,0,0],[18,2,68,0,0],[20,2,78,0,0],[24,2,97,0,0],[30,2,116,0,0],[18,2,68,2,69],[20,4,81,0,0],[24,2,92,2,93],[26,4,107,0,0],[30,3,115,1,116],[22,5,87,1,88],[24,5,98,1,99],[28,1,107,5,108],[30,5,120,1,121],[28,3,113,4,114],[28,3,107,5,108],[28,4,116,4,117],[28,2,111,7,112],[30,4,121,5,122],[30,6,117,4,118],[26,8,106,4,107],[28,10,114,2,115],[30,8,122,4,123],[30,3,117,10,118],[30,7,116,7,117],[30,5,115,10,116],[30,13,115,3,116],[30,17,115,0,0],[30,17,115,1,116],[30,13,115,6,116],[30,12,121,7,122],[30,6,121,14,122],[30,17,122,4,123],[30,4,122,18,123],[30,20,117,4,118],[30,19,118,6,119]],"M":[null,[10,1,16,0,0],[16,1,28,0,0],[26,1,44,0,0],[18,2,32,0,0],[24,2,43,0,0],[16,4,27,0,0],[18,4,31,0,0],[22,2,38,2,39],[22,3,36,2,37],[26,4,43,1,44],[30,1,50,4,51],[22,6,36,2,37],[22,8,37,1,38],[24,4,40,5,41],[24,5,41,5,42],[28,7,45,3,46],[28,10,46,1,47],[26,9,43,4,44],[26,3,44,11,45],[26,3,41,13,42],[26,17,42,0,0],[28,17,46,0,0],[28,4,47,14,48],[28,6,45,14,46],[28,8,47,13,48],[28,19,46,4,47],[28,22,45,3,46],[28,3,45,23,46],[28,21,45,7,46],[28,19,47,10,48],[28,2,46,29,47],[28,10,46,23,47],[28,14,46,21,47],[28,14,46,23,47],[28,12,47,26,48],[28,6,47,34,48],[28,29,46,14,47],[28,13,46,32,47],[28,40,47,7,48],[28,18,47,31,48]],"Q":[null,[13,1,13,0,0],[22,1,22,0,0],[18,2,17,0,0],[26,2,24,0,0],[18,2,15,2,16],[24,4,19,0,0],[18,2,14,4,15],[22,4,18,2,19],[20,4,16,4,17],[24,6,19,2,20],[28,4,22,4,23],[26,4,20,6,21],[24,8,20,4,21],[20,11,16,5,17],[30,5,24,7,25],[24,15,19,2,20],[28,1,22,15,23],[28,17,22,1,23],[26,17,21,4,22],[30,15,24,5,25],[28,17,22,6,23],[30,7,24,16,25],[30,11,24,14,25],[30,11,24,16,25],[30,7,24,22,25],[28,28,22,6,23],[30,8,23,26,24],[30,4,24,31,25],[30,1,23,37,24],[30,15,24,25,25],[30,42,24,1,25],[30,10,24,35,25],[30,29,24,19,25],[30,44,24,7,25],[30,39,24,14,25],[30,46,24,10,25],[30,49,24,10,25],[30,48,24,14,25],[30,43,24,22,25],[30,34,24,34,25]],"H":[null,[17,1,9,0,0],[28,1,16,0,0],[22,2,13,0,0],[16,4,9,0,0],[22,2,11,2,12],[28,4,15,0,0],[26,4,13,1,14],[26,4,14,2,15],[24,4,12,4,13],[28,6,15,2,16],[24,3,12,8,13],[28,7,14,4,15],[22,12,11,4,12],[24,11,12,5,13],[24,11,12,0,0],[30,3,15,13,16],[28,2,14,17,15],[28,2,14,19,15],[26,9,13,16,14],[28,15,15,10,16],[30,19,16,6,17],[24,34,13,0,0],[30,16,15,14,16],[30,30,16,2,17],[30,22,15,13,16],[30,33,16,4,17],[30,12,15,28,16],[30,11,15,31,16],[30,19,15,26,16],[30,23,15,25,16],[30,23,15,28,16],[30,19,15,35,16],[30,11,15,46,16],[30,59,16,1,17],[30,22,15,41,16],[30,2,15,64,16],[30,24,15,46,16],[30,42,15,32,16],[30,10,15,67,16],[30,20,15,61,16]]};
  const ALINEACION = [null,[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50],[6,30,54],[6,32,58],[6,34,62],[6,26,46,66],[6,26,48,70],[6,26,50,74],[6,30,54,78],[6,30,56,82],[6,30,58,86],[6,34,62,90],[6,28,50,72,94],[6,26,50,74,98],[6,30,54,78,102],[6,28,54,80,106],[6,32,58,84,110],[6,30,58,86,114],[6,34,62,90,118],[6,26,50,74,98,122],[6,30,54,78,102,126],[6,26,52,78,104,130],[6,30,56,82,108,134],[6,34,60,86,112,138],[6,30,58,86,114,142],[6,34,62,90,118,146],[6,30,54,78,102,126,150],[6,24,50,76,102,128,154],[6,28,54,80,106,132,158],[6,32,58,84,110,136,162],[6,26,54,82,110,138,166],[6,30,58,86,114,142,170]];
  const BITS_NIVEL = { L: 1, M: 0, Q: 3, H: 2 };

  const mult = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };
  function divisor(grado) {
    const r = new Array(grado - 1).fill(0); r.push(1);
    let raizG = 1;
    for (let i = 0; i < grado; i++) {
      for (let j = 0; j < r.length; j++) { r[j] = mult(r[j], raizG); if (j + 1 < r.length) r[j] ^= r[j + 1]; }
      raizG = mult(raizG, 2);
    }
    return r;
  }
  function resto(datos, div) {
    const r = div.map(() => 0);
    for (const b of datos) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= mult(c, f); }); }
    return r;
  }
  function utf8(texto) {
    if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(texto));
    return Array.from(Buffer.from(texto, 'utf8'));
  }

  function matriz(texto, nivel = 'M') {
    nivel = BITS_NIVEL[nivel] != null ? nivel : 'M';
    const bytes = utf8(String(texto));
    const T = TABLA[nivel];
    let v = 1;
    for (; v <= 40; v++) {
      const [, b1, d1, b2, d2] = T[v];
      if (4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= (b1 * d1 + b2 * d2) * 8) break;
    }
    if (v > 40) throw new Error('El texto es demasiado largo para un código QR.');
    const [ec, b1, d1, b2, d2] = T[v];
    const capacidad = (b1 * d1 + b2 * d2) * 8;
    // Bits de datos
    const bits = [];
    const poner = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    poner(4, 4); poner(bytes.length, v < 10 ? 8 : 16); bytes.forEach(b => poner(b, 8));
    poner(0, Math.min(4, capacidad - bits.length));
    while (bits.length % 8) bits.push(0);
    for (let p = 0xec; bits.length < capacidad; p ^= 0xec ^ 0x11) poner(p, 8);
    const datos = []; for (let i = 0; i < bits.length; i += 8) datos.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    // Bloques con corrección de errores, intercalados
    const bloques = [], div = divisor(ec);
    let k = 0;
    for (let i = 0; i < b1 + b2; i++) { const n = i < b1 ? d1 : d2; const d = datos.slice(k, k + n); k += n; bloques.push({ d, e: resto(d, div) }); }
    const final = [];
    for (let i = 0; i < Math.max(d1, d2); i++) bloques.forEach(b => { if (i < b.d.length) final.push(b.d[i]); });
    for (let i = 0; i < ec; i++) bloques.forEach(b => final.push(b.e[i]));
    // Matriz y zonas fijas
    const n = v * 4 + 17;
    const m = Array.from({ length: n }, () => new Array(n).fill(false));
    const fijo = Array.from({ length: n }, () => new Array(n).fill(false));
    const fija = (x, y, c) => { m[y][x] = c; fijo[y][x] = true; };
    for (let i = 0; i < n; i++) { fija(6, i, i % 2 === 0); fija(i, 6, i % 2 === 0); }
    const buscador = (cx, cy) => {
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= n || y >= n) continue;
        const d = Math.max(Math.abs(dx), Math.abs(dy)); fija(x, y, d !== 2 && d !== 4);
      }
    };
    buscador(3, 3); buscador(n - 4, 3); buscador(3, n - 4);
    const al = ALINEACION[v];
    for (let i = 0; i < al.length; i++) for (let j = 0; j < al.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) fija(al[i] + dx, al[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
    const formato = mascara => {
      const dato = (BITS_NIVEL[nivel] << 3) | mascara;
      let r = dato; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const b = ((dato << 10) | r) ^ 0x5412, bit = i => ((b >>> i) & 1) === 1;
      for (let i = 0; i <= 5; i++) fija(8, i, bit(i));
      fija(8, 7, bit(6)); fija(8, 8, bit(7)); fija(7, 8, bit(8));
      for (let i = 9; i < 15; i++) fija(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i++) fija(n - 1 - i, 8, bit(i));
      for (let i = 8; i < 15; i++) fija(8, n - 15 + i, bit(i));
      fija(8, n - 8, true);
    };
    formato(0);
    if (v >= 7) {
      let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
      const b = (v << 12) | r;
      for (let i = 0; i < 18; i++) { const c = ((b >>> i) & 1) === 1, a = n - 11 + i % 3, bb = Math.floor(i / 3); fija(a, bb, c); fija(bb, a, c); }
    }
    // Datos en zigzag
    let i = 0;
    for (let der = n - 1; der >= 1; der -= 2) {
      if (der === 6) der = 5;
      for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) {
        const x = der - j, arriba = ((der + 1) & 2) === 0, y = arriba ? n - 1 - vert : vert;
        if (!fijo[y][x] && i < final.length * 8) { m[y][x] = ((final[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; }
      }
    }
    // Máscara con menos penalización
    const conds = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, x => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
      (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => x * y % 2 + x * y % 3 === 0,
      (x, y) => (x * y % 2 + x * y % 3) % 2 === 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0];
    const aplicar = k => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fijo[y][x] && conds[k](x, y)) m[y][x] = !m[y][x]; };
    const penal = () => {
      let p = 0, oscuros = 0;
      for (let a = 0; a < 2; a++) for (let y = 0; y < n; y++) {
        let run = 1;
        for (let x = 1; x <= n; x++) {
          const c = x < n && (a ? m[x][y] : m[y][x]) === (a ? m[x - 1][y] : m[y][x - 1]);
          if (c) run++; else { if (run >= 5) p += 3 + run - 5; run = 1; }
        }
      }
      for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) { const c = m[y][x]; if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) p += 3; }
      const pat = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], pat2 = pat.slice().reverse();
      for (let a = 0; a < 2; a++) for (let y = 0; y < n; y++) for (let x = 0; x + 11 <= n; x++) {
        let ok1 = true, ok2 = true;
        for (let t = 0; t < 11; t++) { const c = (a ? m[x + t][y] : m[y][x + t]) ? 1 : 0; if (c !== pat[t]) ok1 = false; if (c !== pat2[t]) ok2 = false; }
        if (ok1) p += 40; if (ok2) p += 40;
      }
      for (const fila of m) for (const c of fila) if (c) oscuros++;
      p += Math.floor(Math.abs(oscuros * 20 - n * n * 10) / (n * n)) * 10;
      return p;
    };
    let mejor = 0, menor = Infinity;
    for (let k2 = 0; k2 < 8; k2++) { aplicar(k2); formato(k2); const p = penal(); if (p < menor) { menor = p; mejor = k2; } aplicar(k2); }
    aplicar(mejor); formato(mejor);
    return m;
  }

  // opciones: { escala, margen, color, fondo, nivel, estilo: 'cuadros' | 'puntos' | 'redondo' }
  function svg(texto, opciones = {}, margenViejo) {
    if (typeof opciones === 'number') opciones = { escala: opciones, margen: margenViejo };
    const { escala = 8, margen = 4, color = '#000', fondo = '#fff', nivel = 'M', estilo = 'cuadros' } = opciones;
    const m = matriz(texto, nivel), n = m.length, t = n + margen * 2;
    const esOjo = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (!m[y][x]) continue;
      const X = x + margen, Y = y + margen;
      if (estilo === 'cuadros' || esOjo(x, y)) d += `M${X},${Y}h1v1h-1z`; // los «ojos» siempre cuadrados: así lo lee cualquier teléfono
      else if (estilo === 'puntos') d += `M${X + .5},${Y + .03}a.47,.47 0 1,0 .001,0z`;
      else d += `M${X + .25},${Y}h.5a.25,.25 0 0 1 .25,.25v.5a.25,.25 0 0 1 -.25,.25h-.5a.25,.25 0 0 1 -.25,-.25v-.5a.25,.25 0 0 1 .25,-.25z`;
    }
    const bg = fondo === 'transparente' ? '' : `<rect width="${t}" height="${t}" fill="${fondo}"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${t} ${t}" width="${t * escala}" height="${t * escala}"${estilo === 'cuadros' ? ' shape-rendering="crispEdges"' : ''}>${bg}<path d="${d}" fill="${color}"/></svg>`;
  }

  const api = { matriz, svg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.QR = api;
})(typeof window !== 'undefined' ? window : globalThis);
