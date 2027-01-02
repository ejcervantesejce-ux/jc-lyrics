/* J.C. Lyrics · Versículo por voz: escucha al que predica y ofrece la cita que acaba de decir.
   El sonido sale de una entrada de esta computadora y no se manda a internet. */
(() => {
  const leer = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const HZ = 16000, DURA = 45000;
  const btn = $('btnVoz'), contenedor = el('div', { class: 'voz-citas' });
  document.body.append(contenedor);
  let escucha = null;      // { stream, ctx, desde }
  let tarjetas = [];       // { id, cita, caja, t }

  // ---------------- lo que se oyó
  function quitarTarjeta(id) { tarjetas = tarjetas.filter(t => t.id !== id || (t.caja.remove(), clearTimeout(t.reloj), false)); }
  async function lanzar(c, alAireYa) {
    quitarTarjeta(c.id);
    // Sin tocar la casilla de la cita ni la pestaña: quizá alguien está escribiendo ahí
    const v = $('selVersion').value;
    try {
      const p = await presDeBiblia(c.cita.replace(/(:\d+)-\d+$/, '$1').replace(/:\d+$/, ''), v, $('selVersion2').value);
      const verso = Number((c.cita.match(/:(\d+)/) || [])[1]) || 1;
      abrirPres(p); marcarObjetivo(Math.max(0, p.diapos.findIndex(d => d.num === verso)));
      if (alAireYa) alAire(p, p.objetivo || 0);
    } catch (e) { avisar(e.message, true); }
  }
  function ofrecer(c) {
    if (c.reemplaza) quitarTarjeta(c.reemplaza);
    if (c.segura && leer('jc-voz-solo', '0') === '1') { lanzar(c, true); return avisar(`Se oyó ${c.cita}: al aire`); }
    const tecla = typeof teclaDe === 'function' ? teclaDe('vozAire') : '';
    const caja = el('div', { class: 'voz-cita', role: 'status' }, el('small', { text: 'Se oyó en la prédica' }), el('b', { text: c.cita }), el('p', { text: c.texto }),
      el('div', { class: 'botones' },
        el('button', { type: 'button', class: 'btn vivo', title: tecla ? `Tecla ${tecla} (la cita de arriba)` : '', onclick: () => lanzar(c, true) }, 'Al aire'),
        el('button', { type: 'button', class: 'btn', text: 'Solo abrir', onclick: () => lanzar(c, false) }),
        el('span', { class: 'flex' }),
        el('button', { type: 'button', class: 'btn sutil', text: 'Quitar', onclick: () => quitarTarjeta(c.id) })));
    contenedor.prepend(caja);
    tarjetas.unshift({ ...c, caja, reloj: setTimeout(() => quitarTarjeta(c.id), DURA) });
    tarjetas.slice(3).forEach(t => quitarTarjeta(t.id));
  }
  window.vozAlAire = () => tarjetas.length ? lanzar(tarjetas[0], true) : avisar('Todavía no se ha oído ninguna cita');

  // ---------------- micrófono
  // Junta un cuarto de segundo de sonido y lo entrega en 16 bits
  const PROCESADOR = `registerProcessor('jc-voz', class extends AudioWorkletProcessor {
    constructor() { super(); this.b = new Int16Array(${HZ / 4}); this.n = 0; }
    process(e) {
      const canales = e[0]; if (!canales.length) return true;
      for (let i = 0; i < canales[0].length; i++) {
        let x = 0; for (const c of canales) x += c[i]; x /= canales.length;
        this.b[this.n++] = Math.max(-1, Math.min(1, x)) * 32767;
        if (this.n === this.b.length) { this.port.postMessage(this.b.slice().buffer); this.n = 0; }
      }
      return true;
    }
  });`;
  function parar(aviso) {
    if (!escucha) return;
    const e = escucha; escucha = null;
    e.stream.getTracks().forEach(t => t.stop()); e.ctx.close().catch(() => {});
    postJSON('/api/voz/parar', {}).catch(() => {});
    pintar(''); if (aviso) avisar(aviso, true);
  }
  function pintar(texto) {
    btn.classList.toggle('on', !!escucha); $('btnVozTxt').textContent = escucha ? 'Detener' : 'Escuchar la prédica';
    $('vozNivel').hidden = !escucha;
    $('vozTexto').textContent = texto ? '\u200e' + texto : ''; $('vozTexto').title = texto;
  }
  async function iniciar() {
    const version = $('selVersion').value;
    if (!version) return avisar('Primero importa una Biblia.', true);
    const id = leer('jc-voz-entrada', '');
    const pedirEntrada = exacta => navigator.mediaDevices.getUserMedia({ audio: { ...(exacta ? { deviceId: { exact: exacta } } : {}), echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    let stream, ctx;
    try {
      stream = await pedirEntrada(id).catch(e => { if (!id || e.name === 'NotAllowedError') throw e; avisar('La entrada elegida no está conectada. Se usa la predeterminada.', true); return pedirEntrada(''); });
      ctx = new AudioContext({ sampleRate: HZ });
      await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([PROCESADOR], { type: 'text/javascript' })));
      await postJSON('/api/voz/iniciar', { version });
    } catch (e) {
      if (stream) stream.getTracks().forEach(t => t.stop());
      if (ctx) ctx.close().catch(() => {});
      return avisar(e.name === 'NotFoundError' ? 'No hay ningún micrófono ni entrada de audio conectada.' : 'No se pudo abrir el micrófono: ' + e.message, true);
    }
    const esta = escucha = { stream, ctx, desde: 0 };
    pintar('Preparando…');
    stream.getAudioTracks()[0].onended = () => { if (escucha === esta) parar('Se desconectó el micrófono'); };
    const nodo = new AudioWorkletNode(ctx, 'jc-voz', { numberOfOutputs: 0 });
    let cola = Promise.resolve(), enCola = 0;
    nodo.port.onmessage = ({ data }) => {
      if (escucha !== esta) return;
      let pico = 0; for (const x of new Int16Array(data)) pico = Math.max(pico, Math.abs(x));
      $('vozNivel').firstElementChild.style.width = Math.max(0, Math.min(100, (20 * Math.log10(pico / 32767 || 1e-5) + 60) / 60 * 100)) + '%';
      if (enCola > 20) return; // el servidor no responde: no se acumula
      enCola++;
      cola = cola.then(async () => {
        const r = await pedir('/api/voz/sonido?desde=' + esta.desde, { method: 'POST', body: data });
        if (escucha !== esta) return;
        if (!r.activo) return parar(r.error || 'Se detuvo la escucha');
        esta.desde = r.id;
        pintar(r.listo ? r.texto : 'Preparando…');
        r.citas.forEach(ofrecer);
      }).catch(e => { if (e.message !== 'Failed to fetch') parar(e.message); }).finally(() => { enCola--; });
    };
    ctx.createMediaStreamSource(stream).connect(nodo);
    ctx.resume().catch(() => {});
  }

  // ---------------- ventana para elegir la entrada, y para descargar la primera vez
  async function abrirDialogo() {
    let e; try { e = await pedir('/api/voz'); } catch (er) { return avisar(er.message, true); }
    if (!e.compatible) return avisar('Versículo por voz todavía no funciona en este tipo de computadora.', true);
    const d = el('dialog', { class: 'preguntar voz-dialogo' });
    const cuerpo = el('div');
    d.append(el('h3', { text: 'Versículo por voz' }), cuerpo);
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal();
    const botones = (...b) => el('div', { class: 'botones' }, el('span', { class: 'flex' }), el('button', { type: 'button', class: 'btn', text: 'Cerrar', onclick: () => d.close() }), ...b);

    async function descarga() {
      if (!d.open) return;
      if (e.instalado) return elegir();
      if (e.instalando) {
        cuerpo.replaceChildren(el('p', { text: `${e.instalando.paso}… ${e.instalando.porcentaje} %` }), el('progress', { max: 100, value: e.instalando.porcentaje }),
          el('p', { class: 'pista', text: 'Puedes cerrar esta ventana y seguir trabajando. La descarga continúa mientras J.C. Lyrics esté abierta.' }), botones());
        setTimeout(async () => { try { e = await pedir('/api/voz'); } catch {} descarga(); }, 700);
        return;
      }
      cuerpo.replaceChildren(
        el('p', { text: 'Cuando el que predica diga «Juan tres dieciséis», aquí te aparece el versículo listo para ponerlo al aire.' }),
        el('p', { class: 'pista', text: `Hace falta descargar una sola vez el reconocedor de voz (${e.megas} MB). Después funciona sin internet, y el sonido no sale de esta computadora.` }),
        e.error ? el('p', { class: 'voz-error', text: e.error }) : '',
        botones(el('button', { type: 'button', class: 'btn primario', text: 'Descargar', onclick: async () => { try { e = await postJSON('/api/voz/instalar', {}); descarga(); } catch (er) { avisar(er.message, true); } } })));
    }
    async function elegir() {
      const lista = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(x => x.kind === 'audioinput' && x.deviceId && x.deviceId !== 'default' && x.deviceId !== 'communications');
      const sel = el('select', { onchange: ev => guardar('jc-voz-entrada', ev.target.value) }, el('option', { value: '', text: 'Entrada predeterminada' }), ...lista.map((x, i) => el('option', { value: x.deviceId, text: x.label || 'Entrada ' + (i + 1) })));
      sel.value = leer('jc-voz-entrada', ''); if (sel.selectedIndex < 0) sel.value = '';
      const solo = el('input', { type: 'checkbox', onchange: ev => guardar('jc-voz-solo', ev.target.checked ? '1' : '0') });
      solo.checked = leer('jc-voz-solo', '0') === '1';
      cuerpo.replaceChildren(
        el('label', {}, 'De dónde viene la voz (la consola o un micrófono)', sel),
        el('label', { class: 'chk' }, solo, 'Poner el versículo al aire solo, sin preguntarme'),
        el('p', { class: 'pista', text: 'A veces entiende otra cita. Pruébalo primero sin esta opción.' }),
        botones(el('button', { type: 'button', class: 'btn primario', text: 'Escuchar', onclick: () => { d.close(); iniciar(); } })));
    }
    descarga();
  }
  btn.onclick = () => escucha ? parar() : abrirDialogo();
})();
