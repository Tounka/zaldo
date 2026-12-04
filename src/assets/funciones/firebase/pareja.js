import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "./dbFirebase";
import {
  REGLAS_REPARTO,
  extraerPeriodoDeFechaISO,
  generarCodigoInvitacion,
  redondearCentavos,
} from "../parejaCalculos";

const parejasCol = () => collection(db, "parejas");
const parejaDoc = (parejaId) => doc(db, "parejas", parejaId);
const movimientosCol = (parejaId) => collection(db, "parejas", parejaId, "movimientos");
const movimientoDoc = (parejaId, movId) => doc(db, "parejas", parejaId, "movimientos", movId);
const cortesCol = (parejaId) => collection(db, "parejas", parejaId, "cortes");
const corteDoc = (parejaId, corteId) => doc(db, "parejas", parejaId, "cortes", corteId);

const nombreVisibleUsuario = (usuario = {}) =>
  [usuario.nombres, usuario.apellidos].filter(Boolean).join(" ").trim()
  || usuario.nombre
  || usuario.etiqueta
  || usuario.correo
  || usuario.email
  || "Integrante";

/**
 * Obtiene el espacio de pareja activo del usuario (si pertenece a alguno) y
 * cualquier invitación pendiente dirigida a su UID o correo.
 */
export const obtenerEstadoParejaUsuario = async (uid, correo = "") => {
  if (!uid) return { parejas: [], invitaciones: [] };

  const consultas = [
    getDocs(query(parejasCol(), where("miembros", "array-contains", uid))),
    getDocs(query(parejasCol(), where("invitadoUid", "==", uid))),
  ];

  const correoLimpio = String(correo || "").trim().toLowerCase();
  if (correoLimpio) {
    consultas.push(getDocs(query(parejasCol(), where("invitadoCorreo", "==", correoLimpio))));
  }

  const resultados = await Promise.all(consultas);
  const parejas = resultados[0].docs.map((d) => ({ id: d.id, ...d.data() }));

  const mapaInv = new Map();
  resultados.slice(1).forEach((snap) => {
    snap.docs.forEach((d) => {
      const data = { id: d.id, ...d.data() };
      const yaEsMiembro = Array.isArray(data.miembros) && data.miembros.includes(uid);
      if (!yaEsMiembro && data.estado === "esperando" && (data.miembros?.length || 0) < 2) {
        mapaInv.set(d.id, data);
      }
    });
  });

  return {
    parejas,
    invitaciones: Array.from(mapaInv.values()),
  };
};

/**
 * Crea un nuevo espacio de gastos en pareja con el usuario actual como primer
 * integrante y opcionalmente invita a una segunda cuenta.
 */
export const crearEspacioPareja = async ({
  nombre = "Gastos en pareja",
  creador,
  salarioMensual = 0,
  porcentajeAporte = 50,
  reglaRepartoPorDefecto = REGLAS_REPARTO.EQUITATIVO,
  invitado = null,
}) => {
  if (!creador?.uid) throw new Error("Usuario no autenticado.");

  const ahora = Timestamp.now();
  const correoCreador = String(creador.correo || creador.email || "").trim().toLowerCase();
  const invitadoCorreo = invitado?.correo || invitado?.email || invitado?.correoVisible || "";

  const nuevoEspacio = {
    nombre: String(nombre || "Gastos en pareja").trim() || "Gastos en pareja",
    codigoInvitacion: generarCodigoInvitacion(),
    estado: "esperando",
    miembros: [creador.uid],
    invitadoUid: invitado?.uid || null,
    invitadoCorreo: invitadoCorreo ? String(invitadoCorreo).trim().toLowerCase() : null,
    invitadoNombre: invitado ? nombreVisibleUsuario(invitado) : null,
    reglaRepartoPorDefecto: reglaRepartoPorDefecto || REGLAS_REPARTO.EQUITATIVO,
    creadoPor: creador.uid,
    fechaCreacion: ahora,
    fechaModificacion: ahora,
    perfiles: {
      [creador.uid]: {
        uid: creador.uid,
        nombre: nombreVisibleUsuario(creador),
        correo: correoCreador,
        salarioMensual: Math.max(0, redondearCentavos(salarioMensual)),
        porcentajeAporte: Math.min(100, Math.max(0, Number(porcentajeAporte ?? 50))),
        cuentaDevengoId: "",
        cuentaAporteId: "",
      },
    },
  };

  const docRef = await addDoc(parejasCol(), nuevoEspacio);
  return { id: docRef.id, ...nuevoEspacio };
};

/**
 * Busca un espacio de pareja pendiente por su código de 6 caracteres.
 */
