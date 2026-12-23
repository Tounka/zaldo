import styled, { keyframes } from "styled-components";

const fadeUp = keyframes`
  from { opacity: 0; transform: translateY(14px); }
  to   { opacity: 1; transform: translateY(0); }
`;

export const PaginaContenedor = styled.div`
  width: 100%;
  min-height: 80dvh;
  display: flex;
  flex-direction: column;
  gap: 18px;
  animation: ${fadeUp} 0.3s ease;
  padding-bottom: 48px;
`;

export const HeaderPrincipal = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px;
`;

export const TituloGrupo = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

export const Subtitulo = styled.p`
  margin: 0;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.45;
  color: #5e5474;
`;

export const AccionesHeader = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
`;

export const ControlPeriodo = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(255, 255, 255, 0.96);
  border: 1px solid rgba(83, 59, 143, 0.16);
  border-radius: 12px;
  padding: 4px 6px;
  box-shadow: 0 4px 12px rgba(31, 20, 56, 0.08);
`;

export const BtnIconoPeriodo = styled.button`
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 9px;
  background: rgba(83, 59, 143, 0.08);
  color: var(--colorMorado);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background 0.15s ease;

  &:hover {
    background: rgba(83, 59, 143, 0.16);
  }
`;

export const TextoPeriodo = styled.span`
  min-width: 126px;
  text-align: center;
  font-size: 13px;
  font-weight: 800;
  color: #261b40;
`;

export const BtnPrimario = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 40px;
  padding: 0 16px;
  border: none;
  border-radius: 12px;
  background: ${({ $tono }) => {
    if ($tono === "verde") return "linear-gradient(135deg, #006c67 0%, #059669 100%)";
    if ($tono === "rojo") return "linear-gradient(135deg, #b91c1c 0%, #db2b39 100%)";
    if ($tono === "dorado") return "linear-gradient(135deg, #92400e 0%, #b45309 100%)";
    return "linear-gradient(135deg, #432d79 0%, #533b8f 100%)";
  }};
  color: #ffffff;
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 6px 16px rgba(45, 29, 82, 0.18);
  transition: transform 0.15s ease, opacity 0.15s ease;

  &:hover:not(:disabled) {
    transform: translateY(-1px);
    opacity: 0.95;
  }

  &:disabled {
    opacity: 0.65;
    cursor: not-allowed;
  }
`;

export const BtnSecundario = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 40px;
  padding: 0 14px;
  border: 1px solid rgba(83, 59, 143, 0.25);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.96);
  color: var(--colorMorado);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;

  &:hover:not(:disabled) {
    background: #f5f2fc;
    border-color: var(--colorMorado);
  }

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

export const BannerAlerta = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 14px 18px;
  border-radius: 16px;
  background: ${({ $tipo }) => {
    if ($tipo === "aviso") return "linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)";
    if ($tipo === "exito") return "linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)";
    return "linear-gradient(135deg, #f5f3ff 0%, #ede9fe 100%)";
  }};
  border: 1px solid ${({ $tipo }) => {
    if ($tipo === "aviso") return "#fcd34d";
    if ($tipo === "exito") return "#6ee7b7";
    return "#c4b5fd";
  }};
  color: #1f1635;
  box-shadow: 0 6px 20px rgba(31, 20, 56, 0.08);
`;

export const BannerTexto = styled.div`
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  flex: 1 1 240px;

  strong {
    font-size: 14px;
    font-weight: 800;
    color: #241842;
  }

  span {
    font-size: 12.5px;
    color: #4b4162;
  }
`;

export const GridKpis = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;

  @media (max-width: 1024px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @media (max-width: 560px) {
    grid-template-columns: 1fr;
  }
`;

export const CardKpi = styled.div`
  background: #ffffff;
  border-radius: 16px;
  padding: 16px 18px;
  border: 1px solid rgba(83, 59, 143, 0.12);
  box-shadow: 0 8px 24px rgba(31, 20, 56, 0.08);
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

export const KpiTop = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

export const KpiEtiqueta = styled.span`
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #6b6182;
`;

export const KpiIcono = styled.span`
  width: 32px;
  height: 32px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  background: ${({ $bg }) => $bg || "rgba(83, 59, 143, 0.1)"};
  color: ${({ $color }) => $color || "var(--colorMorado)"};
  font-size: 14px;
`;

export const KpiValor = styled.div`
  font-size: 24px;
  font-weight: 900;
  letter-spacing: -0.02em;
  color: ${({ $color }) => $color || "#1f1635"};
