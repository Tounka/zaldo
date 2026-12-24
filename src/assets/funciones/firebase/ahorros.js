import {
    collection,
    deleteDoc,
    doc,
    getDoc,
    getDocs,
    onSnapshot,
    runTransaction,
    setDoc,
    updateDoc,
    writeBatch,
    Timestamp,
} from "firebase/firestore";
import { db } from "./dbFirebase";
import { cargarSobrante, CATEGORIA_RETIRO, desglosePorCuenta, nombresDeCuentas, rendimientoTipicoPorCuenta, saldosDeCuentas } from "../ahorrosRendimientos";
import {
    toFechaKey,
    esCuentaActiva,
    puedeCerrarCuenta,
    eliminarCuentaLocal,
    cerrarCuentaLocal,
    reabrirCuentaLocal,
    eliminarFilaLocal,
    reordenarFilasLocal,
    calcularTotales,
} from "../ahorrosCuentas";
import {
    PERFIL_PRINCIPAL,
    NOMBRE_PERFIL_PRINCIPAL,
    MAX_DESCRIPCION_PERFIL,
    normalizarPerfilId,
    claveCacheAhorros,
    ordenarPerfilesAhorro,
} from "../ahorrosPerfiles";

const CATEGORIAS = ["liquido", "inversiones", "inversionesLargo", "responsabilidades"];

export const CATEGORIAS_INCREMENTO = [
    { value: "interesesGenerales", label: "Intereses generales" },
    { value: "prestamos", label: "Préstamos" },
    { value: "aumentoCapital", label: "Aumento a capital" },
    { value: "cashback", label: "Cashback" },
    { value: "rendimientos", label: "Rendimientos" },
    { value: CATEGORIA_RETIRO, label: "Retiro / disminución de capital" },
    { value: "otros", label: "Otros" },
];

// El año de ahorro no es el año de calendario: corre de agosto a julio.
// El "año 2027" abarca del 01/ago/2026 al 31/jul/2027.
const MES_CORTE = 8;

export const getAnioAhorro = (fecha = new Date()) =>
    fecha.getFullYear() + (fecha.getMonth() + 1 >= MES_CORTE ? 1 : 0);

export const rangoAnioAhorro = (year) => ({
    inicio: new Date(year - 1, MES_CORTE - 1, 1),
    fin: new Date(year, MES_CORTE - 1, 1), // exclusivo
});

/*
 * La apertura se fecha el ÚLTIMO DÍA DEL MES ANTERIOR (31/jul), no el primero
 * del año nuevo (01/ago).
 *
 * Si se fecha el 01/ago choca con el snapshot del primer día del año: comparten
 * fechaKey, el snapshot de hoy reescribe la apertura y el historial se queda con
 * UNA sola fila. Sin fila previa no hay contra qué comparar y la gráfica, el
 * panel de incrementos y la tabla de aumento diario muestran que no hubo cambio.
 *
 * Fechándola el 31/jul el día 1 del año ya arranca con una referencia.
 * (day = 0 devuelve el último día del mes anterior)
 */
export const fechaCierreAnio = (year) => new Date(year, MES_CORTE - 1, 0);

// Lo que un año abre es lo que el anterior cerró: misma fecha, 31/jul.
export const fechaAperturaAnio = (year) => fechaCierreAnio(year - 1);

const fechaUltimoMovimientoHoy = () => toFechaKey(new Date());

// Un snapshot siempre debe caer dentro del año de ahorro que se está editando.
const fechaSnapshotParaAnio = (year) => {
    const hoy = new Date();
    if (!year || getAnioAhorro(hoy) === year) return hoy;
    const { inicio } = rangoAnioAhorro(year);
    if (hoy < inicio) return inicio;   // año futuro: primer día del periodo
    return fechaCierreAnio(year);      // año cerrado: último día del periodo
};

const crearCuentaVacia = (nombre) => ({
    id: crypto.randomUUID(),
    nombre,
    monto: 0,
});

const crearCuentasVacias = () =>
    CATEGORIAS.reduce((acc, cat) => ({ ...acc, [cat]: [] }), {});

const getPerfilesColRef = (uid) => collection(db, "ahorros", uid, "perfiles");
const getPerfilDocRef = (uid, perfilId) => doc(db, "ahorros", uid, "perfiles", perfilId);

const getAniosColRef = (uid, perfilId = null) => {
    const id = normalizarPerfilId(perfilId);
    return id
        ? collection(db, "ahorros", uid, "perfiles", id, "años")
        : collection(db, "ahorros", uid, "años");
};

const getDocRef = (uid, year, perfilId = null) => {
    const id = normalizarPerfilId(perfilId);
    return id
        ? doc(db, "ahorros", uid, "perfiles", id, "años", String(year))
        : doc(db, "ahorros", uid, "años", String(year));
};

/* ─────────────────  Perfiles / cuentas de ahorro  ───────────────── */

export const obtenerPerfilesAhorro = async (uid) => {
    if (!uid) return [];
    const snap = await getDocs(getPerfilesColRef(uid));
    return ordenarPerfilesAhorro(
        snap.docs.map((d) => ({ id: d.id, ...d.data() })),
    );
};

export const escucharPerfilesAhorro = (uid, alCambiar) => {
    if (!uid) return () => {};
    return onSnapshot(
        getPerfilesColRef(uid),
        (snap) => {
            const lista = ordenarPerfilesAhorro(
                snap.docs.map((d) => ({ id: d.id, ...d.data() })),
            );
            alCambiar(lista);
        },
        (error) => console.error("Error al escuchar perfiles de ahorro:", error),
    );
};

export const crearPerfilAhorro = async (uid, { nombre, descripcion = "" } = {}) => {
    const nombreLimpio = String(nombre || "").trim();
    if (!uid || !nombreLimpio) {
        throw new Error("El nombre de la cuenta de ahorro es obligatorio.");
    }
    const descripcionLimpia = String(descripcion || "").trim().slice(0, MAX_DESCRIPCION_PERFIL);
    const ref = doc(getPerfilesColRef(uid));
    const ahora = Timestamp.now();
    const datos = {
        nombre: nombreLimpio,
        descripcion: descripcionLimpia,
        fechaCreacion: ahora,
        fechaModificacion: ahora,
    };
    await setDoc(ref, datos);
    return { id: ref.id, ...datos };
};

