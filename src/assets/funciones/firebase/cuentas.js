import { collection, getDoc, getDocs, query, doc, addDoc, Timestamp, where, updateDoc, onSnapshot } from "firebase/firestore";
import { db } from "./dbFirebase";
import { obtenerPeriodoActual } from "../utils/tarjetasCredito";
import Swal from "sweetalert2";
import {
  convertirValorLiquidez,
  esCuentaTemporal,
  fechaDeTimestampSeguro,
  puedeCerrarCuentaTemporal,
} from "../utils/cuentas";
import { aCentavos } from "../movimientosCalculos";

// increment() suma en binario y deja residuos (0.30000000000000004) que harían ver deuda en una cuenta en ceros.
const leerCuenta = (item) => {
  const cuenta = { id: item.id, ...item.data() };
  ["saldoALaFecha", "saldoALaFechaMSI"].forEach((campo) => {
    if (typeof cuenta[campo] === "number") cuenta[campo] = aCentavos(cuenta[campo]);
  });
  return cuenta;
};

export const altaDeCuenta = async (values, uid) => {
  const ref = collection(db, "usuarios", uid, "cuentas");
  try {
    const fechaActual = Timestamp.now();
    const esLiquida = convertirValorLiquidez(
      values.esLiquida,
      values.tipoDeCuenta !== "credito" && values.tipoDeCuenta !== "inversion"
    );
    const esTemporal = Boolean(values.esTemporal);
    let cuentaAEnviar = {
      nombre: values.nombreCuenta,
      tipoDeCuenta: values.tipoDeCuenta,
      institucionAsociada: values.institucionAsociada || "",
      fechaDeCreacion: fechaActual,
      fechaDeModificacion: fechaActual,
      activo: true,
      saldoALaFecha: 0,
      esLiquida,
    }
    if (values.clasificacionCuenta && String(values.clasificacionCuenta).trim()) {
      cuentaAEnviar.clasificacionCuenta = String(values.clasificacionCuenta).trim();
    }
    if (esTemporal) {
      cuentaAEnviar.esTemporal = true;
      cuentaAEnviar.estadoTemporal = "activa";
      if (values.motivoTemporal && String(values.motivoTemporal).trim()) {
        cuentaAEnviar.motivoTemporal = String(values.motivoTemporal).trim();
      }
      if (values.fechaEstimadaCierre && String(values.fechaEstimadaCierre).trim()) {
        cuentaAEnviar.fechaEstimadaCierre = String(values.fechaEstimadaCierre).trim();
      }
    }
    if (values.tipoDeCuenta === "credito") {
      cuentaAEnviar.saldoALaFecha = 0
      if (values.fechaDeCorte !== undefined && values.fechaDeCorte !== "") {
        cuentaAEnviar.fechaDeCorte = Number(values.fechaDeCorte);
      }
      if (values.fechaLimiteDePago !== undefined && values.fechaLimiteDePago !== "") {
        cuentaAEnviar.fechaLimiteDePago = Number(values.fechaLimiteDePago);
      }
      // El asistente puede traerlo al crear la tarjeta; el modal lo pide después.
      if (Number(values.limiteDeCredito) > 0) {
        cuentaAEnviar.limiteDeCredito = Number(values.limiteDeCredito);
      }
    }
    if (values.tipoDeCuenta === "debito") {
      cuentaAEnviar.tipoDeDebito = esLiquida ? "liquido" : "noLiquido"
    }
    const docRef = await addDoc(ref, cuentaAEnviar);

    return { id: docRef.id, ...cuentaAEnviar };
  } catch {
    Swal.fire({ icon: "error", title: "Error", text: "Error al agregar cuenta, trate de nuevo." });
    return null;
  }

}



export const obtenerCuentas = async (uid) => {
  if (!uid) return [];
  const ref = collection(db, "usuarios", uid, "cuentas");

  try {
    const q = query(ref, where("activo", "==", true));
    const querySnapshot = await getDocs(q);

    const cuentas = querySnapshot.docs.map(leerCuenta);

    return cuentas;

  } catch (error) {
    console.error("Error al obtener cuentas:", error);
    if (error?.code !== "permission-denied") {
      Swal.fire({ icon: "error", title: "Error", text: "Error al obtener cuentas." });
    }
    return [];
  }
};


