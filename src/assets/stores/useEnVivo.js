import { useEffect, useRef } from "react";
import { create } from "zustand";
import { compartirEscucha } from "../funciones/escuchas";

/* Última versión de cada consulta en vivo que solo usa una pantalla. */
export const useVivosStore = create(() => ({}));

const publicar = (clave, cambios) => useVivosStore.setState((estado) => ({
  [clave]: { ...estado[clave], ...cambios },
}));

/**
 * Mantiene una consulta de Firestore a la escucha mientras el componente vive.
 * Al volver a la pantalla se ve lo último conocido y se actualiza solo.
 * @param clave     Identifica la consulta; vacía = todavía no escuchar.
 * @param escuchar  (alCambiar, alError) => detener
 * @returns { datos, cargando, error, confirmado }  datos = undefined hasta la primera respuesta.
 */
export const useEnVivo = (clave, escuchar) => {
  const escucharRef = useRef(escuchar);
  escucharRef.current = escuchar;

  useEffect(() => {
    if (!clave) return undefined;
    return compartirEscucha(clave, (alCaer) => escucharRef.current(
      (datos, meta) => publicar(clave, { datos, error: null, confirmado: meta?.confirmado ?? true }),
      (error) => {
        console.error(`Error al escuchar ${clave}:`, error);
        publicar(clave, { error });
        alCaer();
      },
    ));
  }, [clave]);

  const estado = useVivosStore((vivos) => (clave ? vivos[clave] : undefined));
  return {
    datos: estado?.datos,
    cargando: !estado,
    error: estado?.error || null,
    confirmado: Boolean(estado?.confirmado),
  };
};