export const actualizarPerfilAhorro = async (uid, perfilId, { nombre, descripcion = "" } = {}) => {
    const id = normalizarPerfilId(perfilId);
    const nombreLimpio = String(nombre || "").trim();
    if (!uid || !id || !nombreLimpio) {
        throw new Error("Datos inválidos para actualizar la cuenta de ahorro.");
    }
    const descripcionLimpia = String(descripcion || "").trim().slice(0, MAX_DESCRIPCION_PERFIL);
    const ahora = Timestamp.now();
    await updateDoc(getPerfilDocRef(uid, id), {
        nombre: nombreLimpio,
        descripcion: descripcionLimpia,
        fechaModificacion: ahora,
    });
    return { id, nombre: nombreLimpio, descripcion: descripcionLimpia, fechaModificacion: ahora };
};

export const eliminarPerfilAhorro = async (uid, perfilId) => {
    const id = normalizarPerfilId(perfilId);
    if (!uid || !id) {
        throw new Error("No se puede eliminar la cuenta principal.");
    }

    const snapAnios = await getDocs(getAniosColRef(uid, id));
    const docs = snapAnios.docs;
    const BATCH_LIMIT = 400;
    for (let i = 0; i < docs.length; i += BATCH_LIMIT) {
        const batch = writeBatch(db);
        docs.slice(i, i + BATCH_LIMIT).forEach((d) => batch.delete(d.ref));
        await batch.commit();
    }

    await deleteDoc(getPerfilDocRef(uid, id));
};

export const obtenerAhorrosAnio = async (uid, year, perfilId = null) => {
    const ref = getDocRef(uid, year, perfilId);
    try {
        const snap = await getDoc(ref);
        if (snap.exists()) {
            return { id: snap.id, ...snap.data() };
        }
        return null;
    } catch (error) {
        console.error(`Error al obtener ahorros del año ${year}:`, error);
        // CRÍTICO: Re-lanzar el error para que fallos de red, permisos o sesión
        // NO se confundan con "el documento no existe".
        throw error;
    }
};

/**
 * Escucha todos los años de ahorro del usuario (o de un perfil específico),
 * ordenados del más antiguo al más reciente. Es solo lectura: a diferencia de
 * `obtenerOAInicializarAnio` no normaliza ni crea documentos, porque la vista
 * anual solo los grafica.
 */
export const escucharTodosLosAniosAhorro = (uid, perfilId, alCambiar, alError) => onSnapshot(
    getAniosColRef(uid, perfilId),
    (snap) => alCambiar(
        snap.docs
            .map((d) => ({ id: d.id, year: Number(d.id), ...d.data() }))
            .filter((d) => Number.isFinite(d.year))
            .sort((a, b) => a.year - b.year),
    ),
    alError,
);

// Corte anual: el año nuevo arranca con las cuentas de cierre del anterior
// y un snapshot de apertura fechado el día del corte, para que "Cantidad
// Inicial", el % de aumento y el ritmo diario tengan una base real.
export const inicializarAnio = async (uid, year, anteriorEnCache = null, perfilId = null) => {
    const ref = getDocRef(uid, year, perfilId);

    // PROTECCIÓN CRÍTICA DE DATOS:
    // Verificar si el documento ya existe en Firestore antes de hacer cualquier escritura.
    // Si ya existe, JAMÁS se sobreescribe con una plantilla vacía.
    try {
        const snap = await getDoc(ref);
        if (snap.exists()) {
            console.warn(`El año ${year} ya existe en Firestore para ${uid}. No se sobreescribirá.`);
            return { id: snap.id, ...snap.data() };
        }
    } catch (error) {
        console.error(`Error verificando existencia previa del año ${year}:`, error);
        throw error;
    }

    // Si la página ya tiene el año anterior en memoria no se vuelve a leer.
    let anterior = anteriorEnCache;
    if (!anterior) {
        try {
            anterior = await obtenerAhorrosAnio(uid, year - 1, perfilId);
        } catch {
            anterior = null;
        }
    }

    const cuentas = crearCuentasVacias();
    let historial = [];
    let fechaInicio = null;

    if (anterior?.cuentas) {
        CATEGORIAS.forEach((cat) => {
            cuentas[cat] = (anterior.cuentas[cat] || [])
                .filter(esCuentaActiva)
                .map((c) => ({
                    ...c,
                    monto: Number(c.monto || 0),
                }));
        });

        const apertura = fechaAperturaAnio(year);
        fechaInicio = Timestamp.fromDate(apertura);
        historial = [{
            fechaKey: toFechaKey(apertura),
            fecha: fechaInicio,
            nota: "Apertura (corte anual)",
            ...calcularTotales(cuentas),
            // Punto de partida de cada cuenta para repartir el primer cambio del año.
            saldos: saldosDeCuentas(cuentas),
        }];
    }

    const data = {
        year,
        cuentas,
        historial,
        kpis: {
            metaAnual: 0,
            fechaInicio,
            /*
             * La línea base del año es el cierre del año anterior, y se guarda
             * APARTE de `historial` porque ese snapshot es mutable: al editar
             * cuentas el mismo día en que arranca el año se reescribía y movía
             * la "Cantidad Inicial".
             *
             * Si NO hay año anterior queda en null, no en 0. Son cosas distintas:
             * null = "todavía no se sabe", y deja que la fije el primer registro
             * que importes. Un 0 se congelaría y haría que todo tu capital
             * contara como ahorro del año.
             */
            capitalInicial: anterior?.cuentas ? calcularTotales(cuentas).capitalTotal : null,
        },
        fechaCreacion: Timestamp.now(),
        fechaModificacion: Timestamp.now(),
    };
    try {
        await setDoc(ref, data, { merge: true });
        return data;
    } catch (error) {
        console.error("Error al inicializar año:", error);
        throw error;
    }
};

/**
 * ¿Este documento ya tiene definida su línea base?
 * `null`/`undefined` significan "sin definir"; un 0 explícito sí cuenta.
 */
export const tieneLineaBase = (data) => data?.kpis?.capitalInicial !== undefined
    && data?.kpis?.capitalInicial !== null;

/*
 * Orden de prioridad para la línea base de un año:
 *
 *   1. El cierre del año anterior, si ese año existe. Es la definición correcta:
 *      lo que un año arranca es lo que el anterior terminó.
 *   2. El registro más antiguo del propio historial, para el primer año que
 *      registras (no hay año anterior de dónde heredar).
 *
 * Una vez fijada NO se recalcula, para que ninguna edición la mueva.
 */
