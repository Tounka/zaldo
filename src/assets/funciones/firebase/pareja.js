import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  onSnapshot,
  query,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { auth, db } from "./dbFirebase";
import {
  COLORES_CUENTA_PAREJA,
  REGLAS_REPARTO,
  TIPOS_CUENTA_PAREJA,
  TIPOS_MOVIMIENTO_PAREJA,
  calcularDeltasCambioMovimiento,
  calcularDeltasCuentasPorMovimiento,
  construirCambiosGastoDesdePersonal,
  extraerPeriodoDeFechaISO,
  generarCodigoInvitacion,
  redondearCentavos,
} from "../parejaCalculos";
import { fechaLocalISO } from "../utils/fechas";

const parejasCol = () => collection(db, "parejas");
const parejaDoc = (parejaId) => doc(db, "parejas", parejaId);
const codigoDoc = (codigo) => doc(db, "parejasCodigos", codigo);
const movimientosCol = (parejaId) => collection(db, "parejas", parejaId, "movimientos");
const movimientoDoc = (parejaId, movId) => doc(db, "parejas", parejaId, "movimientos", movId);
const cortesCol = (parejaId) => collection(db, "parejas", parejaId, "cortes");
const corteDoc = (parejaId, corteId) => doc(db, "parejas", parejaId, "cortes", corteId);
const cuentasParejaCol = (parejaId) => collection(db, "parejas", parejaId, "cuentas");
const cuentaParejaDoc = (parejaId, cuentaId) => doc(db, "parejas", parejaId, "cuentas", cuentaId);

const nombreVisibleUsuario = (usuario = {}) =>
  [usuario.nombres, usuario.apellidos].filter(Boolean).join(" ").trim()
  || usuario.nombre
  || usuario.etiqueta
  || usuario.correo
  || usuario.email
  || "Integrante";

/**
 * Escucha los espacios del usuario y las invitaciones dirigidas a su UID o correo.
 * Entrega { parejas, invitaciones } cuando las tres consultas ya respondieron.
 */
