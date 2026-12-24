import Swal from "sweetalert2";
import { useAppStore } from "../stores/useAppStore";
import { festejarTopo } from "../stores/useTopoStore";
import { cerrarCuentaTemporal, reabrirCuentaTemporal } from "./firebase/cuentas";
import { puedeCerrarCuentaTemporal } from "./utils/cuentas";
import { formatearMonedaSegunPreferencia } from "./utils/moneda";
import { avisarBreve, avisarError } from "./utils/avisos";

/**
 * Pide confirmación (con nota de cierre opcional) y archiva una cuenta temporal
 * solo si su saldo está estrictamente en $0.00.
 * @returns {Promise<object | null>} La cuenta archivada si se cerró, o null.
 */
export const confirmarCierreCuentaTemporal = async (cuenta, uid) => {
  if (!cuenta?.id || !uid) return null;

  const validacion = puedeCerrarCuentaTemporal(cuenta);
  if (!validacion.puede) {
    await Swal.fire({
      icon: "info",
      title: "Debe estar en $0.00",
      text: `${validacion.motivo} Saldo actual: ${formatearMonedaSegunPreferencia(validacion.saldoTotal)}.`,
      confirmButtonText: "Entendido",
      confirmButtonColor: "#533b8f",
    });
    return null;
  }

  const { isConfirmed, value } = await Swal.fire({
    title: `¿Cerrar "${cuenta.nombre}"?`,
    text: "Se archivará en tu histórico de cuentas temporales y dejará de aparecer en /home. Todos sus movimientos se conservan.",
    icon: "question",
    input: "text",
    inputLabel: "Nota de cierre (opcional)",
    inputPlaceholder: "Ej. Compromiso liquidado con mi abuela",
    showCancelButton: true,
    confirmButtonText: "Sí, cerrar y archivar",
    cancelButtonText: "Cancelar",
    confirmButtonColor: "#533b8f",
    cancelButtonColor: "#6b6180",
    reverseButtons: true,
  });

  if (!isConfirmed) return null;

  const resultado = await cerrarCuentaTemporal(uid, cuenta.id, {
    notaCierre: value || "",
  });

  if (!resultado.ok) {
    avisarError(resultado.error || "No se pudo cerrar la cuenta temporal.");
    return null;
  }

  useAppStore.getState().setCuentas((prev) => prev.filter((item) => item.id !== cuenta.id));
  festejarTopo("celebrando", "¡Cuenta temporal archivada!");
  return resultado.cuenta;
};

/**
 * Pide confirmación y reactiva una cuenta temporal desde el histórico.
 * @returns {Promise<object | null>} La cuenta reactivada, o null.
 */
export const confirmarReaperturaCuentaTemporal = async (cuenta, uid) => {
  if (!cuenta?.id || !uid) return null;

  const { isConfirmed } = await Swal.fire({
    title: `¿Reabrir "${cuenta.nombre}"?`,
    text: "Volverá a aparecer como cuenta temporal activa en /home y en tus selectores.",
    icon: "question",
    showCancelButton: true,
    confirmButtonText: "Sí, reabrir",
    cancelButtonText: "Cancelar",
    confirmButtonColor: "#533b8f",
    cancelButtonColor: "#6b6180",
    reverseButtons: true,
  });

  if (!isConfirmed) return null;

  const resultado = await reabrirCuentaTemporal(uid, cuenta.id);
  if (!resultado.ok) {
    avisarError(resultado.error || "No se pudo reabrir la cuenta temporal.");
    return null;
  }

  useAppStore.getState().setCuentas((prev) => {
    if (prev.some((item) => item.id === cuenta.id)) {
      return prev.map((item) => (item.id === cuenta.id ? resultado.cuenta : item));
    }
    return [...prev, resultado.cuenta];
  });
  avisarBreve("Cuenta temporal reactivada");
  return resultado.cuenta;
};