const asegurarLineaBase = async (uid, data, year, anteriorEnCache = null, perfilId = null) => {
    if (!data || tieneLineaBase(data)) return data;

    // 1) Heredar del cierre del año anterior
    const anterior = anteriorEnCache ?? await obtenerAhorrosAnio(uid, year - 1, perfilId);
    if (anterior?.cuentas) {
        return {
            ...data,
            kpis: {
                ...(data.kpis || {}),
                capitalInicial: calcularTotales(anterior.cuentas).capitalTotal,
                fechaInicio: data.kpis?.fechaInicio || Timestamp.fromDate(fechaAperturaAnio(year)),
            },
        };
    }

    // 2) Sin año anterior: el registro más antiguo es el punto de partida
    const primero = (data.historial || [])[0];
    if (!primero) return data;

    return {
        ...data,
        kpis: {
            ...(data.kpis || {}),
            capitalInicial: Number(primero.capitalTotal || 0),
            fechaInicio: data.kpis?.fechaInicio || primero.fecha,
        },
    };
};

/*
 * Repara los documentos creados cuando la apertura se fechaba el 01/ago.
 * En esos, la apertura y el snapshot del primer día comparten fechaKey, así que
 * la apertura quedó sobrescrita con los montos de hoy y el historial tiene una
 * sola fila.
 *
 * No se inventa el desglose por categoría de la apertura (se perdió al
 * sobrescribirse): se le quita la nota a esa fila —pasa a ser el snapshot normal
 * del día— y se retrasa `kpis.fechaInicio` al 31/jul. La línea base sobrevivió
 * intacta en `kpis.capitalInicial`, y con esa fecha la gráfica ya puede
 * anteponerla como punto de partida.
 */
const NOTA_APERTURA = "Apertura (corte anual)";

export const repararAperturaColisionada = (data, year) => {
    if (!data || !tieneLineaBase(data)) return data;

    const fechaKeyCorrecta = toFechaKey(fechaAperturaAnio(year));
    const historial = data.historial || [];
    const idx = historial.findIndex((h) => h.nota === NOTA_APERTURA);

    // Sin apertura, o ya fechada bien: nada que hacer.
    if (idx < 0 || historial[idx].fechaKey === fechaKeyCorrecta) return data;

    return {
        ...data,
        historial: historial.map((h, i) => (i === idx ? { ...h, nota: "" } : h)),
        kpis: {
            ...(data.kpis || {}),
            fechaInicio: Timestamp.fromDate(fechaAperturaAnio(year)),
        },
    };
};

const normalizarExistente = async (uid, year, existente, anteriorEnCache, perfilId = null) => {
    const conBase = await asegurarLineaBase(uid, existente, year, anteriorEnCache, perfilId);
    const reparado = repararAperturaColisionada(conBase, year);

    if (reparado !== existente) {
        const marca = await guardarDocumentoCompleto(uid, year, reparado, { perfilId });
        // La marca nueva viaja con el documento: si no, el siguiente guardado
        // de la página se tomaría como un conflicto contra sí mismo.
        if (marca) return { ...reparado, fechaModificacion: marca };
    }
    return reparado;
};

// Precargas lanzadas al iniciar sesión, por claveCacheAhorros. Si la página
// llega mientras una sigue en vuelo, espera esa en vez de leer otra vez.
const precargasEnCurso = new Map();

/**
 * Lee el año al iniciar sesión para que /ahorros abra sin esperar a Firestore.
 * A diferencia de `obtenerOAInicializarAnio`, NUNCA crea el documento: una
 * cuenta que no usa Ahorros no debe quedarse con un año vacío por entrar a la
 * app. Devuelve null si no existe.
 */
export const precargarAhorrosAnio = (uid, year, perfilId = null) => {
    const clave = claveCacheAhorros(uid, year, perfilId);
    if (precargasEnCurso.has(clave)) return precargasEnCurso.get(clave);

    const promesa = obtenerAhorrosAnio(uid, year, perfilId)
        .then((existente) => (existente ? normalizarExistente(uid, year, existente, null, perfilId) : null))
        .finally(() => precargasEnCurso.delete(clave));

    precargasEnCurso.set(clave, promesa);
    return promesa;
};

/**
 * `crear: false` devuelve null si el año no existe en vez de crearlo. La página
 * solo crea el año en curso: abrir un año futuro en el selector lo dejaba
 * guardado con una copia de las cuentas de ese momento (así nació un 2028
 * fantasma), y un año pasado vacío no tiene nada que heredar.
 */
export const obtenerOAInicializarAnio = async (uid, year, opciones = {}) => {
    const { anteriorEnCache = null, crear = true, perfilId = null } = opciones;

    const enCurso = precargasEnCurso.get(claveCacheAhorros(uid, year, perfilId));
    if (enCurso) {
        const precargado = await enCurso.catch(() => null);
        if (precargado) return precargado;
    }

    let existente = null;
    try {
        existente = await obtenerAhorrosAnio(uid, year, perfilId);
    } catch (error) {
        console.error(`Error al consultar ahorros del año ${year}. Se cancela inicialización para proteger los datos:`, error);
        throw error;
    }

    if (!existente) {
        return crear ? await inicializarAnio(uid, year, anteriorEnCache, perfilId) : null;
    }

    return normalizarExistente(uid, year, existente, anteriorEnCache, perfilId);
};

export const CONFLICTO_AHORROS = "ahorros/conflicto";

const mismaMarca = (a, b) => {
    if (!a && !b) return true;
    if (!a || !b) return false;
    return a.seconds === b.seconds && (a.nanoseconds ?? 0) === (b.nanoseconds ?? 0);
};

/**
 * Guarda cuentas, historial y kpis. Devuelve la nueva `fechaModificacion` (o
 * false si falla).
 *
 * El guardado reescribe el historial COMPLETO, así que una pestaña o un celular
 * con datos viejos podía borrar lo que otro dispositivo (o una migración) había
 * escrito. Con `validarConcurrencia` se compara la `fechaModificacion` que trae
 * `data` con la del servidor dentro de una transacción; si no coinciden no se
 * escribe y se lanza un error con code `CONFLICTO_AHORROS`.
 */
export const guardarDocumentoCompleto = async (uid, year, data, opciones = {}) => {
    const { validarConcurrencia = false, perfilId = null } = opciones;
    if (!uid || !year || !data || !data.cuentas) {
        console.warn("Intento de guardar documento de ahorros inválido o vacío. Abortando guardado.");
        return false;
    }
    const ref = getDocRef(uid, year, perfilId);
    const marca = Timestamp.now();
    const cambios = {
        cuentas: data.cuentas,
        historial: data.historial || [],
        kpis: data.kpis || {},
        fechaModificacion: marca,
    };

    if (validarConcurrencia) {
        await runTransaction(db, async (tx) => {
            const snap = await tx.get(ref);
            if (snap.exists() && !mismaMarca(snap.data().fechaModificacion, data.fechaModificacion)) {
                const error = new Error(`El año ${year} cambió en otro dispositivo.`);
                error.code = CONFLICTO_AHORROS;
                throw error;
            }
            tx.update(ref, cambios);
        });
        return marca;
    }

    try {
        await updateDoc(ref, cambios);
        return marca;
    } catch (error) {
        console.error("Error al guardar:", error);
        return false;
    }
};

