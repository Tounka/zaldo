import { limitarADosDecimales } from "./utils/numeros.js";

/*
 * Motor puro de cálculos para "Gastos en pareja".
 *
 * Modela dos flujos reales al mismo tiempo sin mezclarlos:
 *  1) Fondo compartido: cuenta común donde cada persona aporta un porcentaje de
 *     su salario (por defecto 50% cada uno, aunque ganen distinto). Lleva el
 *     saldo exacto que le pertenece a cada integrante dentro del bote común:
 *       saldoEnFondo(u) = aportes(u) - consumoDelFondo(u) - retiros(u)
 *     de modo que saldoEnFondo(A) + saldoEnFondo(B) === saldoFondoTotal siempre.
 *  2) Gastos pagados con tarjeta/dinero personal: si alguien pagó de su bolsa un
 *     gasto en pareja, calcula el balance directo (quién le debe cuánto a quién).
 *
 * Además construye el desglose por categoría para el corte mensual y los
 * movimientos de devengo que cada persona aplicará en su propia tarjeta/cuenta.
 */

export const REGLAS_REPARTO = {
  EQUITATIVO: "equitativo",       // 50% / 50% (partes iguales)
  PROPORCIONAL: "proporcional",   // Proporcional al aporte esperado (ej. 50% de cada salario)
  PORCENTAJE: "porcentaje",       // Porcentaje manual por gasto
  MONTO: "monto",                 // Montos exactos manuales por gasto
};

export const TIPOS_MOVIMIENTO_PAREJA = {
  APORTE: "aporte",
  GASTO: "gasto",
  RETIRO: "retiro",
  LIQUIDACION: "liquidacion",
};

export const ORIGENES_PAGO_PAREJA = {
  FONDO: "fondo",
  PERSONAL: "personal",
};

const MESES_LARGO = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

export const redondearCentavos = (valor) => {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return 0;
  const redondeado = limitarADosDecimales(numero);
  return Object.is(redondeado, -0) ? 0 : redondeado;
};

export const obtenerPeriodoActualPareja = (fecha = new Date()) => {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  return `${anio}-${mes}`;
};

export const extraerPeriodoDeFechaISO = (fechaISO = "") => {
  const texto = String(fechaISO || "").trim();
  const coincidencia = texto.match(/^(\d{4})-(\d{2})/);
  if (coincidencia) return `${coincidencia[1]}-${coincidencia[2]}`;
  return obtenerPeriodoActualPareja();
};

export const desplazarPeriodoPareja = (periodo, deltaMeses) => {
  const [anioStr, mesStr] = String(periodo || obtenerPeriodoActualPareja()).split("-");
  const anio = Number(anioStr) || new Date().getFullYear();
  const mes = (Number(mesStr) || 1) - 1;
  const fecha = new Date(anio, mes + Number(deltaMeses || 0), 1);
  return obtenerPeriodoActualPareja(fecha);
};

export const formatearPeriodoLegible = (periodo) => {
  const [anioStr, mesStr] = String(periodo || "").split("-");
  const indiceMes = Number(mesStr) - 1;
  if (!anioStr || indiceMes < 0 || indiceMes > 11) return String(periodo || "");
  return `${MESES_LARGO[indiceMes]} ${anioStr}`;
};

export const generarCodigoInvitacion = () => {
  const alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let codigo = "";
  for (let i = 0; i < 6; i += 1) {
    codigo += alfabeto[Math.floor(Math.random() * alfabeto.length)];
  }
  return codigo;
};

/**
 * Devuelve la lista ordenada y normalizada de miembros de la pareja (1 o 2).
 */
export const obtenerMiembrosNormalizados = (pareja = {}) => {
  const uids = Array.isArray(pareja?.miembros) ? pareja.miembros.filter(Boolean) : [];
  const perfiles = pareja?.perfiles || {};
  return uids.map((uid) => {
    const perfil = perfiles[uid] || {};
    const salarioMensual = Math.max(0, redondearCentavos(perfil.salarioMensual || 0));
    const porcentajeRaw = perfil.porcentajeAporte ?? 50;
    const porcentajeAporte = Math.min(100, Math.max(0, Number(porcentajeRaw) || 0));
    const aporteEsperado = redondearCentavos(salarioMensual * (porcentajeAporte / 100));
    return {
      uid,
      nombre: perfil.nombre || perfil.correo || "Integrante",
      correo: perfil.correo || "",
      salarioMensual,
      porcentajeAporte,
      aporteEsperado,
      cuentaDevengoId: perfil.cuentaDevengoId || "",
      cuentaAporteId: perfil.cuentaAporteId || "",
    };
  });
};

