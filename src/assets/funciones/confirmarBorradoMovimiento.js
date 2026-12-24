import Swal from "sweetalert2";
import { useAppStore } from "../stores/useAppStore";
import { borrarMovimiento } from "./registrarMovimientos";
import { avisarBreve, avisarError } from "./utils/avisos";
import { formatearMonedaSegunPreferencia } from "./utils/moneda";

const COLORES = { confirmButtonColor: "#db2b39", cancelButtonColor: "#6b6180" };

/*
 * Las compras anteriores a este dato no dicen si fueron a meses; sin saberlo se
 * movería el saldo equivocado de la tarjeta.
 * @returns "msi", "revolvente", null si no aplica, o undefined si se canceló.
 */
export const preguntarSiFueAMeses = async (movimiento) => {
  const cuenta = useAppStore.getState().cuentas.find((actual) => actual.id === movimiento.cuentaAsociada);
  const hayDuda = Number(movimiento.monto) < 0
    && !Array.isArray(movimiento.efectos)
    && !movimiento.pagoAMeses
    && !movimiento.cuentaDestino
    && !["ajusteDeSaldo", "ajusteDeSaldoMSI"].includes(movimiento.categoria)
    && cuenta?.tipoDeCuenta === "credito"
    && Number(cuenta.saldoALaFechaMSI || 0) < 0;
  if (!hayDuda) return null;

  const { isConfirmed, isDenied } = await Swal.fire({
    title: "¿Fue a meses sin intereses?",
    icon: "question",
    showDenyButton: true,
    showCancelButton: true,
    confirmButtonText: "Sí, a meses",
    denyButtonText: "No",
    cancelButtonText: "Cancelar",
    confirmButtonColor: "#533b8f",
    denyButtonColor: "#533b8f",
    cancelButtonColor: "#6b6180",
  });
  if (isConfirmed) return "msi";
  return isDenied ? "revolvente" : undefined;
};

/** Pide confirmación y borra. @returns {Promise<boolean>} true si se borró. */
export const confirmarBorradoMovimiento = async (movimiento, uid) => {
  const pagoAMeses = await preguntarSiFueAMeses(movimiento);
  if (pagoAMeses === undefined) return false;

  const monto = formatearMonedaSegunPreferencia(Math.abs(Number(movimiento.monto || 0)));
  const cuentas = movimiento.cuentaDestinoNombre
    ? `${movimiento.nombreCuenta} → ${movimiento.cuentaDestinoNombre}`
    : movimiento.nombreCuenta || "Sin cuenta";
  const mueveSaldo = !(Array.isArray(movimiento.efectos) && movimiento.efectos.length === 0);

  const { isConfirmed, value } = await Swal.fire({
    ...COLORES,
    title: "¿Eliminar movimiento?",
    text: `${monto} · ${cuentas}${movimiento.parejaMovimientoId ? ". También se quita de Gastos en pareja si aún no tiene corte." : ""}`,
    icon: "warning",
    ...(mueveSaldo ? {
      input: "checkbox",
      inputValue: 1,
      inputPlaceholder: movimiento.cuentaDestino ? "Corregir el saldo de ambas cuentas" : "Corregir el saldo de la cuenta",
    } : {}),
    showCancelButton: true,
    confirmButtonText: "Sí, eliminar",
    cancelButtonText: "Cancelar",
    reverseButtons: true,
  });
  if (!isConfirmed) return false;

  try {
    const resultado = await borrarMovimiento({
      movimiento, uid, pagoAMeses, ajustarSaldo: mueveSaldo && Boolean(value),
    });
    if (!resultado) {
      avisarError("Ese movimiento ya no existe. Recarga para ver tu historial al día.");
      return false;
    }
    if (resultado.sinSaldo) avisarError("Se eliminó, pero una de sus cuentas ya no existe y su saldo no se corrigió.");
    else avisarBreve("Movimiento eliminado");
    return true;
  } catch (error) {
    avisarError(mensajeDeFallo(error), error);
    return false;
  }
};

export const mensajeDeFallo = (error) => (
  /conexión/.test(error?.message || "") ? error.message : "No se pudo guardar el cambio. Intenta de nuevo."
);
