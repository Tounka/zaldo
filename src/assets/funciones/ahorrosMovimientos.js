/*
 * Motor puro para el Histórico de movimientos en /ahorros.
 *
 * Extrae y normaliza cada movimiento real del año de ahorro a partir de los
 * snapshots diarios (`historial`) y las cuentas configuradas:
 *  - Traspasos entre cuentas (`snapshot.traspasos`)
 *  - Movimientos categorizados (`snapshot.incrementos`: rendimientos, intereses,
 *    aumento a capital, retiros, cashback, préstamos, otros)
 *  - Cambios históricos sin desglose (snapshots antiguos o importados)
 *  - Apertura del año de ahorro
 *
 * Sin dependencias de Firebase: 100% testeable en Node.
 */

import { CATEGORIA_RETIRO, TOLERANCIA, nombresDeCuentas } from "./ahorrosRendimientos.js";

const redondear = (n) => Math.round((Number(n) || 0) * 100) / 100;

export const ETIQUETAS_TIPO_MOVIMIENTO_AHORRO = {
  rendimientos: "Rendimientos",
  interesesGenerales: "Intereses generales",
  aumentoCapital: "Aumento a capital",
  [CATEGORIA_RETIRO]: "Retiro",
  cashback: "Cashback",
  prestamos: "Préstamos",
  otros: "Otros",
  traspaso: "Traspaso",
  apertura: "Apertura de año",
};

const MESES_CORTOS = [
  "ene", "feb", "mar", "abr", "may", "jun",
  "jul", "ago", "sep", "oct", "nov", "dic",
];

const MESES_LARGOS = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

