# J.C. Lyrics — versión 0.4

App de proyección para los servicios de la iglesia LR Petén: letras de canciones, Biblia, anuncios, cuenta regresiva, logos y salida directa a OBS (Facebook, TikTok e Instagram). Se puede controlar desde el celular.

## Nuevo en la versión 0.4.4
Mira `CAMBIOS.md`: temas de Navidad y Fin de año, «Estilo rápido», 17 transiciones, cuentas regresivas con estilos, pantalla de prueba dentro del panel, Buscar todo (Ctrl + K) y cinta de avisos.

## Nuevo en la versión 0.4.2
- **Pantalla de prueba:** debajo de la vista previa, «Abrir pantalla de prueba» abre una ventana que simula el proyector. Arriba eliges qué salida ver o «Ver todas» (proyector, vertical, cámara) a la vez. Sirve para practicar sin otra pantalla conectada. En «Salidas y OBS» cada salida tiene también un botón «Probar».
- **Actualizaciones:** el botón ↻ (arriba a la derecha) busca e instala las versiones nuevas sin volver a descargar nada.

## Nuevo en la versión 0.4

### Temas
- Botón **Temas** arriba: una galería con **23 temas diseñados** (Navidad, Alabanza, Minimalista, Elegante y Temporadas). Cada tema trae su fondo en movimiento, decoración (viñeta, grano, marco), letra para canciones, **letra aparte para la Biblia** y estilo para la cita.
- En la vista previa del tema cambias entre **Canción, Biblia y Anuncio**, y entre horizontal y vertical.
- **Usar para todo** o **Usar solo en la Biblia**: los versículos pueden tener otro tema distinto al de las canciones (también desde el selector «Biblia» de arriba).
- **Duplicar y editar** crea tu propia versión: fondo, colores, letra, grosor, espacio entre letras y líneas, posición, animación, número de versículo, cómo va la cita y su adorno. Los temas incluidos no se pierden.
- **Exportar / Importar tema** (.jctema) para pasarlo a otra computadora, con su imagen de fondo.
- 16 fondos en movimiento: nuevos rayos de luz, destellos dorados, constelación, degradado, acuarela, vitral, partículas con grano, chispas de fuego, cielo con nubes y pared LED.

### Biblia rápida (como Holyrics)
- Escribe **ef** y se completa **Efesios**. Espacio, capítulo, espacio, versículo: **ef 2 8**.
- **jn**, **sal**, **1co**, **ap** también funcionan. Con ↓ ↑ eliges otro libro mientras escribes.
- Se abre el capítulo completo con el versículo marcado. **Enter** lo pone al aire; **↓ ↑** pasan al siguiente o anterior (si estaba al aire, cambia en pantalla). **Ctrl + Enter** lo agrega al servicio.
- Sin escribir nada, tienes la cuadrícula de los 66 libros; luego la de capítulos y la de versículos para hacer clic.

### Perfiles
- Botón con tu nombre de perfil arriba a la izquierda. Cada perfil recuerda tema, tema de la Biblia, logo, salidas, atajos y versiones de la Biblia. Lo que cambies mientras usas un perfil se guarda en ese perfil.

### Crear (botón ✦ Crear)
- **Fondo con IA:** describe el fondo y la IA lo dibuja (gratis y sin cuenta, necesita internet; o con tu clave de Gemini de Google AI Studio en «Ajustes de IA»).
- **Fondo rápido:** sin internet, eliges estilo y colores (12 paletas) y lo usas en movimiento o lo guardas como imagen.
- **Anuncio rápido:** título, subtítulo, fecha, hora, lugar y detalle, 6 diseños, con los colores y letras del tema que elijas y tu logo. La IA puede escribir el texto. Queda en Diseños para editarlo.
- **Código QR:** enlace, WhatsApp, wifi o texto; forma, colores y logo en el centro. Se proyecta con el fondo del tema, se guarda o se descarga en PNG.
- **Google Drive:** pega el link de un archivo o carpeta compartida («Cualquier persona con el enlace»), o abre tu carpeta de **Google Drive para escritorio** y proyecta las fotos y videos directo.

## Cómo abrirla

1. Instala **Node.js** (versión 20 o más nueva) desde https://nodejs.org, solo la primera vez.
2. **Windows:** doble clic en `Crear icono en el escritorio (Windows).vbs` (solo una vez). Desde ahí, abre la app con el ícono **J.C. Lyrics** del escritorio. Se abre en su propia ventana, sin la ventana negra.
3. **Mac:** mueve la carpeta `JC-Lyrics` a Documentos. Abre la app **Terminal**, escribe `bash ` (con un espacio), arrastra el archivo `instalar-mac.sh` dentro de la Terminal y pulsa Enter. El instalador crea **J.C. Lyrics** en tus Aplicaciones (con su ícono) y la abre. Solo se hace una vez; después la abres desde Launchpad, Spotlight o el Dock.
   - También puedes hacer clic derecho en `Instalar en Mac.command` → Abrir (si la Mac lo bloquea: Ajustes del Sistema → Privacidad y seguridad → Abrir de todos modos).
4. Para cerrar la app por completo, usa el botón **Cerrar** arriba a la derecha del panel.
5. Si algo falla, abre `Iniciar con ventana (Windows).bat` o `Iniciar con Terminal (Mac).command`: muestran los mensajes de error.

La ventana sin barras usa Microsoft Edge o Google Chrome. Si no tienes ninguno de los dos, se abre en tu navegador normal.

## El panel