/**
 * Calcula las proporciones de aporte (suman 1.0) basadas en lo que cada persona
 * aporta de su salario (p. ej. si A gana 20k -> 10k y B gana 10k -> 5k, las
 * proporciones son 66.67% y 33.33%). Si no hay salarios configurados, cae en 50/50.
 */
export const calcularProporcionesAporte = (miembros = []) => {
  const lista = Array.isArray(miembros) ? miembros : [];
  if (lista.length === 0) return {};
  if (lista.length === 1) return { [lista[0].uid]: 1 };

  const totalEsperado = lista.reduce((acc, m) => acc + (Number(m.aporteEsperado) || 0), 0);
  if (totalEsperado <= 0) {
    const peso = 1 / lista.length;
    return Object.fromEntries(lista.map((m) => [m.uid, peso]));
  }

  return Object.fromEntries(
    lista.map((m) => [m.uid, (Number(m.aporteEsperado) || 0) / totalEsperado]),
  );
};

/**
 * Reparte un monto en centavos exactos entre los miembros sin perder ni un
 * centavo por redondeo.
 *
 * @returns {{ reparto: Record<string, number>, porcentajes: Record<string, number> }}
 */
export const calcularRepartoGasto = ({
  monto,
  miembros = [],
  tipoReparto = REGLAS_REPARTO.EQUITATIVO,
  porcentajesManuales = null,
  montosManuales = null,
  prioritarioUid = null,
}) => {
  const montoTotal = Math.max(0, redondearCentavos(monto));
  const lista = miembros.map((m) => (typeof m === "string" ? { uid: m } : m)).filter((m) => m?.uid);
  if (lista.length === 0) return { reparto: {}, porcentajes: {} };
  if (lista.length === 1) {
    return {
      reparto: { [lista[0].uid]: montoTotal },
      porcentajes: { [lista[0].uid]: 100 },
    };
  }

  // Modo montos manuales: normaliza y cuadra al monto total si hace falta.
  if (tipoReparto === REGLAS_REPARTO.MONTO && montosManuales) {
    const reparto = {};
    let suma = 0;
    lista.forEach((m, indice) => {
      if (indice === lista.length - 1) {
        reparto[m.uid] = Math.max(0, redondearCentavos(montoTotal - suma));
      } else {
        const valor = Math.max(0, Math.min(montoTotal - suma, redondearCentavos(montosManuales[m.uid] || 0)));
        reparto[m.uid] = valor;
        suma = redondearCentavos(suma + valor);
      }
    });
    const porcentajes = Object.fromEntries(
      lista.map((m) => [
        m.uid,
        montoTotal > 0 ? redondearCentavos((reparto[m.uid] / montoTotal) * 100) : redondearCentavos(100 / lista.length),
      ]),
    );
    return { reparto, porcentajes };
  }

  // Pesos entre 0 y 1 según tipo de reparto
  let pesos = {};
  if (tipoReparto === REGLAS_REPARTO.PORCENTAJE && porcentajesManuales) {
    const sumaPct = lista.reduce((acc, m) => acc + Math.max(0, Number(porcentajesManuales[m.uid]) || 0), 0);
    if (sumaPct > 0) {
      lista.forEach((m) => {
        pesos[m.uid] = Math.max(0, Number(porcentajesManuales[m.uid]) || 0) / sumaPct;
      });
    } else {
      lista.forEach((m) => {
        pesos[m.uid] = 1 / lista.length;
      });
    }
  } else if (tipoReparto === REGLAS_REPARTO.PROPORCIONAL) {
    pesos = calcularProporcionesAporte(lista);
  } else {
    // EQUITATIVO (50 / 50)
    lista.forEach((m) => {
      pesos[m.uid] = 1 / lista.length;
    });
  }

  // Distribución en centavos enteros para garantizar suma exacta === montoTotal
  const centavosTotales = Math.round(montoTotal * 100);
  const baseCentavos = {};
  const residuos = [];
  let sumaBase = 0;

  lista.forEach((m, index) => {
    const exacto = centavosTotales * (pesos[m.uid] || 0);
    const piso = Math.floor(exacto);
    baseCentavos[m.uid] = piso;
    sumaBase += piso;
    residuos.push({
      uid: m.uid,
      fraccion: exacto - piso,
      esPrioritario: m.uid === prioritarioUid,
      index,
    });
  });

  let centavosSobrantes = centavosTotales - sumaBase;
  residuos.sort((a, b) => {
    if (Math.abs(b.fraccion - a.fraccion) > 1e-9) return b.fraccion - a.fraccion;
    if (a.esPrioritario !== b.esPrioritario) return a.esPrioritario ? -1 : 1;
    return a.index - b.index;
  });

  for (let i = 0; i < centavosSobrantes; i += 1) {
    const destino = residuos[i % residuos.length];
    baseCentavos[destino.uid] += 1;
  }

  const reparto = {};
  const porcentajes = {};
  lista.forEach((m) => {
    reparto[m.uid] = redondearCentavos(baseCentavos[m.uid] / 100);
    porcentajes[m.uid] = redondearCentavos((pesos[m.uid] || 0) * 100);
  });

  return { reparto, porcentajes };
};

