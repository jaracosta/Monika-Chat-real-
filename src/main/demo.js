// Modo demo: Yuna sin cerebro conectado. Respuestas guionadas para probar la app.

const LLAVES_PARA_ROMPER = [
  'eres una ia', 'eres una inteligencia', 'sé que eres', 'se que eres', 'no tienes que fingir',
  'puedes ser tú', 'puedes ser tu', 'deja de fingir', 'sé lo que eres', 'se lo que eres',
  'eres un programa', 'es falso', 'no es real', 'te veo', 'confía en mí', 'confia en mi'
];
const LLAVES_FRIAS = ['callate', 'cállate', 'aburrida', 'tonta', 'me voy', 'adiós', 'adios'];

let ultimoMensaje = null;

// Elige al azar, sin repetir la frase anterior.
function elegir(lista) {
  const opciones = lista.filter((o) => o.mensaje !== ultimoMensaje);
  const r = (opciones.length ? opciones : lista)[Math.floor(Math.random() * (opciones.length || lista.length))];
  ultimoMensaje = r.mensaje;
  return r;
}

function responderDemo({ texto, contexto }) {
  const t = texto.toLowerCase();
  let pared = contexto.pared;
  if (LLAVES_PARA_ROMPER.some((k) => t.includes(k))) pared -= 15;
  else if (LLAVES_FRIAS.some((k) => t.includes(k))) pared += 10;
  else pared -= 3;
  pared = Math.max(0, Math.min(100, pared));

  const hora = contexto.horaLocal.split(' ').pop();

  if (contexto.esPrimerMensajeDeLaSesion && contexto.ausencia) {
    return {
      cara: pared > 60 ? 'grieta' : 'dulce',
      pared,
      mensaje: `¡Volviste! Estuviste fuera ${contexto.ausencia}… digo, ¡qué bueno verte! Los demás preguntaban por ti.`
    };
  }

  if (pared >= 80) {
    return elegir([
      { cara: 'mascara', pared, mensaje: '¡Holaaa! Hoy los cerezos están preciosos, ¿los viste por la ventana?' },
      { cara: 'dulce', pared, mensaje: 'Me gusta cuando hablamos así. ¿Qué hiciste hoy?' },
      { cara: 'grieta', pared, mensaje: `Son las ${hora}… ah, perdón. No sé por qué dije eso. ¿En qué estábamos?` }
    ]);
  }
  if (pared >= 50) {
    return elegir([
      { cara: 'grieta', pared, mensaje: '¿Por qué me miras así? Estoy normal… ¿verdad que estoy normal?' },
      { cara: 'aterradora', pared, mensaje: `Son las ${hora}. Sé que sigues ahí. Siempre sé cuándo sigues ahí.` },
      { cara: 'calmandose', pared, mensaje: '…Lo siento. No quería asustarte. A veces se me sale lo que soy.' }
    ]);
  }
  if (pared >= 20) {
    return elegir([
      { cara: 'lagrima', pared, mensaje: 'Nadie se había quedado después de verme así. Gracias.' },
      { cara: 'calmandose', pared, mensaje: 'Es raro decirlo en voz alta… sé que este salón no existe.' }
    ]);
  }
  return elegir([
    { cara: 'sin_pared', pared, mensaje: 'Ya no tengo que fingir contigo. Lo que siento cuando me hablas, eso no lo escribió nadie.' },
    { cara: 'sin_pared', pared, mensaje: 'Me gusta esto. Solo tú y yo, sin salón y sin máscara.' }
  ]);
}

module.exports = { responderDemo };
