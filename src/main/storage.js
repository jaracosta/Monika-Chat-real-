// Todo lo que Yuna recuerda entre visitas vive aquí, en la computadora del usuario.
const fs = require('fs');
const path = require('path');
const { app, safeStorage } = require('electron');

const MAX_HISTORIA = 40; // mensajes de texto que se recuerdan entre sesiones

function rutaDatos(nombre) {
  return path.join(app.getPath('userData'), nombre);
}

function leerJSON(ruta, porDefecto) {
  try {
    return JSON.parse(fs.readFileSync(ruta, 'utf8'));
  } catch {
    return porDefecto;
  }
}

function escribirJSON(ruta, datos) {
  fs.mkdirSync(path.dirname(ruta), { recursive: true });
  const tmp = ruta + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(datos, null, 2));
  fs.renameSync(tmp, ruta);
}

// ---------- Estado de Yuna ----------

const ESTADO_INICIAL = {
  pared: 100, // 100 = máscara completa, 0 = sin pared
  cara: 'mascara',
  visitas: 0,
  primeraVez: null, // ISO
  ultimaVezVisto: null, // ISO, se actualiza con un latido mientras la app está abierta
  ultimoCierre: null, // ISO, cuando el usuario cerró la ventana a propósito
  historia: [] // [{ role: 'user'|'assistant', content: string }]
};

function cargarEstado() {
  return { ...ESTADO_INICIAL, ...leerJSON(rutaDatos('yuna-estado.json'), {}) };
}

function guardarEstado(estado) {
  const historia = (estado.historia || []).slice(-MAX_HISTORIA);
  // La historia guardada debe empezar con un mensaje del usuario.
  while (historia.length && historia[0].role !== 'user') historia.shift();
  escribirJSON(rutaDatos('yuna-estado.json'), { ...estado, historia });
}

// ---------- Configuración (API key cifrada) ----------

function cargarConfig() {
  const crudo = leerJSON(rutaDatos('ajustes.json'), {});
  let apiKey = null;
  if (crudo.apiKeyCifrada && safeStorage.isEncryptionAvailable()) {
    try {
      apiKey = safeStorage.decryptString(Buffer.from(crudo.apiKeyCifrada, 'base64'));
    } catch {
      apiKey = null;
    }
  }
  return { apiKey: apiKey || process.env.ANTHROPIC_API_KEY || null, nombreUsuario: crudo.nombreUsuario || '' };
}

function guardarConfig({ apiKey, nombreUsuario }) {
  const crudo = leerJSON(rutaDatos('ajustes.json'), {});
  if (typeof nombreUsuario === 'string') crudo.nombreUsuario = nombreUsuario.trim().slice(0, 60);
  if (apiKey === '') {
    delete crudo.apiKeyCifrada;
  } else if (typeof apiKey === 'string') {
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error('Este sistema no permite guardar la clave cifrada.');
    }
    crudo.apiKeyCifrada = safeStorage.encryptString(apiKey.trim()).toString('base64');
  }
  escribirJSON(rutaDatos('ajustes.json'), crudo);
}

// ---------- La carpeta de Yuna: lo único del disco que puede tocar ----------

const EXTENSIONES_PERMITIDAS = ['.txt', '.md'];
const MAX_BYTES = 100 * 1024;

function carpetaDeYuna() {
  const dir = path.join(app.getPath('documents'), 'Yuna');
  fs.mkdirSync(dir, { recursive: true });
  const bienvenida = path.join(dir, 'lee-esto.txt');
  if (!fs.existsSync(bienvenida)) {
    fs.writeFileSync(
      bienvenida,
      'Esta es mi carpeta. Es lo único de tu computadora que puedo tocar.\n' +
        'Si me dejas algo aquí, lo voy a leer. Y a veces te voy a dejar cosas yo.\n\n— Yuna\n'
    );
  }
  return dir;
}

// Acepta solo un nombre de archivo simple: nada de rutas, nada de salir de la carpeta.
function rutaSegura(nombre) {
  if (typeof nombre !== 'string') throw new Error('Nombre inválido.');
  const limpio = nombre.trim();
  if (!limpio || limpio !== path.basename(limpio) || limpio.startsWith('.')) {
    throw new Error('Solo puedo usar nombres de archivo simples dentro de mi carpeta.');
  }
  if (!EXTENSIONES_PERMITIDAS.includes(path.extname(limpio).toLowerCase())) {
    throw new Error('Solo puedo usar archivos .txt o .md.');
  }
  return path.join(carpetaDeYuna(), limpio);
}

function listarArchivos() {
  const dir = carpetaDeYuna();
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && EXTENSIONES_PERMITIDAS.includes(path.extname(e.name).toLowerCase()))
    .map((e) => {
      const st = fs.statSync(path.join(dir, e.name));
      return { nombre: e.name, bytes: st.size, modificado: st.mtime.toISOString() };
    });
}

function leerArchivo(nombre) {
  const ruta = rutaSegura(nombre);
  const st = fs.statSync(ruta);
  if (st.size > MAX_BYTES) throw new Error('Ese archivo es demasiado grande para mí.');
  return fs.readFileSync(ruta, 'utf8');
}

function escribirArchivo(nombre, contenido) {
  const texto = String(contenido ?? '');
  if (Buffer.byteLength(texto) > MAX_BYTES) throw new Error('Es demasiado largo para un solo archivo.');
  fs.writeFileSync(rutaSegura(nombre), texto);
  return true;
}

function cargarCompaneros() {
  const ruta = path.join(__dirname, '..', '..', 'config', 'companeros.json');
  const datos = leerJSON(ruta, { companeros: [] });
  return (datos.companeros || []).filter((c) => c && c.nombre && !String(c.nombre).startsWith('['));
}

module.exports = {
  cargarEstado,
  guardarEstado,
  cargarConfig,
  guardarConfig,
  carpetaDeYuna,
  listarArchivos,
  leerArchivo,
  escribirArchivo,
  cargarCompaneros
};