/**
 * Calcula la vista previa del reparto de un gasto compartido a partir de los
 * controles del formulario (regla, porcentaje o monto del primer integrante).
 */
export const calcularVistaPreviaRepartoPareja = ({
  monto,
  miembros = [],
  tipoReparto = REGLAS_REPARTO.EQUITATIVO,
  porcentajePrimero = 50,
  montoPrimero = 0,
  prioritarioUid = null,
}) => {
  const montoNumero = Math.max(0, redondearCentavos(monto));
  const primeroUid = miembros[0]?.uid;
  const segundoUid = miembros[1]?.uid;

  const pctA = Math.min(100, Math.max(0, Number(porcentajePrimero) || 0));
  const porcentajesManuales = primeroUid && segundoUid
    ? { [primeroUid]: pctA, [segundoUid]: redondearCentavos(100 - pctA) }
    : null;

  const mA = Math.min(montoNumero, Math.max(0, redondearCentavos(montoPrimero)));
  const montosManuales = primeroUid && segundoUid
    ? { [primeroUid]: mA, [segundoUid]: redondearCentavos(montoNumero - mA) }
    : null;

  return calcularRepartoGasto({
    monto: montoNumero,
    miembros,
    tipoReparto,
    porcentajesManuales,
    montosManuales,
    prioritarioUid,
  });
};

/**
 * Obtiene el reparto efectivo de un gasto ya guardado (respetando su `reparto`
 * guardado si cubre a todos los miembros actuales y cuadra, o recalculándolo
 * si faltara o si se unió el segundo integrante después de registrar el gasto).
 */
export const obtenerRepartoEfectivo = (gasto, miembros = []) => {
  const monto = Math.max(0, redondearCentavos(gasto?.monto || 0));
  const uids = miembros.map((m) => m.uid);
  if (gasto?.reparto && uids.length > 0) {
    const todosCubiertos = uids.every((uid) =>
      Object.prototype.hasOwnProperty.call(gasto.reparto, uid),
    );
    if (todosCubiertos) {
      const sumaGuardada = redondearCentavos(
        uids.reduce((acc, uid) => acc + (Number(gasto.reparto[uid]) || 0), 0),
      );
      if (Math.abs(sumaGuardada - monto) <= 0.02) {
        return Object.fromEntries(uids.map((uid) => [uid, redondearCentavos(gasto.reparto[uid] || 0)]));
      }
    }
  }
  return calcularRepartoGasto({
    monto,
    miembros,
    tipoReparto: gasto?.tipoReparto || REGLAS_REPARTO.EQUITATIVO,
    porcentajesManuales: gasto?.porcentajesReparto || null,
    prioritarioUid: gasto?.pagadoPorUid || gasto?.creadoPor || null,
  }).reparto;
};

/**
 * Calcula la conciliación completa de la pareja:
 * - Estado acumulado del fondo compartido (todos los movimientos históricos
 *   hasta el fin del periodo seleccionado, o histórico completo si periodo = null)
 * - Movimientos y totales del periodo seleccionado (aportes del mes vs meta 50%,
 *   gastos del mes, desglose por categoría por persona)
 * - Conciliación exacta: cuánto del saldo del fondo le pertenece a cada uno +
 *   deudas directas por gastos pagados con tarjeta personal.
 */
