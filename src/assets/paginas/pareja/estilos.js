import styled, { keyframes } from "styled-components";
import { SelectVisual } from "../../componentes/genericos/SelectVisual";
import { BREAKPOINT_RIEL, MEDIA_MOVIL, MEDIA_RIEL } from "../../componentes/genericos/responsivoEstilos";

const fadeUp = keyframes`
  from { opacity: 0; transform: translateY(14px); }
  to   { opacity: 1; transform: translateY(0); }
`;

export const PaginaContenedor = styled.div`
  width: 100%;
  min-height: 80dvh;
  display: flex;
  flex-direction: column;
  gap: 16px;
  animation: ${fadeUp} 0.3s ease;
  padding-bottom: 48px;
`;

export const ControlPeriodo = styled.div`
  display: inline-flex;
  align-items: center;
  height: 38px;
  padding: 0 3px;
  border: 1px solid rgba(83, 59, 143, 0.18);
  border-radius: 11px;
  background: #ffffff;
  color: var(--colorMorado);

  button {
    width: 32px;
    height: 32px;
    display: grid;
    place-items: center;
    border: none;
    border-radius: 8px;
    background: none;
    color: inherit;
    font-size: 12px;
    cursor: pointer;
  }

  button:hover { background: rgba(83, 59, 143, 0.08); }
  button:focus-visible { outline: 2px solid var(--colorMorado); outline-offset: -2px; }

  span {
    min-width: 116px;
    font-size: 13px;
    font-weight: 700;
    text-align: center;
  }
`;

const FONDOS_BOTON = { verde: "var(--colorVerde)", rojo: "var(--colorRojo)" };

export const BtnPrimario = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 38px;
  padding: 0 14px;
  border: 1px solid transparent;
  border-radius: 11px;
  background: ${({ $tono }) => FONDOS_BOTON[$tono] || "var(--colorMorado)"};
  color: #ffffff;
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: filter 0.15s ease;

  svg { font-size: 12px; flex-shrink: 0; }
  &:hover:not(:disabled) { filter: brightness(0.9); }
  &:focus-visible { outline: 2px solid var(--colorMorado); outline-offset: 2px; }
  &:disabled { opacity: 0.55; cursor: not-allowed; }
`;

export const BtnSecundario = styled(BtnPrimario)`
  border-color: ${({ $peligro }) => ($peligro ? "rgba(219, 43, 57, 0.35)" : "rgba(83, 59, 143, 0.22)")};
  background: #ffffff;
  color: ${({ $peligro }) => ($peligro ? "var(--colorRojo)" : "var(--colorMorado)")};

  &:hover:not(:disabled) { filter: none; background: ${({ $peligro }) => ($peligro ? "#fdf1f2" : "#f5f2fc")}; }
`;

export const BtnTexto = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 0 6px;
  border: none;
  border-radius: 8px;
  background: none;
  color: var(--colorMorado);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;

  svg { font-size: 11px; }
  &:hover { background: rgba(83, 59, 143, 0.08); }
  &:focus-visible { outline: 2px solid var(--colorMorado); }
`;

/* En celular las acciones del encabezado bajan a su propio renglón. */
export const AccionesPareja = styled.div`
  display: flex;
  gap: 8px;

  ${MEDIA_MOVIL} {
    width: calc(100vw - 24px);
    > button { flex: 1 1 auto; padding: 0 8px; white-space: nowrap; }
  }
`;

/* Lo que requiere atención: un renglón por asunto, con su botón a la derecha. */
export const ListaAvisos = styled.section`
  border: 1px solid rgba(83, 59, 143, 0.16);
  border-radius: 14px;
  background: #ffffff;
  overflow: hidden;
`;

