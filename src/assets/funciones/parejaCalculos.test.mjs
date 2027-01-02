import assert from "node:assert/strict";
import test from "node:test";
import {
  REGLAS_REPARTO,
  TIPOS_MOVIMIENTO_PAREJA,
  TIPOS_CUENTA_PAREJA,
  ORIGENES_PAGO_PAREJA,
  calcularProporcionesAporte,
  calcularRepartoGasto,
  calcularConciliacionPareja,
  calcularDeltasCuentasPorMovimiento,
  calcularDeltasCambioMovimiento,
  calcularResumenCuentasPareja,
  construirGastoParejaPayload,
  construirMovimientoFondoParejaPayload,
  construirResumenAportesMes,
  construirResumenCorte,
  construirCambiosGastoDesdePersonal,
  detectarReembolsoPorReasignar,
  construirMovimientosDevengo,
  desplazarPeriodoPareja,
  filtrarCategoriasGastoPareja,
  formatearPeriodoLegible,
  redondearCentavos,
} from "./parejaCalculos.js";

const crearParejaEjemplo = () => ({
  miembros: ["ana", "luis"],
  reglaRepartoPorDefecto: REGLAS_REPARTO.EQUITATIVO,
  perfiles: {
    ana: {
      uid: "ana",
      nombre: "Ana",
      salarioMensual: 20000,
      porcentajeAporte: 50, // aporta $10,000
    },
    luis: {
      uid: "luis",
      nombre: "Luis",
      salarioMensual: 10000,
      porcentajeAporte: 50, // aporta $5,000
    },
  },
});

test("escenario principal: salarios distintos aportando su 50% y gasto de $400 en comida -> $200 y $200", () => {
  const pareja = crearParejaEjemplo();
  const movimientos = [
    {
      id: "m1",
      tipo: TIPOS_MOVIMIENTO_PAREJA.APORTE,
      periodo: "2026-12",
      fechaISO: "2026-12-01",
      miembroUid: "ana",
      monto: 10000,
    },
    {
      id: "m2",
      tipo: TIPOS_MOVIMIENTO_PAREJA.APORTE,
      periodo: "2026-12",
      fechaISO: "2026-12-01",
      miembroUid: "luis",
      monto: 5000,
    },
    {
      id: "g1",
      tipo: TIPOS_MOVIMIENTO_PAREJA.GASTO,
      periodo: "2026-12",
      fechaISO: "2026-12-05",
      categoria: "comida",
      nota: "Cena en pareja",
      monto: 400,
      origenPago: ORIGENES_PAGO_PAREJA.FONDO,
      tipoReparto: REGLAS_REPARTO.EQUITATIVO,
    },
  ];

  const conc = calcularConciliacionPareja({ pareja, movimientos, periodo: "2026-12" });

  // Fondo total: 10,000 + 5,000 - 400 = 14,600
  assert.equal(conc.fondo.saldoTotal, 14600);
  // Ana puso 10,000 y consumió 200 -> 9,800 suyos en el fondo
  assert.equal(conc.resumenPorMiembro.ana.saldoEnFondo, 9800);
  assert.equal(conc.resumenPorMiembro.ana.consumoEnPeriodo, 200);
  assert.equal(conc.resumenPorMiembro.ana.faltanteAporteMes, 0);
  // Luis puso 5,000 y consumió 200 -> 4,800 suyos en el fondo
  assert.equal(conc.resumenPorMiembro.luis.saldoEnFondo, 4800);
  assert.equal(conc.resumenPorMiembro.luis.consumoEnPeriodo, 200);
  assert.equal(conc.resumenPorMiembro.luis.faltanteAporteMes, 0);
  // Invariante contable: la suma de saldos propios === saldo del fondo
  assert.equal(
    conc.resumenPorMiembro.ana.saldoEnFondo + conc.resumenPorMiembro.luis.saldoEnFondo,
    conc.fondo.saldoTotal,
  );
  // Desglose por categoría comida: 400 -> 200 y 200
  assert.equal(conc.porCategoria.length, 1);
  assert.deepEqual(conc.porCategoria[0], {
    categoria: "comida",
    total: 400,
    cantidadGastos: 1,
    porMiembro: { ana: 200, luis: 200 },
  });
});

test("reparto proporcional al 50% de salario respeta exactamente centavos", () => {
  const pareja = crearParejaEjemplo();
  const miembros = [
    { uid: "ana", aporteEsperado: 10000 },
    { uid: "luis", aporteEsperado: 5000 },
  ];
  const props = calcularProporcionesAporte(miembros);
  assert.ok(Math.abs(props.ana - 2 / 3) < 1e-9);
  assert.ok(Math.abs(props.luis - 1 / 3) < 1e-9);

  const { reparto } = calcularRepartoGasto({
    monto: 400,
    miembros,
    tipoReparto: REGLAS_REPARTO.PROPORCIONAL,
  });
  // 2/3 de 400 = 266.6666... -> 266.67; 1/3 = 133.3333... -> 133.33; suma = 400.00 exacto
  assert.equal(reparto.ana, 266.67);
  assert.equal(reparto.luis, 133.33);
  assert.equal(reparto.ana + reparto.luis, 400);

  // Centavos impares en 50/50 jamás pierden 1 centavo
  const impar = calcularRepartoGasto({
    monto: 100.01,
    miembros: Object.values(pareja.perfiles),
    tipoReparto: REGLAS_REPARTO.EQUITATIVO,
    prioritarioUid: "luis",
  });
  assert.equal(impar.reparto.luis, 50.01);
  assert.equal(impar.reparto.ana, 50);
  assert.equal(redondearCentavos(impar.reparto.ana + impar.reparto.luis), 100.01);
});

