import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import styled from "styled-components";
import {
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Area,
    AreaChart,
    Bar,
    BarChart,
    Cell,
    LabelList,
    Treemap,
    PieChart,
    Pie,
    Legend,
} from "recharts";
import {
    FaArrowUp,
    FaArrowDown,
    FaMinus,
    FaChartBar,
    FaChartLine,
    FaLayerGroup,
    FaEdit,
    FaPlus,
    FaTrash,
    FaCheck,
    FaChartPie,
    FaCalendarDay,
    FaTrophy,
    FaLightbulb,
    FaUndo,
} from "react-icons/fa";
import { ContenedorFormularioGenerico, ModalEncabezado, ModalGenerico } from "../Modales/ModalGenerico";
import { SelectVisual } from "../genericos/SelectVisual";
import {
    ajustarIncrementosAlCambio,
    CATEGORIAS_INCREMENTO,
    toFechaKey,
    MES_CORTE,
} from "../../funciones/firebase/ahorros";
import { nombresDeCuentas, origenDelCambio, recalcularDesgloseDelDia, resumenRendimientoPorCuenta, serieRendimientoDiario } from "../../funciones/ahorrosRendimientos";

const Container = styled.div`
  background: white;
  border: 1px solid rgba(83, 59, 143, 0.1);
  border-radius: 14px;
  padding: 22px;
  box-shadow: 0 2px 12px rgba(83, 59, 143, 0.03);

  @media (max-width: 600px) {
    padding: 16px;
  }
`;

const ContenidoAhorros = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(320px, 0.85fr);
  grid-template-areas: "tabla grafica";
  align-items: start;
  gap: 20px;

  @media (max-width: 980px) {
    grid-template-columns: 1fr;
    grid-template-areas:
      "grafica"
      "tabla";
  }
`;

const ColumnaTabla = styled.div`
  grid-area: tabla;
  min-width: 0;
`;

const ColumnaGrafica = styled.div`
  grid-area: grafica;
  min-width: 0;

  /* Sin scroll propio: se desplaza con la página y se queda fija (sticky).
     El top lo calcula useTopSticky para que, si la columna es más alta que
     la ventana, primero se recorra completa y se fije al llegar a su final. */
  @media (min-width: 981px) {
    position: sticky;
    top: ${({ $top }) => `${$top}px`};
  }
`;

const GraficaLayout = styled.div`
  display: flex;
  gap: 20px;
  align-items: stretch;

  @media (min-width: 981px) {
    flex-direction: column;
    gap: 12px;
  }

  @media (max-width: 880px) {
    flex-direction: column;
  }
`;

const GraficaWrapper = styled.div`
  flex: 1;
  min-width: 0;
`;

const PanelIncremento = styled.div`
  width: 270px;
  flex-shrink: 0;
  background: linear-gradient(135deg, rgba(83, 59, 143, 0.03) 0%, rgba(83, 59, 143, 0.08) 100%);
  border: 1px solid rgba(83, 59, 143, 0.12);
  border-radius: 12px;
  padding: 18px;
  display: flex;
  flex-direction: column;

  @media (max-width: 880px) {
    width: 100%;
  }

  @media (min-width: 981px) {
    width: 100%;
  }
`;

const TituloPanel = styled.h4`
  margin: 0 0 16px;
  font-size: 13px;
  font-weight: 700;
  color: #1a1a2e;
  text-transform: uppercase;
  letter-spacing: 0.5px;
`;

const ListaMeses = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 290px;
  overflow-y: auto;
  
  &::-webkit-scrollbar {
    width: 4px;
  }
  
  &::-webkit-scrollbar-track {
    background: transparent;
  }
  
  &::-webkit-scrollbar-thumb {
    background: rgba(83, 59, 143, 0.2);
    border-radius: 2px;
  }
`;

const ItemMes = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  background: white;
  border-radius: 8px;
  border: 1px solid rgba(83, 59, 143, 0.08);
  transition: all 0.15s ease;
  border-left: ${({ $esCorte }) => $esCorte ? "3px solid var(--colorMorado)" : "1px solid rgba(83, 59, 143, 0.08)"};
  
  &:hover {
    border-color: rgba(83, 59, 143, 0.2);
    box-shadow: 0 2px 8px rgba(83, 59, 143, 0.08);
  }
`;

const MesNombre = styled.span`
  display: flex;
  align-items: center;
  font-size: 12px;
  font-weight: 600;
  color: #1a1a2e;
`;

const BadgeCorte = styled.span`
  margin-left: 6px;
  font-size: 9px;
  font-weight: 750;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(83, 59, 143, 0.12);
  color: var(--colorMorado);
`;

const MesValor = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  color: ${({ $valor }) => {
        if ($valor > 0) return "#0a7b34";
        if ($valor < 0) return "#c62828";
        return "#8a8a9a";
    }};
`;

const IconoTendencia = styled.span`
  font-size: 10px;
  display: flex;
  align-items: center;
`;

const SeccionTabla = styled.div`
  @media (max-width: 980px) {
    margin-top: 10px;
    border-top: 1px solid rgba(83, 59, 143, 0.08);
    padding-top: 22px;
  }
`;

const TablaWrapper = styled.div`
  width: 100%;
  overflow-x: auto;
  border: 1px solid rgba(83, 59, 143, 0.1);
  border-radius: 10px;

  &::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }

  &::-webkit-scrollbar-track {
    background: rgba(83, 59, 143, 0.03);
  }

  &::-webkit-scrollbar-thumb {
    background: rgba(83, 59, 143, 0.18);
    border-radius: 3px;
  }
`;

const Tabla = styled.table`
  width: 100%;
  border-collapse: collapse;
  min-width: 560px;
`;

const Th = styled.th`
  text-align: left;
  padding: 10px 14px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  color: #726a92;
  border-bottom: 1px solid rgba(83, 59, 143, 0.1);
  background: #faf9fd;
  position: sticky;
  top: 0;
  z-index: 2;
`;

const Td = styled.td`
  padding: 10px 14px;
  font-size: 13px;
  color: #1a1a2e;
  border-bottom: 1px solid rgba(83, 59, 143, 0.06);
  white-space: nowrap;
`;

const TdNota = styled.td`
  padding: 8px 14px;
  font-size: 13px;
  color: #1a1a2e;
  border-bottom: 1px solid rgba(83, 59, 143, 0.06);
  white-space: normal;
  min-width: 180px;
`;

const NotaPartes = styled.div`
  margin: 0 0 4px;
  color: #675e70;
  font-size: 11px;
  line-height: 1.35;
`;

const InputNota = styled.input`
  width: 100%;
  border: 1px solid transparent;
  border-radius: 4px;
  padding: 6px 8px;
  font-size: 12.5px;
  color: #1a1a2e;
  background: transparent;
  transition: border-color 0.15s ease, background 0.15s ease;

  &:focus {
    outline: none;
    border-color: var(--colorMorado);
    background: rgba(83, 59, 143, 0.04);
  }

  &:hover:not(:focus) {
    border-color: rgba(83, 59, 143, 0.15);
    background: rgba(83, 59, 143, 0.02);
  }

  &::placeholder {
    color: #c0c0c0;
    font-style: italic;
  }
`;