export const calcularConciliacionPareja = ({
  pareja = {},
  movimientos = [],
  periodo = null,
}) => {
  const miembros = obtenerMiembrosNormalizados(pareja);
  const proporciones = calcularProporcionesAporte(miembros);
  const listaMovs = Array.isArray(movimientos) ? movimientos : [];

  // Para el saldo del fondo común, se consideran todos los movimientos históricos
  // (o hasta el periodo elegido inclusive si se pasa un periodo) para saber
  // exactamente cuánto dinero real hay en la cuenta compartida.
  const movsHastaPeriodo = periodo
    ? listaMovs.filter((m) => (m.periodo || extraerPeriodoDeFechaISO(m.fechaISO)) <= periodo)
    : listaMovs;

  const movsDelPeriodo = periodo
    ? listaMovs.filter((m) => (m.periodo || extraerPeriodoDeFechaISO(m.fechaISO)) === periodo)
    : listaMovs;

  const inicializarPorMiembro = () => Object.fromEntries(
    miembros.map((m) => [
      m.uid,
      {
        ...m,
        proporcionAporte: redondearCentavos((proporciones[m.uid] || 0) * 100),
        // Acumulados del fondo (propiedad exacta en la cuenta compartida)
        aportadoAcumulado: 0,
        consumoFondoAcumulado: 0,
        retirosFondoAcumulado: 0,
        saldoEnFondo: 0,
        // Del periodo seleccionado
        aportadoEnPeriodo: 0,
        retirosEnPeriodo: 0,
        faltanteAporteMes: m.aporteEsperado,
        excedenteAporteMes: 0,
        consumoEnPeriodo: 0,
        consumoFondoEnPeriodo: 0,
        consumoPersonalEnPeriodo: 0,
        pagadoPersonalEnPeriodo: 0,
        // Balance directo acumulado por gastos pagados con tarjeta personal
        pagadoPersonalAcumulado: 0,
        consumoPersonalAcumulado: 0,
        liquidacionesEnviadas: 0,
        liquidacionesRecibidas: 0,
        balanceDirecto: 0,
        // Balance neto total si liquidaran todo hoy (saldoEnFondo + balanceDirecto)
        posicionNetaTotal: 0,
      },
    ]),
  );

  const resumenPorMiembro = inicializarPorMiembro();

  let totalAportesFondoAcumulado = 0;
  let totalGastosFondoAcumulado = 0;
  let totalRetirosFondoAcumulado = 0;

  // 1) Recorrido histórico (hasta el periodo) para saldo real del fondo y deuda personal
  movsHastaPeriodo.forEach((mov) => {
    const monto = Math.max(0, redondearCentavos(mov?.monto || 0));
    if (monto <= 0) return;

    if (mov.tipo === TIPOS_MOVIMIENTO_PAREJA.APORTE) {
      totalAportesFondoAcumulado = redondearCentavos(totalAportesFondoAcumulado + monto);
      if (resumenPorMiembro[mov.miembroUid]) {
        resumenPorMiembro[mov.miembroUid].aportadoAcumulado = redondearCentavos(
          resumenPorMiembro[mov.miembroUid].aportadoAcumulado + monto,
        );
      }
      return;
    }

    if (mov.tipo === TIPOS_MOVIMIENTO_PAREJA.RETIRO) {
      totalRetirosFondoAcumulado = redondearCentavos(totalRetirosFondoAcumulado + monto);
      if (resumenPorMiembro[mov.miembroUid]) {
        resumenPorMiembro[mov.miembroUid].retirosFondoAcumulado = redondearCentavos(
          resumenPorMiembro[mov.miembroUid].retirosFondoAcumulado + monto,
        );
      }
      return;
    }

    if (mov.tipo === TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION) {
      if (resumenPorMiembro[mov.deUid]) {
        resumenPorMiembro[mov.deUid].liquidacionesEnviadas = redondearCentavos(
          resumenPorMiembro[mov.deUid].liquidacionesEnviadas + monto,
        );
      }
      if (resumenPorMiembro[mov.paraUid]) {
        resumenPorMiembro[mov.paraUid].liquidacionesRecibidas = redondearCentavos(
          resumenPorMiembro[mov.paraUid].liquidacionesRecibidas + monto,
        );
      }
      return;
    }

    if (mov.tipo === TIPOS_MOVIMIENTO_PAREJA.GASTO) {
      const reparto = obtenerRepartoEfectivo(mov, miembros);
      const origen = mov.origenPago || ORIGENES_PAGO_PAREJA.FONDO;

      if (origen === ORIGENES_PAGO_PAREJA.FONDO) {
        totalGastosFondoAcumulado = redondearCentavos(totalGastosFondoAcumulado + monto);
        miembros.forEach((m) => {
          resumenPorMiembro[m.uid].consumoFondoAcumulado = redondearCentavos(
            resumenPorMiembro[m.uid].consumoFondoAcumulado + (reparto[m.uid] || 0),
          );
        });
      } else {
        if (resumenPorMiembro[mov.pagadoPorUid]) {
          resumenPorMiembro[mov.pagadoPorUid].pagadoPersonalAcumulado = redondearCentavos(
            resumenPorMiembro[mov.pagadoPorUid].pagadoPersonalAcumulado + monto,
          );
        }
        miembros.forEach((m) => {
          resumenPorMiembro[m.uid].consumoPersonalAcumulado = redondearCentavos(
            resumenPorMiembro[m.uid].consumoPersonalAcumulado + (reparto[m.uid] || 0),
          );
        });
      }
    }
  });

  // 2) Recorrido del periodo seleccionado para KPIs del mes y categorías
  let totalAportesPeriodo = 0;
  let totalRetirosPeriodo = 0;
  let totalGastosPeriodo = 0;
  let totalGastosFondoPeriodo = 0;
  let totalGastosPersonalPeriodo = 0;
  let cantidadGastosPeriodo = 0;
  let cantidadGastosPendientesCorte = 0;
  const mapaCategorias = new Map();

  movsDelPeriodo.forEach((mov) => {
    const monto = Math.max(0, redondearCentavos(mov?.monto || 0));
    if (monto <= 0) return;

    if (mov.tipo === TIPOS_MOVIMIENTO_PAREJA.APORTE) {
      totalAportesPeriodo = redondearCentavos(totalAportesPeriodo + monto);
      if (resumenPorMiembro[mov.miembroUid]) {
        resumenPorMiembro[mov.miembroUid].aportadoEnPeriodo = redondearCentavos(
          resumenPorMiembro[mov.miembroUid].aportadoEnPeriodo + monto,
        );
      }
      return;
    }

    if (mov.tipo === TIPOS_MOVIMIENTO_PAREJA.RETIRO) {
      totalRetirosPeriodo = redondearCentavos(totalRetirosPeriodo + monto);
      if (resumenPorMiembro[mov.miembroUid]) {
        resumenPorMiembro[mov.miembroUid].retirosEnPeriodo = redondearCentavos(
          resumenPorMiembro[mov.miembroUid].retirosEnPeriodo + monto,
        );
      }
      return;
    }

    if (mov.tipo === TIPOS_MOVIMIENTO_PAREJA.GASTO) {
      const reparto = obtenerRepartoEfectivo(mov, miembros);
      const origen = mov.origenPago || ORIGENES_PAGO_PAREJA.FONDO;
      const categoria = mov.categoria || "gastosFijos";

      totalGastosPeriodo = redondearCentavos(totalGastosPeriodo + monto);
      cantidadGastosPeriodo += 1;
      if (!mov.corteId) cantidadGastosPendientesCorte += 1;

      if (origen === ORIGENES_PAGO_PAREJA.FONDO) {
        totalGastosFondoPeriodo = redondearCentavos(totalGastosFondoPeriodo + monto);
      } else {
        totalGastosPersonalPeriodo = redondearCentavos(totalGastosPersonalPeriodo + monto);
        if (resumenPorMiembro[mov.pagadoPorUid]) {
          resumenPorMiembro[mov.pagadoPorUid].pagadoPersonalEnPeriodo = redondearCentavos(
            resumenPorMiembro[mov.pagadoPorUid].pagadoPersonalEnPeriodo + monto,
          );
        }
      }

      miembros.forEach((m) => {
        const parte = reparto[m.uid] || 0;
        resumenPorMiembro[m.uid].consumoEnPeriodo = redondearCentavos(
          resumenPorMiembro[m.uid].consumoEnPeriodo + parte,
        );
        if (origen === ORIGENES_PAGO_PAREJA.FONDO) {
          resumenPorMiembro[m.uid].consumoFondoEnPeriodo = redondearCentavos(
            resumenPorMiembro[m.uid].consumoFondoEnPeriodo + parte,
          );
        } else {
          resumenPorMiembro[m.uid].consumoPersonalEnPeriodo = redondearCentavos(
            resumenPorMiembro[m.uid].consumoPersonalEnPeriodo + parte,
          );
        }
      });

      if (!mapaCategorias.has(categoria)) {
        mapaCategorias.set(categoria, {
          categoria,
          total: 0,
          cantidadGastos: 0,
          porMiembro: Object.fromEntries(miembros.map((m) => [m.uid, 0])),
        });
      }
      const entradaCat = mapaCategorias.get(categoria);
      entradaCat.total = redondearCentavos(entradaCat.total + monto);
      entradaCat.cantidadGastos += 1;
      miembros.forEach((m) => {
        entradaCat.porMiembro[m.uid] = redondearCentavos(
          (entradaCat.porMiembro[m.uid] || 0) + (reparto[m.uid] || 0),
        );
      });
    }
  });

  // 3) Cierre de saldos finales por miembro
  const saldoFondoTotal = redondearCentavos(
    totalAportesFondoAcumulado - totalGastosFondoAcumulado - totalRetirosFondoAcumulado,
  );
  const metaAportesMensual = redondearCentavos(
    miembros.reduce((acc, m) => acc + m.aporteEsperado, 0),
  );

  miembros.forEach((m) => {
    const r = resumenPorMiembro[m.uid];
    r.saldoEnFondo = redondearCentavos(
      r.aportadoAcumulado - r.consumoFondoAcumulado - r.retirosFondoAcumulado,
    );
    r.faltanteAporteMes = Math.max(0, redondearCentavos(r.aporteEsperado - r.aportadoEnPeriodo));
    r.excedenteAporteMes = Math.max(0, redondearCentavos(r.aportadoEnPeriodo - r.aporteEsperado));
    // Positivo = le deben dinero (pagó más de su parte); Negativo = debe dinero
    r.balanceDirecto = redondearCentavos(
      r.pagadoPersonalAcumulado - r.consumoPersonalAcumulado + r.liquidacionesEnviadas - r.liquidacionesRecibidas,
    );
    r.posicionNetaTotal = redondearCentavos(r.saldoEnFondo + r.balanceDirecto);
  });

  // 4) Transferencia sugerida para saldar gastos pagados de bolsa personal
  let transferenciaDirecta = null;
  if (miembros.length === 2) {
    const [mA, mB] = miembros;
    const balA = resumenPorMiembro[mA.uid].balanceDirecto;
    const balB = resumenPorMiembro[mB.uid].balanceDirecto;
    if (balA > 0.009 && balB < -0.009) {
      transferenciaDirecta = {
        deUid: mB.uid,
        deNombre: mB.nombre,
        paraUid: mA.uid,
        paraNombre: mA.nombre,
        monto: redondearCentavos(Math.min(balA, Math.abs(balB))),
      };
    } else if (balB > 0.009 && balA < -0.009) {
      transferenciaDirecta = {
        deUid: mA.uid,
        deNombre: mA.nombre,
        paraUid: mB.uid,
        paraNombre: mB.nombre,
        monto: redondearCentavos(Math.min(balB, Math.abs(balA))),
      };
    }
  }

  // Miembros con déficit en el fondo compartido (consumieron más de lo que aportaron)
  const reposicionesFondo = miembros
    .filter((m) => resumenPorMiembro[m.uid].saldoEnFondo < -0.009)
    .map((m) => ({
      uid: m.uid,
      nombre: m.nombre,
      monto: redondearCentavos(Math.abs(resumenPorMiembro[m.uid].saldoEnFondo)),
    }));

  const porCategoria = Array.from(mapaCategorias.values()).sort((a, b) => b.total - a.total);

  return {
    periodo,
    miembros,
    resumenPorMiembro,
    fondo: {
      saldoTotal: saldoFondoTotal,
      totalAportesAcumulado: totalAportesFondoAcumulado,
      totalGastosAcumulado: totalGastosFondoAcumulado,
      totalRetirosAcumulado: totalRetirosFondoAcumulado,
    },
    periodoResumen: {
      metaAportesMensual,
      totalAportes: totalAportesPeriodo,
      totalRetiros: totalRetirosPeriodo,
      totalGastos: totalGastosPeriodo,
      totalGastosFondo: totalGastosFondoPeriodo,
      totalGastosPersonal: totalGastosPersonalPeriodo,
      cantidadGastos: cantidadGastosPeriodo,
      cantidadGastosPendientesCorte,
    },
    porCategoria,
    transferenciaDirecta,
    reposicionesFondo,
  };
};

