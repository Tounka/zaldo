import { ESQUEMA_CAPTURA } from "../../../src/assets/funciones/ia/contratoCaptura.js";
import { ESQUEMA_PRESENTACION } from "../../../src/assets/funciones/ia/analisis/esquema.js";
import { construirEsquemaTextos } from "../../../src/assets/funciones/ia/reportes/redaccion.js";
import { ESQUEMA_RESPUESTA_ABIERTA } from "../../../src/assets/funciones/ia/respuestaAbierta.js";
import { ESQUEMA_CATEGORIZAR } from "../../../src/assets/funciones/ia/contratoCategorizar.js";
import { PREFIJO_NOTA_APP } from "../../../src/assets/funciones/ia/memoriaConversacion.js";
import { leerUso } from "./consumo.js";

const URL_OPENAI = "https://api.openai.com/v1/chat/completions";

export class ErrorOpenAI extends Error {}

/*
 * Llamada común a OpenAI con Structured Outputs. Devuelve el JSON ya
 * parseado; cada ruta valida después que tenga sentido.
 */
/* Con imagen, el mensaje del usuario va en partes: texto + foto. */
const contenidoUsuario = (mensaje, imagen) => (imagen
  ? [
    { type: "text", text: mensaje },
    { type: "image_url", image_url: { url: imagen, detail: "high" } },
  ]
  : mensaje);

const pedirJSONAOpenAI = async ({
  env,
  instrucciones,
  mensaje,
  imagen = null,
  previos = [],
  nombreEsquema,
  esquema,
  estricto,
  esfuerzo,
  maxTokens,
  tiempoLimiteMs,
  alConsumir,
}) => {
  let respuesta;
  try {
    respuesta = await fetch(URL_OPENAI, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: env.OPENAI_MODELO,
        messages: [
          { role: "system", content: instrucciones },
          ...previos,
          { role: "user", content: contenidoUsuario(mensaje, imagen) },
        ],
        response_format: {
          type: "json_schema",
          json_schema: { name: nombreEsquema, strict: estricto, schema: esquema },
        },
        reasoning_effort: esfuerzo,
        // Incluye los tokens de razonamiento, no solo el JSON de salida.
        max_completion_tokens: maxTokens,
        // No guardar la conversación en OpenAI (contiene datos financieros).
        store: false,
      }),
      signal: AbortSignal.timeout(tiempoLimiteMs),
    });
  } catch (error) {
    throw new ErrorOpenAI(`Sin respuesta de OpenAI: ${error?.name || "error de red"}`);
  }

  if (!respuesta.ok) {
    // El cuerpo del error puede incluir el prompt; solo se registra el estado.
    throw new ErrorOpenAI(`OpenAI respondió ${respuesta.status}`);
  }

  const datos = await respuesta.json();
  // Se cobra aunque la respuesta no sirva (rechazo, incompleta, JSON inválido).
  alConsumir?.(leerUso(datos));
  const eleccion = datos?.choices?.[0];
  const contenido = eleccion?.message;

  if (contenido?.refusal) throw new ErrorOpenAI("OpenAI rechazó el mensaje");
  if (eleccion?.finish_reason === "length") throw new ErrorOpenAI("Respuesta incompleta");

  try {
    return JSON.parse(contenido?.content || "");
  } catch {
    throw new ErrorOpenAI("Respuesta sin JSON válido");
  }
};

/*
 * Captura: Structured Outputs en modo strict, la API garantiza que la
 * respuesta cumple ESQUEMA_CAPTURA (o devuelve un `refusal`). Aun así la app
 * la vuelve a validar con interpretarCaptura, porque cumplir el esquema no
 * significa que los ids o montos tengan sentido.
 */
/*
 * La pregunta anterior se reconstruye como un turno usuario → asistente con
 * la consulta, igual que la habría devuelto el modelo, más lo que se le respondió.
 */
const turnoPrevio = (anterior) => (anterior
  ? [
    { role: "user", content: anterior.mensaje },
    {
      role: "assistant",
      content: JSON.stringify({ capturas: [], despensa: null, salidaDespensa: null, altas: { instituciones: [], cuentas: [] }, pagosEmpleo: [], consulta: anterior.consulta, deshacer: null, respuesta: "", irA: null }),
    },
    ...(anterior.respuesta ? [{ role: "assistant", content: `${PREFIJO_NOTA_APP} Le respondí: ${anterior.respuesta}` }] : []),
  ]
  : []);

/* Memoria corta (memoriaConversacion.js): mensajes del usuario y notas de lo que la app hizo. */
const turnosDeHistorial = (historial) => historial.map(({ rol, texto }) => ({
  role: rol === "usuario" ? "user" : "assistant",
  content: texto,
}));

