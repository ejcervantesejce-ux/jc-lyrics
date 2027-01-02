// J.C. Lyrics — motor de dibujo compartido por las salidas y el panel:
// letras animadas, transiciones, fondos animados y diapositivas diseñadas por capas.
'use strict';
(() => {
  const FUENTES = [
    // incluidas (funcionan sin internet)
    ['Montserrat', 'Incluida'], ['Lora', 'Incluida'], ['Poppins', 'Incluida'], ['Anton', 'Incluida'], ['Archivo Black', 'Incluida'],
    ['Fira Sans Black', 'Incluida'], ['Bitter', 'Incluida'], ['Cardo', 'Incluida'], ['DM Sans', 'Incluida'], ['Roboto', 'Incluida'],
    ['Anonymous Pro', 'Incluida'], ['Inter', 'Incluida'], ['Outfit', 'Incluida'], ['Work Sans', 'Incluida'], ['Big Shoulders', 'Incluida'], ['Smooch Sans', 'Incluida'],
    ['Bricolage Grotesque', 'Incluida'], ['Italiana', 'Incluida'], ['Gloock', 'Incluida'], ['Instrument Serif', 'Incluida'], ['Crimson Pro', 'Incluida'],
    ['Libre Baskerville', 'Incluida'], ['Young Serif', 'Incluida'], ['Poiret One', 'Incluida'], ['Erica One', 'Incluida'], ['Nothing You Could Do', 'Incluida'],
    ['Arial', 'Incluida'], ['Georgia', 'Incluida'],
    // de Google Fonts (necesitan internet en la computadora)
    ['Josefin Sans', 'Con internet'], ['Caveat Brush', 'Con internet'], ['Rock Salt', 'Con internet'], ['Bebas Neue', 'Con internet'], ['Oswald', 'Con internet'], ['Playfair Display', 'Con internet'], ['Cinzel', 'Con internet'],
    ['Abril Fatface', 'Con internet'], ['Raleway', 'Con internet'], ['Righteous', 'Con internet'], ['Bangers', 'Con internet'],
    ['Permanent Marker', 'Con internet'], ['Caveat', 'Con internet'], ['Pacifico', 'Con internet'], ['Dancing Script', 'Con internet'],
    ['Great Vibes', 'Con internet'], ['Kaushan Script', 'Con internet'], ['Lobster', 'Con internet'], ['Special Elite', 'Con internet'],
    ['Monoton', 'Con internet'],
    ['Tilt Neon', 'Con internet'], ['Neonderthaw', 'Con internet'], ['Bungee', 'Con internet'], ['Rubik Mono One', 'Con internet'], ['Dela Gothic One', 'Con internet'], ['Unbounded', 'Con internet'], ['Syne', 'Con internet'], ['Teko', 'Con internet'], ['Staatliches', 'Con internet'], ['League Gothic', 'Con internet'], ['Gochi Hand', 'Con internet'], ['Kalam', 'Con internet'], ['Shadows Into Light', 'Con internet'], ['Amatic SC', 'Con internet'], ['Sedgwick Ave Display', 'Con internet'], ['Luckiest Guy', 'Con internet'], ['Fredoka', 'Con internet'], ['Cormorant Garamond', 'Con internet'], ['Bodoni Moda', 'Con internet'], ['Allura', 'Con internet'], ['Satisfy', 'Con internet'], ['Barlow Condensed', 'Con internet'],
  ].map(([nombre, grupo]) => ({ nombre, grupo }));
  const GOOGLE = 'https://fonts.googleapis.com/css2?family=Josefin+Sans:wght@300;600;700&family=Caveat+Brush&family=Rock+Salt&family=Bebas+Neue&family=Oswald:wght@500;700&family=Playfair+Display:wght@700;900&family=Cinzel:wght@700&family=Abril+Fatface&family=Raleway:wght@800&family=Righteous&family=Bangers&family=Permanent+Marker&family=Caveat:wght@700&family=Pacifico&family=Dancing+Script:wght@700&family=Great+Vibes&family=Kaushan+Script&family=Lobster&family=Special+Elite&family=Monoton&family=Tilt+Neon&family=Neonderthaw&family=Bungee&family=Rubik+Mono+One&family=Dela+Gothic+One&family=Unbounded:wght@800&family=Syne:wght@800&family=Teko:wght@600&family=Staatliches&family=League+Gothic&family=Gochi+Hand&family=Kalam:wght@700&family=Shadows+Into+Light&family=Amatic+SC:wght@700&family=Sedgwick+Ave+Display&family=Luckiest+Guy&family=Fredoka:wght@600&family=Cormorant+Garamond:wght@600;700&family=Bodoni+Moda:wght@700&family=Allura&family=Satisfy&family=Barlow+Condensed:wght@700;900&display=swap';

  const ANIMACIONES = [
    ['video', 'Lyric video (palabras con humo y brocha)'], ['ninguna', 'Sin animación'], ['maquina', 'Máquina de escribir'], ['palabras', 'Palabra por palabra'], ['lineas', 'Línea por línea'],
    ['karaoke', 'Karaoke (se iluminan)'], ['zoom', 'Zoom rebote'], ['desenfoque', 'Desenfoque a nítido'], ['ola', 'Letras en ola'],
    ['deslizar', 'Deslizar de lado'], ['neon', 'Neón parpadeante'], ['humo', 'Humo (sin brocha)'], ['letras', 'Letra por letra'], ['rebote', 'Palabras que rebotan'],
    ['caer', 'Letras que caen'], ['girar', 'Letras que giran (3D)'], ['grande', 'De grande a normal'], ['destello', 'Destello de luz'], ['glitch', 'Glitch (letras que se arman)'],
    ['estampa', 'Estampa (golpe)'], ['elastico', 'Elástico'], ['revelar', 'Revelar desde abajo'], ['balanceo', 'Balanceo'], ['juntar', 'Letras que se juntan'],
    ['flotar', 'Letras que flotan'], ['voltear', 'Voltear palabras (3D)'], ['brillo', 'Brillo que recorre'], ['escalera', 'Escalera de letras'], ['ondulante', 'Letras que ondulan (no paran)'],
  ].map(([id, nombre]) => ({ id, nombre }));
  const EFECTOS = [['sombra', 'Sombra'], ['suave', 'Sombra suave (fondos claros)'], ['resplandor', 'Resplandor'], ['contorno', 'Contorno'], ['brillo', 'Brillo de color'], ['caja', 'Caja oscura'], ['relieve', 'Relieve 3D'], ['neon2', 'Neón doble'], ['vidrio', 'Caja de vidrio'], ['clara', 'Caja clara'], ['subrayado', 'Subrayado de color'], ['neontubo', 'Neón de contorno (tubo)'], ['etiqueta', 'Última línea en etiqueta'], ['ninguno', 'Ninguno']].map(([id, nombre]) => ({ id, nombre }));
  const TRANSICIONES = [['fundido', 'Fundido'], ['disolver', 'Deshacer como humo'], ['desenfoque', 'Desenfoque'], ['luz', 'Destello de luz'], ['zoom', 'Zoom'], ['alejar', 'Acercar desde lejos'],
    ['rebote', 'Rebote'], ['subir', 'Subir'], ['bajar', 'Bajar'], ['deslizar', 'Deslizar a la izquierda'], ['izquierda', 'Deslizar a la derecha'], ['voltear', 'Voltear (3D)'], ['cubo', 'Girar como cubo (3D)'],
    ['cortina', 'Cortina'], ['persiana', 'Persiana'], ['iris', 'Círculo (iris)'], ['diagonal', 'Barrido en diagonal'], ['rombo', 'Rombo desde el centro'],
    ['abrir', 'Abrir desde el centro'], ['inclinar', 'Inclinar y entrar'], ['caida', 'Caer suave'], ['respirar', 'Respirar (zoom lento)'], ['remolino', 'Remolino'],
    ['niebla', 'Niebla luminosa'], ['corte', 'Corte directo']].map(([id, nombre]) => ({ id, nombre }));
  const FONDOS_ANIM = [['nubes', 'Nubes y humo'], ['cielo', 'Cielo con nubes'], ['rayos', 'Rayos de luz'], ['destellos', 'Destellos dorados'], ['constelacion', 'Constelación'],
    ['gradiente', 'Degradado en movimiento'], ['acuarela', 'Acuarela'], ['vidriera', 'Vitral'], ['polvo', 'Partículas y grano'], ['brasas', 'Chispas de fuego'],
    ['nieve', 'Nieve'], ['estrellas', 'Estrellas'], ['bokeh', 'Luces bokeh'], ['aurora', 'Aurora'], ['ondas', 'Ondas'], ['led', 'Pared LED'],
    ['esferas', 'Esferas navideñas'], ['luces', 'Luces de Navidad'], ['arboles', 'Árboles de luces'], ['copos', 'Copos de nieve'], ['cintas', 'Cintas de luz'],
    ['geometrico', 'Navidad geométrica'], ['fuegos', 'Fuegos artificiales'], ['confeti', 'Confeti'], ['burbujas', 'Burbujas (brindis)'],
    ['velas', 'Luz de velas'], ['neon', 'Navidad neón'], ['lluvia', 'Lluvia de estrellas'], ['montanas', 'Montañas al amanecer'], ['reflejos', 'Reflejos de luz'], ['prisma', 'Haces de luz (prisma)'], ['cuadricula', 'Cuadrícula retro'], ['ascender', 'Luces que ascienden'], ['humo', 'Humo (para neón)'], ['remolino', 'Remolino de color'], ['diagonal', 'Franja diagonal']].map(([id, nombre]) => ({ id, nombre }));
  const ENTRADAS = [['ninguna', 'Sin animación'], ['fundido', 'Fundido'], ['subir', 'Subir'], ['zoom', 'Zoom rebote'], ['desenfoque', 'Desenfoque'], ['deslizar', 'Deslizar']].map(([id, nombre]) => ({ id, nombre }));
  const VELOCIDAD = { muylenta: 2.4, lenta: 1.6, normal: 1, rapida: 0.6, muyrapida: 0.38 };
  // Velocidad general («Estilo rápido» del panel): 1 = normal, 2 = el doble de rápido, 0.5 = la mitad. El fondo puede quedar quieto (0).
  // También cada tema puede tener su propia velocidad de fondo y de cambio (se multiplican).
  const VEL = { fondo: 1, letras: 1, trans: 1, gFondo: 1, gTrans: 1 };
  const MOV_BASE = 1.5; // los fondos animados se mueven un poco más que antes (en «Normal»)
  const numVel = (v, min) => { if (v === '' || v == null) return 1; v = Number(v); return Number.isFinite(v) && v > 0 ? Math.max(min, Math.min(3, v)) : v === 0 && min === 0 ? 0 : 1; };
  function velocidades(fz, tema) {
    fz = fz || {}; tema = tema || {};
    VEL.gFondo = numVel(fz.velFondo, 0); VEL.letras = numVel(fz.velLetras, .25); VEL.gTrans = numVel(fz.velTrans, .25);
    VEL.fondo = VEL.gFondo * numVel(tema.velFondo, 0); VEL.trans = VEL.gTrans * numVel(tema.velTrans, .25);
    return VEL;
  }
  // Estilos rápidos para canciones (inspirados en los lyric videos)
  const PRESETS = [
    { id: 'video-oscuro', nombre: 'Lyric video · humo oscuro', estilo: { fuente: 'Josefin Sans', fuenteAcento: 'Permanent Marker', color: '#ffffff', acento: '#ffffff', mayusculas: true, animacion: 'video', transicion: 'disolver', resaltar: 'marcadas', efecto: 'sombra', velocidad: 'normal', tamano: 124, peso: 700, lineasCortas: 16 },
      fondo: 'anim:nubes', colorFondo: '#2b2d30', colorRef: '#8c8f94' },
    { id: 'video-atardecer', nombre: 'Lyric video · atardecer lila', estilo: { fuente: 'Josefin Sans', fuenteAcento: 'Permanent Marker', color: '#ffffff', acento: '#a78bfa', mayusculas: true, animacion: 'video', transicion: 'disolver', resaltar: 'marcadas', efecto: 'sombra', velocidad: 'normal', tamano: 124, peso: 700, lineasCortas: 16 },
      fondo: 'anim:nubes', colorFondo: '#3a3550', colorRef: '#e59a9a' },
    { id: 'video-pastel', nombre: 'Lyric video · pastel con rojo', estilo: { fuente: 'Josefin Sans', fuenteAcento: 'Permanent Marker', color: '#1d1d22', acento: '#b5474b', mayusculas: true, animacion: 'video', transicion: 'disolver', resaltar: 'marcadas', efecto: 'ninguno', velocidad: 'normal', tamano: 124, peso: 700, lineasCortas: 16 },
      fondo: 'anim:nubes', colorFondo: '#c9c7d6', colorRef: '#eab8c9' },
    { id: 'cinetico', nombre: 'Tipografía cinética (mezcla de letras)', estilo: { fuente: 'Montserrat', fuenteAcento: 'Pacifico', fuenteGruesa: 'Bebas Neue', color: '#3fd1b0', acento: '#ff6f61', mayusculas: true, animacion: 'palabras', transicion: 'zoom', resaltar: 'marcadas', efecto: 'ninguno', velocidad: 'normal', tamano: 110, peso: 700 },
      fondo: 'anim:estrellas', colorFondo: '#0c3b3a', colorRef: '#7fe0c8' },
    { id: 'clasico', nombre: 'Clásico (sin animación)', estilo: { fuente: 'Montserrat', fuenteAcento: '', color: '#ffffff', acento: '#d6b26a', mayusculas: false, animacion: 'ninguna', transicion: 'fundido', resaltar: 'ninguna', efecto: 'sombra', velocidad: 'normal', tamano: 96 } },
    { id: 'maquina', nombre: 'Máquina de escribir', estilo: { fuente: 'Anonymous Pro', fuenteAcento: '', color: '#ffffff', acento: '#d6b26a', mayusculas: false, animacion: 'maquina', transicion: 'corte', resaltar: 'ninguna', efecto: 'sombra', velocidad: 'normal', tamano: 84 } },
    { id: 'neon', nombre: 'Neón', estilo: { fuente: 'Righteous', fuenteAcento: 'Monoton', color: '#ffffff', acento: '#ff4fd8', mayusculas: true, animacion: 'neon', transicion: 'fundido', resaltar: 'marcadas', efecto: 'brillo', velocidad: 'normal', tamano: 96 } },
    { id: 'karaoke', nombre: 'Karaoke', estilo: { fuente: 'Poppins', fuenteAcento: '', color: '#ffffff', acento: '#ffd166', mayusculas: false, animacion: 'karaoke', transicion: 'subir', resaltar: 'ninguna', efecto: 'contorno', velocidad: 'normal', tamano: 96 } },
  ];

  // ---------------------------------------------------------------- estilos (una sola vez)
  const css = `
  .jc-t{line-height:1.2}
  .jc-t .ln{display:block}
  .jc-t .w,.jc-t .c{display:inline-block;white-space:pre}
  .jc-t .w[style*="jc-balanceo"]{transform-origin:50% 0}
  .jc-a{animation-fill-mode:both;animation-timing-function:cubic-bezier(.2,.7,.2,1)}
  @keyframes jc-tipo{from{opacity:0}to{opacity:1}}
  @keyframes jc-fade{from{opacity:0}to{opacity:1}}
  @keyframes jc-rebote{0%{opacity:0;transform:translateY(.9em) scale(.8)}55%{opacity:1;transform:translateY(-.18em) scale(1.05)}75%{transform:translateY(.05em)}100%{opacity:1;transform:none}}
  @keyframes jc-grande{from{opacity:0;transform:scale(1.9);filter:blur(10px)}to{opacity:1;transform:none;filter:none}}
  @keyframes jc-destello{0%{opacity:0;filter:brightness(3) blur(4px)}35%{opacity:1;text-shadow:0 0 .45em var(--acento),0 0 1.1em var(--acento)}100%{opacity:1;filter:none}}
  @keyframes jc-estampa{0%{opacity:0;transform:scale(2.4)}55%{opacity:1;transform:scale(.94)}75%{transform:scale(1.03)}100%{opacity:1;transform:none}}
  @keyframes jc-elastico{0%{opacity:0;transform:scaleX(.1) scaleY(1.4)}45%{opacity:1;transform:scaleX(1.18) scaleY(.88)}65%{transform:scaleX(.94) scaleY(1.05)}82%{transform:scaleX(1.03) scaleY(.98)}100%{opacity:1;transform:none}}
  @keyframes jc-revelar{from{opacity:1;clip-path:inset(100% -10% -20% -10%);transform:translateY(.45em)}to{opacity:1;clip-path:inset(-20% -10% -20% -10%);transform:none}}
  @keyframes jc-balanceo{0%{opacity:0;transform:rotate(-28deg)}40%{opacity:1;transform:rotate(14deg)}65%{transform:rotate(-6deg)}85%{transform:rotate(2deg)}100%{opacity:1;transform:none}}
  @keyframes jc-juntar{from{opacity:0;letter-spacing:.7em;filter:blur(6px)}to{opacity:1;letter-spacing:inherit;filter:none}}
  @keyframes jc-flotar{0%{opacity:0;transform:translateY(.9em);filter:blur(5px)}100%{opacity:1;transform:none;filter:none}}
  @keyframes jc-voltear{from{opacity:0;transform:perspective(600px) rotateX(-95deg)}to{opacity:1;transform:none}}
  @keyframes jc-brillo{0%{opacity:0;filter:brightness(1)}20%{opacity:1;filter:brightness(2.4) drop-shadow(0 0 .25em var(--acento))}100%{opacity:1;filter:none}}
  @keyframes jc-escalera{0%{opacity:0;transform:translate(-.6em,.6em) scale(.6)}100%{opacity:1;transform:none}}
  @keyframes jc-sube{from{opacity:0;transform:translateY(.55em)}to{opacity:1;transform:none}}
  @keyframes jc-zoom{0%{opacity:0;transform:scale(.35)}70%{opacity:1;transform:scale(1.12)}100%{opacity:1;transform:none}}
  @keyframes jc-blur{from{opacity:0;filter:blur(14px)}to{opacity:1;filter:none}}
  @keyframes jc-izq{from{opacity:0;transform:translateX(-1.4em)}to{opacity:1;transform:none}}
  @keyframes jc-ola{0%{opacity:0;transform:translateY(-.7em)}60%{opacity:1;transform:translateY(.12em)}100%{opacity:1;transform:none}}
  @keyframes jc-kara{from{opacity:.4}to{opacity:1;color:var(--acento)}}
  @keyframes jc-neon{0%,8%{opacity:0}10%{opacity:1}14%{opacity:.25}18%{opacity:1}30%{opacity:.5}34%,100%{opacity:1}}
  @keyframes jc-pulso{0%,100%{text-shadow:0 0 .25em var(--acento),0 0 .6em var(--acento)}50%{text-shadow:0 0 .4em var(--acento),0 0 1.1em var(--acento)}}
  @keyframes jc-humo{from{opacity:0;filter:blur(12px);transform:translateY(.15em) scale(1.04)}to{opacity:1;filter:none;transform:none}}
  @keyframes jc-brocha{0%{opacity:0;clip-path:inset(-20% 100% -20% 0);filter:blur(3px)}15%{opacity:1}100%{opacity:1;clip-path:inset(-20% -5% -20% 0);filter:none}}
  .jc-t .acento{font-family:var(--fuente-acento,inherit);color:var(--color-acento,inherit);font-size:1.38em;line-height:.85;text-transform:uppercase;letter-spacing:0;display:inline-block;transform:rotate(-2deg);padding:0 .05em}
  .jc-t .w.oculta{opacity:0}
  .jc-t .w.oculta .c{opacity:0}
  @keyframes jc-caer{0%{opacity:0;transform:translateY(-1.3em) rotate(-18deg)}60%{opacity:1;transform:translateY(.1em) rotate(3deg)}80%{transform:translateY(-.04em)}100%{opacity:1;transform:none}}
  @keyframes jc-girar{from{opacity:0;transform:perspective(500px) rotateY(95deg) scale(.8)}to{opacity:1;transform:none}}
  @keyframes jc-glitch{0%{opacity:0;transform:translate(var(--dx),var(--dy)) rotate(var(--rz))}40%{opacity:1;transform:translate(calc(var(--dx) * -.25),calc(var(--dy) * -.2)) rotate(calc(var(--rz) * -.2))}70%{transform:translate(calc(var(--dx) * .08),0) skewX(-8deg)}100%{opacity:1;transform:none}}
  .jc-t .e-fina{font-weight:200;letter-spacing:.06em}
  .jc-t .e-gruesa{font-family:var(--fuente-gruesa,'Anton'),sans-serif;font-weight:400;font-size:1.32em;line-height:.92;letter-spacing:.01em}
  .jc-t .e-mano{font-family:var(--fuente-acento,'Caveat Brush'),'Permanent Marker','Lora',cursive;text-transform:none;font-size:1.25em;line-height:.9;letter-spacing:0}
  .jc-t .e-pequena{font-size:.5em;letter-spacing:.1em}
  .jc-t .e-grande{font-size:1.6em;line-height:.92}
  .jc-t .e-color{color:var(--color-acento)}
  .jc-t .e-contorno{color:transparent;-webkit-text-stroke:.035em var(--color-texto,#fff);text-shadow:none}
  .jc-t .e-recuadro{background:var(--color-acento);color:#111;padding:0 .18em;border-radius:.08em;text-shadow:none}
  @keyframes jc-cursor{0%,49%{opacity:1}50%,100%{opacity:0}}
  .jc-cursor{display:inline-block;width:.08em;height:1em;background:currentColor;vertical-align:-.12em;margin-left:.05em;animation:jc-cursor 1s step-end infinite}
  .jc-ef-sombra{text-shadow:0 3px 18px rgba(0,0,0,.75),0 1px 3px rgba(0,0,0,.6)}
  .jc-ef-contorno{-webkit-text-stroke:.06em rgba(0,0,0,.85);paint-order:stroke fill;text-shadow:0 4px 14px rgba(0,0,0,.45)}
  .jc-ef-suave{text-shadow:0 2px 14px rgba(0,0,0,.16)}
  .jc-ef-resplandor{text-shadow:0 0 .45em rgba(255,255,255,.28),0 3px 16px rgba(0,0,0,.55)}
  .jc-num{font-size:.5em;vertical-align:.7em;margin-right:.25em;opacity:.75;color:var(--color-acento);font-weight:700;letter-spacing:0}
  .jc-ef-brillo{text-shadow:0 0 .25em var(--acento),0 0 .6em var(--acento)}
  .jc-ef-caja .jc-t{background:rgba(8,10,12,.72);padding:.25em .55em;border-radius:.3em;box-decoration-break:clone;-webkit-box-decoration-break:clone}
  .jc-ef-relieve{text-shadow:0 1px 0 rgba(0,0,0,.35),0 2px 0 rgba(0,0,0,.3),0 3px 0 rgba(0,0,0,.25),0 4px 0 rgba(0,0,0,.2),0 8px 18px rgba(0,0,0,.55)}
  .jc-ef-neon2{text-shadow:0 0 .08em #fff,0 0 .2em var(--acento),0 0 .45em var(--acento),0 0 .9em var(--acento),0 0 1.6em var(--acento)}
  .jc-ef-vidrio .jc-t{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.22);backdrop-filter:blur(14px) saturate(1.3);-webkit-backdrop-filter:blur(14px) saturate(1.3);padding:.3em .65em;border-radius:.35em;box-shadow:0 10px 40px rgba(0,0,0,.25)}
  .jc-ef-clara .jc-t{background:rgba(255,255,255,.86);color:#15181c !important;padding:.25em .55em;border-radius:.3em;box-decoration-break:clone;-webkit-box-decoration-break:clone}
  .jc-ef-subrayado .w{padding:0 .12em;margin:0 -.06em;background:linear-gradient(transparent 62%,color-mix(in srgb,var(--acento) 55%,transparent) 62%,color-mix(in srgb,var(--acento) 55%,transparent) 92%,transparent 92%);box-decoration-break:clone;-webkit-box-decoration-break:clone}
  .jc-ef-neontubo .jc-t{color:transparent !important;-webkit-text-stroke:.028em var(--color-texto,#fff);filter:drop-shadow(0 0 .025em var(--color-texto,#fff)) drop-shadow(0 0 .12em var(--color-texto,#fff));text-shadow:none !important}
  .jc-ef-neontubo .jc-t .acento,.jc-ef-neontubo .jc-t .e-color{-webkit-text-stroke-color:var(--color-acento)}
  .jc-ef-etiqueta .jc-t .ln:last-child:not(:first-child){display:inline-block;margin:0;position:relative;top:-1.55em;left:.9em;z-index:2;font-size:.34em;line-height:1.1;padding:.28em .85em;border-radius:99px;background:var(--color-acento);color:#1d1308 !important;text-shadow:none;-webkit-text-stroke:0;transform:rotate(-3deg);box-shadow:0 .12em .4em rgba(0,0,0,.35);letter-spacing:0}
  .jc-t .w.jc-ondula .c{animation:jc-ondula 2.6s ease-in-out infinite !important;animation-delay:calc(var(--i,0) * -.16s) !important;opacity:1}
  @keyframes jc-ondula{0%,100%{transform:translateY(-.06em) rotate(-2deg)}50%{transform:translateY(.06em) rotate(2deg)}}
  @keyframes jc-cruz{0%,100%{opacity:1}92%{opacity:1}93%{opacity:.55}94%{opacity:1}96%{opacity:.7}97%{opacity:1}}
  .jc-neonvivo{animation:jc-pulso 2.4s ease-in-out infinite}
  .jc-tr{transition-property:opacity,transform,filter,clip-path;transition-timing-function:cubic-bezier(.2,.7,.2,1);will-change:opacity,transform}
  `;
  function asegurarCSS() {
    if (document.getElementById('jc-render-css')) return;
    const s = document.createElement('style'); s.id = 'jc-render-css'; s.textContent = css; document.head.appendChild(s);
    if (!document.querySelector('link[data-jc-google]')) {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = GOOGLE; l.dataset.jcGoogle = '1'; document.head.appendChild(l);
    }
    if (!document.querySelector('link[data-jc-propias]')) {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/fuentes-propias.css'; l.dataset.jcPropias = '1'; document.head.appendChild(l);
    }
  }
  // Si una letra de internet no carga (sin conexión), se usa una incluida parecida
  const RESPALDO = { 'Great Vibes': 'Nothing You Could Do', Pacifico: 'Nothing You Could Do', 'Dancing Script': 'Nothing You Could Do', 'Kaushan Script': 'Nothing You Could Do',
    'Permanent Marker': 'Nothing You Could Do', 'Caveat Brush': 'Nothing You Could Do', Caveat: 'Nothing You Could Do', 'Rock Salt': 'Nothing You Could Do', Lobster: 'Erica One',
    Cinzel: 'Gloock', 'Playfair Display': 'Gloock', 'Abril Fatface': 'Gloock', 'Josefin Sans': 'Outfit', 'Bebas Neue': 'Big Shoulders', Oswald: 'Big Shoulders',
    Raleway: 'Outfit', Righteous: 'Outfit', Bangers: 'Erica One', Monoton: 'Poiret One', 'Special Elite': 'Anonymous Pro',
    'Tilt Neon': 'Outfit', 'Neonderthaw': 'Nothing You Could Do', 'Bungee': 'Archivo Black', 'Rubik Mono One': 'Archivo Black', 'Dela Gothic One': 'Archivo Black', 'Unbounded': 'Archivo Black', 'Syne': 'Bricolage Grotesque', 'Teko': 'Big Shoulders', 'Staatliches': 'Big Shoulders', 'League Gothic': 'Big Shoulders', 'Gochi Hand': 'Nothing You Could Do', 'Kalam': 'Nothing You Could Do', 'Shadows Into Light': 'Nothing You Could Do', 'Amatic SC': 'Smooch Sans', 'Sedgwick Ave Display': 'Nothing You Could Do', 'Luckiest Guy': 'Erica One', 'Fredoka': 'Outfit', 'Cormorant Garamond': 'Crimson Pro', 'Bodoni Moda': 'Gloock', 'Allura': 'Nothing You Could Do', 'Satisfy': 'Nothing You Could Do', 'Barlow Condensed': 'Big Shoulders' };
  const familia = f => { const x = f || 'Montserrat'; return `'${x}', ${RESPALDO[x] ? `'${RESPALDO[x]}', ` : ''}'Montserrat', sans-serif`; };

  // ---------------------------------------------------------------- texto animado
  // Arma el texto en líneas, palabras y letras para poder animarlo por partes.
  // Marcas en la letra:
  //   *palabra*            → resaltada (letra de acento y color)
  //   {gruesa caer}texto{/} → estilo y animación solo para esa parte
  const ESTILOS_PARTE = ['fina', 'gruesa', 'mano', 'pequena', 'grande', 'color', 'contorno', 'recuadro'];
  const ANIM_PARTE = ['ola', 'caer', 'girar', 'glitch', 'zoom', 'maquina', 'humo', 'brocha', 'deslizar', 'subir', 'rebote', 'destello', 'estampa', 'elastico', 'revelar', 'balanceo', 'flotar', 'voltear', 'brillo', 'ondulante'];
  const POR_LETRA = ['maquina', 'ola', 'caer', 'girar', 'glitch', 'letras', 'flotar', 'escalera', 'ondulante'];
  function armarTexto(texto, animacion, resaltar = 'marcadas') {
    const t = document.createElement('div'); t.className = 'jc-t';
    let dentro = false, etiquetas = [];
    const hayMarcas = /\*[^*]+\*/.test(texto || '');
    String(texto || '').split('\n').forEach(linea => {
      const ln = document.createElement('span'); ln.className = 'ln';
      let vacia = true;
      (linea.match(/\{\/\}|\{[^{}]*\}|[^\s{]+|\s+|\{/g) || []).forEach(p => {
        if (p === '{/}') { etiquetas = []; return; }
        if (/^\{[^{}]*\}$/.test(p)) { etiquetas = p.slice(1, -1).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[\s,]+/).filter(Boolean); return; }
        if (/^\s+$/.test(p)) { if (ln.lastChild && ln.lastChild.nodeType === 1) ln.appendChild(document.createTextNode(' ')); return; }
        let palabra = p, acento = dentro;
        if (palabra.startsWith('*')) { acento = true; dentro = true; palabra = palabra.slice(1); }
        if (palabra.endsWith('*')) { palabra = palabra.slice(0, -1); dentro = false; }
        palabra = palabra.replace(/\*/g, '');
        if (!palabra) return;
        vacia = false;
        const w = document.createElement('span');
        w.className = 'w' + (acento && resaltar !== 'ninguna' ? ' acento' : '') + etiquetas.filter(e => ESTILOS_PARTE.includes(e)).map(e => ' e-' + e).join('');
        const anim = etiquetas.find(e => ANIM_PARTE.includes(e));
        if (anim) w.dataset.anim = anim;
        const porLetra = POR_LETRA.includes(anim || animacion);
        if (porLetra) for (const ch of palabra) { const c = document.createElement('span'); c.className = 'c'; c.textContent = ch; w.appendChild(c); }
        else w.textContent = palabra;
        ln.appendChild(w);
      });
      if (vacia) ln.innerHTML = '&nbsp;';
      t.appendChild(ln);
    });
    if (resaltar === 'ultima' && !hayMarcas) { const ws = t.querySelectorAll('.w'); if (ws.length > 1) ws[ws.length - 1].classList.add('acento'); }
    return t;
  }
  const sinMarcas = s => String(s || '').replace(/\{[^{}]*\}/g, '').replace(/\*/g, '');
  // Parte las líneas largas en frases cortas (como en los lyric videos), sin cortar palabras
  function cortarLineas(texto, max = 16) {
    return String(texto).split('\n').map(linea => {
      const out = []; let actual = '';
      for (const w of linea.split(/\s+/).filter(Boolean)) {
        const largo = sinMarcas(actual + ' ' + w).trim().length;
        if (actual && sinMarcas(w) && largo > max) { out.push(actual); actual = w; } else actual = actual ? actual + ' ' + w : w;
      }
      if (actual) out.push(actual);
      return out.join('\n');
    }).join('\n');
  }

  // Animación de cada palabra según la animación general (o la que tenga esa parte)
  const ANIM_PALABRA = { video: 'humo', palabras: 'subir', lineas: 'subir', deslizar: 'deslizar', zoom: 'zoom', desenfoque: 'blur', karaoke: 'kara',
    maquina: 'maquina', ola: 'ola', neon: 'neon', ninguna: 'fade', humo: 'humo', letras: 'letras', rebote: 'rebote', caer: 'caer', girar: 'girar', grande: 'grande', destello: 'destello', glitch: 'glitch',
    estampa: 'estampa', elastico: 'elastico', revelar: 'revelar', balanceo: 'balanceo', juntar: 'juntar', flotar: 'flotar', voltear: 'voltear', brillo: 'brillo', escalera: 'escalera', ondulante: 'ondulante' };
  const KEYF = { humo: ['jc-humo', .55], brocha: ['jc-brocha', .7], subir: ['jc-sube', .5], deslizar: ['jc-izq', .6], zoom: ['jc-zoom', .5], blur: ['jc-blur', .7],
    kara: ['jc-kara', .3], neon: ['jc-neon', 1.1], fade: ['jc-fade', .35], rebote: ['jc-rebote', .6], grande: ['jc-grande', .6], destello: ['jc-destello', .8],
    estampa: ['jc-estampa', .45], elastico: ['jc-elastico', .75], revelar: ['jc-revelar', .6], balanceo: ['jc-balanceo', .9], juntar: ['jc-juntar', .8], voltear: ['jc-voltear', .6], brillo: ['jc-brillo', 1] };
  const KEYF_LETRA = { letras: ['jc-sube', .4, .03], maquina: ['jc-tipo', .02, .045], ola: ['jc-ola', .55, .035], caer: ['jc-caer', .6, .05], girar: ['jc-girar', .55, .045], glitch: ['jc-glitch', .5, .03], flotar: ['jc-flotar', .7, .04], escalera: ['jc-escalera', .45, .035], ondulante: ['jc-flotar', .6, .035] };
  // Pone la animación a una palabra. Devuelve cuánto tarda en empezar la siguiente (s, sin velocidad)
  function animarPalabra(w, anim, delay, f, global) {
    const ac = w.classList.contains('acento');
    if (!w.dataset.anim && global === 'video' && ac) anim = 'brocha';
    if (KEYF_LETRA[anim]) {
      const [nombre, dur, paso] = KEYF_LETRA[anim];
      const letras = [...w.querySelectorAll('.c')];
      letras.forEach((c, i) => {
        if (anim === 'glitch') { const r1 = Math.sin((i + 1) * 91.7) * .5, r2 = Math.cos((i + 3) * 37.1) * .5; c.style.setProperty('--dx', (r1 * 1.4).toFixed(2) + 'em'); c.style.setProperty('--dy', (r2 * 1.2).toFixed(2) + 'em'); c.style.setProperty('--rz', (r1 * 60).toFixed(0) + 'deg'); }
        c.classList.add('jc-a'); c.style.animationName = nombre; c.style.animationDuration = dur * f + 's'; c.style.animationDelay = (delay + i * paso) * f + 's';
        c.style.setProperty('--i', i);
      });
      if (anim === 'ondulante') setTimeout(() => w.classList.add('jc-ondula'), (delay + letras.length * paso + dur) * f * 1000 + 50);
      return Math.max(.25, letras.length * paso + (anim === 'maquina' ? .08 : .15));
    }
    const [nombre, dur] = KEYF[anim] || KEYF.fade;
    w.classList.add('jc-a'); w.style.animationName = nombre; w.style.animationDuration = dur * f + 's'; w.style.animationDelay = delay * f + 's';
    return { estampa: .22, elastico: .16, revelar: .14, balanceo: .16, juntar: .2, voltear: .13, brillo: .18, rebote: .16, grande: .18, destello: .2, humo: .42, brocha: .5, subir: .14, deslizar: .14, zoom: .1, blur: .12, kara: .45, neon: .2, fade: .08 }[anim] || .12;
  }
  // Pone las animaciones (con su retraso) a las partes. Devuelve cuánto dura en total (s).
  function animar(t, animacion, velocidad, retrasoBase = 0) {
    const f = (VELOCIDAD[velocidad] || (typeof velocidad === 'number' ? velocidad : 1)) / VEL.letras;
    const poner = (el, nombre, dur, delay) => { el.classList.add('jc-a'); el.style.animationName = nombre; el.style.animationDuration = dur * f + 's'; el.style.animationDelay = (retrasoBase + delay * f) + 's'; };
    const palabras = [...t.querySelectorAll('.w')], lineas = [...t.querySelectorAll('.ln')];
    const hayPartes = palabras.some(w => w.dataset.anim);
    if (!animacion || (animacion === 'ninguna' && !hayPartes)) return 0;
    // Animaciones por línea (sin partes con animación propia)
    if (!hayPartes && (animacion === 'lineas' || animacion === 'deslizar')) {
      lineas.forEach((l, i) => poner(l, animacion === 'lineas' ? 'jc-sube' : 'jc-izq', .65, i * (animacion === 'lineas' ? .38 : .28)));
      return (lineas.length * .35 + .65) * f;
    }
    if (!hayPartes && animacion === 'neon') { poner(t, 'jc-neon', 1.3, 0); setTimeout(() => t.classList.add('jc-neonvivo'), (retrasoBase + 1.3 * f) * 1000); return 1.3 * f; }
    // Palabra por palabra: cada una con su animación (la general o la de su parte)
    let cursor = retrasoBase / f;
    const base = ANIM_PALABRA[animacion] || 'fade';
    palabras.forEach(w => { cursor += animarPalabra(w, w.dataset.anim || base, cursor, f, animacion); });
    if (animacion === 'maquina' && !hayPartes) { const cur = document.createElement('span'); cur.className = 'jc-cursor'; const ult = lineas[lineas.length - 1]; if (ult) ult.appendChild(cur); }
    return cursor * f;
  }

  // Modo «con cada toque»: muestra solo las primeras n palabras; las nuevas entran con su animación
  function revelar(t, n, animacion) {
    const ws = [...t.querySelectorAll('.w')];
    let cursor = 0;
    ws.forEach((w, i) => {
      if (i < n) {
        if (!w.dataset.visto) {
          w.classList.remove('oculta'); w.dataset.visto = '1';
          cursor += animarPalabra(w, w.dataset.anim || ANIM_PALABRA[animacion] || 'humo', cursor, 1, animacion === 'ninguna' ? 'video' : animacion) * .5;
        }
      } else { w.classList.add('oculta'); delete w.dataset.visto; w.style.animationName = ''; w.querySelectorAll('.c').forEach(c => (c.style.animationName = '')); }
    });
    return ws.length;
  }
  const contarPalabras = texto => sinMarcas(texto).split(/\s+/).filter(Boolean).length;

  // Cuadro de letra (canción, versículo, texto) con su estilo ya combinado (tema + estilo de la canción)
  // tx: { texto, texto2, ref, num }   est: ver estiloDe()
  function cajaTexto(tx, est) {
    asegurarCSS();
    const caja = document.createElement('div');
    caja.className = 'jc-caja jc-ef-' + (est.efecto || 'sombra');
    caja.style.cssText = `display:flex;flex-direction:column;justify-content:center;box-sizing:border-box;overflow:hidden;`;
    caja.style.alignItems = est.alineacion === 'izquierda' ? 'flex-start' : est.alineacion === 'derecha' ? 'flex-end' : 'center';
    caja.style.textAlign = est.alineacion === 'izquierda' ? 'left' : est.alineacion === 'derecha' ? 'right' : 'center';
    caja.style.color = est.color || '#fff';
    caja.style.fontFamily = familia(est.fuente);
    caja.style.setProperty('--acento', est.acento || est.colorRef || '#d6b26a');
    caja.style.setProperty('--color-acento', est.acento || est.colorRef || '#d6b26a');
    caja.style.setProperty('--color-texto', est.color || '#fff');
    if (est.fuenteGruesa) caja.style.setProperty('--fuente-gruesa', `'${est.fuenteGruesa}', 'Anton'`);
    if (est.fuenteAcento) caja.style.setProperty('--fuente-acento', familia(est.fuenteAcento));
    let texto = est.mayusculas ? String(tx.texto || '').toUpperCase() : (tx.texto || '');
    if (est.lineasCortas) texto = cortarLineas(texto, est.lineasCortas);
    const t = armarTexto(texto, est.animacion, est.resaltar || 'marcadas');
    if (est.peso) t.style.fontWeight = est.peso;
    if (est.cursiva) t.style.fontStyle = 'italic';
    if (est.interlineado) t.style.lineHeight = est.interlineado;
    if (est.espaciado != null && est.espaciado !== '') t.style.letterSpacing = est.espaciado + 'em';
    else if (est.fuente === 'Anton' || est.fuente === 'Bebas Neue') t.style.letterSpacing = '.02em';
    if (est.numeros && tx.num && t.firstChild) { const n = document.createElement('span'); n.className = 'jc-num'; n.textContent = tx.num; t.firstChild.prepend(n); }
    caja.appendChild(t);
    if (tx.texto2) {
      const t2 = document.createElement('div'); t2.className = 'jc-t2';
      t2.style.cssText = 'white-space:pre-line;line-height:1.22;opacity:.85;margin-top:.55em;padding-top:.45em;border-top:2px solid rgba(255,255,255,.25)';
      if (est.cursiva) t2.style.fontStyle = 'italic';
      t2.textContent = tx.texto2; caja.appendChild(t2);
    }
    if (tx.ref) {
      const R = est.ref || {};
      const color = R.color || est.colorRef || '#d6b26a';
      const r = document.createElement('div'); r.className = 'jc-ref';
      r.style.cssText = `letter-spacing:${R.espaciado != null ? R.espaciado : .04}em;font-family:${familia(R.fuente || 'Montserrat')};font-weight:${R.peso || 600};color:${color};font-style:${R.cursiva ? 'italic' : 'normal'};text-transform:${R.mayusculas ? 'uppercase' : 'none'};`;
      r.dataset.tam = R.tamano || .42;
      r.textContent = tx.ref;
      const ad = R.adorno && R.adorno !== 'ninguno' ? adorno(R.adorno, color) : null;
      if (ad && est.alineacion === 'izquierda') ad.style.justifyContent = 'flex-start';
      if (R.posicion === 'arriba') { r.style.marginBottom = '.5em'; caja.insertBefore(r, t); if (ad) { ad.style.margin = '-.2em 0 .6em'; caja.insertBefore(ad, t); } }
      else { r.style.marginTop = ad ? '.1em' : '.6em'; if (ad) caja.appendChild(ad); caja.appendChild(r); }
    }
    return caja;
  }
  function ajustar(caja, max, min = 24) {
    const t = caja.querySelector('.jc-t'), t2 = caja.querySelector('.jc-t2'), ref = caja.querySelector('.jc-ref'), ad = caja.querySelector('.jc-adorno');
    let lo = min, hi = Math.max(min, Math.round(max)), mejor = lo;
    const probar = s => {
      t.style.fontSize = s + 'px';
      if (t2) t2.style.fontSize = Math.round(s * .78) + 'px';
      if (ref) ref.style.fontSize = Math.max(30, Math.round(s * Number(ref.dataset.tam || .42))) + 'px';
      if (ad) ad.style.fontSize = Math.max(18, Math.round(s * .36)) + 'px';
      return caja.scrollHeight <= caja.clientHeight + 1 && caja.scrollWidth <= caja.clientWidth + 1;
    };
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (probar(mid)) { mejor = mid; lo = mid + 1; } else hi = mid - 1; }
    probar(mejor);
    return mejor;
  }

  // Estilo final = tema (+ su parte para la Biblia) + estilo propio de la canción
  function estiloDe(tema = {}, propio, tipo) {
    const e = { fuente: tema.fuente, color: tema.color, colorRef: tema.colorRef, acento: tema.colorRef, mayusculas: tema.mayusculas,
      efecto: tema.efecto || (tema.sombra === false ? 'ninguno' : 'sombra'), animacion: tema.animacion || 'ninguna', velocidad: 'normal',
      tamano: tema.tamano || 96, posicion: tema.posicion || 'centro', alineacion: tema.alineacion || 'centro', transicion: tema.transicion || 'fundido',
      fuenteAcento: tema.fuenteAcento || '', resaltar: tema.resaltar || 'marcadas', peso: tema.peso, espaciado: tema.espaciado, interlineado: tema.interlineado,
      cursiva: tema.cursiva, margenX: tema.margenX, ref: tema.ref ? { ...tema.ref } : null };
    const poner = f => { if (f) for (const [k, v] of Object.entries(f)) if (v !== '' && v != null) e[k] = k === 'ref' && typeof v === 'object' ? { ...(e.ref || {}), ...v } : v; };
    poner(tema.estilo);
    if (tipo === 'biblia') {
      // la Biblia no usa frases cortas ni el humo de los lyric videos, salvo que el tema lo diga
      e.lineasCortas = 0;
      if (e.animacion === 'video' || e.animacion === 'maquina' || e.animacion === 'karaoke') e.animacion = 'desenfoque';
      if (e.mayusculas && !tema.biblia) e.mayusculas = false;
      if (!tema.biblia && e.tamano > 88) e.tamano = 88;
      poner(tema.biblia);
    }
    poner(propio);
    return e;
  }
  // Zona donde va el texto, según formato, modo cámara y posición
  function zona(pos, { vertical = false, camara = false, margenX } = {}) {
    if (camara) return vertical ? { left: 60, right: 60, top: 1130, height: 420 } : { left: 90, right: 90, bottom: 60, height: 300 };
    const mx = margenX != null ? margenX : (vertical ? 70 : 120);
    const abajo = pos === 'abajo', arriba = pos === 'arriba';
    if (vertical) return abajo ? { left: mx, right: mx, bottom: 420, height: 560 } : arriba ? { left: mx, right: mx, top: 260, height: 560 } : { left: mx, right: mx, top: 320, bottom: 480 };
    return abajo ? { left: mx, right: mx, bottom: 80, height: 360 } : arriba ? { left: mx, right: mx, top: 70, height: 360 } : { left: mx, right: mx, top: 90, bottom: 90 };
  }
  function ponerZona(caja, z, H) {
    Object.assign(caja.style, { position: 'absolute', left: z.left + 'px', right: z.right + 'px', top: 'auto', bottom: 'auto' });
    if (z.top != null) caja.style.top = z.top + 'px';
    if (z.bottom != null) caja.style.bottom = z.bottom + 'px';
    caja.style.height = (z.top != null && z.bottom != null ? H - z.top - z.bottom : z.height) + 'px';
  }
  // Colores para los fondos animados de un tema
  const coloresTema = (tema = {}) => ({ fondo: tema.colorFondo, acento: tema.colorRef, acento2: tema.colorLuz2 });

  // Escena completa de un tema (fondo + decoración + texto de muestra) en un contenedor de 1920×1080 o 1080×1920.
  // muestra: { texto, ref, tipo:'cancion'|'biblia'|'texto', num } · opts: { vertical, estatico, animar }
  function escena(cont, tema, muestra, opts = {}) {
    asegurarCSS();
    const W = opts.vertical ? 1080 : 1920, H = opts.vertical ? 1920 : 1080;
    cont.innerHTML = '';
    Object.assign(cont.style, { width: W + 'px', height: H + 'px', position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', overflow: 'hidden', background: tema.colorFondo || '#000' });
    let parar = null;
    const f = (opts.vertical && tema.fondoVertical) || tema.fondo || '';
    if (f.startsWith('anim:')) {
      const c = document.createElement('canvas'); Object.assign(c.style, { position: 'absolute', inset: 0, width: '100%', height: '100%' }); cont.appendChild(c);
      const k = opts.estatico ? .25 : opts.escalaFondo || .5;
      parar = fondoAnimado(c, f.slice(5), coloresTema(tema), { ancho: Math.round(W * k), alto: Math.round(H * k), unCuadro: !!opts.estatico, velocidad: () => VEL.gFondo * numVel(tema.velFondo, 0) });
    } else if (f.startsWith('estudio') && tema.estudio && window.JC.fondoEstudio) {
      if (opts.estatico) { const im = document.createElement('img'); im.src = window.JC.miniaturaEstudio(tema.estudio, 384, 216); Object.assign(im.style, { position: 'absolute', inset: 0, width: '100%', height: '100%' }); cont.appendChild(im); }
      else { const c = document.createElement('canvas'); Object.assign(c.style, { position: 'absolute', inset: 0, width: '100%', height: '100%' }); cont.appendChild(c); parar = window.JC.fondoEstudio(c, tema.estudio, { ancho: Math.round(W * (opts.escalaFondo || .5)), alto: Math.round(H * (opts.escalaFondo || .5)), velocidad: () => VEL.gFondo * numVel(tema.velFondo, 0) }); }
    } else if (f) {
      const esVideo = /\.(mp4|webm|mov|m4v)$/i.test(f), esVid = esVideo && !opts.estatico;
      const m = document.createElement(esVideo ? 'video' : 'img');
      m.src = '/medios/' + encodeURIComponent(f) + (esVideo && !esVid ? '#t=1' : ''); if (esVid) { m.muted = true; m.autoplay = true; m.loop = true; } else if (esVideo) { m.muted = true; m.preload = 'metadata'; m.playsInline = true; }
      Object.assign(m.style, { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }); cont.appendChild(m);
    }
    cont.appendChild(decoracion(tema.deco, coloresTema(tema), W, H));
    if (muestra) {
      const est = estiloDe(tema, opts.estilo || null, muestra.tipo);
      if (opts.posicion) est.posicion = opts.posicion;
      const caja = cajaTexto(muestra, est);
      ponerZona(caja, zona(est.posicion, { vertical: opts.vertical, margenX: est.margenX }), H);
      cont.appendChild(caja);
      const listo = () => { ajustar(caja, est.tamano * (opts.vertical ? .85 : 1)); if (opts.animar) animar(caja.querySelector('.jc-t'), est.animacion, est.velocidad, .1); };
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(listo); else listo();
      if (document.fonts && document.fonts.load) Promise.all([est.fuente, est.fuenteAcento, est.ref && est.ref.fuente].filter(Boolean).map(x => document.fonts.load(`40px '${x}'`).catch(() => {}))).then(listo);
    }
    return () => { if (parar) parar(); };
  }

  // ---------------------------------------------------------------- transiciones
  // [cómo entra, cómo sale, cómo queda al final, duración en ms, curva]
  const SUAVE = 'cubic-bezier(.2,.7,.2,1)';
  const ESTADOS = {
    fundido: [{ opacity: 0 }, { opacity: 0 }],
    corte: [{ opacity: 0 }, { opacity: 0 }],
    subir: [{ opacity: 0, transform: 'translateY(60px)' }, { opacity: 0, transform: 'translateY(-60px)' }],
    bajar: [{ opacity: 0, transform: 'translateY(-60px)' }, { opacity: 0, transform: 'translateY(60px)' }],
    zoom: [{ opacity: 0, transform: 'scale(.88)' }, { opacity: 0, transform: 'scale(1.1)' }],
    alejar: [{ opacity: 0, transform: 'scale(1.35)', filter: 'blur(8px)' }, { opacity: 0, transform: 'scale(.8)', filter: 'blur(6px)' }, {}, 650],
    rebote: [{ opacity: 0, transform: 'scale(.55)' }, { opacity: 0, transform: 'scale(.8)' }, {}, 650, 'cubic-bezier(.34,1.56,.64,1)'],
    desenfoque: [{ opacity: 0, filter: 'blur(18px)' }, { opacity: 0, filter: 'blur(18px)' }, {}, 550],
    luz: [{ opacity: 0, filter: 'brightness(3) blur(6px)' }, { opacity: 0, filter: 'brightness(3) blur(4px)' }, {}, 600],
    deslizar: [{ opacity: 0, transform: 'translateX(120px)' }, { opacity: 0, transform: 'translateX(-120px)' }],
    izquierda: [{ opacity: 0, transform: 'translateX(-120px)' }, { opacity: 0, transform: 'translateX(120px)' }],
    voltear: [{ opacity: 0, transform: 'perspective(1400px) rotateX(-75deg)' }, { opacity: 0, transform: 'perspective(1400px) rotateX(75deg)' }, {}, 650],
    cubo: [{ opacity: 0, transform: 'perspective(1600px) rotateY(80deg) translateZ(80px)' }, { opacity: 0, transform: 'perspective(1600px) rotateY(-80deg) translateZ(80px)' }, {}, 700],
    cortina: [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0)' }, 650],
    persiana: [{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }, 600],
    iris: [{ clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(75% at 50% 50%)' }, 700],
    disolver: [{ opacity: 0 }, { opacity: 0, filter: 'blur(14px)', transform: 'scale(1.05)' }],
    diagonal: [{ clipPath: 'polygon(0% 0%, 0% 0%, -40% 100%, -40% 100%)' }, { clipPath: 'polygon(140% 0%, 140% 0%, 100% 100%, 100% 100%)' }, { clipPath: 'polygon(0% 0%, 140% 0%, 100% 100%, -40% 100%)' }, 700],
    rombo: [{ clipPath: 'polygon(50% 50%, 50% 50%, 50% 50%, 50% 50%)' }, { clipPath: 'polygon(50% 50%, 50% 50%, 50% 50%, 50% 50%)' }, { clipPath: 'polygon(50% -60%, 160% 50%, 50% 160%, -60% 50%)' }, 750],
    abrir: [{ clipPath: 'inset(0 50% 0 50%)' }, { clipPath: 'inset(50% 0 50% 0)' }, { clipPath: 'inset(0 0 0 0)' }, 650],
    inclinar: [{ opacity: 0, transform: 'translateY(40px) rotate(-4deg) scale(.96)' }, { opacity: 0, transform: 'translateY(-30px) rotate(3deg) scale(.98)' }, {}, 600],
    caida: [{ opacity: 0, transform: 'translateY(-90px) scale(1.04)', filter: 'blur(4px)' }, { opacity: 0, transform: 'translateY(90px)', filter: 'blur(4px)' }, {}, 750, 'cubic-bezier(.22,1,.36,1)'],
    respirar: [{ opacity: 0, transform: 'scale(1.12)' }, { opacity: 0, transform: 'scale(.94)' }, {}, 1200, 'cubic-bezier(.25,.1,.25,1)'],
    remolino: [{ opacity: 0, transform: 'rotate(-12deg) scale(.6)', filter: 'blur(6px)' }, { opacity: 0, transform: 'rotate(12deg) scale(1.3)', filter: 'blur(8px)' }, {}, 700],
    niebla: [{ opacity: 0, filter: 'blur(26px) brightness(1.8)', transform: 'scale(1.03)' }, { opacity: 0, filter: 'blur(26px) brightness(1.6)' }, {}, 1000],
  };
  function entrar(el, tipo = 'fundido') {
    const [desde, , fin = {}, d = 450, curva = SUAVE] = ESTADOS[tipo] || ESTADOS.fundido;
    const dur = tipo === 'corte' ? 0 : Math.round(d / VEL.trans);
    el.classList.add('jc-tr'); el.style.transitionDuration = dur + 'ms'; el.style.transitionTimingFunction = curva;
    Object.assign(el.style, { opacity: desde.opacity != null ? desde.opacity : 1, transform: desde.transform || '', filter: desde.filter || '', clipPath: desde.clipPath || '' });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      Object.assign(el.style, { opacity: 1, transform: 'none', filter: 'none', clipPath: fin.clipPath || '' });
      if (fin.clipPath) setTimeout(() => { el.style.clipPath = ''; }, dur + 50);
    }));
  }
  function salir(el, tipo = 'fundido') {
    const [, hacia, fin = {}, d = 450] = ESTADOS[tipo] || ESTADOS.fundido;
    const dur = tipo === 'corte' ? 0 : Math.round((tipo === 'disolver' ? 750 : d * .8) / VEL.trans);
    if (fin.clipPath && !el.style.clipPath) el.style.clipPath = fin.clipPath;
    if (tipo === 'disolver') { // cada palabra se deshace y se mueve un poco, como humo
      el.querySelectorAll('.w').forEach((w, i) => {
        const r = Math.sin(i * 12.9898) * 43758.5453 % 1;
        w.style.transition = ['transform', 'filter', 'opacity'].map(x => `${x} ${dur}ms ease-in`).join(', ');
        w.style.transform = `translate(${(r * 30).toFixed(1)}px, ${(-10 - Math.abs(r) * 26).toFixed(1)}px) scale(1.08)`;
        w.style.filter = 'blur(10px)';
      });
    }
    el.classList.add('jc-tr'); el.style.transitionDuration = dur + 'ms';
    void el.offsetWidth;
    Object.assign(el.style, { opacity: hacia.opacity != null ? hacia.opacity : 1, transform: hacia.transform || el.style.transform, filter: hacia.filter || '', clipPath: hacia.clipPath || el.style.clipPath });
    setTimeout(() => el.remove(), dur + 60);
  }

  // ---------------------------------------------------------------- fondos animados (canvas)
  function hex(c, a = 1) {
    const m = String(c || '#000').replace('#', '');
    const n = parseInt(m.length === 3 ? m.split('').map(x => x + x).join('') : m.padEnd(6, '0').slice(0, 6), 16);
    return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
  }
  const rgb = c => { const m = String(c || '#000').replace('#', ''); const n = parseInt(m.length === 3 ? m.split('').map(x => x + x).join('') : m.padEnd(6, '0').slice(0, 6), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const aHex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  // mezcla de dos colores (k = 0 → a, 1 → b)
  const mezcla = (a, b, k) => { const x = rgb(a), y = rgb(b); return aHex(x.map((v, i) => v + (y[i] - v) * k)); };
  const esClaro = c => { const [r, g, b] = rgb(c); return r * .299 + g * .587 + b * .114 > 150; };
  function aleatorio(semilla) { let s = semilla % 2147483647 || 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }

  // tipo: nubes, cielo, nieve, estrellas, bokeh, aurora, ondas, gradiente, rayos, destellos, polvo, vidriera, constelacion, acuarela, brasas, led
  // colores: { fondo, acento, acento2 } · opciones: { ancho, alto, unCuadro (dibuja una sola vez), tiempo, semilla }
  const ESCALA_FONDO = { nubes: .5, cielo: .5, aurora: .5, gradiente: .45, acuarela: .55, vidriera: .6, rayos: .6, bokeh: .6, polvo: .7, ondas: .6, cintas: .6, led: .7, prisma: .5, cuadricula: .7, ascender: .7, humo: .35, remolino: .3, diagonal: .5 };
  function fondoAnimado(canvas, tipo, colores = {}, opciones = {}) {
    let cuenta = 0;
    const ctx = canvas.getContext('2d');
    const base = colores.fondo || '#0d1a17', acento = colores.acento || '#d6b26a', acento2 = colores.acento2 || mezcla(acento, '#ffffff', .45);
    const claro = esClaro(base);
    let W = 0, H = 0, vivo = true;
    let tt = opciones.tiempo || (opciones.unCuadro ? 6 : 0), prev = 0, m = 1; // tiempo del fondo (avanza según la velocidad)
    let dibujado = false, anchoDib = 0;
    const velFondo = () => { const v = typeof opciones.velocidad === 'function' ? opciones.velocidad() : typeof opciones.velocidad === 'number' ? opciones.velocidad : VEL.fondo; return v >= 0 ? v : 1; };
    const r = aleatorio(opciones.semilla || 7);
    let parts = [];
    const aux = {};
    // ruido suave (valor) para humo, nubes y luces
    const perm = Array.from({ length: 512 }, (_, i) => i < 256 ? Math.floor(r() * 256) : 0); for (let i = 256; i < 512; i++) perm[i] = perm[i - 256];
    const val = (x, y) => perm[(perm[x & 255] + y) & 255] / 255;
    const suave = t => t * t * (3 - 2 * t);
    function ruido(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = suave(x - xi), yf = suave(y - yi);
      const a = val(xi, yi), b = val(xi + 1, yi), c = val(xi, yi + 1), d = val(xi + 1, yi + 1);
      return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf; }
    function lienzoChico(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
    function medir() {
      // Los fondos suaves se dibujan a menor resolución (se ven igual y la computadora trabaja mucho menos)
      // calidad: si la computadora va lenta, la salida la baja sola (JC.calidad < 1)
      const f = opciones.unCuadro ? 1 : (ESCALA_FONDO[tipo] || .8) * (opciones.ligero ? .6 : 1) * (window.JC && JC.calidad || 1);
      const w = Math.round((opciones.ancho || canvas.clientWidth || 1920) * f), h = Math.round((opciones.alto || canvas.clientHeight || 1080) * f);
      if (w === W && h === H) return;
      W = canvas.width = w; H = canvas.height = h;
      const k = (W / f) * (H / f) / (1920 * 1080), sk = Math.sqrt(k + .05) * f;
      parts = [];
      if (tipo === 'nieve') parts = Array.from({ length: Math.round(260 * k) + 20 }, () => ({ x: r() * W, y: r() * H, z: .3 + r() * .7, f: r() * 6.28 }));
      else if (tipo === 'estrellas') parts = Array.from({ length: Math.round(380 * k) + 30 }, () => ({ x: r() * W, y: r() * H, z: r(), f: r() * 6.28, v: .5 + r() * 2 }));
      else if (tipo === 'bokeh') parts = Array.from({ length: Math.round(34 * Math.sqrt(k)) + 8 }, () => ({ x: r() * W, y: r() * H, rad: (30 + r() * 110) * sk, v: .15 + r() * .5, f: r() * 6.28, oro: r() < .45 }));
      else if (tipo === 'nubes' || tipo === 'cielo') { aux.c = lienzoChico(160, Math.max(60, Math.round(160 * H / W))); aux.img = aux.c.getContext('2d').createImageData(aux.c.width, aux.c.height); }
      else if (tipo === 'aurora') parts = Array.from({ length: 5 }, (_, i) => ({ f: i * 1.3, v: .05 + r() * .08, rad: Math.max(W, H) * (.35 + r() * .25), oro: i % 2 === 0 }));
      else if (tipo === 'gradiente') parts = [acento, acento2, mezcla(acento, acento2, .5), mezcla(acento, base, .35)].map((c, i) => ({ c, f: i * 1.7 + r(), v: .035 + r() * .04, rad: Math.max(W, H) * (.45 + r() * .25) }));
      else if (tipo === 'rayos') { aux.c = lienzoChico(320, Math.round(320 * H / W)); parts = Array.from({ length: Math.round(70 * k) + 20 }, () => ({ x: r() * W, y: r() * H, z: r(), f: r() * 6.28 })); aux.rayos = Array.from({ length: 15 }, (_, i) => ({ a: (i / 14 - .5) * 1.5 + (r() - .5) * .08, w: .012 + r() * .035, al: .05 + r() * .09, f: r() * 6.28 })); }
      else if (tipo === 'destellos') parts = Array.from({ length: Math.round(170 * k) + 30 }, () => ({ x: r() * W, y: r() * H, z: r(), f: r() * 6.28, v: .4 + r() * 1.4, b: r() < .25 }));
      else if (tipo === 'polvo') {
        parts = Array.from({ length: Math.round(150 * k) + 25 }, () => ({ x: r() * W, y: r() * H, z: r(), f: r() * 6.28, vx: (r() - .5) * .25, vy: (r() - .5) * .18 }));
        aux.grano = [0, 1, 2].map(() => { const c = lienzoChico(220, 220), g = c.getContext('2d'), im = g.createImageData(220, 220); for (let i = 0; i < im.data.length; i += 4) { const v = r() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 40; } g.putImageData(im, 0, 0); return ctx.createPattern(c, 'repeat'); });
      } else if (tipo === 'vidriera') {
        const cw = Math.min(480, Math.max(160, Math.round(W * .5))), ch = Math.round(cw * H / W), c = lienzoChico(cw, ch), g = c.getContext('2d'), im = g.createImageData(cw, ch);
        const paleta = [acento, acento2, mezcla(acento, '#ffffff', .3), mezcla(acento2, '#000000', .35), mezcla(acento, acento2, .5), mezcla(acento, '#000000', .3), mezcla(acento2, '#ffffff', .25)].map(rgb);
        const semillas = [], n = 9, m = Math.max(5, Math.round(9 * ch / cw));
        for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) semillas.push({ x: (i + .15 + r() * .7) * cw / n, y: (j + .15 + r() * .7) * ch / m, c: paleta[Math.floor(r() * paleta.length)] });
        for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
          let d1 = 1e9, d2 = 1e9, s1 = null;
          for (const s of semillas) { const d = Math.hypot(s.x - x, s.y - y); if (d < d1) { d2 = d1; d1 = d; s1 = s; } else if (d < d2) d2 = d; }
          const k2 = (y * cw + x) * 4;
          if (d2 - d1 < 2.2 * cw / 480) { im.data[k2] = 14; im.data[k2 + 1] = 10; im.data[k2 + 2] = 8; }
          else { const luz = .55 + .45 * Math.min(1, (d2 - d1) / (22 * cw / 480)) - (y / ch) * .2; for (let q = 0; q < 3; q++) im.data[k2 + q] = s1.c[q] * luz; }
          im.data[k2 + 3] = 255;
        }
        g.putImageData(im, 0, 0); aux.c = c;
      } else if (tipo === 'constelacion') parts = Array.from({ length: Math.round(64 * Math.sqrt(k)) + 18 }, () => ({ x: r() * W, y: r() * H, vx: (r() - .5) * .22, vy: (r() - .5) * .22, f: r() * 6.28, z: r() }));
      else if (tipo === 'acuarela') parts = Array.from({ length: 8 }, (_, i) => { // manchas hacia los bordes, para que el texto se lea en el centro
        const a = i / 8 * 6.283 + r() * .5, d = .42 + r() * .16;
        return { x: W * (.5 + Math.cos(a) * d * 1.05), y: H * (.5 + Math.sin(a) * d * 1.1), rad: Math.max(W, H) * (.17 + r() * .16), c: [acento, acento2, mezcla(acento, acento2, .5)][i % 3], f: r() * 6.28, v: .03 + r() * .04, pts: Array.from({ length: 9 }, () => .7 + r() * .45) };
      });
      else if (tipo === 'brasas') parts = Array.from({ length: Math.round(130 * k) + 25 }, () => ({ x: r() * W, y: r() * H, z: r(), f: r() * 6.28, v: .4 + r() * 1.2, c: r() < .5 }));
      else if (tipo === 'led') { aux.cols = 64; aux.paso = W / aux.cols; aux.filas = Math.ceil(H / aux.paso) + 1; }
      else if (tipo === 'esferas') {
        const n = Math.max(7, Math.round(11 * Math.sqrt(W / 1920 + .1)));
        parts = Array.from({ length: n }, (_, i) => {
          const x = (i + .5 + (r() - .5) * .5) / n, centro = Math.abs(x - .5) < .25;
          // las del centro quedan cortas y pequeñas para que la letra se lea
          return { x: x * W, largo: H * (centro ? .02 + r() * .05 : .1 + r() * .22), rad: s0(W, H) * (centro ? .022 + r() * .014 : .04 + r() * .035), c: FESTIVOS(acento, acento2)[i % 4], f: r() * 6.28, v: .5 + r() * .5, z: r() };
        });
        aux.fondoLuz = Array.from({ length: 22 }, () => ({ x: r() * W, y: r() * H, rad: s0(W, H) * (.03 + r() * .08), c: r() < .5 ? acento : acento2, f: r() * 6.28 }));
      } else if (tipo === 'luces') {
        const pal = [acento, acento2, '#ff4040', '#3ddc84', '#ffd166', '#4cc9f0'];
        aux.hilos = [[.0, .12, .1], [.0, .28, .07], [1, .9, -.06]].map(([, y, comba], j) => {
          const focos = [], nf = Math.round(W / (s0(W, H) * .085));
          for (let i = 0; i <= nf; i++) focos.push({ u: i / nf, c: pal[(i + j) % pal.length], f: r() * 6.28, v: 1 + r() * 2 });
          return { y, comba, focos };
        });
        parts = Array.from({ length: 18 }, () => ({ x: r() * W, y: r() * H, rad: s0(W, H) * (.03 + r() * .07), c: pal[Math.floor(r() * pal.length)], f: r() * 6.28 }));
      } else if (tipo === 'arboles') {
        aux.arboles = [[.1, .58], [.25, .4], [.76, .42], [.9, .62]].map(([x, h]) => ({ x: x * W, h: h * H, puntos: Array.from({ length: 170 }, (_, i) => ({ s: i / 170, f: r() * 6.28, c: r() < .25 ? acento2 : acento })) }));
        parts = Array.from({ length: Math.round(120 * k) + 20 }, () => ({ x: r() * W, y: r() * H, z: .3 + r() * .7, f: r() * 6.28 }));
      } else if (tipo === 'copos') {
        aux.copo = (() => { const c = lienzoChico(128, 128), g = c.getContext('2d'); g.translate(64, 64); g.strokeStyle = '#fff'; g.lineCap = 'round';
          for (let a = 0; a < 6; a++) { g.save(); g.rotate(a * Math.PI / 3); g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -56); g.stroke(); g.lineWidth = 4;
            for (const [y, l] of [[-22, 16], [-38, 12]]) { g.beginPath(); g.moveTo(0, y); g.lineTo(-l, y - l * .9); g.moveTo(0, y); g.lineTo(l, y - l * .9); g.stroke(); } g.restore(); }
          g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 6, 0, 6.28); g.fill(); return c; })();
        parts = Array.from({ length: Math.round(46 * Math.sqrt(k)) + 10 }, () => ({ x: r() * W, y: r() * H, z: r(), giro: r() * 6.28, vg: (r() - .5) * .4, f: r() * 6.28 }));
        aux.nieve = Array.from({ length: Math.round(150 * k) + 20 }, () => ({ x: r() * W, y: r() * H, z: r(), f: r() * 6.28 }));
      } else if (tipo === 'cintas') {
        parts = Array.from({ length: 4 }, (_, i) => ({ y: .3 + i * .14, amp: .08 + r() * .08, frec: 1 + r() * 1.2, v: .15 + r() * .2, f: r() * 6.28, grosor: .02 + r() * .035, c: i % 2 ? acento2 : acento }));
        aux.chispas = Array.from({ length: Math.round(90 * k) + 20 }, () => ({ x: r() * W, y: r() * H, z: r(), f: r() * 6.28, v: .4 + r() * 1.4 }));
      } else if (tipo === 'geometrico') {
        parts = Array.from({ length: 9 }, (_, i) => ({ x: r() * W, y: r() * H, lados: [3, 4, 6, 3, 4][i % 5], rad: s0(W, H) * (.06 + r() * .16), giro: r() * 6.28, vg: (r() - .5) * .25, vx: (r() - .5) * .15, vy: (r() - .5) * .12, c: i % 3 ? acento : acento2 }));
        aux.chispas = Array.from({ length: 50 }, () => ({ x: r() * W, y: r() * H, z: r(), f: r() * 6.28, v: .5 + r() }));
      } else if (tipo === 'fuegos') { aux.rafagas = []; aux.prox = 0; aux.pal = [acento, acento2, '#ff4d6d', '#7cc6ff', '#ffd166', '#b5ff8a', '#ff9f43']; aux.ultimo = 0; }
      else if (tipo === 'confeti') {
        const pal = [acento, acento2, '#ffffff', '#ff4d6d', '#4cc9f0', '#ffd166'];
        parts = Array.from({ length: Math.round(170 * k) + 30 }, () => ({ x: r() * W, y: r() * H, z: .35 + r() * .65, giro: r() * 6.28, vg: (r() - .5) * .12, f: r() * 6.28, c: pal[Math.floor(r() * pal.length)], forma: r() < .3 }));
      } else if (tipo === 'velas') {
        aux.velas = [[.07, .3], [.16, .22], [.84, .24], [.93, .32], [.25, .12], [.75, .14]].map(([x, h], i) => ({ x: x * W, h: h * H, w: s0(W, H) * (.03 + (i % 2) * .008), f: r() * 6.28 }));
        parts = Array.from({ length: 26 }, () => ({ x: r() * W, y: r() * H * .8, rad: s0(W, H) * (.03 + r() * .09), f: r() * 6.28 }));
      } else if (tipo === 'neon') {
        const figs = ['arbol', 'estrella', 'regalo', 'esfera', 'arbol', 'estrella', 'campana', 'esfera'];
        parts = figs.map((fig, i) => { const lado = i % 2 ? .82 + r() * .12 : .06 + r() * .12; return { fig, x: lado * W, y: (.12 + (i >> 1) * .24 + r() * .06) * H, tam: s0(W, H) * (.045 + r() * .035), c: [acento, acento2, '#ff3d7f', '#39ff9f'][i % 4], f: r() * 6.28, giro: (r() - .5) * .4 }; });
      } else if (tipo === 'lluvia') {
        parts = Array.from({ length: Math.round(260 * k) + 30 }, () => ({ x: r() * W, y: r() * H, z: r(), f: r() * 6.28, v: .5 + r() * 2 }));
        aux.fugaces = Array.from({ length: 7 }, () => ({ x: r() * W * 1.3, y: -r() * H, v: .6 + r() * .8, largo: .08 + r() * .12 }));
      } else if (tipo === 'montanas') {
        aux.capas = [.62, .7, .78, .88].map((y, i) => ({ y, pts: Array.from({ length: 14 }, () => r()), amp: .12 - i * .02, c: mezcla(base, '#000000', .25 + i * .18) }));
        parts = Array.from({ length: 5 }, () => ({ y: .55 + r() * .3, v: .006 + r() * .01, f: r(), ancho: .4 + r() * .4 }));
      } else if (tipo === 'reflejos') parts = Array.from({ length: 6 }, (_, i) => ({ c: [acento, acento2, mezcla(acento, '#ff7a3d', .5)][i % 3], f: r() * 6.28, v: .04 + r() * .05, rad: s0(W, H) * (.25 + r() * .3) }));
      else if (tipo === 'humo') parts = Array.from({ length: 18 }, () => ({ x: r() * W, y: r() * H, R: (.18 + r() * .3) * Math.max(W, H), vx: (r() - .5) * .3, vy: (r() - .5) * .15, a: .14 + r() * .16, f: r() * 6.28, claro: r() < .5 }));
      else if (tipo === 'remolino') parts = Array.from({ length: 26 }, (_, i) => ({ c: [acento, mezcla(acento, '#ffffff', .55), mezcla(base, '#000000', .3), acento2 || mezcla(acento, '#ff3b00', .4)][i % 4], f: r() * 6.28, ancho: .5 + r() * 1.2 }));
      else if (tipo === 'prisma') parts = Array.from({ length: 7 }, (_, i) => ({ c: [acento, acento2, mezcla(acento, '#ffffff', .4)][i % 3], f: r() * 6.28, v: .05 + r() * .06, ancho: .06 + r() * .12, ang: -.5 + r() * .3 }));
      else if (tipo === 'ascender') parts = Array.from({ length: Math.round(90 * k) + 25 }, () => ({ x: r() * W, y: r() * H, z: r(), f: r() * 6.28, v: .4 + r() * .9 }));
      else if (tipo === 'burbujas') parts = Array.from({ length: Math.round(110 * k) + 20 }, () => ({ x: r() * W, y: r() * H, z: r(), f: r() * 6.28, v: .5 + r() }));
    }
    function s0(w, h) { return Math.min(w, h) * 1.6; }
    function FESTIVOS(a, b) { return [a, b, mezcla(a, '#ffffff', .25), mezcla(b, '#000000', .2)]; }
    function pintarBase(oscurecer = .55) {
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.fillStyle = base; ctx.fillRect(0, 0, W, H);
      if (claro || !oscurecer) return;
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, hex(base, 0)); g.addColorStop(1, 'rgba(0,0,0,1)');
      ctx.globalAlpha = oscurecer; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    }
    function brillo(x, y, rad, c, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, hex(c, a)); g.addColorStop(1, hex(c, 0)); ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    function estrella4(x, y, tam, c, a) { // destello de 4 puntas
      ctx.globalAlpha = a; ctx.fillStyle = c;
      ctx.beginPath(); ctx.moveTo(x, y - tam); ctx.quadraticCurveTo(x, y, x + tam, y); ctx.quadraticCurveTo(x, y, x, y + tam); ctx.quadraticCurveTo(x, y, x - tam, y); ctx.quadraticCurveTo(x, y, x, y - tam); ctx.fill();
    }
    function cuadro(ahora) {
      if (!vivo) return;
      // Tapado por un video, una imagen o la pantalla negra: no se dibuja (ahorra CPU)
      if (!opciones.unCuadro && canvas.closest && canvas.closest('[data-pausa]')) { prev = 0; setTimeout(() => requestAnimationFrame(cuadro), 300); return; }
      // Fondo en «Quieto»: ya está dibujado y no se mueve, así que se deja de dibujar (0 % de trabajo) hasta que cambie
      if (!opciones.unCuadro && dibujado && canvas.width === anchoDib && velFondo() === 0) { prev = 0; setTimeout(() => requestAnimationFrame(cuadro), 250); return; }
      // 30 cuadros por segundo (un fondo que se mueve lento se ve igual y la computadora trabaja la mitad); vistas previas a 20
      if (!opciones.unCuadro && prev && ahora - prev < (opciones.ligero ? 47 : 31)) { requestAnimationFrame(cuadro); return; }
      medir(); dibujado = true; anchoDib = canvas.width;
      const dt = opciones.unCuadro || !prev ? 1 / 60 : Math.min(.1, (ahora - prev) / 1000), vf = opciones.unCuadro ? 1 : velFondo();
      prev = ahora; tt += opciones.unCuadro ? 0 : dt * vf * MOV_BASE; m = opciones.unCuadro ? 1 : dt * 60 * vf * MOV_BASE; // m: cuánto se mueven las partículas en este cuadro
      const t = tt, s = Math.min(W, H), k1 = s / 1080;
      if (tipo === 'nubes' || tipo === 'cielo') {
        pintarBase(tipo === 'cielo' ? 0 : .55);
        const { c, img } = aux, w = c.width, h = c.height, d = img.data;
        const b0 = rgb(base), b1 = rgb(acento), b2 = rgb(acento2), luz = claro || tipo === 'cielo';
        const tt = t * .045;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const nx = x / 26, ny = y / 26;
          let v = ruido(nx + tt * 3, ny + tt) * .5 + ruido(nx * 2 - tt * 4, ny * 2 + tt * 2) * .27 + ruido(nx * 4 + tt * 6, ny * 4 - tt * 3) * .15 + ruido(nx * 8 - tt * 8, ny * 8) * .08;
          v = Math.min(1, Math.max(0, (v - .3) * 1.7));
          const k = (y * w + x) * 4;
          if (tipo === 'cielo') { // cielo: degradado de arriba (base) hacia abajo (acento2) con nubes blancas
            const yy = y / h;
            for (let j = 0; j < 3; j++) { const cielo = b0[j] + (b2[j] - b0[j]) * yy; d[k + j] = cielo + (255 - cielo) * v * .92; }
          } else {
            const tinte = ruido(nx * .7 + 40 + tt * 2, ny * .7 + tt);
            for (let j = 0; j < 3; j++) {
              const nube = luz ? 255 : b0[j] + (255 - b0[j]) * .45;
              let col = b0[j] * (1 - v) + nube * v;
              col = col * (1 - tinte * .55) + b1[j] * tinte * .55;
              d[k + j] = col;
            }
          }
          d[k + 3] = 255;
        }
        c.getContext('2d').putImageData(img, 0, 0);
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.filter = 'blur(' + Math.round(W / 160) + 'px)';
        ctx.drawImage(c, -W * .03, -H * .03, W * 1.06, H * 1.06);
        ctx.filter = 'none';
      } else if (tipo === 'nieve') {
        pintarBase();
        ctx.fillStyle = '#fff';
        for (const p of parts) {
          p.y += ((.35 + p.z * 1.1) * s / 900) * m; p.x += (Math.sin(t * .6 + p.f) * .35 * p.z) * m;
          if (p.y > H + 5) { p.y = -5; p.x = r() * W; }
          ctx.globalAlpha = .25 + p.z * .6; ctx.beginPath(); ctx.arc(p.x, p.y, (1 + p.z * 3.2) * k1, 0, 6.28); ctx.fill();
        }
      } else if (tipo === 'estrellas') {
        pintarBase();
        for (const p of parts) {
          const b = .35 + .65 * Math.abs(Math.sin(t * p.v + p.f));
          ctx.globalAlpha = b * (.3 + p.z * .7); ctx.fillStyle = p.z > .93 ? hex(acento) : '#fff';
          ctx.beginPath(); ctx.arc(p.x, p.y, (.6 + p.z * 1.8) * k1, 0, 6.28); ctx.fill();
        }
        const ciclo = t % 7;
        if (ciclo < 1.1) { // estrella fugaz
          const k = ciclo / 1.1, x = W * (.15 + k * .5), y = H * (.12 + k * .25);
          const g = ctx.createLinearGradient(x - 160, y - 80, x, y); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.9)');
          ctx.globalAlpha = 1 - k; ctx.strokeStyle = g; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x - 160, y - 80); ctx.lineTo(x, y); ctx.stroke();
        }
      } else if (tipo === 'bokeh') {
        pintarBase();
        ctx.globalCompositeOperation = claro ? 'multiply' : 'lighter';
        for (const p of parts) {
          p.y -= (p.v * k1) * m; p.x += (Math.sin(t * .3 + p.f) * .3) * m;
          if (p.y < -p.rad) { p.y = H + p.rad; p.x = r() * W; }
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.rad);
          const c = p.oro ? acento : (claro ? acento2 : '#ffffff');
          g.addColorStop(0, hex(c, .16)); g.addColorStop(.7, hex(c, .08)); g.addColorStop(1, hex(c, 0));
          ctx.globalAlpha = .6 + .4 * Math.sin(t * .8 + p.f); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.rad, 0, 6.28); ctx.fill();
        }
      } else if (tipo === 'aurora') {
        pintarBase();
        ctx.globalCompositeOperation = 'lighter';
        parts.forEach((p, i) => {
          const x = W * (.5 + .38 * Math.sin(t * p.v + p.f)), y = H * (.45 + .3 * Math.cos(t * p.v * 1.3 + p.f * 2));
          const c = p.oro ? acento : (i === 1 ? acento2 : mezcla(acento2, '#6a5cff', .5));
          ctx.globalAlpha = 1; brillo(x, y, p.rad, c, .34);
        });
      } else if (tipo === 'ondas') {
        pintarBase();
        for (let i = 0; i < 5; i++) {
          ctx.globalAlpha = .1 + i * .045; ctx.fillStyle = i % 2 ? hex(acento) : (claro ? hex(acento2) : '#ffffff');
          ctx.beginPath(); ctx.moveTo(0, H);
          for (let x = 0; x <= W; x += 16) ctx.lineTo(x, H * (.55 + i * .08) + Math.sin(x / W * 6.28 * (1 + i * .3) + t * (.5 + i * .15)) * H * (.05 + i * .01));
          ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
        }
      } else if (tipo === 'gradiente') { // manchas de color grandes que se mueven despacio (mesh gradient)
        pintarBase(0);
        parts.forEach((p, i) => {
          const x = W * (.5 + .45 * Math.sin(t * p.v + p.f)), y = H * (.5 + .42 * Math.cos(t * p.v * 1.21 + p.f * 1.7));
          ctx.globalAlpha = 1; brillo(x, y, p.rad, p.c, i === 3 ? .5 : .78);
        });
      } else if (tipo === 'rayos') { // rayos de luz que bajan desde arriba
        pintarBase(.35);
        const ox = W * (.5 + .06 * Math.sin(t * .08)), oy = -H * .14;
        ctx.globalAlpha = 1; brillo(ox, oy, H * 1.15, acento, claro ? .35 : .42);
        const c = aux.c, g = c.getContext('2d'), cw = c.width, ch = c.height, sx = cw / W;
        g.clearRect(0, 0, cw, ch); g.globalCompositeOperation = 'lighter';
        for (const ry of aux.rayos) {
          const a = Math.PI / 2 + ry.a + Math.sin(t * .17 + ry.f) * .035, w = ry.w * (1 + .3 * Math.sin(t * .4 + ry.f)), L = ch * 2.4;
          const al = ry.al * (.65 + .35 * Math.sin(t * .5 + ry.f * 2));
          const gr = g.createLinearGradient(ox * sx, oy * sx, ox * sx + Math.cos(a) * L, oy * sx + Math.sin(a) * L);
          gr.addColorStop(0, hex(acento, al * 2.2)); gr.addColorStop(.55, hex(acento2, al)); gr.addColorStop(1, hex(acento2, 0));
          g.fillStyle = gr; g.beginPath(); g.moveTo(ox * sx, oy * sx);
          g.lineTo(ox * sx + Math.cos(a - w) * L, oy * sx + Math.sin(a - w) * L); g.lineTo(ox * sx + Math.cos(a + w) * L, oy * sx + Math.sin(a + w) * L); g.closePath(); g.fill();
        }
        ctx.globalCompositeOperation = claro ? 'source-over' : 'lighter'; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(c, 0, 0, W, H);
        ctx.fillStyle = claro ? hex(mezcla(acento, '#ffffff', .4)) : '#fff';
        for (const p of parts) { // polvo en la luz
          p.y += ((.08 + p.z * .2) * k1) * m; p.x += (Math.sin(t * .3 + p.f) * .2) * m; if (p.y > H) { p.y = 0; p.x = r() * W; }
          ctx.globalAlpha = (.15 + .5 * p.z) * (.5 + .5 * Math.sin(t + p.f)) * Math.max(0, 1 - p.y / H * 1.2);
          ctx.beginPath(); ctx.arc(p.x, p.y, (.8 + p.z * 2.2) * k1, 0, 6.28); ctx.fill();
        }
      } else if (tipo === 'destellos') { // brillos dorados que titilan
        pintarBase(.4);
        ctx.globalAlpha = 1; brillo(W * .5, H * .45, Math.max(W, H) * .6, acento, claro ? .25 : .16);
        ctx.globalCompositeOperation = claro ? 'source-over' : 'lighter';
        for (const p of parts) {
          p.y += (.06 * k1 * (1 + p.z)) * m; if (p.y > H + 10) { p.y = -10; p.x = r() * W; }
          const b = Math.pow(Math.max(0, Math.sin(t * p.v + p.f)), 5);
          const tam = (p.b ? 16 : 6 + p.z * 7) * k1 * (.4 + b);
          if (b > .02) estrella4(p.x, p.y, tam, p.z > .6 ? mezcla(acento, '#ffffff', .55) : acento, b * (p.b ? .95 : .7));
          ctx.globalAlpha = .18 + .35 * p.z; ctx.fillStyle = acento; ctx.beginPath(); ctx.arc(p.x, p.y, (.6 + p.z) * k1, 0, 6.28); ctx.fill();
        }
      } else if (tipo === 'polvo') { // partículas flotando y grano de película
        pintarBase(.5);
        ctx.globalAlpha = 1; brillo(W * .5, H * .4, Math.max(W, H) * .55, acento, claro ? .14 : .1);
        ctx.globalCompositeOperation = claro ? 'multiply' : 'lighter';
        for (const p of parts) {
          p.x += (p.vx * k1 + Math.sin(t * .2 + p.f) * .08) * m; p.y += (p.vy * k1) * m;
          if (p.x < -10) p.x = W + 10; if (p.x > W + 10) p.x = -10; if (p.y < -10) p.y = H + 10; if (p.y > H + 10) p.y = -10;
          const rad = (1 + p.z * 3.5) * k1;
          ctx.globalAlpha = (.12 + .45 * p.z) * (.6 + .4 * Math.sin(t * .7 + p.f));
          ctx.fillStyle = claro ? mezcla(acento, '#000000', .4) : mezcla(acento, '#ffffff', .5);
          ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, 6.28); ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = claro ? .55 : .8;
        ctx.fillStyle = aux.grano[Math.floor(t * 12) % 3]; ctx.fillRect(0, 0, W, H);
      } else if (tipo === 'vidriera') { // vitral con luz que pasa
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.globalAlpha = .82 + .1 * Math.sin(t * .3); ctx.drawImage(aux.c, 0, 0, W, H);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
        brillo(W * (.5 + .4 * Math.sin(t * .06)), H * (.3 + .1 * Math.cos(t * .09)), Math.max(W, H) * .45, '#fff4d6', .16);
        ctx.globalCompositeOperation = 'source-over';
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(0,0,0,.15)'); g.addColorStop(1, 'rgba(0,0,0,.6)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      } else if (tipo === 'constelacion') { // estrellas unidas con líneas finas y anillos
        pintarBase(.5);
        ctx.globalAlpha = 1; brillo(W * .5, H * .5, Math.max(W, H) * .55, acento, claro ? .18 : .12);
        const cx = W / 2, cy = H / 2;
        ctx.strokeStyle = hex(acento, claro ? .35 : .22); ctx.lineWidth = Math.max(1, 1.2 * k1);
        for (let i = 0; i < 3; i++) { ctx.setLineDash(i === 1 ? [4 * k1, 10 * k1] : []); ctx.lineDashOffset = t * 6 * (i % 2 ? 1 : -1); ctx.beginPath(); ctx.arc(cx, cy, s * (.28 + i * .13), 0, 6.28); ctx.stroke(); }
        ctx.setLineDash([]);
        const D = s * .2;
        for (const p of parts) { p.x += (p.vx * k1) * m; p.y += (p.vy * k1) * m; if (p.x < 0 || p.x > W) p.vx *= -1; if (p.y < 0 || p.y > H) p.vy *= -1; }
        for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
          const a = parts[i], b = parts[j], d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < D) { ctx.globalAlpha = (1 - d / D) * (claro ? .55 : .4); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
        }
        for (const p of parts) {
          const b = .5 + .5 * Math.sin(t * 1.3 + p.f);
          if (p.z > .86) estrella4(p.x, p.y, (8 + 10 * b) * k1, mezcla(acento, '#ffffff', claro ? 0 : .45), .55 + .45 * b);
          ctx.globalAlpha = .5 + .5 * b; ctx.fillStyle = claro ? acento : mezcla(acento, '#ffffff', .6);
          ctx.beginPath(); ctx.arc(p.x, p.y, (1.2 + p.z * 1.8) * k1, 0, 6.28); ctx.fill();
        }
      } else if (tipo === 'acuarela') { // manchas suaves de acuarela
        pintarBase(0);
        ctx.globalCompositeOperation = claro ? 'multiply' : 'screen';
        for (const p of parts) {
          const x = p.x + Math.sin(t * p.v + p.f) * W * .06, y = p.y + Math.cos(t * p.v * .8 + p.f) * H * .06;
          for (let capa = 0; capa < 3; capa++) {
            const R = p.rad * (1 - capa * .18);
            const g = ctx.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, hex(p.c, claro ? .32 : .3)); g.addColorStop(.75, hex(p.c, claro ? .16 : .12)); g.addColorStop(1, hex(p.c, 0));
            ctx.fillStyle = g; ctx.globalAlpha = 1; ctx.beginPath();
            p.pts.forEach((q, i) => {
              const a = i / p.pts.length * 6.283, rr = R * (q + .08 * Math.sin(t * .2 + i + capa));
              const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
              if (!i) ctx.moveTo(px, py); else { const a0 = (i - .5) / p.pts.length * 6.283; ctx.quadraticCurveTo(x + Math.cos(a0) * rr * 1.08, y + Math.sin(a0) * rr * 1.08, px, py); }
            });
            ctx.closePath(); ctx.fill();
          }
        }
      } else if (tipo === 'brasas') { // chispas que suben (fuego)
        pintarBase(.2);
        ctx.globalAlpha = 1; brillo(W * .5, H * 1.05, Math.max(W, H) * .75, acento, .45);
        ctx.globalCompositeOperation = 'lighter';
        for (const p of parts) {
          p.y -= (p.v * k1 * (1 + p.z)) * m; p.x += (Math.sin(t * 1.4 + p.f) * .6 * k1) * m;
          if (p.y < -10) { p.y = H + 10; p.x = r() * W; }
          const vida = Math.max(0, Math.min(1, p.y / H * 1.3));
          const fl = .6 + .4 * Math.sin(t * 9 + p.f * 5);
          brillo(p.x, p.y, (4 + p.z * 9) * k1, p.c ? acento : acento2, .75 * vida * fl);
        }
      } else if (tipo === 'led') { // pared de luces LED
        pintarBase(0);
        const { cols, paso, filas } = aux, tt = t * .35;
        for (let j = 0; j < filas; j++) for (let i = 0; i < cols; i++) {
          const v = ruido(i * .11 + tt, j * .11 - tt * .6), mez = ruido(i * .05 - tt * .3 + 50, j * .05 + 20);
          const b = Math.pow(Math.max(0, (v - .25) * 1.5), 1.6);
          ctx.globalAlpha = .07 + b * .9; ctx.fillStyle = mez > .5 ? acento : acento2;
          ctx.beginPath(); ctx.arc((i + .5) * paso, (j + .5) * paso, paso * .3, 0, 6.28); ctx.fill();
        }
      } else if (tipo === 'esferas') { // esferas colgando que se mecen, con luces detrás
        pintarBase(.45);
        ctx.globalCompositeOperation = claro ? 'multiply' : 'lighter';
        for (const b of aux.fondoLuz) { ctx.globalAlpha = .5 + .5 * Math.sin(t * .6 + b.f); brillo(b.x, b.y, b.rad, b.c, claro ? .18 : .14); }
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        for (const p of parts) {
          const ang = Math.sin(t * p.v + p.f) * .09, L = p.largo;
          const x = p.x + Math.sin(ang) * L, y = Math.cos(ang) * L, R = p.rad;
          ctx.strokeStyle = hex(mezcla(acento, '#ffffff', .4), .55); ctx.lineWidth = Math.max(1, 1.5 * k1);
          ctx.beginPath(); ctx.moveTo(p.x, 0); ctx.lineTo(x, y); ctx.stroke();
          ctx.fillStyle = mezcla(acento, '#fff3c4', .35); ctx.fillRect(x - R * .22, y - R * .08, R * .44, R * .24); // tapita
          const g = ctx.createRadialGradient(x - R * .35, y + R * .75, R * .08, x, y + R * 1.12, R * 1.08);
          g.addColorStop(0, mezcla(p.c, '#ffffff', .75)); g.addColorStop(.25, mezcla(p.c, '#ffffff', .15)); g.addColorStop(.8, p.c); g.addColorStop(1, mezcla(p.c, '#000000', .55));
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y + R * 1.12, R, 0, 6.28); ctx.fill();
          const bril = .35 + .35 * Math.sin(t * 1.7 + p.f);
          ctx.globalCompositeOperation = 'lighter'; brillo(x - R * .3, y + R * .75, R * .5, '#ffffff', bril * .6); ctx.globalCompositeOperation = 'source-over';
          ctx.strokeStyle = hex(mezcla(acento, '#ffffff', .5), .35); ctx.lineWidth = Math.max(1, R * .05);
          ctx.beginPath(); ctx.ellipse(x, y + R * 1.12, R * .98, R * .28, 0, 0, 6.28); ctx.stroke(); // franja
        }
      } else if (tipo === 'luces') { // hilos de focos de colores que titilan
        pintarBase(.5);
        ctx.globalCompositeOperation = 'lighter';
        for (const b of parts) { ctx.globalAlpha = .45 + .4 * Math.sin(t * .5 + b.f); brillo(b.x, b.y, b.rad, b.c, .12); }
        ctx.globalAlpha = 1;
        for (const h of aux.hilos) {
          const yb = h.y * H, cb = h.comba * H, punto = u => [u * W, yb + Math.sin(u * Math.PI) * cb + Math.sin(t * .6 + u * 3) * 4 * k1];
          ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = 'rgba(20,24,20,.85)'; ctx.lineWidth = 3 * k1;
          ctx.beginPath(); for (let u = 0; u <= 1.001; u += .02) { const [x, y] = punto(u); u ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
          for (const f of h.focos) {
            const [x, y] = punto(f.u), on = .55 + .45 * Math.sin(t * f.v + f.f);
            ctx.globalCompositeOperation = 'lighter'; brillo(x, y + 12 * k1, 46 * k1, f.c, .55 * on);
            ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = mezcla(f.c, '#ffffff', .35 * on);
            ctx.beginPath(); ctx.ellipse(x, y + 12 * k1, 7 * k1, 11 * k1, 0, 0, 6.28); ctx.fill();
            ctx.fillStyle = '#2a2f2a'; ctx.fillRect(x - 4 * k1, y, 8 * k1, 6 * k1);
          }
        }
      } else if (tipo === 'arboles') { // árboles hechos de luces que giran
        pintarBase(.4);
        ctx.fillStyle = '#fff';
        for (const p of parts) { p.y += ((.3 + p.z) * .5 * k1) * m; p.x += (Math.sin(t * .5 + p.f) * .3) * m; if (p.y > H) { p.y = -4; p.x = r() * W; } ctx.globalAlpha = .2 + p.z * .5; ctx.beginPath(); ctx.arc(p.x, p.y, (.8 + p.z * 2) * k1, 0, 6.28); ctx.fill(); }
        ctx.globalCompositeOperation = 'lighter';
        for (const a of aux.arboles) {
          const base = H * .98;
          for (const q of a.puntos) {
            const ang = q.s * 26 + t * .7, ancho = (1 - q.s) * a.h * .36, z = Math.sin(ang);
            const x = a.x + Math.cos(ang) * ancho, y = base - q.s * a.h;
            const b = (.45 + .55 * Math.max(0, Math.sin(t * 2.2 + q.f))) * (.45 + .55 * (z + 1) / 2);
            brillo(x, y, (7 + 9 * (z + 1) / 2) * k1, q.c, .95 * b);
          }
          estrella4(a.x, base - a.h - 14 * k1, (16 + 5 * Math.sin(t * 2)) * k1, mezcla(acento, '#ffffff', .5), .95);
          ctx.globalAlpha = 1; brillo(a.x, base - a.h - 14 * k1, 60 * k1, acento, .35);
        }
      } else if (tipo === 'copos') { // copos de nieve grandes que giran
        pintarBase(.5);
        ctx.globalAlpha = 1; brillo(W * .5, H * .35, Math.max(W, H) * .6, acento, claro ? .2 : .14);
        ctx.fillStyle = '#fff';
        for (const p of aux.nieve) { p.y += ((.3 + p.z) * .6 * k1) * m; p.x += (Math.sin(t * .6 + p.f) * .3) * m; if (p.y > H) { p.y = -4; p.x = r() * W; } ctx.globalAlpha = .25 + p.z * .5; ctx.beginPath(); ctx.arc(p.x, p.y, (.8 + p.z * 1.8) * k1, 0, 6.28); ctx.fill(); }
        for (const p of parts) {
          p.y += ((.15 + p.z * .5) * k1) * m; p.x += (Math.sin(t * .3 + p.f) * .25) * m; p.giro += (p.vg * .02) * m;
          const tam = (14 + p.z * 46) * k1;
          if (p.y > H + tam) { p.y = -tam; p.x = r() * W; }
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.giro); ctx.globalAlpha = (.25 + p.z * .6) * (claro ? .9 : .8);
          ctx.drawImage(aux.copo, -tam / 2, -tam / 2, tam, tam); ctx.restore();
        }
      } else if (tipo === 'cintas') { // cintas de luz que ondulan
        pintarBase(.45);
        ctx.globalCompositeOperation = claro ? 'multiply' : 'lighter';
        for (const c of parts) {
          for (let capa = 0; capa < 3; capa++) {
            ctx.beginPath();
            const yc = u => H * (c.y + c.amp * Math.sin(u * 6.28 * c.frec + t * c.v + c.f + capa * .25)), g = u => H * c.grosor * (.5 + .5 * Math.sin(u * 9 + t * .4 + c.f)) * (1 - capa * .25);
            for (let u = 0; u <= 1.001; u += .01) { const x = u * W, y = yc(u) - g(u); u ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
            for (let u = 1; u >= -.001; u -= .01) ctx.lineTo(u * W, yc(u) + g(u));
            ctx.closePath();
            const gr = ctx.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, hex(c.c, 0)); gr.addColorStop(.3, hex(c.c, .3)); gr.addColorStop(.7, hex(mezcla(c.c, '#ffffff', .3), .32)); gr.addColorStop(1, hex(c.c, 0));
            ctx.fillStyle = gr; ctx.globalAlpha = 1; ctx.fill();
          }
        }
        for (const p of aux.chispas) { const b = Math.pow(Math.max(0, Math.sin(t * p.v + p.f)), 6); if (b > .03) estrella4(p.x, p.y, (4 + p.z * 9) * k1 * (.5 + b), mezcla(acento, '#ffffff', .5), b * .9); }
      } else if (tipo === 'geometrico') { // figuras de línea que giran (estilo navidad geométrica)
        pintarBase(.4);
        ctx.globalAlpha = 1; brillo(W * .5, H * .5, Math.max(W, H) * .55, acento, claro ? .16 : .1);
        ctx.lineWidth = Math.max(1, 1.6 * k1);
        for (const p of parts) {
          p.x += (p.vx * k1) * m; p.y += (p.vy * k1) * m; p.giro += (p.vg * .01) * m;
          if (p.x < -p.rad) p.x = W + p.rad; if (p.x > W + p.rad) p.x = -p.rad; if (p.y < -p.rad) p.y = H + p.rad; if (p.y > H + p.rad) p.y = -p.rad;
          for (let anillo = 0; anillo < 2; anillo++) {
            const R = p.rad * (1 - anillo * .35);
            ctx.strokeStyle = hex(p.c, (claro ? .45 : .32) * (1 - anillo * .3));
            ctx.beginPath();
            for (let i = 0; i <= p.lados; i++) { const a = p.giro * (anillo ? -1 : 1) + i / p.lados * 6.283; const x = p.x + Math.cos(a) * R, y = p.y + Math.sin(a) * R; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
            ctx.stroke();
          }
        }
        for (const p of aux.chispas) { const b = .5 + .5 * Math.sin(t * p.v + p.f); ctx.globalAlpha = b * .7; ctx.fillStyle = acento; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(.785); const q = (2 + p.z * 4) * k1; ctx.fillRect(-q / 2, -q / 2, q, q); ctx.restore(); }
      } else if (tipo === 'fuegos') { // fuegos artificiales (fin de año)
        const paso = (dt) => {
          aux.ultimo += dt;
          if (aux.ultimo > aux.prox) {
            aux.ultimo = 0; aux.prox = .35 + r() * .8;
            const cx = W * (.15 + r() * .7), cy = H * (.12 + r() * .4), c = aux.pal[Math.floor(r() * aux.pal.length)], c2 = aux.pal[Math.floor(r() * aux.pal.length)];
            const n = 70 + Math.floor(r() * 40), vel = (2.2 + r() * 1.8) * k1 * 1.6;
            aux.rafagas.push(...Array.from({ length: n }, (_, i) => { const a = i / n * 6.283 + r() * .1, v = vel * (.75 + r() * .35); return { x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: 1, c: r() < .7 ? c : c2 }; }));
          }
          for (const q of aux.rafagas) { q.vx *= .985 ** m; q.vy = q.vy * .985 ** m + .035 * k1 * m; q.x += (q.vx) * m; q.y += (q.vy) * m; q.vida -= (.0105) * m; }
          aux.rafagas = aux.rafagas.filter(q => q.vida > 0);
        };
        const dibujar = () => {
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = .22; ctx.fillStyle = base; ctx.fillRect(0, 0, W, H); // estela
          ctx.globalCompositeOperation = 'lighter';
          for (const q of aux.rafagas) { ctx.globalAlpha = Math.min(1, q.vida * 1.3) * (.6 + .4 * Math.sin(q.vida * 40)); ctx.fillStyle = q.c; ctx.beginPath(); ctx.arc(q.x, q.y, 2.2 * k1, 0, 6.28); ctx.fill(); }
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = .5;
          const g = ctx.createLinearGradient(0, H * .7, 0, H); g.addColorStop(0, hex(base, 0)); g.addColorStop(1, hex(mezcla(base, acento, .25), .9)); ctx.fillStyle = g; ctx.fillRect(0, H * .7, W, H * .3);
        };
        if (!aux.iniciado) { aux.iniciado = true; ctx.globalAlpha = 1; ctx.fillStyle = base; ctx.fillRect(0, 0, W, H); if (opciones.unCuadro) for (let i = 0; i < 150; i++) { paso(1 / 60 * 3); if (i > 130) dibujar(); } } // miniatura: solo se dibujan los últimos pasos (la estela)
        const ahoraS = t; paso(Math.min(.05, ahoraS - (aux.tPrev || ahoraS))); aux.tPrev = ahoraS; dibujar();
      } else if (tipo === 'confeti') { // confeti que cae girando
        pintarBase(.35);
        ctx.globalAlpha = 1; brillo(W * .5, H * .3, Math.max(W, H) * .6, acento, claro ? .18 : .14);
        for (const p of parts) {
          p.y += ((.6 + p.z * 1.4) * k1) * m; p.x += (Math.sin(t * 1.2 + p.f) * .8 * k1) * m; p.giro += (p.vg) * m;
          if (p.y > H + 20) { p.y = -20; p.x = r() * W; }
          const w = (6 + p.z * 9) * k1, h = (10 + p.z * 12) * k1, flip = Math.cos(t * 3 + p.f);
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.giro); ctx.scale(flip, 1); ctx.globalAlpha = .55 + p.z * .45;
          ctx.fillStyle = Math.abs(flip) < .3 ? mezcla(p.c, '#ffffff', .4) : p.c;
          if (p.forma) { ctx.beginPath(); ctx.arc(0, 0, w * .55, 0, 6.28); ctx.fill(); } else ctx.fillRect(-w / 2, -h / 2, w, h);
          ctx.restore();
        }
      } else if (tipo === 'velas') { // velas encendidas a los lados con luz cálida
        pintarBase(.5);
        ctx.globalCompositeOperation = 'lighter';
        for (const b of parts) { ctx.globalAlpha = .5 + .3 * Math.sin(t * .4 + b.f); brillo(b.x, b.y, b.rad, acento, .1); }
        ctx.globalAlpha = 1;
        for (const v of aux.velas) {
          const fl = .85 + .15 * Math.sin(t * 11 + v.f) * Math.sin(t * 7.3 + v.f * 2), y0 = H - v.h, ox = Math.sin(t * 3 + v.f) * v.w * .08;
          ctx.globalCompositeOperation = 'lighter'; brillo(v.x, y0 - v.w * 1.1, v.w * 7 * fl, acento, .28 * fl);
          ctx.globalCompositeOperation = 'source-over';
          const g = ctx.createLinearGradient(v.x - v.w / 2, 0, v.x + v.w / 2, 0); g.addColorStop(0, mezcla(acento2, '#000000', .35)); g.addColorStop(.4, acento2); g.addColorStop(1, mezcla(acento2, '#000000', .5));
          ctx.fillStyle = g; ctx.fillRect(v.x - v.w / 2, y0, v.w, v.h);
          ctx.fillStyle = hex(acento, .35); ctx.fillRect(v.x - v.w / 2, y0, v.w, v.w * .15);
          ctx.globalCompositeOperation = 'lighter';
          const fh = v.w * 1.3 * fl, fx = v.x + ox, fy = y0 - v.w * .15;
          const gf = ctx.createRadialGradient(fx, fy - fh * .35, 0, fx, fy - fh * .35, fh * .8); gf.addColorStop(0, 'rgba(255,255,230,1)'); gf.addColorStop(.35, hex(acento, .95)); gf.addColorStop(1, hex(acento, 0));
          ctx.fillStyle = gf; ctx.beginPath(); ctx.moveTo(fx, fy - fh * 1.25); ctx.quadraticCurveTo(fx + fh * .38, fy - fh * .2, fx, fy); ctx.quadraticCurveTo(fx - fh * .38, fy - fh * .2, fx, fy - fh * 1.25); ctx.fill();
        }
      } else if (tipo === 'neon') { // figuras navideñas de neón que parpadean
        pintarBase(.3);
        const dibujaFig = (p) => {
          const a = p.tam; ctx.beginPath();
          if (p.fig === 'arbol') { ctx.moveTo(0, -a); ctx.lineTo(a * .55, -a * .2); ctx.lineTo(a * .3, -a * .2); ctx.lineTo(a * .75, a * .55); ctx.lineTo(-a * .75, a * .55); ctx.lineTo(-a * .3, -a * .2); ctx.lineTo(-a * .55, -a * .2); ctx.closePath(); ctx.moveTo(-a * .12, a * .55); ctx.lineTo(-a * .12, a * .8); ctx.lineTo(a * .12, a * .8); ctx.lineTo(a * .12, a * .55); }
          else if (p.fig === 'estrella') for (let i = 0; i <= 10; i++) { const ang = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? a * .42 : a; i ? ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr) : ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr); }
          else if (p.fig === 'regalo') { ctx.rect(-a * .7, -a * .3, a * 1.4, a); ctx.moveTo(0, -a * .3); ctx.lineTo(0, a * .7); ctx.moveTo(0, -a * .3); ctx.quadraticCurveTo(-a * .6, -a * .9, -a * .1, -a * .3); ctx.moveTo(0, -a * .3); ctx.quadraticCurveTo(a * .6, -a * .9, a * .1, -a * .3); }
          else if (p.fig === 'campana') { ctx.moveTo(-a * .7, a * .5); ctx.quadraticCurveTo(-a * .5, a * .3, -a * .45, -a * .2); ctx.quadraticCurveTo(-a * .4, -a * .8, 0, -a * .8); ctx.quadraticCurveTo(a * .4, -a * .8, a * .45, -a * .2); ctx.quadraticCurveTo(a * .5, a * .3, a * .7, a * .5); ctx.closePath(); ctx.moveTo(a * .12, a * .6); ctx.arc(0, a * .6, a * .12, 0, 6.28); }
          else { ctx.arc(0, a * .1, a * .7, 0, 6.28); ctx.moveTo(-a * .15, -a * .6); ctx.lineTo(-a * .15, -a * .78); ctx.lineTo(a * .15, -a * .78); ctx.lineTo(a * .15, -a * .6); }
        };
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        for (const p of parts) {
          const parp = (Math.sin(t * 9 + p.f * 7) > .93) ? .35 : 1, on = parp * (.82 + .18 * Math.sin(t * 2 + p.f));
          ctx.save(); ctx.translate(p.x, p.y + Math.sin(t * .6 + p.f) * 6 * k1); ctx.rotate(p.giro + Math.sin(t * .3 + p.f) * .05);
          ctx.globalCompositeOperation = 'lighter';
          for (const [w, al] of [[16, .08], [9, .16], [4.5, .45]]) { ctx.strokeStyle = hex(p.c, al * on); ctx.lineWidth = w * k1; dibujaFig(p); ctx.stroke(); }
          ctx.strokeStyle = hex(mezcla(p.c, '#ffffff', .7), .95 * on); ctx.lineWidth = 1.8 * k1; dibujaFig(p); ctx.stroke();
          ctx.restore();
        }
      } else if (tipo === 'lluvia') { // lluvia de estrellas fugaces
        pintarBase(.5);
        ctx.globalAlpha = 1; brillo(W * .5, H * 1.1, Math.max(W, H) * .7, acento, claro ? .2 : .16);
        for (const p of parts) { const b = .3 + .7 * Math.abs(Math.sin(t * p.v + p.f)); ctx.globalAlpha = b * (.25 + p.z * .6); ctx.fillStyle = p.z > .9 ? acento : '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, (.5 + p.z * 1.6) * k1, 0, 6.28); ctx.fill(); }
        ctx.globalCompositeOperation = 'lighter';
        for (const q of aux.fugaces) {
          q.x -= (q.v * 4 * k1) * m; q.y += (q.v * 4 * k1 * .55) * m;
          if (q.y > H * 1.1 || q.x < -W * .2) { q.x = W * (.3 + r()); q.y = -r() * H * .4; }
          const L = q.largo * W, g = ctx.createLinearGradient(q.x, q.y, q.x + L, q.y - L * .55); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.2, hex(acento, .6)); g.addColorStop(1, hex(acento, 0));
          ctx.globalAlpha = 1; ctx.strokeStyle = g; ctx.lineWidth = 2.2 * k1; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x + L, q.y - L * .55); ctx.stroke();
          brillo(q.x, q.y, 10 * k1, '#ffffff', .8);
        }
      } else if (tipo === 'montanas') { // montañas en capas con el sol saliendo y neblina
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        const cielo = ctx.createLinearGradient(0, 0, 0, H); cielo.addColorStop(0, mezcla(base, '#000000', .2)); cielo.addColorStop(.55, mezcla(base, acento, .55)); cielo.addColorStop(.75, acento2); ctx.fillStyle = cielo; ctx.fillRect(0, 0, W, H);
        const sy = H * (.62 - .03 * Math.sin(t * .05));
        ctx.globalCompositeOperation = 'lighter'; brillo(W * .5, sy, H * .9, acento, .5); brillo(W * .5, sy, H * .12, '#fff6e0', .9);
        ctx.globalCompositeOperation = 'source-over';
        aux.capas.forEach((c, i) => {
          ctx.fillStyle = c.c; ctx.beginPath(); ctx.moveTo(0, H);
          const n = c.pts.length - 1;
          for (let j = 0; j <= n; j++) { const x = j / n * W, y = H * (c.y - c.amp * c.pts[j]); j ? ctx.lineTo(x, y) : ctx.lineTo(0, y); }
          ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
          for (const m of parts) if (Math.abs(m.y - c.y) < .05) { // neblina entre capas
            const x = ((m.f + t * m.v) % 1.6 - .3) * W;
            const g = ctx.createRadialGradient(x, H * m.y, 0, x, H * m.y, W * m.ancho * .5); g.addColorStop(0, hex('#ffffff', .16)); g.addColorStop(1, hex('#ffffff', 0));
            ctx.fillStyle = g; ctx.fillRect(x - W * m.ancho * .5, H * m.y - W * m.ancho * .5, W * m.ancho, W * m.ancho);
          }
        });
      } else if (tipo === 'reflejos') { // reflejos y destellos de lente (light leaks)
        pintarBase(.5);
        ctx.globalCompositeOperation = 'lighter';
        parts.forEach((p, i) => {
          const x = W * (.5 + .7 * Math.sin(t * p.v + p.f)), y = H * (.5 + .55 * Math.cos(t * p.v * .8 + p.f * 1.3));
          ctx.globalAlpha = 1; brillo(x, y, p.rad, p.c, .3);
          if (i === 0) { // destello de lente: puntos en línea con el centro
            for (let j = 1; j <= 4; j++) { const k2 = j * .28; brillo(x + (W / 2 - x) * k2 * 2, y + (H / 2 - y) * k2 * 2, s * .02 * (j % 2 ? 2 : 1), j % 2 ? acento2 : acento, .22); }
            ctx.globalAlpha = .25; ctx.strokeStyle = hex(mezcla(p.c, '#ffffff', .5), .5); ctx.lineWidth = 2 * k1; ctx.beginPath(); ctx.moveTo(x - W * .4, y); ctx.lineTo(x + W * .4, y); ctx.stroke();
          }
        });
      } else if (tipo === 'humo') { // humo gris que se mueve despacio (como en los videos de letras neón)
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        ctx.fillStyle = base; ctx.fillRect(0, 0, W, H);
        for (const p of parts) {
          p.x += (p.vx * k1) * m; p.y += (p.vy * k1) * m;
          if (p.x < -p.R) p.x = W + p.R; if (p.x > W + p.R) p.x = -p.R; if (p.y < -p.R) p.y = H + p.R; if (p.y > H + p.R) p.y = -p.R;
          const a = p.a * (.7 + .3 * Math.sin(t * .3 + p.f));
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.R);
          const c = p.claro ? mezcla(base, '#ffffff', .6) : mezcla(base, '#000000', .7);
          g.addColorStop(0, hex(c, a * 2.2)); g.addColorStop(.5, hex(c, a)); g.addColorStop(1, hex(c, 0));
          ctx.fillStyle = g; ctx.fillRect(p.x - p.R, p.y - p.R, p.R * 2, p.R * 2);
        }
        const v = ctx.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, Math.max(W, H) * .75);
        v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
      } else if (tipo === 'remolino') { // remolino de pintura que gira (como un video de letras moderno)
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        ctx.fillStyle = mezcla(base, acento, .35); ctx.fillRect(0, 0, W, H);
        const cx = W / 2 + Math.sin(t * .2) * W * .03, cy = H / 2 + Math.cos(t * .17) * H * .03, Rm = Math.hypot(W, H) * .62;
        ctx.save(); if ('filter' in ctx) ctx.filter = `blur(${Math.round(16 * k1)}px)`;
        parts.forEach((p, i) => {
          const rr = Rm * (1 - i / parts.length) + 4;
          ctx.beginPath();
          for (let a = 0; a <= 6.3; a += .12) {
            const w = rr * (1 + .08 * Math.sin(a * 3 + t * .6 + p.f) + .05 * Math.sin(a * 5 - t * .4));
            const ang = a + t * (.18 + i * .012) + Math.sin(t * .3 + i) * .4;
            const x = cx + Math.cos(ang) * w, y = cy + Math.sin(ang) * w * .8;
            a === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
          }
          ctx.closePath(); ctx.fillStyle = hex(p.c, .9); ctx.fill();
        });
        ctx.restore();
        const v = ctx.createRadialGradient(cx, cy, 0, cx, cy, Rm);
        v.addColorStop(0, 'rgba(255,240,210,.35)'); v.addColorStop(.35, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(20,6,0,.6)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
      } else if (tipo === 'diagonal') { // fondo oscuro con una franja de color inclinada que respira
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        ctx.fillStyle = mezcla(base, '#000000', .3); ctx.fillRect(0, 0, W, H);
        const o = Math.sin(t * .25) * H * .05, o2 = Math.cos(t * .21) * H * .06;
        const g = ctx.createLinearGradient(0, H * .3, W, H);
        const cb = acento2 || acento; g.addColorStop(0, mezcla(cb, '#ffb347', .35)); g.addColorStop(.55, cb); g.addColorStop(1, mezcla(cb, '#000000', .35));
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, H * .58 + o); ctx.lineTo(W, H * .22 + o2); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = .18; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3 * k1;
        for (let j = 1; j < 6; j++) { ctx.beginPath(); const d = j * H * .09; ctx.moveTo(0, H * .58 + o + d); ctx.bezierCurveTo(W * .3, H * .5 + d + Math.sin(t * .5 + j) * 30 * k1, W * .7, H * .35 + d, W, H * .22 + o2 + d); ctx.stroke(); }
        ctx.globalAlpha = 1;
      } else if (tipo === 'prisma') { // haces de luz que barren la pantalla en diagonal
        pintarBase(.6);
        ctx.globalCompositeOperation = 'lighter';
        for (const p of parts) {
          const cx = W * (.5 + .65 * Math.sin(t * p.v + p.f)), a = p.ang + Math.sin(t * p.v * .7 + p.f) * .12, w2 = W * p.ancho;
          ctx.save(); ctx.translate(cx, H / 2); ctx.rotate(a);
          const g = ctx.createLinearGradient(-w2, 0, w2, 0);
          g.addColorStop(0, hex(p.c, 0)); g.addColorStop(.5, hex(p.c, .22 + .1 * Math.sin(t * .9 + p.f))); g.addColorStop(1, hex(p.c, 0));
          ctx.fillStyle = g; ctx.fillRect(-w2, -H, w2 * 2, H * 2); ctx.restore();
        }
      } else if (tipo === 'cuadricula') { // piso de cuadrícula que avanza hacia ti, con el horizonte brillando
        pintarBase(0);
        const hy = H * .58, g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, hex(mezcla(base, '#000000', .35), 1)); g.addColorStop(hy / H, hex(mezcla(base, acento, .35), 1)); g.addColorStop(1, hex(mezcla(base, '#000000', .55), 1));
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'lighter';
        brillo(W / 2, hy, W * .45, acento, .35);
        ctx.strokeStyle = hex(acento2 || acento, .55); ctx.lineWidth = 1.6 * k1;
        for (let i = -14; i <= 14; i++) { ctx.globalAlpha = .55 - Math.abs(i) * .025; ctx.beginPath(); ctx.moveTo(W / 2 + i * W * .02, hy); ctx.lineTo(W / 2 + i * W * .22, H); ctx.stroke(); }
        const avance = (t * .35) % 1;
        for (let j = 0; j < 14; j++) { const z = (j + avance) / 14, y = hy + (H - hy) * z * z; ctx.globalAlpha = .15 + z * .6; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
        ctx.globalAlpha = .9; ctx.strokeStyle = hex(mezcla(acento, '#ffffff', .4), .9); ctx.lineWidth = 2.5 * k1; ctx.beginPath(); ctx.moveTo(0, hy); ctx.lineTo(W, hy); ctx.stroke();
      } else if (tipo === 'ascender') { // luces suaves que suben, con estela
        pintarBase(.55);
        ctx.globalCompositeOperation = 'lighter';
        for (const p of parts) {
          p.y -= (.35 + p.z * 1.3) * p.v * k1; p.x += Math.sin(t * .8 + p.f) * .25 * k1;
          if (p.y < -40) { p.y = H + 40; p.x = r() * W; }
          const R = (1.5 + p.z * 4) * k1, alfa = (.35 + .45 * p.z) * (.6 + .4 * Math.sin(t * 2 + p.f));
          const g = ctx.createLinearGradient(p.x, p.y, p.x, p.y + R * 9);
          g.addColorStop(0, hex(p.z > .5 ? acento : acento2 || acento, alfa * .5)); g.addColorStop(1, hex(acento, 0));
          ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(p.x - R * .35, p.y, R * .7, R * 9);
          brillo(p.x, p.y, R * 7, p.z > .5 ? acento : (acento2 || acento), alfa * .55);
        }
      } else if (tipo === 'burbujas') { // burbujas que suben, como en una copa
        pintarBase(0);
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, hex(base, 1)); g.addColorStop(1, hex(mezcla(base, acento, .45), 1)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'lighter';
        for (const p of parts) {
          p.y -= (.5 + p.z * 1.6) * p.v * k1 * (1 + (1 - p.y / H) * .6); p.x += Math.sin(t * 2 + p.f) * .5 * k1;
          if (p.y < -10) { p.y = H + 10; p.x = r() * W; }
          const R = (2 + p.z * 7) * k1;
          ctx.globalAlpha = .35 + p.z * .45; ctx.strokeStyle = mezcla(acento2, '#ffffff', .5); ctx.lineWidth = Math.max(1, R * .18);
          ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, 6.28); ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x - R * .35, p.y - R * .35, R * .25, 0, 6.28); ctx.fill();
        }
      } else pintarBase();
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      if (!opciones.unCuadro) requestAnimationFrame(cuadro);
    }
    if (opciones.unCuadro) cuadro(performance.now()); else requestAnimationFrame(cuadro);
    return () => { vivo = false; };
  }

  // ---------------------------------------------------------------- decoración del tema (encima del fondo)
  // deco: { vineta: 0..1, grano: 0..1, degradado: 'abajo'|'arriba'|'', marco: 'fino'|'doble'|'esquinas'|'', color }
  const GRANO_SVG = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 1.2 -.1'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";
  function decoracion(deco, colores = {}, W = 1920, H = 1080) {
    const d = document.createElement('div');
    Object.assign(d.style, { position: 'absolute', inset: 0, pointerEvents: 'none' });
    if (!deco) return d;
    const k = Math.min(W, H) / 1080, color = deco.color || colores.acento || '#d6b26a';
    const capa = estilo => { const c = document.createElement('div'); Object.assign(c.style, { position: 'absolute', inset: 0 }, estilo); d.appendChild(c); return c; };
    if (deco.degradado === 'abajo') capa({ background: 'linear-gradient(to top, rgba(0,0,0,.78), rgba(0,0,0,.35) 32%, transparent 58%)' });
    if (deco.degradado === 'arriba') capa({ background: 'linear-gradient(to bottom, rgba(0,0,0,.7), transparent 50%)' });
    if (deco.vineta) capa({ background: `radial-gradient(ellipse at center, transparent ${Math.round(62 - deco.vineta * 22)}%, rgba(0,0,0,${(.35 + deco.vineta * .5).toFixed(2)}) 100%)` });
    if (deco.grano) capa({ backgroundImage: GRANO_SVG, backgroundSize: `${Math.round(240 * k)}px`, opacity: deco.grano, mixBlendMode: 'overlay' });
    if (deco.cruz) {   // cruz de neón (arriba al centro), parpadea de vez en cuando
      const cc = deco.cruz === true ? '#ff3d7f' : deco.cruz, hgt = Math.round(H * .3);
      const c = capa({ display: 'flex', justifyContent: 'center', alignItems: 'flex-start', paddingTop: Math.round(H * .035) + 'px' });
      c.innerHTML = `<svg viewBox="0 0 60 100" style="height:${hgt}px;overflow:visible;animation:jc-cruz 7s infinite;filter:drop-shadow(0 0 ${4 * k}px ${cc}) drop-shadow(0 0 ${18 * k}px ${cc})" aria-hidden="true"><path d="M26 4h8v24h22v8H34v60h-8V36H4v-8h22z" fill="none" stroke="${cc}" stroke-width="2.2" stroke-linejoin="round"/><path d="M26 4h8v24h22v8H34v60h-8V36H4v-8h22z" fill="none" stroke="#fff" stroke-width=".8" stroke-linejoin="round" opacity=".85"/></svg>`;
    }
    const m = Math.round(46 * k), g = Math.max(1, Math.round(2 * k));
    if (deco.marco === 'fino' || deco.marco === 'doble') {
      capa({ inset: m + 'px', border: `${g}px solid ${hex(color, .8)}` });
      if (deco.marco === 'doble') capa({ inset: (m + 12 * k) + 'px', border: `${Math.max(1, g / 2)}px solid ${hex(color, .5)}` });
    } else if (deco.marco === 'esquinas') {
      const L = Math.round(110 * k);
      for (const [v, h] of [['top', 'left'], ['top', 'right'], ['bottom', 'left'], ['bottom', 'right']]) {
        const c = document.createElement('div');
        Object.assign(c.style, { position: 'absolute', width: L + 'px', height: L + 'px', [v]: m + 'px', [h]: m + 'px', [`border-${v}`]: `${g}px solid ${hex(color, .85)}`, [`border-${h}`]: `${g}px solid ${hex(color, .85)}` });
        const rombo = document.createElement('div');
        Object.assign(rombo.style, { position: 'absolute', width: 9 * k + 'px', height: 9 * k + 'px', background: hex(color, .9), transform: 'rotate(45deg)', [v]: (-5 * k - g / 2) + 'px', [h]: (-5 * k - g / 2) + 'px' });
        c.appendChild(rombo); d.appendChild(c);
      }
    }
    return d;
  }
  // Adorno entre el texto y la cita: línea, rombo o estrella
  function adorno(tipo, color) {
    const a = document.createElement('div'); a.className = 'jc-adorno';
    a.style.cssText = `display:flex;align-items:center;justify-content:center;gap:.35em;margin:.5em auto .15em;color:${color};width:100%;`;
    const linea = () => { const l = document.createElement('span'); l.style.cssText = `display:block;height:2px;width:2.6em;background:currentColor;opacity:.7`; return l; };
    const rombo = (g = .32) => { const r = document.createElement('span'); r.style.cssText = `display:block;width:${g}em;height:${g}em;background:currentColor;transform:rotate(45deg)`; return r; };
    if (tipo === 'linea') a.append(Object.assign(linea(), { style: 'display:block;height:2px;width:4em;background:currentColor;opacity:.75' }));
    else if (tipo === 'rombo') a.append(linea(), rombo(), linea());
    else if (tipo === 'puntos') a.append(rombo(.18), rombo(.18), rombo(.18));
    else { // estrella
      const e = document.createElement('span');
      e.innerHTML = '<svg viewBox="0 0 20 20" width="1em" height="1em" style="display:block"><path d="M10 0Q10.6 9.4 20 10Q10.6 10.6 10 20Q9.4 10.6 0 10Q9.4 9.4 10 0Z" fill="currentColor"/></svg>';
      a.append(linea(), e, linea());
    }
    return a;
  }

  // ---------------------------------------------------------------- diapositivas diseñadas (capas)
  // pagina = { fondo:{tipo:'tema'|'color'|'medio'|'anim', valor, medioTipo}, elementos:[...] }  (posiciones en % del lienzo 1920×1080)
  function elementoDOM(e, opts = {}) {
    asegurarCSS();
    const d = document.createElement('div');
    d.className = 'jc-el'; d.dataset.id = e.id;
    Object.assign(d.style, { position: 'absolute', left: e.x + '%', top: e.y + '%', width: e.w + '%', height: e.h + '%', transform: e.rot ? `rotate(${e.rot}deg)` : '',
      opacity: e.opacidad == null ? 1 : e.opacidad, display: e.visible === false ? 'none' : '', boxSizing: 'border-box' });
    const k = opts.escala || 1; // tamaño de letra: px en un lienzo de 1920 de ancho
    if (e.tipo === 'texto') {
      const est = { fuente: e.fuente, fuenteAcento: e.fuenteAcento, color: e.color, efecto: e.efecto || 'ninguno', acento: e.acento || '#d6b26a', alineacion: e.alineacion, mayusculas: e.mayusculas, resaltar: 'marcadas', animacion: e.animacion || 'ninguna' };
      const caja = cajaTexto({ texto: e.texto }, est);
      caja.style.width = '100%'; caja.style.height = '100%'; caja.style.overflow = 'visible';
      caja.style.justifyContent = e.vertical === 'arriba' ? 'flex-start' : e.vertical === 'abajo' ? 'flex-end' : 'center';
      const t = caja.querySelector('.jc-t');
      t.style.fontSize = (e.tamano || 80) * k + 'px'; t.style.fontWeight = e.peso || 700; t.style.lineHeight = e.interlineado || 1.15;
      if (e.espaciado) t.style.letterSpacing = e.espaciado + 'em';
      if (e.fondoCaja) { t.style.background = e.fondoCaja; t.style.padding = '.2em .5em'; t.style.borderRadius = '.25em'; }
      d.appendChild(caja);
      if (opts.animar && e.animacion && e.animacion !== 'ninguna') animar(t, e.animacion, e.velocidad || 'normal', e.retraso || 0);
    } else {
      if (e.tipo === 'imagen' && e.src) {
        const esVid = /\.(mp4|webm|mov|m4v)(\?|$)/i.test(e.src);
        const m = document.createElement(esVid ? 'video' : 'img');
        m.src = e.src; if (esVid) { m.muted = true; m.loop = true; m.autoplay = true; m.playsInline = true; }
        Object.assign(m.style, { width: '100%', height: '100%', objectFit: e.ajuste || 'cover', borderRadius: (e.radio || 0) * k + 'px', display: 'block' });
        if (e.sombra) m.style.filter = 'drop-shadow(0 10px 24px rgba(0,0,0,.5))';
        d.appendChild(m);
      } else if (e.tipo === 'forma') {
        const f = document.createElement('div');
        Object.assign(f.style, { width: '100%', height: '100%', boxSizing: 'border-box' });
        if (e.figura === 'linea') { f.style.height = Math.max(1, (e.grosor || 6) * k) + 'px'; f.style.marginTop = 'auto'; f.style.background = e.relleno || '#d6b26a'; d.style.display = e.visible === false ? 'none' : 'flex'; d.style.alignItems = 'center'; }
        else {
          f.style.background = e.relleno || 'transparent';
          if (e.grosor) f.style.border = `${e.grosor * k}px solid ${e.borde || '#ffffff'}`;
          f.style.borderRadius = e.figura === 'elipse' ? '50%' : (e.radio || 0) * k + 'px';
        }
        d.appendChild(f);
      }
      if (opts.animar && e.animacion && e.animacion !== 'ninguna') {
        const mapa = { fundido: 'jc-fade', subir: 'jc-sube', zoom: 'jc-zoom', desenfoque: 'jc-blur', deslizar: 'jc-izq' };
        const n = mapa[e.animacion] || 'jc-fade';
        const hijo = d.firstChild;
        if (hijo) { hijo.classList.add('jc-a'); hijo.style.animationName = n; hijo.style.animationDuration = (.7 * (VELOCIDAD[e.velocidad] || 1) / VEL.letras) + 's'; hijo.style.animationDelay = (e.retraso || 0) / VEL.letras + 's'; }
      }
    }
    return d;
  }
  // Dibuja una página completa en un contenedor de 1920×1080 (el contenedor se escala por fuera)
  function pagina(cont, pag, opts = {}) {
    cont.innerHTML = '';
    const parar = [];
    const f = pag.fondo || { tipo: 'tema' };
    const fondoDiv = document.createElement('div');
    Object.assign(fondoDiv.style, { position: 'absolute', inset: 0 });
    if (f.tipo === 'color') fondoDiv.style.background = f.valor || '#000';
    else if (f.tipo === 'degradado') fondoDiv.style.background = f.valor;
    else if (f.tipo === 'medio' && f.valor) {
      const esVid = f.medioTipo === 'video' || /\.(mp4|webm|mov|m4v)$/i.test(f.valor);
      const m = document.createElement(esVid ? 'video' : 'img'); m.src = '/medios/' + encodeURIComponent(f.valor);
      if (esVid) { m.muted = true; m.loop = true; m.autoplay = true; m.playsInline = true; }
      Object.assign(m.style, { width: '100%', height: '100%', objectFit: 'cover' }); fondoDiv.appendChild(m);
    } else if (f.tipo === 'anim' && f.valor) {
      const c = document.createElement('canvas'); Object.assign(c.style, { width: '100%', height: '100%', display: 'block' }); fondoDiv.appendChild(c);
      parar.push(fondoAnimado(c, f.valor, { fondo: f.color || opts.colorFondo, acento: f.acento || opts.acento, acento2: f.acento2 || opts.acento2 }, { ancho: opts.ancho || 1920, alto: opts.alto || 1080, unCuadro: opts.estatico }));
    }
    if (f.tipo !== 'tema') cont.appendChild(fondoDiv);
    for (const e of pag.elementos || []) cont.appendChild(elementoDOM(e, opts));
    return () => parar.forEach(p => p());
  }

  window.JC = { vel: VEL, velocidades, estiloDe, zona, ponerZona, escena, decoracion, coloresTema, mezcla, esClaro, ESTILOS_PARTE, ANIM_PARTE, PRESETS, revelar, contarPalabras, sinMarcas, FUENTES, ANIMACIONES, EFECTOS, TRANSICIONES, FONDOS_ANIM, ENTRADAS, asegurarCSS, armarTexto, animar, cajaTexto, ajustar, entrar, salir, fondoAnimado, pagina, elementoDOM, familia, hex };
})();
