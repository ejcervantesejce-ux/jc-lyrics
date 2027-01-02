// Proceso aparte que convierte la voz en texto, para no frenar el proyector ni el panel.
// Recibe trozos de sonido (16 000 Hz, mono, 16 bits) y responde con lo que se dijo en los últimos segundos.
'use strict';
const os = require('os');
const path = require('path');

const HZ = 16000;
const VENTANA = 7 * HZ;       // una cita se dice en menos de 5 segundos
const NUEVO = 0.7 * HZ;       // sonido nuevo que se junta antes de volver a leer
const SILENCIO = 0.55 * HZ;   // con esta pausa, la frase terminó
const UMBRAL = 0.004;         // más bajo que esto es silencio

const carpeta = process.argv[2];
let lector = null, sonido = new Float32Array(0), nuevo = 0, callado = 0, hayVoz = false, ocupado = false, descanso = 0;

function transcribir(muestras) {
  // El volumen de cada consola es distinto: se empareja antes de leer
  let pico = 0;
  for (const x of muestras) pico = Math.max(pico, Math.abs(x));
  const g = pico ? Math.min(20, 0.6 / pico) : 1;
  const s = lector.createStream();
  s.acceptWaveform({ sampleRate: HZ, samples: muestras.map(x => x * g) });
  return lector.decodeAsync(s).then(r => r.text || '');
}

async function leer() {
  if (ocupado || !hayVoz) return;
  const fin = callado >= SILENCIO;
  if (!fin && (nuevo < NUEVO || Date.now() < descanso)) return;
  ocupado = true; nuevo = 0;
  const muestras = sonido;
  // Si terminó la frase, lo que llegue mientras se lee ya es de la siguiente
  if (fin) { sonido = new Float32Array(0); hayVoz = false; }
  const t0 = Date.now();
  try {
    const texto = await transcribir(muestras);
    process.send({ tipo: 'texto', texto, fin, ms: Date.now() - t0 });
  } catch (e) { process.send({ tipo: 'error', error: e.message }); }
  // En una computadora lenta descansa tanto como trabaja, para dejarle sitio al proyector
  descanso = Date.now() + (Date.now() - t0);
  ocupado = false;
}

function recibir(buf) {
  const n = buf.length >> 1, trozo = new Float32Array(n);
  let suma = 0;
  for (let i = 0; i < n; i++) { const x = buf.readInt16LE(i * 2) / 32768; trozo[i] = x; suma += x * x; }
  if (!n) return;
  if (Math.sqrt(suma / n) >= UMBRAL) { hayVoz = true; callado = 0; } else callado += n;
  // Antes de hablar se guarda solo medio segundo, para no cortar la primera sílaba
  const largo = hayVoz ? VENTANA : HZ / 2;
  const junto = new Float32Array(Math.min(largo, sonido.length + n));
  const sobra = sonido.length + n - junto.length;
  if (sobra < sonido.length) junto.set(sonido.subarray(sobra));
  junto.set(trozo.subarray(Math.max(0, n - junto.length)), Math.max(0, junto.length - n));
  sonido = junto; nuevo += n;
  leer();
}

process.on('message', m => {
  if (m.tipo === 'sonido') recibir(Buffer.from(m.datos, 'base64'));
});
process.on('disconnect', () => process.exit(0));

try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch {}
const { OfflineRecognizer } = require(path.join(carpeta, 'node_modules', 'sherpa-onnx-node'));
const modelo = n => path.join(carpeta, 'modelo', n);
OfflineRecognizer.createAsync({
  featConfig: { sampleRate: HZ, featureDim: 80 },
  modelConfig: {
    transducer: { encoder: modelo('encoder.int8.onnx'), decoder: modelo('decoder.int8.onnx'), joiner: modelo('joiner.int8.onnx') },
    tokens: modelo('tokens.txt'), modelType: 'nemo_transducer', numThreads: Math.max(1, Math.min(4, os.cpus().length >> 1)),
  },
}).then(r => { lector = r; process.send({ tipo: 'listo' }); setInterval(leer, 100); })
  .catch(e => { process.send({ tipo: 'error', error: e.message, fatal: true }); setTimeout(() => process.exit(1), 200); });