test("reparto por porcentaje manual y montos exactos", () => {
  const miembros = [{ uid: "ana" }, { uid: "luis" }];

  const pct = calcularRepartoGasto({
    monto: 1000,
    miembros,
    tipoReparto: REGLAS_REPARTO.PORCENTAJE,
    porcentajesManuales: { ana: 70, luis: 30 },
  });
  assert.deepEqual(pct.reparto, { ana: 700, luis: 300 });

  const exacto = calcularRepartoGasto({
    monto: 500,
    miembros,
    tipoReparto: REGLAS_REPARTO.MONTO,
    montosManuales: { ana: 320, luis: 180 },
  });
  assert.deepEqual(exacto.reparto, { ana: 320, luis: 180 });
});

test("conciliación detecta déficit en el fondo cuando uno consume más de lo que aportó", () => {
  const pareja = crearParejaEjemplo();
  const movimientos = [
    { id: "a1", tipo: TIPOS_MOVIMIENTO_PAREJA.APORTE, periodo: "2026-12", miembroUid: "ana", monto: 10000 },
    { id: "a2", tipo: TIPOS_MOVIMIENTO_PAREJA.APORTE, periodo: "2026-12", miembroUid: "luis", monto: 2000 },
    {
      id: "g1",
      tipo: TIPOS_MOVIMIENTO_PAREJA.GASTO,
      periodo: "2026-12",
      categoria: "hogar",
      monto: 6000,
      origenPago: ORIGENES_PAGO_PAREJA.FONDO,
      tipoReparto: REGLAS_REPARTO.EQUITATIVO, // 3,000 y 3,000
    },
  ];

  const conc = calcularConciliacionPareja({ pareja, movimientos, periodo: "2026-12" });
  // Fondo tiene 12,000 - 6,000 = 6,000
  assert.equal(conc.fondo.saldoTotal, 6000);
  // Ana puso 10,000 - 3,000 = +7,000
  assert.equal(conc.resumenPorMiembro.ana.saldoEnFondo, 7000);
  // Luis puso 2,000 - 3,000 = -1,000 (le debe 1,000 al fondo / a Ana)
  assert.equal(conc.resumenPorMiembro.luis.saldoEnFondo, -1000);
  assert.equal(conc.resumenPorMiembro.luis.faltanteAporteMes, 3000);
  // Invariante: 7000 + (-1000) = 6000
  assert.equal(
    conc.resumenPorMiembro.ana.saldoEnFondo + conc.resumenPorMiembro.luis.saldoEnFondo,
    conc.fondo.saldoTotal,
  );
  assert.deepEqual(conc.reposicionesFondo, [{ uid: "luis", nombre: "Luis", monto: 1000 }]);
});

test("gastos pagados con tarjeta personal generan conciliación directa y se saldan con liquidación", () => {
  const pareja = crearParejaEjemplo();
  const movimientos = [
    {
      id: "g1",
      tipo: TIPOS_MOVIMIENTO_PAREJA.GASTO,
      periodo: "2026-12",
      categoria: "despensa",
      monto: 1200,
      origenPago: ORIGENES_PAGO_PAREJA.PERSONAL,
      pagadoPorUid: "ana",
      tipoReparto: REGLAS_REPARTO.EQUITATIVO,
    },
  ];

  const antes = calcularConciliacionPareja({ pareja, movimientos, periodo: "2026-12" });
  assert.equal(antes.fondo.saldoTotal, 0);
  assert.equal(antes.resumenPorMiembro.ana.balanceDirecto, 600);
  assert.equal(antes.resumenPorMiembro.luis.balanceDirecto, -600);
  assert.deepEqual(antes.transferenciaDirecta, {
    deUid: "luis",
    deNombre: "Luis",
    paraUid: "ana",
    paraNombre: "Ana",
    monto: 600,
  });

  // Luis liquida $600 a Ana
  const despues = calcularConciliacionPareja({
    pareja,
    movimientos: [
      ...movimientos,
      {
        id: "liq1",
        tipo: TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION,
        periodo: "2026-12",
        deUid: "luis",
        paraUid: "ana",
        monto: 600,
      },
    ],
    periodo: "2026-12",
  });
  assert.equal(despues.resumenPorMiembro.ana.balanceDirecto, 0);
  assert.equal(despues.resumenPorMiembro.luis.balanceDirecto, 0);
  assert.equal(despues.transferenciaDirecta, null);
});