const BtnIncrementos = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border: 1px solid rgba(83, 59, 143, .18);
  border-radius: 8px;
  background: #fff;
  color: var(--colorMorado);
  font-size: 11px;
  font-weight: 750;
  cursor: pointer;
  &:hover, &:focus-visible { border-color: var(--colorMorado); background: #f7f4ff; }
  &:focus-visible { outline: 2px solid var(--colorMorado); outline-offset: 2px; }
`;

const EditorIncrementos = styled(ContenedorFormularioGenerico)`
  gap: 14px;
  padding-top: 18px;
  color: #5c5168;
  font-size: 12px;

  @media (max-width: 560px) {
    gap: 12px;
  }
`;

const TotalAsignadoBar = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #5c5168;
  padding-bottom: 2px;

  strong {
    color: #1a1a2e;
    font-size: 14px;
    font-weight: 750;
  }

  span {
    color: #726a92;
    font-weight: 500;
  }
`;

const FilaIncremento = styled.div`
  display: grid;
  grid-template-columns: minmax(120px, 1fr) minmax(130px, 1fr) 100px minmax(90px, 1fr) 36px;
  gap: 8px;
  align-items: center;

  @media (max-width: 720px) {
    grid-template-columns: minmax(0, 1fr) 90px 36px;
    .cuenta,
    .nota {
      grid-column: 1 / -1;
    }
    /* La nota va al final: así el botón de eliminar queda junto al monto. */
    .nota {
      order: 1;
    }
  }
`;

const ControlIncremento = styled.input`
  width: 100%;
  min-width: 0;
  height: 36px;
  box-sizing: border-box;
  padding: 0 10px;
  border: 1px solid #ddd6ee;
  border-radius: 8px;
  background: #fff;
  color: #322a42;
  font: inherit;
  font-size: 12px;
  transition: all 0.15s ease;

  &:focus {
    outline: none;
    border-color: var(--colorMorado);
    box-shadow: 0 0 0 3px rgba(83, 59, 143, 0.1);
  }

  /* Evita el zoom automático de iOS al enfocar. */
  @media (max-width: 600px) {
    font-size: 16px;
  }
`;

const SelectIncrementoVisual = styled(SelectVisual)`
  width: 100%;
  min-width: 0;

  > button {
    height: 36px;
    min-height: 36px;
    padding: 0 10px;
    border: 1px solid #ddd6ee;
    border-radius: 8px;
    background: #fff;
    color: #322a42;
    font-size: 12px;

    &:hover:not(:disabled) {
      border-color: var(--colorMorado);
    }
  }
`;

const BtnIconoIncremento = styled.button`
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  border: 1px solid #fecaca;
  border-radius: 8px;
  background: #fff1f2;
  color: #dc2626;
  cursor: pointer;
  transition: all 0.15s ease;
  flex-shrink: 0;

  &:hover:not(:disabled) {
    background: #fee2e2;
    border-color: #fca5a5;
  }

  &:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }
`;

const BtnAccionIncremento = styled.button`
  min-height: 38px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 0 14px;
  border: none;
  border-radius: 9px;
  background: ${({ $secundario }) => ($secundario ? "#fff" : "var(--colorMorado)")};
  color: ${({ $secundario }) => ($secundario ? "var(--colorMorado)" : "#fff")};
  border: ${({ $secundario }) => ($secundario ? "1px solid rgba(83, 59, 143, .18)" : "none")};
  font-size: 12px;
  font-weight: 800;
  cursor: ${({ disabled }) => (disabled ? "not-allowed" : "pointer")};
  opacity: ${({ disabled }) => (disabled ? .5 : 1)};
`;

const SeccionConciliar = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border: 1px solid #e6defa;
  border-radius: 12px;
  background: #faf8ff;

  h3 {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    color: #2f2147;
    font-size: 13px;
    font-weight: 800;
  }

  p {
    margin: 0;
    color: #6b6180;
    font-size: 12px;
    line-height: 1.45;
  }
`;

/* Total asignado a la izquierda y el menú de acciones a la derecha. */
const AccionesDesglose = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
`;

const SelectAccionDesglose = styled(SelectIncrementoVisual)`
  width: 200px;
  max-width: 100%;
  margin-left: auto;
`;

const FilaConciliar = styled.div`
  display: flex;
  gap: 8px;
  flex-wrap: wrap;

  ${ControlIncremento} {
    flex: 1 1 160px;
    width: auto;
  }
`;

const ChipAjustado = styled.span`
  display: inline-block;
  margin-left: 6px;
  padding: 1px 6px;
  border-radius: 999px;
  background: #ede7fb;
  color: var(--colorMorado);
  font-size: 10px;
  font-weight: 800;
  vertical-align: middle;
  cursor: help;
`;

const Diferencia = styled.span`
  font-weight: 700;
  color: ${({ $valor }) => {
        if ($valor > 0) return "#0a7b34";
        if ($valor < 0) return "#c62828";
        return "#8a8a9a";
    }};
`;

const Header = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;

  @media (max-width: 760px) {
    flex-direction: column;
  }
`;

const Titulo = styled.h3`
  margin: 0;
  font-size: 17px;
  font-weight: 800;
  color: #1a1a2e;
`;

const TextoIntroduccion = styled.p`
  margin: 5px 0 0;
  color: #726a92;
  font-size: 12.5px;
  line-height: 1.45;
`;

/* Vistas que viven en el selector "Más análisis" y no como botón. */
const VISTAS_SELECTOR = ["rendimientoCuenta", "diasSemana", "composicion"];

/* Dos botones y el selector en la misma fila. */
const SelectorVistas = styled.div`
  display: flex;
  flex-wrap: nowrap;
  justify-content: flex-end;
  gap: 8px;
  align-items: center;

  @media (max-width: 760px) { justify-content: flex-start; flex-wrap: wrap; }
`;

const BotonVista = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 35px;
  padding: 0 13px;
  border: 1px solid ${({ $activo }) => ($activo ? "var(--colorMorado)" : "rgba(83, 59, 143, .16)")};
  border-radius: 9px;
  background: ${({ $activo }) => ($activo ? "var(--colorMorado)" : "#fff")};
  color: ${({ $activo }) => ($activo ? "#fff" : "#675e70")};
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all .15s ease;

  &:hover {
    border-color: var(--colorMorado);
    color: ${({ $activo }) => ($activo ? "#fff" : "var(--colorMorado)")};
    background: ${({ $activo }) => ($activo ? "var(--colorMorado)" : "rgba(83, 59, 143, 0.04)")};
  }
  &:focus-visible { outline: 2px solid #b99ee1; outline-offset: 2px; }
`;

const SelectMasGraficasVisual = styled(SelectVisual)`
  display: inline-block;
  width: auto;
  min-width: 175px;

  > button {
    min-height: 35px;
    height: 35px;
    padding: 0 10px 0 12px;
    border-radius: 9px;
    border: 1px solid ${({ $activo }) => ($activo ? "var(--colorMorado)" : "rgba(83, 59, 143, .16)")};
    background: ${({ $activo }) => ($activo ? "rgba(83, 59, 143, 0.08)" : "#fff")};
    color: ${({ $activo }) => ($activo ? "var(--colorMorado)" : "#675e70")};
    font-size: 12px;
    font-weight: 700;
    gap: 6px;
    box-shadow: none;

    &:hover:not(:disabled) {
      border-color: var(--colorMorado);
      background: ${({ $activo }) => ($activo ? "rgba(83, 59, 143, 0.12)" : "rgba(83, 59, 143, 0.04)")};
      color: var(--colorMorado);
    }

    svg {
      color: ${({ $activo }) => ($activo ? "var(--colorMorado)" : "#726a92")};
      font-size: 10px;
    }
  }
`;

const GridDosGraficas = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const TarjetaGraficaInterna = styled.div`
  background: #ffffff;
  border: 1px solid rgba(83, 59, 143, 0.1);
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const SubtituloGrafica = styled.h4`
  margin: 0;
  font-size: 13.5px;
  font-weight: 750;
  color: #211b38;
  display: flex;
  align-items: center;
  gap: 7px;
`;

const KpisFuentesGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 12px;
  margin-bottom: 6px;

  @media (max-width: 680px) {
    grid-template-columns: 1fr;
  }
`;

const CardKpiFuente = styled.div`
  background: #fbfaff;
  border: 1px solid rgba(83, 59, 143, 0.12);
  border-radius: 10px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;

  span.label {
    font-size: 10.5px;
    font-weight: 700;
    color: #8a88a0;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  strong.monto {
    font-size: 17px;
    font-weight: 800;
    font-family: 'SF Mono', 'Fira Code', monospace;
    color: ${({ $color }) => $color || "var(--colorMorado)"};
  }

  span.sub {
    font-size: 11px;
    color: #675e70;
  }
`;

const ListaChipsFuentes = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  justify-content: center;
`;

const ChipFuente = styled.div`
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  background: #f8f8fc;
  border: 1px solid rgba(83, 59, 143, 0.08);
  border-radius: 6px;
  font-size: 11px;
  color: #1a1a2e;

  span.dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: ${({ $color }) => $color};
  }

  strong {
    font-family: monospace;
    color: #2f7d54;
  }
`;

const ListaTopDias = styled.div`
  display: flex;
  flex-direction: column;
  gap: 7px;
  max-height: 310px;
  overflow-y: auto;
`;

const CardTopDia = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  background: #ffffff;
  border: 1px solid rgba(83, 59, 143, 0.12);
  border-radius: 10px;
  transition: all 0.15s ease;

  &:hover {
    border-color: var(--colorMorado);
    transform: translateX(2px);
  }

  .posicion-wrap {
    display: flex;
    align-items: center;
    gap: 10px;

    span.badge-pos {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      font-weight: 800;
      color: white;
      background: ${({ $rank }) => {
        if ($rank === 1) return "#f59e0b";
        if ($rank === 2) return "#94a3b8";
        if ($rank === 3) return "#d97706";
        return "var(--colorMorado)";
      }};
    }

    .dia-meta {
      display: flex;
      flex-direction: column;

      strong.fecha {
        font-size: 13px;
        color: #1a1a2e;
      }

      span.dia-semana {
        font-size: 11px;
        color: #6b6484;
        font-weight: 600;
      }
    }
  }

  .monto-fuente {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 2px;

    strong.monto {
      font-size: 14.5px;
      font-weight: 800;
      color: #0a7b34;
      font-family: 'SF Mono', 'Fira Code', monospace;
    }

    span.resumen-fuentes {
      font-size: 10.5px;
      color: #6b6484;
      max-width: 260px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
`;

