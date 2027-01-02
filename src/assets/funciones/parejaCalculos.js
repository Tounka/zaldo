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
  REEMBOLSO: "reembolso",
  LIQUIDACION: "liquidacion",
  AJUSTE: "ajuste",
  TRASPASO: "traspaso",
};

export const TIPOS_CUENTA_PAREJA = {
  DEBITO: "debito",
  EFECTIVO: "efectivo",
  INVERSION: "inversion",
  CREDITO: "credito",
};

export const COLORES_CUENTA_PAREJA = [
  "#533b8f",
  "#006c67",
  "#1d4ed8",
  "#9d174d",
  "#b45309",
  "#0f766e",
  "#6d28d9",
  "#334155",
];

export const ORIGENES_PAGO_PAREJA = {
  FONDO: "fondo",
  PERSONAL: "personal",
};

export const CATEGORIAS_INTERNAS_PAREJA = new Set([
  "pagoTarjeta",
  "transferencia",
  "ingreso",
]);

export const filtrarCategoriasGastoPareja = (categorias = []) => (
  Array.isArray(categorias)
    ? categorias.filter((c) => !CATEGORIAS_INTERNAS_PAREJA.has(c?.value))
    : []
);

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
 * Construye el payload normalizado de un gasto compartido en pareja, tanto para
 * gastos ligados a una cuenta personal de Zaldo como para gastos sin cuenta
 * (anónimos) o del fondo común.
 */
export const construirGastoParejaPayload = ({
  monto,
  categoria = "gastosFijos",
  fechaISO = "",
  nota = "",
  origenPago = ORIGENES_PAGO_PAREJA.PERSONAL,
  pagadoPorUid = "",
  miUid = "",
  miembros = [],
  tipoReparto = REGLAS_REPARTO.EQUITATIVO,
  porcentajePrimero = 50,
  montoPrimero = 0,
  cuentaPersonal = null,
  cuentaPareja = null,
  pagoAMeses = null,
  registrarEnZaldo = false,
  sinCuenta = false,
  incluirLimpiezaCuenta = false,
}) => {
  const montoNumero = Math.max(0, redondearCentavos(monto));
  const esPersonal = origenPago === ORIGENES_PAGO_PAREJA.PERSONAL;
  const esFondo = origenPago === ORIGENES_PAGO_PAREJA.FONDO;
  const esSinCuenta = Boolean(sinCuenta && esPersonal);
  const pagadorEfectivo = esPersonal
    ? (pagadoPorUid || miUid || miembros[0]?.uid || "")
    : (miUid || pagadoPorUid || miembros[0]?.uid || "");

  const vistaPrevia = calcularVistaPreviaRepartoPareja({
    monto: montoNumero,
    miembros,
    tipoReparto,
    porcentajePrimero,
    montoPrimero,
    prioritarioUid: pagadorEfectivo,
  });

  const payload = {
    tipo: TIPOS_MOVIMIENTO_PAREJA.GASTO,
    monto: montoNumero,
    categoria: categoria || "gastosFijos",
    fechaISO,
    periodo: extraerPeriodoDeFechaISO(fechaISO),
    nota: String(nota || "").trim(),
    origenPago,
    pagadoPorUid: pagadorEfectivo,
    sinCuenta: esSinCuenta,
    tipoReparto,
    reparto: vistaPrevia.reparto,
    porcentajesReparto: vistaPrevia.porcentajes,
  };

  if (esPersonal && !esSinCuenta && cuentaPersonal?.id) {
    payload.cuentaPersonalId = cuentaPersonal.id;
    payload.cuentaPersonalNombre = cuentaPersonal.nombre;
    payload.pagoAMeses = cuentaPersonal.tipoDeCuenta === "credito" ? (pagoAMeses || null) : null;
  } else if (incluirLimpiezaCuenta) {
    payload.cuentaPersonalId = null;
    payload.cuentaPersonalNombre = null;
    payload.pagoAMeses = null;
  }

  if (esFondo && cuentaPareja?.id) {
    payload.cuentaParejaId = cuentaPareja.id;
    payload.cuentaParejaNombre = cuentaPareja.nombre;
  } else if (incluirLimpiezaCuenta) {
    payload.cuentaParejaId = null;
    payload.cuentaParejaNombre = null;
  }

  if (registrarEnZaldo && !esSinCuenta && miUid) {
    payload.yaRegistradoEnZaldoPorUid = { [miUid]: true };
    payload.registradoDesdeZaldo = true;
  }

  return payload;
};

/**
 * Construye el payload normalizado para crear o editar un movimiento del fondo
 * compartido (aporte, retiro o liquidación), recalculando siempre el `periodo`
 * a partir de `fechaISO` para que cambiar la fecha actualice el mes correcto.
 */