test("corte mensual agrupa por categoría, ignora gastos ya cortados y construye movimientos de devengo", () => {
  const pareja = crearParejaEjemplo();
  const movimientos = [
    {
      id: "g-viejo",
      tipo: TIPOS_MOVIMIENTO_PAREJA.GASTO,
      periodo: "2026-12",
      fechaISO: "2026-12-01",
      categoria: "comida",
      monto: 300,
      origenPago: ORIGENES_PAGO_PAREJA.FONDO,
      tipoReparto: REGLAS_REPARTO.EQUITATIVO,
      corteId: "corte-anterior", // ya cortado, no se debe volver a devengar
    },
    {
      id: "g1",
      tipo: TIPOS_MOVIMIENTO_PAREJA.GASTO,
      periodo: "2026-12",
      fechaISO: "2026-12-10",
      categoria: "comida",
      nota: "Tacos",
      monto: 250,
      origenPago: ORIGENES_PAGO_PAREJA.FONDO,
      tipoReparto: REGLAS_REPARTO.EQUITATIVO,
    },
    {
      id: "g2",
      tipo: TIPOS_MOVIMIENTO_PAREJA.GASTO,
      periodo: "2026-12",
      fechaISO: "2026-12-12",
      categoria: "comida",
      nota: "Café y pan",
      monto: 150,
      origenPago: ORIGENES_PAGO_PAREJA.FONDO,
      tipoReparto: REGLAS_REPARTO.EQUITATIVO,
    },
    {
      id: "g3",
      tipo: TIPOS_MOVIMIENTO_PAREJA.GASTO,
      periodo: "2026-12",
      fechaISO: "2026-12-15",
      categoria: "servicios",
      nota: "Internet",
      monto: 600,
      origenPago: ORIGENES_PAGO_PAREJA.FONDO,
      tipoReparto: REGLAS_REPARTO.EQUITATIVO,
    },
  ];

  const corte = construirResumenCorte({
    pareja,
    movimientos,
    periodo: "2026-12",
    creadoPorUid: "ana",
  });

  assert.deepEqual(corte.gastoIds, ["g1", "g2", "g3"]);
  assert.equal(corte.totalGastos, 1000);
  assert.deepEqual(corte.totalPorMiembro, { ana: 500, luis: 500 });
  assert.equal(corte.devengos.ana.estado, "pendiente");
  assert.equal(corte.devengos.luis.estado, "pendiente");

  // Devengo agrupado por categoría: servicios $300, comida $200 para Ana
  const movsAna = construirMovimientosDevengo({
    corte,
    uid: "ana",
    modoAgrupacion: "categoria",
    fechaISO: "2026-12-31",
    etiquetasCategorias: { comida: "Comida", servicios: "Servicios" },
  });
  assert.equal(movsAna.length, 2);
  assert.equal(movsAna[0].categoria, "servicios");
  assert.equal(movsAna[0].monto, 300);
  assert.equal(movsAna[1].categoria, "comida");
  assert.equal(movsAna[1].monto, 200);
  assert.equal(movsAna[1].tipoDeMovimiento, "gasto");

  // Devengo detallado: 3 movimientos individuales para Luis
  const movsLuisDet = construirMovimientosDevengo({
    corte,
    uid: "luis",
    modoAgrupacion: "detallado",
    fechaISO: "2026-12-31",
  });
  assert.equal(movsLuisDet.length, 3);
  assert.equal(
    movsLuisDet.reduce((acc, m) => acc + m.monto, 0),
    500,
  );
});

test("helpers de periodo desplazan y formatean meses correctamente", () => {
  assert.equal(desplazarPeriodoPareja("2026-12", 1), "2027-01");
  assert.equal(desplazarPeriodoPareja("2026-01", -1), "2025-12");
  assert.equal(formatearPeriodoLegible("2026-12"), "Diciembre 2026");
});

test("recalcula reparto si un gasto se registró antes de que el segundo integrante se uniera", () => {
  const parejaConDos = crearParejaEjemplo();
  const movimientos = [
    {
      id: "g-solo-uno",
      tipo: TIPOS_MOVIMIENTO_PAREJA.GASTO,
      periodo: "2026-12",
      fechaISO: "2026-12-02",
      categoria: "comida",
      monto: 500,
      origenPago: ORIGENES_PAGO_PAREJA.PERSONAL,
      pagadoPorUid: "ana",
      yaRegistradoEnZaldoPorUid: { ana: true },
      registradoDesdeZaldo: true,
      tipoReparto: REGLAS_REPARTO.EQUITATIVO,
      reparto: { ana: 500 },
    },
  ];

  const conc = calcularConciliacionPareja({ pareja: parejaConDos, movimientos, periodo: "2026-12" });
  assert.equal(conc.resumenPorMiembro.ana.consumoEnPeriodo, 250);
  assert.equal(conc.resumenPorMiembro.luis.consumoEnPeriodo, 250);
  assert.deepEqual(conc.transferenciaDirecta, {
    deUid: "luis",
    deNombre: "Luis",
    paraUid: "ana",
    paraNombre: "Ana",
    monto: 250,
  });

  const corte = construirResumenCorte({ pareja: parejaConDos, movimientos, periodo: "2026-12", creadoPorUid: "ana" });
  assert.equal(corte.yaRegistradoPersonalPorMiembro.ana, 500);
  assert.equal(corte.yaRegistradoPersonalPorMiembro.luis, 0);
  assert.equal(corte.cantidadGastosRegistradosEnZaldo, 1);
});

test("gasto en pareja sin cuenta (anónimo) no asocia cuenta ni registro en Zaldo y sí concilia", () => {
  const pareja = crearParejaEjemplo();
  const miembros = [
    { uid: "ana", nombre: "Ana", aporteEsperado: 10000 },
    { uid: "luis", nombre: "Luis", aporteEsperado: 5000 },
  ];

  const payload = construirGastoParejaPayload({
    monto: 300,
    categoria: "comida",
    fechaISO: "2026-12-07",
    nota: "Tacos en efectivo",
    origenPago: ORIGENES_PAGO_PAREJA.PERSONAL,
    pagadoPorUid: "ana",
    miUid: "ana",
    miembros,
    tipoReparto: REGLAS_REPARTO.EQUITATIVO,
    cuentaPersonal: { id: "cta-1", nombre: "BBVA", tipoDeCuenta: "credito" },
    registrarEnZaldo: true,
    sinCuenta: true,
  });

  assert.equal(payload.sinCuenta, true);
  assert.equal(payload.origenPago, ORIGENES_PAGO_PAREJA.PERSONAL);
  assert.equal(payload.pagadoPorUid, "ana");
  assert.equal(payload.cuentaPersonalId, undefined);
  assert.equal(payload.cuentaPersonalNombre, undefined);
  assert.equal(payload.yaRegistradoEnZaldoPorUid, undefined);
  assert.equal(payload.registradoDesdeZaldo, undefined);
  assert.deepEqual(payload.reparto, { ana: 150, luis: 150 });

  const conc = calcularConciliacionPareja({
    pareja,
    movimientos: [{ id: "g-anon", ...payload }],
    periodo: "2026-12",
  });
  assert.equal(conc.resumenPorMiembro.ana.balanceDirecto, 150);
  assert.equal(conc.resumenPorMiembro.luis.balanceDirecto, -150);

  const corte = construirResumenCorte({
    pareja,
    movimientos: [{ id: "g-anon", ...payload }],
    periodo: "2026-12",
    creadoPorUid: "ana",
  });
  assert.equal(corte.yaRegistradoPersonalPorMiembro.ana, 0);
  assert.equal(corte.cantidadGastosRegistradosEnZaldo, 0);

  const editLimpiar = construirGastoParejaPayload({
    monto: 300,
    categoria: "comida",
    fechaISO: "2026-12-07",
    origenPago: ORIGENES_PAGO_PAREJA.PERSONAL,
    pagadoPorUid: "ana",
    miUid: "ana",
    miembros,
    sinCuenta: true,
    incluirLimpiezaCuenta: true,
  });
  assert.equal(editLimpiar.cuentaPersonalId, null);
  assert.equal(editLimpiar.cuentaPersonalNombre, null);
  assert.equal(editLimpiar.pagoAMeses, null);

  const cats = filtrarCategoriasGastoPareja([
    { value: "comida" },
    { value: "pagoTarjeta" },
    { value: "transferencia" },
    { value: "ingreso" },
  ]);
  assert.deepEqual(cats, [{ value: "comida" }]);
});