export const buscarParejaPorCodigo = async (codigo) => {
  const limpio = String(codigo || "").trim().toUpperCase();
  if (!limpio) return null;

  const snap = await getDocs(
    query(
      parejasCol(),
      where("codigoInvitacion", "==", limpio),
      where("estado", "==", "esperando"),
    ),
  );
  if (snap.empty) return null;
  const primero = snap.docs[0];
  return { id: primero.id, ...primero.data() };
};

/**
 * Une al segundo integrante a un espacio existente (por invitación o por código).
 */
export const unirseAPareja = async ({
  parejaId,
  usuario,
  salarioMensual = 0,
  porcentajeAporte = 50,
}) => {
  if (!parejaId || !usuario?.uid) throw new Error("Datos incompletos para enlazar.");

  const ref = parejaDoc(parejaId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("El espacio de pareja no existe.");

  const actual = snap.data();
  const miembrosActuales = Array.isArray(actual.miembros) ? actual.miembros : [];

  if (miembrosActuales.includes(usuario.uid)) {
    return { id: snap.id, ...actual };
  }
  if (miembrosActuales.length >= 2) {
    throw new Error("Este espacio ya tiene 2 cuentas enlazadas.");
  }

  const ahora = Timestamp.now();
  const correo = String(usuario.correo || usuario.email || "").trim().toLowerCase();
  const nuevosMiembros = [...miembrosActuales, usuario.uid];
  const nuevoPerfil = {
    uid: usuario.uid,
    nombre: nombreVisibleUsuario(usuario),
    correo,
    salarioMensual: Math.max(0, redondearCentavos(salarioMensual)),
    porcentajeAporte: Math.min(100, Math.max(0, Number(porcentajeAporte ?? 50))),
    cuentaDevengoId: "",
    cuentaAporteId: "",
  };

  const cambios = {
    miembros: nuevosMiembros,
    estado: "activa",
    invitadoUid: null,
    invitadoCorreo: null,
    invitadoNombre: null,
    fechaModificacion: ahora,
    perfiles: {
      ...(actual.perfiles || {}),
      [usuario.uid]: nuevoPerfil,
    },
  };

  await updateDoc(ref, cambios);
  return { id: snap.id, ...actual, ...cambios };
};

export const rechazarInvitacionPareja = async (parejaId) => {
  await updateDoc(parejaDoc(parejaId), {
    invitadoUid: null,
    invitadoCorreo: null,
    invitadoNombre: null,
    fechaModificacion: Timestamp.now(),
  });
};

export const actualizarConfiguracionPareja = async (parejaId, cambios = {}) => {
  if (!parejaId) return;
  await updateDoc(parejaDoc(parejaId), {
    ...cambios,
    fechaModificacion: Timestamp.now(),
  });
};

export const actualizarPerfilMiembroPareja = async (parejaId, uid, datosPerfil = {}) => {
  if (!parejaId || !uid) return;
  const payload = { fechaModificacion: Timestamp.now() };
  Object.entries(datosPerfil).forEach(([clave, valor]) => {
    payload[`perfiles.${uid}.${clave}`] = valor;
  });
  await updateDoc(parejaDoc(parejaId), payload);
};

export const invitarParejaEnEspacio = async (parejaId, invitado) => {
  if (!parejaId) return;
  const correo = invitado?.correo || invitado?.email || invitado?.correoVisible || "";
  await updateDoc(parejaDoc(parejaId), {
    invitadoUid: invitado?.uid || null,
    invitadoCorreo: correo ? String(correo).trim().toLowerCase() : null,
    invitadoNombre: invitado ? nombreVisibleUsuario(invitado) : null,
    fechaModificacion: Timestamp.now(),
  });
};

export const eliminarEspacioPareja = async (parejaId) => {
  if (!parejaId) return;
  // Limpia subcolecciones en lotes antes de borrar el documento principal.
  const [movsSnap, cortesSnap] = await Promise.all([
    getDocs(movimientosCol(parejaId)),
    getDocs(cortesCol(parejaId)),
  ]);
  const refs = [...movsSnap.docs.map((d) => d.ref), ...cortesSnap.docs.map((d) => d.ref)];
  for (let i = 0; i < refs.length; i += 400) {
    const batch = writeBatch(db);
    refs.slice(i, i + 400).forEach((r) => batch.delete(r));
    await batch.commit();
  }
  await deleteDoc(parejaDoc(parejaId));
};

// ── Escucha en tiempo real ──

export const escucharPareja = (parejaId, alCambiar, alError) => {
  if (!parejaId) return () => {};
  return onSnapshot(
    parejaDoc(parejaId),
    (snap) => {
      alCambiar(snap.exists() ? { id: snap.id, ...snap.data() } : null);
    },
    (error) => {
      console.error("Error al escuchar espacio de pareja:", error);
      alError?.(error);
    },
  );
};

export const escucharMovimientosPareja = (parejaId, alCambiar, alError) => {
  if (!parejaId) return () => {};
  return onSnapshot(
    movimientosCol(parejaId),
    (snap) => {
      const lista = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => {
          const fechaCmp = String(b.fechaISO || "").localeCompare(String(a.fechaISO || ""));
          if (fechaCmp !== 0) return fechaCmp;
          return (b.fecha?.seconds || 0) - (a.fecha?.seconds || 0);
        });
      alCambiar(lista);
    },
    (error) => {
      console.error("Error al escuchar movimientos de pareja:", error);
      alError?.(error);
    },
  );
};