const igualJSON = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/*
 * Fusión de tres vías por elemento: lo que solo cambió de un lado se toma de
 * ese lado; si cambió en los dos, gana lo local (es lo que la persona acaba de
 * hacer). Lo borrado de un lado se borra si el otro no lo tocó.
 */
const fusionarLista = (base = [], local = [], remoto = [], clave) => {
    if (igualJSON(local, base)) return remoto;
    if (igualJSON(remoto, base)) return local;
    const porClave = (lista) => new Map(lista.map((item) => [item?.[clave], item]));
    const enBase = porClave(base);
    const enRemoto = porClave(remoto);
    const resultado = [];
    local.forEach((item) => {
        const k = item?.[clave];
        const original = enBase.get(k);
        if (!original) return resultado.push(item);
        const delOtro = enRemoto.get(k);
        if (!delOtro) {
            if (!igualJSON(item, original)) resultado.push(item);
            return undefined;
        }
        return resultado.push(igualJSON(item, original) ? delOtro : item);
    });
    const yaIncluidas = new Set(resultado.map((item) => item?.[clave]));
    remoto.forEach((item) => {
        if (!enBase.has(item?.[clave]) && !yaIncluidas.has(item?.[clave])) resultado.push(item);
    });
    return resultado;
};

const fusionarObjeto = (base = {}, local = {}, remoto = {}) => {
    const claves = new Set([...Object.keys(base || {}), ...Object.keys(local || {}), ...Object.keys(remoto || {})]);
    const resultado = {};
    claves.forEach((k) => {
        const valor = igualJSON(local?.[k], base?.[k]) ? remoto?.[k] : local?.[k];
        if (valor !== undefined) resultado[k] = valor;
    });
    return resultado;
};

/**
 * Combina los cambios de esta pantalla (`local`) con los que llegaron de otro
 * dispositivo (`remoto`), tomando como referencia la última versión que ambos
 * compartían (`base`). Sin base no hay con qué comparar: gana lo local.
 */
export const fusionarAhorros = (base, local, remoto) => {
    if (!remoto) return local;
    if (!local) return remoto;
    if (!base) return local;

    const categorias = new Set([
        ...Object.keys(base.cuentas || {}),
        ...Object.keys(local.cuentas || {}),
        ...Object.keys(remoto.cuentas || {}),
    ]);
    const cuentas = {};
    categorias.forEach((cat) => {
        cuentas[cat] = fusionarLista(base.cuentas?.[cat], local.cuentas?.[cat], remoto.cuentas?.[cat], "id");
    });

    const historial = fusionarLista(base.historial, local.historial, remoto.historial, "fechaKey")
        .sort((a, b) => String(a.fechaKey).localeCompare(String(b.fechaKey)));

    const fusionado = {
        ...remoto,
        ...local,
        cuentas,
        historial,
        kpis: fusionarObjeto(base.kpis, local.kpis, remoto.kpis),
        fechaModificacion: remoto.fechaModificacion,
    };

    // Si entraron saldos del otro lado, el snapshot de hoy se recalcula con los totales combinados.
    return igualJSON(cuentas, local.cuentas) ? fusionado : agregarSnapshotHistorial(fusionado, local);
};

/**
 * Guarda sin perder lo que otro dispositivo escribió mientras tanto. Si la
 * `fechaModificacion` del servidor ya no es `marca`, se fusiona con
 * `fusionarAhorros(base, data, servidor)` dentro de la misma transacción.
 * @returns {{ marca, escrito, fusiono }}
 */
export const guardarAhorrosSincronizado = async (uid, year, data, { base = null, marca = null, perfilId = null } = {}) => {
    if (!uid || !year || !data?.cuentas) return null;
    const ref = getDocRef(uid, year, perfilId);
    const nuevaMarca = Timestamp.now();
    let escrito = data;
    let fusiono = false;

    await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        escrito = data;
        fusiono = false;
        if (snap.exists() && !mismaMarca(snap.data().fechaModificacion, marca)) {
            escrito = fusionarAhorros(base, data, { id: snap.id, year: Number(year), ...snap.data() });
            fusiono = true;
        }
        const cambios = {
            cuentas: escrito.cuentas,
            historial: escrito.historial || [],
            kpis: escrito.kpis || {},
            fechaModificacion: nuevaMarca,
        };
        if (snap.exists()) tx.update(ref, cambios);
        else tx.set(ref, { ...cambios, year: Number(year) });
    });

    return { marca: nuevaMarca, escrito: { ...escrito, fechaModificacion: nuevaMarca }, fusiono };
};

/** Escucha el año en vivo. Ignora los ecos locales que aún no llegan al servidor. */
export const escucharAhorrosAnio = (uid, year, alCambiar, perfilId = null) => {
    if (!uid || !year) return () => {};
    return onSnapshot(
        getDocRef(uid, year, perfilId),
        (snap) => {
            if (!snap.exists() || snap.metadata.hasPendingWrites) return;
            alCambiar({ id: snap.id, ...snap.data() }, { desdeCache: snap.metadata.fromCache });
        },
        (error) => console.error(`Error al escuchar ahorros ${year}:`, error),
    );
};

export const actualizarCapitalInicialLocal = (data, capitalInicial) => ({
    ...data,
    kpis: { ...(data.kpis || {}), capitalInicial: Number(capitalInicial) || 0 },
});

/*
 * Cambia la meta del año y deja constancia en `kpis.historialMeta`, para que
 * se pueda ver cómo se fue ajustando. Cada entrada guarda la meta nueva, la
 * anterior y cuándo cambió. Si el monto no cambió no se registra nada (el
 * input guarda tanto con Enter como al perder el foco).
 */
export const actualizarMetaAnualLocal = (data, meta) => {
    const kpis = data.kpis || {};
    const nueva = Number(meta) || 0;
    const anterior = Number(kpis.metaAnual || 0);
    if (nueva === anterior) return data;
    return {
        ...data,
        kpis: {
            ...kpis,
            metaAnual: nueva,
            historialMeta: [
                ...(kpis.historialMeta || []),
                { meta: nueva, anterior, fecha: Timestamp.now() },
            ],
        },
    };
};

