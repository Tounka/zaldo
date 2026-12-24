import test from "node:test";
import assert from "node:assert/strict";
import {
  aplicarEfectos, calcularEfectos, efectosGuardados, invertirEfectos,
  mismoMovimiento, quitarMovimiento, reemplazarMovimiento, repartirAbono,
} from "./movimientosCalculos.js";

const fecha = { seconds: 1796209200, nanoseconds: 0 };
const cuentas = {
  nomina: { id: "nomina", tipoDeCuenta: "debito", saldoALaFecha: 10000 },
  ahorro: { id: "ahorro", tipoDeCuenta: "debito", saldoALaFecha: 0 },
  tdc: { id: "tdc", tipoDeCuenta: "credito", saldoALaFecha: -3000, saldoALaFechaMSI: -12000 },
};
const transferencia = (origen, destino, monto) => ({
  cuentaAsociada: origen, cuentaDestino: destino, monto: -monto, esTransferencia: true,
});

test("editar un registro viejo no toca a otro con la misma hora", () => {
  const renta = { fechaMovimiento: fecha, monto: -8000, cuentaAsociada: "nomina", nota: "Renta" };
  const netflix = { fechaMovimiento: fecha, monto: -299, cuentaAsociada: "nomina", nota: "Netflix" };
  const lista = reemplazarMovimiento([renta, netflix], netflix, { ...netflix, monto: -329 });
  assert.deepEqual(lista.map((m) => m.monto), [-8000, -329]);
});

test("dos registros idénticos: solo se toca uno", () => {
  const cafe = { fechaMovimiento: fecha, monto: -50, cuentaAsociada: "nomina", nota: "" };
  assert.equal(quitarMovimiento([cafe, { ...cafe }], cafe).length, 1);
  assert.equal(mismoMovimiento({ ...cafe, movId: "a" }, { ...cafe, movId: "b" }), false);
});

test("débito a débito mueve ambas cuentas", () => {
  const final = aplicarEfectos(cuentas, calcularEfectos(transferencia("nomina", "ahorro", 500), cuentas));
  assert.equal(final.nomina.saldoALaFecha, 9500);
  assert.equal(final.ahorro.saldoALaFecha, 500);
});

test("crédito a débito sube la deuda y el débito", () => {
  const final = aplicarEfectos(cuentas, calcularEfectos(transferencia("tdc", "nomina", 2000), cuentas));
  assert.equal(final.tdc.saldoALaFecha, -5000);
  assert.equal(final.tdc.saldoALaFechaMSI, -12000);
  assert.equal(final.nomina.saldoALaFecha, 12000);
});

test("pagar tarjeta reparte normal, MSI y a favor; invertir lo deja igual", () => {
  assert.deepEqual(repartirAbono(cuentas.tdc, 5000), { saldo: 3000, msi: 2000 });
  assert.deepEqual(repartirAbono(cuentas.tdc, 16000), { saldo: 4000, msi: 12000 });
  const efectos = calcularEfectos(transferencia("nomina", "tdc", 5000), cuentas);
  assert.deepEqual(aplicarEfectos(aplicarEfectos(cuentas, efectos), invertirEfectos(efectos)).tdc, cuentas.tdc);
});

test("una compra a meses mueve solo MSI y se corrige en MSI", () => {
  const compra = { cuentaAsociada: "tdc", monto: -1200, pagoAMeses: "msi" };
  const efectos = calcularEfectos(compra, cuentas);
  assert.deepEqual(efectos, [{ cuentaId: "tdc", saldo: 0, msi: -1200 }]);
  assert.deepEqual(efectosGuardados(compra), efectos);
});

test("registros viejos: transferencia, ajuste MSI y sin efecto en saldo", () => {
  assert.deepEqual(efectosGuardados(transferencia("nomina", "ahorro", 500)), [
    { cuentaId: "nomina", saldo: -500, msi: 0 }, { cuentaId: "ahorro", saldo: 500, msi: 0 },
  ]);
  assert.deepEqual(efectosGuardados({ cuentaAsociada: "tdc", monto: 300, categoria: "ajusteDeSaldoMSI" }), [
    { cuentaId: "tdc", saldo: 0, msi: 300 },
  ]);
  assert.deepEqual(efectosGuardados({ cuentaAsociada: "nomina", monto: -10, efectos: [] }), []);
});

test("un ajuste a favor en crédito no se reparte", () => {
  assert.deepEqual(calcularEfectos({ cuentaAsociada: "tdc", monto: 5000, categoria: "ajusteDeSaldo" }, cuentas), [
    { cuentaId: "tdc", saldo: 5000, msi: 0 },
  ]);
});

test("los centavos no acumulan error", () => {
  const final = aplicarEfectos({ a: { saldoALaFecha: 0.1 } }, [{ cuentaId: "a", saldo: 0.2, msi: 0 }]);
  assert.equal(final.a.saldoALaFecha, 0.3);
});
