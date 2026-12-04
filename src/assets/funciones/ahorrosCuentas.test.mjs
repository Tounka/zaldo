import assert from 'node:assert/strict';
import test from 'node:test';
import {
    calcularTotales,
    cerrarCuentaLocal,
    eliminarFilaLocal,
    esCuentaActiva,
    puedeCerrarCuenta,
    reabrirCuentaLocal,
    reordenarFilasLocal,
} from './ahorrosCuentas.js';
import { nombresDeCuentas, resumenRendimientoPorCuenta, saldosDeCuentas } from './ahorrosRendimientos.js';

const crearDataBase = () => ({
    year: 2027,
    cuentas: {
        liquido: [
            { id: 'l1', nombre: 'Nu', monto: 5000 },
            { id: 'l2', nombre: 'Ualá', monto: 0 },
            { id: 'l3', nombre: 'BBVA', monto: 2000 },
        ],
        inversiones: [
            { id: 'i1', nombre: 'Cetes', monto: 10000 },
            { id: 'i2', nombre: 'Hey', monto: 1500 },
        ],
        inversionesLargo: [],
        responsabilidades: [
            { id: 'r1', nombre: 'TC Azul', monto: 0 },
        ],
    },
    historial: [],
});

test('solo se puede cerrar una cuenta activa cuyo saldo esté en $0', () => {
    assert.equal(puedeCerrarCuenta({ id: 'l1', monto: 5000 }), false);
    assert.equal(puedeCerrarCuenta({ id: 'l2', monto: 0 }), true);
    assert.equal(puedeCerrarCuenta({ id: 'l2', monto: 0.005 }), true);
    assert.equal(puedeCerrarCuenta({ id: 'l2', monto: 0, cerrada: true }), false);

    const base = crearDataBase();
    assert.equal(cerrarCuentaLocal(base, 'liquido', 'l1', '2026-12-04'), base);
});

test('cerrar una cuenta en $0 la marca cerrada sin borrar su nombre ni afectar otras categorías', () => {
    const base = crearDataBase();
    const trasCerrar = cerrarCuentaLocal(base, 'liquido', 'l2', '2026-12-04');

    const uala = trasCerrar.cuentas.liquido.find((c) => c.id === 'l2');
    assert.equal(uala.cerrada, true);
    assert.equal(uala.fechaCierre, '2026-12-04');
    assert.equal(esCuentaActiva(uala), false);

    // Inversiones y demás cuentas siguen intactas.
    assert.equal(trasCerrar.cuentas.inversiones.length, 2);
    assert.deepEqual(calcularTotales(trasCerrar.cuentas), {
        liquido: 7000,
        inversiones: 11500,
        inversionesLargo: 0,
        responsabilidades: 0,
        capitalTotal: 18500,
    });

    // El nombre se conserva para gráficas históricas, pero ya no entra a saldos nuevos.
    assert.equal(nombresDeCuentas(trasCerrar.cuentas).l2, 'Ualá');
    assert.equal(saldosDeCuentas(trasCerrar.cuentas).l2, undefined);
});

test('reabrir una cuenta cerrada la devuelve a la tabla activa', () => {
    const base = crearDataBase();
    const cerrada = cerrarCuentaLocal(base, 'liquido', 'l2', '2026-12-04');
    const reabierta = reabrirCuentaLocal(cerrada, 'liquido', 'l2');

    const uala = reabierta.cuentas.liquido.find((c) => c.id === 'l2');
    assert.equal(esCuentaActiva(uala), true);
    assert.equal('cerrada' in uala, false);
    assert.equal('fechaCierre' in uala, false);
});

test('eliminar o reordenar filas activas no toca las cuentas cerradas', () => {
    const base = crearDataBase();
    // Cerramos l2 (en medio del arreglo). Activas en líquido quedan [l1, l3].
    const conCerrada = cerrarCuentaLocal(base, 'liquido', 'l2', '2026-12-04');

    // Reordenar fila activa 0 y 1 debe intercambiar l1 y l3, conservando l2 cerrada.
    const reordenada = reordenarFilasLocal(conCerrada, 'liquido', 0, 1);
    assert.deepEqual(
        reordenada.cuentas.liquido.filter(esCuentaActiva).map((c) => c.id),
        ['l3', 'l1'],
    );
    assert.equal(reordenada.cuentas.liquido.some((c) => c.id === 'l2' && c.cerrada), true);

    // Quitar la fila activa 1 debe eliminar l1 (no l2), y l2 cerrada sigue conservándose.
    const trasEliminar = eliminarFilaLocal(reordenada, 1);
    assert.deepEqual(
        trasEliminar.cuentas.liquido.filter(esCuentaActiva).map((c) => c.id),
        ['l3'],
    );
    assert.equal(trasEliminar.cuentas.liquido.some((c) => c.id === 'l2' && c.cerrada), true);
});

test('cerrar una cuenta conserva su tasa y días activos sin diluirlos en snapshots futuros', () => {
    const historial = [
        { fechaKey: '2026-11-01', saldos: { a: 10000 }, incrementos: [] },
        { fechaKey: '2026-11-11', saldos: { a: 10100 }, incrementos: [{ categoria: 'rendimientos', monto: 100, cuentaId: 'a' }] },
    ];
    // Al cerrarla después de vaciarla, futuros snapshots omiten `a` en saldosDeCuentas.
    const cuentasCerradas = {
        liquido: [{ id: 'a', nombre: 'Cuenta A', monto: 0, cerrada: true }],
    };
    const saldosFuturo = saldosDeCuentas(cuentasCerradas);
    assert.deepEqual(saldosFuturo, {});

    const resumen = resumenRendimientoPorCuenta([
        ...historial,
        { fechaKey: '2026-12-04', saldos: saldosFuturo, incrementos: [] },
    ]);
    assert.equal(resumen.a.dias, 10);
    assert.equal(resumen.a.rendimiento, 100);
});
