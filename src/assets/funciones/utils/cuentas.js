import { aCentavos } from "../movimientosCalculos.js";
import { fechaDiaMes, fechaLocalISO } from "./fechas.js";

const convertirABooleano = (valor, valorPredeterminado = false) => {
    if (typeof valor === "boolean") return valor;
    if (typeof valor === "string") return valor === "true" || valor === "si";
    return valorPredeterminado;
};

export const obtenerEsLiquida = (cuenta = {}) => {
    if (cuenta.esLiquida !== undefined) return convertirABooleano(cuenta.esLiquida);
    if (cuenta.liquido !== undefined) return convertirABooleano(cuenta.liquido);

    if (cuenta.tipoDeCuenta === "debito") return cuenta.tipoDeDebito === "liquido";
    if (cuenta.tipoDeCuenta === "efectivo") return cuenta.tipoDeEfectivo === "liquido";

    return false;
};

export const obtenerSaldoTotalCuenta = (cuenta = {}) => aCentavos(
    Number(cuenta.saldoALaFecha || 0) + Number(cuenta.saldoALaFechaMSI || 0)
);

export const obtenerValorSelectorLiquidez = (cuenta = {}) => (
    obtenerEsLiquida(cuenta) ? "true" : "false"
);

export const convertirValorLiquidez = (valor, valorPredeterminado = false) => (
    convertirABooleano(valor, valorPredeterminado)
);

export const CLASIFICACIONES_CUENTA = [
    { value: "", label: "Sin clasificar", color: null, orden: 99 },
    { value: "personal", label: "Personal / Uso diario", color: "#c4b5fd", orden: 1 },
    { value: "compromisoPago", label: "Compromiso de pago", color: "#f59e0b", orden: 2 },
    { value: "prestamo", label: "Préstamo / Deuda de tercero", color: "#22d3ee", orden: 3 },
    { value: "compraMeses", label: "Compra a meses (MSI)", color: "#f472b6", orden: 4 },
    { value: "familiar", label: "Encargo / Familiar", color: "#60a5fa", orden: 5 },
    { value: "ahorroMeta", label: "Ahorro / Meta", color: "#34d399", orden: 6 },
    { value: "otro", label: "Otro", color: "#cbd5e1", orden: 7 },
];

const MAPA_CLASIFICACIONES = Object.fromEntries(
    CLASIFICACIONES_CUENTA.map((item) => [item.value, item])
);

export const obtenerClasificacionCuenta = (cuenta = {}) => {
    const clave = String(cuenta?.clasificacionCuenta || "").trim();
    return MAPA_CLASIFICACIONES[clave] || MAPA_CLASIFICACIONES[""];
};

/*
 * Semi-agrupa cuentas dentro de una misma sección (Activos, Pasivos, Sin Saldo)
 * por su clasificación, ordenando cada grupo de mayor a menor saldo y los grupos
 * clasificados por subtotal descendente (sin clasificar al final).
 */
export const agruparCuentasPorClasificacion = (cuentas = []) => {
    const lista = Array.isArray(cuentas) ? cuentas : [];
    const ordenarPorSaldo = (a, b) => (
        Math.abs(obtenerSaldoTotalCuenta(b)) - Math.abs(obtenerSaldoTotalCuenta(a))
        || String(a?.nombre || "").localeCompare(String(b?.nombre || ""), "es")
    );

    const tieneAlgunaClasificacion = lista.some(
        (cuenta) => Boolean(String(cuenta?.clasificacionCuenta || "").trim())
    );

    if (!tieneAlgunaClasificacion) {
        const ordenadas = [...lista].sort(ordenarPorSaldo);
        return {
            tieneClasificaciones: false,
            grupos: ordenadas.length > 0
                ? [{
                    clave: "",
                    clasificacion: MAPA_CLASIFICACIONES[""],
                    cuentas: ordenadas,
                    subtotal: aCentavos(ordenadas.reduce((acc, c) => acc + Math.abs(obtenerSaldoTotalCuenta(c)), 0)),
                }]
                : [],
        };
    }

    const porClave = new Map();
    lista.forEach((cuenta) => {
        const clasificacion = obtenerClasificacionCuenta(cuenta);
        const clave = clasificacion.value;
        if (!porClave.has(clave)) {
            porClave.set(clave, { clasificacion, cuentas: [] });
        }
        porClave.get(clave).cuentas.push(cuenta);
    });

    const grupos = [...porClave.entries()].map(([clave, entrada]) => {
        const cuentasOrdenadas = [...entrada.cuentas].sort(ordenarPorSaldo);
        const subtotal = aCentavos(
            cuentasOrdenadas.reduce((acc, c) => acc + Math.abs(obtenerSaldoTotalCuenta(c)), 0)
        );
        return {
            clave,
            clasificacion: entrada.clasificacion,
            cuentas: cuentasOrdenadas,
            subtotal,
        };
    }).sort((a, b) => {
        const aSinClasificar = a.clave === "" ? 1 : 0;
        const bSinClasificar = b.clave === "" ? 1 : 0;
        if (aSinClasificar !== bSinClasificar) return aSinClasificar - bSinClasificar;
        if (b.subtotal !== a.subtotal) return b.subtotal - a.subtotal;
        return a.clasificacion.orden - b.clasificacion.orden;
    });

    return {
        tieneClasificaciones: true,
        grupos,
    };
};

export const esCuentaTemporal = (cuenta = {}) => Boolean(cuenta?.esTemporal);

/*
 * Una cuenta temporal solo se puede cerrar/archivar cuando está liquidada en $0
 * tanto en saldo normal como en MSI, para no dejar deuda o saldo huérfano.
 */