export const agregarCuentaLocal = (data, categoria, nombre) => {
    const nuevaCuenta = crearCuentaVacia(nombre);
    return {
        ...data,
        cuentas: {
            ...data.cuentas,
            [categoria]: [...(data.cuentas[categoria] || []), nuevaCuenta],
        },
    };
};

export const actualizarNotaCuentaLocal = (data, categoria, cuentaId, nota) => {
    const arr = (data.cuentas[categoria] || []).map((c) =>
        c.id === cuentaId ? { ...c, nota: String(nota || "") } : c
    );
    return {
        ...data,
        cuentas: {
            ...data.cuentas,
            [categoria]: arr,
        },
    };
};

/*
 * Datos de contexto de una cuenta (no tocan montos ni el historial):
 * descripción y rendimiento anual estimado (%). Los lee el asistente para
 * comparar lo esperado contra lo que la cuenta realmente rinde.
 */
export const actualizarDetalleCuentaLocal = (data, categoria, cuentaId, detalle = {}) => {
    const estimado = Number(detalle.rendimientoEstimado);
    const arr = (data.cuentas[categoria] || []).map((c) => (
        c.id === cuentaId
            ? {
                ...c,
                descripcion: String(detalle.descripcion || "").trim(),
                rendimientoEstimado: detalle.rendimientoEstimado === "" || !Number.isFinite(estimado) ? null : estimado,
            }
            : c
    ));
    return { ...data, cuentas: { ...data.cuentas, [categoria]: arr } };
};

export const actualizarMontoLocal = (data, categoria, cuentaId, nuevoMonto) => {
    const montoParseado = Number(nuevoMonto);
    const monto = Number.isFinite(montoParseado) ? montoParseado : 0;
    const arr = (data.cuentas[categoria] || []).map((c) => {
        if (c.id !== cuentaId) return c;
        // Solo un cambio financiero actualiza la fecha. Renombrar, reordenar o
        // guardar el documento no deben hacer parecer que la cuenta se movió.
        if (Number(c.monto || 0) === monto) return c;
        return { ...c, monto, fechaUltimoMovimiento: fechaUltimoMovimientoHoy() };
    });
    return {
        ...data,
        cuentas: {
            ...data.cuentas,
            [categoria]: arr,
        },
    };
};

/*
 * Pasa `monto` de una cuenta a otra. En responsabilidades el monto es deuda:
 * recibir dinero la baja y sacar dinero la sube.
 */
export const traspasarLocal = (data, { origen, destino, monto }) => {
    const valor = Number(monto) || 0;
    const mover = (actual, { categoria, id }, signo) => {
        const cuenta = (actual.cuentas[categoria] || []).find((c) => c.id === id);
        if (!cuenta) return actual;
        const direccion = categoria === "responsabilidades" ? -signo : signo;
        const nuevo = Math.round((Number(cuenta.monto || 0) + direccion * valor) * 100) / 100;
        return actualizarMontoLocal(actual, categoria, id, nuevo);
    };
    return mover(mover(data, origen, -1), destino, 1);
};

export const actualizarNombreLocal = (data, categoria, cuentaId, nuevoNombre) => {
    const arr = (data.cuentas[categoria] || []).map((c) =>
        c.id === cuentaId ? { ...c, nombre: nuevoNombre } : c
    );
    return {
        ...data,
        cuentas: {
            ...data.cuentas,
            [categoria]: arr,
        },
    };
};

const TOLERANCIA_INCREMENTO = 0.01;

// Una baja sin desglose es un retiro, no rendimiento negativo.
const crearIncrementoGenerico = (diferencia) => [{
    categoria: diferencia < 0 ? CATEGORIA_RETIRO : "interesesGenerales",
    monto: diferencia,
    nota: "",
}];

/*
 * Un snapshot puede cambiar varias veces durante el mismo dÃ­a. El desglose
 * pertenece al cambio acumulado del dÃ­a, no al primer cambio que lo originÃ³.
 *
 * Si ya existe un desglose, el sobrante se carga a la Ãºltima parte. AsÃ­, por
 * ejemplo, 21 de cashback pasa a 30 de cashback cuando el total del dÃ­a sube
 * de 21 a 30. La persona puede abrir despuÃ©s el modal y separar ese monto si
 * realmente corresponde a otro origen. Si el ajuste volvería negativo un
 * rendimiento (corregir una lectura a la baja), el resto entra como retiro.
 */
export const ajustarIncrementosAlCambio = (incrementos, diferencia) => {
    const diferenciaNumerica = Number(diferencia) || 0;
    if (Math.abs(diferenciaNumerica) <= TOLERANCIA_INCREMENTO) return [];

    const partes = Array.isArray(incrementos)
        ? incrementos.map((item) => ({
            ...(item || {}),
            categoria: item?.categoria || "interesesGenerales",
            monto: Number(item?.monto) || 0,
            nota: item?.nota || "",
        }))
        : [];

    if (partes.length === 0) return crearIncrementoGenerico(diferenciaNumerica);

    const sumaPartes = partes.reduce((suma, item) => suma + item.monto, 0);
    return cargarSobrante(partes, diferenciaNumerica - sumaPartes);
};

/**
 * @param dataPrevia el estado ANTES de la edición. Solo hace falta la primera
 * vez que se usa el reparto por cuenta: los snapshots viejos no guardaban
 * saldos, y los montos previos a la edición son justo el cierre del último.
 * @param traspaso { origen, destino, monto } (ids de cuenta) si esta edición
 * es un traspaso: se suma a los del día para que no cuente como rendimiento.
 */