const EncabezadoGrafico = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 0 0 10px;
`;

const DescripcionGrafico = styled.p`
  margin: 0;
  color: #726a92;
  font-size: 12.5px;
`;

const NotaComposicion = styled.p`
  margin: 6px 0 0;
  color: #8b8392;
  font-size: 11.5px;
  text-align: center;
`;

const LeyendaPersonalizada = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
`;

const ItemLeyenda = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  font-weight: 700;
  color: #675e70;
  cursor: pointer;
  opacity: ${({ $oculto }) => ($oculto ? 0.4 : 1)};
  transition: opacity 0.15s ease;

  &:hover {
    opacity: 1;
    color: var(--colorMorado);
  }
`;

const PuntoColor = styled.div`
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: ${({ $color }) => $color};
`;

const Vacio = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  height: 300px;
  font-size: 13px;
  color: #8a8a9a;
`;

const COLORES = {
    capitalTotal: "#533b8f",
    liquido: "#006c67",
    inversiones: "#b494f1",
    inversionesLargo: "#cca43b",
    responsabilidades: "#db2b39",
};

const NOMBRES = {
    capitalTotal: "Capital Total",
    liquido: "Líquido",
    inversiones: "Inversiones",
    inversionesLargo: "A Largo Plazo",
    responsabilidades: "Responsabilidades",
};

const COLORES_INCREMENTO = {
    rendimientos: "#10b981",       // Esmeralda
    cashback: "#3b82f6",           // Azul
    aumentoCapital: "#8b5cf6",     // Púrpura brillante
    interesesGenerales: "#f59e0b", // Ámbar
    prestamos: "#06b6d4",          // Cyan
    otros: "#6b7280",              // Gris suave
};

const NOMBRES_INCREMENTO = {
    rendimientos: "Rendimientos",
    cashback: "Cashback",
    aumentoCapital: "Aumento a capital",
    interesesGenerales: "Intereses generales",
    prestamos: "Préstamos",
    otros: "Otros",
};

// En las gráficas, rendimientos e intereses generales se unifican como una sola fuente
const COLORES_GRAFICA_INCREMENTO = {
    rendimientos: "#10b981",       // Esmeralda (unifica Rendimientos e Intereses)
    cashback: "#3b82f6",           // Azul
    aumentoCapital: "#8b5cf6",     // Púrpura brillante
    prestamos: "#06b6d4",          // Cyan
    otros: "#6b7280",              // Gris suave
};

const NOMBRES_GRAFICA_INCREMENTO = {
    rendimientos: "Rendimientos / Intereses",
    cashback: "Cashback",
    aumentoCapital: "Aumento a capital",
    prestamos: "Préstamos",
    otros: "Otros",
};

const MESES_CORTOS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

const formatMoney = (n) =>
    Number(n || 0).toLocaleString("es-MX", {
        style: "currency",
        currency: "MXN",
        maximumFractionDigits: 0,
    });

const formatFecha = (fechaKey) => {
    if (!fechaKey) return "";
    const [, month, day] = fechaKey.split("-");
    return `${parseInt(day)} ${MESES_CORTOS[parseInt(month) - 1]}`;
};

const formatFechaTabla = (fechaKey) => {
    if (!fechaKey) return "";
    const [year, month, day] = fechaKey.split("-");
    const fecha = new Date(Number(year), Number(month) - 1, Number(day));
    return fecha.toLocaleDateString("es-MX", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const calcularIncrementosMensuales = (historial) => {
    if (!historial || historial.length < 2) return [];

    const meses = {};

    historial.forEach((item) => {
        if (!item.fechaKey) return;
        const [year, month] = item.fechaKey.split("-");
        const key = `${year}-${month}`;
        if (!meses[key]) {
            meses[key] = { nombre: MESES_CORTOS[parseInt(month) - 1], year, month: parseInt(month), valores: [] };
        }
        meses[key].valores.push(Number(item.capitalTotal || 0));
    });

    const resultado = [];
    const mesesOrdenados = Object.entries(meses).sort(([a], [b]) => a.localeCompare(b));

    for (let i = 0; i < mesesOrdenados.length; i++) {
        const [key, mes] = mesesOrdenados[i];
        const ultimoValor = mes.valores[mes.valores.length - 1];
        const valorBase = i > 0
            ? mesesOrdenados[i - 1][1].valores[mesesOrdenados[i - 1][1].valores.length - 1]
            : mes.valores[0];
        const incremento = ultimoValor - valorBase;

        let incrementoRelativo = null;
        if (i > 0 && valorBase > 0) {
            incrementoRelativo = ((ultimoValor - valorBase) / valorBase) * 100;
        }

        const esCorte = mes.month === MES_CORTE;

        resultado.push({
            key,
            nombre: `${mes.nombre} ${mes.year}`,
            incremento,
            incrementoRelativo,
            valorInicial: valorBase,
            valorFinal: ultimoValor,
            esCorte,
        });
    }

    return resultado.reverse();
};

const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
        <div
            style={{
                background: "white",
                border: "1px solid rgba(83, 59, 143, 0.15)",
                borderRadius: "10px",
                padding: "14px",
                boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
                backdropFilter: "blur(8px)",
            }}
        >
            <p style={{ margin: "0 0 10px", fontSize: "12px", fontWeight: 700, color: "#1a1a2e", borderBottom: "1px solid rgba(83, 59, 143, 0.1)", paddingBottom: "8px" }}>
                {formatFecha(label)}
            </p>
            {payload.map((entry) => (
                <p
                    key={entry.name}
                    style={{
                        margin: "4px 0",
                        fontSize: "11px",
                        color: entry.color,
                        fontWeight: 600,
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                    }}
                >
                    <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: entry.color, flexShrink: 0 }}></span>
                    {NOMBRES[entry.name]}: {formatMoney(entry.value)}
                </p>
            ))}
        </div>
    );
};