/**
 * Construye el snapshot del corte mensual con los gastos del periodo que aún
 * no han sido incluidos en ningún corte previo.
 */
export const construirResumenCorte = ({
  pareja = {},
  movimientos = [],
  periodo,
  creadoPorUid,
}) => {
  const periodoFinal = periodo || obtenerPeriodoActualPareja();
  const miembros = obtenerMiembrosNormalizados(pareja);
  const gastosPendientes = (Array.isArray(movimientos) ? movimientos : []).filter(
    (m) =>
      m.tipo === TIPOS_MOVIMIENTO_PAREJA.GASTO
      && (m.periodo || extraerPeriodoDeFechaISO(m.fechaISO)) === periodoFinal
      && !m.corteId,
  );

  if (gastosPendientes.length === 0) return null;

  const conciliacionPeriodo = calcularConciliacionPareja({
    pareja,
    movimientos,
    periodo: periodoFinal,
  });

  const mapaCategorias = new Map();
  let totalGastos = 0;
  let totalFondo = 0;
  let totalPersonal = 0;
  let cantidadGastosRegistradosEnZaldo = 0;
  const totalPorMiembro = Object.fromEntries(miembros.map((m) => [m.uid, 0]));
  const yaRegistradoPersonalPorMiembro = Object.fromEntries(miembros.map((m) => [m.uid, 0]));

  const gastosDetalle = gastosPendientes.map((g) => {
    const monto = Math.max(0, redondearCentavos(g.monto || 0));
    const reparto = obtenerRepartoEfectivo(g, miembros);
    const categoria = g.categoria || "gastosFijos";
    const origenPago = g.origenPago || ORIGENES_PAGO_PAREJA.FONDO;
    const pagador = g.pagadoPorUid || g.creadoPor || "";
    const registroZaldo = g.yaRegistradoEnZaldoPorUid || {};

    totalGastos = redondearCentavos(totalGastos + monto);
    if (origenPago === ORIGENES_PAGO_PAREJA.FONDO) {
      totalFondo = redondearCentavos(totalFondo + monto);
    } else {
      totalPersonal = redondearCentavos(totalPersonal + monto);
      if (pagador && registroZaldo[pagador] && yaRegistradoPersonalPorMiembro[pagador] !== undefined) {
        yaRegistradoPersonalPorMiembro[pagador] = redondearCentavos(
          yaRegistradoPersonalPorMiembro[pagador] + monto,
        );
      }
    }
    if (g.registradoDesdeZaldo || Object.values(registroZaldo).some(Boolean)) {
      cantidadGastosRegistradosEnZaldo += 1;
    }

    if (!mapaCategorias.has(categoria)) {
      mapaCategorias.set(categoria, {
        categoria,
        total: 0,
        cantidadGastos: 0,
        porMiembro: Object.fromEntries(miembros.map((m) => [m.uid, 0])),
      });
    }
    const cat = mapaCategorias.get(categoria);
    cat.total = redondearCentavos(cat.total + monto);
    cat.cantidadGastos += 1;

    miembros.forEach((m) => {
      const parte = reparto[m.uid] || 0;
      cat.porMiembro[m.uid] = redondearCentavos((cat.porMiembro[m.uid] || 0) + parte);
      totalPorMiembro[m.uid] = redondearCentavos((totalPorMiembro[m.uid] || 0) + parte);
    });

    return {
      id: g.id,
      fechaISO: g.fechaISO || "",
      categoria,
      nota: g.nota || "",
      monto,
      origenPago,
      pagadoPorUid: g.pagadoPorUid || g.creadoPor || "",
      tipoReparto: g.tipoReparto || REGLAS_REPARTO.EQUITATIVO,
      reparto,
    };
  });

  const porCategoria = Array.from(mapaCategorias.values()).sort((a, b) => b.total - a.total);

  const devengos = Object.fromEntries(
    miembros.map((m) => [
      m.uid,
      {
        estado: totalPorMiembro[m.uid] > 0 ? "pendiente" : "sin_cargo",
        totalADevengar: totalPorMiembro[m.uid],
        cuentaId: "",
        cuentaNombre: "",
        afectoSaldo: true,
        modoAgrupacion: "categoria",
        fechaDevengoISO: "",
        movimientosGenerados: [],
      },
    ]),
  );

  const resumenMiembros = Object.fromEntries(
    miembros.map((m) => {
      const r = conciliacionPeriodo.resumenPorMiembro[m.uid];
      return [
        m.uid,
        {
          uid: m.uid,
          nombre: m.nombre,
          salarioMensual: m.salarioMensual,
          porcentajeAporte: m.porcentajeAporte,
          aporteEsperado: m.aporteEsperado,
          aportadoEnPeriodo: r?.aportadoEnPeriodo || 0,
          consumoCorte: totalPorMiembro[m.uid],
          saldoEnFondoAlCorte: r?.saldoEnFondo || 0,
          balanceDirectoAlCorte: r?.balanceDirecto || 0,
        },
      ];
    }),
  );

  return {
    periodo: periodoFinal,
    etiqueta: formatearPeriodoLegible(periodoFinal),
    creadoPor: creadoPorUid || "",
    gastoIds: gastosPendientes.map((g) => g.id).filter(Boolean),
    cantidadGastos: gastosPendientes.length,
    totalGastos,
    totalFondo,
    totalPersonal,
    totalPorMiembro,
    yaRegistradoPersonalPorMiembro,
    cantidadGastosRegistradosEnZaldo,
    porCategoria,
    gastosDetalle,
    resumenMiembros,
    saldoFondoAlCorte: conciliacionPeriodo.fondo.saldoTotal,
    transferenciaDirectaAlCorte: conciliacionPeriodo.transferenciaDirecta,
    devengos,
  };
};

