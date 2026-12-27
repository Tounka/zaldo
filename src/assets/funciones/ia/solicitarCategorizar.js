import { auth } from "../firebase/dbFirebase";
import { URL_CAPTURA_IA } from "./solicitarCaptura";
import {
  interpretarCategorizacion,
  LIMITE_NOTA_CATEGORIZAR,
} from "./contratoCategorizar.js";

/*
 * Cliente de POST /categorizar (mismo Worker que la captura). La URL sale de
 * VITE_CAPTURA_IA_URL cambiando /captura por /categorizar.
 *
 * Incluye una caché corta en memoria por (tipo, nota normalizada) para no
 * volver a consultar la IA si la persona borra y vuelve a escribir lo mismo.
 */

const URL_CATEGORIZAR_IA = (() => {
  if (!URL_CAPTURA_IA) return "";
  try {
    return new URL("categorizar", URL_CAPTURA_IA).toString();
  } catch {
    return "";
  }
})();

const TIEMPO_LIMITE_MS = 14000;
const MAX_CACHE = 100;
const cache = new Map();

const claveCache = (nota, tipo) => `${tipo}:${String(nota || "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/\s+/g, " ")
  .trim()
  .toLowerCase()}`;

export class ErrorCategorizarIA extends Error {}

/**
 * @returns {Promise<{ categoria: string, confianza: "alta"|"media"|"baja", motivo: string }>}
 * @throws ErrorCategorizarIA con mensaje corto para la UI.
 */
export const solicitarCategorizar = async ({ nota, tipoDeMovimiento = "gasto", signal } = {}) => {
  const texto = String(nota || "").replace(/\s+/g, " ").trim().slice(0, LIMITE_NOTA_CATEGORIZAR);
  if (texto.length < 2) throw new ErrorCategorizarIA("Escribe una nota más descriptiva.");

  const tipo = tipoDeMovimiento === "ingreso" ? "ingreso" : "gasto";
  const clave = claveCache(texto, tipo);
  if (cache.has(clave)) return cache.get(clave);

  if (!URL_CATEGORIZAR_IA) throw new ErrorCategorizarIA("La IA no está configurada.");
  const usuario = auth.currentUser;
  if (!usuario) throw new ErrorCategorizarIA("Inicia sesión para usar la IA.");

  const combinada = signal
    ? AbortSignal.any([signal, AbortSignal.timeout(TIEMPO_LIMITE_MS)])
    : AbortSignal.timeout(TIEMPO_LIMITE_MS);

  let respuesta;
  try {
    respuesta = await fetch(URL_CATEGORIZAR_IA, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${await usuario.getIdToken()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ nota: texto, tipoDeMovimiento: tipo }),
      signal: combinada,
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new ErrorCategorizarIA(error?.name === "TimeoutError"
      ? "La IA tardó demasiado."
      : "Sin conexión con la IA.");
  }

  if (respuesta.status === 403) throw new ErrorCategorizarIA("Tu cuenta no tiene acceso a la IA.");
  if (respuesta.status === 429) throw new ErrorCategorizarIA("Espera un momento antes de volver a sugerir.");
  if (!respuesta.ok) throw new ErrorCategorizarIA("No se pudo sugerir la categoría.");

  let json;
  try {
    json = await respuesta.json();
  } catch {
    throw new ErrorCategorizarIA("Respuesta inválida de la IA.");
  }

  const validada = interpretarCategorizacion(json, { tipo });
  if (cache.size >= MAX_CACHE) {
    const primera = cache.keys().next().value;
    cache.delete(primera);
  }
  cache.set(clave, validada);
  return validada;
};
