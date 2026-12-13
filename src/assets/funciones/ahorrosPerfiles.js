/*
 * Utilidades puras para gestionar múltiples cuentas/perfiles de Ahorros
 * (por ejemplo, "Mi cuenta" principal y cuentas administradas para terceros
 * como "Abuela").
 *
 * La cuenta principal conserva `perfilId = null` para seguir apuntando a la
 * ruta original `ahorros/{uid}/años/{year}` sin migrar datos existentes.
 */

export const PERFIL_PRINCIPAL = "principal";
export const NOMBRE_PERFIL_PRINCIPAL = "Mi cuenta";
export const MAX_NOMBRE_PERFIL = 40;
export const MAX_DESCRIPCION_PERFIL = 120;

const NOMBRES_RESERVADOS = new Set([
    "mi cuenta",
    "mis ahorros",
    "principal",
]);

export const normalizarPerfilId = (perfilId) => {
    const limpio = typeof perfilId === "string" ? perfilId.trim() : "";
    return limpio && limpio !== PERFIL_PRINCIPAL ? limpio : null;
};

export const clavePerfilAhorros = (perfilId = null) =>
    normalizarPerfilId(perfilId) ?? PERFIL_PRINCIPAL;

export const claveCacheAhorros = (uid, year, perfilId = null) => {
    const id = normalizarPerfilId(perfilId);
    return id ? `${uid}_${id}_${year}` : `${uid}_${year}`;
};

export const claveEstadoAhorros = (year, perfilId = null) =>
    `${clavePerfilAhorros(perfilId)}_${year}`;

const claveNombre = (nombre) => String(nombre || "").trim().toLowerCase();

export const validarNombrePerfilAhorro = (nombre, perfilesExistentes = [], excluirId = null) => {
    const limpio = String(nombre || "").trim();
    if (!limpio) {
        return { valido: false, error: "Escribe un nombre para la cuenta." };
    }
    if (limpio.length > MAX_NOMBRE_PERFIL) {
        return { valido: false, error: `Usa máximo ${MAX_NOMBRE_PERFIL} caracteres.` };
    }

    const clave = claveNombre(limpio);
    if (NOMBRES_RESERVADOS.has(clave)) {
        return { valido: false, error: "Ese nombre corresponde a tu cuenta principal. Elige otro." };
    }

    const idExcluido = normalizarPerfilId(excluirId);
    const duplicado = (perfilesExistentes || []).some(
        (p) => p?.id && p.id !== idExcluido && claveNombre(p.nombre) === clave,
    );
    if (duplicado) {
        return { valido: false, error: "Ya tienes una cuenta de ahorro con ese nombre." };
    }

    return { valido: true, nombre: limpio };
};

const timestampMs = (valor) => {
    if (!valor) return 0;
    if (typeof valor.toMillis === "function") return valor.toMillis();
    if (typeof valor.seconds === "number") return valor.seconds * 1000;
    if (valor instanceof Date) return valor.getTime();
    return Number(valor) || 0;
};

export const ordenarPerfilesAhorro = (perfiles = []) =>
    [...(perfiles || [])]
        .filter((p) => p?.id && String(p.nombre || "").trim())
        .sort((a, b) => {
            const diff = timestampMs(a.fechaCreacion) - timestampMs(b.fechaCreacion);
            if (diff !== 0) return diff;
            return String(a.nombre).localeCompare(String(b.nombre), "es");
        });

export const slugArchivoPerfil = (nombre) =>
    String(nombre || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40) || "cuenta";