`;

export const KpiDetalle = styled.div`
  font-size: 12px;
  color: #5e5474;
  display: flex;
  flex-direction: column;
  gap: 3px;
`;

export const BarraTabs = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  background: rgba(83, 59, 143, 0.08);
  padding: 6px;
  border-radius: 14px;
  border: 1px solid rgba(83, 59, 143, 0.16);
`;

export const TabBtn = styled.button`
  flex: 1 1 130px;
  min-height: 38px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 0 14px;
  border: none;
  border-radius: 10px;
  background: ${({ $activo }) => (
    $activo
      ? "linear-gradient(135deg, #432d79 0%, #533b8f 100%)"
      : "rgba(255, 255, 255, 0.78)"
  )};
  color: ${({ $activo }) => ($activo ? "#ffffff" : "#433463")};
  font: inherit;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: ${({ $activo }) => (
    $activo
      ? "0 6px 14px rgba(67, 45, 121, 0.24)"
      : "0 1px 2px rgba(31, 20, 56, 0.05)"
  )};
  transition: background 0.15s ease, color 0.15s ease;

  &:hover {
    background: ${({ $activo }) => (
      $activo
        ? "linear-gradient(135deg, #432d79 0%, #533b8f 100%)"
        : "#ffffff"
    )};
    color: ${({ $activo }) => ($activo ? "#ffffff" : "var(--colorMorado)")};
  }
`;

export const TarjetaPanel = styled.section`
  background: #ffffff;
  border-radius: 18px;
  padding: 20px;
  border: 1px solid rgba(83, 59, 143, 0.12);
  box-shadow: 0 10px 28px rgba(25, 16, 48, 0.08);
  display: flex;
  flex-direction: column;
  gap: 16px;

  @media (max-width: 600px) {
    padding: 15px;
  }
`;

export const PanelHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;

  h3 {
    margin: 0;
    font-size: 16px;
    font-weight: 850;
    color: #241842;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  p {
    margin: 2px 0 0;
    font-size: 12.5px;
    color: #665c7d;
  }
`;

export const GridDosColumnas = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;

  @media (max-width: 820px) {
    grid-template-columns: 1fr;
  }
`;

export const TarjetaMiembro = styled.div`
  border-radius: 14px;
  padding: 16px;
  background: ${({ $propio }) => ($propio ? "#faf8ff" : "#f8fafc")};
  border: 1px solid ${({ $propio }) => ($propio ? "rgba(83, 59, 143, 0.28)" : "rgba(15, 23, 42, 0.1)")};
  display: flex;
  flex-direction: column;
  gap: 10px;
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

export const ListaItems = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

export const RenglonMovimiento = styled.div`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 14px;
  background: #fcfbff;
  border: 1px solid rgba(83, 59, 143, 0.12);

  @media (max-width: 620px) {
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
  }
`;

export const IconoMovimiento = styled.div`
  width: 38px;
  height: 38px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  background: ${({ $bg }) => $bg || "rgba(83, 59, 143, 0.1)"};
  color: ${({ $color }) => $color || "var(--colorMorado)"};
  font-size: 15px;
  flex-shrink: 0;
`;

export const InfoMovimiento = styled.div`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

export const TituloMovimiento = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 13.5px;
  font-weight: 800;
  color: #1f1635;
`;

export const MetaMovimiento = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 11.5px;
  color: #6b6182;
`;