/**
 * Construye los movimientos individuales que se registrarán en Zaldo al
 * devengar un corte en la tarjeta/cuenta personal de `uid`.
 *
 * - modoAgrupacion = "categoria": agrupa por categoría (ej. $400 en comida -> $200 en comida para cada uno)
 * - modoAgrupacion = "detallado": crea un movimiento por cada gasto individual con su parte
 */
export const construirMovimientosDevengo = ({
  corte,
  uid,
  modoAgrupacion = "categoria",
  fechaISO = "",
  etiquetasCategorias = {},
}) => {
  if (!corte || !uid) return [];
  const etiquetaCorte = corte.etiqueta || formatearPeriodoLegible(corte.periodo);

  if (modoAgrupacion === "detallado") {
    return (corte.gastosDetalle || [])
      .map((gasto) => {
        const parte = redondearCentavos(gasto?.reparto?.[uid] || 0);
        if (parte <= 0) return null;
        const descripcion = gasto.nota ? ` · ${gasto.nota}` : "";
        return {
          monto: parte,
          tipoDeMovimiento: "gasto",
          categoria: gasto.categoria || "gastosFijos",
          nota: `Pareja (${etiquetaCorte})${descripcion}`,
          fechaMovimiento: fechaISO || gasto.fechaISO || "",
          esPersonal: true,
          esExtraordinario: false,
          pagoAMeses: null,
        };
      })
      .filter(Boolean);
  }

  // Modo agrupado por categoría (Recomendado)
  return (corte.porCategoria || [])
    .map((cat) => {
      const parte = redondearCentavos(cat?.porMiembro?.[uid] || 0);
      if (parte <= 0) return null;
      const nombreCat = etiquetasCategorias[cat.categoria] || cat.categoria;
      const plural = cat.cantidadGastos === 1 ? "1 gasto" : `${cat.cantidadGastos} gastos`;
      return {
        monto: parte,
        tipoDeMovimiento: "gasto",
        categoria: cat.categoria || "gastosFijos",
        nota: `Corte pareja ${etiquetaCorte} · ${nombreCat} (${plural})`,
        fechaMovimiento: fechaISO || "",
        esPersonal: true,
        esExtraordinario: false,
        pagoAMeses: null,
      };
    })
    .filter(Boolean);
};
