import {
  arrayUnion, collection, doc, getDoc, increment, runTransaction, Timestamp, writeBatch,
} from "firebase/firestore";
import { db } from "./dbFirebase";
import { convertirTimestampADatosFecha, fechaLocalISO } from "../utils/fechas";
import { obtenerPeriodoActual } from "../utils/tarjetasCredito";
import { avisarError } from "../utils/avisos";
import {
  aCentavos, aplicarEfectos, calcularEfectos, efectosGuardados, indiceDeMovimiento, invertirEfectos,
} from "../movimientosCalculos";
import Swal from "sweetalert2";

const _refMensual = (uid, fechaMovimiento) => {
  const { anio, mes } = convertirTimestampADatosFecha(fechaMovimiento);
  return doc(db, "usuarios", uid, "movimientos", `${anio}${mes}`);
};

const _refCuenta = (uid, cuentaId) => doc(db, "usuarios", uid, "cuentas", cuentaId);

const _nuevoMovId = (uid) => doc(collection(db, "usuarios", uid, "movimientos")).id;

const _sinRed = () => typeof navigator !== "undefined" && navigator.onLine === false;

const ESPERA_CONFIRMACION_MS = 5000;

/*
 * Sin red, Firestore deja el lote en cola y su promesa no termina hasta volver
 * la señal. Como el lote ya lleva movimiento y saldos juntos, no hace falta
 * esperarla: se da por guardado y solo se avisa si después el servidor lo rechaza.
 */
const _confirmar = async (escritura) => {
  let yaContinuo = false;
  const vigilada = escritura.catch((error) => {
    if (!yaContinuo) throw error;
    avisarError("Un movimiento guardado sin conexión no se pudo sincronizar. Revisa tu historial.", error);
  });
  await Promise.race([
    vigilada,
    new Promise((resolver) => { setTimeout(resolver, _sinRed() ? 0 : ESPERA_CONFIRMACION_MS); }),
  ]);
  yaContinuo = true;
};

/*
 * Resuelve la fecha del movimiento. Si el formulario mandó una fecha (YYYY-MM-DD)
 * se respeta; si no, se usa el momento actual. Se conserva la hora real cuando la
 * fecha elegida es hoy, para que el orden dentro del día siga siendo el de captura.
 */
const _resolverFechaMovimiento = (fechaElegida) => {
  if (!fechaElegida) return Timestamp.now();

  const [anio, mes, dia] = String(fechaElegida).split("-").map(Number);
  if (!anio || !mes || !dia) return Timestamp.now();

  const ahora = new Date();
  const esHoy = anio === ahora.getFullYear()
    && mes === ahora.getMonth() + 1
    && dia === ahora.getDate();

  if (esHoy) return Timestamp.now();

  // Mediodía: evita que el cambio de huso mueva el movimiento al día vecino.
  return Timestamp.fromDate(new Date(anio, mes - 1, dia, 12, 0, 0));
};

const _cambiosDeCuenta = (antes, despues) => ({
  saldoALaFecha: despues.saldoALaFecha,
  ...(despues.saldoALaFechaMSI !== undefined ? { saldoALaFechaMSI: despues.saldoALaFechaMSI } : {}),
  ...(despues.periodoPagoMarcado !== antes.periodoPagoMarcado
    ? { periodoPagoMarcado: despues.periodoPagoMarcado ?? "" }
    : {}),
  fechaDeModificacion: Timestamp.now(),
});

// increment() sobre un texto lo reemplazaría en vez de sumar.
const _sumar = (actual, delta) => (
  actual === undefined || typeof actual === "number" ? increment(delta) : aCentavos(Number(actual || 0) + delta)
);

/**
 * Guarda movimientos y mueve sus saldos en un solo lote: o entra todo o nada.
 * @param movimientos  Sin `movId` ni `efectos`; se calculan en orden sobre `cuentas`.
 * @param cuentas      { id: cuenta } con las cuentas que participan.
 * @param afectarSaldo false para dejar solo el registro en el historial.
 * @returns {{ movimientos, cambiosPorCuenta }}
 */
