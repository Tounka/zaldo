/*
 * Operaciones puras sobre las cuentas de la tabla de Ahorros (sin dependencias
 * de Firebase para poder probarlas directo en Node).
 *
 * Las cuentas cerradas conservan su registro dentro de `data.cuentas[cat]`
 * con `cerrada: true` y `monto: 0`. Así no aparecen en la tabla activa ni en
 * traspasos, pero `nombresDeCuentas` mantiene su nombre en el historial y
 * gráficas de rendimiento del año, y se pueden reabrir si hace falta.
 */

const TOLERANCIA_SALDO_CERO = 0.01;

// Fecha local YYYY-MM-DD, no UTC: toISOString() adelanta un día en husos negativos.
export const toFechaKey = (d = new Date()) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const esCuentaActiva = (cuenta) => Boolean(cuenta && !cuenta.cerrada);

export const puedeCerrarCuenta = (cuenta) =>
    esCuentaActiva(cuenta) && Math.abs(Number(cuenta.monto || 0)) <= TOLERANCIA_SALDO_CERO;

export const eliminarCuentaLocal = (data, categoria, cuentaId) => ({
    ...data,
    cuentas: {
        ...data.cuentas,
        [categoria]: (data.cuentas[categoria] || []).filter((c) => c.id !== cuentaId),
    },
});

export const cerrarCuentaLocal = (data, categoria, cuentaId, fechaCierre = toFechaKey(new Date())) => {
    const lista = data?.cuentas?.[categoria];
    if (!Array.isArray(lista)) return data;

    let cambio = false;
    const actualizada = lista.map((cuenta) => {
        if (cuenta?.id !== cuentaId || !puedeCerrarCuenta(cuenta)) return cuenta;
        cambio = true;
        return {
            ...cuenta,
            monto: 0,
            cerrada: true,
            fechaCierre,
        };
    });

    if (!cambio) return data;
    return {
        ...data,
        cuentas: {
            ...data.cuentas,
            [categoria]: actualizada,
        },
    };
};

export const reabrirCuentaLocal = (data, categoria, cuentaId) => {
    const lista = data?.cuentas?.[categoria];
    if (!Array.isArray(lista)) return data;

    let cambio = false;
    const actualizada = lista.map((cuenta) => {
        if (cuenta?.id !== cuentaId || !cuenta?.cerrada) return cuenta;
        cambio = true;
        // eslint-disable-next-line no-unused-vars
        const { cerrada, fechaCierre, ...resto } = cuenta;
        return resto;
    });

    if (!cambio) return data;
    return {
        ...data,
        cuentas: {
            ...data.cuentas,
            [categoria]: actualizada,
        },
    };
};

/*
 * Las filas de la tabla son posiciones de cuentas activas: la fila N es la
 * cuenta activa N de cada categoría. Las cerradas se quedan aparte al final
 * para que quitar o reordenar una fila no toque cuentas ocultas.
 */
export const eliminarFilaLocal = (data, filaIdx) => {
    const cuentas = { ...(data?.cuentas || {}) };
    Object.keys(cuentas).forEach((cat) => {
        const lista = cuentas[cat] || [];
        const activas = lista.filter(esCuentaActiva).filter((_, idx) => idx !== filaIdx);
        const cerradas = lista.filter((cuenta) => !esCuentaActiva(cuenta));
        cuentas[cat] = [...activas, ...cerradas];
    });
    return { ...data, cuentas };
};

export const reordenarFilasLocal = (data, categoria, fromIdx, toIdx) => {
    const lista = data?.cuentas?.[categoria] || [];
    const activas = lista.filter(esCuentaActiva);
    if (
        fromIdx < 0 || toIdx < 0
        || fromIdx >= activas.length || toIdx >= activas.length
        || fromIdx === toIdx
    ) {
        return data;
    }
    const cerradas = lista.filter((cuenta) => !esCuentaActiva(cuenta));
    const [item] = activas.splice(fromIdx, 1);
    activas.splice(toIdx, 0, item);
    return {
        ...data,
        cuentas: {
            ...data.cuentas,
            [categoria]: [...activas, ...cerradas],
        },
    };
};

export const calcularTotales = (cuentas = {}) => {
    const sumar = (arr) => (arr || []).reduce(
        (acc, c) => acc + (esCuentaActiva(c) ? Number(c.monto || 0) : 0),
        0,
    );
    const liquido = sumar(cuentas.liquido);
    const inversiones = sumar(cuentas.inversiones);
    const inversionesLargo = sumar(cuentas.inversionesLargo);
    const responsabilidades = sumar(cuentas.responsabilidades);
    return {
        liquido,
        inversiones,
        inversionesLargo,
        responsabilidades,
        capitalTotal: liquido + inversiones + inversionesLargo - responsabilidades,
    };
};