test("construirResumenAportesMes desglosa aportes al fondo, metas, pagos personales y participación mensual", () => {
  const pareja = crearParejaEjemplo();
  const movimientos = [
    // Mes anterior: no debe entrar al total de diciembre
    {
      id: "a-nov",
      tipo: TIPOS_MOVIMIENTO_PAREJA.APORTE,
      periodo: "2026-11",
      fechaISO: "2026-11-15",
      miembroUid: "ana",
      monto: 9000,
    },
    // Aportes de diciembre
    {
      id: "a1",
      tipo: TIPOS_MOVIMIENTO_PAREJA.APORTE,
      periodo: "2026-12",
      fechaISO: "2026-12-01",
      miembroUid: "ana",
      monto: 5000,
      nota: "Quincena 1",
    },
    {
      id: "a2",
      tipo: TIPOS_MOVIMIENTO_PAREJA.APORTE,
      periodo: "2026-12",
      fechaISO: "2026-12-15",
      miembroUid: "ana",
      monto: 2500,
      nota: "Abono extra",
    },
    {
      id: "r1",
      tipo: TIPOS_MOVIMIENTO_PAREJA.RETIRO,
      periodo: "2026-12",
      fechaISO: "2026-12-16",
      miembroUid: "ana",
      monto: 500,
    },
    // Gasto pagado con tarjeta personal por Luis
    {
      id: "g-pers",
      tipo: TIPOS_MOVIMIENTO_PAREJA.GASTO,
      periodo: "2026-12",
      fechaISO: "2026-12-12",
      categoria: "despensa",
      nota: "Súper",
      monto: 1000,
      origenPago: ORIGENES_PAGO_PAREJA.PERSONAL,
      pagadoPorUid: "luis",
      tipoReparto: REGLAS_REPARTO.EQUITATIVO,
    },
  ];

  const resumen = construirResumenAportesMes({ pareja, movimientos, periodo: "2026-12" });

  assert.equal(resumen.periodo, "2026-12");
  assert.equal(resumen.etiqueta, "Diciembre 2026");
  assert.equal(resumen.totalAportesFondo, 7500);
  assert.equal(resumen.totalRetirosFondo, 500);
  assert.equal(resumen.totalAportesNetosFondo, 7000);
  assert.equal(resumen.totalPagadoPersonal, 1000);
  assert.equal(resumen.totalDesembolsadoMes, 8000);
  assert.equal(resumen.metaMensualTotal, 15000);
  assert.equal(resumen.faltanteGlobal, 7500);
  assert.equal(resumen.porcentajeMetaGlobal, 50);

  const [ana, luis] = resumen.porMiembro;
  assert.equal(ana.aportadoFondo, 7500);
  assert.equal(ana.cantidadAportes, 2);
  assert.equal(ana.retirosFondo, 500);
  assert.equal(ana.aporteNetoFondo, 7000);
  assert.equal(ana.faltanteMeta, 2500);
  assert.equal(ana.porcentajeMeta, 75);
  assert.equal(ana.participacionAportesPct, 100);
  assert.equal(ana.totalDesembolsadoMes, 7000);
  assert.equal(ana.participacionTotalMesPct, 87.5);

  assert.equal(luis.aportadoFondo, 0);
  assert.equal(luis.cantidadAportes, 0);
  assert.equal(luis.faltanteMeta, 5000);
  assert.equal(luis.porcentajeMeta, 0);
  assert.equal(luis.participacionAportesPct, 0);
  assert.equal(luis.pagadoPersonal, 1000);
  assert.equal(luis.cantidadPagosPersonal, 1);
  assert.equal(luis.totalDesembolsadoMes, 1000);
  assert.equal(luis.participacionTotalMesPct, 12.5);

  // Detalles ordenados del más reciente al más antiguo
  assert.deepEqual(resumen.aportesDetalle.map((m) => m.id), ["r1", "a2", "a1"]);
  assert.deepEqual(resumen.pagosPersonalesDetalle.map((m) => m.id), ["g-pers"]);
});

