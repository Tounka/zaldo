import { useEffect, useRef, useState } from "react";

const NINGUNO = new Set();
const MAXIMO = 5;

/**
 * Ids que aparecieron con la lista ya en pantalla, para resaltarlos un momento.
 * @param lista     Elementos con `id`; undefined mientras carga.
 * @param contexto  Al cambiar (otro mes) la lista es otra y nada cuenta como nuevo.
 */
export const useRecienLlegados = (lista, contexto) => {
  const [nuevos, setNuevos] = useState(NINGUNO);
  const previo = useRef({});

  useEffect(() => {
    if (!lista) return;
    const ids = new Set(lista.map((item) => item.id));
    const antes = previo.current;
    previo.current = { contexto, ids };
    if (antes.contexto !== contexto) {
      setNuevos(NINGUNO);
      return;
    }
    const llegados = [...ids].filter((id) => !antes.ids.has(id));
    // Muchos de golpe es una carga, no algo que la persona deba notar.
    if (llegados.length && llegados.length <= MAXIMO) setNuevos(new Set(llegados));
  }, [lista, contexto]);

  useEffect(() => {
    if (!nuevos.size) return undefined;
    const espera = setTimeout(() => setNuevos(NINGUNO), 2400);
    return () => clearTimeout(espera);
  }, [nuevos]);

  return nuevos;
};