export const guardarMovimientos = async ({ uid, movimientos, cuentas = {}, afectarSaldo = true }) => {
  const lote = writeBatch(db);
  let saldos = cuentas;
  const totales = {};

  const guardados = movimientos.map((datos) => {
    const efectos = afectarSaldo ? calcularEfectos(datos, saldos) : [];
    const movimiento = { ...datos, movId: _nuevoMovId(uid), efectos };
    saldos = aplicarEfectos(saldos, efectos);
    efectos.forEach(({ cuentaId, saldo, msi }) => {
      const previo = totales[cuentaId] || { saldo: 0, msi: 0 };
      totales[cuentaId] = { saldo: aCentavos(previo.saldo + saldo), msi: aCentavos(previo.msi + msi) };
    });

    const destino = saldos[movimiento.cuentaDestino];
    if (efectos.length && destino?.tipoDeCuenta === "credito") {
      const previo = destino.periodoPagoMarcado ?? "";
      const puesto = obtenerPeriodoActual(movimiento.fechaMovimiento.toDate());
      if (puesto > previo) {
        movimiento.periodoPago = { previo, puesto };
        saldos = { ...saldos, [movimiento.cuentaDestino]: { ...destino, periodoPagoMarcado: puesto } };
      }
    }

    lote.set(_refMensual(uid, movimiento.fechaMovimiento), { movimientos: arrayUnion(movimiento) }, { merge: true });
    return movimiento;
  });

  const cambiosPorCuenta = {};
  Object.entries(totales).forEach(([cuentaId, { saldo, msi }]) => {
    const cambios = _cambiosDeCuenta(cuentas[cuentaId], saldos[cuentaId]);
    cambiosPorCuenta[cuentaId] = cambios;
    lote.update(_refCuenta(uid, cuentaId), {
      ...cambios,
      saldoALaFecha: _sumar(cuentas[cuentaId].saldoALaFecha, saldo),
      ...(cambios.saldoALaFechaMSI !== undefined
        ? { saldoALaFechaMSI: _sumar(cuentas[cuentaId].saldoALaFechaMSI, msi) }
        : {}),
    });
  });

  await _confirmar(lote.commit());
  return { movimientos: guardados, cambiosPorCuenta };
};

export const construirMovimiento = (values, cuenta = null) => {
  const esGasto = values.tipoDeMovimiento === "gasto";
  const monto = aCentavos(values.monto);
  return {
    fechaMovimiento: _resolverFechaMovimiento(values?.fechaMovimiento),
    monto: esGasto ? -monto : monto,
    cuentaAsociada: values.cuentaAsociada,
    nombreCuenta: values.nombreCuenta,
    categoria: values?.categoria || "",
    nota: values?.nota || "",
    esPersonal: esGasto && Boolean(values?.esPersonal),
    esExtraordinario: esGasto && Boolean(values?.esExtraordinario),
    ...(esGasto && cuenta?.tipoDeCuenta === "credito" && values?.pagoAMeses ? { pagoAMeses: values.pagoAMeses } : {}),
    ...(values?.parejaId ? { enPareja: true, parejaId: values.parejaId } : {}),
    ...(values?.parejaId && values?.parejaMovimientoId ? { parejaMovimientoId: values.parejaMovimientoId } : {}),
  };
};

export const construirTransferencia = ({ cuentaOrigen, cuentaDestino, monto, nota, categoria, fechaMovimiento }) => ({
  fechaMovimiento: _resolverFechaMovimiento(fechaMovimiento),
  monto: -aCentavos(monto),
  cuentaAsociada: cuentaOrigen.id,
  nombreCuenta: cuentaOrigen.nombre,
  categoria,
  nota: `Movimiento ${cuentaOrigen.nombre} a ${cuentaDestino.nombre}${nota ? ` - ${nota}` : ""}`,
  cuentaDestino: cuentaDestino.id,
  cuentaDestinoNombre: cuentaDestino.nombre,
  // Entra y sale de cuentas de la misma persona: nunca es gasto ni ingreso.
  esTransferencia: true,
  tipoOperacion: cuentaDestino.tipoDeCuenta === "credito" ? "pago_tarjeta" : "transferencia",
  esPersonal: false,
});