export const agregarSnapshotHistorial = (data, dataPrevia = null, { traspaso = null } = {}) => {
    const totales = calcularTotales(data.cuentas);
    // El año sale del propio documento, no de la fecha de hoy: editar un año
    // pasado o futuro no debe estampar un snapshot fuera de su periodo.
    const anio = Number(data.year ?? data.id) || null;
    const fecha = fechaSnapshotParaAnio(anio);
    const fechaKey = toFechaKey(fecha);

    const historial = [...(data.historial || [])];
    const idx = historial.findIndex((h) => h.fechaKey === fechaKey);
    const anterior = historial
        .filter((h) => String(h.fechaKey) < fechaKey)
        .sort((a, b) => String(a.fechaKey).localeCompare(String(b.fechaKey)))
        .at(-1);
    const capitalAnterior = anterior?.capitalTotal ?? data.kpis?.capitalInicial;
    const diferencia = capitalAnterior === undefined || capitalAnterior === null
        ? 0
        : Number(totales.capitalTotal) - Number(capitalAnterior);

    /*
     * Saldos de cada cuenta al cierre del día anterior. Si ese snapshot es de
     * antes de guardar saldos y hoy aún no hay snapshot, los montos previos a
     * la edición son ese cierre: se usan y se le guardan al anterior.
     */
    const saldos = saldosDeCuentas(data.cuentas);
    let saldosInicio = anterior?.saldos || null;
    if (!saldosInicio && idx < 0 && dataPrevia?.cuentas) {
        saldosInicio = saldosDeCuentas(dataPrevia.cuentas);
        if (anterior) {
            const idxAnterior = historial.indexOf(anterior);
            historial[idxAnterior] = { ...anterior, saldos: saldosInicio };
        }
    }
    // Un snapshot de hoy creado antes de este cambio no tiene saldos: sus partes
    // son las genéricas de siempre y se ajustan como antes.
    const repartirPorCuenta = saldosInicio && (idx < 0 || historial[idx].saldos);
    const traspasos = [...((idx >= 0 && historial[idx].traspasos) || []), ...(traspaso ? [traspaso] : [])];
    const incrementosAjustados = repartirPorCuenta && Math.abs(diferencia) > TOLERANCIA_INCREMENTO
        ? desglosePorCuenta({
            existentes: idx >= 0 ? historial[idx].incrementos : [],
            saldosInicio,
            saldosFin: saldos,
            neto: diferencia,
            nombres: nombresDeCuentas(data.cuentas),
            tipicos: rendimientoTipicoPorCuenta(historial, fechaKey),
            traspasos,
        })
        : ajustarIncrementosAlCambio(idx >= 0 ? historial[idx].incrementos : [], diferencia);

    /*
     * El snapshot del día sí se reescribe: refleja el valor de cierre de ese día.
     * La "Cantidad Inicial" NO sale de aquí, sale de `kpis.capitalInicial`, que
     * se fija al crear o importar el año y ninguna edición toca. Así, editar el
     * mismo día en que arrancó el año actualiza el valor actual sin mover la
     * línea base.
     */
    if (idx >= 0) {
        // El snapshot vuelve a leer las cuentas: una corrección previa del día ya no aplica.
        // eslint-disable-next-line no-unused-vars
        const { capitalCapturado, ...filaDelDia } = historial[idx];
        historial[idx] = {
            ...filaDelDia,
            ...totales,
            incrementos: incrementosAjustados,
            ...(repartirPorCuenta ? { saldos } : {}),
            ...(traspasos.length ? { traspasos } : {}),
        };
    } else {
        historial.push({
            fechaKey,
            fecha: Timestamp.fromDate(fecha),
            nota: "",
            incrementos: incrementosAjustados,
            ...totales,
            saldos,
            ...(traspasos.length ? { traspasos } : {}),
        });
    }

    historial.sort((a, b) => String(a.fechaKey).localeCompare(String(b.fechaKey)));

    return { ...data, historial };
};

export const actualizarNotaHistorial = (data, fechaKey, nota) => {
    const historial = (data.historial || []).map((h) =>
        h.fechaKey === fechaKey ? { ...h, nota } : h
    );
    return { ...data, historial };
};

export const actualizarIncrementosHistorial = (data, fechaKey, incrementos) => {
    const historial = (data.historial || []).map((h) => (
        h.fechaKey === fechaKey ? { ...h, incrementos } : h
    ));
    return { ...data, historial };
};

/*
 * Conciliación de un día ya cerrado. Si una lectura quedó mal (se capturaron
 * 2,000 de más el día 24 y se arregló el 25), el error aparece como +2,000 un
 * día y -2,000 el siguiente. Corregir el capital de ese día arregla las dos
 * diferencias a la vez.
 *
 * Se guarda el valor capturado en `capitalCapturado` para mostrar que la
 * lectura se ajustó y poder restaurarla. Solo cambia `capitalTotal`: los rubros
 * (líquido, inversiones...) se quedan como se capturaron, porque no se sabe en
 * cuál estuvo el error.
 */
export const corregirLecturaHistorial = (data, fechaKey, capitalCorregido) => {
    const valor = Math.round(Number(capitalCorregido) * 100) / 100;
    if (!Number.isFinite(valor)) return data;

    const historial = [...(data.historial || [])];
    const idx = historial.findIndex((h) => h.fechaKey === fechaKey);
    if (idx < 0) return data;

    const { capitalCapturado: capturadoPrevio, ...fila } = historial[idx];
    const capitalCapturado = capturadoPrevio ?? fila.capitalTotal;
    historial[idx] = Math.abs(valor - Number(capitalCapturado)) <= TOLERANCIA_INCREMENTO
        ? { ...fila, capitalTotal: Number(capitalCapturado) }
        : { ...fila, capitalTotal: valor, capitalCapturado };

    // Cambian la diferencia de ese día y la del siguiente; su desglose se ajusta igual
    // que cuando cambia un snapshot.
    [idx, idx + 1].forEach((i) => {
        if (!historial[i]) return;
        const previo = i > 0 ? historial[i - 1].capitalTotal : data.kpis?.capitalInicial;
        if (previo === undefined || previo === null) return;
        historial[i] = {
            ...historial[i],
            incrementos: ajustarIncrementosAlCambio(
                historial[i].incrementos,
                Number(historial[i].capitalTotal) - Number(previo)
            ),
        };
    });

    return { ...data, historial };
};

/* ─────────────────  Saldos desde Cuentas  ───────────────── */

/*
 * Ahorros es un registro aparte de las cuentas de Zaldo. Esto deja traer los
 * saldos actuales a sus filas, pero solo como propuesta: el modal enseña cada
 * cambio y únicamente se aplican los que el usuario marca.
 *
 * Cada fila recuerda su cuenta de origen en `cuentaZaldoId`; si aún no tiene,
 * se sugiere la cuenta con el mismo nombre.
 */

/* Responsabilidades se restan en el capital, así que van en positivo. */
export const montoDesdeCuentaZaldo = (categoria, cuentaZaldo) => {
    const saldo = Number(cuentaZaldo?.saldoALaFecha || 0) + Number(cuentaZaldo?.saldoALaFechaMSI || 0);
    return Math.round((categoria === "responsabilidades" ? Math.abs(saldo) : saldo) * 100) / 100;
};

