import { create } from "zustand";
import {
    leerPreferencias,
    PREFERENCIAS_POR_DEFECTO,
} from "../funciones/firebase/preferencias";
import {
    claveCacheAhorros,
    getAnioAhorro,
    normalizarPerfilId,
    obtenerPerfilesAhorro,
    precargarAhorrosAnio,
} from "../funciones/firebase/ahorros";
import { detenerEscuchas } from "../funciones/escuchas";
import { useVivosStore } from "./useEnVivo";

// La despensa se guardaba aquí; ahora la conserva la caché de Firestore.
try { localStorage.removeItem("zaldo-cache"); } catch { /* almacenamiento bloqueado */ }

const mismoContenido = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* Un alta llega dos veces: por la escucha y por la pantalla que la hizo. */
const sinRepetidos = (lista) => [...new Map((lista || []).map((item) => [item.id, item])).values()];

const DATOS_DE_SESION = {
    parejaActiva: null,
    invitacionesPareja: [],
    parejaCargada: false,
    parejaConError: false,
    cuentas: [],
    instituciones: [],
    movimientos: {},
    preferenciasCargadas: false,
    ahorrosPorAnio: {},
    ahorrosPerfiles: [],
    ahorrosPerfilActivo: null,
    prestamosPorUsuario: {},
    despensaPorUsuario: {},
};