/**
 * Escucha las cuentas activas: un saldo que cambia en otro dispositivo (o una
 * cuenta nueva) llega solo. Ignora los ecos locales pendientes de subir, que
 * la pantalla ya aplicó por su cuenta.
 */
export const escucharCuentas = (uid, alCambiar) => {
  if (!uid) return () => {};
  const q = query(collection(db, "usuarios", uid, "cuentas"), where("activo", "==", true));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.metadata.hasPendingWrites) return;
      alCambiar(snap.docs.map(leerCuenta));
    },
    (error) => console.error("Error al escuchar cuentas:", error),
  );
};

export const modificarInformacionCuenta = async (values, uid, cuentaId) => {
  const ref = doc(db, "usuarios", uid, "cuentas", cuentaId);
  const fechaActual = Timestamp.now();

  let dataActualizada = {
    nombre: String(values.nombre),
    fechaDeModificacion: fechaActual,
  };

  if (values.esLiquida !== undefined) {
    dataActualizada.esLiquida = convertirValorLiquidez(values.esLiquida);
  }

  if (values.fondoTarjeta !== undefined) {
    dataActualizada.fondoTarjeta = Number(values.fondoTarjeta);
  }

  if (values.preferida !== undefined) {
    dataActualizada.preferida = Boolean(values.preferida);
  }

  if (values.beneficiosMarkdown !== undefined) {
    dataActualizada.beneficiosMarkdown = String(values.beneficiosMarkdown);
  }

  if (values.clasificacionCuenta !== undefined) {
    dataActualizada.clasificacionCuenta = String(values.clasificacionCuenta || "").trim();
  }

  if (values.esTemporal !== undefined) {
    const esTemporal = Boolean(values.esTemporal);
    dataActualizada.esTemporal = esTemporal;
    if (esTemporal) {
      dataActualizada.estadoTemporal = "activa";
      dataActualizada.motivoTemporal = String(values.motivoTemporal || "").trim();
      dataActualizada.fechaEstimadaCierre = String(values.fechaEstimadaCierre || "").trim();
    } else {
      dataActualizada.estadoTemporal = "";
      dataActualizada.motivoTemporal = "";
      dataActualizada.fechaEstimadaCierre = "";
    }
  }

  // Crédito
  if (values.tipoDeCuenta === "credito") {
    if (values.fechaDeCorte !== undefined) {
      dataActualizada.fechaDeCorte = Number(values.fechaDeCorte);
    }
    if (values.fechaLimiteDePago !== undefined) {
      dataActualizada.fechaLimiteDePago = Number(values.fechaLimiteDePago);
    }
    if (values.pagoDelPeriodoActual !== undefined) {
      dataActualizada.periodoPagoMarcado = values.pagoDelPeriodoActual
        ? obtenerPeriodoActual()
        : "";
    }
    if (values.limiteDeCredito !== undefined) {
      dataActualizada.limiteDeCredito = Number(values.limiteDeCredito);
    }
  }
  // Débito
  if (values.tipoDeCuenta === "debito") {
    if (values.tipoDeDebito !== undefined) {
      dataActualizada.tipoDeDebito = String(values.tipoDeDebito);
    }
    if (values.metaDeAhorro !== undefined) {
      dataActualizada.metaDeAhorro = Number(values.metaDeAhorro);
    }
  }
  // Efectivo
  if (values.tipoDeCuenta === "efectivo") {
    if (values.tipoDeEfectivo !== undefined) {
      dataActualizada.tipoDeEfectivo = String(values.tipoDeEfectivo);
    }
    if (values.metaDeAhorro !== undefined) {
      dataActualizada.metaDeAhorro = Number(values.metaDeAhorro);
    }
  }
  // Inversión
  if (values.tipoDeCuenta === "inversion") {
    if (values.saldoALaFecha !== undefined) {
      dataActualizada.saldoALaFecha = Number(values.saldoALaFecha);
    }
    if (values.saldoFinalInversion !== undefined) {
      dataActualizada.saldoFinalInversion = Number(values.saldoFinalInversion);
    }
    if (values.saldoInicialInversion !== undefined) {
      dataActualizada.saldoInicialInversion = Number(values.saldoInicialInversion);
    }
    if (values.fechaInicioInversion !== undefined) {
      dataActualizada.fechaInicioInversion = Timestamp.fromDate(new Date(values.fechaInicioInversion));
    }

    if (values.fechaFinalInversion !== undefined) {
      dataActualizada.fechaFinalInversion = Timestamp.fromDate(new Date(values.fechaFinalInversion));
    }
  }


  try {
    await updateDoc(ref, dataActualizada);
    return {
      ...dataActualizada,
      id: cuentaId,
    };
  } catch (error) {
    console.error("Error al actualizar la cuenta:", error);
    Swal.fire({ icon: "error", title: "Error", text: "Ha sucedido un error al actualizar." });
    return false;
  }
};