/* Registro en el historial que no mueve saldo (p. ej. un devengo ya descontado). */
export const agregarMovimiento = async (values, uid) => {
  try {
    const { movimientos: [movimiento] } = await guardarMovimientos({
      uid, movimientos: [construirMovimiento(values)], afectarSaldo: false,
    });
    return movimiento;
  } catch (error) {
    avisarError("Error al agregar movimiento, trate de nuevo.", error);
    return null;
  }
};

// Los documentos anteriores al cambio no siempre traen `esTransferencia`,
// pero sí la cuenta de destino o la categoría. Mantener esta inferencia aquí
// evita que al editar uno de esos registros vuelva a quedar como gasto real.
const CATEGORIAS_MOVIMIENTO_INTERNO = [
  "transferencia",
  "pagoTarjeta",
  "ajusteDeSaldo",
  "ajusteDeSaldoMSI",
];

const movimientoEsInternoEstructural = (movimiento = {}) => Boolean(
  movimiento.esTransferencia
  || movimiento.cuentaDestino
  || movimiento.cuentaDestinoNombre
  || movimiento.tipoOperacion === "transferencia"
  || movimiento.tipoOperacion === "pago_tarjeta"
  || movimiento.esAjusteSaldo === true
);

const movimientoEsInterno = (movimiento = {}) => Boolean(
  movimientoEsInternoEstructural(movimiento)
  || CATEGORIAS_MOVIMIENTO_INTERNO.includes(movimiento.categoria)
);

/**
 * Reemplaza (o borra, si `construir` es null) un registro y corrige los saldos
 * que movió, todo en una transacción sobre lo que hay en el servidor.
 * @param construir     (registroActual) => registro nuevo.
 * @param ajustarSaldo  false para no tocar las cuentas.
 * @returns {{ anterior, movimiento, cambiosPorCuenta, faltaCuenta } | null} null si ya no existe.
 */
export const cambiarMovimiento = async ({ uid, original, construir = null, ajustarSaldo = true, pagoAMeses = null }) => {
  if (_sinRed()) throw new Error("Necesitas conexión a internet para editar o eliminar un movimiento.");

  return runTransaction(db, async (tx) => {
    const ref = _refMensual(uid, original.fechaMovimiento);
    const snap = await tx.get(ref);
    const lista = snap.exists() ? snap.data().movimientos || [] : [];
    const indice = indiceDeMovimiento(lista, original);
    if (indice === -1) return null;

    const anterior = lista[indice];
    const movimiento = construir
      ? { ...construir(anterior), movId: anterior.movId || _nuevoMovId(uid) }
      : null;
    const cambioElDinero = !movimiento || Number(movimiento.monto) !== Number(anterior.monto);

    const cambiosPorCuenta = {};
    let faltaCuenta = false;

    if (ajustarSaldo && cambioElDinero) {
      const previos = efectosGuardados(pagoAMeses && !anterior.pagoAMeses ? { ...anterior, pagoAMeses } : anterior);
      const ids = [...new Set(previos.map(({ cuentaId }) => cuentaId))];
      const snaps = await Promise.all(ids.map((id) => tx.get(_refCuenta(uid, id))));
      const antes = Object.fromEntries(snaps
        .filter((item) => item.exists())
        .map((item) => [item.id, { id: item.id, ...item.data() }]));
      faltaCuenta = Object.keys(antes).length < ids.length;

      let despues = aplicarEfectos(antes, invertirEfectos(previos));
      if (movimiento) {
        if (pagoAMeses && !anterior.pagoAMeses) movimiento.pagoAMeses = pagoAMeses;
        movimiento.efectos = previos.length ? calcularEfectos(movimiento, despues) : [];
        despues = aplicarEfectos(despues, movimiento.efectos);
      }

      const destino = despues[anterior.cuentaDestino];
      if (!movimiento && destino && anterior.periodoPago && destino.periodoPagoMarcado === anterior.periodoPago.puesto) {
        despues = { ...despues, [destino.id]: { ...destino, periodoPagoMarcado: anterior.periodoPago.previo } };
      }

      Object.keys(antes).forEach((id) => {
        cambiosPorCuenta[id] = _cambiosDeCuenta(antes[id], despues[id]);
        tx.update(_refCuenta(uid, id), cambiosPorCuenta[id]);
      });
    }

    const refNuevo = movimiento ? _refMensual(uid, movimiento.fechaMovimiento) : ref;
    if (refNuevo.path === ref.path) {
      tx.update(ref, {
        movimientos: movimiento
          ? lista.map((actual, posicion) => (posicion === indice ? movimiento : actual))
          : lista.filter((_, posicion) => posicion !== indice),
      });
    } else {
      tx.update(ref, { movimientos: lista.filter((_, posicion) => posicion !== indice) });
      tx.set(refNuevo, { movimientos: arrayUnion(movimiento) }, { merge: true });
    }

    return { anterior, movimiento, cambiosPorCuenta, faltaCuenta };
  });
};

