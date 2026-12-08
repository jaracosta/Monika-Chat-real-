const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('yuna', {
  inicio: () => ipcRenderer.invoke('yuna:inicio'),
  mensaje: (datos) => ipcRenderer.invoke('yuna:mensaje', datos),
  leerAjustes: () => ipcRenderer.invoke('yuna:ajustes:leer'),
  guardarAjustes: (datos) => ipcRenderer.invoke('yuna:ajustes:guardar', datos),
  abrirCarpeta: () => ipcRenderer.invoke('yuna:abrir-carpeta'),
  alCerrar: (fn) => ipcRenderer.on('yuna:cerrando', () => fn())
});