test("construirMovimientoFondoParejaPayload recalcula periodo al editar fecha y limpia campos opuestos", () => {
  const edicionAporte = construirMovimientoFondoParejaPayload({
    tipo: TIPOS_MOVIMIENTO_PAREJA.APORTE,
    monto: 4250.5,
    fechaISO: "2026-11-28",
    nota: "  Quincena noviembre  ",
    miembroUid: "ana",
    miUid: "ana",
    esEdicion: true,
  });

  assert.deepEqual(edicionAporte, {
    tipo: TIPOS_MOVIMIENTO_PAREJA.APORTE,
    monto: 4250.5,
    fechaISO: "2026-11-28",
    periodo: "2026-11",
    nota: "Quincena noviembre",
    miembroUid: "ana",
    deUid: null,
    paraUid: null,
    cuentaParejaId: null,
    cuentaParejaNombre: null,
  });

  const edicionLiquidacion = construirMovimientoFondoParejaPayload({
    tipo: TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION,
    monto: 600,
    fechaISO: "2026-12-03",
    nota: "Transferencia",
    deUid: "luis",
    paraUid: "ana",
    miUid: "luis",
    esEdicion: true,
  });

  assert.deepEqual(edicionLiquidacion, {
    tipo: TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION,
    monto: 600,
    fechaISO: "2026-12-03",
    periodo: "2026-12",
    nota: "Transferencia",
    deUid: "luis",
    paraUid: "ana",
    miembroUid: null,
    cuentaParejaId: null,
    cuentaParejaNombre: null,
  });

  const creacionConCuenta = construirMovimientoFondoParejaPayload({
    tipo: TIPOS_MOVIMIENTO_PAREJA.APORTE,
    monto: 3500,
    fechaISO: "2026-12-16",
    nota: "Aporte mensual",
    miembroUid: "luis",
    miUid: "luis",
    cuentaOrigen: { id: "deb-1", nombre: "BBVA Débito" },
    descuentaCuenta: true,
    esEdicion: false,
  });

  assert.equal(creacionConCuenta.creadoPor, "luis");
  assert.equal(creacionConCuenta.cuentaOrigenId, "deb-1");
  assert.equal(creacionConCuenta.cuentaOrigenNombre, "BBVA Débito");
  assert.equal(creacionConCuenta.periodo, "2026-12");
});

test("calcularDeltasCuentasPorMovimiento y calcularDeltasCambioMovimiento reflejan aportes, gastos, traspasos y ajustes", () => {
  const aporte = {
    tipo: TIPOS_MOVIMIENTO_PAREJA.APORTE,
    monto: 5000,
    cuentaParejaId: "cta-bbva",
  };
  assert.deepEqual(calcularDeltasCuentasPorMovimiento(aporte), { "cta-bbva": 5000 });

  const gastoFondo = {
    tipo: TIPOS_MOVIMIENTO_PAREJA.GASTO,
    origenPago: ORIGENES_PAGO_PAREJA.FONDO,
    monto: 650.25,
    cuentaParejaId: "cta-bbva",
  };
  assert.deepEqual(calcularDeltasCuentasPorMovimiento(gastoFondo), { "cta-bbva": -650.25 });

  const gastoPersonal = {
    tipo: TIPOS_MOVIMIENTO_PAREJA.GASTO,
    origenPago: ORIGENES_PAGO_PAREJA.PERSONAL,
    monto: 300,
    cuentaParejaId: "cta-bbva",
  };
  assert.deepEqual(calcularDeltasCuentasPorMovimiento(gastoPersonal), {});

  const traspaso = {
    tipo: TIPOS_MOVIMIENTO_PAREJA.TRASPASO,
    monto: 2000,
    cuentaOrigenParejaId: "cta-bbva",
    cuentaDestinoParejaId: "cta-nu",
  };
  assert.deepEqual(calcularDeltasCuentasPorMovimiento(traspaso), {
    "cta-bbva": -2000,
    "cta-nu": 2000,
  });

  const ajuste = {
    tipo: TIPOS_MOVIMIENTO_PAREJA.AJUSTE,
    cuentaParejaId: "cta-ef",
    diferencia: -45.5,
  };
  assert.deepEqual(calcularDeltasCuentasPorMovimiento(ajuste), { "cta-ef": -45.5 });

  // Edición cambiando cuenta y monto de un gasto del fondo
  const editado = {
    ...gastoFondo,
    monto: 800,
    cuentaParejaId: "cta-ef",
  };
  assert.deepEqual(calcularDeltasCambioMovimiento(gastoFondo, editado), {
    "cta-bbva": 650.25,
    "cta-ef": -800,
  });

  // Eliminación revierte el efecto completo
  assert.deepEqual(calcularDeltasCambioMovimiento(traspaso, null), {
    "cta-bbva": 2000,
    "cta-nu": -2000,
  });
});

test("calcularResumenCuentasPareja agrupa liquidez, deuda, distribución y cuadre con el fondo", () => {
  const cuentas = [
    { id: "c1", nombre: "BBVA Pareja", tipoDeCuenta: TIPOS_CUENTA_PAREJA.DEBITO, esLiquida: true, saldoALaFecha: 10000, color: "#533b8f" },
    { id: "c2", nombre: "Sobre efectivo", tipoDeCuenta: TIPOS_CUENTA_PAREJA.EFECTIVO, esLiquida: true, saldoALaFecha: 2000, color: "#006c67" },
    { id: "c3", nombre: "Cajita Nu", tipoDeCuenta: TIPOS_CUENTA_PAREJA.INVERSION, esLiquida: false, saldoALaFecha: 4000, color: "#6d28d9" },
    { id: "c4", nombre: "TDC Pareja", tipoDeCuenta: TIPOS_CUENTA_PAREJA.CREDITO, esLiquida: false, saldoALaFecha: -1400, color: "#9d174d" },
  ];

  const resumen = calcularResumenCuentasPareja({ cuentas, saldoFondoTeorico: 14600 });
  assert.equal(resumen.cantidadCuentas, 4);
  assert.equal(resumen.totalLiquido, 12000);
  assert.equal(resumen.totalNoLiquido, 4000);
  assert.equal(resumen.totalActivos, 16000);
  assert.equal(resumen.totalDeudaCredito, 1400);
  assert.equal(resumen.saldoNetoCuentas, 14600);
  assert.equal(resumen.diferenciaConFondo, 0);
  assert.equal(resumen.estaCuadrado, true);
  assert.equal(resumen.distribucion.length, 3);
  assert.equal(resumen.distribucion[0].id, "c1");
  assert.equal(resumen.distribucion[0].porcentaje, 62.5);

  const descuadrado = calcularResumenCuentasPareja({ cuentas, saldoFondoTeorico: 14500 });
  assert.equal(descuadrado.diferenciaConFondo, 100);
  assert.equal(descuadrado.estaCuadrado, false);
});

