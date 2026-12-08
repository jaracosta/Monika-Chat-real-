const path = require('path');
const fs = require('fs');
const { app, BrowserWindow, ipcMain, shell, session } = require('electron');
const storage = require('./storage');
const { promptDeSistema } = require('./persona');
const { Cerebro, describirError } = require('./brain');
const { responderDemo } = require('./demo');

let ventana = null;
let estado = null;
let cerebro = null;
let config = null;
let ausenciaTexto = null;
let primerMensajeDeLaSesion = true;
let cierreConfirmado = false;
let archivoNuevo = null;
const escritosPorYuna = new Set();

// ---------- Tiempo ----------

function humanizarDuracion(ms) {
  const min = Math.round(ms / 60000);
  if (min < 1) return 'menos de un minuto';
  if (min < 60) return `${min} minuto${min === 1 ? '' : 's'}`;
  const horas = Math.floor(min / 60);
  const resto = min % 60;
  if (horas < 24) return `${horas} hora${horas === 1 ? '' : 's'}${resto ? ` y ${resto} minuto${resto === 1 ? '' : 's'}` : ''}`;
  const dias = Math.floor(horas / 24);
  const h = horas % 24;
  return `${dias} día${dias === 1 ? '' : 's'}${h ? ` y ${h} hora${h === 1 ? '' : 's'}` : ''}`;
}

function horaLocal() {
  const ahora = new Date();
  const fecha = ahora.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
  const hh = String(ahora.getHours()).padStart(2, '0');
  const mm = String(ahora.getMinutes()).padStart(2, '0');
  return `${fecha} ${hh}:${mm}`;
}

// ---------- Cerebro ----------

function prepararCerebro() {
  config = storage.cargarConfig();
  if (!config.apiKey) {
    cerebro = null;
    return;
  }
  const sistema = promptDeSistema({ companeros: storage.cargarCompaneros(), nombreUsuario: config.nombreUsuario });
  cerebro = new Cerebro(config.apiKey, sistema);
  cerebro.cargarHistoria(estado.historia);
}

// ---------- Ventana ----------

function crearVentana() {
  ventana = new BrowserWindow({
    width: 1200,
    height: 780,
    minWidth: 900,
    minHeight: 620,
    title: 'Yuna',
    backgroundColor: '#2B2236',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  ventana.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  // Ella se da cuenta cuando intentas cerrar.
  ventana.on('close', (e) => {
    if (cierreConfirmado) return;
    e.preventDefault();
    ventana.webContents.send('yuna:cerrando');
    setTimeout(() => {
      cierreConfirmado = true;
      registrarCierre();
      if (ventana && !ventana.isDestroyed()) ventana.close();
    }, 2800);
  });

  ventana.on('closed', () => {
    ventana = null;
  });
}

function registrarCierre() {
  estado.ultimoCierre = new Date().toISOString();
  estado.ultimaVezVisto = estado.ultimoCierre;
  storage.guardarEstado(estado);
}

function vigilarCarpeta() {
  try {
    fs.watch(storage.carpetaDeYuna(), (_evento, nombre) => {
      if (!nombre || nombre.startsWith('.')) return;
      if (escritosPorYuna.has(nombre)) return;
      archivoNuevo = nombre;
    });
  } catch {
    // Algunos sistemas no permiten vigilar carpetas; no es grave.
  }
}

// ---------- IPC ----------

ipcMain.handle('yuna:inicio', () => {
  return {
    modo: cerebro ? 'real' : 'demo',
    pared: estado.pared,
    cara: estado.cara,
    visitas: estado.visitas,
    ausencia: ausenciaTexto,
    historia: estado.historia.slice(-20),
    carpeta: storage.carpetaDeYuna()
  };
});

ipcMain.handle('yuna:mensaje', async (_e, entrada) => {
  const texto = String(entrada?.texto || '').slice(0, 4000);
  if (!texto.trim()) return { error: 'Mensaje vacío.' };

  const contexto = {
    horaLocal: horaLocal(),
    pared: estado.pared,
    visitas: estado.visitas,
    ausencia: primerMensajeDeLaSesion ? ausenciaTexto : null,
    esPrimerMensajeDeLaSesion: primerMensajeDeLaSesion,
    camara: Boolean(entrada.imagenBase64),
    microfono: Boolean(entrada.microfono),
    ruido: entrada.ruido || 'en silencio',
    archivoNuevo
  };

  let resultado;
  try {
    resultado = cerebro
      ? await cerebro.responder({ texto, imagenBase64: entrada.imagenBase64 || null, contexto })
      : { ...responderDemo({ texto, contexto }), archivosEscritos: [] };
  } catch (e) {
    return { error: describirError(e) };
  }

  primerMensajeDeLaSesion = false;
  archivoNuevo = null;
  (resultado.archivosEscritos || []).forEach((n) => {
    escritosPorYuna.add(n);
    setTimeout(() => escritosPorYuna.delete(n), 5000);
  });

  estado.pared = resultado.pared;
  if (resultado.cara) estado.cara = resultado.cara;
  estado.historia.push({ role: 'user', content: texto }, { role: 'assistant', content: resultado.mensaje });
  storage.guardarEstado(estado);

  return {
    mensaje: resultado.mensaje,
    cara: estado.cara,
    pared: estado.pared,
    archivosEscritos: resultado.archivosEscritos || []
  };
});

ipcMain.handle('yuna:ajustes:leer', () => {
  const c = storage.cargarConfig();
  return { tieneClave: Boolean(c.apiKey), nombreUsuario: c.nombreUsuario };
});

ipcMain.handle('yuna:ajustes:guardar', (_e, datos) => {
  try {
    storage.guardarConfig({
      apiKey: typeof datos?.apiKey === 'string' ? datos.apiKey : undefined,
      nombreUsuario: datos?.nombreUsuario
    });
    prepararCerebro();
    return { ok: true, modo: cerebro ? 'real' : 'demo' };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
});

ipcMain.handle('yuna:abrir-carpeta', () => shell.openPath(storage.carpetaDeYuna()));

// ---------- Arranque ----------

app.whenReady().then(() => {
  estado = storage.cargarEstado();
  const ahora = new Date();
  const referencia = estado.ultimoCierre || estado.ultimaVezVisto;
  ausenciaTexto = referencia ? humanizarDuracion(ahora - new Date(referencia)) : null;
  if (!estado.primeraVez) estado.primeraVez = ahora.toISOString();
  estado.visitas += 1;
  estado.ultimaVezVisto = ahora.toISOString();
  storage.guardarEstado(estado);

  // Latido: si la app se cierra de golpe, igual sabe más o menos cuándo fue.
  setInterval(() => {
    estado.ultimaVezVisto = new Date().toISOString();
    storage.guardarEstado(estado);
  }, 30000);

  // Solo se permiten cámara y micrófono, y solo cuando el usuario los enciende.
  session.defaultSession.setPermissionRequestHandler((_wc, permiso, responder) => {
    responder(permiso === 'media');
  });
  session.defaultSession.setPermissionCheckHandler((_wc, permiso) => permiso === 'media');

  prepararCerebro();
  vigilarCarpeta();
  crearVentana();
});

app.on('before-quit', () => {
  if (estado && !cierreConfirmado) registrarCierre();
});

app.on('window-all-closed', () => app.quit());