/** Filas de ahorros con la cuenta de Zaldo sugerida. No escribe nada. */
export const construirPropuestaSaldos = (data, cuentasZaldo = []) => {
    const porId = new Map(cuentasZaldo.map((cuenta) => [cuenta.id, cuenta]));
    const porNombre = new Map(cuentasZaldo.map((cuenta) => [claveNombre(cuenta.nombre), cuenta]));

    return CATEGORIAS.flatMap((categoria) => (data?.cuentas?.[categoria] || [])
        .filter((cuenta) => esCuentaActiva(cuenta) && String(cuenta.nombre || "").trim())
        .map((cuenta) => {
            const sugerida = porId.get(cuenta.cuentaZaldoId) || porNombre.get(claveNombre(cuenta.nombre)) || null;
            return {
                categoria,
                cuentaId: cuenta.id,
                nombre: cuenta.nombre,
                montoActual: Number(cuenta.monto || 0),
                cuentaZaldoId: sugerida?.id || "",
                vinculada: Boolean(cuenta.cuentaZaldoId && porId.has(cuenta.cuentaZaldoId)),
            };
        }));
};

/**
 * @param cambios [{ categoria, cuentaId, cuentaZaldoId, monto }] ya confirmados.
 * Actualiza el monto (con su fecha de movimiento) y guarda el vínculo.
 */
export const aplicarSaldosDeCuentas = (data, cambios = []) => cambios.reduce((acumulado, cambio) => {
    const conMonto = actualizarMontoLocal(acumulado, cambio.categoria, cambio.cuentaId, cambio.monto);
    return {
        ...conMonto,
        cuentas: {
            ...conMonto.cuentas,
            [cambio.categoria]: (conMonto.cuentas[cambio.categoria] || []).map((cuenta) => (
                cuenta.id === cambio.cuentaId ? { ...cuenta, cuentaZaldoId: cambio.cuentaZaldoId } : cuenta
            )),
        },
    };
}, data);

/* ─────────────────  Conciliación entre años  ───────────────── */

/*
 * El documento de un año nuevo se crea copiando las cuentas del anterior en el
 * momento en que se abre por primera vez. Si después sigues editando el año
 * viejo, los montos quedan desfasados. Esto compara ambos y deja traer solo las
 * cantidades, sin tocar el histórico.
 */

const claveNombre = (nombre) => String(nombre || "").trim().toLowerCase();

/**
 * Compara dos años y devuelve QUÉ cambiaría, sin escribir nada.
 * El emparejamiento es por id (que se conserva al copiar el año) y, si no hay,
 * por nombre normalizado.
 */
export const construirPlanConciliacion = (dataOrigen, dataDestino) => {
    const actualizar = [];
    const agregar = [];
    const igual = [];
    const soloEnDestino = [];

    CATEGORIAS.forEach((categoria) => {
        const origen = (dataOrigen?.cuentas?.[categoria] || []).filter(esCuentaActiva);
        const listaDestino = dataDestino?.cuentas?.[categoria] || [];
        const destino = listaDestino.filter(esCuentaActiva);
        const cerradasDestino = listaDestino.filter((c) => !esCuentaActiva(c));
        const idsCerradas = new Set(cerradasDestino.map((c) => c.id));
        const nombresCerradas = new Set(cerradasDestino.map((c) => claveNombre(c.nombre)).filter(Boolean));

        const usadasDeOrigen = new Set();

        destino.forEach((cuentaDestino) => {
            const porId = origen.find((c) => c.id === cuentaDestino.id);
            const porNombre = !porId
                ? origen.find((c) => claveNombre(c.nombre) === claveNombre(cuentaDestino.nombre)
                    && !usadasDeOrigen.has(c.id))
                : null;
            const equivalente = porId || porNombre;

            if (!equivalente) {
                soloEnDestino.push({ categoria, nombre: cuentaDestino.nombre, monto: Number(cuentaDestino.monto || 0) });
                return;
            }

            usadasDeOrigen.add(equivalente.id);
            const montoAnterior = Number(cuentaDestino.monto || 0);
            const montoNuevo = Number(equivalente.monto || 0);
            const registro = {
                categoria,
                id: cuentaDestino.id,
                nombre: cuentaDestino.nombre,
                montoAnterior,
                montoNuevo,
            };

            if (montoAnterior === montoNuevo) igual.push(registro);
            else actualizar.push(registro);
        });

        origen.forEach((cuentaOrigen) => {
            if (usadasDeOrigen.has(cuentaOrigen.id)) return;
            if (idsCerradas.has(cuentaOrigen.id) || nombresCerradas.has(claveNombre(cuentaOrigen.nombre))) return;
            agregar.push({
                categoria,
                cuenta: { ...cuentaOrigen, monto: Number(cuentaOrigen.monto || 0) },
            });
        });
    });

    return {
        actualizar,
        agregar,
        igual,
        soloEnDestino,
        totalesOrigen: calcularTotales(dataOrigen?.cuentas || {}),
        totalesDestino: calcularTotales(dataDestino?.cuentas || {}),
    };
};

/**
 * Aplica el plan sobre el año destino. Es puro: devuelve el documento nuevo y no
 * escribe en Firestore.
 *
 * El histórico NO se toca. `actualizarApertura` es opt-in porque el snapshot de
 * "Apertura (corte anual)" se calculó con los montos viejos y, si no se
 * actualiza, contradice a las cuentas.
 */
export const aplicarPlanConciliacion = (dataDestino, plan, opciones = {}) => {
    const { incluirNuevas = true, fijarCantidadInicial = false } = opciones;

    const montosPorId = new Map();
    plan.actualizar.forEach((item) => montosPorId.set(item.id, item.montoNuevo));

    const cuentas = {};
    CATEGORIAS.forEach((categoria) => {
        const lista = dataDestino?.cuentas?.[categoria] || [];
        const base = lista.filter(esCuentaActiva).map((cuenta) => (
            montosPorId.has(cuenta.id)
                ? { ...cuenta, monto: montosPorId.get(cuenta.id) }
                : cuenta
        ));
        const cerradas = lista.filter((cuenta) => !esCuentaActiva(cuenta));

        const nuevas = incluirNuevas
            ? plan.agregar.filter((item) => item.categoria === categoria).map((item) => item.cuenta)
            : [];

        cuentas[categoria] = [...base, ...nuevas, ...cerradas];
    });

    let historial = dataDestino?.historial || [];
    let kpis = dataDestino?.kpis || {};

    /*
     * Conciliar define, por definición, la apertura del año: lo que este año
     * arranca es lo que el anterior cerró. Al fijarla se repara de paso cualquier
     * documento cuya línea base se hubiera sobrescrito antes de que existiera
     * `kpis.capitalInicial`.
     */
    if (fijarCantidadInicial) {
        const totales = calcularTotales(cuentas);
        kpis = { ...kpis, capitalInicial: totales.capitalTotal };
        historial = historial.map((snapshot) => (
            snapshot.nota === "Apertura (corte anual)"
                ? { ...snapshot, ...totales }
                : snapshot
        ));
    }

    return { ...dataDestino, cuentas, historial, kpis };
};

