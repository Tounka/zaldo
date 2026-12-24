import test from "node:test";
import assert from "node:assert/strict";
import {
  agruparCuentasPorClasificacion,
  calcularDiasVigenciaCuenta,
  esCuentaTemporal,
  estadoFechaTemporal,
  filtrarMovimientosDeCuenta,
  generarClavesMesEntreFechas,
  obtenerClasificacionCuenta,
  puedeCerrarCuentaTemporal,
} from "./cuentas.js";

test("esCuentaTemporal identifica cuentas temporales correctamente", () => {
  assert.equal(esCuentaTemporal({ esTemporal: true }), true);
  assert.equal(esCuentaTemporal({ esTemporal: false }), false);
  assert.equal(esCuentaTemporal({}), false);
});

test("puedeCerrarCuentaTemporal solo permite cerrar cuentas temporales activas en $0", () => {
  assert.equal(
    puedeCerrarCuentaTemporal({ esTemporal: true, activo: true, saldoALaFecha: 0, saldoALaFechaMSI: 0 }).puede,
    true,
  );
  assert.equal(
    puedeCerrarCuentaTemporal({ esTemporal: true, activo: true, saldoALaFecha: 150 }).puede,
    false,
  );
  assert.equal(
    puedeCerrarCuentaTemporal({ esTemporal: true, activo: true, saldoALaFecha: -50 }).puede,
    false,
  );
  // Aunque la suma sea 0, si normal y MSI se cancelan mutuamente no está liquidada.
  assert.equal(
    puedeCerrarCuentaTemporal({ esTemporal: true, activo: true, saldoALaFecha: 500, saldoALaFechaMSI: -500 }).puede,
    false,
  );
  // Cuentas permanentes o ya cerradas no se cierran por esta vía.
  assert.equal(
    puedeCerrarCuentaTemporal({ esTemporal: false, activo: true, saldoALaFecha: 0 }).puede,
    false,
  );
  assert.equal(
    puedeCerrarCuentaTemporal({ esTemporal: true, activo: false, saldoALaFecha: 0 }).puede,
    false,
  );
});

test("estadoFechaTemporal clasifica fechas vencidas, hoy, próximas y lejanas", () => {
  const hoy = new Date(2026, 11, 24, 12, 0, 0); // 2026-12-24
  assert.equal(estadoFechaTemporal({ esTemporal: true }, hoy).tono, "normal");
  assert.equal(estadoFechaTemporal({ esTemporal: true, fechaEstimadaCierre: "2026-12-24" }, hoy).tono, "hoy");
  assert.equal(estadoFechaTemporal({ esTemporal: true, fechaEstimadaCierre: "2026-12-25" }, hoy).texto, "Cierra mañana");
  assert.equal(estadoFechaTemporal({ esTemporal: true, fechaEstimadaCierre: "2026-12-28" }, hoy).tono, "pronto");
  assert.equal(estadoFechaTemporal({ esTemporal: true, fechaEstimadaCierre: "2026-12-20" }, hoy).tono, "vencida");
  assert.equal(estadoFechaTemporal({ esTemporal: true, fechaEstimadaCierre: "2027-02-15" }, hoy).tono, "normal");
});

test("generarClavesMesEntreFechas cubre todos los meses inclusivos del más reciente al más antiguo", () => {
  const inicio = new Date(2026, 9, 15, 12, 0, 0); // oct 2026
  const fin = new Date(2027, 0, 5, 12, 0, 0); // ene 2027
  assert.deepEqual(generarClavesMesEntreFechas(inicio, fin), [
    "202701",
    "202612",
    "202611",
    "202610",
  ]);
});

test("calcularDiasVigenciaCuenta calcula la duración mínima de 1 día", () => {
  const inicio = new Date(2026, 11, 1, 10, 0, 0);
  const fin = new Date(2026, 11, 11, 10, 0, 0);
  assert.equal(calcularDiasVigenciaCuenta({ fechaDeCreacion: inicio, fechaCierre: fin }), 10);
  assert.equal(calcularDiasVigenciaCuenta({ fechaDeCreacion: inicio, fechaCierre: inicio }), 1);
});

test("filtrarMovimientosDeCuenta incluye tanto origen como destino de transferencias", () => {
  const lista = [
    { movId: "1", cuentaAsociada: "temp1", monto: -100 },
    { movId: "2", cuentaAsociada: "nomina", cuentaDestino: "temp1", monto: -100 },
    { movId: "3", cuentaAsociada: "nomina", monto: -50 },
  ];
  assert.deepEqual(
    filtrarMovimientosDeCuenta(lista, "temp1").map((m) => m.movId),
    ["1", "2"],
  );
});

test("obtenerClasificacionCuenta devuelve metadatos y fallback sin clasificar", () => {
  assert.equal(obtenerClasificacionCuenta({ clasificacionCuenta: "compromisoPago" }).label, "Compromiso de pago");
  assert.equal(obtenerClasificacionCuenta({ clasificacionCuenta: "prestamo" }).color, "#22d3ee");
  assert.equal(obtenerClasificacionCuenta({}).value, "");
  assert.equal(obtenerClasificacionCuenta({ clasificacionCuenta: "inexistente" }).value, "");
});

test("agruparCuentasPorClasificacion mantiene lista plana si nadie está clasificado", () => {
  const res = agruparCuentasPorClasificacion([
    { id: "a", nombre: "Chica", saldoALaFecha: 500 },
    { id: "b", nombre: "Grande", saldoALaFecha: 2000 },
  ]);
  assert.equal(res.tieneClasificaciones, false);
  assert.equal(res.grupos.length, 1);
  assert.deepEqual(res.grupos[0].cuentas.map((c) => c.id), ["b", "a"]);
});

test("agruparCuentasPorClasificacion semi-agrupa y ordena de mayor a menor", () => {
  const res = agruparCuentasPorClasificacion([
    { id: "c1", nombre: "Compromiso chico", saldoALaFecha: 500, clasificacionCuenta: "compromisoPago" },
    { id: "p1", nombre: "Préstamo tía", saldoALaFecha: 15000, clasificacionCuenta: "prestamo" },
    { id: "c2", nombre: "Compromiso PS5", saldoALaFecha: 11000, clasificacionCuenta: "compromisoPago" },
    { id: "p2", nombre: "Préstamo abue", saldoALaFecha: 5000, clasificacionCuenta: "prestamo" },
    { id: "s1", nombre: "General", saldoALaFecha: 25000 },
  ]);
  assert.equal(res.tieneClasificaciones, true);
  // Préstamo (20000) > Compromiso (11500), y sin clasificar al final.
  assert.deepEqual(res.grupos.map((g) => g.clave), ["prestamo", "compromisoPago", ""]);
  assert.deepEqual(res.grupos[0].cuentas.map((c) => c.id), ["p1", "p2"]);
  assert.deepEqual(res.grupos[1].cuentas.map((c) => c.id), ["c2", "c1"]);
  assert.deepEqual(res.grupos[2].cuentas.map((c) => c.id), ["s1"]);
});