/*
 * Consulta las cuentas temporales archivadas (activo === false) sin necesitar
 * índice compuesto en Firestore: se filtra por un solo campo y se ordena aquí.
 */
export const obtenerCuentasTemporalesHistorico = async (uid) => {
  if (!uid) return [];
  const ref = collection(db, "usuarios", uid, "cuentas");

  try {
    const q = query(ref, where("activo", "==", false));
    const snap = await getDocs(q);
    return snap.docs
      .map(leerCuenta)
      .filter((cuenta) => esCuentaTemporal(cuenta))
      .sort((a, b) => {
        const finA = fechaDeTimestampSeguro(a.fechaCierre || a.fechaDeModificacion)?.getTime() || 0;
        const finB = fechaDeTimestampSeguro(b.fechaCierre || b.fechaDeModificacion)?.getTime() || 0;
        return finB - finA;
      });
  } catch (error) {
    console.error("Error al obtener histórico de cuentas temporales:", error);
    if (error?.code !== "permission-denied") {
      Swal.fire({ icon: "error", title: "Error", text: "No se pudo cargar el histórico de cuentas temporales." });
    }
    return [];
  }
};

/**
 * Cierra y archiva una cuenta temporal verificando en Firestore que su saldo
 * esté estrictamente en $0.00. Sus movimientos permanecen intactos en el historial.
 */
export const cerrarCuentaTemporal = async (uid, cuentaId, { notaCierre = "" } = {}) => {
  if (!uid || !cuentaId) return { ok: false, error: "Faltan datos de la cuenta." };
  const ref = doc(db, "usuarios", uid, "cuentas", cuentaId);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return { ok: false, error: "La cuenta ya no existe." };
    }
    const cuentaActual = leerCuenta(snap);
    const validacion = puedeCerrarCuentaTemporal(cuentaActual);
    if (!validacion.puede) {
      return { ok: false, error: validacion.motivo };
    }

    const ahora = Timestamp.now();
    const cambios = {
      activo: false,
      esTemporal: true,
      estadoTemporal: "cerrada",
      fechaCierre: ahora,
      notaCierre: String(notaCierre || "").trim(),
      fechaDeModificacion: ahora,
    };

    await updateDoc(ref, cambios);
    return {
      ok: true,
      cuenta: { ...cuentaActual, ...cambios },
    };
  } catch (error) {
    console.error("Error al cerrar cuenta temporal:", error);
    return { ok: false, error: "No se pudo cerrar la cuenta temporal. Intenta de nuevo." };
  }
};

/**
 * Reactiva una cuenta temporal archivada para volverla a ver en /home.
 */
export const reabrirCuentaTemporal = async (uid, cuentaId) => {
  if (!uid || !cuentaId) return { ok: false, error: "Faltan datos de la cuenta." };
  const ref = doc(db, "usuarios", uid, "cuentas", cuentaId);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return { ok: false, error: "La cuenta ya no existe." };
    }
    const cuentaActual = leerCuenta(snap);
    const ahora = Timestamp.now();
    const cambios = {
      activo: true,
      esTemporal: true,
      estadoTemporal: "activa",
      fechaCierre: null,
      fechaDeModificacion: ahora,
    };

    await updateDoc(ref, cambios);
    return {
      ok: true,
      cuenta: { ...cuentaActual, ...cambios },
    };
  } catch (error) {
    console.error("Error al reabrir cuenta temporal:", error);
    return { ok: false, error: "No se pudo reabrir la cuenta temporal. Intenta de nuevo." };
  }
};
