import { collection, doc, getDoc, getDocFromCache, getDocs, onSnapshot, setDoc } from "firebase/firestore"
import { db } from "./dbFirebase";
import { altaDeInstitucion } from "./instituciones";
import { altaDeCuenta } from "./cuentas";
import Swal from "sweetalert2";

/*
 * Primero la copia guardada: al reabrir la app el perfil sale sin esperar a la
 * red y `escucharPerfil` lo pone al día en cuanto responde el servidor.
 */
const leerPerfil = async (refDoc) => {
  const enCache = await getDocFromCache(refDoc).catch(() => null);
  return enCache?.exists() ? enCache : getDoc(refDoc);
};

export const obtenerUsuario = async (uid) => {
  try {
    const usuarioSnap = await leerPerfil(doc(db, "usuarios", uid));

    if (usuarioSnap.exists()) {
      return {
        ...usuarioSnap.data(),
        uid: uid
      };
    } else {
      return null;
    }
  } catch (error) {
    console.error("Ha sucedido un problema al obtener el usuario:", error);
    return null;
  }
};

/**
 * Escucha el perfil (nombre, foto, permisos y preferencias).
 * `confirmado` es false mientras solo se tenga la copia local.
 */
export const escucharPerfil = (uid, alCambiar, alError) => onSnapshot(
  doc(db, "usuarios", uid),
  { includeMetadataChanges: true },
  (snap) => alCambiar(snap.data() || {}, { confirmado: !snap.metadata.fromCache || !navigator.onLine }),
  (error) => {
    console.error("Error al escuchar el perfil:", error);
    alError?.(error);
  },
);

/*
 * El rol de super admin sale del token (custom claim), nunca del perfil: un
 * campo `superadmin` en Firestore se ignora. Esto solo decide qué se muestra;
 * lo que de verdad protege son las reglas de Firestore y el Worker.
 */
const esSuperAdminEnToken = async (usuarioAuth) => {
  try {
    const { claims } = await usuarioAuth.getIdTokenResult();
    return claims.superadmin === true;
  } catch {
    return false;
  }
};

export const obtenerPerfilAutenticado = async (usuarioAuth) => {
  const [perfil, superadmin] = await Promise.all([
    obtenerUsuario(usuarioAuth.uid),
    esSuperAdminEnToken(usuarioAuth),
  ]);
  if (!perfil) return null;
  return {
    ...perfil,
    superadmin,
    uid: usuarioAuth.uid,
    email: usuarioAuth.email || perfil.email || perfil.correo || "",
    correo: usuarioAuth.email || perfil.correo || perfil.email || "",
  };
};

/**
 * Lista los perfiles disponibles para asignar cobranza.
 * La regla de Firestore permite que usuarios autenticados lean estos perfiles,
 * pero los cambios de rol siguen estando fuera de este flujo.
 */
export const obtenerUsuarios = async () => {
  try {
    const snapshot = await getDocs(collection(db, "usuarios"));
    return snapshot.docs.map((documento) => ({
      uid: documento.id,
      ...documento.data(),
    }));
  } catch (error) {
    console.error("No se pudieron cargar los colaboradores:", error);
    return [];
  }
};

export const escucharUsuarios = (alCambiar, alError) => onSnapshot(
  collection(db, "usuarios"),
  (snap) => alCambiar(snap.docs.map((documento) => ({ uid: documento.id, ...documento.data() }))),
  alError,
);

export const crearUsuario = async (values, user) => {
  try {
    const ref = doc(db, "usuarios", user.uid);

    await setDoc(ref, {
      nombres: values.nombres,
      apellidos: values.apellidos,
      email: user.email || "",
      correo: user.email || "",
      imgPerfil: "imgPerfil1",
    }, { merge: true });

    const usuario = await obtenerUsuario(user.uid);
    const institucion = await altaDeInstitucion({ nombreInstitucion: "Efectivo" }, user.uid)
    await altaDeCuenta({ nombreCuenta: "Efectivo", institucionAsociada: institucion?.id, tipoDeCuenta: "efectivo" }, user.uid)

    return usuario;

  } catch (error) {
    console.error("Error al crear usuario:", error);
    Swal.fire({ icon: "error", title: "Error", text: "Ha sucedido un problema, trata de nuevo en 10 minutos." });
  }
}

/**
 * Mantiene el perfil de Firestore alineado con la cuenta de Authentication.
 *
 * Al vincular un método de acceso nuevo el correo de la cuenta puede cambiar,
 * y el documento de `usuarios` se quedaría con el anterior. Escribe con merge:
 * solo toca los campos indicados y nunca elimina el resto del perfil.
 */
export const sincronizarPerfilConAuth = async (uid, datosAuth = {}) => {
  if (!uid) return null;

  const cambios = {};
  if (datosAuth.email) {
    cambios.email = datosAuth.email;
    cambios.correo = datosAuth.email;
  }
  if (datosAuth.proveedores) cambios.proveedores = datosAuth.proveedores;
  if (typeof datosAuth.emailVerificado === "boolean") {
    cambios.emailVerificado = datosAuth.emailVerificado;
  }

  if (!Object.keys(cambios).length) return null;

  try {
    await setDoc(doc(db, "usuarios", uid), cambios, { merge: true });
    return cambios;
  } catch (error) {
    console.error("No se pudo sincronizar el perfil con Authentication:", error);
    return null;
  }
};
