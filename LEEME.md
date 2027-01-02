# J.C. Lyrics

App de proyección para los servicios de la iglesia: letras de canciones, Biblia, anuncios, cuenta regresiva y logos. Se puede controlar desde el celular. Lo nuevo de cada versión está en `CAMBIOS.md`.

- **Primera vez:** la bienvenida te pide el nombre de tu iglesia, el logo, los nombres de los pastores y un color. Se cambian en Ajustes → **Mi iglesia**. Todo se guarda solo en esa computadora.
- **Pantalla de prueba:** Pantallas → «Pantalla de prueba» simula el proyector. Sirve para practicar sin otra pantalla conectada.
- **Actualizaciones:** Ajustes → «Buscar actualizaciones» busca e instala las versiones nuevas sin volver a descargar nada.

### Temas
- **Tira de temas** (a la derecha, Estilo → Letra): un clic muestra el tema en el Previo; doble clic lo usa en la canción abierta. «Usar en todas las canciones» lo pone en todas, y «Guardar tema para el texto» hace que esa canción salga siempre con ese tema.
- **Temas** (Apariencia): la galería completa, para ver, editar, importar y exportar. «Usar para todo», «Usar solo en canciones» o «Usar solo en la Biblia».
- Elegir un tema cambia la letra **y** el fondo. Las canciones que tienen un tema guardado se quedan con el suyo.
- **Duplicar y editar** crea tu propia versión: fondo, colores, letra, posición, animación y cita. Los temas incluidos no se pierden.
- **Exportar / Importar tema** (.jctema) sirve para pasarlo a otra computadora, con su imagen de fondo.

### Biblia rápida (como Holyrics)
- Escribe **ef** y se completa **Efesios**. Espacio, capítulo, espacio, versículo: **ef 2 8**.
- **jn**, **sal**, **1co**, **ap** también funcionan. Con ↓ ↑ eliges otro libro mientras escribes.
- Se abre el capítulo completo con el versículo marcado. **Enter** lo pone al aire, y el siguiente se escribe encima; **↓ ↑** pasan al siguiente o anterior (si estaba al aire, cambia en pantalla). Un clic en cualquier versículo también lo pone al aire. **Ctrl + Enter** lo agrega al servicio.
- ¿No recuerdas la cita? Escribe palabras del versículo: **amor paciente**.
- **Ctrl + K** busca canciones y citas desde cualquier parte del panel.
- Sin escribir nada, tienes la cuadrícula de los 66 libros; luego la de capítulos y la de versículos para hacer clic.

### Versículos favoritos
- Pulsa la **☆** de un versículo para guardarlo. Para un pasaje (`jn 3 16-18`), ábrelo y pulsa **☆ Guardar** en la lista de favoritos.
- **☆ Favoritos**, dentro de la Biblia, los muestra todos: busca por cita, palabra o etiqueta. Los primeros están siempre a la vista debajo de las diapositivas.

### Versículo por voz
- En la pestaña Biblia, pulsa **Escuchar la prédica** y elige por dónde entra la voz (la consola o un micrófono). La primera vez descarga el reconocedor (unos 500 MB); después no necesita internet.
- Cuando alguien dice una cita, aparece abajo: **Al aire** (o la tecla **Y**), **Solo abrir** o **Quitar**.
- Usa bastante procesador mientras escucha. Si la computadora va lenta, enciéndelo solo durante la prédica.

### Perfiles
- En Ajustes, con el nombre de tu perfil. Cada perfil recuerda tema, tema de la Biblia, logo, salidas, atajos y versiones de la Biblia. Lo que cambies mientras usas un perfil se guarda en ese perfil.

### Crear (Apariencia → Crear…)
- **Fondo con IA:** describe el fondo y la IA lo dibuja (gratis y sin cuenta, necesita internet; o con tu clave de Gemini de Google AI Studio en «Ajustes de IA»).
- **Estudio de fondos:** sin internet, creas tus fondos en movimiento con tus colores y los usas de fondo, como tema o como video.
- **Anuncio rápido:** título, subtítulo, fecha, hora, lugar y detalle, 6 diseños, con los colores y letras del tema que elijas y tu logo. La IA puede escribir el texto. Queda en Diseños para editarlo.
- **Código QR:** enlace, WhatsApp, wifi o texto; forma, colores y logo en el centro. Se proyecta con el fondo del tema, se guarda o se descarga en PNG.
- **Google Drive:** pega el link de un archivo o carpeta compartida («Cualquier persona con el enlace»), o abre tu carpeta de **Google Drive para escritorio** y proyecta las fotos y videos directo.