export const puedeCerrarCuentaTemporal = (cuenta = {}) => {
    const saldoNormal = aCentavos(Number(cuenta?.saldoALaFecha || 0));
    const saldoMSI = aCentavos(Number(cuenta?.saldoALaFechaMSI || 0));
    const saldoTotal = aCentavos(saldoNormal + saldoMSI);

    if (!esCuentaTemporal(cuenta)) {
        return {
            puede: false,
            saldoTotal,
            saldoNormal,
            saldoMSI,
            motivo: "Esta cuenta no está marcada como temporal.",
        };
    }

    if (cuenta?.activo === false) {
        return {
            puede: false,
            saldoTotal,
            saldoNormal,
            saldoMSI,
            motivo: "Esta cuenta temporal ya está cerrada en el histórico.",
        };
    }

    if (saldoNormal !== 0 || saldoMSI !== 0) {
        return {
            puede: false,
            saldoTotal,
            saldoNormal,
            saldoMSI,
            motivo: "Para cerrar esta cuenta temporal su saldo debe estar en $0.00.",
        };
    }

    return {
        puede: true,
        saldoTotal: 0,
        saldoNormal: 0,
        saldoMSI: 0,
        motivo: "",
    };
};

export const fechaDeTimestampSeguro = (valor) => {
    if (!valor) return null;
    if (valor instanceof Date) return Number.isNaN(valor.getTime()) ? null : valor;
    if (typeof valor.toDate === "function") {
        const fecha = valor.toDate();
        return Number.isNaN(fecha.getTime()) ? null : fecha;
    }
    if (typeof valor.seconds === "number") {
        const fecha = new Date(valor.seconds * 1000);
        return Number.isNaN(fecha.getTime()) ? null : fecha;
    }
    if (typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor.trim())) {
        const fecha = new Date(`${valor.trim()}T12:00:00`);
        return Number.isNaN(fecha.getTime()) ? null : fecha;
    }
    const fecha = new Date(valor);
    return Number.isNaN(fecha.getTime()) ? null : fecha;
};

export const estadoFechaTemporal = (cuenta = {}, ahora = new Date()) => {
    const fechaISO = String(cuenta?.fechaEstimadaCierre || "").trim();
    if (!fechaISO || !/^\d{4}-\d{2}-\d{2}$/.test(fechaISO)) {
        return { texto: "Temporal", textoCorto: "Temporal", tono: "normal", dias: null };
    }

    const hoyISO = fechaLocalISO(ahora);
    const hoyMs = new Date(`${hoyISO}T12:00:00`).getTime();
    const objetivoMs = new Date(`${fechaISO}T12:00:00`).getTime();
    const dias = Math.round((objetivoMs - hoyMs) / 86400000);

    if (dias < 0) {
        const atraso = Math.abs(dias);
        return {
            texto: atraso === 1 ? "Venció ayer" : `Vencida · ${atraso} d`,
            textoCorto: atraso === 1 ? "Venció ayer" : `-${atraso}d`,
            tono: "vencida",
            dias,
        };
    }
    if (dias === 0) {
        return { texto: "Cierra hoy", textoCorto: "Hoy", tono: "hoy", dias: 0 };
    }
    if (dias === 1) {
        return { texto: "Cierra mañana", textoCorto: "Mañana", tono: "pronto", dias: 1 };
    }
    if (dias <= 7) {
        return { texto: `En ${dias} días`, textoCorto: `${dias}d`, tono: "pronto", dias };
    }
    const etiqueta = fechaDiaMes(fechaISO);
    return {
        texto: `Hasta ${etiqueta}`,
        textoCorto: etiqueta,
        tono: "normal",
        dias,
    };
};

export const calcularDiasVigenciaCuenta = (cuenta = {}, ahora = new Date()) => {
    const inicio = fechaDeTimestampSeguro(cuenta?.fechaDeCreacion);
    const fin = fechaDeTimestampSeguro(cuenta?.fechaCierre) || ahora;
    if (!inicio || !fin) return null;
    const ms = Math.max(0, fin.getTime() - inicio.getTime());
    return Math.max(1, Math.ceil(ms / 86400000));
};

/*
 * Devuelve las claves YYYYMM (de más reciente a más antigua) entre dos fechas
 * para leer solo los meses relevantes al inspeccionar una cuenta archivada.
 */
export const generarClavesMesEntreFechas = (inicioValor, finValor = new Date(), maxMeses = 24) => {
    const inicio = fechaDeTimestampSeguro(inicioValor);
    const fin = fechaDeTimestampSeguro(finValor) || new Date();
    if (!inicio) {
        const anio = fin.getFullYear();
        const mes = String(fin.getMonth() + 1).padStart(2, "0");
        return [`${anio}${mes}`];
    }

    const desde = inicio <= fin ? inicio : fin;
    const hasta = inicio <= fin ? fin : inicio;

    const claves = [];
    let anio = hasta.getFullYear();
    let mes = hasta.getMonth() + 1;
    const anioMin = desde.getFullYear();
    const mesMin = desde.getMonth() + 1;

    while ((anio > anioMin || (anio === anioMin && mes >= mesMin)) && claves.length < maxMeses) {
        claves.push(`${anio}${String(mes).padStart(2, "0")}`);
        mes -= 1;
        if (mes === 0) {
            mes = 12;
            anio -= 1;
        }
    }

    return claves;
};

export const filtrarMovimientosDeCuenta = (movimientos = [], cuentaId = "") => {
    if (!cuentaId) return [];
    return movimientos.filter((mov) => (
        mov?.cuentaAsociada === cuentaId || mov?.cuentaDestino === cuentaId
    ));
};