export const Aviso = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 14px;
  padding: 11px 14px 11px 16px;
  color: #211b38;

  & + & { border-top: 1px solid rgba(83, 59, 143, 0.1); }

  > div:first-child { flex: 1 1 210px; min-width: 0; }
  strong { display: block; font-size: 15px; font-weight: 700; line-height: 1.35; font-variant-numeric: tabular-nums; }
  small { color: #665b76; font-size: 12.5px; }
`;

export const AccionesAviso = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
`;

export const BarraTabs = styled.nav`
  display: flex;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar { display: none; }

  ${MEDIA_MOVIL} {
    margin: 0 -12px;
    padding: 0 12px;
  }
`;

export const TabBtn = styled.button`
  flex: 0 0 auto;
  min-height: 38px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 0 14px;
  border: 1px solid ${({ $activo }) => ($activo ? "var(--colorMorado)" : "rgba(83, 59, 143, 0.2)")};
  border-radius: 999px;
  background: ${({ $activo }) => ($activo ? "var(--colorMorado)" : "#ffffff")};
  color: ${({ $activo }) => ($activo ? "#ffffff" : "#433463")};
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;

  svg { font-size: 12px; }
  b { font-weight: 800; opacity: 0.75; }
  &:hover { background: ${({ $activo }) => ($activo ? "var(--colorMorado)" : "#f2effd")}; }
  &:focus-visible { outline: 2px solid var(--colorMorado); outline-offset: -3px; }

  ${MEDIA_MOVIL} { min-height: 40px; }
`;

export const TarjetasResumen = styled.section`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;

  ${MEDIA_MOVIL} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }
`;

export const BotonTarjeta = styled.button`
  min-width: 0;
  padding: 0;
  border: none;
  border-radius: 15px;
  background: none;
  font: inherit;
  cursor: pointer;

  &:hover { box-shadow: 0 0 0 2px rgba(83, 59, 143, 0.28); }
  &:focus-visible { outline: 2px solid var(--colorMorado); outline-offset: 2px; }

  @media (max-width: 800px) { border-radius: 9px; }
`;

export const Columnas = styled.div`
  display: grid;

  /* Apiladas, los saldos de cada quien van antes que las cuentas. */
  @media (max-width: ${BREAKPOINT_RIEL - 1}px) { > section { order: ${({ $enOrden }) => ($enOrden ? 0 : -1)}; } }

  grid-template-columns: minmax(0, 1fr);
  align-items: start;
  gap: 16px;

  ${MEDIA_RIEL} { grid-template-columns: minmax(0, 1fr) clamp(290px, 25vw, 360px); }
`;

export const Columna = styled.div`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

export const TarjetaPanel = styled.section`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 18px;
  border: 1px solid rgba(83, 59, 143, 0.14);
  border-radius: 14px;
  background: #ffffff;

  ${MEDIA_MOVIL} { padding: 12px 14px; }
`;

export const PanelHeader = styled.div`
  min-height: 34px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;

  h2 {
    margin: 0;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    color: var(--colorMorado);
    font-size: 17px;
    font-weight: 800;
    line-height: 1.25;
  }
`;

export const AccionesPanel = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
`;

export const GridDosColumnas = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;

  @media (max-width: 820px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

export const TarjetaMiembro = styled.div`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border: 1px solid rgba(83, 59, 143, 0.16);
  border-radius: 12px;
  background: #ffffff;
`;

export const FilaMetrica = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 13px;
  color: #3f3557;

  span:first-child {
    color: #675e7c;
  }

  strong {
    font-weight: 800;
    color: ${({ $color }) => $color || "#1f1635"};
  }
`;

export const BarraProgresoTrack = styled.div`
  width: 100%;
  height: 8px;
  border-radius: 999px;
  background: #e9e4f5;
  overflow: hidden;
`;

export const BarraProgresoFill = styled.div`
  height: 100%;
  width: ${({ $pct }) => `${Math.min(100, Math.max(0, Number($pct) || 0))}%`};
  border-radius: 999px;
  background: ${({ $color }) => $color || "var(--colorMorado)"};
  transition: width 0.3s ease;
`;

export const ListaRenglones = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const RenglonMovimiento = styled.li`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 9px 0;

  & + & { border-top: 1px solid rgba(83, 59, 143, 0.1); }

  > strong {
    flex-shrink: 0;
    font-size: 14px;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }

  ${MEDIA_MOVIL} {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 0 10px;

    > :first-child, > :nth-child(2) { grid-row: 1 / span 2; }
    > strong { grid-column: 3; text-align: right; }
    > :last-child:not(strong) { grid-column: 3; justify-self: end; }
  }
`;

export const IconoMovimiento = styled.span`
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border: 1px solid rgba(83, 59, 143, 0.16);
  border-radius: 10px;
  background: #f6f4fb;
  color: var(--colorMorado);
  font-size: 14px;
  overflow: hidden;

  img { width: 100%; height: 100%; object-fit: cover; display: block; }
`;

export const InfoMovimiento = styled.div`
  flex: 1 1 auto;
  min-width: 0;

  b {
    display: block;
    color: #211b38;
    font-size: 14px;
    font-weight: 700;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
`;

export const MetaMovimiento = styled.div`
  color: #6b6182;
  font-size: 12.5px;
  line-height: 1.4;
  overflow-wrap: anywhere;
`;

export const PillEstado = styled.span`
  flex-shrink: 0;
  color: ${({ $color }) => $color || "#665b76"};
  font-size: 12.5px;
  font-weight: 700;
`;

export const GrupoAccionesMini = styled.div`
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 2px;
`;

export const BtnMini = styled.button`
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border: none;
  border-radius: 9px;
  background: none;
  color: ${({ $danger }) => ($danger ? "var(--colorRojo)" : "var(--colorMorado)")};
  font-size: 13px;
  cursor: pointer;

  &:hover { background: ${({ $danger }) => ($danger ? "#fdf1f2" : "#f2effd")}; }
  &:focus-visible { outline: 2px solid currentColor; outline-offset: -2px; }
`;

/* Barras de cuenta: las mismas de Inicio (nombre a la izquierda, monto en flecha). */
export const FilaCuenta = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 2px 6px;

  > small { grid-column: 1 / -1; padding: 0 2px; color: #6b6182; font-size: 12.5px; }
`;

export const BarraCuenta = styled.div`
  height: 42px;
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(112px, 1fr);
  gap: 8px;

  button {
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 12px;
    border: none;
    border-radius: 4px;
    background: ${({ $color }) => $color};
    color: #ffffff;
    font: inherit;
    text-align: left;
    white-space: nowrap;
    cursor: pointer;
    transition: filter 0.15s ease;
  }

  button:hover { filter: brightness(1.1); }
  button:focus-visible { outline: 2px solid #ffffff; outline-offset: -4px; }

  b { font-size: 15px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; }
  span { font-size: 12px; overflow: hidden; text-overflow: ellipsis; }

  button:last-child {
    justify-content: center;
    padding: 0 8px 0 20px;
    clip-path: polygon(0 0, 15px 50%, 0 100%, 100% 100%, 100% 0);
    font-size: 15px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  ${MEDIA_MOVIL} {
    grid-template-columns: minmax(0, 1.2fr) minmax(104px, 1fr);
    b, button:last-child { font-size: 13.5px; }
    span { display: none; }
  }
`;

export const Cuadre = styled.p`
  margin: 0;
  padding-top: 10px;
  display: flex;
  flex-wrap: wrap;
  gap: 2px 18px;
  border-top: 1px solid rgba(83, 59, 143, 0.12);
  color: #665b76;
  font-size: 13px;

  strong { color: ${({ $color }) => $color || "#211b38"}; font-variant-numeric: tabular-nums; }
`;

export const PersonaFondo = styled.div`
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-top: 10px;
  border-top: 1px solid rgba(83, 59, 143, 0.12);

  > div:first-child {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    color: #211b38;
    font-size: 14px;
    font-weight: 700;
  }

  strong { font-weight: 800; font-variant-numeric: tabular-nums; }
  small { color: #665b76; font-size: 12.5px; }
`;

export const CampoGrupo = styled.label`
  display: flex;
  flex-direction: column;
  gap: 5px;
  width: 100%;

  span {
    font-size: 13px;
    font-weight: 600;
    color: #211b38;
  }
`;

export const InputCampo = styled.input`
  width: 100%;
  min-height: 42px;
  box-sizing: border-box;
  padding: 8px 12px;
  border-radius: 11px;
  border: 1px solid rgba(83, 59, 143, 0.24);
  background: #ffffff;
  color: #1f1635;
  font: inherit;
  font-size: 14px;

  &:focus {
    outline: none;
    border-color: var(--colorMorado);
    box-shadow: 0 0 0 3px rgba(83, 59, 143, 0.12);
  }
`;

export const SelectCampo = SelectVisual;

export const CajaResumenModal = styled.div`
  border-radius: 12px;
  padding: 12px 14px;
  background: #f6f4fb;
  border: 1px solid rgba(83, 59, 143, 0.14);
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12.5px;
  color: #2f2349;
`;

export const EstadoVacio = styled.div`
  text-align: center;
  padding: 28px 16px;
  color: #6b6182;
  font-size: 13.5px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
`;

export const CodigoChip = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border-radius: 10px;
  border: 1.5px dashed var(--colorMorado);
  background: #ffffff;
  color: var(--colorMorado);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 15px;
  font-weight: 800;
  letter-spacing: 0.14em;
  cursor: pointer;

  &:hover {
    background: #f5f3ff;
  }
`;

export const TablaSimple = styled.div`
  width: 100%;
  overflow-x: auto;

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }

  th, td {
    padding: 9px 8px;
    border-bottom: 1px solid rgba(83, 59, 143, 0.1);
    color: #211b38;
    text-align: right;
    white-space: nowrap;
  }

  th { color: #665b76; font-size: 12.5px; font-weight: 600; }
  tbody th { color: #4b4162; font-weight: 500; white-space: normal; }
  th:first-child, td:first-child { padding-left: 0; text-align: left; }
  th:last-child, td:last-child { padding-right: 0; }
  tbody tr:last-child > * { border-bottom: none; }
  .total > * { font-weight: 800; }
  small { display: block; color: #665b76; font-size: 12px; }
`;

export const CorteItem = styled.article`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 0;

  & + & { border-top: 1px solid rgba(83, 59, 143, 0.12); }
  h3 { margin: 0; color: #211b38; font-size: 15px; font-weight: 700; }
  > small, header small { color: #665b76; font-size: 12.5px; }

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px 12px;
  }

  summary {
    width: fit-content;
    padding: 4px 0;
    color: var(--colorMorado);
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
  }
`;

export const CheckboxFila = styled.label`
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 11px;
  border: 1px solid rgba(83, 59, 143, 0.18);
  background: #faf9fe;
  cursor: pointer;
  font-size: 12.5px;
  color: #2b1f47;

  input {
    margin-top: 2px;
    accent-color: var(--colorMorado);
    width: 16px;
    height: 16px;
    flex-shrink: 0;
  }
`;

export const MontoHeroPareja = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  height: 56px;
  padding: 0 16px;
  border: 2px solid #cbd5e1;
  border-radius: 14px;
  background: #ffffff;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;

  &:focus-within {
    border-color: #533b8f;
    box-shadow: 0 0 0 4px rgba(83, 59, 143, 0.14);
  }

  span.moneda {
    font-size: 24px;
    font-weight: 800;
    color: #533b8f;
  }

  input {
    width: 100%;
    border: none;
    outline: none;
    background: transparent;
    font-size: 25px;
    font-weight: 800;
    color: #0f172a;
    font-family: "SF Mono", "Fira Code", ui-monospace, monospace;

    &::placeholder {
      color: #cbd5e1;
    }
  }
`;

export const FilaFechaPareja = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
`;

export const ChipFechaPareja = styled.button`
  padding: 6px 11px;
  border: 1px solid ${({ $activo }) => ($activo ? "#533b8f" : "#cbd5e1")};
  border-radius: 999px;
  background: ${({ $activo }) => ($activo ? "#f2effd" : "#ffffff")};
  color: ${({ $activo }) => ($activo ? "#432d79" : "#64748b")};
  font: inherit;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  transition: 0.15s ease; transition-property: var(--animables);

  &:hover {
    border-color: #533b8f;
  }
`;

export const InputFechaPareja = styled.input`
  flex: 1 1 130px;
  min-width: 0;
  height: 34px;
  padding: 0 10px;
  border: 1px solid #cbd5e1;
  border-radius: 9px;
  background: #f8fafc;
  color: #0f172a;
  font: inherit;
  font-size: 12px;
  outline: none;

  &:focus {
    border-color: #533b8f;
    background: #ffffff;
    box-shadow: 0 0 0 3px rgba(83, 59, 143, 0.12);
  }
`;

export const GrupoPillsPareja = styled.div`
  display: grid;
  grid-template-columns: repeat(${({ $cols = 2 }) => $cols}, minmax(0, 1fr));
  gap: 8px;

  @media (max-width: 480px) {
    grid-template-columns: ${({ $cols = 2 }) => ($cols > 2 ? "1fr" : "repeat(2, minmax(0, 1fr))")};
  }
`;

export const PillOpcionPareja = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 38px;
  padding: 6px 10px;
  border: 1px solid ${({ $activo }) => ($activo ? "#533b8f" : "#cbd5e1")};
  border-radius: 10px;
  background: ${({ $activo }) => ($activo ? "#ede9fe" : "#ffffff")};
  color: ${({ $activo }) => ($activo ? "#432d79" : "#475569")};
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: 0.15s ease; transition-property: var(--animables);

  &:hover {
    border-color: #533b8f;
  }
`;

export const InputConIconoPareja = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  height: 42px;
  padding: 0 12px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: #f8fafc;
  transition: 0.2s ease; transition-property: var(--animables);

  &:focus-within {
    border-color: #533b8f;
    background: #ffffff;
    box-shadow: 0 0 0 3px rgba(83, 59, 143, 0.12);
  }

  svg {
    color: #533b8f;
    font-size: 14px;
    flex-shrink: 0;
  }

  input {
    width: 100%;
    border: none;
    outline: none;
    background: transparent;
    font: inherit;
    font-size: 13px;
    color: #0f172a;

    &::placeholder {
      color: #94a3b8;
    }
  }
`;

export const ControlPeriodoBanner = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: rgba(255, 255, 255, 0.16);
  border: 1px solid rgba(255, 255, 255, 0.28);
  border-radius: 10px;
  padding: 3px 5px;
  color: #ffffff;

  button {
    width: 28px;
    height: 28px;
    border: none;
    border-radius: 7px;
    background: rgba(255, 255, 255, 0.14);
    color: #ffffff;
    display: grid;
    place-items: center;
    cursor: pointer;
    transition: background 0.15s ease;

    &:hover {
      background: rgba(255, 255, 255, 0.28);
    }
  }

  span {
    min-width: 112px;
    text-align: center;
    font-size: 12px;
    font-weight: 800;
    color: #ffffff;
  }
`;

export const BarraComparativaTrack = styled.div`
  width: 100%;
  height: 12px;
  border-radius: 999px;
  background: #ece8f6;
  overflow: hidden;
  display: flex;
`;

export const BarraComparativaSegmento = styled.div`
  height: 100%;
  width: ${({ $pct }) => `${Math.min(100, Math.max(0, Number($pct) || 0))}%`};
  background: ${({ $color }) => $color || "#533b8f"};
  transition: width 0.3s ease;
`;

export const PuntoColor = styled.span`
  width: 10px;
  height: 10px;
  border-radius: 999px;
  background: ${({ $color }) => $color || "#533b8f"};
  display: inline-block;
  flex-shrink: 0;
`;

export const MontoAporteDestacado = styled.div`
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.025em;
  color: ${({ $color }) => $color || "#1f1635"};
  line-height: 1.1;
`;