// Convierte las líneas pegadas ("monto <TAB> dd/mm/aaaa") en snapshots.
// Cada uno lleva el año de ahorro al que pertenece según su fecha real.
export const parsearLineasHistorial = (lineas) => (lineas || [])
    .map((linea) => {
        const partes = String(linea).split("\t");
        if (partes.length < 2) return null;

        const montoStr = partes[0].replace(/[$,]/g, "").trim();
        const monto = parseFloat(montoStr);
        if (isNaN(monto)) return null;

        const fechaStr = partes[1].trim();
        const [day, month, year] = fechaStr.split("/");
        if (!day || !month || !year) return null;

        const fechaReal = new Date(Number(year), Number(month) - 1, Number(day));
        if (isNaN(fechaReal.getTime())) return null;

        return {
            fechaKey: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
            fecha: Timestamp.fromDate(fechaReal),
            anioAhorro: getAnioAhorro(fechaReal),
            capitalTotal: monto,
            liquido: 0,
            inversiones: 0,
            inversionesLargo: 0,
            responsabilidades: 0,
        };
    })
    .filter(Boolean);

/**
 * Agrupa los registros pegados por año de ahorro.
 * Sirve para avisar antes de importar que el pegado abarca varios años, en vez
 * de meterlos todos en el año que esté seleccionado (que era el comportamiento
 * anterior y dejaba el "Cantidad Inicial" y el ritmo diario sin sentido).
 */
export const agruparHistorialPorAnio = (lineas) => {
    const porAnio = {};
    parsearLineasHistorial(lineas).forEach((registro) => {
        if (!porAnio[registro.anioAhorro]) porAnio[registro.anioAhorro] = [];
        porAnio[registro.anioAhorro].push(registro);
    });
    return porAnio;
};

const fusionarHistorial = (data, registros) => {
    const historialMap = new Map();
    (data.historial || []).forEach((h) => historialMap.set(h.fechaKey, h));
    registros.forEach((registro) => {
        // `anioAhorro` es solo para agrupar; no se persiste en el snapshot.
        const snapshot = { ...registro };
        delete snapshot.anioAhorro;
        historialMap.set(snapshot.fechaKey, snapshot);
    });

    const historial = Array.from(historialMap.values())
        .sort((a, b) => a.fechaKey.localeCompare(b.fechaKey));

    /*
     * Si el año todavía no tiene línea base, el registro más antiguo importado la
     * define. Se congela en `kpis` porque `historial[0]` es mutable: al editar
     * cuentas el mismo día se reescribe ese snapshot, y eso movía la "Cantidad
     * Inicial" en pantalla.
     *
     * Si YA la tiene no se toca: una base heredada del cierre del año anterior
     * manda sobre lo que traiga el pegado.
     */
    const primero = historial[0];
    const kpis = (primero && !tieneLineaBase(data))
        ? {
            ...(data.kpis || {}),
            capitalInicial: Number(primero.capitalTotal || 0),
            fechaInicio: primero.fecha,
        }
        : (data.kpis || {});

    return { ...data, historial, kpis };
};

/**
 * Importa en el año que se está editando SOLO los registros que le corresponden
 * por fecha. Los de otros años se ignoran aquí; para esos está
 * `importarHistorialEnVariosAnios`.
 */
export const importarHistorialDesdeExcel = (data, lineas) => {
    const anioDestino = Number(data?.year) || getAnioAhorro();
    const registros = parsearLineasHistorial(lineas).filter(
        (registro) => registro.anioAhorro === anioDestino
    );
    return fusionarHistorial(data, registros);
};

/**
 * Reparte los registros en el documento de cada año de ahorro, creando los que
 * falten. Devuelve { [anio]: cantidadImportada } para poder reportarlo.
 */
export const importarHistorialEnVariosAnios = async (uid, lineas, perfilId = null) => {
    const porAnio = agruparHistorialPorAnio(lineas);
    const resultado = {};

    for (const [anioTexto, registros] of Object.entries(porAnio)) {
        const anio = Number(anioTexto);
        const dataAnio = await obtenerOAInicializarAnio(uid, anio, { perfilId });
        if (!dataAnio) {
            resultado[anio] = 0;
            continue;
        }
        const fusionado = fusionarHistorial({ ...dataAnio, year: anio }, registros);
        const ok = await guardarDocumentoCompleto(uid, anio, fusionado, { perfilId });
        resultado[anio] = ok ? registros.length : 0;
    }

    return resultado;
};

export const importarCuentasDesdeExcel = (data, texto, categoria) => {
    const lineas = texto.trim().split("\n").filter((l) => l.trim());
    const cuentasExistentes = data.cuentas[categoria] || [];

    const nuevasCuentas = lineas.map((linea) => {
        const partes = linea.split("\t");
        const nombre = partes[0]?.trim() || "";
        const montoStr = partes[1]?.replace(/[$,]/g, "").trim() || "0";
        const monto = parseFloat(montoStr) || 0;

        const existente = cuentasExistentes.find(
            (c) => c.nombre.toLowerCase() === nombre.toLowerCase()
        );

        if (existente) {
            const montoAnterior = Number(existente.monto || 0);
            const { cerrada, fechaCierre, ...baseExistente } = existente;
            const base = (!cerrada || monto !== 0)
                ? baseExistente
                : { ...baseExistente, cerrada, fechaCierre };
            return montoAnterior === monto
                ? base
                : { ...base, monto, fechaUltimoMovimiento: fechaUltimoMovimientoHoy() };
        }

        return {
            id: crypto.randomUUID(),
            nombre,
            monto,
            fechaUltimoMovimiento: monto !== 0 ? fechaUltimoMovimientoHoy() : null,
        };
    });

    const idsImportados = new Set(nuevasCuentas.map((c) => c.id));
    const cerradasPreservadas = cuentasExistentes.filter(
        (c) => !esCuentaActiva(c) && !idsImportados.has(c.id),
    );

    return {
        ...data,
        cuentas: {
            ...data.cuentas,
            [categoria]: [...nuevasCuentas, ...cerradasPreservadas],
        },
    };
};

export {
    CATEGORIAS,
    MES_CORTE,
    PERFIL_PRINCIPAL,
    NOMBRE_PERFIL_PRINCIPAL,
    normalizarPerfilId,
    claveCacheAhorros,
    toFechaKey,
    esCuentaActiva,
    puedeCerrarCuenta,
    eliminarCuentaLocal,
    cerrarCuentaLocal,
    reabrirCuentaLocal,
    eliminarFilaLocal,
    reordenarFilasLocal,
    calcularTotales,
};