export const pedirCapturaAOpenAI = async ({ env, instrucciones, mensaje, imagen = null, anterior = null, historial = [], alConsumir }) => {
  const resultado = await pedirJSONAOpenAI({
    env,
    alConsumir,
    instrucciones,
    mensaje,
    imagen,
    previos: [...turnosDeHistorial(historial), ...turnoPrevio(anterior)],
    nombreEsquema: "captura_zaldo",
    esquema: ESQUEMA_CAPTURA,
    estricto: true,
    esfuerzo: env.OPENAI_ESFUERZO || "high",
    // Un ticket largo trae hasta 40 renglones: más salida y más tiempo de lectura.
    maxTokens: imagen ? 20000 : 14000,
    // El razonamiento tarda más que una respuesta directa.
    tiempoLimiteMs: imagen ? 90000 : 60000,
  });

  if (!Array.isArray(resultado?.capturas)) throw new ErrorOpenAI("Respuesta sin capturas");
  return {
    capturas: resultado.capturas,
    despensa: resultado.despensa ?? null,
    salidaDespensa: resultado.salidaDespensa ?? null,
    altas: resultado.altas ?? { instituciones: [], cuentas: [] },
    pagosEmpleo: Array.isArray(resultado.pagosEmpleo) ? resultado.pagosEmpleo : [],
    consulta: resultado.consulta ?? null,
    deshacer: resultado.deshacer ?? null,
    respuesta: typeof resultado.respuesta === "string" ? resultado.respuesta : "",
    irA: resultado.irA ?? null,
  };
};

/*
 * Análisis: una presentación completa con esfuerzo alto, así que tarda y
 * gasta más. ESQUEMA_PRESENTACION no cumple las reglas del modo strict
 * (campos opcionales), por eso va sin strict y el Worker la valida después
 * con validarPresentacion.
 */
export const pedirAnalisisAOpenAI = ({ env, instrucciones, mensaje, alConsumir }) => pedirJSONAOpenAI({
  env,
  alConsumir,
  instrucciones,
  mensaje,
  nombreEsquema: "presentacion_zaldo",
  esquema: ESQUEMA_PRESENTACION,
  estricto: false,
  esfuerzo: env.OPENAI_ESFUERZO_ANALISIS || "high",
  maxTokens: 40000,
  tiempoLimiteMs: 240000,
});

/*
 * Reporte: la IA solo redacta textos cortos (títulos, puntos y
 * recomendaciones) sobre cifras ya calculadas. Esquema strict armado según el
 * reporte, esfuerzo medio y poco tiempo: si falla, la app usa sus textos.
 */
export const pedirRedaccionReporteAOpenAI = ({ env, reporte, instrucciones, mensaje, alConsumir }) => pedirJSONAOpenAI({
  env,
  alConsumir,
  instrucciones,
  mensaje,
  nombreEsquema: `reporte_${reporte}`,
  esquema: construirEsquemaTextos(reporte),
  estricto: true,
  esfuerzo: env.OPENAI_ESFUERZO_REPORTE || "medium",
  maxTokens: 8000,
  tiempoLimiteMs: 45000,
});

/*
 * Respuesta amplia: la IA razona sobre el panorama de todos los módulos. Es
 * texto corto con esquema strict; la app y el Worker validan las cifras.
 */
export const pedirRespuestaAbiertaAOpenAI = ({ env, instrucciones, mensaje, alConsumir }) => pedirJSONAOpenAI({
  env,
  alConsumir,
  instrucciones,
  mensaje,
  nombreEsquema: "respuesta_abierta_zaldo",
  esquema: ESQUEMA_RESPUESTA_ABIERTA,
  estricto: true,
  esfuerzo: env.OPENAI_ESFUERZO_RESPUESTA || "high",
  maxTokens: 20000,
  tiempoLimiteMs: 90000,
});

/*
 * Categorización rápida de un movimiento desde su nota. Salida mínima en modo
 * strict y poco tiempo: si falla, el usuario elige la categoría a mano.
 */
export const pedirCategorizacionAOpenAI = ({ env, instrucciones, mensaje, alConsumir }) => pedirJSONAOpenAI({
  env,
  alConsumir,
  instrucciones,
  mensaje,
  nombreEsquema: "categorizar_movimiento_zaldo",
  esquema: ESQUEMA_CATEGORIZAR,
  estricto: true,
  esfuerzo: env.OPENAI_ESFUERZO_CATEGORIZAR || "low",
  maxTokens: 1000,
  tiempoLimiteMs: 12000,
});
