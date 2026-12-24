import { useLayoutEffect, useRef } from "react";
import { animate } from "framer-motion";
import { formatearMonedaSegunPreferencia } from "../../funciones/utils/moneda";

/*
 * Una cifra que rueda de su valor anterior al nuevo, para que se note cuando
 * cambia sola (otro dispositivo, el asistente). Al volver a la pantalla sale completa.
 */
export const CifraViva = ({ valor, formato = formatearMonedaSegunPreferencia }) => {
  const nodo = useRef(null);
  const mostrado = useRef(valor);
  const formatoRef = useRef(formato);
  formatoRef.current = formato;

  // Layout: con un efecto normal se alcanzaba a ver el valor final antes de rodar.
  useLayoutEffect(() => {
    const desde = Number(mostrado.current);
    const hasta = Number(valor);
    if (desde === hasta || !Number.isFinite(desde) || !Number.isFinite(hasta)) {
      mostrado.current = valor;
      return undefined;
    }
    const pintar = (actual) => {
      mostrado.current = actual;
      if (nodo.current) nodo.current.textContent = formatoRef.current(actual);
    };
    pintar(desde);
    const animacion = animate(desde, hasta, {
      duration: 0.6,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: pintar,
      onComplete: () => pintar(hasta),
    });
    return () => animacion.stop();
  }, [valor]);

  // El texto lo cambia la animación; con `key` React lo repone si cambia el formato.
  const texto = formato(valor);
  return <span ref={nodo} key={texto}>{texto}</span>;
};
