import { useEffect, useRef } from "react";

/*
 * Prepara un formulario una sola vez por `clave`. Lo que llegue en vivo después
 * (saldos, movimientos de la otra persona) no borra lo que se está escribiendo.
 */
export const useAlAbrir = (clave, iniciar) => {
  const iniciarRef = useRef(iniciar);
  iniciarRef.current = iniciar;

  useEffect(() => {
    if (clave) iniciarRef.current();
  }, [clave]);
};
