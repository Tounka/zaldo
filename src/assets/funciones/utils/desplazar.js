import { animate } from "framer-motion";

/*
 * `behavior: "smooth"` se vuelve un salto cuando el sistema pide reducir
 * movimiento; esto se desliza siempre.
 */
const deslizar = (elemento, propiedad, destino) => {
  const desde = elemento[propiedad];
  if (Math.abs(desde - destino) < 1) return;
  animate(desde, destino, {
    duration: 0.32,
    ease: [0.16, 1, 0.3, 1],
    onUpdate: (valor) => { elemento[propiedad] = valor; },
  });
};

export const deslizarAlFinal = (lista) => {
  if (lista) deslizar(lista, "scrollTop", lista.scrollHeight - lista.clientHeight);
};

/* Centra una pestaña en su barra horizontal, sin mover la página. */
export const centrarPestana = (pestana) => {
  const barra = pestana.parentElement;
  const maximo = barra.scrollWidth - barra.clientWidth;
  if (maximo <= 0) return;
  const a = pestana.getBoundingClientRect();
  const b = barra.getBoundingClientRect();
  const centro = barra.scrollLeft + a.left - b.left - (b.width - a.width) / 2;
  deslizar(barra, "scrollLeft", Math.min(maximo, Math.max(0, centro)));
};
