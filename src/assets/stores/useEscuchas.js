import { useEffect } from "react";
import { compartirEscucha } from "../funciones/escuchas";
import { escucharCuentas } from "../funciones/firebase/cuentas";
import { escucharDespensa } from "../funciones/firebase/despensa";
import { escucharInstituciones } from "../funciones/firebase/instituciones";
import { escucharMovimientosMes } from "../funciones/firebase/movimientos";
import { escucharEstadoPareja } from "../funciones/firebase/pareja";
import { escucharPrestamos } from "../funciones/firebase/prestamos";
import { escucharPerfil } from "../funciones/firebase/usuario";
import { avisarError } from "../funciones/utils/avisos";
import { useAppStore } from "./useAppStore";

/*
 * Documentos a la escucha cuyo resultado vive en useAppStore, porque lo leen
 * varias pantallas y el asistente. Lo que usa una sola pantalla va con useEnVivo.
 */

const store = () => useAppStore.getState();

export const claveDespensa = (uid) => `despensa/${uid}`;

/* Lo que toda la app necesita mientras haya sesión. */
export const useSesionEnVivo = (uid, correo) => {
  useEffect(() => {
    if (!uid) return undefined;
    const soltar = [
      compartirEscucha(`perfil/${uid}`, (alCaer) => escucharPerfil(uid, store().recibirPerfil, () => {
        useAppStore.setState({ preferenciasCargadas: true });
        alCaer();
      })),
      compartirEscucha(`cuentas/${uid}`, (alCaer) => escucharCuentas(uid, store().recibirCuentas, (error) => {
        if (error?.code !== "permission-denied") avisarError("No se pudieron cargar tus cuentas.");
        alCaer();
      })),
      compartirEscucha(`instituciones/${uid}`, (alCaer) => (
        escucharInstituciones(uid, store().setInstituciones, alCaer)
      )),
    ];
    return () => soltar.forEach((cerrar) => cerrar());
  }, [uid]);

  useEffect(() => {
    if (!uid) return undefined;
    return compartirEscucha(`pareja/${uid}/${correo}`, (alCaer) => (
      escucharEstadoPareja(uid, correo, store().recibirPareja, () => {
        store().fallarPareja();
        alCaer();
      })
    ));
  }, [uid, correo]);
};

/** @param claves Meses YYYYMM; quedan en `movimientos[clave]`. */
export const useMovimientosEnVivo = (uid, claves) => {
  const lista = claves.join();

  useEffect(() => {
    if (!uid || !lista) return undefined;
    const soltar = lista.split(",").map((clave) => compartirEscucha(`movimientos/${uid}/${clave}`, (alCaer) => (
      escucharMovimientosMes(
        uid,
        clave,
        (movimientos) => store().setMovimientos((previo) => ({ ...previo, [clave]: movimientos })),
        () => {
          // Sin esto la pantalla se quedaría cargando.
          store().setMovimientos((previo) => (previo?.[clave] ? previo : { ...previo, [clave]: [] }));
          avisarError("No se pudieron cargar los movimientos.");
          alCaer();
        },
      )
    )));
    return () => soltar.forEach((cerrar) => cerrar());
  }, [uid, lista]);
};

export const usePrestamosEnVivo = (uid) => {
  useEffect(() => {
    if (!uid) return undefined;
    return compartirEscucha(`prestamos/${uid}`, (alCaer) => escucharPrestamos(
      uid,
      (prestamos) => store().recibirPrestamos(uid, prestamos),
      () => {
        if (!store().prestamosPorUsuario[`${uid}_false`]) store().recibirPrestamos(uid, { propios: [], asignados: [] });
        alCaer();
      },
    ));
  }, [uid]);
};

export const useDespensaEnVivo = (uid) => {
  useEffect(() => {
    if (!uid) return undefined;
    return compartirEscucha(claveDespensa(uid), (alCaer) => escucharDespensa(
      uid,
      (despensa) => store().setDespensaUsuario(uid, despensa),
      (error) => {
        avisarError("No se pudo cargar la despensa", error);
        store().setDespensaUsuario(uid, store().despensaPorUsuario[uid] || { catalogo: null, inventario: null });
        alCaer();
      },
    ));
  }, [uid]);
};