- **Izquierda:** canciones, Biblia, medios, texto rápido y reloj, con botones de cuenta regresiva de 1 a 30 minutos.
- **Centro:** las diapositivas de lo que abriste. Con un clic, una diapositiva sale al aire.
- **Derecha:** el orden del servicio, el panel de **capas** y la vista previa.
- **Capas:** logo, reloj, texto, imagen o video y fondo. Cada una tiene un interruptor. Al apagar una capa se guarda lo que tenía, y al encenderla vuelve igual.
- **Logos:** en Capas → Logo → «Elegir…». Ahí está la galería fija de logos, donde puedes subir los tuyos y elegir la esquina y el tamaño.
- **Atajos:** el botón «Atajos» permite cambiar la tecla de cada acción y crear atajos propios. Por ejemplo, F5 muestra una imagen, F6 abre una canción y Ctrl+1 inicia una cuenta de 5 minutos.

## Letras animadas (estilo lyric video)

- Al editar una canción, a la derecha eliges su **estilo**: «Lyric video» (humo oscuro, atardecer lila o pastel con rojo), Máquina de escribir, Neón, Karaoke o Clásico. La vista previa muestra cómo queda.
- Para resaltar una palabra, la escribes entre asteriscos: `Jehová es mi *pastor*`. Sale más grande, con otra letra (brocha) y en otro color.
- **Ritmo «Con cada toque»:** cada vez que presionas la barra espaciadora (o «Siguiente» en el celular) aparece la siguiente palabra. Así sigues el ritmo del equipo en vivo.
- Para el cambio entre diapositivas puedes usar «Deshacer como humo», fundido, subir, zoom y otros.
- **Tipografías:** 31 vienen incluidas (funcionan sin internet) y otras 20 se cargan de Google Fonts si hay internet (como Josefin Sans, Permanent Marker y Caveat Brush, las del estilo lyric video). También puedes **subir tus propias fuentes** (.ttf u .otf).
- El tema también puede tener un estilo de letra para todas las canciones.

## Diseños por capas

En la pestaña **Diseños** creas diapositivas con textos, imágenes y formas, a partir de una plantilla:

- Arrastras los elementos para moverlos y usas los cuadritos para cambiar el tamaño. El imán los centra (Shift lo desactiva).
- La lista de capas permite subir, bajar, ocultar o bloquear cada elemento.
- Cada elemento tiene su animación de entrada y su retraso.
- Un diseño puede tener varias páginas.
- Atajos del editor: Ctrl+Z deshacer, Ctrl+Y rehacer, Ctrl+D duplicar, Supr borrar, flechas para mover y Ctrl+S guardar.

## Multimedia

- **YouTube:** pega el link y pulsa «Agregar». Luego lo pones al aire como cualquier video. Necesita internet.
- **Fondos animados:** nubes y humo, nieve, estrellas, luces bokeh, aurora y ondas. Usan los colores del tema.
- **Control de videos:** mientras un video está al aire, la fila «Imagen/video» del panel de capas tiene botones para reproducir, pausar, volver al inicio y silenciar.

## Salidas y OBS

El botón **«Salidas y OBS»** muestra todas las salidas. Cada una es una pantalla: el proyector o una fuente de OBS. Para cada salida puedes:

- Encenderla o apagarla.
- Elegir el formato, horizontal o vertical.
- Ponerla «sobre cámara», con fondo transparente y la letra en una barra.
- Elegir qué capas muestra.
- Agregar más salidas.

**Enviar todo a OBS con un botón:**

1. En OBS, ve a **Herramientas → Ajustes del servidor WebSocket**, activa «Habilitar servidor» y copia la contraseña.
2. Pégala en la app y pulsa **«Enviar todo a OBS»**.
3. Se crea una escena «J.C. · …» con su fuente para cada salida marcada «OBS».
4. En tus escenas, agrégalas con «Agregar fuente existente» o anida la escena. Para el lienzo vertical (Aitum Vertical), usa «Agregar fuente existente».

Si prefieres hacerlo a mano: en OBS, **Fuentes → + → Navegador**, y pega la dirección de la salida, por ejemplo `http://localhost:4000/salida/horizontal` con tamaño 1920 × 1080.

## Desde el celular (Android o iPhone)

1. Conecta el teléfono al mismo wifi y **escanea el código QR** que aparece en «Salidas y OBS», o abre la dirección `http://…:4000/c`.
2. Escribe el PIN de 4 dígitos (solo la primera vez).
3. Para tenerla como app, en el navegador del teléfono usa «Agregar a pantalla de inicio».

Desde el teléfono puedes:

- Ver lo que está al aire y tocar cualquier diapositiva.
- Avanzar y retroceder.
- Abrir puntos del servicio, canciones o versículos.
- **Tomar o elegir una foto o video y proyectarlo de inmediato**, o ponerlo de fondo.
- Poner texto rápido, cuentas regresivas, el logo y la pantalla negra.

Para controlar desde el celular, el panel tiene que estar abierto en la computadora.

## Biblias

En la pestaña Biblia, pulsa **Importar Biblia…** y elige el ZIP o los archivos. La app lee los formatos Zefania XML, Beblia XML, OSIS XML, JSON y `.fsb` de FreeShow, sueltos o dentro de un ZIP.

## Dónde se guarda todo

Todo se guarda en la carpeta `datos/`: canciones, estilos, diseños, servicio, temas, medios, videos de YouTube, logos, fuentes, Biblias, salidas, atajos y PIN. Para pasar todo a otra computadora, copia esa carpeta.

## Notas

- No necesita internet ni instalar paquetes extra.
- El código es propio. Se inspira en las ideas de ProPresenter, Holyrics y FreeShow, pero no copia código de ninguno.
- Fuentes incluidas: Montserrat, Lora, Poppins y Anton, todas con licencia libre OFL.
- Para leer PDF se incluye pdf.js de Mozilla (licencia Apache 2.0, en public/vendor/pdfjs).