const GraficoEvolucion = ({ datos, lineasVisibles }) => (
    <ResponsiveContainer width="100%" height={320}>
        <AreaChart data={datos} margin={{ top: 10, right: 10, left: 10, bottom: 5 }}>
            <defs>
                {Object.entries(COLORES).map(([key, color]) => (
                    <linearGradient key={key} id={`gradient-${key}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={color} stopOpacity={0.3} />
                        <stop offset="100%" stopColor={color} stopOpacity={0.02} />
                    </linearGradient>
                ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(83, 59, 143, 0.06)" vertical={false} />
            <XAxis
                dataKey="fechaKey"
                tickFormatter={formatFecha}
                tick={{ fontSize: 10, fill: "#8a8a9a" }}
                axisLine={{ stroke: "rgba(83, 59, 143, 0.1)" }}
                tickLine={false}
            />
            <YAxis
                tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                tick={{ fontSize: 10, fill: "#8a8a9a" }}
                axisLine={false}
                tickLine={false}
            />
            <Tooltip content={<CustomTooltip />} />

            {Object.entries(COLORES).map(([key, color]) => (
                lineasVisibles[key] && (
                    <Area
                        key={key}
                        type="monotone"
                        dataKey={key}
                        stroke={color}
                        strokeWidth={key === "capitalTotal" ? 3 : 2}
                        fill={`url(#gradient-${key})`}
                        dot={{ r: key === "capitalTotal" ? 4 : 3, fill: color, strokeWidth: 2, stroke: "white" }}
                        activeDot={{ r: 6, fill: color, strokeWidth: 3, stroke: "white" }}
                    />
                )
            ))}
        </AreaChart>
    </ResponsiveContainer>
);

/* Lo que generó cada cuenta en el año; la etiqueta es su tasa anualizada. */
const GraficoRendimientoCuenta = ({ datos }) => (
    <ResponsiveContainer width="100%" height={Math.max(220, datos.length * 44 + 30)}>
        <BarChart data={datos} layout="vertical" margin={{ top: 8, right: 64, left: 8, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(83, 59, 143, .06)" horizontal={false} />
            <XAxis
                type="number"
                tickFormatter={(v) => formatMoney(v)}
                tick={{ fontSize: 10, fill: "#8a8a9a" }}
                axisLine={{ stroke: "rgba(83, 59, 143, .1)" }}
                tickLine={false}
            />
            <YAxis
                type="category"
                dataKey="nombre"
                width={110}
                tick={{ fontSize: 11, fill: "#4f4860", fontWeight: 700 }}
                axisLine={false}
                tickLine={false}
            />
            <Tooltip
                formatter={(valor, _nombre, { payload }) => [
                    `${formatMoney(valor)}${payload.tasaAnual === null ? "" : ` · ${payload.tasaAnual}% anual aprox.`}`,
                    "Rendimiento",
                ]}
                labelStyle={{ fontWeight: 700 }}
            />
            <Bar
                dataKey="rendimiento"
                radius={[2, 5, 5, 2]}
                maxBarSize={26}
            >
                {datos.map((entrada) => <Cell key={entrada.id} fill={entrada.rendimiento >= 0 ? "#12805c" : "#d1454e"} />)}
                <LabelList dataKey="etiqueta" position="right" style={{ fontSize: 10, fontWeight: 700, fill: "#4f4860" }} />
            </Bar>
        </BarChart>
    </ResponsiveContainer>
);

const TreemapContenidoAhorro = ({
    x = 0,
    y = 0,
    width = 0,
    height = 0,
    name,
    fill = "var(--colorMorado)",
    percentage = 0,
}) => {
    if (width <= 0 || height <= 0) return null;
    const etiqueta = String(name || "");
    const mostrarNombre = width > 70 && height > 42;
    const mostrarPorcentaje = width > 48 && height > 28;

    return (
        <g>
            <title>{`${etiqueta}: ${Number(percentage || 0).toFixed(1)}%`}</title>
            <rect
                x={x}
                y={y}
                width={width}
                height={height}
                rx={9}
                fill={fill}
                stroke="#ffffff"
                strokeWidth={3}
            />
            {mostrarNombre && (
                <text
                    x={x + 10}
                    y={y + 20}
                    fill="#ffffff"
                    fontSize={11}
                    fontWeight={800}
                >
                    {etiqueta.length > 18 ? `${etiqueta.slice(0, 16)}…` : etiqueta}
                </text>
            )}
            {mostrarPorcentaje && (
                <text
                    x={x + 10}
                    y={y + (mostrarNombre ? 38 : 21)}
                    fill="rgba(255, 255, 255, 0.92)"
                    fontSize={12}
                    fontWeight={800}
                    fontFamily="monospace"
                >
                    {`${Number(percentage || 0).toFixed(1)}%`}
                </text>
            )}
        </g>
    );
};

const GraficoComposicion = ({ datos }) => (
    <>
        <ResponsiveContainer width="100%" height={300}>
            <Treemap
                data={datos}
                dataKey="size"
                nameKey="nombre"
                aspectRatio={1.25}
                content={<TreemapContenidoAhorro />}
            >
                <Tooltip formatter={(valor) => formatMoney(valor)} />
            </Treemap>
        </ResponsiveContainer>
        <NotaComposicion>Porcentaje del valor total de tu composición actual.</NotaComposicion>
    </>
);

/*
 * Calcula el top del sticky de la columna de gráficas. Si cabe en la ventana
 * se pega bajo el menú; si es más alta, el top queda negativo para que se
 * recorra con la página hasta ver su final y ahí se fije.
 */
const useTopSticky = (ref) => {
    const [top, setTop] = useState(16);

    useEffect(() => {
        const el = ref.current;
        if (!el) return undefined;

        const calcular = () => {
            const alturaMenu = parseFloat(
                getComputedStyle(document.documentElement).getPropertyValue("--alturaTopMenu")
            ) || 0;
            const margen = 16;
            const arriba = alturaMenu + margen;
            const abajo = window.innerHeight - el.offsetHeight - margen;
            setTop(Math.min(arriba, abajo));
        };

        calcular();
        const observer = new ResizeObserver(calcular);
        observer.observe(el);
        window.addEventListener("resize", calcular);
        return () => {
            observer.disconnect();
            window.removeEventListener("resize", calcular);
        };
    }, [ref]);

    return top;
};

const GraficoFuentesIncremento = ({ datosFuentes }) => {
    const { rankingCategorias, datosMeses, totalGeneral } = datosFuentes;

    if (!rankingCategorias?.length) {
        return <Vacio>No se encontraron incrementos desglosados en el historial.</Vacio>;
    }

    const principal = rankingCategorias[0];

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>

            <GridDosGraficas>
                {/* Tendencia mensual apilada */}
                <TarjetaGraficaInterna>
                    <SubtituloGrafica>
                        <FaChartBar style={{ color: "var(--colorMorado)" }} />
                        Aportación Mes a Mes
                    </SubtituloGrafica>
                    <ResponsiveContainer width="100%" height={260}>
                        <BarChart data={datosMeses} margin={{ top: 12, right: 10, left: -10, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(83, 59, 143, .06)" vertical={false} />
                            <XAxis
                                dataKey="periodo"
                                tick={{ fontSize: 10, fill: "#8a8a9a" }}
                                axisLine={{ stroke: "rgba(83, 59, 143, .1)" }}
                                tickLine={false}
                            />
                            <YAxis
                                tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                                tick={{ fontSize: 10, fill: "#8a8a9a" }}
                                axisLine={false}
                                tickLine={false}
                            />
                            <Tooltip formatter={(v) => formatMoney(v)} />
                            <Legend wrapperStyle={{ fontSize: 11, paddingTop: 6 }} />
                            {Object.keys(COLORES_GRAFICA_INCREMENTO).map((cat) => (
                                <Bar
                                    key={cat}
                                    dataKey={cat}
                                    name={NOMBRES_GRAFICA_INCREMENTO[cat]}
                                    stackId="a"
                                    fill={COLORES_GRAFICA_INCREMENTO[cat]}
                                />
                            ))}
                        </BarChart>
                    </ResponsiveContainer>
                </TarjetaGraficaInterna>
                {/* Distribución por categoría */}
                <TarjetaGraficaInterna>
                    <SubtituloGrafica>
                        <FaChartPie style={{ color: "var(--colorMorado)" }} />
                        Distribución por Origen
                    </SubtituloGrafica>
                    <ResponsiveContainer width="100%" height={280}>
                        <PieChart>
                            <Pie
                                data={rankingCategorias}
                                dataKey="monto"
                                nameKey="nombre"
                                cx="50%"
                                cy="50%"
                                innerRadius={55}
                                outerRadius={85}
                                paddingAngle={3}
                                label={({ percent }) => `${(percent * 100).toFixed(1)}%`}
                                labelLine={false}
                            >
                                {rankingCategorias.map((entry) => (
                                    <Cell key={entry.categoria} fill={entry.color} />
                                ))}
                            </Pie>
                            <Tooltip
                                formatter={(v, _name, item) => `${formatMoney(v)} (${item?.payload?.porcentaje?.toFixed(1)}%)`}
                            />
                        </PieChart>
                    </ResponsiveContainer>

                    <ListaChipsFuentes>
                        {rankingCategorias.map((c) => (
                            <ChipFuente key={c.categoria} title={`${c.nombre}: ${formatMoney(c.monto)}`}>
                                <span className="dot" style={{ background: c.color }} />
                                <span>{c.nombre}</span>
                                <strong>{c.porcentaje.toFixed(1)}%</strong>
                            </ChipFuente>
                        ))}
                    </ListaChipsFuentes>
                </TarjetaGraficaInterna>

            </GridDosGraficas>

            <KpisFuentesGrid>
                <CardKpiFuente>
                    <span className="label">Total Incrementado</span>
                    <strong className="monto" $color={totalGeneral < 0 ? "#b3261e" : "#0a7b34"}>{totalGeneral < 0 ? "" : "+"}{formatMoney(totalGeneral)}</strong>
                    <span className="sub">Cambio neto del capital (aumentos menos retiros)</span>
                </CardKpiFuente>
                <CardKpiFuente>
                    <span className="label">Mayor Fuente</span>
                    <strong className="monto" $color={principal?.color}>{principal?.nombre}</strong>
                    <span className="sub">{formatMoney(principal?.monto)} ({principal?.porcentaje.toFixed(1)}%)</span>
                </CardKpiFuente>
                <CardKpiFuente>
                    <span className="label">Fuentes Activas</span>
                    <strong className="monto" $color="var(--colorMorado)">{rankingCategorias.length}</strong>
                    <span className="sub">Categorías con aportación</span>
                </CardKpiFuente>
            </KpisFuentesGrid>
        </div>
    );
};

const GraficoDiasSemanaYTop = ({ datosDiasYTop }) => {
    const { diasStats, top5Dias, diaMasFuerte } = datosDiasYTop;

    if (!top5Dias?.length) {
        return <Vacio>Necesitas al menos 2 registros para analizar patrones por día.</Vacio>;
    }

    return (
        <GridDosGraficas>
            {/* Análisis por día de la semana */}
            <TarjetaGraficaInterna>
                <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                    <SubtituloGrafica>
                        <FaCalendarDay style={{ color: "var(--colorMorado)" }} />
                        Incrementos por Día de la Semana
                    </SubtituloGrafica>
                    <span style={{ fontSize: 11, color: "#6b6484" }}>
                        Monto total acumulado según el día en que subió tu capital.
                    </span>
                </div>

                <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={diasStats} margin={{ top: 12, right: 10, left: -10, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(83, 59, 143, .06)" vertical={false} />
                        <XAxis
                            dataKey="diaCorto"
                            tick={{ fontSize: 10.5, fill: "#8a8a9a" }}
                            axisLine={{ stroke: "rgba(83, 59, 143, .1)" }}
                            tickLine={false}
                        />
                        <YAxis
                            tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                            tick={{ fontSize: 10, fill: "#8a8a9a" }}
                            axisLine={false}
                            tickLine={false}
                        />
                        <Tooltip
                            formatter={(v, _name, item) => [
                                `${formatMoney(v)} (prom: ${formatMoney(item?.payload?.promedio)})`,
                                "Total acumulado",
                            ]}
                            labelFormatter={(l, items) => items?.[0]?.payload?.dia || l}
                        />
                        <Bar dataKey="totalIncremento" name="Total incremento" radius={[5, 5, 1, 1]}>
                            {diasStats.map((entry) => (
                                <Cell
                                    key={entry.dia}
                                    fill={entry.dia === diaMasFuerte?.dia ? "var(--colorMorado)" : "rgba(83, 59, 143, 0.4)"}
                                />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>

                {diaMasFuerte && (
                    <div style={{
                        background: "rgba(83, 59, 143, 0.06)",
                        border: "1px solid rgba(83, 59, 143, 0.12)",
                        borderRadius: 9,
                        padding: "10px 12px",
                        fontSize: "12px",
                        color: "#211b38",
                        display: "flex",
                        alignItems: "center",
                        gap: 8
                    }}>
                        <FaLightbulb style={{ color: "#d97706", fontSize: 13, flexShrink: 0 }} />
                        <span>
                            Tu día con más incrementos suele ser el <strong>{diaMasFuerte.dia}</strong> (+{formatMoney(diaMasFuerte.totalIncremento)} en {diaMasFuerte.conteo} ocasiones).
                        </span>
                    </div>
                )}
            </TarjetaGraficaInterna>

            {/* Top 5 Días con mayores aumentos */}
            <TarjetaGraficaInterna>
                <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                    <SubtituloGrafica>
                        <FaTrophy style={{ color: "#f59e0b" }} />
                        Top 5 Días con Mayor Incremento
                    </SubtituloGrafica>
                    <span style={{ fontSize: 10.5, color: "#6b6484" }}>
                        Los días récord donde más creció tu capital.
                    </span>
                </div>

                <ListaTopDias>
                    {top5Dias.map((d, index) => {
                        const partesAgrupadas = {};
                        (d.partes || []).forEach((p) => {
                            const monto = Number(p.monto || 0);
                            if (monto <= 0) return;
                            const cat = (p.categoria === "interesesGenerales" || p.categoria === "rendimientos")
                                ? "rendimientos"
                                : (p.categoria || "otros");
                            partesAgrupadas[cat] = (partesAgrupadas[cat] || 0) + monto;
                        });

                        const resumenPartes = Object.entries(partesAgrupadas)
                            .map(([cat, monto]) => `${NOMBRES_GRAFICA_INCREMENTO[cat] || cat}: ${formatMoney(monto)}`)
                            .join(" • ");

                        return (
                            <CardTopDia key={d.fechaKey} $rank={index + 1}>
                                <div className="posicion-wrap">
                                    <span className="badge-pos">#{index + 1}</span>
                                    <div className="dia-meta">
                                        <strong className="fecha">{d.fechaFormateada}</strong>
                                        <span className="dia-semana">{d.diaSemana}</span>
                                    </div>
                                </div>

                                <div className="monto-fuente">
                                    <strong className="monto">+{formatMoney(d.diferencia)}</strong>
                                    {resumenPartes ? (
                                        <span className="resumen-fuentes" title={resumenPartes}>
                                            {resumenPartes}
                                        </span>
                                    ) : (
                                        d.nota && <span className="resumen-fuentes">{d.nota}</span>
                                    )}
                                </div>
                            </CardTopDia>
                        );
                    })}
                </ListaTopDias>
            </TarjetaGraficaInterna>
        </GridDosGraficas>
    );
};

const PanelIncrementos = ({ historial }) => {
    const incrementos = useMemo(() => calcularIncrementosMensuales(historial), [historial]);

    if (incrementos.length === 0) {
        return (
            <PanelIncremento>
                <TituloPanel>Incremento Mensual</TituloPanel>
                <div style={{ fontSize: "12px", color: "#8a8a9a", textAlign: "center", padding: "20px 0" }}>
                    Necesitas más datos para calcular incrementos
                </div>
            </PanelIncremento>
        );
    }

    return (
        <PanelIncremento>
            <TituloPanel>Incremento Mensual</TituloPanel>
            <ListaMeses>
                {incrementos.map((mes) => (
                    <ItemMes key={mes.key} $esCorte={mes.esCorte}>
                        <MesNombre>
                            {mes.nombre}
                            {mes.esCorte ? <BadgeCorte title="Mes de corte anual">Corte</BadgeCorte> : null}
                        </MesNombre>
                        <MesValor $valor={mes.incremento}>
                            <IconoTendencia>
                                {mes.incremento > 0 ? <FaArrowUp /> : mes.incremento < 0 ? <FaArrowDown /> : <FaMinus />}
                            </IconoTendencia>
                            {mes.incremento > 0 ? "+" : ""}{formatMoney(mes.incremento)}
                        </MesValor>
                    </ItemMes>
                ))}
            </ListaMeses>
        </PanelIncremento>
    );
};

const FilaNota = ({ fila, onActualizarNota, onEditarIncrementos }) => {
    const [valorLocal, setValorLocal] = useState(fila.nota || "");
    const inputRef = useRef(null);

    useEffect(() => {
        setValorLocal(fila.nota || "");
    }, [fila.nota, fila.fechaKey]);

    const handleBlur = useCallback(() => {
        if (valorLocal !== (fila.nota || "")) {
            onActualizarNota(fila.fechaKey, valorLocal);
        }
    }, [valorLocal, fila.nota, fila.fechaKey, onActualizarNota]);

    const handleKeyDown = useCallback((e) => {
        if (e.key === "Enter") {
            e.target.blur();
        }
    }, []);

    return (
        <tr>
            <Td>{formatFechaTabla(fila.fechaKey)}</Td>
            <Td>
                {formatMoney(fila.valorActual)}
                {fila.capitalCapturado !== null && (
                    <ChipAjustado title={`Lectura corregida. Se había capturado ${formatMoney(fila.capitalCapturado)}.`}>
                        Ajustado
                    </ChipAjustado>
                )}
            </Td>
            <Td>
                {fila.diferencia === null ? (
                    "\u2014"
                ) : (
                    <Diferencia $valor={fila.diferencia}>
                        {fila.diferencia > 0 ? "+" : ""}
                        {formatMoney(fila.diferencia)}
                    </Diferencia>
                )}
            </Td>
            <Td>
                {fila.rendimientoDia?.porcentaje == null ? (
                    "—"
                ) : (
                    <Diferencia
                        $valor={fila.rendimientoDia.porcentaje}
                        title={`Rendimiento ${formatMoney(fila.rendimientoDia.rendimiento)} sobre ${formatMoney(fila.rendimientoDia.base)} del día anterior. Aportes y retiros no cuentan. Acumulado del año: ${fila.rendimientoDia.acumulado.toFixed(2)}%.`}
                    >
                        {fila.rendimientoDia.porcentaje > 0 ? "+" : ""}
                        {fila.rendimientoDia.porcentaje.toFixed(3)}%
                    </Diferencia>
                )}
            </Td>
            <TdNota>
                {/* El punto inicial es sintético: sale de kpis, no del historial,
                    así que no hay snapshot al que guardarle una nota. */}
                {fila.esInicial ? (
                    <span style={{ fontSize: "12px", color: "#8a8a9a" }}>{fila.nota}</span>
                ) : (
                    <>
                        {fila.notasIndividuales && (
                            <NotaPartes title="Notas de las partes">
                                {fila.notasIndividuales}
                            </NotaPartes>
                        )}
                        <InputNota
                            ref={inputRef}
                            value={valorLocal}
                            placeholder="Nota..."
                            onChange={(e) => setValorLocal(e.target.value)}
                            onBlur={handleBlur}
                            onKeyDown={handleKeyDown}
                        />
                    </>
                )}
            </TdNota>
            <Td>
                {!fila.esInicial && (
                    <BtnIncrementos
                        type="button"
                        onClick={() => onEditarIncrementos?.(fila)}
                        title="Desglosar el cambio o corregir la lectura del día"
                    >
                        <FaEdit /> {fila.cantidadPartes} {fila.cantidadPartes === 1 ? "parte" : "partes"}
                    </BtnIncrementos>
                )}
            </Td>
        </tr>
    );
};

export const GraficaHistorial = ({ historial = [], kpis = {}, cuentas = {}, onActualizarNota, onActualizarIncrementos, onCorregirLectura }) => {
    const [vistaGrafica, setVistaGrafica] = useState("evolucion");
    const [lineasVisibles, setLineasVisibles] = useState({
        capitalTotal: true,
        liquido: true,
        inversiones: true,
        inversionesLargo: true,
        responsabilidades: true,
    });
    const [incrementoEditando, setIncrementoEditando] = useState(null);
    const [borradoresIncremento, setBorradoresIncremento] = useState([]);
    const [valorCorregido, setValorCorregido] = useState("");
    const [conciliarAbierto, setConciliarAbierto] = useState(false);

    const cargarBorradores = (partes) => setBorradoresIncremento(partes.map((item) => ({
        categoria: item.categoria || "interesesGenerales",
        monto: item.monto ?? 0,
        nota: item.nota || "",
        cuentaId: item.cuentaId || "",
        cuenta: item.cuenta || "",
    })));

    const abrirEditorIncremento = useCallback((fila) => {
        setValorCorregido(String(fila.valorActual));
        setConciliarAbierto(false);
        cargarBorradores(ajustarIncrementosAlCambio(fila.incrementos, fila.diferencia || 0));
        setIncrementoEditando(fila);
    }, []);

    const actualizarBorradorIncremento = (index, campo, valor) => {
        setBorradoresIncremento((prev) => prev.map((item, itemIndex) => (
            itemIndex === index ? { ...item, [campo]: valor } : item
        )));
    };

    const agregarBorradorIncremento = () => {
        // Por defecto un cambio se toma como rendimiento (ver ahorrosRendimientos.js).
        setBorradoresIncremento((prev) => [...prev, { categoria: "rendimientos", monto: 0, nota: "", cuentaId: "", cuenta: "" }]);
    };

    const guardarDesglose = () => {
        if (!incrementoEditando || !onActualizarIncrementos) return;
        onActualizarIncrementos(incrementoEditando.fechaKey, borradoresIncremento.map(({ cuentaId, cuenta, ...item }) => ({
            ...item,
            monto: Number(item.monto) || 0,
            // Sin cuenta la parte queda como manual y el reparto automático la respeta.
            ...(cuentaId ? { cuentaId, cuenta: nombresCuentas[cuentaId] || cuenta || "" } : {}),
        })));
        setIncrementoEditando(null);
    };

    /* Cuentas para asignar cada parte del desglose; las cerradas o borradas conservan su nombre guardado. */
    const nombresCuentas = useMemo(() => nombresDeCuentas(cuentas), [cuentas]);
    const cuentasCerradasIds = useMemo(() => {
        const ids = new Set();
        Object.values(cuentas || {}).forEach((lista) => {
            (lista || []).forEach((cuenta) => {
                if (cuenta?.id && cuenta.cerrada) ids.add(cuenta.id);
            });
        });
        return ids;
    }, [cuentas]);
    const opcionesCuenta = useMemo(() => {
        const idsEnBorrador = new Set(borradoresIncremento.map((item) => item.cuentaId).filter(Boolean));
        const opciones = Object.entries(nombresCuentas)
            .filter(([id, nombre]) => nombre && (!cuentasCerradasIds.has(id) || idsEnBorrador.has(id)))
            .map(([value, label]) => ({
                value,
                label: cuentasCerradasIds.has(value) ? `${label} (cerrada)` : label,
            }));
        borradoresIncremento.forEach((item) => {
            if (item.cuentaId && !nombresCuentas[item.cuentaId]) {
                opciones.push({ value: item.cuentaId, label: `${item.cuenta || "Cuenta"} (eliminada)` });
            }
        });
        return [{ value: "", label: "Sin cuenta" }, ...opciones];
    }, [nombresCuentas, cuentasCerradasIds, borradoresIncremento]);

    const corregirLectura = (valor) => {
        if (!incrementoEditando || !onCorregirLectura || !Number.isFinite(Number(valor))) return;
        onCorregirLectura(incrementoEditando.fechaKey, Number(valor));
        setIncrementoEditando(null);
    };

    // El valor de hoy sale de las cuentas: se corrige editando el saldo, no aquí.
    const esLecturaDeHoy = incrementoEditando?.fechaKey === toFechaKey(new Date());

    /* Desglose calculado de cero con los saldos del día; se revisa antes de guardarlo. */
    const desgloseRecalculado = useMemo(() => (incrementoEditando
        ? recalcularDesgloseDelDia({
            historial,
            fechaKey: incrementoEditando.fechaKey,
            capitalInicial: kpis?.capitalInicial ?? null,
            nombres: nombresCuentas,
        })
        : null), [historial, incrementoEditando, kpis?.capitalInicial, nombresCuentas]);

    /* Acciones del desglose en un solo menú; el select no guarda valor, solo dispara. */
    const opcionesAccionDesglose = [
        onCorregirLectura && {
            value: "corregir",
            label: conciliarAbierto ? "Ocultar corrección de lectura" : "¿La lectura del día quedó mal?",
        },
        desgloseRecalculado && { value: "recalcular", label: "Recalcular con los saldos" },
    ].filter(Boolean);

    const elegirAccionDesglose = (accion) => {
        if (accion === "corregir") setConciliarAbierto((abierto) => !abierto);
        if (accion === "recalcular" && desgloseRecalculado) cargarBorradores(desgloseRecalculado);
    };

    const refColumnaGrafica = useRef(null);
    const topSticky = useTopSticky(refColumnaGrafica);

    const toggleLinea = (key) => {
        setLineasVisibles((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    /*
     * La línea base del año vive en `kpis`, no en `historial`, así que hay que
     * anteponerla como punto de partida. Sin ella la gráfica arrancaba en el
     * primer movimiento y no se veía el incremento contra el inicio del año.
     * Solo se antepone si es anterior al primer snapshot: si ya coincide con él
     * (por ejemplo el año que se abre por corte anual) duplicaría el punto.
     */
    const puntoInicial = useMemo(() => {
        const base = kpis?.capitalInicial;
        if (base === undefined || base === null) return null;

        const fecha = kpis?.fechaInicio;
        const fechaKey = fecha
            ? toFechaKey(fecha.toDate ? fecha.toDate() : new Date(fecha))
            : null;
        if (!fechaKey) return null;

        const primero = historial[0];
        if (primero && String(primero.fechaKey) <= fechaKey) return null;

        return {
            fechaKey,
            capitalTotal: Number(base || 0),
            liquido: 0,
            inversiones: 0,
            inversionesLargo: 0,
            responsabilidades: 0,
            nota: "Inicio del año",
            esInicial: true,
        };
    }, [kpis?.capitalInicial, kpis?.fechaInicio, historial]);

    const serie = useMemo(
        () => (puntoInicial ? [puntoInicial, ...historial] : historial),
        [puntoInicial, historial]
    );

    const datos = useMemo(() => serie.map((h) => ({
        fechaKey: h.fechaKey,
        capitalTotal: h.capitalTotal || 0,
        liquido: h.liquido || 0,
        inversiones: h.inversiones || 0,
        inversionesLargo: h.inversionesLargo || 0,
        responsabilidades: h.responsabilidades || 0,
    })), [serie]);

    const datosRendimientoCuenta = useMemo(() => Object.entries(resumenRendimientoPorCuenta(serie))
        .filter(([, item]) => Math.abs(item.rendimiento) > 0.005)
        .map(([id, item]) => ({
            id,
            nombre: nombresCuentas[id] || "Cuenta",
            rendimiento: item.rendimiento,
            tasaAnual: item.tasaAnual,
            etiqueta: item.tasaAnual === null ? "" : `${item.tasaAnual}%`,
        }))
        .sort((a, b) => b.rendimiento - a.rendimiento), [serie, nombresCuentas]);

    const datosComposicion = useMemo(() => {
        const ultimo = serie[serie.length - 1];
        if (!ultimo) return [];
        const datosBase = [
            { nombre: "Líquido", valor: Math.abs(Number(ultimo.liquido || 0)), color: COLORES.liquido },
            { nombre: "Inversiones", valor: Math.abs(Number(ultimo.inversiones || 0)), color: COLORES.inversiones },
            { nombre: "A largo plazo", valor: Math.abs(Number(ultimo.inversionesLargo || 0)), color: COLORES.inversionesLargo },
            { nombre: "Responsabilidades", valor: Math.abs(Number(ultimo.responsabilidades || 0)), color: COLORES.responsabilidades },
        ].filter((item) => item.valor > 0);
        const total = datosBase.reduce((suma, item) => suma + item.valor, 0);

        return datosBase.map((item) => ({
            ...item,
            size: item.valor,
            percentage: total > 0 ? (item.valor / total) * 100 : 0,
        }));
    }, [serie]);

    const datosFuentesIncremento = useMemo(() => {
        const totalesPorCategoria = {
            rendimientos: 0,
            cashback: 0,
            aumentoCapital: 0,
            prestamos: 0,
            otros: 0,
        };

        const porMes = {};

        for (let index = 1; index < serie.length; index++) {
            const item = serie[index];
            const prev = serie[index - 1];
            const origenes = origenDelCambio(item, Number(prev?.capitalTotal || 0));
            if (Object.keys(origenes).length === 0) continue;

            const [y, m] = (item.fechaKey || "").split("-");
            const mesKey = `${y}-${m}`;
            const mesNombre = MESES_CORTOS[parseInt(m, 10) - 1] || "";

            if (!porMes[mesKey]) {
                porMes[mesKey] = {
                    key: mesKey,
                    periodo: `${mesNombre} ${y}`,
                    rendimientos: 0,
                    cashback: 0,
                    aumentoCapital: 0,
                    prestamos: 0,
                    otros: 0,
                    total: 0,
                };
            }

            // Con signo: los retiros restan del aumento a capital, así un error corregido después se cancela.
            Object.entries(origenes).forEach(([cat, monto]) => {
                const clave = totalesPorCategoria[cat] !== undefined ? cat : "otros";
                totalesPorCategoria[clave] += monto;
                porMes[mesKey][clave] += monto;
                porMes[mesKey].total += monto;
            });
        }

        const totalGeneral = Object.values(totalesPorCategoria).reduce((a, b) => a + b, 0);
        const totalPositivo = Object.values(totalesPorCategoria).reduce((a, b) => a + Math.max(0, b), 0);

        const rankingCategorias = Object.entries(totalesPorCategoria)
            .map(([cat, monto]) => ({
                categoria: cat,
                nombre: NOMBRES_GRAFICA_INCREMENTO[cat] || cat,
                monto: Math.round(monto * 100) / 100,
                porcentaje: totalPositivo > 0 ? (monto / totalPositivo) * 100 : 0,
                color: COLORES_GRAFICA_INCREMENTO[cat] || "#8884d8",
            }))
            .filter((c) => c.monto > 0)
            .sort((a, b) => b.monto - a.monto);

        const datosMeses = Object.values(porMes).sort((a, b) => a.key.localeCompare(b.key));

        return {
            totalesPorCategoria,
            totalGeneral,
            rankingCategorias,
            datosMeses,
        };
    }, [serie]);

    const datosDiasSemanaYTop = useMemo(() => {
        const DIAS_NOMBRES = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
        const DIAS_CORTOS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

        const diasStats = DIAS_NOMBRES.map((nom, i) => ({
            id: i,
            dia: nom,
            diaCorto: DIAS_CORTOS[i],
            totalIncremento: 0,
            conteo: 0,
            promedio: 0,
        }));

        const todosLosDiasConIncremento = [];

        for (let index = 1; index < serie.length; index++) {
            const item = serie[index];
            const prev = serie[index - 1];
            const diff = Number(item.capitalTotal || 0) - Number(prev?.capitalTotal || 0);
            if (diff <= 0 || !item.fechaKey) continue;

            const [y, m, d] = item.fechaKey.split("-").map(Number);
            const dateObj = new Date(y, m - 1, d);
            const diaIdx = (dateObj.getDay() + 6) % 7;

            diasStats[diaIdx].totalIncremento += diff;
            diasStats[diaIdx].conteo += 1;

            const partes = ajustarIncrementosAlCambio(item.incrementos, diff);
            todosLosDiasConIncremento.push({
                fechaKey: item.fechaKey,
                fechaFormateada: formatFechaTabla(item.fechaKey),
                diaSemana: DIAS_NOMBRES[diaIdx],
                diferencia: diff,
                nota: item.nota || "",
                partes,
            });
        }

        diasStats.forEach((d) => {
            d.promedio = d.conteo > 0 ? Math.round(d.totalIncremento / d.conteo) : 0;
            d.totalIncremento = Math.round(d.totalIncremento);
        });

        const top5Dias = [...todosLosDiasConIncremento]
            .sort((a, b) => b.diferencia - a.diferencia)
            .slice(0, 5);

        const diaMasFuerte = [...diasStats].sort((a, b) => b.totalIncremento - a.totalIncremento)[0];

        return {
            diasStats,
            top5Dias,
            diaMasFuerte,
        };
    }, [serie]);

    /*
     * % de cada día sobre el capital del día anterior. Con punto inicial, ese
     * punto ya es la base del primer día; si no, la base sale de kpis.
     */
    const rendimientoPorDia = useMemo(() => {
        const base = puntoInicial ? null : (kpis?.capitalInicial ?? null);
        return Object.fromEntries(serieRendimientoDiario(serie, base).map((dia) => [dia.fechaKey, dia]));
    }, [serie, puntoInicial, kpis?.capitalInicial]);

    const datosTabla = useMemo(() =>
        serie
            .map((item, index) => {
                const valorActual = Number(item.capitalTotal || 0);
                const valorAnterior = index > 0 ? Number(serie[index - 1]?.capitalTotal || 0) : null;
                const diferencia = valorAnterior === null ? null : valorActual - valorAnterior;
                const incrementos = item.incrementos || [];

                return {
                    fechaKey: item.fechaKey,
                    valorActual,
                    diferencia,
                    nota: item.nota || "",
                    incrementos,
                    notasIndividuales: incrementos
                        .map((incremento) => {
                            const nota = String(incremento?.nota || "").trim();
                            const cuenta = incremento?.cuentaId
                                ? (nombresCuentas[incremento.cuentaId] || incremento.cuenta || "")
                                : "";
                            return [cuenta, nota].filter(Boolean).join(": ");
                        })
                        .filter(Boolean)
                        .join(", "),
                    cantidadPartes: incrementos.length || (diferencia ? 1 : 0),
                    esInicial: Boolean(item.esInicial),
                    capitalCapturado: item.capitalCapturado ?? null,
                    rendimientoDia: item.esInicial ? null : rendimientoPorDia[item.fechaKey],
                };
            })
            .reverse(),
        [serie, nombresCuentas, rendimientoPorDia]
    );

    return (
        <Container data-tour="ahorros-grafica">
            <Header>
                <div>
                    <Titulo>Lectura del capital</Titulo>
                    <TextoIntroduccion>Elige la gráfica que necesitas consultar. La evolución queda seleccionada por defecto.</TextoIntroduccion>
                </div>
                <SelectorVistas aria-label="Gráficas de ahorro">
                    <BotonVista
                        type="button"
                        $activo={vistaGrafica === "evolucion"}
                        aria-pressed={vistaGrafica === "evolucion"}
                        onClick={() => setVistaGrafica("evolucion")}
                    >
                        <FaChartLine /> Evolución
                    </BotonVista>

                    <BotonVista
                        type="button"
                        $activo={vistaGrafica === "fuentes"}
                        aria-pressed={vistaGrafica === "fuentes"}
                        onClick={() => setVistaGrafica("fuentes")}
                    >
                        <FaChartPie /> Fuentes de incremento
                    </BotonVista>

                    <SelectMasGraficasVisual
                        aria-label="Más gráficas de ahorro"
                        placeholder="Más análisis"
                        value={VISTAS_SELECTOR.includes(vistaGrafica) ? vistaGrafica : ""}
                        $activo={VISTAS_SELECTOR.includes(vistaGrafica)}
                        onChange={(e) => {
                            if (e.target.value) setVistaGrafica(e.target.value);
                        }}
                        options={[
                            { value: "rendimientoCuenta", label: "Rendimiento por cuenta" },
                            { value: "diasSemana", label: "Días & Top 5" },
                            { value: "composicion", label: "Composición actual" },
                        ]}
                    />
                </SelectorVistas>
            </Header>

            <ContenidoAhorros>
                <ColumnaGrafica ref={refColumnaGrafica} $top={topSticky}>
            {vistaGrafica === "evolucion" && (
                <>
                    <EncabezadoGrafico>
                        <DescripcionGrafico>Activa o desactiva las líneas para comparar rubros.</DescripcionGrafico>
                        <LeyendaPersonalizada>
                            {Object.entries(NOMBRES).map(([key, nombre]) => (
                                <ItemLeyenda
                                    key={key}
                                    $oculto={!lineasVisibles[key]}
                                    onClick={() => toggleLinea(key)}
                                >
                                    <PuntoColor $color={COLORES[key]} />
                                    {nombre}
                                </ItemLeyenda>
                            ))}
                        </LeyendaPersonalizada>
                    </EncabezadoGrafico>
                    {serie.length < 2 ? (
                        <Vacio>Necesitas al menos 2 días de datos para ver la evolución.</Vacio>
                    ) : (
                        <GraficaLayout>
                            <GraficaWrapper><GraficoEvolucion datos={datos} lineasVisibles={lineasVisibles} /></GraficaWrapper>
                            <PanelIncrementos historial={serie} />
                        </GraficaLayout>
                    )}
                </>
            )}

            {vistaGrafica === "fuentes" && (
                <>
                    <EncabezadoGrafico>
                        <DescripcionGrafico>De dónde provienen tus incrementos: rendimientos, cashback, aumento a capital y más.</DescripcionGrafico>
                    </EncabezadoGrafico>
                    <GraficoFuentesIncremento datosFuentes={datosFuentesIncremento} />
                </>
            )}

            {vistaGrafica === "diasSemana" && (
                <>
                    <EncabezadoGrafico>
                        <DescripcionGrafico>Días de la semana con mayor actividad y récord de los mejores 5 días.</DescripcionGrafico>
                    </EncabezadoGrafico>
                    <GraficoDiasSemanaYTop datosDiasYTop={datosDiasSemanaYTop} />
                </>
            )}

            {vistaGrafica === "rendimientoCuenta" && (
                <>
                    <EncabezadoGrafico><DescripcionGrafico>Rendimiento acumulado del año por cuenta y su tasa anual aproximada. Solo cuenta lo que marcaste como rendimiento o intereses.</DescripcionGrafico></EncabezadoGrafico>
                    {datosRendimientoCuenta.length ? <GraficoRendimientoCuenta datos={datosRendimientoCuenta} /> : <Vacio>Aún no hay rendimientos asignados a una cuenta este año.</Vacio>}
                </>
            )}

            {vistaGrafica === "composicion" && (
                <>
                    <EncabezadoGrafico><DescripcionGrafico>Peso de cada rubro en tu último registro disponible.</DescripcionGrafico></EncabezadoGrafico>
                    {datosComposicion.length ? <GraficoComposicion datos={datosComposicion} /> : <Vacio>No hay saldos para construir la composición actual.</Vacio>}
                </>
            )}

                </ColumnaGrafica>
                <ColumnaTabla>
            <SeccionTabla>
                {datosTabla.length === 0 ? (
                    <Vacio style={{ height: 140 }}>Aún no hay historial para mostrar la tabla.</Vacio>
                ) : (
                    <TablaWrapper>
                        <Tabla>
                            <thead>
                                <tr>
                                    <Th>Día</Th>
                                    <Th>Valor actual</Th>
                                    <Th>Diferencia</Th>
                                    <Th title="Rendimiento del día sobre el capital del día anterior">% día</Th>
                                    <Th>Nota</Th>
                                    <Th>Desglose</Th>
                                </tr>
                            </thead>
                            <tbody>
                                {datosTabla.map((fila) => (
                                    <FilaNota
                                        key={fila.fechaKey}
                                        fila={fila}
                                        onActualizarNota={onActualizarNota}
                                        onEditarIncrementos={abrirEditorIncremento}
                                    />
                                ))}
                            </tbody>
                        </Tabla>
                    </TablaWrapper>
                )}
            </SeccionTabla>
                </ColumnaTabla>
            </ContenidoAhorros>
            <ModalGenerico
                isOpen={Boolean(incrementoEditando)}
                onClose={() => setIncrementoEditando(null)}
                encabezado={
                    <ModalEncabezado
                        icon={<FaLayerGroup />}
                        title="Desglose y conciliación"
                        description="Cada parte dice de qué cuenta vino y qué fue (por defecto, si subió es rendimiento y si bajó es retiro; si fue dinero nuevo, Aumento a capital). Si la lectura del día quedó mal, corrígela aquí."
                    />
                }
            >
                <EditorIncrementos>
                    <AccionesDesglose>
                        <TotalAsignadoBar>
                            Total asignado: <strong>{formatMoney(borradoresIncremento.reduce((sum, item) => sum + (Number(item.monto) || 0), 0))}</strong>
                            {incrementoEditando && <span> de {formatMoney(incrementoEditando.diferencia || 0)}</span>}
                        </TotalAsignadoBar>
                        {opcionesAccionDesglose.length > 0 && (
                            <SelectAccionDesglose
                                value=""
                                placeholder="Acciones"
                                aria-label="Acciones del desglose"
                                options={opcionesAccionDesglose}
                                onChange={(event) => elegirAccionDesglose(event.target.value)}
                            />
                        )}
                    </AccionesDesglose>
                    {onCorregirLectura && conciliarAbierto && (
                        <SeccionConciliar>
                            {esLecturaDeHoy ? (
                                <p>El valor de hoy se calcula con los saldos de tus cuentas. Si hay un error, corrige el saldo en la tabla de cuentas.</p>
                            ) : (
                                <>
                                    <p>
                                        Escribe el capital real de ese día. Se recalculan su diferencia y la del día
                                        siguiente, así un error de captura no aparece como ganancia un día y pérdida al otro.
                                    </p>
                                    <FilaConciliar>
                                        <ControlIncremento
                                            type="number"
                                            inputMode="decimal"
                                            step="0.01"
                                            value={valorCorregido}
                                            onChange={(event) => setValorCorregido(event.target.value)}
                                            aria-label="Capital real del día"
                                        />
                                        <BtnAccionIncremento
                                            type="button"
                                            onClick={() => corregirLectura(valorCorregido)}
                                            disabled={valorCorregido === "" || Number(valorCorregido) === incrementoEditando?.valorActual}
                                        >
                                            <FaCheck /> Corregir lectura
                                        </BtnAccionIncremento>
                                        {incrementoEditando?.capitalCapturado !== null && incrementoEditando?.capitalCapturado !== undefined && (
                                            <BtnAccionIncremento
                                                type="button"
                                                $secundario
                                                onClick={() => corregirLectura(incrementoEditando.capitalCapturado)}
                                                title={`Volver a ${formatMoney(incrementoEditando.capitalCapturado)}`}
                                            >
                                                <FaUndo /> Restaurar original
                                            </BtnAccionIncremento>
                                        )}
                                    </FilaConciliar>
                                </>
                            )}
                        </SeccionConciliar>
                    )}
                    {borradoresIncremento.map((item, index) => (
                        <FilaIncremento key={`${incrementoEditando?.fechaKey}-${index}`}>
                            <SelectIncrementoVisual
                                className="cuenta"
                                value={item.cuentaId || ""}
                                onChange={(event) => actualizarBorradorIncremento(index, "cuentaId", event.target.value)}
                                aria-label="Cuenta de la que viene"
                                placeholder="Sin cuenta"
                                options={opcionesCuenta}
                            />
                            <SelectIncrementoVisual
                                value={item.categoria}
                                onChange={(event) => actualizarBorradorIncremento(index, "categoria", event.target.value)}
                                aria-label="Categoría del incremento"
                                options={CATEGORIAS_INCREMENTO}
                            />
                            <ControlIncremento
                                type="number"
                                inputMode="decimal"
                                step="0.01"
                                value={item.monto}
                                onChange={(event) => actualizarBorradorIncremento(index, "monto", event.target.value)}
                                aria-label="Monto del incremento"
                            />
                            <ControlIncremento
                                className="nota"
                                type="text"
                                value={item.nota}
                                onChange={(event) => actualizarBorradorIncremento(index, "nota", event.target.value)}
                                placeholder="Nota"
                                aria-label="Nota del incremento"
                            />
                            <BtnIconoIncremento
                                type="button"
                                title="Eliminar parte"
                                aria-label="Eliminar parte"
                                onClick={() => setBorradoresIncremento((prev) => prev.filter((_, itemIndex) => itemIndex !== index))}
                                disabled={borradoresIncremento.length === 1}
                            >
                                <FaTrash />
                            </BtnIconoIncremento>
                        </FilaIncremento>
                    ))}
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                        <BtnAccionIncremento type="button" $secundario onClick={agregarBorradorIncremento}>
                            <FaPlus /> Agregar parte
                        </BtnAccionIncremento>
                        <div style={{ display: "flex", gap: 8 }}>
                            <BtnAccionIncremento type="button" $secundario onClick={() => setIncrementoEditando(null)}>Cancelar</BtnAccionIncremento>
                            <BtnAccionIncremento
                                type="button"
                                onClick={guardarDesglose}
                                disabled={Math.abs(
                                    borradoresIncremento.reduce((sum, item) => sum + (Number(item.monto) || 0), 0)
                                    - Number(incrementoEditando?.diferencia || 0)
                                ) > 0.01}
                            >
                                <FaCheck /> Guardar desglose
                            </BtnAccionIncremento>
                        </div>
                    </div>
                </EditorIncrementos>
            </ModalGenerico>
        </Container>
    );
};
