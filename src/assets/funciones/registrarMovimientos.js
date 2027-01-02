import { useAppStore } from "../stores/useAppStore";
import {
  cambiarMovimiento, construirEdicion, construirMovimiento, construirTransferencia, guardarMovimientos,
} from "./firebase/movimientos";
import { convertirADatosFecha, fechaLocalISO } from "./utils/fechas";
import { formatearMonedaSegunPreferencia } from "./utils/moneda";
import { recordarUltimaCuentaUsada, registrarUsoCategoria } from "./utils/preferenciasCaptura";
import { avisarError } from "./utils/avisos";
import { festejarTopo } from "../stores/useTopoStore";
import { eliminarMovimientoParejaSiSinCorte, sincronizarGastoDesdePersonal } from "./firebase/pareja";
import { indiceDeMovimiento, quitarMovimiento, reemplazarMovimiento } from "./movimientosCalculos";
import { hayEscucha } from "./escuchas";

/*
 * Único camino para crear, corregir o borrar un movimiento y mover los saldos
 * de sus cuentas. Lo usan los modales y el asistente de IA, así que cualquier
 * regla nueva sobre saldos va aquí y no en cada pantalla.
 */

const claveDeMes = (movimiento) => {
  const { anio, mes } = convertirADatosFecha(movimiento.fechaMovimiento.toDate());
  return `${anio}${mes}`;
};

/*
 * Solo se toca un mes que ya se leyó: crear aquí uno nuevo haría creer a la
 * pantalla que ese único movimiento es el mes completo.
 */
const cambiarMesEnCache = (movimiento, cambiar) => {
  const clave = claveDeMes(movimiento);
  useAppStore.getState().setMovimientos((prev) => (
    prev?.[clave] ? { ...prev, [clave]: cambiar(prev[clave]) } : prev
  ));
};

/* La escucha del mes puede haberlo traído ya: no se agrega dos veces. */
export const agregarACacheMovimientos = (movimiento) => (
  cambiarMesEnCache(movimiento, (lista) => (
    indiceDeMovimiento(lista, movimiento) === -1 ? [...lista, movimiento] : lista
  ))
);

const actualizarCuentasEnStore = (cambiosPorId) => {
  if (Object.keys(cambiosPorId).length === 0) return;
  useAppStore.getState().setCuentas((prev) => prev.map((cuenta) => (
    cambiosPorId[cuenta.id] ? { ...cuenta, ...cambiosPorId[cuenta.id] } : cuenta
  )));
};

const cuentaVigente = (cuenta) => (
  useAppStore.getState().cuentas.find((actual) => actual.id === cuenta.id) || cuenta
);

const guardarYReflejar = async (datos) => {
  try {
    const resultado = await guardarMovimientos(datos);
    resultado.movimientos.forEach(agregarACacheMovimientos);
    // En vivo ya llegó el saldo, incluido lo que otro dispositivo haya movido a la vez.
    if (!hayEscucha(`cuentas/${datos.uid}`)) actualizarCuentasEnStore(resultado.cambiosPorCuenta);
    return resultado;
  } catch (error) {
    avisarError("No se pudo guardar el movimiento. Intenta de nuevo.", error);
    return null;
  }
};

/**
 * @param valores  Valores del formulario de movimiento (monto como texto o número).
 * @param cuenta   Cuenta completa donde se registra.
 * @param festejar false si quien llama festeja por su cuenta (p. ej. un abono).
 * @param agregarAlLote Escrituras que deben entrar junto con el movimiento, o no entra nada.
 * @returns {{ movimiento, cuenta } | null} cuenta = cuenta con el saldo nuevo.
 */
export const registrarMovimiento = async ({
  valores, cuenta: cuentaElegida, uid, festejar = true, agregarAlLote = null,
}) => {
  const cuenta = cuentaVigente(cuentaElegida);
  const values = { ...valores, cuentaAsociada: cuenta.id, nombreCuenta: cuenta.nombre };

  const resultado = await guardarYReflejar({
    uid,
    movimientos: [construirMovimiento(values, cuenta)],
    cuentas: { [cuenta.id]: cuenta },
    agregarAlLote,
  });
  if (!resultado) return null;

  // Atajos para la próxima captura: cuenta usada y frecuencia de categoría.
  recordarUltimaCuentaUsada(cuenta.id);
  registrarUsoCategoria(values.categoria);

  if (festejar) {
    festejarTopo(...(values.tipoDeMovimiento === "ingreso"
      ? ["celebrando", "¡Entró dinero!"]
      : ["feliz", "¡Gasto anotado!"]));
  }

  return {
    movimiento: resultado.movimientos[0],
    cuenta: { ...cuenta, ...resultado.cambiosPorCuenta[cuenta.id] },
  };
};

/**
 * Registra varios movimientos de una misma cuenta en un solo lote.
 * @param afectarSaldo false para dejarlos solo en el historial.
 * @returns {{ movimientos, cuenta } | null}
 */
