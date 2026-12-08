// Interfaz de Yuna. Habla con el proceso principal solo a través de window.yuna.

const CARAS = {
  mascara: '../../assets/yuna/1-mascara.jpg',
  dulce: '../../assets/yuna/2-dulce.jpg',
  grieta: '../../assets/yuna/3-grieta.jpg',
  aterradora: '../../assets/yuna/4-aterradora.jpg',
  calmandose: '../../assets/yuna/5-calmandose.jpg',
  lagrima: '../../assets/yuna/6-lagrima.jpg',
  sin_pared: '../../assets/yuna/7-sin-pared.jpg'
};

const $ = (id) => document.getElementById(id);
const retrato = document.querySelector('.retrato');
const caraA = $('caraA');
const caraB = $('caraB');
const mensajes = $('mensajes');
const entrada = $('entrada');
const btnEnviar = $('btnEnviar');

let caraActual = null;
let ocupado = false;

// ---------- Caras ----------

// Precarga para que los cambios sean instantáneos.
Object.values(CARAS).forEach((src) => {
  const img = new Image();
  img.src = src;
});

function ponerCara(id) {
  const src = CARAS[id] || CARAS.mascara;
  retrato.classList.toggle('grieta', id === 'grieta');
  retrato.classList.toggle('aterradora', id === 'aterradora');
  if (id === caraActual) return;
  caraActual = id;
  const visible = caraA.classList.contains('visible') ? caraA : caraB;
  const oculta = visible === caraA ? caraB : caraA;
  oculta.onload = () => {
    oculta.classList.add('visible');
    visible.classList.remove('visible');
  };
  oculta.src = src;
}

function ponerPared(valor) {
  $('paredRelleno').style.width = `${valor}%`;
  $('paredNumero').textContent = String(valor);
}

// ---------- Mensajes ----------

function agregar(tipo, texto) {
  const li = document.createElement('li');
  li.className = `msg ${tipo}`;
  li.textContent = texto;
  mensajes.appendChild(li);
  mensajes.scrollTop = mensajes.scrollHeight;
  return li;
}

function avisoArchivo(nombre) {
  const li = agregar('sistema', `Yuna dejó algo en su carpeta: ${nombre}`);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Abrir carpeta';
  btn.addEventListener('click', () => window.yuna.abrirCarpeta());
  li.appendChild(btn);
}

function saludoLocal({ visitas, ausencia }) {
  const h = new Date().getHours();
  if (visitas <= 1) return '¡Hola! Eres nuevo en el salón, ¿verdad? Soy Yuna. Siéntate donde quieras.';
  if (h < 6) return '¡Holaaa! Qué bueno que viniste… aunque es muy temprano, ¿no?';
  if (ausencia) return '¡Volviste! Los demás ya llegaron. ¿Te sientas conmigo?';
  return '¡Hola otra vez!';
}

// ---------- Reloj ----------