test("fondo común + gastos con tarjeta personal generan reembolsos desde el fondo y mantienen invariante contable", () => {
  const pareja = {
    miembros: ["luis", "elliot"],
    reglaRepartoPorDefecto: REGLAS_REPARTO.PROPORCIONAL,
    perfiles: {
      luis: { uid: "luis", nombre: "Luis", salarioMensual: 14000, porcentajeAporte: 50 },
      elliot: { uid: "elliot", nombre: "Elliot", salarioMensual: 10800, porcentajeAporte: 50 },
    },
  };

  const movimientosBase = [
    { id: "a1", tipo: TIPOS_MOVIMIENTO_PAREJA.APORTE, periodo: "2026-12", fechaISO: "2026-12-01", miembroUid: "luis", monto: 7000 },
    { id: "a2", tipo: TIPOS_MOVIMIENTO_PAREJA.APORTE, periodo: "2026-12", fechaISO: "2026-12-01", miembroUid: "elliot", monto: 4950 },
    {
      id: "gf1",
      tipo: TIPOS_MOVIMIENTO_PAREJA.GASTO,
      periodo: "2026-12",
      fechaISO: "2026-12-05",
      categoria: "hogar",
      monto: 6600,
      origenPago: ORIGENES_PAGO_PAREJA.FONDO,
      tipoReparto: REGLAS_REPARTO.PROPORCIONAL,
    },
    {
      id: "gp1",
      tipo: TIPOS_MOVIMIENTO_PAREJA.GASTO,
      periodo: "2026-12",
      fechaISO: "2026-12-10",
      categoria: "comida",
      monto: 2146.97,
      origenPago: ORIGENES_PAGO_PAREJA.PERSONAL,
      pagadoPorUid: "luis",
      tipoReparto: REGLAS_REPARTO.PROPORCIONAL,
    },
    {
      id: "gp2",
      tipo: TIPOS_MOVIMIENTO_PAREJA.GASTO,
      periodo: "2026-12",
      fechaISO: "2026-12-12",
      categoria: "despensa",
      monto: 919.03,
      origenPago: ORIGENES_PAGO_PAREJA.PERSONAL,
      pagadoPorUid: "elliot",
      tipoReparto: REGLAS_REPARTO.PROPORCIONAL,
    },
  ];

  // 1) Antes de retirar reembolsos
  const antes = calcularConciliacionPareja({ pareja, movimientos: movimientosBase, periodo: "2026-12" });
  assert.equal(antes.usaFondoCompartido, true);
  assert.equal(antes.transferenciaDirecta, null);
  assert.equal(antes.fondo.saldoTotal, 5350);
  assert.equal(antes.fondo.totalPorReembolsar, 3066);
  assert.equal(antes.fondo.saldoLibre, 2284);
  assert.equal(antes.fondo.alcanzaParaReembolsos, true);
  assert.deepEqual(antes.reembolsosPendientesFondo, [
    { uid: "luis", nombre: "Luis", monto: 2146.97 },
    { uid: "elliot", nombre: "Elliot", monto: 919.03 },
  ]);
  // Invariante maestro: Σ (saldoEnFondo + porRetirarDelFondo) === fondo.saldoTotal
  assert.equal(
    redondearCentavos(
      antes.resumenPorMiembro.luis.saldoConReembolsoEnFondo
      + antes.resumenPorMiembro.elliot.saldoConReembolsoEnFondo,
    ),
    antes.fondo.saldoTotal,
  );

  // 2) Luis retira su reembolso de $2,146.97 desde la cuenta compartida Nu
  const reembolsoLuis = {
    id: "rem1",
    tipo: TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO,
    periodo: "2026-12",
    fechaISO: "2026-12-15",
    miembroUid: "luis",
    monto: 2146.97,
    cuentaParejaId: "cta-nu",
  };
  assert.deepEqual(calcularDeltasCuentasPorMovimiento(reembolsoLuis), { "cta-nu": -2146.97 });

  const trasLuis = calcularConciliacionPareja({
    pareja,
    movimientos: [...movimientosBase, reembolsoLuis],
    periodo: "2026-12",
  });
  assert.equal(trasLuis.fondo.saldoTotal, 3203.03);
  assert.equal(trasLuis.resumenPorMiembro.luis.porRetirarDelFondo, 0);
  assert.equal(trasLuis.resumenPorMiembro.elliot.porRetirarDelFondo, 919.03);
  assert.equal(
    redondearCentavos(
      trasLuis.resumenPorMiembro.luis.saldoConReembolsoEnFondo
      + trasLuis.resumenPorMiembro.elliot.saldoConReembolsoEnFondo,
    ),
    trasLuis.fondo.saldoTotal,
  );

  // 3) Elliot retira su reembolso de $919.03
  const reembolsoElliot = {
    id: "rem2",
    tipo: TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO,
    periodo: "2026-12",
    fechaISO: "2026-12-15",
    miembroUid: "elliot",
    monto: 919.03,
    cuentaParejaId: "cta-nu",
  };
  const final = calcularConciliacionPareja({
    pareja,
    movimientos: [...movimientosBase, reembolsoLuis, reembolsoElliot],
    periodo: "2026-12",
  });
  assert.equal(final.fondo.saldoTotal, 2284);
  assert.equal(final.fondo.totalPorReembolsar, 0);
  assert.deepEqual(final.reembolsosPendientesFondo, []);
  assert.equal(
    redondearCentavos(final.resumenPorMiembro.luis.saldoEnFondo + final.resumenPorMiembro.elliot.saldoEnFondo),
    2284,
  );
});