export const escucharEstadoPareja = (uid, correo, alCambiar, alError) => {
  const correoToken = String(auth.currentUser?.email || correo || "").trim().toLowerCase();
  const respuestas = { miembro: null, porUid: null, porCorreo: correoToken ? null : [] };

  const recibir = (origen, docs) => {
    respuestas[origen] = docs.map((d) => ({ id: d.id, ...d.data() }));
    const { miembro, porUid, porCorreo } = respuestas;
    if (!miembro || !porUid || !porCorreo) return;

    const invitaciones = new Map([...porUid, ...porCorreo]
      .filter((pareja) => pareja.estado === "esperando"
        && (pareja.miembros?.length || 0) < 2
        && !pareja.miembros?.includes(uid))
      .map((pareja) => [pareja.id, pareja]));
    alCambiar({ parejas: miembro, invitaciones: [...invitaciones.values()] });
  };

  const fallar = (error) => {
    console.error("Error al escuchar el estado de pareja:", error);
    alError?.(error);
  };

  const detener = [
    onSnapshot(query(parejasCol(), where("miembros", "array-contains", uid)), (snap) => recibir("miembro", snap.docs), fallar),
    onSnapshot(query(parejasCol(), where("invitadoUid", "==", uid)), (snap) => recibir("porUid", snap.docs), fallar),
  ];
  if (correoToken) {
    detener.push(onSnapshot(
      query(parejasCol(), where("invitadoCorreo", "==", correoToken)),
      (snap) => recibir("porCorreo", snap.docs),
      (error) => {
        console.warn("Consulta de invitaciones por correo omitida:", error?.code || error?.message);
        recibir("porCorreo", []);
      },
    ));
  }
  return () => detener.forEach((cerrar) => cerrar());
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
  const codigoInvitacion = generarCodigoInvitacion();
  const nuevoDocRef = doc(parejasCol());

  const nuevoEspacio = {
    nombre: String(nombre || "Gastos en pareja").trim() || "Gastos en pareja",
    codigoInvitacion,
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

  const batch = writeBatch(db);
  batch.set(nuevoDocRef, nuevoEspacio);
  batch.set(codigoDoc(codigoInvitacion), {
    codigo: codigoInvitacion,
    parejaId: nuevoDocRef.id,
    creadoPor: creador.uid,
    fechaCreacion: ahora,
  });
  await batch.commit();

  return { id: nuevoDocRef.id, ...nuevoEspacio };
};

/**
 * Garantiza que un espacio en espera tenga su código registrado en `parejasCodigos`
 * (útil si el espacio se creó antes de existir el índice).
 */
export const asegurarCodigoParejaIndexado = async (pareja, uid) => {
  if (!pareja?.id || !pareja?.codigoInvitacion || pareja.estado !== "esperando") return;
  if (uid && pareja.creadoPor !== uid) return;
  const codigo = String(pareja.codigoInvitacion).trim().toUpperCase();
  if (!codigo) return;
  try {
    await setDoc(codigoDoc(codigo), {
      codigo,
      parejaId: pareja.id,
      creadoPor: pareja.creadoPor,
      fechaCreacion: pareja.fechaCreacion || Timestamp.now(),
    }, { merge: true });
  } catch (error) {
    console.warn("No se pudo asegurar índice del código de pareja:", error);
  }
};

/**
 * Busca un espacio de pareja pendiente por su código de 6 caracteres.
 */
export const buscarParejaPorCodigo = async (codigo) => {
  const limpio = String(codigo || "").trim().toUpperCase();
  if (!limpio) return null;

  const codigoSnap = await getDoc(codigoDoc(limpio));
  if (!codigoSnap.exists()) return null;

  const parejaId = codigoSnap.data()?.parejaId;
  if (!parejaId) return null;

  try {
    const snap = await getDoc(parejaDoc(parejaId));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (data.estado !== "esperando" || (data.miembros?.length || 0) >= 2) {
      return null;
    }
    return { id: snap.id, ...data };
  } catch (error) {
    if (error?.code === "permission-denied") return null;
    throw error;
  }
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
  const parejaSnap = await getDoc(parejaDoc(parejaId));
  const codigo = parejaSnap.exists() ? parejaSnap.data()?.codigoInvitacion : null;

  // Limpia subcolecciones en lotes antes de borrar el documento principal.
  const [movsSnap, cortesSnap, cuentasSnap] = await Promise.all([
    getDocs(movimientosCol(parejaId)),
    getDocs(cortesCol(parejaId)),
    getDocs(cuentasParejaCol(parejaId)),
  ]);
  const refs = [
    ...movsSnap.docs.map((d) => d.ref),
    ...cortesSnap.docs.map((d) => d.ref),
    ...cuentasSnap.docs.map((d) => d.ref),
  ];
  for (let i = 0; i < refs.length; i += 400) {
    const batch = writeBatch(db);
    refs.slice(i, i + 400).forEach((r) => batch.delete(r));
    await batch.commit();
  }
  if (codigo) {
    await deleteDoc(codigoDoc(String(codigo).trim().toUpperCase())).catch(() => {});
  }
  await deleteDoc(parejaDoc(parejaId));
};

// ── Escucha en tiempo real ──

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

export const escucharCuentasPareja = (parejaId, alCambiar, alError) => {
  if (!parejaId) return () => {};
  const ordenTipo = {
    [TIPOS_CUENTA_PAREJA.DEBITO]: 0,
    [TIPOS_CUENTA_PAREJA.EFECTIVO]: 1,
    [TIPOS_CUENTA_PAREJA.INVERSION]: 2,
    [TIPOS_CUENTA_PAREJA.CREDITO]: 3,
  };
  return onSnapshot(
    cuentasParejaCol(parejaId),
    (snap) => {
      const lista = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => {
          const tA = ordenTipo[a.tipoDeCuenta] ?? 9;
          const tB = ordenTipo[b.tipoDeCuenta] ?? 9;
          if (tA !== tB) return tA - tB;
          return Math.abs(Number(b.saldoALaFecha || 0)) - Math.abs(Number(a.saldoALaFecha || 0));
        });
      alCambiar(lista);
    },
    (error) => {
      console.error("Error al escuchar cuentas de pareja:", error);
      alError?.(error);
    },
  );
};