export const escucharCortesPareja = (parejaId, alCambiar, alError) => {
  if (!parejaId) return () => {};
  return onSnapshot(
    cortesCol(parejaId),
    (snap) => {
      const lista = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => {
          const perCmp = String(b.periodo || "").localeCompare(String(a.periodo || ""));
          if (perCmp !== 0) return perCmp;
          return (b.fechaCorte?.seconds || 0) - (a.fechaCorte?.seconds || 0);
        });
      alCambiar(lista);
    },
    (error) => {
      console.error("Error al escuchar cortes de pareja:", error);
      alError?.(error);
    },
  );
};

// ── Movimientos compartidos (aportes, gastos, retiros, liquidaciones) ──

export const agregarMovimientoPareja = async (parejaId, movimiento) => {
  if (!parejaId) throw new Error("Espacio de pareja no válido.");
  const fechaISO = movimiento.fechaISO || new Date().toISOString().slice(0, 10);
  const periodo = movimiento.periodo || extraerPeriodoDeFechaISO(fechaISO);
  const payload = {
    ...movimiento,
    monto: Math.max(0, redondearCentavos(movimiento.monto)),
    fechaISO,
    periodo,
    fecha: Timestamp.now(),
    corteId: movimiento.corteId || null,
  };
  const docRef = await addDoc(movimientosCol(parejaId), payload);
  return { id: docRef.id, ...payload };
};

export const editarMovimientoPareja = async (parejaId, movId, cambios = {}) => {
  if (!parejaId || !movId) return;
  const payload = {
    ...cambios,
    fechaModificacion: Timestamp.now(),
  };
  if (cambios.monto !== undefined) {
    payload.monto = Math.max(0, redondearCentavos(cambios.monto));
  }
  if (cambios.fechaISO) {
    payload.periodo = cambios.periodo || extraerPeriodoDeFechaISO(cambios.fechaISO);
  }
  await updateDoc(movimientoDoc(parejaId, movId), payload);
};

export const eliminarMovimientoPareja = async (parejaId, movId) => {
  if (!parejaId || !movId) return;
  await deleteDoc(movimientoDoc(parejaId, movId));
};

// ── Cortes mensuales y estado de devengo ──

/**
 * Crea el documento del corte y marca atómicamente todos los gastos incluidos
 * con `corteId` para evitar que se vuelvan a devengar en un corte futuro.
 */
export const crearCortePareja = async (parejaId, resumenCorte) => {
  if (!parejaId || !resumenCorte) throw new Error("Corte inválido.");

  const nuevoCorteRef = doc(cortesCol(parejaId));
  const ahora = Timestamp.now();
  const payloadCorte = {
    ...resumenCorte,
    fechaCorte: ahora,
  };

  const gastoIds = Array.isArray(resumenCorte.gastoIds) ? resumenCorte.gastoIds : [];
  const batch = writeBatch(db);
  batch.set(nuevoCorteRef, payloadCorte);

  // Firestore permite 500 operaciones por batch; si hubiera más de 450 gastos,
  // los extras se actualizan en lotes subsecuentes.
  gastoIds.slice(0, 450).forEach((gastoId) => {
    batch.update(movimientoDoc(parejaId, gastoId), { corteId: nuevoCorteRef.id });
  });
  await batch.commit();

  for (let i = 450; i < gastoIds.length; i += 450) {
    const lote = writeBatch(db);
    gastoIds.slice(i, i + 450).forEach((gastoId) => {
      lote.update(movimientoDoc(parejaId, gastoId), { corteId: nuevoCorteRef.id });
    });
    await lote.commit();
  }

  return { id: nuevoCorteRef.id, ...payloadCorte };
};

export const actualizarDevengoEnCorte = async (parejaId, corteId, uid, infoDevengo) => {
  if (!parejaId || !corteId || !uid) return;
  await updateDoc(corteDoc(parejaId, corteId), {
    [`devengos.${uid}`]: infoDevengo,
  });
};