export const formatearFechaKeyAhorro = (fechaKey = "") => {
  const match = String(fechaKey || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return String(fechaKey || "");
  const [, anio, mes, dia] = match;
  const idx = Number(mes) - 1;
  if (idx < 0 || idx > 11) return String(fechaKey);
  return `${Number(dia)} ${MESES_CORTOS[idx]} ${anio}`;
};

export const formatearMesKeyAhorro = (mesKey = "") => {
  const match = String(mesKey || "").match(/^(\d{4})-(\d{2})$/);
  if (!match) return String(mesKey || "");
  const [, anio, mes] = match;
  const idx = Number(mes) - 1;
  if (idx < 0 || idx > 11) return String(mesKey);
  return `${MESES_LARGOS[idx]} ${anio}`;
};

const extraerMesKey = (fechaKey = "") => {
  const match = String(fechaKey || "").match(/^(\d{4}-\d{2})/);
  return match ? match[1] : "";
};

const resolverNombreCuenta = (cuentaId, nombreDirecto, mapaNombres) => {
  const directo = String(nombreDirecto || "").trim();
  if (directo) return directo;
  if (cuentaId && mapaNombres[cuentaId]) return mapaNombres[cuentaId];
  return "";
};

const obtenerSaldosCuenta = (prevSaldos, currSaldos, cuentaId) => {
  if (!cuentaId || !prevSaldos || !currSaldos) return null;
  if (
    !Object.prototype.hasOwnProperty.call(prevSaldos, cuentaId)
    && !Object.prototype.hasOwnProperty.call(currSaldos, cuentaId)
  ) {
    return null;
  }
  return {
    saldoAnterior: redondear(prevSaldos[cuentaId] ?? 0),
    saldoNuevo: redondear(currSaldos[cuentaId] ?? 0),
  };
};

/**
 * Construye la lista cronológica (más reciente primero) de movimientos del año
 * a partir del historial de snapshots y las cuentas.
 */
export const construirHistoricoMovimientosAhorros = ({
  historial = [],
  cuentas = {},
  kpis = {},
} = {}) => {
  const lista = [...(Array.isArray(historial) ? historial : [])]
    .filter((h) => h && h.fechaKey)
    .sort((a, b) => String(a.fechaKey).localeCompare(String(b.fechaKey)));

  if (lista.length === 0) return [];

  const mapaNombres = nombresDeCuentas(cuentas);
  const movimientos = [];

  lista.forEach((snap, indice) => {
    const fechaKey = String(snap.fechaKey);
    const mesKey = extraerMesKey(fechaKey);
    const notaDia = String(snap.nota || "").trim();
    const prev = indice > 0 ? lista[indice - 1] : null;
    const capitalPrevio = prev
      ? Number(prev.capitalTotal || 0)
      : (kpis?.capitalInicial !== undefined && kpis?.capitalInicial !== null
        ? Number(kpis.capitalInicial)
        : null);
    const diffCapital = capitalPrevio === null
      ? 0
      : redondear(Number(snap.capitalTotal || 0) - capitalPrevio);

    // 1) Apertura del año de ahorro
    if (notaDia === "Apertura (corte anual)") {
      movimientos.push({
        id: `apertura-${fechaKey}`,
        fechaKey,
        mesKey,
        ordenDia: 0,
        tipo: "apertura",
        etiquetaTipo: ETIQUETAS_TIPO_MOVIMIENTO_AHORRO.apertura,
        monto: redondear(snap.capitalTotal || 0),
        signo: 0,
        cuentaId: "",
        cuentaNombre: "Capital inicial del año",
        destinoId: "",
        destinoNombre: "",
        nota: notaDia,
        saldoAnterior: null,
        saldoNuevo: redondear(snap.capitalTotal || 0),
      });
      return;
    }

    // 2) Traspasos registrados en el día
    const traspasos = Array.isArray(snap.traspasos) ? snap.traspasos : [];
    traspasos.forEach((t, tIdx) => {
      const monto = Math.abs(redondear(t?.monto || 0));
      if (monto <= TOLERANCIA) return;
      const origenNombre = resolverNombreCuenta(t.origen, t.origenNombre, mapaNombres) || "Cuenta origen";
      const destinoNombre = resolverNombreCuenta(t.destino, t.destinoNombre, mapaNombres) || "Cuenta destino";
      movimientos.push({
        id: `traspaso-${fechaKey}-${tIdx}`,
        fechaKey,
        mesKey,
        ordenDia: 100 + tIdx,
        tipo: "traspaso",
        etiquetaTipo: ETIQUETAS_TIPO_MOVIMIENTO_AHORRO.traspaso,
        monto,
        signo: 0,
        cuentaId: t.origen || "",
        cuentaNombre: origenNombre,
        destinoId: t.destino || "",
        destinoNombre,
        nota: String(t.nota || notaDia || "").trim(),
        saldoAnterior: null,
        saldoNuevo: null,
      });
    });

    // 3) Incrementos / desglose del día
    const incrementos = Array.isArray(snap.incrementos) ? snap.incrementos : [];
    const incrementosValidos = incrementos.filter(
      (inc) => Math.abs(redondear(inc?.monto || 0)) > TOLERANCIA,
    );

    if (incrementosValidos.length > 0) {
      incrementosValidos.forEach((inc, incIdx) => {
        const monto = redondear(inc.monto);
        const tipo = inc.categoria || (monto < 0 ? CATEGORIA_RETIRO : "rendimientos");
        const cuentaId = inc.cuentaId || "";
        const cuentaNombre = resolverNombreCuenta(cuentaId, inc.cuenta, mapaNombres);
        const saldosInfo = obtenerSaldosCuenta(prev?.saldos, snap.saldos, cuentaId);

        movimientos.push({
          id: `inc-${fechaKey}-${incIdx}`,
          fechaKey,
          mesKey,
          ordenDia: 200 + incIdx,
          tipo,
          etiquetaTipo: ETIQUETAS_TIPO_MOVIMIENTO_AHORRO[tipo] || "Movimiento",
          monto,
          signo: monto > 0 ? 1 : -1,
          cuentaId,
          cuentaNombre,
          destinoId: "",
          destinoNombre: "",
          nota: String(inc.nota || notaDia || "").trim(),
          saldoAnterior: saldosInfo ? saldosInfo.saldoAnterior : null,
          saldoNuevo: saldosInfo ? saldosInfo.saldoNuevo : null,
        });
      });
    } else if (Math.abs(diffCapital) > TOLERANCIA) {
      // 4) Fallback para snapshots antiguos o importados sin arreglo `incrementos`
      const tipo = diffCapital < 0 ? CATEGORIA_RETIRO : "rendimientos";
      movimientos.push({
        id: `snap-${fechaKey}`,
        fechaKey,
        mesKey,
        ordenDia: 200,
        tipo,
        etiquetaTipo: ETIQUETAS_TIPO_MOVIMIENTO_AHORRO[tipo],
        monto: diffCapital,
        signo: diffCapital > 0 ? 1 : -1,
        cuentaId: "",
        cuentaNombre: "",
        destinoId: "",
        destinoNombre: "",
        nota: notaDia,
        saldoAnterior: capitalPrevio !== null ? redondear(capitalPrevio) : null,
        saldoNuevo: redondear(snap.capitalTotal || 0),
      });
    }
  });

  return movimientos.sort((a, b) => {
    const cmpFecha = String(b.fechaKey).localeCompare(String(a.fechaKey));
    if (cmpFecha !== 0) return cmpFecha;
    return b.ordenDia - a.ordenDia;
  });
};

/**
 * Filtra la lista de movimientos por texto, tipo, cuenta o mes.
 */
export const filtrarMovimientosAhorros = (
  movimientos = [],
  { busqueda = "", tipo = "todos", cuentaId = "todas", mes = "todos" } = {},
) => {
  const texto = String(busqueda || "").trim().toLowerCase();

  return (Array.isArray(movimientos) ? movimientos : []).filter((m) => {
    if (tipo && tipo !== "todos") {
      if (tipo === "rendimientos") {
        if (m.tipo !== "rendimientos" && m.tipo !== "interesesGenerales") return false;
      } else if (m.tipo !== tipo) {
        return false;
      }
    }

    if (cuentaId && cuentaId !== "todas") {
      if (m.cuentaId !== cuentaId && m.destinoId !== cuentaId) return false;
    }

    if (mes && mes !== "todos" && m.mesKey !== mes) {
      return false;
    }

    if (texto) {
      const haystack = [
        m.cuentaNombre,
        m.destinoNombre,
        m.etiquetaTipo,
        m.nota,
        m.fechaKey,
        formatearFechaKeyAhorro(m.fechaKey),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(texto)) return false;
    }

    return true;
  });
};

/**
 * Calcula los totales del conjunto actual (filtrado o completo) de movimientos.
 */
export const resumirMovimientosAhorros = (movimientos = []) => {
  let totalEntradas = 0;
  let totalSalidas = 0;
  let totalTraspasos = 0;
  let cantidadTraspasos = 0;

  (Array.isArray(movimientos) ? movimientos : []).forEach((m) => {
    if (m.tipo === "apertura") return;
    if (m.tipo === "traspaso") {
      totalTraspasos = redondear(totalTraspasos + Math.abs(Number(m.monto) || 0));
      cantidadTraspasos += 1;
      return;
    }
    const monto = redondear(m.monto || 0);
    if (monto > 0) {
      totalEntradas = redondear(totalEntradas + monto);
    } else if (monto < 0) {
      totalSalidas = redondear(totalSalidas + Math.abs(monto));
    }
  });

  return {
    totalRegistros: Array.isArray(movimientos) ? movimientos.length : 0,
    totalEntradas,
    totalSalidas,
    totalTraspasos,
    cantidadTraspasos,
    flujoNeto: redondear(totalEntradas - totalSalidas),
  };
};

/**
 * Construye el CSV listo para descargar del histórico filtrado.
 */
export const exportarMovimientosAhorrosCSV = (movimientos = []) => {
  const escapar = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const encabezados = ["Fecha", "Tipo", "Cuenta", "Cuenta destino", "Monto", "Saldo anterior", "Saldo nuevo", "Nota"];
  const filas = (Array.isArray(movimientos) ? movimientos : []).map((m) => [
    m.fechaKey,
    m.etiquetaTipo,
    m.cuentaNombre || "",
    m.destinoNombre || "",
    m.monto,
    m.saldoAnterior ?? "",
    m.saldoNuevo ?? "",
    m.nota || "",
  ].map(escapar).join(","));

  return [encabezados.map(escapar).join(","), ...filas].join("\n");
};
