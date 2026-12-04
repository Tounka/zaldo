import assert from "node:assert/strict";
import test from "node:test";
import {
  REGLAS_REPARTO,
  TIPOS_MOVIMIENTO_PAREJA,
  ORIGENES_PAGO_PAREJA,
  calcularProporcionesAporte,
  calcularRepartoGasto,
  calcularConciliacionPareja,
  construirResumenCorte,
  construirMovimientosDevengo,
  desplazarPeriodoPareja,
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
