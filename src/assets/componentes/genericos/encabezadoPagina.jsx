import styled from "styled-components";
import { MEDIA_MOVIL, MEDIA_RIEL } from "./responsivoEstilos";

/*
 * Encabezado único de las secciones: título morado a la izquierda y controles a
 * la derecha. No admite descripción a propósito.
 */
const Contenedor = styled.header`
  width: 100%;
  min-width: 0;
  min-height: 40px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 16px;
`;

const Grupo = styled.div`
  min-width: 0;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 12px;
`;

export const TituloPagina = styled.h1`
  margin: 0;
  color: var(--colorMorado);
  font-size: 26px;
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.02em;
  text-wrap: balance;

  ${MEDIA_RIEL} { font-size: 34px; letter-spacing: -0.03em; }
  ${MEDIA_MOVIL} { font-size: 21px; }
`;

const Controles = styled.div`
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  margin-left: auto;
`;

export const EncabezadoPagina = ({ titulo, junto = null, children, ...resto }) => (
  <Contenedor {...resto}>
    <Grupo>
      <TituloPagina>{titulo}</TituloPagina>
      {junto}
    </Grupo>
    {children && <Controles>{children}</Controles>}
  </Contenedor>
);