// ── Cuentas compartidas (dónde está el dinero) ──

const aplicarDeltasEnBatch = async (parejaId, batch, deltas = {}) => {
  const entradas = Object.entries(deltas).filter(([, delta]) => Number(delta) !== 0);
  if (entradas.length === 0) return;

  const ahora = Timestamp.now();
  const snaps = await Promise.all(
    entradas.map(([cuentaId]) => getDoc(cuentaParejaDoc(parejaId, cuentaId))),
  );

  entradas.forEach(([cuentaId, delta], idx) => {
    if (!snaps[idx].exists()) return;
    batch.update(cuentaParejaDoc(parejaId, cuentaId), {
      saldoALaFecha: increment(redondearCentavos(delta)),
      fechaModificacion: ahora,
    });
  });
};

export const crearCuentaPareja = async (parejaId, datos = {}) => {
  if (!parejaId) throw new Error("Espacio de pareja no válido.");
  const ahora = Timestamp.now();
  const tipoDeCuenta = datos.tipoDeCuenta || TIPOS_CUENTA_PAREJA.DEBITO;
  const saldoRaw = redondearCentavos(datos.saldoInicial ?? datos.saldoALaFecha ?? 0);
  const saldoALaFecha = tipoDeCuenta === TIPOS_CUENTA_PAREJA.CREDITO
    ? -Math.abs(saldoRaw)
    : saldoRaw;

  const payload = {
    nombre: String(datos.nombre || "Cuenta compartida").trim() || "Cuenta compartida",
    tipoDeCuenta,
    institucion: String(datos.institucion || "").trim(),
    responsableUid: String(datos.responsableUid || "").trim(),
    esLiquida: tipoDeCuenta === TIPOS_CUENTA_PAREJA.CREDITO
      ? false
      : (datos.esLiquida !== undefined ? Boolean(datos.esLiquida) : tipoDeCuenta !== TIPOS_CUENTA_PAREJA.INVERSION),
    saldoALaFecha,
    color: datos.color || COLORES_CUENTA_PAREJA[0],
    nota: String(datos.nota || "").trim(),
    creadoPor: datos.creadoPor || "",
    fechaCreacion: ahora,
    fechaModificacion: ahora,
  };

  const docRef = await addDoc(cuentasParejaCol(parejaId), payload);
  return { id: docRef.id, ...payload };
};

export const editarCuentaPareja = async (parejaId, cuentaId, cambios = {}) => {
  if (!parejaId || !cuentaId) return;
  const payload = {
    fechaModificacion: Timestamp.now(),
  };
  if (cambios.nombre !== undefined) payload.nombre = String(cambios.nombre || "").trim() || "Cuenta compartida";
  if (cambios.tipoDeCuenta !== undefined) payload.tipoDeCuenta = cambios.tipoDeCuenta;
  if (cambios.institucion !== undefined) payload.institucion = String(cambios.institucion || "").trim();
  if (cambios.responsableUid !== undefined) payload.responsableUid = String(cambios.responsableUid || "").trim();
  if (cambios.esLiquida !== undefined) payload.esLiquida = Boolean(cambios.esLiquida);
  if (cambios.color !== undefined) payload.color = cambios.color;
  if (cambios.nota !== undefined) payload.nota = String(cambios.nota || "").trim();

  await updateDoc(cuentaParejaDoc(parejaId, cuentaId), payload);
};

export const eliminarCuentaPareja = async (parejaId, cuentaId) => {
  if (!parejaId || !cuentaId) return;
  await deleteDoc(cuentaParejaDoc(parejaId, cuentaId));
};

/**
 * Ajusta el saldo real de una cuenta compartida (como en la pantalla principal)
 * y registra atómicamente un movimiento `ajuste` con la diferencia exacta.
 */
