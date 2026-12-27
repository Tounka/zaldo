import {
  LIMITE_NOTA_CATEGORIZAR,
  TIPOS_CATEGORIZAR,
} from "../../../src/assets/funciones/ia/contratoCategorizar.js";
import { leerCuerpoJSON } from "./solicitud.js";

/* Valida la petición de POST /categorizar: solo nota corta y tipo de movimiento. */

const LIMITE_BYTES_CATEGORIZAR = 2 * 1024;

const limpiarLinea = (texto, limite) => String(texto ?? "")
  // eslint-disable-next-line no-control-regex
  .replace(/[\u0000-\u001f\u007f]/g, " ")
  .replace(/\s+/g, " ")
  .trim()
  .slice(0, limite);

/**
 * @returns {{ datos: { nota: string, tipoDeMovimiento: "gasto"|"ingreso" } } | { error: string }}
 */
export const leerSolicitudCategorizar = async (request) => {
  const { cuerpo, error } = await leerCuerpoJSON(request, LIMITE_BYTES_CATEGORIZAR);
  if (error) return { error };

  const nota = limpiarLinea(cuerpo?.nota, LIMITE_NOTA_CATEGORIZAR);
  if (nota.length < 2) return { error: "Falta la nota del movimiento." };

  const tipoCrudo = String(cuerpo?.tipoDeMovimiento || "gasto").trim().toLowerCase();
  const tipoDeMovimiento = TIPOS_CATEGORIZAR.includes(tipoCrudo) ? tipoCrudo : "gasto";

  return { datos: { nota, tipoDeMovimiento } };
};