test("precorte filtra gastos hasta una fecha, usa etiqueta personalizada y calcula reembolsos sugeridos", () => {
  const pareja = crearParejaEjemplo();
  const movimientos = [
    { id: "a1", tipo: TIPOS_MOVIMIENTO_PAREJA.APORTE, periodo: "2026-12", fechaISO: "2026-12-01", miembroUid: "ana", monto: 5000 },
    { id: "a2", tipo: TIPOS_MOVIMIENTO_PAREJA.APORTE, periodo: "2026-12", fechaISO: "2026-12-01", miembroUid: "luis", monto: 2500 },
    {
      id: "g1",
      tipo: TIPOS_MOVIMIENTO_PAREJA.GASTO,
      periodo: "2026-12",
      fechaISO: "2026-12-10",
      categoria: "comida",
      monto: 300,
      origenPago: ORIGENES_PAGO_PAREJA.PERSONAL,
      pagadoPorUid: "ana",
      tipoReparto: REGLAS_REPARTO.EQUITATIVO,
    },
    {
      id: "g2",
      tipo: TIPOS_MOVIMIENTO_PAREJA.GASTO,
      periodo: "2026-12",
      fechaISO: "2026-12-20",
      categoria: "despensa",
      monto: 500,
      origenPago: ORIGENES_PAGO_PAREJA.PERSONAL,
      pagadoPorUid: "luis",
      tipoReparto: REGLAS_REPARTO.EQUITATIVO,
    },
  ];

  const precorte = construirResumenCorte({
    pareja,
    movimientos,
    periodo: "2026-12",
    creadoPorUid: "ana",
    fechaHastaISO: "2026-12-15",
    etiquetaPersonalizada: "Precorte 1ª quincena",
    esPrecorte: true,
  });

  assert.equal(precorte.esPrecorte, true);
  assert.equal(precorte.etiqueta, "Precorte 1ª quincena");
  assert.equal(precorte.fechaHastaISO, "2026-12-15");
  assert.deepEqual(precorte.gastoIds, ["g1"]);
  assert.equal(precorte.totalGastos, 300);
  assert.deepEqual(precorte.reembolsosSugeridos, [{ uid: "ana", nombre: "Ana", monto: 300 }]);

  // Si Ana ya retiró $100 de reembolso, el precorte solo sugiere retirar los $200 faltantes
  const precorteTrasRetiroParcial = construirResumenCorte({
    pareja,
    movimientos: [
      ...movimientos,
      {
        id: "rem-parcial",
        tipo: TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO,
        periodo: "2026-12",
        fechaISO: "2026-12-12",
        miembroUid: "ana",
        monto: 100,
      },
    ],
    periodo: "2026-12",
    creadoPorUid: "ana",
    fechaHastaISO: "2026-12-15",
    etiquetaPersonalizada: "Precorte 1ª quincena",
    esPrecorte: true,
  });
  assert.deepEqual(precorteTrasRetiroParcial.reembolsosSugeridos, [{ uid: "ana", nombre: "Ana", monto: 200 }]);
});

const movimientosConReembolsoPosterior = () => [
  { id: "a1", tipo: TIPOS_MOVIMIENTO_PAREJA.APORTE, fechaISO: "2026-11-02", miembroUid: "ana", monto: 1000 },
  { id: "a2", tipo: TIPOS_MOVIMIENTO_PAREJA.APORTE, fechaISO: "2026-11-02", miembroUid: "luis", monto: 1000 },
  {
    id: "g1", tipo: TIPOS_MOVIMIENTO_PAREJA.GASTO, fechaISO: "2026-11-20", categoria: "comida", monto: 400,
    origenPago: ORIGENES_PAGO_PAREJA.PERSONAL, pagadoPorUid: "ana", tipoReparto: REGLAS_REPARTO.EQUITATIVO,
  },
  { id: "r1", tipo: TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO, fechaISO: "2026-12-03", miembroUid: "ana", monto: 400 },
];

const sumaDePartes = (conciliacion) => redondearCentavos(
  Object.values(conciliacion.resumenPorMiembro).reduce((suma, r) => suma + r.saldoConReembolsoEnFondo, 0),
);

test("un mes pasado no vuelve a ofrecer un reembolso pagado después", () => {
  const pareja = crearParejaEjemplo();
  const movimientos = movimientosConReembolsoPosterior();
  const conc = calcularConciliacionPareja({ pareja, movimientos, periodo: "2026-11", saldosAlDia: true });
  assert.deepEqual(conc.reembolsosPendientesFondo, []);
  assert.equal(conc.fondo.saldoTotal, 1600);
  assert.equal(conc.periodoResumen.totalGastos, 400);
  assert.equal(conc.periodoResumen.totalReembolsos, 0);
  assert.equal(sumaDePartes(conc), 1600);
  assert.deepEqual(construirResumenCorte({ pareja, movimientos, periodo: "2026-11" }).reembolsosSugeridos, []);
});

