import { collection, query, doc, addDoc, where, updateDoc, onSnapshot } from "firebase/firestore";
import { db } from "./dbFirebase";
import Swal from "sweetalert2";

export const altaDeInstitucion = async (values, uid) => {
  const ref = collection(db, "usuarios", uid, "instituciones");
  try {
    const valuesAEnviar = {
      nombre: values.nombreInstitucion,
      activo: true
    };
    const docRef = await addDoc(ref, valuesAEnviar);
    return { id: docRef.id, ...valuesAEnviar };
  } catch {
    Swal.fire({ icon: "error", title: "Error", text: "Error al agregar institución, trate de nuevo." });
    return null;
  }
}

export const eliminarInstitucion = async (uid, institucionId) => {
  try {
    const ref = doc(db, "usuarios", uid, "instituciones", institucionId);

    await updateDoc(ref, {
      activo: false
    });

    return true;
  } catch {
    Swal.fire({ icon: "error", title: "Error", text: "Error al eliminar la institución." });
    return false;
  }
};

export const actualizarInstitucion = async (uid, institucionId, values) => {
  try {
    const nombre = String(values?.nombreInstitucion || "").trim();
    if (!nombre) return false;

    const ref = doc(db, "usuarios", uid, "instituciones", institucionId);
    await updateDoc(ref, { nombre });

    return { id: institucionId, nombre, activo: true };
  } catch (error) {
    console.error("Error al actualizar la instituci\u00f3n:", error);
    Swal.fire({ icon: "error", title: "Error", text: "Error al actualizar la instituci\u00f3n." });
    return false;
  }
};

export const escucharInstituciones = (uid, alCambiar, alError) => {
  const q = query(collection(db, "usuarios", uid, "instituciones"), where("activo", "==", true));
  return onSnapshot(
    q,
    (snap) => alCambiar(snap.docs.map((item) => ({ id: item.id, ...item.data() }))),
    (error) => {
      console.error("Error al escuchar instituciones:", error);
      alError?.(error);
    },
  );
};