export const ajustarSaldoCuentaPareja = async ({
  parejaId,
  cuenta,
  nuevoSaldoReal,
  nota = "",
  fechaISO = "",
  uid = "",
}) => {
  if (!parejaId || !cuenta?.id) throw new Error("Cuenta compartida inválida.");
  const saldoAnterior = redondearCentavos(cuenta.saldoALaFecha || 0);
  const valorIngresado = redondearCentavos(nuevoSaldoReal);
  const saldoNuevo = cuenta.tipoDeCuenta === TIPOS_CUENTA_PAREJA.CREDITO
    ? -Math.abs(valorIngresado)
    : valorIngresado;

  const diferencia = redondearCentavos(saldoNuevo - saldoAnterior);
  if (diferencia === 0) return null;

  const ahora = Timestamp.now();
  const fechaFinal = fechaISO || fechaLocalISO();
  const periodo = extraerPeriodoDeFechaISO(fechaFinal);
  const movRef = doc(movimientosCol(parejaId));

  const payloadMov = {
    tipo: TIPOS_MOVIMIENTO_PAREJA.AJUSTE,
    monto: Math.abs(diferencia),
    diferencia,
    saldoAnterior,
    saldoNuevo,
    cuentaParejaId: cuenta.id,
    cuentaParejaNombre: cuenta.nombre || "Cuenta compartida",
    fechaISO: fechaFinal,
    periodo,
    nota: String(nota || "").trim() || "Ajuste de saldo",
    creadoPor: uid || "",
    fecha: ahora,
    corteId: null,
  };

  const batch = writeBatch(db);
  batch.update(cuentaParejaDoc(parejaId, cuenta.id), {
    saldoALaFecha: saldoNuevo,
    fechaModificacion: ahora,
  });
  batch.set(movRef, payloadMov);
  await batch.commit();

  return { id: movRef.id, ...payloadMov };
};

/**
 * Transfiere dinero entre dos cuentas compartidas de la pareja sin alterar el
 * saldo del fondo común (solo mueve dónde está ubicado el dinero).
 */
export const registrarTraspasoCuentasPareja = async ({
  parejaId,
  cuentaOrigen,
  cuentaDestino,
  monto,
  nota = "",
  fechaISO = "",
  uid = "",
}) => {
  if (!parejaId || !cuentaOrigen?.id || !cuentaDestino?.id) {
    throw new Error("Selecciona cuenta de origen y destino.");
  }
  if (cuentaOrigen.id === cuentaDestino.id) {
    throw new Error("Las cuentas de origen y destino deben ser distintas.");
  }
  const montoNumero = Math.max(0, redondearCentavos(monto));
  if (montoNumero <= 0) throw new Error("El monto debe ser mayor a cero.");

  const ahora = Timestamp.now();
  const fechaFinal = fechaISO || fechaLocalISO();
  const periodo = extraerPeriodoDeFechaISO(fechaFinal);
  const movRef = doc(movimientosCol(parejaId));

  const payloadMov = {
    tipo: TIPOS_MOVIMIENTO_PAREJA.TRASPASO,
    monto: montoNumero,
    cuentaOrigenParejaId: cuentaOrigen.id,
    cuentaOrigenParejaNombre: cuentaOrigen.nombre || "Origen",
    cuentaDestinoParejaId: cuentaDestino.id,
    cuentaDestinoParejaNombre: cuentaDestino.nombre || "Destino",
    fechaISO: fechaFinal,
    periodo,
    nota: String(nota || "").trim() || `Traspaso ${cuentaOrigen.nombre} → ${cuentaDestino.nombre}`,
    creadoPor: uid || "",
    fecha: ahora,
    corteId: null,
  };

  const batch = writeBatch(db);
  batch.set(movRef, payloadMov);
  await aplicarDeltasEnBatch(parejaId, batch, calcularDeltasCuentasPorMovimiento(payloadMov));
  await batch.commit();

  return { id: movRef.id, ...payloadMov };
};

// ── Movimientos compartidos (aportes, gastos, retiros, liquidaciones) ──

export const generarIdMovimientoPareja = (parejaId) => {
  if (!parejaId) return "";
  return doc(movimientosCol(parejaId)).id;
};

