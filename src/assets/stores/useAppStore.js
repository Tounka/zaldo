import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { Timestamp } from "firebase/firestore";
import { obtenerInstituciones } from "../funciones/firebase/instituciones";
import { obtenerCuentas } from "../funciones/firebase/cuentas";
import {
    obtenerPreferencias,
    PREFERENCIAS_POR_DEFECTO,
} from "../funciones/firebase/preferencias";
import { getAnioAhorro, precargarAhorrosAnio } from "../funciones/firebase/ahorros";
import { obtenerEstadoParejaUsuario } from "../funciones/firebase/pareja";

/*
 * Los Timestamp de Firestore no sobreviven a JSON.stringify: se serializan como
 * { seconds, nanoseconds } y pierden sus métodos. Este reviver los reconstruye al
 * leer de localStorage, para que `fecha.toDate()` siga funcionando en la UI.
 */
const revivirTimestamps = (_clave, valor) => {
    if (
        valor
        && typeof valor === "object"
        && !Array.isArray(valor)
        && typeof valor.seconds === "number"
        && typeof valor.nanoseconds === "number"
    ) {
        return new Timestamp(valor.seconds, valor.nanoseconds);
    }
    return valor;
};

export const useAppStore = create(persist((set, get) => ({
    // ── Auth ──
    usuario: undefined,
    setUsuario: (usuario) => set(() => ({
        usuario,
        ...(usuario ? {} : { parejaActiva: null, invitacionesPareja: [], parejaCargada: false }),
    })),

    // ── Pareja ──
    parejaActiva: null,
    invitacionesPareja: [],
    parejaCargada: false,
    setParejaActiva: (parejaActiva) => set({ parejaActiva }),
    setInvitacionesPareja: (invitacionesPareja) => set({ invitacionesPareja }),
    recargarParejaUsuario: async (uid, correo = "") => {
        if (!uid) {
            set({ parejaActiva: null, invitacionesPareja: [], parejaCargada: false });
            return null;
        }
        try {
            const { parejas, invitaciones } = await obtenerEstadoParejaUsuario(uid, correo);
            const activa = parejas[0] || null;
            set({ parejaActiva: activa, invitacionesPareja: invitaciones, parejaCargada: true });
            return { pareja: activa, invitaciones };
        } catch (error) {
            console.warn("No se pudo cargar el estado de pareja:", error);
            set({ parejaCargada: true });
            return null;
        }
    },

    // ── Data ──
    cuentas: [],
    setCuentas: (cuentas) =>
        set({ cuentas: typeof cuentas === "function" ? cuentas(get().cuentas) : cuentas }),

    instituciones: [],
    setInstituciones: (instituciones) =>
        set({ instituciones: typeof instituciones === "function" ? instituciones(get().instituciones) : instituciones }),

    movimientos: [],
    setMovimientos: (movimientos) =>
        set({ movimientos: typeof movimientos === "function" ? movimientos(get().movimientos) : movimientos }),

    cuentaSeleccionada: {},
    setCuentaSeleccionada: (cuentaSeleccionada) => set({ cuentaSeleccionada }),

    /*
     * Preferencias de captura elegidas por el usuario. Arrancan con los valores
     * por defecto para que la UI nunca lea `undefined` mientras Firestore
     * responde; `cargarDatos` las sustituye por las guardadas.
     */
    preferencias: { ...PREFERENCIAS_POR_DEFECTO },
    setPreferencias: (cambios) => set((state) => ({
        preferencias: { ...state.preferencias, ...cambios },
    })),
    /*
     * `true` cuando `preferencias` ya trae lo guardado en Firestore. Lo usan los
     * tutoriales: con los valores por defecto parecería que nunca se vio ninguno.
     */
    preferenciasCargadas: false,

    // ── Cache por módulo ──
    ahorrosPorAnio: {},
    setAhorrosAnio: (uid, year, data) => set((state) => ({
        ahorrosPorAnio: {
            ...state.ahorrosPorAnio,
            [`${uid}_${year}`]: data,
        },
    })),
    limpiarAhorros: () => set({ ahorrosPorAnio: {} }),

    prestamosPorUsuario: {},
    setPrestamosCache: (uid, incluirInactivos, data) => set((state) => ({
        prestamosPorUsuario: {
            ...state.prestamosPorUsuario,
            [`${uid}_${incluirInactivos}`]: data,
        },
    })),
    limpiarPrestamos: () => set({ prestamosPorUsuario: {} }),
    /*
     * Los préstamos se cachean bajo dos llaves por uid (incluirInactivos true/false,
     * ver obtenerTodosPrestamos) porque paginaPrestamosUx e paginaIngresosUx piden
     * subconjuntos distintos. Tras cualquier mutación solo se sabe con certeza el
     * estado de la llave activa; la otra se invalida para forzar un fetch fresco
     * la próxima vez que esa página se visite, en vez de arriesgar mostrar datos viejos.
     */
    invalidarOtraCachePrestamos: (uid, incluirInactivos) => set((state) => {
        const copia = { ...state.prestamosPorUsuario };
        delete copia[`${uid}_${!incluirInactivos}`];
        return { prestamosPorUsuario: copia };
    }),

    despensaPorUsuario: {},
    setDespensaUsuario: (uid, data) => set((state) => ({
        despensaPorUsuario: {
            ...state.despensaPorUsuario,
            [uid]: data,
        },
    })),
    actualizarInventarioDespensa: (uid, inventario) => set((state) => ({
        despensaPorUsuario: {
            ...state.despensaPorUsuario,
            [uid]: {
                ...(state.despensaPorUsuario[uid] || {}),
                inventario,
            },
        },
    })),
    limpiarDespensa: (uid) => set((state) => {
        const copia = { ...state.despensaPorUsuario };
        delete copia[uid];
        return { despensaPorUsuario: copia };
    }),

    // ── Acción: cargar datos iniciales desde Firestore ──
    cargarDatos: async (uid) => {
        set({ preferenciasCargadas: false });
        const [instituciones, cuentas, preferencias] = await Promise.all([
            obtenerInstituciones(uid),
            obtenerCuentas(uid),
            obtenerPreferencias(uid),
        ]);
        const cuentasOrdenadas = [...cuentas].sort((a, b) => b.saldoALaFecha - a.saldoALaFecha);
        set({ instituciones, cuentas: cuentasOrdenadas, preferencias, preferenciasCargadas: true });

        get().precargarAhorros(uid);
        const correo = get().usuario?.correo || get().usuario?.email || "";
        get().recargarParejaUsuario(uid, correo);
    },

    /*
     * Deja el año de ahorro vigente en `ahorrosPorAnio` para que /ahorros abra
     * al instante. Va en segundo plano: un fallo aquí solo significa que la
     * página lo leerá ella misma.
     */
    precargarAhorros: async (uid) => {
        const year = getAnioAhorro();
        const clave = `${uid}_${year}`;
        if (get().ahorrosPorAnio[clave]) return;
        try {
            const data = await precargarAhorrosAnio(uid, year);
            // Si la página ya lo cargó (y quizá lo editó) mientras tanto, lo suyo manda.
            if (data && !get().ahorrosPorAnio[clave]) get().setAhorrosAnio(uid, year, data);
        } catch (error) {
            console.warn("No se pudo precargar ahorros:", error);
        }
    },
}), {
    name: "zaldo-cache",
    version: 2,
    storage: createJSONStorage(() => localStorage, { reviver: revivirTimestamps }),
    /*
     * Solo se persiste la despensa. Es el módulo cuya lectura es más cara (un
     * documento grande) y el que menos cambia desde fuera, así que servirlo desde
     * localStorage evita la mayoría de las lecturas a Firestore.
     * El resto del estado (usuario, cuentas, movimientos) se rehidrata en cada
     * arranque desde Auth y Firestore.
     */
    partialize: (state) => ({ despensaPorUsuario: state.despensaPorUsuario }),
}));