/* Aplica al registro lo que venga en `values`; lo que falte se conserva. */
export const construirEdicion = (values) => (anterior) => {
  const eraGasto = Number(anterior.monto) < 0;
  const esGasto = values.tipoDeMovimiento ? values.tipoDeMovimiento === "gasto" : eraGasto;
  const monto = values.monto !== undefined ? Math.abs(aCentavos(values.monto)) : Math.abs(Number(anterior.monto));
  const categoria = values.categoria !== undefined ? values.categoria : anterior.categoria;
  const contable = esGasto && !movimientoEsInterno({ ...anterior, categoria });
  const marca = (campo, previo) => contable && Boolean(values[campo] !== undefined ? values[campo] : previo);

  const fechaAnterior = fechaLocalISO(anterior.fechaMovimiento.toDate());
  const cambiaFecha = values.fechaMovimiento && values.fechaMovimiento !== fechaAnterior;

  return {
    ...anterior,
    fechaMovimiento: cambiaFecha ? _resolverFechaMovimiento(values.fechaMovimiento) : anterior.fechaMovimiento,
    monto: esGasto ? -monto : monto,
    categoria,
    nota: values.nota !== undefined ? values.nota : anterior.nota || "",
    esPersonal: marca("esPersonal", anterior.esPersonal || (anterior.categoria === "personal" && eraGasto)),
    esExtraordinario: marca("esExtraordinario", anterior.esExtraordinario),
    ignorarEnResumen: Boolean(values.ignorarEnResumen !== undefined ? values.ignorarEnResumen : anterior.ignorarEnResumen),
  };
};

export const obtenerMovimientosPorAnioMes = async (uid, fecha) => {
  const ref = doc(db, "usuarios", uid, "movimientos", fecha);

  try {
    const docSnap = await getDoc(ref);
    if (docSnap.exists()) {
      return docSnap.data();
    } else {
      return null;
    }
  } catch (error) {
    console.error("Error al obtener movimientos:", error);
    Swal.fire({ icon: "error", title: "Error", text: "Ha sucedido un error al obtener los movimientos." });
    return null;
  }
};

/**
 * Carga los doce documentos mensuales de un año para los paneles analíticos.
 * Los meses sin movimientos se omiten para mantener el resultado compacto.
 */
export const obtenerMovimientosPorAnio = async (uid, anio) => {
  const meses = Array.from({ length: 12 }, (_, index) => `${anio}${String(index + 1).padStart(2, "0")}`);

  try {
    const documentos = await Promise.all(
      meses.map((mes) => getDoc(doc(db, "usuarios", uid, "movimientos", mes)))
    );

    return documentos.flatMap((snapshot) => snapshot.exists() ? (snapshot.data().movimientos || []) : []);
  } catch (error) {
    console.error("Error al obtener movimientos del año:", error);
    Swal.fire({ icon: "error", title: "Error", text: "Ha sucedido un error al obtener el resumen anual." });
    return [];
  }
};