/* Suma el movimiento y sus saldos a un lote ajeno; no lo confirma. */
export const agregarMovimientoParejaAlLote = async (lote, parejaId, movimiento, idDocumento = null) => {
  if (!parejaId) throw new Error("Espacio de pareja no válido.");
  const fechaISO = movimiento.fechaISO || fechaLocalISO();
  const payload = {
    ...movimiento,
    monto: Math.max(0, redondearCentavos(movimiento.monto)),
    fechaISO,
    periodo: movimiento.periodo || extraerPeriodoDeFechaISO(fechaISO),
    fecha: Timestamp.now(),
    corteId: movimiento.corteId || null,
  };

  const ref = idDocumento ? movimientoDoc(parejaId, idDocumento) : doc(movimientosCol(parejaId));
  lote.set(ref, payload);
  await aplicarDeltasEnBatch(parejaId, lote, calcularDeltasCuentasPorMovimiento(payload));
  return { id: ref.id, ...payload };
};

export const agregarMovimientoPareja = async (parejaId, movimiento, idDocumento = null) => {
  const lote = writeBatch(db);
  const guardado = await agregarMovimientoParejaAlLote(lote, parejaId, movimiento, idDocumento);
  await lote.commit();
  return guardado;
};

export const eliminarMovimientoParejaSiSinCorte = async (parejaId, movId) => {
  if (!parejaId || !movId) return;
  try {
    const ref = movimientoDoc(parejaId, movId);
    const snap = await getDoc(ref);
    if (snap.exists() && !snap.data()?.corteId) {
      const anterior = snap.data();
      const deltas = calcularDeltasCambioMovimiento(anterior, null);
      if (Object.keys(deltas).length > 0) {
        const batch = writeBatch(db);
        batch.delete(ref);
        await aplicarDeltasEnBatch(parejaId, batch, deltas);
        await batch.commit();
      } else {
        await deleteDoc(ref);
      }
    }
  } catch (error) {
    console.warn("No se pudo limpiar el movimiento en pareja:", error);
  }
};

export const editarMovimientoPareja = async (parejaId, movId, cambios = {}) => {
  if (!parejaId || !movId) return;
  const ref = movimientoDoc(parejaId, movId);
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

  const snapAnterior = await getDoc(ref);
  if (snapAnterior.exists()) {
    const anterior = snapAnterior.data();
    const nuevoEstado = { ...anterior, ...payload };
    const deltas = calcularDeltasCambioMovimiento(anterior, nuevoEstado);
    if (Object.keys(deltas).length > 0) {
      const batch = writeBatch(db);
      batch.update(ref, payload);
      await aplicarDeltasEnBatch(parejaId, batch, deltas);
      await batch.commit();
      return;
    }
  }

  await updateDoc(ref, payload);
};

/* Lleva a Pareja la corrección de un gasto personal enlazado. false si ya está en un corte. */
export const sincronizarGastoDesdePersonal = async ({ parejaId, movId, anterior, nuevo }) => {
  const snap = await getDoc(movimientoDoc(parejaId, movId));
  if (!snap.exists()) return true;
  const cambios = construirCambiosGastoDesdePersonal({ gasto: snap.data(), anterior, nuevo });
  if (!cambios) return true;
  if (snap.data().corteId) return false;
  await editarMovimientoPareja(parejaId, movId, cambios);
  return true;
};

export const eliminarMovimientoPareja = async (parejaId, movId) => {
  if (!parejaId || !movId) return;
  const ref = movimientoDoc(parejaId, movId);
  const snapAnterior = await getDoc(ref);
  if (snapAnterior.exists()) {
    const deltas = calcularDeltasCambioMovimiento(snapAnterior.data(), null);
    if (Object.keys(deltas).length > 0) {
      const batch = writeBatch(db);
      batch.delete(ref);
      await aplicarDeltasEnBatch(parejaId, batch, deltas);
      await batch.commit();
      return;
    }
  }
  await deleteDoc(ref);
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

export const actualizarDevengoAlLote = (lote, parejaId, corteId, uid, infoDevengo) => {
  lote.update(corteDoc(parejaId, corteId), { [`devengos.${uid}`]: infoDevengo });
};