export const construirMovimientoFondoParejaPayload = ({
  tipo = TIPOS_MOVIMIENTO_PAREJA.APORTE,
  monto,
  fechaISO = "",
  nota = "",
  miembroUid = "",
  deUid = "",
  paraUid = "",
  miUid = "",
  cuentaOrigen = null,
  cuentaPareja = null,
  descuentaCuenta = false,
  esEdicion = false,
}) => {
  const montoNumero = Math.max(0, redondearCentavos(monto));
  const fechaLimpia = String(fechaISO || "").trim();
  const payload = {
    tipo,
    monto: montoNumero,
    fechaISO: fechaLimpia,
    periodo: extraerPeriodoDeFechaISO(fechaLimpia),
    nota: String(nota || "").trim(),
  };

  if (!esEdicion && miUid) {
    payload.creadoPor = miUid;
  }

  if (tipo === TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION) {
    payload.deUid = deUid;
    payload.paraUid = paraUid;
    if (esEdicion) {
      payload.miembroUid = null;
    }
  } else {
    payload.miembroUid = miembroUid || miUid;
    if (esEdicion) {
      payload.deUid = null;
      payload.paraUid = null;
    }
  }

  if (!esEdicion && descuentaCuenta && cuentaOrigen?.id) {
    if (tipo === TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO || tipo === TIPOS_MOVIMIENTO_PAREJA.RETIRO) {
      payload.cuentaDestinoId = cuentaOrigen.id;
      payload.cuentaDestinoNombre = cuentaOrigen.nombre;
      if (miUid && payload.miembroUid !== miUid) payload.recibidoPorUid = miUid;
    } else {
      payload.cuentaOrigenId = cuentaOrigen.id;
      payload.cuentaOrigenNombre = cuentaOrigen.nombre;
    }
  }

  if (tipo !== TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION && cuentaPareja?.id) {
    payload.cuentaParejaId = cuentaPareja.id;
    payload.cuentaParejaNombre = cuentaPareja.nombre;
  } else if (esEdicion) {
    payload.cuentaParejaId = null;
    payload.cuentaParejaNombre = null;
  }

  return payload;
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
 *
 * Con `saldosAlDia` el fondo y lo pendiente incluyen también los meses
 * posteriores a `periodo`: así un mes pasado no vuelve a ofrecer un reembolso ya pagado.
 */
export const calcularConciliacionPareja = ({
  pareja = {},
  movimientos = [],
  periodo = null,
  saldosAlDia = false,
}) => {
  const miembros = obtenerMiembrosNormalizados(pareja);
  const proporciones = calcularProporcionesAporte(miembros);
  const listaMovs = Array.isArray(movimientos) ? movimientos : [];

  // Para el saldo del fondo común, se consideran todos los movimientos históricos
  // (o hasta el periodo elegido inclusive si se pasa un periodo) para saber
  // exactamente cuánto dinero real hay en la cuenta compartida.
  const movsHastaPeriodo = periodo && !saldosAlDia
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
        reembolsosRecibidosAcumulado: 0,
        saldoEnFondo: 0,
        porRetirarDelFondo: 0,
        saldoConReembolsoEnFondo: 0,
        recibidoDeMas: 0,
        // Del periodo seleccionado
        aportadoEnPeriodo: 0,
        retirosEnPeriodo: 0,
        reembolsosEnPeriodo: 0,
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
  let totalReembolsosFondoAcumulado = 0;

  // 1) Recorrido histórico (hasta el periodo) para saldo real del fondo y reembolsos/deuda personal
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

    if (mov.tipo === TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO) {
      totalReembolsosFondoAcumulado = redondearCentavos(totalReembolsosFondoAcumulado + monto);
      if (resumenPorMiembro[mov.miembroUid]) {
        resumenPorMiembro[mov.miembroUid].reembolsosRecibidosAcumulado = redondearCentavos(
          resumenPorMiembro[mov.miembroUid].reembolsosRecibidosAcumulado + monto,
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
        const pagador = resumenPorMiembro[mov.pagadoPorUid || mov.creadoPor];
        if (pagador) pagador.pagadoPersonalAcumulado = redondearCentavos(pagador.pagadoPersonalAcumulado + monto);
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
  let totalReembolsosPeriodo = 0;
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

    if (mov.tipo === TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO) {
      totalReembolsosPeriodo = redondearCentavos(totalReembolsosPeriodo + monto);
      if (resumenPorMiembro[mov.miembroUid]) {
        resumenPorMiembro[mov.miembroUid].reembolsosEnPeriodo = redondearCentavos(
          resumenPorMiembro[mov.miembroUid].reembolsosEnPeriodo + monto,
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
        const pagador = resumenPorMiembro[mov.pagadoPorUid || mov.creadoPor];
        if (pagador) pagador.pagadoPersonalEnPeriodo = redondearCentavos(pagador.pagadoPersonalEnPeriodo + monto);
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
  const usaFondoCompartido = (
    totalAportesFondoAcumulado > 0
    || totalGastosFondoAcumulado > 0
    || totalRetirosFondoAcumulado > 0
    || totalReembolsosFondoAcumulado > 0
  );

  const saldoFondoTotal = redondearCentavos(
    totalAportesFondoAcumulado
    - totalGastosFondoAcumulado
    - totalRetirosFondoAcumulado
    - totalReembolsosFondoAcumulado,
  );
  const metaAportesMensual = redondearCentavos(
    miembros.reduce((acc, m) => acc + m.aporteEsperado, 0),
  );

  miembros.forEach((m) => {
    const r = resumenPorMiembro[m.uid];
    r.faltanteAporteMes = Math.max(0, redondearCentavos(r.aporteEsperado - r.aportadoEnPeriodo));
    r.excedenteAporteMes = Math.max(0, redondearCentavos(r.aportadoEnPeriodo - r.aporteEsperado));

    // Balance estilo Splitwise (referencia cuando NO usan fondo compartido)
    r.balanceDirecto = redondearCentavos(
      r.pagadoPersonalAcumulado - r.consumoPersonalAcumulado + r.liquidacionesEnviadas - r.liquidacionesRecibidas,
    );

    if (usaFondoCompartido) {
      // Con fondo común: todos los gastos (fondo + tarjeta personal) se descuentan
      // de la participación real de cada miembro en el fondo, y quien pagó con su
      // tarjeta personal tiene derecho a retirar el 100% de ese monto del fondo.
      // Invariante: Σ (saldoEnFondo + porRetirarDelFondo) === fondo.saldoTotal
      const pendiente = redondearCentavos(
        r.pagadoPersonalAcumulado
        - r.reembolsosRecibidosAcumulado
        - r.liquidacionesRecibidas,
      );
      // Lo recibido de más sale de su propia parte del fondo, como un retiro.
      const recibidoDeMas = Math.max(0, -pendiente);
      r.saldoEnFondo = redondearCentavos(
        r.aportadoAcumulado
        - r.consumoFondoAcumulado
        - r.consumoPersonalAcumulado
        - r.retirosFondoAcumulado
        + r.liquidacionesEnviadas
        - recibidoDeMas,
      );
      r.porRetirarDelFondo = Math.max(0, pendiente);
      r.recibidoDeMas = recibidoDeMas;
      r.saldoConReembolsoEnFondo = redondearCentavos(r.saldoEnFondo + r.porRetirarDelFondo);
      r.posicionNetaTotal = r.saldoConReembolsoEnFondo;
    } else {
      r.saldoEnFondo = 0;
      r.porRetirarDelFondo = 0;
      r.saldoConReembolsoEnFondo = 0;
      r.posicionNetaTotal = r.balanceDirecto;
    }
  });

  // 4) Reembolsos pendientes desde el fondo compartido (cuando usan fondo común)
  const reembolsosPendientesFondo = usaFondoCompartido
    ? miembros
      .filter((m) => resumenPorMiembro[m.uid].porRetirarDelFondo > 0.009)
      .map((m) => ({
        uid: m.uid,
        nombre: m.nombre,
        monto: resumenPorMiembro[m.uid].porRetirarDelFondo,
      }))
    : [];

  const totalPorReembolsar = redondearCentavos(
    reembolsosPendientesFondo.reduce((acc, item) => acc + item.monto, 0),
  );
  const saldoLibreFondo = redondearCentavos(saldoFondoTotal - totalPorReembolsar);
  const fondoAlcanzaParaReembolsos = saldoFondoTotal + 0.009 >= totalPorReembolsar;

  // 5) Transferencia directa persona-a-persona (solo cuando NO usan fondo común)
  let transferenciaDirecta = null;
  if (!usaFondoCompartido && miembros.length === 2) {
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
  const reposicionesFondo = usaFondoCompartido
    ? miembros
      .filter((m) => resumenPorMiembro[m.uid].saldoEnFondo < -0.009)
      .map((m) => ({
        uid: m.uid,
        nombre: m.nombre,
        monto: redondearCentavos(Math.abs(resumenPorMiembro[m.uid].saldoEnFondo)),
      }))
    : [];

  const porCategoria = Array.from(mapaCategorias.values()).sort((a, b) => b.total - a.total);

  return {
    periodo,
    usaFondoCompartido,
    miembros,
    resumenPorMiembro,
    fondo: {
      saldoTotal: saldoFondoTotal,
      saldoLibre: saldoLibreFondo,
      totalPorReembolsar,
      alcanzaParaReembolsos: fondoAlcanzaParaReembolsos,
      totalAportesAcumulado: totalAportesFondoAcumulado,
      totalGastosAcumulado: totalGastosFondoAcumulado,
      totalRetirosAcumulado: totalRetirosFondoAcumulado,
      totalReembolsosAcumulado: totalReembolsosFondoAcumulado,
    },
    periodoResumen: {
      metaAportesMensual,
      totalAportes: totalAportesPeriodo,
      totalRetiros: totalRetirosPeriodo,
      totalReembolsos: totalReembolsosPeriodo,
      totalGastos: totalGastosPeriodo,
      totalGastosFondo: totalGastosFondoPeriodo,
      totalGastosPersonal: totalGastosPersonalPeriodo,
      cantidadGastos: cantidadGastosPeriodo,
      cantidadGastosPendientesCorte,
    },
    porCategoria,
    reembolsosPendientesFondo,
    transferenciaDirecta,
    reposicionesFondo,
  };
};

/**
 * Busca un reembolso por justo lo que una persona recibió de más y que cabe en lo
 * que a la otra le falta: casi siempre lo retiró uno en nombre del otro.
 * @returns {{ movimiento, deUid, paraUid, monto } | null}
 */
export const detectarReembolsoPorReasignar = ({ conciliacion, movimientos = [] }) => {
  const resumen = conciliacion?.resumenPorMiembro || {};
  const pendientes = conciliacion?.reembolsosPendientesFondo || [];
  const candidatos = movimientos
    .filter((mov) => mov.tipo === TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO)
    .sort((a, b) => String(b.fechaISO || "").localeCompare(String(a.fechaISO || ""))
      || (b.fecha?.seconds || 0) - (a.fecha?.seconds || 0));

  for (const movimiento of candidatos) {
    const monto = redondearCentavos(movimiento.monto);
    const deUid = movimiento.miembroUid;
    const destino = pendientes.find((item) => item.uid !== deUid && item.monto + 0.009 >= monto);
    if (monto > 0 && destino && redondearCentavos(resumen[deUid]?.recibidoDeMas) === monto) {
      return { movimiento, deUid, paraUid: destino.uid, monto };
    }
  }
  return null;
};

/**
 * Cambios que un gasto en pareja hereda cuando se corrige su movimiento personal.
 * Solo incluye lo que cambió en esa corrección; null si nada le afecta.
 */
export const construirCambiosGastoDesdePersonal = ({ gasto, anterior, nuevo }) => {
  const cambios = {};
  const monto = redondearCentavos(Math.abs(Number(nuevo.monto || 0)));
  if (monto !== redondearCentavos(Math.abs(Number(anterior.monto || 0)))) {
    cambios.monto = monto;
    const uids = Object.keys(gasto.reparto || {});
    if (uids.length > 0 && gasto.porcentajesReparto) {
      cambios.reparto = calcularRepartoGasto({
        monto,
        miembros: uids,
        tipoReparto: REGLAS_REPARTO.PORCENTAJE,
        porcentajesManuales: gasto.porcentajesReparto,
        prioritarioUid: gasto.pagadoPorUid,
      }).reparto;
    }
  }
  if (nuevo.fechaISO !== anterior.fechaISO) {
    cambios.fechaISO = nuevo.fechaISO;
    cambios.periodo = extraerPeriodoDeFechaISO(nuevo.fechaISO);
  }
  if ((nuevo.categoria || "") !== (anterior.categoria || "")) cambios.categoria = nuevo.categoria || "gastosFijos";
  if ((nuevo.nota || "") !== (anterior.nota || "")) cambios.nota = nuevo.nota || "";
  return Object.keys(cambios).length > 0 ? cambios : null;
};

/**
 * Construye el snapshot del corte o precorte (corte parcial) con los gastos
 * del periodo que aún no han sido incluidos en ningún corte previo.
 * Permite filtrar opcionalmente hasta una fecha (`fechaHastaISO`) o por una
 * lista específica de `gastoIdsSeleccionados`.
 */
export const construirResumenCorte = ({
  pareja = {},
  movimientos = [],
  periodo,
  creadoPorUid,
  fechaHastaISO = null,
  gastoIdsSeleccionados = null,
  etiquetaPersonalizada = "",
  esPrecorte = false,
}) => {
  const periodoFinal = periodo || obtenerPeriodoActualPareja();
  const miembros = obtenerMiembrosNormalizados(pareja);
  const filtroIds = Array.isArray(gastoIdsSeleccionados) && gastoIdsSeleccionados.length > 0
    ? new Set(gastoIdsSeleccionados)
    : null;
  const fechaLimite = String(fechaHastaISO || "").trim() || null;

  const gastosPendientes = (Array.isArray(movimientos) ? movimientos : []).filter((m) => {
    if (m.tipo !== TIPOS_MOVIMIENTO_PAREJA.GASTO) return false;
    if ((m.periodo || extraerPeriodoDeFechaISO(m.fechaISO)) !== periodoFinal) return false;
    if (m.corteId) return false;
    if (fechaLimite && String(m.fechaISO || "") > fechaLimite) return false;
    if (filtroIds && !filtroIds.has(m.id)) return false;
    return true;
  });

  if (gastosPendientes.length === 0) return null;

  const conciliacionPeriodo = calcularConciliacionPareja({
    pareja,
    movimientos,
    periodo: periodoFinal,
  });
  const conciliacionHoy = calcularConciliacionPareja({
    pareja,
    movimientos,
    periodo: periodoFinal,
    saldosAlDia: true,
  });

  const mapaCategorias = new Map();
  let totalGastos = 0;
  let totalFondo = 0;
  let totalPersonal = 0;
  let cantidadGastosRegistradosEnZaldo = 0;
  const totalPorMiembro = Object.fromEntries(miembros.map((m) => [m.uid, 0]));
  const pagadoPersonalPorMiembro = Object.fromEntries(miembros.map((m) => [m.uid, 0]));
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
      if (pagador && pagadoPersonalPorMiembro[pagador] !== undefined) {
        pagadoPersonalPorMiembro[pagador] = redondearCentavos(
          pagadoPersonalPorMiembro[pagador] + monto,
        );
      }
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
          pagadoPersonalCorte: pagadoPersonalPorMiembro[m.uid] || 0,
          porRetirarDelFondoAlCorte: r?.porRetirarDelFondo || 0,
          saldoEnFondoAlCorte: r?.saldoEnFondo || 0,
          balanceDirectoAlCorte: r?.balanceDirecto || 0,
        },
      ];
    }),
  );

  const reembolsosSugeridos = miembros
    .map((m) => {
      const pagadoEnCorte = pagadoPersonalPorMiembro[m.uid] || 0;
      const pendienteFondo = conciliacionHoy.usaFondoCompartido
        ? (conciliacionHoy.resumenPorMiembro[m.uid]?.porRetirarDelFondo || 0)
        : pagadoEnCorte;
      const montoPendiente = redondearCentavos(Math.min(pagadoEnCorte, pendienteFondo));
      return {
        uid: m.uid,
        nombre: m.nombre,
        monto: montoPendiente,
      };
    })
    .filter((item) => item.monto > 0.009);

  const etiquetaLimpia = String(etiquetaPersonalizada || "").trim();
  const etiquetaBase = formatearPeriodoLegible(periodoFinal);
  const etiquetaFinal = etiquetaLimpia || (esPrecorte ? `Precorte ${etiquetaBase}` : etiquetaBase);

  return {
    periodo: periodoFinal,
    etiqueta: etiquetaFinal,
    esPrecorte: Boolean(esPrecorte),
    fechaHastaISO: fechaLimite,
    creadoPor: creadoPorUid || "",
    gastoIds: gastosPendientes.map((g) => g.id).filter(Boolean),
    cantidadGastos: gastosPendientes.length,
    totalGastos,
    totalFondo,
    totalPersonal,
    totalPorMiembro,
    pagadoPersonalPorMiembro,
    reembolsosSugeridos,
    yaRegistradoPersonalPorMiembro,
    cantidadGastosRegistradosEnZaldo,
    porCategoria,
    gastosDetalle,
    resumenMiembros,
    usaFondoCompartido: conciliacionPeriodo.usaFondoCompartido,
    saldoFondoAlCorte: conciliacionPeriodo.fondo.saldoTotal,
    saldoFondoLibreAlCorte: conciliacionPeriodo.fondo.saldoLibre,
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

/**
 * Construye el resumen detallado de cuánto va aportando cada integrante en un
 * periodo (mes) determinado:
 * - Aportes, retiros y reembolsos del fondo común vs. meta mensual individual y global
 * - Gastos compartidos pagados directamente de cuenta/tarjeta personal
 * - Liquidaciones enviadas/recibidas en el mes
 * - Total desembolsado en el mes por cada persona y porcentajes de participación
 * - Listado cronológico (más reciente primero) de aportes/retiros y pagos personales
 */
export const construirResumenAportesMes = ({
  pareja = {},
  movimientos = [],
  periodo = null,
}) => {
  const periodoFinal = periodo || obtenerPeriodoActualPareja();
  const conciliacion = calcularConciliacionPareja({
    pareja,
    movimientos,
    periodo: periodoFinal,
  });

  const miembros = conciliacion.miembros || [];
  const listaMovs = Array.isArray(movimientos) ? movimientos : [];
  const movsDelPeriodo = listaMovs.filter(
    (m) => (m.periodo || extraerPeriodoDeFechaISO(m.fechaISO)) === periodoFinal,
  );

  const contadoresPorUid = Object.fromEntries(
    miembros.map((m) => [
      m.uid,
      {
        cantidadAportes: 0,
        cantidadRetiros: 0,
        cantidadPagosPersonal: 0,
        liquidacionesEnviadasMes: 0,
        liquidacionesRecibidasMes: 0,
      },
    ]),
  );

  const aportesDetalle = [];
  const reembolsosDetalle = [];
  const pagosPersonalesDetalle = [];

  movsDelPeriodo.forEach((mov) => {
    const monto = Math.max(0, redondearCentavos(mov?.monto || 0));
    if (monto <= 0) return;

    if (mov.tipo === TIPOS_MOVIMIENTO_PAREJA.APORTE) {
      if (contadoresPorUid[mov.miembroUid]) {
        contadoresPorUid[mov.miembroUid].cantidadAportes += 1;
      }
      aportesDetalle.push({ ...mov, monto });
      return;
    }

    if (mov.tipo === TIPOS_MOVIMIENTO_PAREJA.RETIRO) {
      if (contadoresPorUid[mov.miembroUid]) {
        contadoresPorUid[mov.miembroUid].cantidadRetiros += 1;
      }
      aportesDetalle.push({ ...mov, monto });
      return;
    }

    if (mov.tipo === TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO) {
      reembolsosDetalle.push({ ...mov, monto });
      return;
    }

    if (mov.tipo === TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION) {
      if (contadoresPorUid[mov.deUid]) {
        contadoresPorUid[mov.deUid].liquidacionesEnviadasMes = redondearCentavos(
          contadoresPorUid[mov.deUid].liquidacionesEnviadasMes + monto,
        );
      }
      if (contadoresPorUid[mov.paraUid]) {
        contadoresPorUid[mov.paraUid].liquidacionesRecibidasMes = redondearCentavos(
          contadoresPorUid[mov.paraUid].liquidacionesRecibidasMes + monto,
        );
      }
      return;
    }

    if (
      mov.tipo === TIPOS_MOVIMIENTO_PAREJA.GASTO
      && (mov.origenPago || ORIGENES_PAGO_PAREJA.FONDO) === ORIGENES_PAGO_PAREJA.PERSONAL
    ) {
      const pagadorUid = mov.pagadoPorUid || mov.creadoPor || "";
      if (contadoresPorUid[pagadorUid]) {
        contadoresPorUid[pagadorUid].cantidadPagosPersonal += 1;
      }
      pagosPersonalesDetalle.push({ ...mov, monto, pagadoPorUid: pagadorUid });
    }
  });

  const ordenarDesc = (a, b) => String(b.fechaISO || "").localeCompare(String(a.fechaISO || ""));
  aportesDetalle.sort(ordenarDesc);
  reembolsosDetalle.sort(ordenarDesc);
  pagosPersonalesDetalle.sort(ordenarDesc);

  const totalAportesFondo = conciliacion.periodoResumen.totalAportes;
  const totalRetirosFondo = conciliacion.periodoResumen.totalRetiros;
  const totalAportesNetosFondo = redondearCentavos(totalAportesFondo - totalRetirosFondo);
  const totalPagadoPersonal = conciliacion.periodoResumen.totalGastosPersonal;
  const totalReembolsos = conciliacion.periodoResumen.totalReembolsos;
  const totalDesembolsadoMes = redondearCentavos(totalAportesNetosFondo + totalPagadoPersonal - totalReembolsos);
  const metaMensualTotal = conciliacion.periodoResumen.metaAportesMensual;
  const faltanteGlobal = Math.max(0, redondearCentavos(metaMensualTotal - totalAportesFondo));
  const porcentajeMetaGlobal = metaMensualTotal > 0
    ? redondearCentavos((totalAportesFondo / metaMensualTotal) * 100)
    : (totalAportesFondo > 0 ? 100 : 0);

  const baseMiembros = miembros.map((m) => {
    const r = conciliacion.resumenPorMiembro[m.uid] || {};
    const c = contadoresPorUid[m.uid] || {};
    const aportadoFondo = r.aportadoEnPeriodo || 0;
    const retirosFondo = r.retirosEnPeriodo || 0;
    const aporteNetoFondo = redondearCentavos(aportadoFondo - retirosFondo);
    const pagadoPersonal = r.pagadoPersonalEnPeriodo || 0;
    const reembolsado = r.reembolsosEnPeriodo || 0;
    const liquidacionesEnviadasMes = c.liquidacionesEnviadasMes || 0;
    const liquidacionesRecibidasMes = c.liquidacionesRecibidasMes || 0;
    const totalDesembolsado = redondearCentavos(
      aporteNetoFondo + pagadoPersonal - reembolsado + liquidacionesEnviadasMes - liquidacionesRecibidasMes,
    );
    const consumoMes = r.consumoEnPeriodo || 0;
    const porcentajeMeta = m.aporteEsperado > 0
      ? redondearCentavos((aportadoFondo / m.aporteEsperado) * 100)
      : (aportadoFondo > 0 ? 100 : 0);

    return {
      uid: m.uid,
      nombre: m.nombre,
      primerNombre: String(m.nombre || "Integrante").trim().split(/\s+/)[0] || "Integrante",
      salarioMensual: m.salarioMensual,
      porcentajeAporte: m.porcentajeAporte,
      aporteEsperado: m.aporteEsperado,
      proporcionAporte: r.proporcionAporte || 0,
      aportadoFondo,
      cantidadAportes: c.cantidadAportes || 0,
      retirosFondo,
      cantidadRetiros: c.cantidadRetiros || 0,
      aporteNetoFondo,
      faltanteMeta: r.faltanteAporteMes || 0,
      excedenteMeta: r.excedenteAporteMes || 0,
      porcentajeMeta,
      pagadoPersonal,
      reembolsado,
      cantidadPagosPersonal: c.cantidadPagosPersonal || 0,
      liquidacionesEnviadasMes,
      liquidacionesRecibidasMes,
      totalDesembolsadoMes: totalDesembolsado,
      consumoMes,
      diferenciaMes: redondearCentavos(totalDesembolsado - consumoMes),
      saldoEnFondo: r.saldoEnFondo || 0,
    };
  });

  const sumaDesembolsoPositivo = redondearCentavos(
    baseMiembros.reduce((acc, item) => acc + Math.max(0, item.totalDesembolsadoMes), 0),
  );

  const porMiembro = baseMiembros.map((item) => ({
    ...item,
    participacionAportesPct: totalAportesFondo > 0
      ? redondearCentavos((item.aportadoFondo / totalAportesFondo) * 100)
      : 0,
    participacionTotalMesPct: sumaDesembolsoPositivo > 0
      ? redondearCentavos((Math.max(0, item.totalDesembolsadoMes) / sumaDesembolsoPositivo) * 100)
      : 0,
  }));

  return {
    periodo: periodoFinal,
    etiqueta: formatearPeriodoLegible(periodoFinal),
    totalAportesFondo,
    totalRetirosFondo,
    totalAportesNetosFondo,
    totalPagadoPersonal,
    totalReembolsos,
    totalDesembolsadoMes,
    metaMensualTotal,
    faltanteGlobal,
    porcentajeMetaGlobal,
    porMiembro,
    aportesDetalle,
    reembolsosDetalle,
    pagosPersonalesDetalle,
  };
};

/**
 * Devuelve el mapa `{ [cuentaParejaId]: delta }` que un movimiento aplica
 * sobre los saldos de las cuentas compartidas de la pareja.
 */
export const calcularDeltasCuentasPorMovimiento = (movimiento = {}) => {
  if (!movimiento || !movimiento.tipo) return {};
  const deltas = {};
  const acumular = (id, delta) => {
    if (!id) return;
    const valor = redondearCentavos(delta);
    if (valor === 0) return;
    deltas[id] = redondearCentavos((deltas[id] || 0) + valor);
    if (deltas[id] === 0) delete deltas[id];
  };

  const monto = Math.max(0, redondearCentavos(movimiento.monto || 0));

  if (movimiento.tipo === TIPOS_MOVIMIENTO_PAREJA.APORTE) {
    acumular(movimiento.cuentaParejaId, monto);
  } else if (
    movimiento.tipo === TIPOS_MOVIMIENTO_PAREJA.RETIRO
    || movimiento.tipo === TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO
  ) {
    acumular(movimiento.cuentaParejaId, -monto);
  } else if (
    movimiento.tipo === TIPOS_MOVIMIENTO_PAREJA.GASTO
    && (movimiento.origenPago || ORIGENES_PAGO_PAREJA.FONDO) === ORIGENES_PAGO_PAREJA.FONDO
  ) {
    acumular(movimiento.cuentaParejaId, -monto);
  } else if (movimiento.tipo === TIPOS_MOVIMIENTO_PAREJA.TRASPASO) {
    acumular(movimiento.cuentaOrigenParejaId, -monto);
    acumular(movimiento.cuentaDestinoParejaId, monto);
  } else if (movimiento.tipo === TIPOS_MOVIMIENTO_PAREJA.AJUSTE) {
    acumular(movimiento.cuentaParejaId, redondearCentavos(movimiento.diferencia || 0));
  }

  return deltas;
};

/**
 * Calcula los deltas netos a aplicar en Firestore cuando un movimiento se edita
 * (o se elimina pasando `nuevo = null`): `deltas(nuevo) - deltas(anterior)`.
 */
export const calcularDeltasCambioMovimiento = (anterior = null, nuevo = null) => {
  const prev = anterior ? calcularDeltasCuentasPorMovimiento(anterior) : {};
  const next = nuevo ? calcularDeltasCuentasPorMovimiento(nuevo) : {};
  const ids = new Set([...Object.keys(prev), ...Object.keys(next)]);
  const resultado = {};
  ids.forEach((id) => {
    const diff = redondearCentavos((next[id] || 0) - (prev[id] || 0));
    if (diff !== 0) resultado[id] = diff;
  });
  return resultado;
};

/**
 * Resume las cuentas compartidas de la pareja ("dónde está el dinero") y
 * verifica el cuadre contra el saldo teórico del fondo compartido.
 */
export const calcularResumenCuentasPareja = ({
  cuentas = [],
  saldoFondoTeorico = 0,
} = {}) => {
  const lista = Array.isArray(cuentas) ? cuentas : [];
  let totalLiquido = 0;
  let totalNoLiquido = 0;
  let totalDeudaCredito = 0;
  let saldoNetoCuentas = 0;
  let totalPositivo = 0;

  const porTipo = {
    [TIPOS_CUENTA_PAREJA.DEBITO]: { cantidad: 0, total: 0 },
    [TIPOS_CUENTA_PAREJA.EFECTIVO]: { cantidad: 0, total: 0 },
    [TIPOS_CUENTA_PAREJA.INVERSION]: { cantidad: 0, total: 0 },
    [TIPOS_CUENTA_PAREJA.CREDITO]: { cantidad: 0, total: 0 },
  };

  lista.forEach((cuenta) => {
    const tipo = cuenta?.tipoDeCuenta || TIPOS_CUENTA_PAREJA.DEBITO;
    const saldo = redondearCentavos(cuenta?.saldoALaFecha || 0);
    saldoNetoCuentas = redondearCentavos(saldoNetoCuentas + saldo);

    if (porTipo[tipo]) {
      porTipo[tipo].cantidad += 1;
      porTipo[tipo].total = redondearCentavos(porTipo[tipo].total + saldo);
    }

    if (tipo === TIPOS_CUENTA_PAREJA.CREDITO) {
      totalDeudaCredito = redondearCentavos(totalDeudaCredito + Math.abs(Math.min(0, saldo)));
    } else {
      if (saldo > 0) totalPositivo = redondearCentavos(totalPositivo + saldo);
      const liquida = cuenta?.esLiquida !== undefined
        ? Boolean(cuenta.esLiquida)
        : tipo !== TIPOS_CUENTA_PAREJA.INVERSION;
      if (liquida) {
        totalLiquido = redondearCentavos(totalLiquido + saldo);
      } else {
        totalNoLiquido = redondearCentavos(totalNoLiquido + saldo);
      }
    }
  });

  const totalActivos = redondearCentavos(totalLiquido + totalNoLiquido);
  const fondoTeorico = redondearCentavos(saldoFondoTeorico || 0);
  const diferenciaConFondo = redondearCentavos(saldoNetoCuentas - fondoTeorico);
  const estaCuadrado = Math.abs(diferenciaConFondo) < 0.01;

  const distribucion = lista
    .filter((c) => c?.tipoDeCuenta !== TIPOS_CUENTA_PAREJA.CREDITO && redondearCentavos(c?.saldoALaFecha || 0) > 0)
    .map((c) => {
      const saldo = redondearCentavos(c.saldoALaFecha || 0);
      return {
        id: c.id,
        nombre: c.nombre || "Cuenta",
        tipoDeCuenta: c.tipoDeCuenta || TIPOS_CUENTA_PAREJA.DEBITO,
        color: c.color || "#533b8f",
        saldo,
        porcentaje: totalPositivo > 0 ? redondearCentavos((saldo / totalPositivo) * 100) : 0,
      };
    })
    .sort((a, b) => b.saldo - a.saldo);

  return {
    cantidadCuentas: lista.length,
    totalLiquido,
    totalNoLiquido,
    totalActivos,
    totalDeudaCredito,
    saldoNetoCuentas,
    saldoFondoTeorico: fondoTeorico,
    diferenciaConFondo,
    estaCuadrado,
    porTipo,
    distribucion,
  };
};
