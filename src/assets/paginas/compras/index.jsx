import { EncabezadoPagina } from "../../componentes/genericos/encabezadoPagina";
import styled, { keyframes } from "styled-components";
import { ComprasPlaneadas } from "../movimientos/comprasPlaneadas";

const fadeUp = keyframes`
  from { opacity: 0; transform: translateY(14px); }
  to   { opacity: 1; transform: translateY(0); }
`;

const Contenedor = styled.main`
  width: 100%;
  min-height: 80dvh;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 40px;
  animation: ${fadeUp} 0.35s ease;
`;

export const PaginaPlanearCompras = () => (
  <Contenedor>
    <EncabezadoPagina titulo="Planear compras" />
    <ComprasPlaneadas />
  </Contenedor>
);
