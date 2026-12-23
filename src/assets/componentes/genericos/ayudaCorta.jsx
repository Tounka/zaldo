import styled from "styled-components";
import { FaQuestion } from "react-icons/fa";

/*
 * Explicación que solo aparece al tocar el "?". Es <details>, así que funciona
 * igual con dedo, ratón y teclado. `$clara` es para fondos oscuros.
 */
const Detalle = styled.details`
  display: contents;

  summary {
    position: relative;
    flex: 0 0 auto;
    width: 22px;
    height: 22px;
    display: grid;
    place-items: center;
    border: 1px solid ${({ $clara }) => ($clara ? "rgba(255, 255, 255, .5)" : "rgba(83, 59, 143, .35)")};
    border-radius: 50%;
    color: ${({ $clara }) => ($clara ? "#fff" : "var(--colorMorado)")};
    font-size: 10px;
    list-style: none;
    cursor: pointer;
  }

  summary::-webkit-details-marker { display: none; }
  /* Área táctil mayor que el círculo. */
  summary::before { content: ""; position: absolute; inset: -10px; }
  summary:focus-visible { outline: 2px solid ${({ $clara }) => ($clara ? "#fff" : "var(--colorMorado)")}; outline-offset: 2px; }

  p {
    flex: 1 0 100%;
    margin: 0;
    color: ${({ $clara }) => ($clara ? "rgba(255, 255, 255, .9)" : "#4b4162")};
    font-size: 13px;
    font-weight: 400;
    line-height: 1.45;
    letter-spacing: 0;
  }
`;

/* Va dentro de un contenedor flex con wrap: el texto baja a su propia línea. */
export const AyudaCorta = ({ children, clara = false }) => (
  <Detalle $clara={clara}>
    <summary aria-label="Ver explicación"><FaQuestion aria-hidden="true" /></summary>
    <p>{children}</p>
  </Detalle>
);