## Cómo abrirla

1. Instala **Node.js** (versión 20 o más nueva) desde https://nodejs.org, solo la primera vez.
2. **Windows:** doble clic en `Crear icono en el escritorio (Windows).vbs` (solo una vez). Desde ahí, abre la app con el ícono **J.C. Lyrics** del escritorio. Se abre en su propia ventana, sin la ventana negra.
3. **Mac:** mueve la carpeta `JC-Lyrics` a Documentos. Abre la app **Terminal**, escribe `bash ` (con un espacio), arrastra el archivo `instalar-mac.sh` dentro de la Terminal y pulsa Enter. El instalador crea **J.C. Lyrics** en tus Aplicaciones (con su ícono) y la abre. Solo se hace una vez; después la abres desde Launchpad, Spotlight o el Dock.
   - También puedes hacer clic derecho en `Instalar en Mac.command` → Abrir (si la Mac lo bloquea: Ajustes del Sistema → Privacidad y seguridad → Abrir de todos modos).
4. Para cerrar la app por completo, usa Ajustes → **Cerrar J.C. Lyrics**.
5. Si algo falla, abre `Iniciar con ventana (Windows).bat` o `Iniciar con Terminal (Mac).command`: muestran los mensajes de error.

La ventana sin barras usa Microsoft Edge o Google Chrome. Si no tienes ninguno de los dos, se abre en tu navegador normal.

## El panel

- **Preparar y En vivo** (arriba a la izquierda): en Preparar armas el servicio y miras todo en el Previo sin que nada salga al aire; en En vivo un clic proyecta. El celular y lo programado a una hora funcionan en las dos.
- **Servicio:** el orden del culto. Con **Servicios** preparas los de otros días (nombre, fecha, copiar uno anterior) y **Revisar** comprueba que no falte nada.
- **En el centro:** el Previo (lo que vas a enviar) y En vivo (lo que se ve en el proyector), con los botones Fondo, Texto, Logo, Negro y Limpiar todo. Debajo, las diapositivas de lo que abriste: con un clic salen al aire.
- **A la derecha:** Estilo (fondo, letra y posición), Nombres y Franja.
- **A la izquierda:** el menú: Servicio, Canciones, Biblia, Multimedia, Anuncios, Cuenta regresiva y Música; luego Celular y músicos, Escenario y Pantallas.
- **Abajo a la izquierda:** Apariencia (temas, crear, capas y logo) y Ajustes (perfil, actualizaciones y cerrar). **Acciones** está arriba.
- **Lanzar rápido:** doble clic en una canción la pone al aire. Después de un versículo, el botón **Volver** (tecla V, o Esc si estás escribiendo la cita) regresa a la diapositiva donde ibas.
- **Favoritos:** la barra de abajo guarda tus versículos, canciones, fondos y temas de siempre. Se agregan arrastrando o con clic derecho.
- **Programar:** clic derecho en lo que quieras → «Programar a una hora…», o ⋮ → «Programar a una hora». Sale solo a esa hora exacta, si la app está abierta.
- **Cuenta regresiva:** mientras corre, debajo de las pantallas cambias el color de los números, sumas o quitas un minuto y la pausas. No se reinicia.
- **Capas:** logo, reloj, texto, imagen o video y fondo. Cada una tiene un interruptor. Al apagar una capa se guarda lo que tenía, y al encenderla vuelve igual.
- **Logos:** en Capas → Logo → «Elegir…». Ahí está la galería fija de logos, donde puedes subir los tuyos y elegir la esquina y el tamaño.
- **Atajos:** en Ajustes → General → «Atajos de teclado…» puedes cambiar la tecla de cada acción y crear atajos propios. Por ejemplo, F5 muestra una imagen, F6 abre una canción y Ctrl+1 inicia una cuenta de 5 minutos.