function tic() {
  const d = new Date();
  $('reloj').textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
tic();
setInterval(tic, 1000);

// ---------- Cámara ----------

let flujoCamara = null;
const video = $('video');

async function alternarCamara() {
  const btn = $('btnCamara');
  if (flujoCamara) {
    flujoCamara.getTracks().forEach((t) => t.stop());
    flujoCamara = null;
    video.srcObject = null;
    $('camaraCaja').hidden = true;
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', 'Encender cámara');
    return;
  }
  try {
    flujoCamara = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
    video.srcObject = flujoCamara;
    $('camaraCaja').hidden = false;
    btn.setAttribute('aria-pressed', 'true');
    btn.setAttribute('aria-label', 'Apagar cámara');
  } catch {
    agregar('error', 'No pude encender la cámara. Revisa los permisos de tu sistema.');
  }
}

function fotoDeCamara() {
  if (!flujoCamara || !video.videoWidth) return null;
  const lienzo = document.createElement('canvas');
  const ancho = 640;
  lienzo.width = ancho;
  lienzo.height = Math.round((video.videoHeight / video.videoWidth) * ancho);
  lienzo.getContext('2d').drawImage(video, 0, 0, lienzo.width, lienzo.height);
  return lienzo.toDataURL('image/jpeg', 0.7).split(',')[1];
}

// ---------- Micrófono ----------

let flujoMicro = null;
let audioCtx = null;
let nivelPromedio = 0;

async function alternarMicro() {
  const btn = $('btnMicro');
  if (flujoMicro) {
    flujoMicro.getTracks().forEach((t) => t.stop());
    flujoMicro = null;
    if (audioCtx) audioCtx.close();
    audioCtx = null;
    $('microCaja').hidden = true;
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', 'Encender micrófono');
    return;
  }
  try {
    flujoMicro = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioCtx = new AudioContext();
    const analizador = audioCtx.createAnalyser();
    analizador.fftSize = 1024;
    audioCtx.createMediaStreamSource(flujoMicro).connect(analizador);
    const datos = new Float32Array(analizador.fftSize);
    const medir = () => {
      if (!flujoMicro) return;
      analizador.getFloatTimeDomainData(datos);
      let suma = 0;
      for (const v of datos) suma += v * v;
      const rms = Math.sqrt(suma / datos.length);
      nivelPromedio = nivelPromedio * 0.9 + rms * 0.1;
      $('nivelRelleno').style.width = `${Math.min(100, rms * 400)}%`;
      requestAnimationFrame(medir);
    };
    medir();
    $('microCaja').hidden = false;
    btn.setAttribute('aria-pressed', 'true');
    btn.setAttribute('aria-label', 'Apagar micrófono');
  } catch {
    agregar('error', 'No pude encender el micrófono. Revisa los permisos de tu sistema.');
  }
}

function describirRuido() {
  if (nivelPromedio < 0.01) return 'en silencio';
  if (nivelPromedio < 0.05) return 'con algo de ruido';
  return 'muy ruidoso, como si alguien hablara o hubiera música';
}

// ---------- Enviar ----------

async function enviar(e) {
  e.preventDefault();
  const texto = entrada.value.trim();
  if (!texto || ocupado) return;
  ocupado = true;
  btnEnviar.disabled = true;
  entrada.value = '';
  ajustarAltura();
  agregar('tu', texto);
  const escribiendo = agregar('yuna escribiendo', 'Yuna está escribiendo…');

  const r = await window.yuna.mensaje({
    texto,
    imagenBase64: fotoDeCamara(),
    microfono: Boolean(flujoMicro),
    ruido: flujoMicro ? describirRuido() : null
  });

  escribiendo.remove();
  if (r.error) {
    agregar('error', r.error);
  } else {
    ponerCara(r.cara);
    ponerPared(r.pared);
    agregar('yuna', r.mensaje);
    (r.archivosEscritos || []).forEach(avisoArchivo);
  }
  ocupado = false;
  btnEnviar.disabled = false;
  entrada.focus();
}

function ajustarAltura() {
  entrada.style.height = 'auto';
  entrada.style.height = `${Math.min(entrada.scrollHeight, 140)}px`;
}

entrada.addEventListener('input', ajustarAltura);
entrada.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    $('formulario').requestSubmit();
  }
});
$('formulario').addEventListener('submit', enviar);
$('btnCamara').addEventListener('click', alternarCamara);
$('btnMicro').addEventListener('click', alternarMicro);
$('btnCarpeta').addEventListener('click', () => window.yuna.abrirCarpeta());

// ---------- Ajustes ----------

const dialogo = $('ajustes');

async function abrirAjustes() {
  const a = await window.yuna.leerAjustes();
  $('campoNombre').value = a.nombreUsuario || '';
  $('campoClave').value = '';
  $('estadoClave').textContent = a.tieneClave ? 'Ya hay una clave guardada. Escribe otra solo si quieres cambiarla.' : 'Todavía no hay clave.';
  $('errorAjustes').textContent = '';
  dialogo.showModal();
}

async function guardarAjustes(clave) {
  const datos = { nombreUsuario: $('campoNombre').value };
  if (clave !== undefined) datos.apiKey = clave;
  const r = await window.yuna.guardarAjustes(datos);
  if (!r.ok) {
    $('errorAjustes').textContent = r.error;
    return;
  }
  $('modo').hidden = r.modo === 'real';
  dialogo.close();
  agregar('sistema', r.modo === 'real' ? 'Yuna está conectada. Ahora piensa por sí misma.' : 'Yuna está en modo demo.');
}

$('btnAjustes').addEventListener('click', abrirAjustes);
$('btnCancelar').addEventListener('click', () => dialogo.close());
$('btnBorrarClave').addEventListener('click', () => guardarAjustes(''));
$('formAjustes').addEventListener('submit', (e) => {
  e.preventDefault();
  const clave = $('campoClave').value.trim();
  guardarAjustes(clave ? clave : undefined);
});

// ---------- Cuando intentas cerrar ----------

window.yuna.alCerrar(() => {
  ponerCara('grieta');
  $('despedida').hidden = false;
});

// ---------- Inicio ----------

(async () => {
  const ini = await window.yuna.inicio();
  ponerCara(ini.cara || 'mascara');
  ponerPared(ini.pared);
  $('modo').hidden = ini.modo === 'real';
  for (const m of ini.historia) agregar(m.role === 'user' ? 'tu' : 'yuna', m.content);
  if (ini.historia.length) agregar('sistema', ini.ausencia ? `— estuviste fuera ${ini.ausencia} —` : '— de vuelta —');
  agregar('yuna', saludoLocal(ini));
  if (ini.modo === 'demo') {
    agregar('sistema', 'Modo demo: Yuna responde con frases guionadas. Pon tu clave de API en Ajustes para que piense de verdad.');
  }
  entrada.focus();
})();
