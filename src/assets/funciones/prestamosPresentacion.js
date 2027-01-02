import { formatFechaLegible } from "./prestamosCalculos";
import { fechaLocalISO } from "./utils/fechas";

export const obtenerTipoPrestamo = (prestamo) => {
    if (prestamo.tipoPeriodicidad === "fechas_especificas") return "Fecha única";
    if (prestamo.tipoPeriodicidad === "dias_mes") return "Quincenal";
    if (prestamo.tipoPeriodicidad === "frecuencia_dias") return `Cada ${prestamo.diasDePago || 7} días`;
    return "Abonos libres";
};

const parseFechaLocal = (valor) => {
    if (!valor) return null;
    if (valor instanceof Date) return valor;
    if (typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor)) {
        const [anio, mes, dia] = valor.split("-").map(Number);
        return new Date(anio, mes - 1, dia, 12, 0, 0);
    }
    const fecha = valor.seconds ? new Date(valor.seconds * 1000) : new Date(valor);
    return Number.isNaN(fecha.getTime()) ? null : fecha;
};

/**
 * Fecha (Date) del próximo pago según la periodicidad, o null si es "por acordar".
 * La tabla y los recordatorios usan esta misma función para no diferir nunca.
 */
export const obtenerFechaProximoPago = (prestamo) => {
    const fechaGuardada = prestamo.proximaFechaPago || prestamo.fechaProximoPago || prestamo.fechaSiguientePago;
    if (fechaGuardada) return parseFechaLocal(fechaGuardada);

    if (prestamo.tipoPeriodicidad === "fechas_especificas" && prestamo.fechasEspecificas?.[0]) {
        return parseFechaLocal(prestamo.fechasEspecificas[0]);
    }

    if (prestamo.tipoPeriodicidad === "dias_mes") {
        const dias = (Array.isArray(prestamo.diasMes) && prestamo.diasMes.length > 0 ? prestamo.diasMes : [15, 30])
            .map(Number)
            .filter((dia) => dia > 0)
            .sort((a, b) => a - b);
        const hoy = new Date();
        for (let offset = 0; offset < 3; offset += 1) {
            const mes = hoy.getMonth() + offset;
            const ultimoDia = new Date(hoy.getFullYear(), mes + 1, 0).getDate();
            const candidato = dias
                .map((dia) => new Date(hoy.getFullYear(), mes, Math.min(dia, ultimoDia), 12, 0, 0))
                .find((fecha) => fecha >= new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 0, 0, 0));
            if (candidato) return candidato;
        }
    }

    if (prestamo.tipoPeriodicidad === "frecuencia_dias" || (!prestamo.tipoPeriodicidad && prestamo.diasDePago)) {
        const intervalo = Math.max(1, Number(prestamo.diasDePago || 15));
        const inicio = new Date(parseFechaLocal(prestamo.fechaInicio || prestamo.fechaCreacion) || new Date());
        inicio.setHours(12, 0, 0, 0);
        const hoy = new Date();
        hoy.setHours(12, 0, 0, 0);
        const diasTranscurridos = Math.max(0, Math.round((hoy - inicio) / 86400000));
        const siguiente = new Date(inicio);
        siguiente.setDate(inicio.getDate() + Math.ceil(diasTranscurridos / intervalo) * intervalo);
        return siguiente;
    }

    return null;
};

export const obtenerProximoPago = (prestamo) => {
    const fecha = obtenerFechaProximoPago(prestamo);
    return fecha ? formatFechaLegible(fecha) : "Por acordar";
};

/* Quién debe pagar y cuándo, del más atrasado al más lejano. */
export const construirRecordatoriosCobro = (prestamos = []) => {
    const hoy = new Date(`${fechaLocalISO()}T12:00:00`);

    return prestamos.flatMap((p) => {
        const saldo = calcularSaldoPrestamo(p).pendiente;
        if (saldo <= 0) return [];

        // Misma fecha que muestra la tabla (quincenal, cada N días o fecha única)
        const fechaProx = obtenerFechaProximoPago(p);
        if (!fechaProx) return [];

        const cuota = Number(p.abonoTeorico || 0);
        const fecha = fechaLocalISO(fechaProx);
        return [{
            prestamo: p,
            titulo: p.nombre,
            fecha,
            montoSugerido: p.tipoPeriodicidad === "fechas_especificas" ? (cuota || saldo) : Math.min(cuota || saldo, saldo),
            // Negativo = vencido hace N días.
            dias: Math.round((new Date(`${fecha}T12:00:00`) - hoy) / 86400000),
        }];
    }).sort((a, b) => a.fecha.localeCompare(b.fecha));
};

export const calcularSaldoPrestamo = (prestamo = {}) => {
    const total = Number(prestamo.montoPrestado || 0) + Number(prestamo.interesEstimado || 0);
    const cobrado = (prestamo.pagos || []).reduce((acc, pago) => acc + Number(pago.monto || 0), 0);
    const pendiente = Math.max(0, total - cobrado);
    return { total, cobrado, pendiente, liquidado: pendiente <= 0 && cobrado > 0 };
};