export const registrarMovimientosEnLote = async ({
  lista, cuenta: cuentaElegida, uid, afectarSaldo = true, agregarAlLote = null,
}) => {
  const cuenta = cuentaVigente(cuentaElegida);
  const resultado = await guardarYReflejar({
    uid,
    movimientos: lista.map((valores) => construirMovimiento(
      { ...valores, cuentaAsociada: cuenta.id, nombreCuenta: cuenta.nombre },
      cuenta,
    )),
    cuentas: { [cuenta.id]: cuenta },
    afectarSaldo,
    agregarAlLote,
  });
  if (!resultado) return null;
  return {
    movimientos: resultado.movimientos,
    cuenta: { ...cuenta, ...resultado.cambiosPorCuenta[cuenta.id] },
  };
};

/**
 * Transferencia o pago de tarjeta entre dos cuentas de la persona. La categoría
 * se deduce del destino si no se indica: pagar un crédito es "pagoTarjeta".
 * @param comision  Se guarda aparte, como gasto real de la cuenta de origen.
 * @returns {{ cuentaOrigen, cuentaDestino, movimiento } | null}
 */
export const registrarMovimientoEntreCuentas = async ({
  cuentaOrigen: origenElegido,
  cuentaDestino: destinoElegido,
  monto,
  nota = "",
  categoria = null,
  fechaMovimiento = "",
  comision = 0,
  uid,
}) => {
  const cuentaOrigen = cuentaVigente(origenElegido);
  const cuentaDestino = cuentaVigente(destinoElegido);
  if (cuentaOrigen.id === cuentaDestino.id) return null;
  const esPago = cuentaDestino.tipoDeCuenta === "credito";

  const movimientos = [construirTransferencia({
    cuentaOrigen,
    cuentaDestino,
    monto,
    nota,
    fechaMovimiento,
    categoria: categoria || (esPago ? "pagoTarjeta" : "transferencia"),
  })];
  if (Number(comision) > 0) {
    movimientos.push(construirMovimiento({
      tipoDeMovimiento: "gasto",
      monto: comision,
      cuentaAsociada: cuentaOrigen.id,
      nombreCuenta: cuentaOrigen.nombre,
      categoria: "servicios",
      nota: `Comisión · ${cuentaOrigen.nombre} a ${cuentaDestino.nombre}`,
      fechaMovimiento,
      esPersonal: true,
    }, cuentaOrigen));
  }

  const resultado = await guardarYReflejar({
    uid,
    movimientos,
    cuentas: { [cuentaOrigen.id]: cuentaOrigen, [cuentaDestino.id]: cuentaDestino },
  });
  if (!resultado) return null;

  festejarTopo(...(esPago ? ["celebrando", "¡Tarjeta pagada!"] : ["moneda", "Dinero movido"]));

  return {
    cuentaOrigen: { ...cuentaOrigen, ...resultado.cambiosPorCuenta[cuentaOrigen.id] },
    cuentaDestino: { ...cuentaDestino, ...resultado.cambiosPorCuenta[cuentaDestino.id] },
    movimiento: resultado.movimientos[0],
  };
};

/* Lleva una cuenta al saldo indicado y deja en el historial la diferencia. */
export const registrarAjusteSaldo = async ({ cuenta: cuentaElegida, saldo, saldoMSI, uid }) => {
  const cuenta = cuentaVigente(cuentaElegida);
  const ajuste = (monto, categoria, nota) => (Math.abs(monto) >= 0.005
    ? [construirMovimiento({ monto, cuentaAsociada: cuenta.id, nombreCuenta: cuenta.nombre, categoria, nota })]
    : []);
  const movimientos = [
    ...ajuste(Number(saldo) - Number(cuenta.saldoALaFecha || 0), "ajusteDeSaldo", "Ajuste de saldo"),
    ...ajuste(Number(saldoMSI) - Number(cuenta.saldoALaFechaMSI || 0), "ajusteDeSaldoMSI", "Ajuste de saldo MSI"),
  ];
  if (movimientos.length === 0) return true;
  return Boolean(await guardarYReflejar({ uid, movimientos, cuentas: { [cuenta.id]: cuenta } }));
};

const reflejarCorreccionEnPareja = async (anterior, nuevo) => {
  const { parejaId, parejaMovimientoId: movId } = nuevo;
  if (!parejaId || !movId) return;
  const conFecha = (mov) => ({ ...mov, fechaISO: fechaLocalISO(mov.fechaMovimiento.toDate()) });
  try {
    if (Number(nuevo.monto) >= 0) throw new Error("El movimiento dejó de ser un gasto.");
    const sincronizado = await sincronizarGastoDesdePersonal({
      parejaId, movId, anterior: conFecha(anterior), nuevo: conFecha(nuevo),
    });
    if (!sincronizado) avisarError("Se corrigió en tu cuenta, pero en Pareja ese gasto ya está en un corte y se quedó como estaba.");
  } catch (error) {
    avisarError("Se corrigió en tu cuenta, pero no en Pareja. Corrígelo también ahí.", error);
  }
};

