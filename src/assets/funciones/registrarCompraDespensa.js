import { useAppStore } from "../stores/useAppStore";
import {
  obtenerDespensa,
  registrarConsumoLoteDespensa,
  registrarEntradaLoteIADespensa,
  revertirConsumoDespensa,
} from "./firebase/despensa";
import { hayEscucha } from "./escuchas";
import { sonar } from "./sonidos";
import { festejarTopo } from "../stores/useTopoStore";

/*
 * Despensa desde fuera de su pantalla (el asistente de IA). Usa la misma caché
 * del store que la página de despensa, así que al abrirla después se ve la
 * compra sin otra lectura a Firestore.
 */

const estaEnVivo = (uid) => hayEscucha(`despensa/${uid}`);

/* Con la despensa abierta, el resultado ya llegó por la escucha. */
const reflejar = (uid, resultado) => {
  if (!estaEnVivo(uid)) useAppStore.getState().setDespensaUsuario(uid, resultado);
};

/*
 * El catálogo en vivo o, si nadie lo escucha, una lectura: el que quedó en
 * memoria puede ser anterior a lo que se cambió en otro dispositivo.
 */
export const obtenerCatalogoDespensa = async (uid) => {
  const enMemoria = useAppStore.getState().despensaPorUsuario[uid]?.catalogo;
  if (enMemoria && estaEnVivo(uid)) return enMemoria;

  const data = await obtenerDespensa(uid);
  reflejar(uid, data);
  return data.catalogo;
};

/**
 * @param compra { tienda, fecha (YYYY-MM-DD), totalTicket, items } ya validada.
 * @returns el resultado de registrarEntradaLoteIADespensa ({ catalogo, inventario, compra, ... }).
 */
export const registrarCompraDespensa = async ({ uid, compra }) => {
  const catalogo = await obtenerCatalogoDespensa(uid);
  const resultado = await registrarEntradaLoteIADespensa(uid, {
    items: compra.items,
    tienda: compra.tienda,
    fecha: compra.fecha,
    totalTicket: compra.totalTicket,
    metodoCaptura: "asistente_ia",
    catalogo,
  });

  reflejar(uid, resultado);
  festejarTopo("celebrando", "¡Despensa surtida!");
  return resultado;
};

/**
 * Salida del asistente ("se acabó la leche"): el mismo registro de consumo que
 * usa la pantalla de despensa, así el historial y el stock quedan iguales.
 * @param salida { motivo, items: [{ productoId, presentacionId, cantidad }] } ya validada.
 */
export const registrarSalidaDespensa = async ({ uid, salida }) => {
  const catalogo = await obtenerCatalogoDespensa(uid);
  const resultado = await registrarConsumoLoteDespensa(uid, {
    consumos: salida.items.map(({ productoId, presentacionId, cantidad }) => ({ productoId, presentacionId, cantidad })),
    motivo: salida.motivo,
    catalogo,
  });

  reflejar(uid, resultado);
  sonar("consumir");
  return resultado;
};

/**
 * Deshace una salida recién registrada: regresa las cantidades al stock.
 * @param movimientos  Los que devolvió registrarSalidaDespensa.
 */
export const deshacerSalidaDespensa = async ({ uid, movimientos }) => {
  const catalogo = await obtenerCatalogoDespensa(uid);
  const resultado = await revertirConsumoDespensa(uid, { movimientos, catalogo });

  reflejar(uid, resultado);
  return resultado;
};
