import { css } from "styled-components";

/* Corte entre celular y escritorio para las piezas de responsivo.jsx. */
export const BREAKPOINT_MOVIL = 680;
export const MEDIA_MOVIL = `@media (max-width: ${BREAKPOINT_MOVIL}px)`;
export const MEDIA_ESCRITORIO = `@media (min-width: ${BREAKPOINT_MOVIL + 1}px)`;

/* Desde aquí el menú es el riel lateral. El mismo número está en index.css. */
export const BREAKPOINT_RIEL = 1025;
export const MEDIA_RIEL = `@media (min-width: ${BREAKPOINT_RIEL}px)`;

/* Para colgarlo de cualquier styled component: ${ocultarEnMovil} */
export const ocultarEnMovil = css`
  ${MEDIA_MOVIL} {
    display: none !important;
  }
`;
