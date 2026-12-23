import styled, { css } from "styled-components";
import { MEDIA_MOVIL } from "./responsivoEstilos";

/*
 * Cifras de resumen en una sola franja blanca separada por líneas. Las tarjetas
 * con cabecera morada (CardResumenCuenta) siguen siendo el resumen principal de
 * Inicio, Ahorros, Ingresos, Movimientos y Préstamos.
 *
 * cifras: [{ etiqueta, valor, detalle, tono: "bien" | "mal" | "aviso", onClick, activa }]
 */
const TONOS = { bien: "var(--colorVerde)", mal: "var(--colorRojo)", aviso: "#92610a" };

const Franja = styled.div`
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  display: grid;
  grid-template-columns: repeat(${({ $n }) => $n}, minmax(0, 1fr));
  gap: 1px;
  border: 1px solid rgba(83, 59, 143, .16);
  border-radius: 14px;
  background: rgba(83, 59, 143, .12);
  overflow: hidden;

  ${MEDIA_MOVIL} {
    grid-template-columns: repeat(2, minmax(0, 1fr));

    /* Con número impar, la primera ocupa el renglón completo. */
    ${({ $n }) => $n % 2 === 1 && $n > 1 && css`& > :first-child { grid-column: 1 / -1; }`}
    ${({ $n }) => $n === 1 && css`grid-template-columns: minmax(0, 1fr);`}

    /* Compacta: todas en un renglón, para cifras cortas. */
    ${({ $compacta, $n }) => $compacta && css`
      grid-template-columns: repeat(${$n}, auto);
      & > :first-child { grid-column: auto; }
      & > * { padding: 8px 9px; }
      & span { font-size: 11.5px; white-space: nowrap; }
      & strong { font-size: 15.5px; }
    `}
  }
`;

const Celda = styled.div`
  min-width: 0;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 1px;
  padding: 12px 16px;
  border: 0;
  background: ${({ $activa }) => ($activa ? "#f2effd" : "#fff")};
  color: #211b38;
  font: inherit;
  text-align: left;
  transition: background-color .15s ease;

  span { color: #665b76; font-size: 12.5px; font-weight: 600; }

  strong {
    color: ${({ $tono }) => TONOS[$tono] || "#211b38"};
    font-size: 19px;
    font-weight: 800;
    line-height: 1.25;
    letter-spacing: -0.01em;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }

  small { color: #746a86; font-size: 12px; }

  &:is(button) { cursor: pointer; }
  &:is(button):hover { background: #f7f5fe; }
  &:is(button):focus-visible { outline: 2px solid var(--colorMorado); outline-offset: -2px; }

  ${MEDIA_MOVIL} {
    padding: 10px 13px;
    strong { font-size: 17px; }
  }
`;

export const FranjaCifras = ({ cifras = [], compacta = false, ...resto }) => {
  const visibles = cifras.filter(Boolean);
  if (!visibles.length) return null;

  return (
    <Franja $n={visibles.length} $compacta={compacta} {...resto}>
      {visibles.map(({ etiqueta, valor, detalle, tono, onClick, activa }) => (
        <Celda
          key={etiqueta}
          as={onClick ? "button" : "div"}
          type={onClick ? "button" : undefined}
          onClick={onClick}
          aria-pressed={onClick ? Boolean(activa) : undefined}
          $tono={tono}
          $activa={activa}
        >
          <span>{etiqueta}</span>
          <strong>{valor}</strong>
          {detalle && <small>{detalle}</small>}
        </Celda>
      ))}
    </Franja>
  );
};
