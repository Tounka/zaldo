import { collection, getDocs, query, doc, addDoc, Timestamp, where, updateDoc, onSnapshot } from "firebase/firestore";
import { db } from "./dbFirebase";
import { obtenerPeriodoActual } from "../utils/tarjetasCredito";
import Swal from "sweetalert2";
import { convertirValorLiquidez } from "../utils/cuentas";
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
    let cuentaAEnviar = {
      nombre: values.nombreCuenta,
      tipoDeCuenta: values.tipoDeCuenta,
      institucionAsociada: values.institucionAsociada,
      fechaDeCreacion: fechaActual,
      fechaDeModificacion: fechaActual,
      activo: true,
      saldoALaFecha: 0,
      esLiquida,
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
