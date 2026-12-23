import { useEffect, useState } from "react";
import { BREAKPOINT_RIEL } from "./responsivoEstilos";

const CONSULTA = `(min-width: ${BREAKPOINT_RIEL}px)`;

/* true cuando cabe el riel lateral; por debajo se queda la barra superior. */
export const useEsEscritorio = () => {
  const [esEscritorio, setEsEscritorio] = useState(
    () => typeof window !== "undefined" && Boolean(window.matchMedia?.(CONSULTA).matches)
  );

  useEffect(() => {
    const consulta = window.matchMedia?.(CONSULTA);
    if (!consulta) return undefined;
    const alCambiar = () => setEsEscritorio(consulta.matches);
    alCambiar();
    consulta.addEventListener("change", alCambiar);
    return () => consulta.removeEventListener("change", alCambiar);
  }, []);

  return esEscritorio;
};
