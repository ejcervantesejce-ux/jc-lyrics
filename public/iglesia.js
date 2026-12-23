/* J.C. Lyrics · Mi iglesia: nombre, logo, pastores y color. Es lo primero que ve una iglesia nueva,
   y después está en Ajustes → Mi iglesia. Todo queda guardado solo en esta computadora. */
(() => {
  const dlg = $('dlgIglesia');
  const COLORES = ['#12366f', '#0f4c4a', '#5b1f2e', '#4a2a10', '#2b2350', '#22262e'];
  const AZUL = '#12366f';
  let nuevo = null, bienvenida = false; // nuevo = { nombre, pies, color, logo (archivo por subir), url (vista previa) }

  const datos = () => (D && D.ajustes && D.ajustes.iglesia) || {};
  const logoActual = () => { const n = vivo.logoCfg && vivo.logoCfg.nombre; return n ? '/logos/' + encodeURIComponent(n) : ''; };
  const pies = () => $('igPies').value.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 6);

  function previa() {
    const url = nuevo.url || logoActual(), color = nuevo.color || AZUL, nombre = $('igNombre').value.trim();
    $('igPantalla').style.background = `radial-gradient(ellipse 120% 90% at 50% 40%, ${color}, ${color}99 60%, ${color}55), #000`;
    $('igPantalla').replaceChildren(...[
      url ? el('img', { src: url, alt: 'Logo' }) : el('b', { text: nombre || 'Nombre de tu iglesia' }),
      pies()[0] ? el('span', { text: pies()[0] }) : null].filter(Boolean));
    $('igColores').querySelectorAll('button').forEach(b => b.classList.toggle('activo', b.dataset.c === color.toLowerCase()));
    $('igColor').value = color;
    $('igLogoBtn').textContent = url ? 'Cambiar logo…' : 'Subir logo…';
    $('igGuardar').disabled = !nombre;
  }
  window.abrirIglesia = (primera = false) => {
    const d = datos(); bienvenida = primera;
    nuevo = { color: d.color || '', url: '', logo: null };
    $('igTitulo').textContent = primera ? 'Bienvenidos a J.C. Lyrics' : 'Mi iglesia';
    $('igIntro').textContent = primera ? 'Pon los datos de tu iglesia para que todo salga con su nombre y su logo. Lo puedes cambiar después en Ajustes.' : 'Estos datos salen en el proyector y en el control del celular.';
    $('igNombre').value = d.nombre || ''; $('igPies').value = (d.pies || []).join('\n');
    $('igRespaldo').hidden = !primera; $('igCerrar').textContent = primera ? 'Ahora no' : 'Cancelar'; $('igGuardar').textContent = primera ? 'Empezar' : 'Guardar';
    previa(); dlg.showModal(); $('igNombre').focus();
  };
  $('igColores').replaceChildren(...COLORES.map(c => el('button', { type: 'button', title: 'Usar este color', 'data-c': c, style: 'background:' + c, onclick: () => { nuevo.color = c; previa(); } })));
  $('igNombre').oninput = previa; $('igPies').oninput = previa;
  $('igColor').oninput = e => { nuevo.color = e.target.value; previa(); };
  $('igLogoBtn').onclick = () => $('igLogo').click();
  $('igLogo').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (nuevo.url) URL.revokeObjectURL(nuevo.url); nuevo.logo = f; nuevo.url = URL.createObjectURL(f); previa(); };
  $('igGuardar').onclick = async () => {
    try {
      if (nuevo.logo) {
        const r = await pedir('/api/logos', { method: 'POST', headers: { 'x-nombre': encodeURIComponent(nuevo.logo.name) }, body: nuevo.logo });
        D.logos = r.logos; await enviar({ logoCfg: { nombre: r.nombre } });
      }
      const r = await postJSON('/api/iglesia', { nombre: $('igNombre').value, pies: pies(), color: nuevo.color });
      D.ajustes.iglesia = r.iglesia; pintarIglesia(); dlg.close();
      avisar(bienvenida ? `Listo, ${r.iglesia.nombre}. Ahora importa tu Biblia y tus canciones.` : 'Datos de la iglesia guardados');
    } catch (e) { avisar(e.message, true); }
  };
  $('igCerrar').onclick = () => dlg.close();
  $('igRespaldo').onclick = () => $('cfgRespaldoIn').click();

  // Dónde se ve el nombre en el panel
  window.pintarIglesia = () => {
    const d = datos();
    $('marcaIglesia').textContent = d.nombre || ''; $('marcaIglesia').hidden = !d.nombre;
    document.title = 'J.C. Lyrics' + (d.nombre ? ' · ' + d.nombre : '');
    $('textoRapido').placeholder = '¡Bienvenidos!' + (d.nombre ? '\n' + d.nombre : '');
    pintarPies();
  };
  // Nombres para debajo del logo (ventana de logos)
  window.pintarPies = () => {
    $('logoCentro').replaceChildren(...['', ...(datos().pies || [])].map(t => el('button', { type: 'button', 'data-pie': t.toUpperCase(), text: t || 'Sin nombre',
      onclick: () => { $('logoPieTxt').value = ''; enviar({ logoCfg: { pie: t.toUpperCase() }, logo: true }); } })));
  };
})();
