// Solo para la ventana invisible de «Transmitir en vivo»: le pasa el sonido mezclado a la app (y de ahí a ffmpeg).
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('jcTx', {
  audio: buf => ipcRenderer.send('jc-tx-audio', buf),
});
