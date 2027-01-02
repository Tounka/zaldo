import assert from "node:assert/strict";
import test, { afterEach, beforeEach, mock } from "node:test";
import { obtenerFechaProximoPago } from "./prestamosPresentacion.js";
import { fechaLocalISO } from "./utils/fechas.js";

const proximo = (prestamo, hoy) => {
  mock.timers.setTime(new Date(hoy).getTime());
  return fechaLocalISO(obtenerFechaProximoPago(prestamo));
};

beforeEach(() => mock.timers.enable({ apis: ["Date"] }));
afterEach(() => mock.timers.reset());

test("con días del mes desordenados elige el más cercano", () => {
  assert.equal(proximo({ tipoPeriodicidad: "dias_mes", diasMes: [30, 15] }, "2027-01-01T10:00:00"), "2027-01-15");
});

test("el día de pago sigue siendo hoy aunque ya pasó el mediodía", () => {
  const prestamo = { tipoPeriodicidad: "frecuencia_dias", diasDePago: 7, fechaInicio: "2027-01-01" };
  assert.equal(proximo(prestamo, "2027-01-08T09:00:00"), "2027-01-08");
  assert.equal(proximo(prestamo, "2027-01-08T20:00:00"), "2027-01-08");
  assert.equal(proximo(prestamo, "2027-01-09T09:00:00"), "2027-01-15");
});