export const LadoMonto = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;

  @media (max-width: 620px) {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
`;

export const MontoTexto = styled.span`
  font-size: 15px;
  font-weight: 900;
  color: ${({ $color }) => $color || "#1f1635"};
`;

export const PillEstado = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 800;
  background: ${({ $bg }) => $bg || "#ede9fe"};
  color: ${({ $color }) => $color || "#533b8f"};
  border: 1px solid ${({ $border }) => $border || "transparent"};
`;

export const GrupoAccionesMini = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 6px;
`;

export const BtnMini = styled.button`
  width: 28px;
  height: 28px;
  border-radius: 8px;
  border: 1px solid rgba(83, 59, 143, 0.18);
  background: #ffffff;
  color: ${({ $danger }) => ($danger ? "#db2b39" : "#533b8f")};
  display: grid;
  place-items: center;
  font-size: 12px;
  cursor: pointer;

  &:hover {
    background: ${({ $danger }) => ($danger ? "#fef2f2" : "#f5f3ff")};
  }
`;

export const CampoGrupo = styled.label`
  display: flex;
  flex-direction: column;
  gap: 5px;
  width: 100%;

  span {
    font-size: 11px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #5b5172;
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

export const SelectCampo = styled.select`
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

export const CajaResumenModal = styled.div`
  border-radius: 12px;
  padding: 12px 14px;
  background: #f6f3fd;
  border: 1px solid rgba(83, 59, 143, 0.18);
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
  font-weight: 900;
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
  }

  th {
    text-align: left;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #6b6182;
    padding: 8px 10px;
    border-bottom: 1px solid #e9e4f5;
  }

  td {
    padding: 10px;
    border-bottom: 1px solid #f2effa;
    color: #241842;
  }

  tr:last-child td {
    border-bottom: none;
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
    border-color: #6366f1;
    box-shadow: 0 0 0 4px rgba(99, 102, 241, 0.14);
  }

  span.moneda {
    font-size: 24px;
    font-weight: 800;
    color: #6366f1;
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
  border: 1px solid ${({ $activo }) => ($activo ? "#6366f1" : "#cbd5e1")};
  border-radius: 999px;
  background: ${({ $activo }) => ($activo ? "#eef2ff" : "#ffffff")};
  color: ${({ $activo }) => ($activo ? "#4338ca" : "#64748b")};
  font: inherit;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    border-color: #6366f1;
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
    border-color: #6366f1;
    background: #ffffff;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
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
  border: 1px solid ${({ $activo }) => ($activo ? "#6366f1" : "#cbd5e1")};
  border-radius: 10px;
  background: ${({ $activo }) => ($activo ? "#ede9fe" : "#ffffff")};
  color: ${({ $activo }) => ($activo ? "#4338ca" : "#475569")};
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    border-color: #6366f1;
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
  transition: all 0.2s ease;

  &:focus-within {
    border-color: #6366f1;
    background: #ffffff;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
  }

  svg {
    color: #6366f1;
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

export const BtnKpiAccion = styled.button`
  margin-top: auto;
  padding: 6px 10px;
  border-radius: 9px;
  border: 1px solid rgba(83, 59, 143, 0.22);
  background: #f5f2fc;
  color: var(--colorMorado);
  font: inherit;
  font-size: 11.5px;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, transform 0.12s ease;

  &:hover {
    background: #ede9fe;
    border-color: var(--colorMorado);
    transform: translateY(-1px);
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
  font-size: 26px;
  font-weight: 900;
  letter-spacing: -0.025em;
  color: ${({ $color }) => $color || "#1f1635"};
  line-height: 1.1;
`;

/* ── Nuevo concepto Hero + Cuentas compartidas ── */

export const HeroParejaCard = styled.section`
  position: relative;
  overflow: hidden;
  border-radius: 22px;
  padding: 22px 24px;
  background:
    radial-gradient(circle at 88% 12%, rgba(180, 148, 241, 0.28) 0%, rgba(180, 148, 241, 0) 46%),
    radial-gradient(circle at 10% 95%, rgba(0, 180, 160, 0.22) 0%, rgba(0, 180, 160, 0) 45%),
    linear-gradient(135deg, #27184b 0%, #432d79 52%, #533b8f 100%);
  color: #ffffff;
  box-shadow: 0 18px 40px rgba(34, 21, 68, 0.24);
  display: flex;
  flex-direction: column;
  gap: 18px;

  @media (max-width: 640px) {
    padding: 18px 16px;
    border-radius: 18px;
  }
`;

export const HeroTopRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
`;

export const HeroTituloGrupo = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;

  h2 {
    margin: 0;
    font-size: 22px;
    font-weight: 900;
    letter-spacing: -0.02em;
    color: #ffffff;
    display: flex;
    align-items: center;
    gap: 10px;
  }

  p {
    margin: 0;
    font-size: 12.5px;
    color: rgba(255, 255, 255, 0.78);
  }
`;

export const HeroMainGrid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(260px, 1fr);
  gap: 18px;
  align-items: stretch;

  @media (max-width: 860px) {
    grid-template-columns: 1fr;
  }
`;

export const HeroBalanceBloque = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 12px;
`;

export const HeroEtiqueta = styled.span`
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(255, 255, 255, 0.72);
  display: inline-flex;
  align-items: center;
  gap: 6px;
`;

export const HeroMontoGrande = styled.div`
  font-size: clamp(30px, 4.4vw, 42px);
  font-weight: 900;
  letter-spacing: -0.03em;
  line-height: 1.05;
  font-variant-numeric: tabular-nums;
  color: #ffffff;
`;

export const HeroPillsFila = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
`;

export const HeroPill = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 700;
  background: ${({ $bg }) => $bg || "rgba(255, 255, 255, 0.14)"};
  color: ${({ $color }) => $color || "#ffffff"};
  border: 1px solid ${({ $border }) => $border || "rgba(255, 255, 255, 0.18)"};
  backdrop-filter: blur(4px);
`;

export const HeroMiembrosBox = styled.div`
  border-radius: 16px;
  padding: 14px 16px;
  background: rgba(255, 255, 255, 0.11);
  border: 1px solid rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(6px);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 10px;
`;

export const HeroAccionesBar = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 2px;
`;

export const HeroAccionBtn = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 38px;
  padding: 0 14px;
  border-radius: 11px;
  font: inherit;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
  transition: transform 0.14s ease, background 0.15s ease, opacity 0.15s ease;
  border: 1px solid ${({ $variante }) => {
    if ($variante === "primario") return "transparent";
    if ($variante === "verde") return "rgba(110, 231, 183, 0.4)";
    return "rgba(255, 255, 255, 0.28)";
  }};
  background: ${({ $variante }) => {
    if ($variante === "primario") return "#ffffff";
    if ($variante === "verde") return "rgba(16, 185, 129, 0.24)";
    return "rgba(255, 255, 255, 0.14)";
  }};
  color: ${({ $variante }) => ($variante === "primario" ? "#372469" : "#ffffff")};

  &:hover:not(:disabled) {
    transform: translateY(-1px);
    background: ${({ $variante }) => {
      if ($variante === "primario") return "#f5f2ff";
      if ($variante === "verde") return "rgba(16, 185, 129, 0.36)";
      return "rgba(255, 255, 255, 0.22)";
    }};
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

export const StripPulsoMes = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;

  @media (max-width: 820px) {
    grid-template-columns: 1fr;
  }
`;

export const CardPulso = styled.div`
  background: #ffffff;
  border-radius: 16px;
  padding: 14px 16px;
  border: 1px solid rgba(83, 59, 143, 0.12);
  box-shadow: 0 6px 20px rgba(31, 20, 56, 0.06);
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

export const GridCuentasPareja = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(265px, 1fr));
  gap: 14px;
`;

export const CardCuentaPareja = styled.article`
  position: relative;
  border-radius: 16px;
  padding: 16px;
  background: #ffffff;
  border: 1px solid rgba(83, 59, 143, 0.14);
  border-top: 4px solid ${({ $color }) => $color || "#533b8f"};
  box-shadow: 0 8px 22px rgba(31, 20, 56, 0.06);
  display: flex;
  flex-direction: column;
  gap: 12px;
  transition: transform 0.16s ease, box-shadow 0.16s ease;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 12px 28px rgba(31, 20, 56, 0.11);
  }
`;

export const CuentaCardTop = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
`;

export const CuentaIconoBadge = styled.div`
  width: 38px;
  height: 38px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  background: ${({ $color }) => `${$color || "#533b8f"}18`};
  color: ${({ $color }) => $color || "#533b8f"};
  font-size: 16px;
  flex-shrink: 0;
`;

export const CuentaSaldoTexto = styled.div`
  font-size: 24px;
  font-weight: 900;
  letter-spacing: -0.025em;
  font-variant-numeric: tabular-nums;
  color: ${({ $negativo }) => ($negativo ? "#db2b39" : "#1f1635")};
  line-height: 1.1;
`;

export const CuentaAccionesFila = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid #f2effa;
`;

export const BtnCuentaAccion = styled.button`
  flex: 1 1 auto;
  min-height: 32px;
  padding: 0 10px;
  border-radius: 9px;
  border: 1px solid ${({ $tono }) => ($tono === "primario" ? "rgba(83, 59, 143, 0.28)" : "rgba(15, 23, 42, 0.12)")};
  background: ${({ $tono }) => ($tono === "primario" ? "#f5f2fc" : "#f8fafc")};
  color: ${({ $tono }) => ($tono === "primario" ? "#432d79" : "#334155")};
  font: inherit;
  font-size: 11.5px;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;

  &:hover {
    background: ${({ $tono }) => ($tono === "primario" ? "#ede9fe" : "#f1f5f9")};
    border-color: var(--colorMorado);
  }
`;

export const BarraDistribucionTrack = styled.div`
  width: 100%;
  height: 12px;
  border-radius: 999px;
  background: #ece8f6;
  overflow: hidden;
  display: flex;
  gap: 2px;
`;

export const LeyendaDistribucion = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  font-size: 12px;
  color: #473d61;
`;

export const ItemLeyendaDistribucion = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 700;
`;