test("reembolsar de más o liquidar sin pendientes conserva la suma del fondo", () => {
  const pareja = crearParejaEjemplo();
  const base = movimientosConReembolsoPosterior().slice(0, 3);
  const deMas = calcularConciliacionPareja({
    pareja,
    movimientos: [...base, { id: "r", tipo: TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO, fechaISO: "2026-11-21", miembroUid: "ana", monto: 500 }],
  });
  assert.equal(deMas.fondo.saldoTotal, 1500);
  assert.equal(sumaDePartes(deMas), 1500);
  assert.equal(deMas.resumenPorMiembro.ana.saldoEnFondo, 700);

  const liquidada = calcularConciliacionPareja({
    pareja,
    movimientos: [...base.slice(0, 2), { id: "l", tipo: TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION, fechaISO: "2026-11-05", deUid: "luis", paraUid: "ana", monto: 200 }],
  });
  assert.equal(sumaDePartes(liquidada), 2000);
  assert.equal(liquidada.resumenPorMiembro.luis.saldoEnFondo, 1200);
  assert.equal(liquidada.resumenPorMiembro.ana.saldoEnFondo, 800);
});

test("el total puesto en el mes descuenta lo reembolsado", () => {
  const movimientos = movimientosConReembolsoPosterior().map((m) => ({ ...m, fechaISO: "2026-11-20" }));
  const resumen = construirResumenAportesMes({ pareja: crearParejaEjemplo(), movimientos, periodo: "2026-11" });
  assert.equal(resumen.porMiembro.find((m) => m.uid === "ana").totalDesembolsadoMes, 1000);
  assert.equal(resumen.totalDesembolsadoMes, 2000);
  assert.equal(resumen.reembolsosDetalle.length, 1);
});

test("un reembolso retirado en nombre del otro se detecta y al reasignarlo ya no queda nada por retirar", () => {
  const pareja = crearParejaEjemplo();
  const T = TIPOS_MOVIMIENTO_PAREJA;
  const gasto = (id, pagadoPorUid, monto) => ({
    id, tipo: T.GASTO, origenPago: ORIGENES_PAGO_PAREJA.PERSONAL, pagadoPorUid, monto, fechaISO: "2026-12-20",
  });
  const reembolso = (id, monto) => ({ id, tipo: T.REEMBOLSO, miembroUid: "luis", monto, fechaISO: "2026-12-29" });
  const movimientos = [
    { id: "a", tipo: T.APORTE, miembroUid: "luis", monto: 7000, fechaISO: "2026-12-01" },
    { id: "b", tipo: T.APORTE, miembroUid: "ana", monto: 5400, fechaISO: "2026-12-01" },
    gasto("g1", "luis", 2226),
    gasto("g2", "ana", 980),
    reembolso("r1", 1500),
    reembolso("r2", 726),
    reembolso("r3", 980),
  ];
  const calcular = (movs) => calcularConciliacionPareja({ pareja, movimientos: movs, periodo: "2027-01", saldosAlDia: true });
  const antes = calcular(movimientos);
  assert.equal(antes.resumenPorMiembro.ana.porRetirarDelFondo, 980);

  const sugerido = detectarReembolsoPorReasignar({ conciliacion: antes, movimientos });
  assert.equal(sugerido.movimiento.id, "r3");
  assert.equal(sugerido.paraUid, "ana");

  const corregidos = movimientos.map((m) => (m.id === "r3" ? { ...m, miembroUid: "ana", recibidoPorUid: "luis" } : m));
  const despues = calcular(corregidos);
  assert.deepEqual(despues.reembolsosPendientesFondo, []);
  assert.equal(despues.fondo.saldoTotal, antes.fondo.saldoTotal);
  assert.equal(despues.resumenPorMiembro.luis.saldoEnFondo, antes.resumenPorMiembro.luis.saldoEnFondo + 980);
  assert.equal(detectarReembolsoPorReasignar({ conciliacion: despues, movimientos: corregidos }), null);
});

test("no sugiere reasignar un reembolso que sí le tocaba a quien lo retiró", () => {
  const T = TIPOS_MOVIMIENTO_PAREJA;
  const movimientos = [
    { id: "g1", tipo: T.GASTO, origenPago: "personal", pagadoPorUid: "luis", monto: 500, fechaISO: "2026-12-20" },
    { id: "g2", tipo: T.GASTO, origenPago: "personal", pagadoPorUid: "ana", monto: 500, fechaISO: "2026-12-20" },
    { id: "r", tipo: T.REEMBOLSO, miembroUid: "luis", monto: 500, fechaISO: "2026-12-21" },
  ];
  const conciliacion = calcularConciliacionPareja({ pareja: crearParejaEjemplo(), movimientos });
  assert.equal(detectarReembolsoPorReasignar({ conciliacion, movimientos }), null);
});

test("el reembolso del otro abonado a mi cuenta guarda quién lo recibió", () => {
  const payload = construirMovimientoFondoParejaPayload({
    tipo: TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO, monto: 980, fechaISO: "2026-12-29", miembroUid: "ana", miUid: "luis",
    cuentaOrigen: { id: "c1", nombre: "Débito" }, descuentaCuenta: true,
  });
  assert.equal(payload.miembroUid, "ana");
  assert.equal(payload.recibidoPorUid, "luis");
  assert.equal(payload.cuentaDestinoId, "c1");
});

test("corregir el movimiento personal solo lleva a Pareja lo que cambió y conserva el reparto", () => {
  const gasto = { monto: 100, reparto: { ana: 70, luis: 30 }, porcentajesReparto: { ana: 70, luis: 30 }, pagadoPorUid: "luis" };
  const anterior = { monto: -100, categoria: "comida", nota: "x", fechaISO: "2026-12-31" };
  assert.equal(construirCambiosGastoDesdePersonal({ gasto, anterior, nuevo: { ...anterior, esPersonal: true } }), null);
  assert.deepEqual(
    construirCambiosGastoDesdePersonal({ gasto, anterior, nuevo: { ...anterior, monto: -200, fechaISO: "2027-01-01" } }),
    { monto: 200, reparto: { ana: 140, luis: 60 }, fechaISO: "2027-01-01", periodo: "2027-01" },
  );
});
