import assert from "node:assert/strict";
import test from "node:test";
import {
  construirHistoricoMovimientosAhorros,
  exportarMovimientosAhorrosCSV,
  filtrarMovimientosAhorros,
  formatearFechaKeyAhorro,
  resumirMovimientosAhorros,
} from "./ahorrosMovimientos.js";

const cuentasEjemplo = {
  liquido: [
    { id: "c-bbva", nombre: "BBVA Débito", monto: 10000 },
    { id: "c-nu", nombre: "Cajita Nu", monto: 20000 },
  ],
  inversiones: [
    { id: "c-cetes", nombre: "CETES", monto: 15000 },
  ],
};

test("construirHistoricoMovimientosAhorros extrae apertura, traspasos, incrementos y snapshots antiguos", () => {
  const historial = [
    {
      fechaKey: "2026-07-31",
      nota: "Apertura (corte anual)",
      capitalTotal: 40000,
      saldos: { "c-bbva": 10000, "c-nu": 15000, "c-cetes": 15000 },
    },
    {
      fechaKey: "2026-08-05",
      nota: "Quincena",
      capitalTotal: 45000,
      saldos: { "c-bbva": 10000, "c-nu": 20000, "c-cetes": 15000 },
      incrementos: [
        { categoria: "aumentoCapital", monto: 4850, cuentaId: "c-nu", nota: "Aporte quincena" },
        { categoria: "rendimientos", monto: 150, cuentaId: "c-nu", nota: "" },
      ],
    },
    {
      fechaKey: "2026-08-10",
      nota: "Movimiento entre cuentas",
      capitalTotal: 44500,
      saldos: { "c-bbva": 8000, "c-nu": 21500, "c-cetes": 15000 },
      traspasos: [
        { origen: "c-bbva", destino: "c-nu", monto: 2000 },
      ],
      incrementos: [
        { categoria: "retiro", monto: -500, cuentaId: "c-nu", nota: "Retiro emergencia" },
      ],
    },
    {
      fechaKey: "2026-08-15",
      nota: "Snapshot sin desglose",
      capitalTotal: 44620,
    },
  ];

  const movs = construirHistoricoMovimientosAhorros({
    historial,
    cuentas: cuentasEjemplo,
    kpis: { capitalInicial: 40000 },
  });

  // Ordenado más reciente primero
  assert.equal(movs[0].fechaKey, "2026-08-15");
  assert.equal(movs[0].tipo, "rendimientos");
  assert.equal(movs[0].monto, 120);

  // Día 2026-08-10 tiene retiro y traspaso
  const del10 = movs.filter((m) => m.fechaKey === "2026-08-10");
  assert.equal(del10.length, 2);
  const traspaso = del10.find((m) => m.tipo === "traspaso");
  assert.equal(traspaso.cuentaNombre, "BBVA Débito");
  assert.equal(traspaso.destinoNombre, "Cajita Nu");
  assert.equal(traspaso.monto, 2000);

  const retiro = del10.find((m) => m.tipo === "retiro");
  assert.equal(retiro.monto, -500);
  assert.equal(retiro.saldoAnterior, 20000);
  assert.equal(retiro.saldoNuevo, 21500);

  // Apertura al final
  assert.equal(movs.at(-1).tipo, "apertura");
  assert.equal(movs.at(-1).monto, 40000);
});

test("filtrarMovimientosAhorros y resumirMovimientosAhorros filtran por tipo, cuenta, mes y búsqueda", () => {
  const movs = [
    { id: "1", fechaKey: "2026-08-15", mesKey: "2026-08", tipo: "rendimientos", etiquetaTipo: "Rendimientos", monto: 120, cuentaId: "c-nu", cuentaNombre: "Cajita Nu", destinoId: "", destinoNombre: "", nota: "" },
    { id: "2", fechaKey: "2026-08-10", mesKey: "2026-08", tipo: "traspaso", etiquetaTipo: "Traspaso", monto: 2000, cuentaId: "c-bbva", cuentaNombre: "BBVA Débito", destinoId: "c-nu", destinoNombre: "Cajita Nu", nota: "Ahorro" },
    { id: "3", fechaKey: "2026-09-01", mesKey: "2026-09", tipo: "retiro", etiquetaTipo: "Retiro", monto: -500, cuentaId: "c-bbva", cuentaNombre: "BBVA Débito", destinoId: "", destinoNombre: "", nota: "Compra" },
    { id: "4", fechaKey: "2026-09-02", mesKey: "2026-09", tipo: "interesesGenerales", etiquetaTipo: "Intereses generales", monto: 80, cuentaId: "c-cetes", cuentaNombre: "CETES", destinoId: "", destinoNombre: "", nota: "" },
  ];

  // Filtro por cuenta incluye traspasos donde es destino
  const soloNu = filtrarMovimientosAhorros(movs, { cuentaId: "c-nu" });
  assert.equal(soloNu.length, 2);

  // Filtro "rendimientos" agrupa rendimientos + interesesGenerales
  const soloRend = filtrarMovimientosAhorros(movs, { tipo: "rendimientos" });
  assert.equal(soloRend.length, 2);

  // Filtro por mes
  const soloSept = filtrarMovimientosAhorros(movs, { mes: "2026-09" });
  assert.equal(soloSept.length, 2);

  // Resumen
  const resumen = resumirMovimientosAhorros(movs);
  assert.equal(resumen.totalEntradas, 200);
  assert.equal(resumen.totalSalidas, 500);
  assert.equal(resumen.totalTraspasos, 2000);
  assert.equal(resumen.flujoNeto, -300);
});

test("formatearFechaKeyAhorro y exportarMovimientosAhorrosCSV generan salidas válidas", () => {
  assert.equal(formatearFechaKeyAhorro("2026-12-22"), "22 dic 2026");
  const csv = exportarMovimientosAhorrosCSV([
    { fechaKey: "2026-12-22", etiquetaTipo: "Rendimientos", cuentaNombre: "Cajita Nu", destinoNombre: "", monto: 45.5, saldoAnterior: 1000, saldoNuevo: 1045.5, nota: "Diario" },
  ]);
  assert.ok(csv.includes('"Fecha","Tipo","Cuenta"'));
  assert.ok(csv.includes('"2026-12-22","Rendimientos","Cajita Nu","","45.5","1000","1045.5","Diario"'));
});