## Letras animadas (estilo lyric video)

- Al editar una canción, a la derecha eliges su **estilo**: «Lyric video» (humo oscuro, atardecer lila o pastel con rojo), Máquina de escribir, Neón, Karaoke o Clásico. La vista previa muestra cómo queda.
- Para resaltar una palabra, la escribes entre asteriscos: `Jehová es mi *pastor*`. Sale más grande, con otra letra (brocha) y en otro color.
- **Ritmo «Con cada toque»:** cada vez que presionas la barra espaciadora (o «Siguiente» en el celular) aparece la siguiente palabra. Así sigues el ritmo del equipo en vivo.
- Para el cambio entre diapositivas puedes usar «Deshacer como humo», fundido, subir, zoom y otros.
- **Tipografías:** 31 vienen incluidas (funcionan sin internet) y otras 20 se cargan de Google Fonts si hay internet (como Josefin Sans, Permanent Marker y Caveat Brush, las del estilo lyric video). También puedes **subir tus propias fuentes** (.ttf u .otf).
- El tema también puede tener un estilo de letra para todas las canciones.

## Diseños por capas

En **Anuncios y textos → Diseños** creas diapositivas con textos, imágenes y formas, a partir de una plantilla:

- Arrastras los elementos para moverlos y usas los cuadritos para cambiar el tamaño. El imán los centra (Shift lo desactiva).
- La lista de capas permite subir, bajar, ocultar o bloquear cada elemento.
- Cada elemento tiene su animación de entrada y su retraso.
- Un diseño puede tener varias páginas.
- Atajos del editor: Ctrl+Z deshacer, Ctrl+Y rehacer, Ctrl+D duplicar, Supr borrar, flechas para mover y Ctrl+S guardar.

## Multimedia (imágenes y videos)

- **Un clic** en una imagen o un video lo pone solo de fondo: la letra sigue igual. «Pantalla completa» lo muestra encima de todo.
- **YouTube:** en «En línea», pega el link y pulsa «Agregar». Necesita internet.
- **Fondos animados:** se mueven solos y usan los colores del tema.
- **Control de videos:** mientras un video está al aire, debajo de la Salida aparece la barra para pausar, adelantar, atrasar, repetir y silenciar.

## Pantallas

En **Pantallas** (menú de la izquierda) ves las pantallas conectadas y las salidas. Para cada salida eliges el formato, el margen y las capas que muestra, y puedes agregar más.

## Desde el celular (Android o iPhone)

1. Conecta el teléfono al mismo wifi y **escanea el código QR** que aparece en **Celular y músicos** (Operador), o abre la dirección `http://…:4000/c`.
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

- No necesita internet ni instalar paquetes extra (solo Versículo por voz hace una descarga, la primera vez).
- El código es propio. Se inspira en las ideas de ProPresenter, Holyrics y FreeShow, pero no copia código de ninguno.
- Fuentes incluidas: Montserrat, Lora, Poppins y Anton, y las de la interfaz, Commissioner, Hubot Sans y Reddit Mono, todas con licencia libre OFL.
- Los íconos son Material Symbols de Google (licencia Apache 2.0, en `public/fuentes/LICENCIA-material-symbols.txt`).
- Para leer PDF se incluye pdf.js de Mozilla (licencia Apache 2.0, en public/vendor/pdfjs).

## Licencia
J.C. Lyrics es software libre: puedes usarlo, copiarlo, cambiarlo y compartirlo con los términos de la licencia GNU GPL, versión 2 o (si prefieres) cualquier versión posterior. Se entrega sin ninguna garantía. El texto completo está en `LICENSE`.

Las letras de `public/fuentes` tienen sus propias licencias (en los archivos `OFL-*.txt`) y PDF.js usa la licencia Apache 2.0 (`public/vendor/pdfjs/LICENSE`). Versículo por voz descarga aparte el motor sherpa-onnx (Apache 2.0) y el modelo de voz parakeet-tdt-0.6b-v3 de NVIDIA (CC BY 4.0). Los nombres y logos de cada iglesia son de esa iglesia y no forman parte de esta licencia.
