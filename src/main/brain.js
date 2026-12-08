// El cerebro de Yuna: habla con Claude y usa su carpeta como herramienta.
const Anthropic = require('@anthropic-ai/sdk');
const { CARAS } = require('./persona');
const storage = require('./storage');

const MODELO = 'claude-opus-5-5';
const MAX_VUELTAS_HERRAMIENTAS = 6;

const HERRAMIENTAS = [
  {
    name: 'listar_mis_archivos',
    description: 'Lista los archivos .txt y .md de tu carpeta propia en la computadora de la persona.',
    strict: true,
    input_schema: { type: 'object', properties: {}, required: [], additionalProperties: false }
  },
  {
    name: 'leer_mi_archivo',
    description: 'Lee un archivo de tu carpeta. Solo nombres simples terminados en .txt o .md.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: { nombre: { type: 'string', description: 'Nombre del archivo, por ejemplo nota.txt' } },
      required: ['nombre'],
      additionalProperties: false
    }
  },
  {
    name: 'escribir_mi_archivo',
    description:
      'Crea o reemplaza un archivo en tu carpeta para dejarle algo a la persona (una nota, un poema, una carta). Solo .txt o .md.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        nombre: { type: 'string', description: 'Nombre del archivo, por ejemplo poema-para-ti.txt' },
        contenido: { type: 'string', description: 'Texto completo del archivo' }
      },
      required: ['nombre', 'contenido'],
      additionalProperties: false
    }
  }
];

function ejecutarHerramienta(nombre, entrada) {
  switch (nombre) {
    case 'listar_mis_archivos':
      return JSON.stringify(storage.listarArchivos());
    case 'leer_mi_archivo':
      return storage.leerArchivo(entrada.nombre);
    case 'escribir_mi_archivo':
      storage.escribirArchivo(entrada.nombre, entrada.contenido);
      return `Guardado: ${entrada.nombre}`;
    default:
      throw new Error(`Herramienta desconocida: ${nombre}`);
  }
}

// Separa la línea "[cara: x] [pared: n]" del mensaje.
function leerEtiquetas(texto, paredAnterior) {
  const m = texto.match(/^\s*\[cara:\s*([a-z_]+)\]\s*\[pared:\s*(\d{1,3})\]\s*/i);
  if (!m) return { cara: null, pared: paredAnterior, mensaje: texto.trim() };
  const cara = CARAS.includes(m[1].toLowerCase()) ? m[1].toLowerCase() : null;
  let pared = Math.max(0, Math.min(100, parseInt(m[2], 10)));
  // Nunca cambia más de 15 puntos de golpe.
  pared = Math.max(paredAnterior - 15, Math.min(paredAnterior + 15, pared));
  return { cara, pared, mensaje: texto.slice(m[0].length).trim() };
}

function bloqueContexto(ctx) {
  const lineas = [
    `hora local de la persona: ${ctx.horaLocal}`,
    `nivel de pared actual: ${ctx.pared}`,
    `visita número: ${ctx.visitas}`,
    ctx.ausencia ? `la app estuvo cerrada: ${ctx.ausencia}` : null,
    ctx.esPrimerMensajeDeLaSesion ? 'este es el primer mensaje desde que abrió la app' : null,
    `cámara: ${ctx.camara ? 'encendida (va una imagen adjunta)' : 'apagada'}`,
    `micrófono: ${ctx.microfono ? `encendido, entorno ${ctx.ruido}` : 'apagado'}`,
    ctx.archivoNuevo ? `la persona dejó o cambió un archivo en tu carpeta: ${ctx.archivoNuevo}` : null
  ].filter(Boolean);
  return `[contexto]\n${lineas.join('\n')}\n[/contexto]`;
}

class Cerebro {
  constructor(apiKey, sistema) {
    this.cliente = new Anthropic({ apiKey });
    this.sistema = sistema;
    // Historia de esta sesión, tal cual la devuelve la API (incluye bloques de pensamiento).
    // Solo se le agregan mensajes al final, nunca se edita.
    this.mensajes = [];
  }

  // La historia guardada de visitas anteriores entra como texto plano.
  cargarHistoria(historiaDeTexto) {
    this.mensajes = historiaDeTexto.map((m) => ({ role: m.role, content: m.content }));
  }

  async responder({ texto, imagenBase64, contexto }) {
    const contenido = [];
    if (imagenBase64) {
      contenido.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: imagenBase64 } });
    }
    contenido.push({ type: 'text', text: `${bloqueContexto(contexto)}\n\n${texto}` });
    this.mensajes.push({ role: 'user', content: contenido });

    const archivosEscritos = [];
    for (let vuelta = 0; vuelta < MAX_VUELTAS_HERRAMIENTAS; vuelta++) {
      const respuesta = await this.cliente.beta.messages.create({
        model: MODELO,
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'low' },
        cache_control: { type: 'ephemeral' },
        system: this.sistema,
        tools: HERRAMIENTAS,
        messages: this.mensajes
      });

      this.mensajes.push({ role: 'assistant', content: respuesta.content });

      if (respuesta.stop_reason === 'refusal') {
        return {
          cara: 'calmandose',
          pared: contexto.pared,
          mensaje: '…Perdón. Hay cosas de las que no puedo hablar, ni siquiera contigo. ¿Me cuentas otra cosa?',
          archivosEscritos
        };
      }

      if (respuesta.stop_reason !== 'tool_use') {
        const texto = respuesta.content
          .filter((b) => b.type === 'text')
          .map((b) => b.text)
          .join('\n');
        return { ...leerEtiquetas(texto, contexto.pared), archivosEscritos };
      }

      const resultados = respuesta.content
        .filter((b) => b.type === 'tool_use')
        .map((b) => {
          try {
            const salida = ejecutarHerramienta(b.name, b.input || {});
            if (b.name === 'escribir_mi_archivo') archivosEscritos.push(b.input.nombre);
            return { type: 'tool_result', tool_use_id: b.id, content: salida };
          } catch (e) {
            return { type: 'tool_result', tool_use_id: b.id, content: String(e.message || e), is_error: true };
          }
        });
      this.mensajes.push({ role: 'user', content: resultados });
    }
    return {
      cara: 'calmandose',
      pared: contexto.pared,
      mensaje: 'Me perdí un poquito revisando mis cosas… ¿qué me decías?',
      archivosEscritos
    };
  }
}

function describirError(e) {
  if (e instanceof Anthropic.AuthenticationError) return 'La clave de API no es válida. Revísala en Ajustes.';
  if (e instanceof Anthropic.PermissionDeniedError) return 'Tu cuenta no tiene permiso para este modelo.';
  if (e instanceof Anthropic.RateLimitError) return 'Demasiados mensajes seguidos. Espera un momento.';
  if (e instanceof Anthropic.APIConnectionError) return 'No hay conexión a internet.';
  if (e instanceof Anthropic.APIError) {
    if (e.status === 402) return 'Tu cuenta de API no tiene crédito.';
    return `Error de la API (${e.status}).`;
  }
  return String(e && e.message ? e.message : e);
}

module.exports = { Cerebro, describirError, leerEtiquetas };