/**
 * Corrige un movimiento ya guardado y mueve la diferencia en sus cuentas.
 * Lanza si no se pudo guardar.
 * @param valores     Solo lo que cambia (monto, tipo, fecha, nota, marcas...).
 * @param pagoAMeses  "msi" si es una compra vieja a meses que no lo tenía anotado.
 * @returns el movimiento como quedó, o null si ya no existe.
 */
export const corregirMovimiento = async ({ movimiento, valores, uid, pagoAMeses = null }) => {
  const resultado = await cambiarMovimiento({
    uid, original: movimiento, construir: construirEdicion(valores), pagoAMeses,
  });
  if (!resultado) return null;

  const nuevo = resultado.movimiento;
  if (claveDeMes(nuevo) === claveDeMes(movimiento)) {
    cambiarMesEnCache(movimiento, (lista) => reemplazarMovimiento(lista, movimiento, nuevo));
  } else {
    cambiarMesEnCache(movimiento, (lista) => quitarMovimiento(lista, movimiento));
    agregarACacheMovimientos(nuevo);
  }
  actualizarCuentasEnStore(resultado.cambiosPorCuenta);
  reflejarCorreccionEnPareja(resultado.anterior, nuevo);
  return nuevo;
};

/**
 * Borra un movimiento y regresa a cada cuenta lo que se le movió. Lanza si no se pudo.
 * @returns {{ cambiosPorCuenta, sinSaldo } | null} null si ya no existía;
 *          sinSaldo si alguna de sus cuentas ya no está.
 */
export const borrarMovimiento = async ({ movimiento, uid, ajustarSaldo = true, pagoAMeses = null }) => {
  const resultado = await cambiarMovimiento({ uid, original: movimiento, ajustarSaldo, pagoAMeses });
  if (!resultado) return null;

  cambiarMesEnCache(movimiento, (lista) => quitarMovimiento(lista, movimiento));
  actualizarCuentasEnStore(resultado.cambiosPorCuenta);

  const { parejaId, parejaMovimientoId } = resultado.anterior;
  if (parejaId && parejaMovimientoId) eliminarMovimientoParejaSiSinCorte(parejaId, parejaMovimientoId);

  return { cambiosPorCuenta: resultado.cambiosPorCuenta, sinSaldo: resultado.faltaCuenta };
};

const borrarSinLanzar = async (datos) => {
  try {
    return await borrarMovimiento(datos);
  } catch (error) {
    console.error("Error al deshacer el movimiento:", error);
    return null;
  }
};

export const puedeDeshacerse = ({ cuenta }) => Boolean(cuenta);

/**
 * Deshace un gasto o ingreso guardado con registrarMovimiento.
 * @returns {{ cuenta } | { sinSaldo: true } | null} null si no se borró nada.
 */
export const deshacerMovimiento = async ({ movimiento, valores, cuenta, uid }) => {
  if (!cuenta) return null;
  const resultado = await borrarSinLanzar({ movimiento, uid, pagoAMeses: valores?.pagoAMeses || null });
  if (!resultado) return null;
  return resultado.sinSaldo ? { sinSaldo: true } : { cuenta: cuentaVigente(cuenta) };
};

/**
 * Deshace una transferencia o pago guardado con registrarMovimientoEntreCuentas.
 * @returns {{ cuentaOrigen, cuentaDestino } | { sinSaldo: true } | null} null si no se borró nada.
 */
export const deshacerMovimientoEntreCuentas = async ({ movimiento, uid }) => {
  const resultado = await borrarSinLanzar({ movimiento, uid });
  if (!resultado) return null;
  if (resultado.sinSaldo) return { sinSaldo: true };
  return {
    cuentaOrigen: cuentaVigente({ id: movimiento.cuentaAsociada }),
    cuentaDestino: cuentaVigente({ id: movimiento.cuentaDestino }),
  };
};

/* Avisos previos a mover dinero; no impiden guardar. */
export const advertenciaTransferencia = ({ cuentaOrigen, monto }) => {
  if (!cuentaOrigen || !(Number(monto) > 0)) return "";
  const saldo = Number(cuentaOrigen.saldoALaFecha || 0);
  if (cuentaOrigen.tipoDeCuenta !== "credito") {
    return saldo < Number(monto)
      ? `${cuentaOrigen.nombre} tiene ${formatearMonedaSegunPreferencia(saldo)}: quedará en negativo.`
      : "";
  }
  const limite = Number(cuentaOrigen.limiteDeCredito || 0);
  const usado = -(saldo + Number(cuentaOrigen.saldoALaFechaMSI || 0));
  return limite > 0 && usado + Number(monto) > limite
    ? `Pasa del límite de ${cuentaOrigen.nombre} (${formatearMonedaSegunPreferencia(limite)}).`
    : "";
};