export const useAppStore = create((set, get) => ({
    ...DATOS_DE_SESION,

    // ── Auth ──
    usuario: undefined,
    setUsuario: (usuario) => {
        if (!usuario) {
            detenerEscuchas();
            useVivosStore.setState({}, true);
        }
        set({ usuario, ...(usuario ? {} : DATOS_DE_SESION) });
    },

    /*
     * Perfil en vivo. El correo y el rol salen de Authentication (ver
     * obtenerPerfilAutenticado), así que el documento nunca los reemplaza.
     */
    recibirPerfil: ({ preferencias: guardadas, ...perfil }, { confirmado }) => set((state) => {
        if (!state.usuario) return state;
        const { uid, email, correo, superadmin } = state.usuario;
        const usuario = {
            ...state.usuario,
            ...perfil,
            uid,
            superadmin,
            email: email || perfil.email || "",
            correo: correo || perfil.correo || "",
        };
        const preferencias = leerPreferencias({ preferencias: guardadas });
        return {
            usuario: mismoContenido(usuario, state.usuario) ? state.usuario : usuario,
            preferencias: mismoContenido(preferencias, state.preferencias) ? state.preferencias : preferencias,
            preferenciasCargadas: state.preferenciasCargadas || confirmado,
        };
    }),

    // ── Pareja ──
    setParejaActiva: (parejaActiva) => set({ parejaActiva }),
    recibirPareja: ({ parejas, invitaciones }) => set({
        parejaActiva: parejas[0] || null,
        invitacionesPareja: invitaciones,
        parejaCargada: true,
        parejaConError: false,
    }),
    fallarPareja: () => set({ parejaCargada: true, parejaConError: true }),

    // ── Data ──
    setCuentas: (cuentas) =>
        set({ cuentas: sinRepetidos(typeof cuentas === "function" ? cuentas(get().cuentas) : cuentas) }),
    /*
     * Se respeta el orden en pantalla: al abrir va el saldo mayor primero y las
     * cuentas nuevas se agregan al final.
     */
    recibirCuentas: (remotas) => set(({ cuentas: actuales }) => {
        if (!actuales.length) return { cuentas: [...remotas].sort((a, b) => b.saldoALaFecha - a.saldoALaFecha) };
        const porId = new Map(remotas.map((cuenta) => [cuenta.id, cuenta]));
        const conservadas = actuales.filter((cuenta) => porId.has(cuenta.id)).map((cuenta) => porId.get(cuenta.id));
        return { cuentas: sinRepetidos([...conservadas, ...remotas]) };
    }),

    setInstituciones: (instituciones) =>
        set({ instituciones: sinRepetidos(typeof instituciones === "function" ? instituciones(get().instituciones) : instituciones) }),

    /* { YYYYMM: [movimientos] }, solo los meses que alguna pantalla escucha. */
    setMovimientos: (movimientos) =>
        set({ movimientos: typeof movimientos === "function" ? movimientos(get().movimientos) : movimientos }),

    cuentaSeleccionada: {},
    setCuentaSeleccionada: (cuentaSeleccionada) => set({ cuentaSeleccionada }),

    /*
     * Preferencias de captura elegidas por el usuario. Arrancan con los valores
     * por defecto para que la UI nunca lea `undefined` mientras Firestore
     * responde; `recibirPerfil` las sustituye por las guardadas.
     */
    preferencias: { ...PREFERENCIAS_POR_DEFECTO },
    setPreferencias: (cambios) => set((state) => ({
        preferencias: { ...state.preferencias, ...cambios },
    })),
    /*
     * `preferenciasCargadas` es true cuando ya trae lo guardado en Firestore. Lo
     * usan los tutoriales: con los valores por defecto parecería que nunca se vio ninguno.
     */

    // ── Cache por módulo ──
    setAhorrosPerfiles: (ahorrosPerfiles) => set({
        ahorrosPerfiles: typeof ahorrosPerfiles === "function"
            ? ahorrosPerfiles(get().ahorrosPerfiles)
            : ahorrosPerfiles,
    }),
    setAhorrosPerfilActivo: (perfilId) => set({
        ahorrosPerfilActivo: normalizarPerfilId(perfilId),
    }),
    setAhorrosAnio: (uid, year, data, perfilId = null) => set((state) => ({
        ahorrosPorAnio: {
            ...state.ahorrosPorAnio,
            [claveCacheAhorros(uid, year, perfilId)]: data,
        },
    })),
    limpiarAhorrosPerfil: (uid, perfilId) => set((state) => {
        const id = normalizarPerfilId(perfilId);
        if (!id) return state;
        const prefijo = `${uid}_${id}_`;
        const copia = { ...state.ahorrosPorAnio };
        Object.keys(copia).forEach((clave) => {
            if (clave.startsWith(prefijo)) delete copia[clave];
        });
        return { ahorrosPorAnio: copia };
    }),
    limpiarAhorros: () => set({
        ahorrosPorAnio: {},
        ahorrosPerfiles: [],
        ahorrosPerfilActivo: null,
    }),

    /*
     * Dos vistas del mismo dato: `_true` son los préstamos propios, incluidos los
     * archivados (Ingresos suma sus pagos), y `_false` los activos que se cobran,
     * propios o asignados por otro dueño.
     */
    recibirPrestamos: (uid, { propios, asignados }) => set((state) => ({
        prestamosPorUsuario: {
            ...state.prestamosPorUsuario,
            [`${uid}_true`]: propios,
            [`${uid}_false`]: [...propios, ...asignados].filter((prestamo) => prestamo.activo !== false),
        },
    })),

    setDespensaUsuario: (uid, { catalogo, inventario }) => set((state) => ({
        despensaPorUsuario: { ...state.despensaPorUsuario, [uid]: { catalogo, inventario } },
    })),

    /*
     * Deja el año de ahorro vigente en `ahorrosPorAnio` para que /ahorros abra
     * al instante. Va en segundo plano: un fallo aquí solo significa que la
     * página lo leerá ella misma.
     */
    precargarAhorros: async (uid) => {
        const year = getAnioAhorro();
        const clave = claveCacheAhorros(uid, year, null);
        const tareas = [];

        if (!get().ahorrosPorAnio[clave]) {
            tareas.push(
                precargarAhorrosAnio(uid, year, null)
                    .then((data) => {
                        // Si la página ya lo cargó (y quizá lo editó) mientras tanto, lo suyo manda.
                        if (data && !get().ahorrosPorAnio[clave]) get().setAhorrosAnio(uid, year, data, null);
                    })
                    .catch((error) => console.warn("No se pudo precargar ahorros:", error)),
            );
        }

        tareas.push(
            obtenerPerfilesAhorro(uid)
                .then((perfiles) => {
                    if (perfiles.length && get().ahorrosPerfiles.length === 0) {
                        get().setAhorrosPerfiles(perfiles);
                    }
                })
                .catch((error) => console.warn("No se pudieron precargar perfiles de ahorros:", error)),
        );

        await Promise.all(tareas);
    },
}));
