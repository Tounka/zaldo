import styled from "styled-components";
import { SelectVisual } from "../genericos/SelectVisual";
import { avisarError } from "../../funciones/utils/avisos";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAppStore } from "../../stores/useAppStore";
import { useCampos } from "../../stores/useCampos";
import { useModalStore } from "../../stores/useModalStore";
import { Field, Form, Formik, useFormikContext } from "formik";
import { validarCampoRequerido } from "../../funciones/validaciones";
import { ModalEncabezado, ModalGenerico, RejillaCamposModal } from "./ModalGenerico";
import { categoriasEsqueleto, tipoDeCuentaInput } from "../../funciones/utils/esqueletos";
import {
  FaArrowDown,
  FaArrowUp,
  FaPen,
  FaDollarSign,
  FaCheck,
  FaStar,
  FaTags,
  FaRegClock,
  FaChevronDown,
  FaExclamationTriangle,
  FaWallet,
  FaUser,
  FaPlus,
  FaSearch,
  FaUniversity,
  FaExchangeAlt,
  FaThLarge,
  FaHeart,
  FaEyeSlash,
  FaPiggyBank,
  FaHourglassHalf,
  FaHistory,
  FaMagic,
  FaSpinner,
} from "react-icons/fa";
import { esCuentaTemporal, obtenerClasificacionCuenta } from "../../funciones/utils/cuentas";
import { useNavigate } from "react-router-dom";
import { registrarMovimiento } from "../../funciones/registrarMovimientos";
import { festejarTopo } from "../../stores/useTopoStore";
import {
  CATEGORIAS_INTERNAS_PAREJA,
  ORIGENES_PAGO_PAREJA,
  REGLAS_REPARTO,
  calcularVistaPreviaRepartoPareja,
  construirGastoParejaPayload,
  filtrarCategoriasGastoPareja,
  obtenerMiembrosNormalizados,
  redondearCentavos,
} from "../../funciones/parejaCalculos";
import {
  agregarMovimientoPareja,
  generarIdMovimientoPareja,
} from "../../funciones/firebase/pareja";
import {
  fechaLocalISO,
  fechaLocalISOConDesfase,
} from "../../funciones/utils/fechas";
import {
  obtenerUltimaCuentaUsada,
  ordenarCategoriasPorUso,
} from "../../funciones/utils/preferenciasCaptura";
import { obtenerFondoTarjeta } from "../../funciones/fondosTarjetas";
import { adaptadorTxtLabel } from "../../funciones/utils/adaptadorTxtLabel";
import { formatearMonedaSegunPreferencia } from "../../funciones/utils/moneda";
import { SelectorCategoriaVisual } from "../categorias/SelectorCategoriaVisual";
import { useAutoCategoria } from "../categorias/useAutoCategoria";
import { SelectorCuentaDesplegable } from "../cuentas/SelectorCuentaDesplegable";

/* =======================
   ESTILOS GENERALES
======================= */

const ContenedorModal = styled.div`
  width: 100%;
  max-width: none;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px 20px 24px 20px;
  box-sizing: border-box;

  @media (max-width: 640px) {
    padding: 14px 14px 24px 14px;
    gap: 12px;
  }
`;

/* =======================
   PASO 1: SELECCIONAR CUENTA
======================= */

const ListaAcordeones = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  flex: 1 1 auto;
  /* Deja sitio al buscador y a la barra de acciones de arriba. */
  max-height: min(520px, max(220px, calc(100dvh - 300px)));
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
  -webkit-overflow-scrolling: touch;
  padding-right: 4px;

  &::-webkit-scrollbar {
    width: 6px;
  }
  &::-webkit-scrollbar-thumb {
    background: #cbd5e1;
    border-radius: 999px;
  }
`;

const Acordeon = styled.div`
  flex: 0 0 auto;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  background: #ffffff;
  overflow: hidden;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.02);
`;

const CabeceraAcordeon = styled.button`
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px;
  border: 0;
  background: ${({ $abierto }) => ($abierto ? "#f8fafc" : "#ffffff")};
  color: #1e293b;
  font: inherit;
  font-size: 14px;
  font-weight: 800;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease;

  &:hover {
    background: #f1f5f9;
  }

  & > span:first-child {
    min-width: 0;
    flex: 1 1 auto;
  }

  @media (max-width: 480px) {
    padding: 11px 12px;
    font-size: 13px;
  }
`;

const ConteoAcordeon = styled.span`
  min-width: 22px;
  padding: 2px 7px;
  border-radius: 999px;
  background: #e2e8f0;
  color: #475569;
  font-size: 11px;
  font-weight: 800;
  text-align: center;
`;

const TotalAcordeon = styled.span`
  margin-left: auto;
  color: ${({ $negativo }) => ($negativo ? "#ef4444" : "#10b981")};
  font-size: 13px;
  font-weight: 800;
  font-family: 'SF Mono', 'Fira Code', monospace;
  white-space: nowrap;
`;

const FlechaAcordeon = styled.span`
  display: grid;
  place-items: center;
  color: #64748b;
  font-size: 11px;
  transform: rotate(${({ $abierto }) => ($abierto ? "180deg" : "0deg")});
  transition: transform 0.2s ease;
`;

const CuerpoAcordeon = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  padding: 12px;
  background: #f8fafc;
  border-top: 1px solid #e2e8f0;

  @media (max-width: 480px) {
    gap: 8px;
    padding: 10px;
  }

  @media (max-width: 340px) {
    grid-template-columns: 1fr;
  }
`;

/*
 * El hijo directo no lleva padding: el padding no se comprime con 0fr, y antes
 * dejaba asomar ~25 px de tarjetas con el acordeón cerrado. Cerrado también
 * queda oculto para el teclado y los lectores de pantalla.
 */
const AcordeonContenido = styled.div`
  display: grid;
  grid-template-rows: ${({ $abierto }) => ($abierto ? "1fr" : "0fr")};
  visibility: ${({ $abierto }) => ($abierto ? "visible" : "hidden")};
  transition:
    grid-template-rows 0.24s ease,
    visibility 0s linear ${({ $abierto }) => ($abierto ? "0s" : "0.24s")};

  & > * {
    min-height: 0;
    overflow: hidden;
  }
`;

const BarraSeleccion = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const BuscadorCuentas = styled.label`
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 12px;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: #f8fafc;
  color: #64748b;
  font-size: 13px;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;

  &:focus-within {
    border-color: var(--colorMorado);
    box-shadow: 0 0 0 3px rgba(83, 59, 143, 0.12);
  }

  input {
    flex: 1;
    min-width: 0;
    border: 0;
    background: transparent;
    color: #1e293b;
    font: inherit;
    outline: none;
  }
`;

const AccionesCuentas = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;

  @media (max-width: 560px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

const BotonAccionCuenta = styled.button`
  min-width: 0;
  min-height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 0 10px;
  border: 1px solid ${({ $destacado }) => ($destacado ? "transparent" : "#e2e8f0")};
  border-radius: 11px;
  background: ${({ $destacado }) => ($destacado ? "var(--colorMorado)" : "#ffffff")};
  color: ${({ $destacado }) => ($destacado ? "#ffffff" : "#334155")};
  font: inherit;
  font-size: 12px;
  font-weight: 800;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, transform 0.15s ease;

  svg {
    flex-shrink: 0;
    font-size: 12px;
    color: ${({ $destacado }) => ($destacado ? "#ffffff" : "var(--colorMorado)")};
  }

  &:hover {
    border-color: var(--colorMorado);
    background: ${({ $destacado }) => ($destacado ? "#45307a" : "#f7f4ff")};
  }

  &:active {
    transform: scale(0.97);
  }

  &:focus-visible {
    outline: 2px solid var(--colorMorado);
    outline-offset: 2px;
  }
`;

const EnlaceHistoricoTemporales = styled.button`
  align-self: flex-end;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: #64748b;
  font: inherit;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;

  &:hover {
    background: #f1f5f9;
    color: var(--colorMorado);
  }
`;

const BotonParejaSinCuenta = styled.button`
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border: 1.5px dashed #f472b6;
  border-radius: 12px;
  background: linear-gradient(135deg, #fdf2f8 0%, #fff1f2 100%);
  color: #9d174d;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, transform 0.15s ease, background 0.15s ease;

  &:hover {
    border-color: #db2777;
    background: #fce7f3;
    transform: translateY(-1px);
  }

  .izq {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .icono {
    width: 32px;
    height: 32px;
    border-radius: 9px;
    background: #fbcfe8;
    color: #9d174d;
    display: grid;
    place-items: center;
    flex-shrink: 0;
    font-size: 13px;
  }

  .texto {
    display: flex;
    flex-direction: column;
    gap: 1px;
    min-width: 0;

    strong {
      font-size: 12.5px;
      font-weight: 800;
      color: #831843;
    }

    span {
      font-size: 11px;
      font-weight: 600;
      color: #9d174d;
    }
  }

  .badge {
    flex-shrink: 0;
    padding: 3px 8px;
    border-radius: 999px;
    background: #ffffff;
    border: 1px solid #f9a8d4;
    font-size: 10.5px;
    font-weight: 800;
    color: #9d174d;
  }
`;

const AcordeonVacio = styled.p`
  margin: 0;
  padding: 14px;
  color: #94a3b8;
  font-size: 12px;
  text-align: center;
`;

const TarjetaCuenta = styled.button`
  position: relative;
  width: 100%;
  min-width: 0;
  min-height: 90px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 5px;
  padding: 10px 11px;
  border: 0;
  border-radius: 12px;
  font: inherit;
  color: #ffffff;
  text-align: left;
  cursor: pointer;
  overflow: hidden;
  background-color: #1e1b4b;
  background-image: linear-gradient(
      140deg,
      ${({ $negativo }) => ($negativo ? "rgba(220, 38, 38, 0.65)" : "rgba(67, 56, 202, 0.55)")},
      rgba(15, 10, 30, 0.85)
    ),
    url(${({ $fondo }) => $fondo});
  background-position: center;
  background-size: cover;
  background-repeat: no-repeat;
  transition: transform 0.16s ease, box-shadow 0.16s ease;
  box-shadow: ${({ $colorBanda }) => (
    $colorBanda
      ? `0 4px 10px rgba(0, 0, 0, 0.12), inset 5px 0 0 ${$colorBanda}`
      : "0 4px 10px rgba(0, 0, 0, 0.12)"
  )};

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 16px rgba(15, 10, 30, 0.3);
  }

  @media (max-width: 480px) {
    min-height: 82px;
    padding: 9px 10px;
    border-radius: 11px;
  }
`;

const NombreTarjeta = styled.span`
  display: -webkit-box;
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  font-weight: 800;
  line-height: 1.2;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow-wrap: anywhere;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);
`;

const PieTarjetaCuenta = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 2px;
`;

const SaldoTarjeta = styled.span`
  min-width: 0;
  overflow: hidden;
  font-size: 14px;
  font-weight: 800;
  line-height: 1;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: 'SF Mono', 'Fira Code', monospace;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.6);
`;

const TipoTarjetaBadge = styled.span`
  color: rgba(255, 255, 255, 0.85);
  overflow: hidden;
  font-size: 8px;
  font-weight: 800;
  text-overflow: ellipsis;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  white-space: nowrap;
`;

const EstrellaTarjeta = styled.span`
  position: absolute;
  top: 7px;
  right: 7px;
  width: 18px;
  height: 18px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: rgba(254, 240, 138, 0.95);
  color: #b45309;
  font-size: 9px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
`;

/* =======================
   PASO 2: FORMULARIO
======================= */

const FormularioStyled = styled(Form)`
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const RejillaCapturaPrincipal = styled(RejillaCamposModal)`
  align-items: start;
`;

const RejillaClasificacion = styled(RejillaCamposModal)`
  align-items: stretch;

  > label {
    height: 100%;
    box-sizing: border-box;
  }
`;

/* Selector de Tipo (Gasto vs Ingreso) */
const SelectorTipoWrapper = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  padding: 4px;
  background: #f1f5f9;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
`;

const BotonTipo = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 40px;
  border: none;
  border-radius: 9px;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  transition: 0.2s cubic-bezier(0.4, 0, 0.2, 1); transition-property: var(--animables);

  ${({ $activo, $tipo }) =>
    $activo
      ? $tipo === "gasto"
        ? `
          background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
          color: #ffffff;
          box-shadow: 0 4px 12px rgba(239, 68, 68, 0.3);
        `
        : `
          background: linear-gradient(135deg, #10b981 0%, #059669 100%);
          color: #ffffff;
          box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3);
        `
      : `
          background: transparent;
          color: #64748b;
          &:hover {
            background: #e2e8f0;
            color: #1e293b;
          }
        `}
`;

/* Hero Input de Monto */
const MontoHeroContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const MontoHeroInputWrapper = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  height: 58px;
  padding: 0 16px;
  border: 2px solid ${({ $error }) => ($error ? "#ef4444" : "#cbd5e1")};
  border-radius: 14px;
  background: #ffffff;
  transition: 0.2s ease; transition-property: var(--animables);
  scroll-margin-top: 20px;
  scroll-margin-bottom: 60px;

  &:focus-within {
    border-color: #533b8f;
    box-shadow: 0 0 0 4px rgba(83, 59, 143, 0.15);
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
    font-size: 26px;
    font-weight: 800;
    color: #0f172a;
    font-family: 'SF Mono', 'Fira Code', monospace;

    &::placeholder {
      color: #cbd5e1;
    }
  }
`;

const ErrorTexto = styled.span`
  color: #ef4444;
  font-size: 11px;
  font-weight: 600;
`;

/* Campo con Icono */
const CampoWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const CabeceraCategoria = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
`;

const BadgeAutoCategoria = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 700;
  color: ${({ $error, $origen }) => (
    $error ? "#b91c1c" : $origen === "historial" ? "#047857" : "#5b21b6"
  )};
  background: ${({ $error, $origen }) => (
    $error ? "#fef2f2" : $origen === "historial" ? "#ecfdf5" : "#f5f3ff"
  )};
  border: 1px solid ${({ $error, $origen }) => (
    $error ? "#fecaca" : $origen === "historial" ? "#a7f3d0" : "#ddd6fe"
  )};

  svg {
    font-size: 9.5px;
    flex-shrink: 0;
  }

  .girar {
    animation: girarAutoCat 0.9s linear infinite;
  }

  @keyframes girarAutoCat {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
`;

const BotonSugerirIA = styled.button`
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 9px;
  border: 1px solid #d8cff0;
  border-radius: 8px;
  background: #f5f3ff;
  color: #5b21b6;
  font: inherit;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;

  &:hover:not(:disabled) {
    background: #ede9fe;
    border-color: #7c3aed;
  }

  &:disabled {
    opacity: 0.55;
    cursor: default;
  }

  svg {
    font-size: 10px;
  }

  .girar {
    animation: girarAutoCat 0.9s linear infinite;
  }

  @keyframes girarAutoCat {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
`;

/*
 * Ocupa el lugar del icono del campo cuando ya hay categoría elegida, para que
 * la imagen sea visible sin abrir el desplegable.
 */
const EtiquetaCampo = styled.span`
  display: flex;
  align-items: center;
  gap: 7px;
  color: #211b38;
  font-size: 13px;
  font-weight: 600;
`;

/* ── Selector de fecha: hoy por defecto, con atajos ── */

const FilaFecha = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
`;

const ChipFecha = styled.button`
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

  &:hover { border-color: #533b8f; }
`;

const InputFecha = styled.input`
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
    background: #fff;
    box-shadow: 0 0 0 3px rgba(83, 59, 143, 0.12);
  }
`;

/* ── Cuadrícula de categorías: reconocer en vez de leer ── */

const InputConIcono = styled.div`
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

  input,
  select {
    width: 100%;
    border: none;
    outline: none;
    background: transparent;
    font-size: 13px;
    color: #0f172a;
    font-family: inherit;

    &::placeholder {
      color: #94a3b8;
    }
  }

  select {
    cursor: pointer;
  }
`;

/* Layout Categoría a la izquierda + Switches a la derecha */
const FilaCategoriaYSwitches = styled.div`
  display: flex;
  align-items: stretch;
  gap: 10px;
  width: 100%;

  @media (max-width: 440px) {
    gap: 8px;
  }
`;

const ColumnaCategoria = styled.div`
  flex: 0 0 135px;
  width: 135px;
  display: flex;
  flex-direction: column;

  @media (max-width: 480px) {
    flex: 0 0 115px;
    width: 115px;
  }
`;

const ColumnaSwitches = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  justify-content: space-between;
`;

/* Gasto Personal Switch Card */
const TarjetaGastoPersonal = styled.label`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 12px;
  border: 1.5px solid ${({ $checked }) => ($checked ? "#a78bfa" : "#e2e8f0")};
  background: ${({ $checked }) => ($checked ? "#f5f3ff" : "#ffffff")};
  cursor: pointer;
  transition: 0.2s ease; transition-property: var(--animables);
  flex: 1;
  min-height: 48px;

  &:hover {
    border-color: #7c3aed;
  }

  @media (max-width: 480px) {
    padding: 6px 9px;
  }
`;

const TarjetaGastoExtraordinario = styled(TarjetaGastoPersonal)`
  border-color: ${({ $checked }) => ($checked ? "#f59e0b" : "#e2e8f0")};
  background: ${({ $checked }) => ($checked ? "#fffbeb" : "#ffffff")};

  &:hover {
    border-color: #d97706;
  }
`;

const TarjetaGastoPareja = styled(TarjetaGastoPersonal)`
  border-color: ${({ $checked }) => ($checked ? "#ec4899" : "#e2e8f0")};
  background: ${({ $checked }) => ($checked ? "#fdf2f8" : "#ffffff")};

  &:hover {
    border-color: #db2777;
  }
`;

const PanelParejaInline = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid #fbcfe8;
  background: #fdf2f8;

  label {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 13px;
    font-weight: 600;
    color: #211b38;
  }

  input {
    width: 100%;
    height: 40px;
    padding: 0 10px;
    border: 1px solid #f9a8d4;
    border-radius: 9px;
    background: #ffffff;
    color: #1e293b;
    font: inherit;
    font-size: 12.5px;
    font-weight: 600;
    box-sizing: border-box;
    outline: none;
  }
`;

const ResumenParejaInline = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 6px 12px;
  font-size: 11.5px;
  color: #831843;
`;

const BannerSoloPareja = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1.5px solid #f9a8d4;
  background: #fdf2f8;
  color: #831843;
  font-size: 12px;

  .info {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    line-height: 1.3;

    svg {
      flex-shrink: 0;
      color: #db2777;
    }
  }

  button {
    flex-shrink: 0;
    padding: 5px 10px;
    border: 1px solid #f472b6;
    border-radius: 8px;
    background: #ffffff;
    color: #9d174d;
    font: inherit;
    font-size: 11px;
    font-weight: 800;
    cursor: pointer;

    &:hover {
      background: #fce7f3;
    }
  }
`;

const GrupoPillsOrigenPareja = styled.div`
  display: grid;
  grid-template-columns: repeat(${({ $cols = 2 }) => $cols}, minmax(0, 1fr));
  gap: 6px;

  @media (max-width: 480px) {
    grid-template-columns: 1fr;
  }
`;

const PillOrigenPareja = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 36px;
  padding: 6px 9px;
  border: 1px solid ${({ $activo }) => ($activo ? "#db2777" : "#f9a8d4")};
  border-radius: 9px;
  background: ${({ $activo }) => ($activo ? "#db2777" : "#ffffff")};
  color: ${({ $activo }) => ($activo ? "#ffffff" : "#831843")};
  font: inherit;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  transition: 0.15s ease; transition-property: var(--animables);

  &:hover {
    border-color: #be185d;
  }
`;

const CheckboxSinCuentaPareja = styled.label`
  display: flex;
  flex-direction: row !important;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.8);
  border: 1px dashed #f472b6;
  color: #831843 !important;
  font-size: 11.5px !important;
  font-weight: 700 !important;
  text-transform: none !important;
  letter-spacing: normal !important;
  cursor: pointer;

  input {
    width: 15px !important;
    height: 15px !important;
    margin: 0;
    accent-color: #db2777;
    flex-shrink: 0;
  }
`;

const InfoPersonal = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
`;

const TituloPersonal = styled.span`
  font-size: 12px;
  font-weight: 700;
  color: ${({ $checked }) => ($checked ? "#5b21b6" : "#334155")};
  display: flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

  svg {
    font-size: 11px;
    flex-shrink: 0;
  }
`;

const TituloExtraordinario = styled(TituloPersonal)`
  color: ${({ $checked }) => ($checked ? "#a46108" : "#334155")};
`;

const TituloPareja = styled(TituloPersonal)`
  color: ${({ $checked }) => ($checked ? "#9d174d" : "#334155")};
`;

const SubtituloPersonal = styled.span`
  font-size: 10px;
  color: #64748b;
  line-height: 1.15;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;

const SwitchTrack = styled.div`
  width: 36px;
  height: 20px;
  border-radius: 999px;
  background: ${({ $checked }) => ($checked ? "#7c3aed" : "#cbd5e1")};
  position: relative;
  transition: background 0.2s ease;
  flex-shrink: 0;

  &::after {
    content: "";
    position: absolute;
    top: 2px;
    left: ${({ $checked }) => ($checked ? "18px" : "2px")};
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: #ffffff;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
    transition: left 0.2s ease;
  }

  input {
    display: none;
  }
`;

/* Selector MSI Pills */
const GrupoPillsMSI = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
`;

const PillMSI = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 38px;
  border: 1px solid ${({ $activo }) => ($activo ? "#533b8f" : "#cbd5e1")};
  border-radius: 9px;
  background: ${({ $activo }) => ($activo ? "#ede9fe" : "#ffffff")};
  color: ${({ $activo }) => ($activo ? "#432d79" : "#475569")};
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: 0.15s ease; transition-property: var(--animables);

  &:hover {
    border-color: #533b8f;
  }
`;

/* Botón Enviar */
const BtnSubmitModerno = styled.button`
  height: 48px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: none;
  border-radius: 12px;
  background: linear-gradient(135deg, #533b8f 0%, #432d79 100%);
  color: #ffffff;
  font-size: 15px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(83, 59, 143, 0.35);
  transition: 0.15s ease; transition-property: var(--animables);
  margin-top: 4px;

  &:hover {
    transform: translateY(-1px);
    box-shadow: 0 6px 18px rgba(83, 59, 143, 0.45);
  }

  &:disabled {
    opacity: 0.6;
    cursor: wait;
    transform: none;
  }
`;

/* =======================
   HELPERS
======================= */

const obtenerSaldoTotal = (cuenta) =>
  (cuenta?.saldoALaFecha ?? 0) + (cuenta?.saldoALaFechaMSI ?? 0);

const formatearMoneda = formatearMonedaSegunPreferencia;

const ordenarComoEnCuentas = (listaDeCuentas) =>
  [...listaDeCuentas].sort((a, b) => {
    const preferidaA = Number(Boolean(a?.preferida));
    const preferidaB = Number(Boolean(b?.preferida));
    return preferidaB - preferidaA || obtenerSaldoTotal(b) - obtenerSaldoTotal(a);
  });

const GRUPOS_CUENTA = [
  {
    id: "activos",
    titulo: "Activos (Saldo a favor)",
    pertenece: (cuenta) => obtenerSaldoTotal(cuenta) > 0,
  },
  {
    id: "pasivos",
    titulo: "Pasivos (Tarjetas / Deudas)",
    pertenece: (cuenta) => obtenerSaldoTotal(cuenta) < 0,
  },
  {
    id: "sinSaldo",
    titulo: "Sin saldo registrado",
    pertenece: (cuenta) => obtenerSaldoTotal(cuenta) === 0,
  },
];

/* =======================
   MODAL PRINCIPAL
======================= */

export const ModalAgregarMovimiento = () => {
  const { usuario, cuentas, preferencias, parejaActiva } = useCampos(useAppStore, "usuario", "cuentas", "preferencias", "parejaActiva");
  const {
    isOpenAgregarMovimiento,
    cuentasParaMovimiento,
    cuentaParaMovimiento,
    valoresParaMovimiento,
    alGuardarMovimiento,
    cerrarAgregarMovimiento,
  } = useCampos(
    useModalStore,
    "isOpenAgregarMovimiento", "cuentasParaMovimiento", "cuentaParaMovimiento", "valoresParaMovimiento", "alGuardarMovimiento", "cerrarAgregarMovimiento",
  );

  const [cuentaSeleccionada, setCuentaSeleccionada] = useState(null);
  const [soloParejaSinCuenta, setSoloParejaSinCuenta] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const cuentasElegibles = useMemo(
    () => Array.isArray(cuentasParaMovimiento)
      ? cuentas.filter((cuenta) => cuentasParaMovimiento.includes(cuenta.id))
      : cuentas,
    [cuentas, cuentasParaMovimiento]
  );

  /*
   * Al abrir se resuelve la cuenta en este orden: la que venga preseleccionada,
   * si no la última que se usó, y si ninguna aplica se muestra el paso 1.
   * Cuando el modal se abrió acotado a una sección (el "+" del home), la última
   * cuenta solo vale si pertenece a esa sección.
   */
  useEffect(() => {
    if (!isOpenAgregarMovimiento) {
      setCuentaSeleccionada(null);
      setSoloParejaSinCuenta(false);
      return;
    }

    setSoloParejaSinCuenta(false);

    if (cuentaParaMovimiento) {
      setCuentaSeleccionada(cuentaParaMovimiento);
      return;
    }

    if (!preferencias.recordarUltimaCuenta) {
      setCuentaSeleccionada(null);
      return;
    }

    const ultimaCuentaId = obtenerUltimaCuentaUsada();
    const esElegible = (cuenta) => !Array.isArray(cuentasParaMovimiento)
      || cuentasParaMovimiento.includes(cuenta.id);

    const ultimaCuenta = ultimaCuentaId
      ? cuentas.find((cuenta) => cuenta.id === ultimaCuentaId && esElegible(cuenta))
      : null;

    setCuentaSeleccionada(ultimaCuenta || null);
  }, [isOpenAgregarMovimiento, cuentaParaMovimiento, cuentasParaMovimiento, cuentas, preferencias.recordarUltimaCuenta]);

  const onClose = () => {
    setCuentaSeleccionada(null);
    setSoloParejaSinCuenta(false);
    cerrarAgregarMovimiento();
  };

  const validateForm = (values) => {
    const errors = {};
    if (validarCampoRequerido(values.monto).error) {
      errors.monto = "El monto es obligatorio";
    } else if (soloParejaSinCuenta && redondearCentavos(values.monto) <= 0) {
      errors.monto = "Ingresa un monto mayor a cero";
    }
    return errors;
  };

  const miembrosPareja = useMemo(
    () => (parejaActiva ? obtenerMiembrosNormalizados(parejaActiva) : []),
    [parejaActiva]
  );
  const otroMiembroPareja = useMemo(
    () => miembrosPareja.find((m) => m.uid !== usuario?.uid) || null,
    [miembrosPareja, usuario?.uid]
  );

  const initialValues = {
    cuentaAsociada: cuentaSeleccionada?.id || "",
    nombreCuenta: cuentaSeleccionada?.nombre || "",
    monto: "",
    categoria: preferencias.categoriaPorDefecto || "",
    nota: "",
    esPersonal: Boolean(preferencias.gastoPersonalPorDefecto),
    esExtraordinario: false,
    enPareja: false,
    origenParejaSinCuenta: "personal_yo",
    tipoRepartoPareja: parejaActiva?.reglaRepartoPorDefecto || REGLAS_REPARTO.EQUITATIVO,
    porcentajePrimeroPareja: "50",
    montoPrimeroPareja: "",
    fechaMovimiento: fechaLocalISO(),
    tipoDeMovimiento: "gasto",
    pagoAMeses:
      cuentaSeleccionada?.tipoDeCuenta === "credito"
        ? (preferencias.msiPorDefectoEnCredito ? "msi" : "revolvente")
        : null,
    /*
     * Al repetir un movimiento o confirmar uno recurrente llegan valores
     * precargados; siempre se sobreescriben después de los de arriba para que
     * ganen, pero la fecha se deja en hoy salvo que venga uno explícito.
     */
    ...(valoresParaMovimiento || {}),
  };

  const onSubmit = async (values, { resetForm }) => {
    if (isSubmitting) return;
    setIsSubmitting(true);

    try {
      if (soloParejaSinCuenta && parejaActiva?.id) {
        const fechaISO = values.fechaMovimiento || fechaLocalISO();
        const tipoReparto = values.tipoRepartoPareja || parejaActiva.reglaRepartoPorDefecto || REGLAS_REPARTO.EQUITATIVO;
        const esFondo = values.origenParejaSinCuenta === "fondo";
        const esOtro = values.origenParejaSinCuenta === "personal_pareja" && Boolean(otroMiembroPareja);
        const pagadoPorUid = esOtro ? otroMiembroPareja.uid : usuario.uid;

        const payloadPareja = construirGastoParejaPayload({
          monto: values.monto,
          categoria: values.categoria || "gastosFijos",
          fechaISO,
          nota: values.nota,
          origenPago: esFondo ? ORIGENES_PAGO_PAREJA.FONDO : ORIGENES_PAGO_PAREJA.PERSONAL,
          pagadoPorUid,
          miUid: usuario.uid,
          miembros: miembrosPareja,
          tipoReparto,
          porcentajePrimero: values.porcentajePrimeroPareja,
          montoPrimero: values.montoPrimeroPareja,
          cuentaPersonal: null,
          registrarEnZaldo: false,
          sinCuenta: values.origenParejaSinCuenta === "personal_yo",
        });

        await agregarMovimientoPareja(parejaActiva.id, {
          ...payloadPareja,
          creadoPor: usuario.uid,
        });

        festejarTopo("feliz", "¡Gasto en pareja anotado!");
        resetForm();
        onClose();
        setIsSubmitting(false);
        return;
      }

      const subirAPareja =
        values.tipoDeMovimiento === "gasto"
        && Boolean(values.enPareja)
        && Boolean(parejaActiva?.id);
      const parejaMovId = subirAPareja
        ? generarIdMovimientoPareja(parejaActiva.id)
        : "";

      const resultado = await registrarMovimiento({
        valores: {
          ...values,
          ...(subirAPareja
            ? { parejaId: parejaActiva.id, parejaMovimientoId: parejaMovId }
            : {}),
        },
        cuenta: cuentaSeleccionada,
        uid: usuario.uid,
      });

      if (resultado) {
        if (subirAPareja) {
          try {
            const fechaISO = values.fechaMovimiento || fechaLocalISO();
            const tipoReparto = values.tipoRepartoPareja || parejaActiva.reglaRepartoPorDefecto || REGLAS_REPARTO.EQUITATIVO;
            const payloadPareja = construirGastoParejaPayload({
              monto: values.monto,
              categoria: values.categoria || "gastosFijos",
              fechaISO,
              nota: values.nota,
              origenPago: ORIGENES_PAGO_PAREJA.PERSONAL,
              pagadoPorUid: usuario.uid,
              miUid: usuario.uid,
              miembros: miembrosPareja,
              tipoReparto,
              porcentajePrimero: values.porcentajePrimeroPareja,
              montoPrimero: values.montoPrimeroPareja,
              cuentaPersonal: cuentaSeleccionada,
              pagoAMeses: values.pagoAMeses,
              registrarEnZaldo: true,
              sinCuenta: false,
            });

            await agregarMovimientoPareja(
              parejaActiva.id,
              {
                ...payloadPareja,
                creadoPor: usuario.uid,
              },
              parejaMovId,
            );
          } catch (errorPareja) {
            console.error("El gasto se guardó en tu cuenta, pero falló la copia a pareja:", errorPareja);
            avisarError(
              "Tu gasto personal sí se guardó, pero no se pudo subir al espacio de pareja.",
              errorPareja,
            );
          }
        }

        // Se toma antes de cerrar, porque cerrar limpia el callback del store
        const callbackGuardado = alGuardarMovimiento;
        callbackGuardado?.(resultado.movimiento);

        resetForm();
        onClose();
      }
    } catch (err) {
      avisarError("No se pudo guardar el movimiento. Intenta de nuevo.", err);
    }

    setIsSubmitting(false);
  };

  const permitirSoloPareja = Boolean(parejaActiva?.id) && !alGuardarMovimiento;
  const enPaso2 = Boolean(cuentaSeleccionada) || soloParejaSinCuenta;

  return (
    <ModalGenerico
      isOpen={isOpenAgregarMovimiento}
      onClose={onClose}
      encabezado={
        !enPaso2 ? (
          <ModalEncabezado
            icon={<FaWallet />}
            title="Selecciona una cuenta"
            badge="Paso 1 de 2"
          />
        ) : soloParejaSinCuenta ? (
          <ModalEncabezado
            icon={<FaHeart />}
            title="Gasto en pareja (sin cuenta)"
            ayuda="Se anota solo en tu espacio de pareja, sin asociar ni descontar cuentas de Zaldo."
            badge="Sin cuenta"
            onBack={() => {
              setSoloParejaSinCuenta(false);
              setCuentaSeleccionada(null);
            }}
            backLabel="Regresar al paso 1"
          />
        ) : (
          <ModalEncabezado
            icon={<FaDollarSign />}
            title="Nuevo movimiento"
            badge="Paso 2 de 2"
            onBack={() => setCuentaSeleccionada(null)}
            backLabel="Regresar al paso 1"
          />
        )
      }
    >
      <ContenedorModal>
        {!enPaso2 ? (
          <SeleccionarCuenta
            setCuentaSeleccionada={setCuentaSeleccionada}
            idsPermitidos={cuentasParaMovimiento}
            onCerrar={onClose}
            parejaActiva={parejaActiva}
            permitirSoloPareja={permitirSoloPareja && !Array.isArray(cuentasParaMovimiento)}
            onElegirSoloPareja={() => {
              setCuentaSeleccionada(null);
              setSoloParejaSinCuenta(true);
            }}
          />
        ) : (
          <Formik
            enableReinitialize
            initialValues={initialValues}
            validate={validateForm}
            onSubmit={onSubmit}
          >
            {() => (
              <FormularioContenido
                cuentaSeleccionada={cuentaSeleccionada}
                cuentasDisponibles={cuentasElegibles}
                onCambiarCuenta={setCuentaSeleccionada}
                isSubmitting={isSubmitting}
                ordenarPorUso={preferencias.ordenarCategoriasPorUso}
                parejaActiva={parejaActiva}
                miembrosPareja={miembrosPareja}
                otroMiembroPareja={otroMiembroPareja}
                miUid={usuario?.uid}
                soloParejaSinCuenta={soloParejaSinCuenta}
                permitirSoloPareja={permitirSoloPareja}
                onCambiarSoloParejaSinCuenta={setSoloParejaSinCuenta}
              />
            )}
          </Formik>
        )}
      </ContenedorModal>
    </ModalGenerico>
  );
};

/* =======================
   SUBCOMPONENTE: PASO 1
======================= */

const TarjetaCuentaBoton = ({ cuenta, onSeleccionar }) => {
  const saldoTotal = obtenerSaldoTotal(cuenta);
  const temporal = esCuentaTemporal(cuenta);
  const clasificacion = obtenerClasificacionCuenta(cuenta);

  return (
    <TarjetaCuenta
      type="button"
      $fondo={obtenerFondoTarjeta(cuenta)}
      $negativo={saldoTotal < 0}
      $colorBanda={clasificacion.color || (temporal ? "#fbbf24" : null)}
      onClick={() => onSeleccionar(cuenta)}
      aria-label={`Registrar movimiento en ${cuenta?.nombre || "la cuenta"}`}
    >
      {cuenta?.preferida && (
        <EstrellaTarjeta title="Cuenta preferida">
          <FaStar />
        </EstrellaTarjeta>
      )}
      <NombreTarjeta>{cuenta?.nombre || "Sin nombre"}</NombreTarjeta>
      <PieTarjetaCuenta>
        <SaldoTarjeta>{formatearMoneda(saldoTotal)}</SaldoTarjeta>
        <TipoTarjetaBadge>
          {adaptadorTxtLabel(tipoDeCuentaInput, cuenta?.tipoDeCuenta)}
          {temporal ? <> · <FaHourglassHalf style={{ fontSize: 8, verticalAlign: "-1px" }} aria-hidden="true" /> Temporal</> : ""}
        </TipoTarjetaBadge>
      </PieTarjetaCuenta>
    </TarjetaCuenta>
  );
};

const normalizarBusqueda = (texto) => String(texto || "")
  .normalize("NFD")
  .replace(/[̀-ͯ]/g, "")
  .toLowerCase()
  .trim();

const agruparCuentas = (cuentasVisibles) => GRUPOS_CUENTA.map((grupo) => {
  const cuentasDelGrupo = ordenarComoEnCuentas(
    cuentasVisibles.filter(grupo.pertenece)
  );

  return {
    ...grupo,
    cuentas: cuentasDelGrupo,
    total: cuentasDelGrupo.reduce(
      (acumulado, cuenta) => acumulado + obtenerSaldoTotal(cuenta),
      0
    ),
  };
}).filter((grupo) => grupo.cuentas.length > 0);

/* El buscador solo estorba con pocas cuentas. */
const MINIMO_CUENTAS_BUSCADOR = 7;

const SeleccionarCuenta = ({
  setCuentaSeleccionada,
  idsPermitidos,
  onCerrar,
  parejaActiva,
  permitirSoloPareja,
  onElegirSoloPareja,
}) => {
  const cuentas = useAppStore((state) => state.cuentas);
  const {
    setIsOpenAgregarCuenta,
    setIsOpenInstituciones,
    setIsOpenHistoricoTemporales,
    abrirMovimientoEntreCuentas,
  } = useCampos(
    useModalStore,
    "setIsOpenAgregarCuenta", "setIsOpenInstituciones", "setIsOpenHistoricoTemporales", "abrirMovimientoEntreCuentas",
  );
  const navigate = useNavigate();
  const [busqueda, setBusqueda] = useState("");

  const cuentasPermitidas = useMemo(() => (
    Array.isArray(idsPermitidos)
      ? cuentas.filter((cuenta) => idsPermitidos.includes(cuenta.id))
      : cuentas
  ), [cuentas, idsPermitidos]);

  const grupos = useMemo(() => agruparCuentas(cuentasPermitidas), [cuentasPermitidas]);

  const termino = normalizarBusqueda(busqueda);
  const gruposVisibles = useMemo(() => (
    termino
      ? agruparCuentas(cuentasPermitidas.filter((cuenta) => normalizarBusqueda(cuenta.nombre).includes(termino)))
      : grupos
  ), [cuentasPermitidas, grupos, termino]);

  // Las acciones que reemplazan este flujo cierran el modal; las de alta se abren encima.
  const irATodasLasCuentas = () => {
    onCerrar();
    navigate("/cuentas");
  };

  const abrirEntreCuentas = () => {
    onCerrar();
    abrirMovimientoEntreCuentas();
  };

  const [abierto, setAbierto] = useState(
    () => grupos.find((grupo) => grupo.cuentas.length > 0)?.id ?? null
  );
  const inicializacionAcordeon = useRef(false);

  useEffect(() => {
    const primerGrupoConCuentas = grupos.find((grupo) => grupo.cuentas.length > 0);

    // Las cuentas pueden llegar después de montar el modal. En ese caso abre
    // el primer grupo disponible una sola vez, sin reabrirlo cuando el usuario
    // cierre manualmente todos los acordeones.
    if (!inicializacionAcordeon.current) {
      if (primerGrupoConCuentas) {
        setAbierto(primerGrupoConCuentas.id);
        inicializacionAcordeon.current = true;
      }
      return;
    }

    // Si la cuenta abierta dejó de existir por un cambio de filtro, conserva
    // una sección válida abierta para que el paso no quede en blanco.
    if (abierto && !grupos.some((grupo) => grupo.id === abierto)) {
      setAbierto(primerGrupoConCuentas?.id ?? null);
    }
  }, [grupos, abierto]);

  const alternar = (id) => setAbierto((actual) => (actual === id ? null : id));

  return (
    <>
    <BarraSeleccion>
      {cuentasPermitidas.length >= MINIMO_CUENTAS_BUSCADOR && (
        <BuscadorCuentas>
          <FaSearch aria-hidden="true" />
          <input
            type="search"
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            placeholder="Buscar cuenta..."
            aria-label="Buscar cuenta"
          />
        </BuscadorCuentas>
      )}
      <AccionesCuentas>
        <BotonAccionCuenta type="button" onClick={() => setIsOpenAgregarCuenta(true)}>
          <FaPlus aria-hidden="true" /> Nueva cuenta
        </BotonAccionCuenta>
        <BotonAccionCuenta type="button" onClick={() => setIsOpenInstituciones(true)}>
          <FaUniversity aria-hidden="true" /> Instituciones
        </BotonAccionCuenta>
        <BotonAccionCuenta type="button" onClick={abrirEntreCuentas}>
          <FaExchangeAlt aria-hidden="true" /> Entre cuentas
        </BotonAccionCuenta>
        <BotonAccionCuenta type="button" $destacado onClick={irATodasLasCuentas}>
          <FaThLarge aria-hidden="true" /> Ver todas
        </BotonAccionCuenta>
      </AccionesCuentas>
      <EnlaceHistoricoTemporales
        type="button"
        onClick={() => {
          onCerrar();
          setIsOpenHistoricoTemporales(true);
        }}
      >
        <FaHistory aria-hidden="true" /> Cuentas temporales e histórico
      </EnlaceHistoricoTemporales>
      {permitirSoloPareja && (
        <BotonParejaSinCuenta type="button" onClick={onElegirSoloPareja}>
          <span className="izq">
            <span className="icono" aria-hidden="true">
              <FaEyeSlash />
            </span>
            <span className="texto">
              <strong>Gasto en pareja sin cuenta (anónimo)</strong>
              <span>Solo en {parejaActiva?.nombre || "Pareja"} · sin tocar tus cuentas</span>
            </span>
          </span>
          <span className="badge">Sin cuenta</span>
        </BotonParejaSinCuenta>
      )}
    </BarraSeleccion>
    <ListaAcordeones tabIndex={0} aria-label="Cuentas disponibles">
        {gruposVisibles.length === 0 ? (
          <AcordeonVacio>
            {termino ? `Ninguna cuenta coincide con “${busqueda.trim()}”.` : "No hay cuentas disponibles para este movimiento."}
          </AcordeonVacio>
        ) : gruposVisibles.map((grupo) => {
          // Al buscar se abren todos los grupos con resultados.
          const estaAbierto = Boolean(termino) || abierto === grupo.id;

          return (
            <Acordeon key={grupo.id}>
              <CabeceraAcordeon
                type="button"
                $abierto={estaAbierto}
                onClick={() => alternar(grupo.id)}
                aria-expanded={estaAbierto}
              >
                <span>{grupo.titulo}</span>
                <ConteoAcordeon>{grupo.cuentas.length}</ConteoAcordeon>
                <TotalAcordeon $negativo={grupo.total < 0}>
                  {formatearMoneda(grupo.total)}
                </TotalAcordeon>
                <FlechaAcordeon $abierto={estaAbierto} aria-hidden="true">
                  <FaChevronDown />
                </FlechaAcordeon>
              </CabeceraAcordeon>

              <AcordeonContenido $abierto={estaAbierto}>
                <div>
                  {grupo.cuentas.length > 0 ? (
                    <CuerpoAcordeon>
                      {grupo.cuentas.map((cuenta, index) => (
                        <TarjetaCuentaBoton
                          key={cuenta.id ?? `cuenta-${index}`}
                          cuenta={cuenta}
                          onSeleccionar={setCuentaSeleccionada}
                        />
                      ))}
                    </CuerpoAcordeon>
                  ) : (
                    <AcordeonVacio>No hay cuentas en esta sección.</AcordeonVacio>
                  )}
                </div>
              </AcordeonContenido>
            </Acordeon>
          );
        })}
      </ListaAcordeones>
    </>
  );
};

/* =======================
   SUBCOMPONENTE: PASO 2 FORM
======================= */

const FormularioContenido = ({
  cuentaSeleccionada,
  cuentasDisponibles,
  onCambiarCuenta,
  isSubmitting,
  ordenarPorUso,
  parejaActiva,
  miembrosPareja = [],
  otroMiembroPareja = null,
  miUid,
  soloParejaSinCuenta = false,
  permitirSoloPareja = false,
  onCambiarSoloParejaSinCuenta,
}) => {
  const { values, setFieldValue, errors, touched } = useFormikContext();
  const [desplegadoCategorias, setDesplegadoCategorias] = useState(false);

  /*
   * El orden se calcula una vez al abrir: si se recalculara en cada cambio, la
   * categoría recién elegida podría saltar de lugar bajo el dedo.
   */
  const categoriasOrdenadas = useMemo(() => {
    const base = ordenarPorUso
      ? ordenarCategoriasPorUso(categoriasEsqueleto)
      : categoriasEsqueleto;
    return soloParejaSinCuenta ? filtrarCategoriasGastoPareja(base) : base;
  }, [ordenarPorUso, soloParejaSinCuenta]);

  const esGasto = soloParejaSinCuenta || values.tipoDeMovimiento === "gasto";
  const mostrarPagoAMeses =
    !soloParejaSinCuenta && cuentaSeleccionada?.tipoDeCuenta === "credito" && esGasto;
  const mostrarPanelPareja = Boolean(parejaActiva) && (soloParejaSinCuenta || (esGasto && values.enPareja));
  const prioritarioParejaUid = soloParejaSinCuenta
    && values.origenParejaSinCuenta === "personal_pareja"
    && otroMiembroPareja
    ? otroMiembroPareja.uid
    : miUid;

  const vistaPreviaPareja = useMemo(() => {
    if (!mostrarPanelPareja) return null;
    return calcularVistaPreviaRepartoPareja({
      monto: values.monto,
      miembros: miembrosPareja,
      tipoReparto: values.tipoRepartoPareja,
      porcentajePrimero: values.porcentajePrimeroPareja,
      montoPrimero: values.montoPrimeroPareja,
      prioritarioUid: prioritarioParejaUid,
    });
  }, [
    mostrarPanelPareja,
    values.monto,
    values.tipoRepartoPareja,
    values.porcentajePrimeroPareja,
    values.montoPrimeroPareja,
    miembrosPareja,
    prioritarioParejaUid,
  ]);

  const activarSoloPareja = (activar) => {
    if (activar && CATEGORIAS_INTERNAS_PAREJA.has(values.categoria)) {
      setFieldValue("categoria", "");
    }
    onCambiarSoloParejaSinCuenta?.(activar);
  };

  const categoriaParaSelector = soloParejaSinCuenta && CATEGORIAS_INTERNAS_PAREJA.has(values.categoria)
    ? ""
    : values.categoria;

  const autoCategoria = useAutoCategoria({
    nota: values.nota,
    tipoDeMovimiento: esGasto ? "gasto" : "ingreso",
    categoriaActual: categoriaParaSelector,
    disabled: false,
    autoIA: true,
    permitida: (cat) => !(soloParejaSinCuenta && CATEGORIAS_INTERNAS_PAREJA.has(cat)),
    onAplicar: (cat) => setFieldValue("categoria", cat),
  });

  const seleccionarCategoriaManual = (categoria) => {
    autoCategoria.marcarManual();
    setFieldValue("categoria", categoria);
  };

  return (
    <FormularioStyled>
      {soloParejaSinCuenta ? (
        <BannerSoloPareja>
          <span className="info">
            <FaEyeSlash />
            <span>
              <strong>Sin cuenta (anónimo):</strong> solo se anota en{" "}
              <strong>{parejaActiva?.nombre || "Pareja"}</strong>, sin asociar ni descontar cuentas.
            </span>
          </span>
          <button type="button" onClick={() => activarSoloPareja(false)}>
            Usar cuenta
          </button>
        </BannerSoloPareja>
      ) : (
        <>
          <SelectorCuentaDesplegable
            cuentas={cuentasDisponibles}
            cuentaSeleccionada={cuentaSeleccionada}
            onSeleccionar={onCambiarCuenta}
            etiqueta="Cuenta seleccionada"
          />

          {/* Segmented Switch: Gasto vs Ingreso */}
          <SelectorTipoWrapper>
            <BotonTipo
              type="button"
              $tipo="gasto"
              $activo={esGasto}
              onClick={() => setFieldValue("tipoDeMovimiento", "gasto")}
            >
              <FaArrowDown /> Gasto
            </BotonTipo>
            <BotonTipo
              type="button"
              $tipo="ingreso"
              $activo={!esGasto}
              onClick={() => setFieldValue("tipoDeMovimiento", "ingreso")}
            >
              <FaArrowUp /> Ingreso
            </BotonTipo>
          </SelectorTipoWrapper>
        </>
      )}

      <RejillaCapturaPrincipal>
        {/* Hero Monto Input */}
        <MontoHeroContainer>
        <MontoHeroInputWrapper $error={touched.monto && errors.monto}>
          <span className="moneda">$</span>
          <Field
            name="monto"
            type="number"
            inputMode="decimal"
            placeholder="0.00"
            step="0.01"
            min="0"
            autoFocus
          />
        </MontoHeroInputWrapper>
        {touched.monto && errors.monto && (
          <ErrorTexto>{errors.monto}</ErrorTexto>
        )}
        </MontoHeroContainer>

        {/* Fecha del movimiento: hoy por defecto, editable */}
        <CampoWrapper>
        <EtiquetaCampo>¿Cuándo fue?</EtiquetaCampo>
        <FilaFecha>
          <ChipFecha
            type="button"
            $activo={values.fechaMovimiento === fechaLocalISO()}
            onClick={() => setFieldValue("fechaMovimiento", fechaLocalISO())}
          >
            Hoy
          </ChipFecha>
          <ChipFecha
            type="button"
            $activo={values.fechaMovimiento === fechaLocalISOConDesfase(-1)}
            onClick={() =>
              setFieldValue("fechaMovimiento", fechaLocalISOConDesfase(-1))
            }
          >
            Ayer
          </ChipFecha>
          <InputFecha
            type="date"
            max={fechaLocalISO()}
            value={values.fechaMovimiento}
            onChange={(evento) =>
              setFieldValue("fechaMovimiento", evento.target.value)
            }
            aria-label="Fecha del movimiento"
          />
        </FilaFecha>
        </CampoWrapper>
      </RejillaCapturaPrincipal>

      {/* Nota antes de Categoría para que la IA y el historial sugieran al escribir */}
      <CampoWrapper style={{ display: desplegadoCategorias ? "none" : "block" }}>
        <InputConIcono>
          <FaPen />
          <Field
            name="nota"
            type="text"
            placeholder="Nota o descripción (ej. Compromiso pago abuela, Netflix...)"
          />
          {autoCategoria.puedeUsarIA && (
            <BotonSugerirIA
              type="button"
              onClick={autoCategoria.sugerirConIA}
              disabled={autoCategoria.estado === "buscando" || String(values.nota || "").trim().length < 2}
              title="Sugerir categoría con IA según la nota"
              aria-label="Sugerir categoría con IA"
            >
              {autoCategoria.estado === "buscando"
                ? <FaSpinner className="girar" aria-hidden="true" />
                : <FaMagic aria-hidden="true" />}
              IA
            </BotonSugerirIA>
          )}
        </InputConIcono>
      </CampoWrapper>

      {/* Categoría y Clasificación (Switches): Lado izquierdo card, lado derecho switches */}
      <CampoWrapper>
        {!desplegadoCategorias && (
          <CabeceraCategoria>
            <EtiquetaCampo>Categoría</EtiquetaCampo>
            {autoCategoria.estado === "buscando" && (
              <BadgeAutoCategoria>
                <FaSpinner className="girar" aria-hidden="true" /> Clasificando…
              </BadgeAutoCategoria>
            )}
            {autoCategoria.estado === "sugerida" && (
              <BadgeAutoCategoria $origen={autoCategoria.origen} title={autoCategoria.motivo}>
                <FaMagic aria-hidden="true" />
                {autoCategoria.origen === "historial" ? "Según tu historial" : "Sugerida por IA"}
              </BadgeAutoCategoria>
            )}
            {autoCategoria.estado === "sinMatch" && (
              <BadgeAutoCategoria title={autoCategoria.motivo}>
                Elige manualmente
              </BadgeAutoCategoria>
            )}
            {autoCategoria.estado === "error" && autoCategoria.error && (
              <BadgeAutoCategoria $error title={autoCategoria.error}>
                {autoCategoria.error}
              </BadgeAutoCategoria>
            )}
          </CabeceraCategoria>
        )}
        {desplegadoCategorias || soloParejaSinCuenta ? (
          <SelectorCategoriaVisual
            value={categoriaParaSelector}
            categorias={categoriasOrdenadas}
            onChange={seleccionarCategoriaManual}
            desplegado={desplegadoCategorias}
            onDesplegadoChange={setDesplegadoCategorias}
          />
        ) : (
          <FilaCategoriaYSwitches>
            <ColumnaCategoria>
              <SelectorCategoriaVisual
                value={values.categoria}
                categorias={categoriasOrdenadas}
                onChange={seleccionarCategoriaManual}
                desplegado={desplegadoCategorias}
                onDesplegadoChange={setDesplegadoCategorias}
              />
            </ColumnaCategoria>

            {esGasto && (
              <ColumnaSwitches>
                <TarjetaGastoPersonal $checked={values.esPersonal}>
                  <InfoPersonal>
                    <TituloPersonal $checked={values.esPersonal}>
                      <FaUser /> Gasto Personal
                    </TituloPersonal>
                    <SubtituloPersonal>
                      Se contabilizará en tus métricas de consumo real
                    </SubtituloPersonal>
                  </InfoPersonal>
                  <SwitchTrack $checked={values.esPersonal}>
                    <Field type="checkbox" name="esPersonal" />
                  </SwitchTrack>
                </TarjetaGastoPersonal>

                <TarjetaGastoExtraordinario $checked={values.esExtraordinario}>
                  <InfoPersonal>
                    <TituloExtraordinario $checked={values.esExtraordinario}>
                      <FaExclamationTriangle /> Gasto extraordinario
                    </TituloExtraordinario>
                    <SubtituloPersonal>
                      Se mostrará aparte del costo diario habitual
                    </SubtituloPersonal>
                  </InfoPersonal>
                  <SwitchTrack $checked={values.esExtraordinario}>
                    <Field type="checkbox" name="esExtraordinario" />
                  </SwitchTrack>
                </TarjetaGastoExtraordinario>
              </ColumnaSwitches>
            )}
          </FilaCategoriaYSwitches>
        )}
      </CampoWrapper>

      {/* Opciones de MSI para Tarjetas de Crédito */}
      {mostrarPagoAMeses && !desplegadoCategorias && (
        <CampoWrapper>
          <GrupoPillsMSI>
            <PillMSI
              type="button"
              $activo={values.pagoAMeses === "revolvente"}
              onClick={() => setFieldValue("pagoAMeses", "revolvente")}
            >
              <FaDollarSign /> Contado (No MSI)
            </PillMSI>
            <PillMSI
              type="button"
              $activo={values.pagoAMeses === "msi"}
              onClick={() => setFieldValue("pagoAMeses", "msi")}
            >
              <FaRegClock /> A Meses (MSI)
            </PillMSI>
          </GrupoPillsMSI>
        </CampoWrapper>
      )}

      {/* Subir automáticamente a Gastos en pareja */}
      {esGasto && parejaActiva && !desplegadoCategorias && (
        <CampoWrapper>
          {!soloParejaSinCuenta && (
            <TarjetaGastoPareja $checked={values.enPareja}>
              <InfoPersonal>
                <TituloPareja $checked={values.enPareja}>
                  <FaHeart /> Gasto en pareja ({parejaActiva.nombre || "Compartido"})
                </TituloPareja>
                <SubtituloPersonal>
                  Se anota en tu cuenta y también se sube a Pareja para repartir al corte
                </SubtituloPersonal>
              </InfoPersonal>
              <SwitchTrack $checked={values.enPareja}>
                <Field type="checkbox" name="enPareja" />
              </SwitchTrack>
            </TarjetaGastoPareja>
          )}

          {mostrarPanelPareja && (
            <PanelParejaInline>
              {soloParejaSinCuenta && (
                <label>
                  ¿De dónde salió el dinero?
                  <GrupoPillsOrigenPareja $cols={otroMiembroPareja ? 3 : 2}>
                    <PillOrigenPareja
                      type="button"
                      $activo={values.origenParejaSinCuenta === "personal_yo"}
                      onClick={() => setFieldValue("origenParejaSinCuenta", "personal_yo")}
                    >
                      <FaEyeSlash /> Yo (sin cuenta)
                    </PillOrigenPareja>
                    <PillOrigenPareja
                      type="button"
                      $activo={values.origenParejaSinCuenta === "fondo"}
                      onClick={() => setFieldValue("origenParejaSinCuenta", "fondo")}
                    >
                      <FaPiggyBank /> Fondo común
                    </PillOrigenPareja>
                    {otroMiembroPareja && (
                      <PillOrigenPareja
                        type="button"
                        $activo={values.origenParejaSinCuenta === "personal_pareja"}
                        onClick={() => setFieldValue("origenParejaSinCuenta", "personal_pareja")}
                      >
                        <FaUser /> Pagó {otroMiembroPareja.nombre.split(" ")[0]}
                      </PillOrigenPareja>
                    )}
                  </GrupoPillsOrigenPareja>
                </label>
              )}

              <label>
                Cómo se reparte en pareja
                <SelectVisual
                  aria-label="Cómo se reparte en pareja"
                  value={values.tipoRepartoPareja}
                  onChange={(e) => setFieldValue("tipoRepartoPareja", e.target.value)}
                >
                  <option value={REGLAS_REPARTO.EQUITATIVO}>50% / 50% (Partes iguales)</option>
                  <option value={REGLAS_REPARTO.PROPORCIONAL}>Proporcional a sus aportes</option>
                  <option value={REGLAS_REPARTO.PORCENTAJE}>Porcentaje manual</option>
                  <option value={REGLAS_REPARTO.MONTO}>Montos exactos</option>
                </SelectVisual>
              </label>

              {values.tipoRepartoPareja === REGLAS_REPARTO.PORCENTAJE && miembrosPareja.length === 2 && (
                <label>
                  % para {miembrosPareja[0].nombre} (el resto para {miembrosPareja[1].nombre})
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    value={values.porcentajePrimeroPareja}
                    onChange={(e) => setFieldValue("porcentajePrimeroPareja", e.target.value)}
                  />
                </label>
              )}

              {values.tipoRepartoPareja === REGLAS_REPARTO.MONTO && miembrosPareja.length === 2 && (
                <label>
                  Monto para {miembrosPareja[0].nombre} (el resto para {miembrosPareja[1].nombre})
                  <input
                    type="number"
                    min="0"
                    max={Number(values.monto) || undefined}
                    step="0.01"
                    value={values.montoPrimeroPareja}
                    onChange={(e) => setFieldValue("montoPrimeroPareja", e.target.value)}
                  />
                </label>
              )}

              <ResumenParejaInline>
                {miembrosPareja.length >= 2 && vistaPreviaPareja ? (
                  <>
                    <span>Reparto estimado:</span>
                    <strong>
                      {miembrosPareja
                        .map((m) => `${m.nombre.split(" ")[0]}: ${formatearMoneda(vistaPreviaPareja.reparto[m.uid] ?? 0)}`)
                        .join(" · ")}
                    </strong>
                  </>
                ) : (
                  <span>
                    Se guardará como pagado por ti y se repartirá automáticamente cuando tu pareja se enlace.
                  </span>
                )}
              </ResumenParejaInline>

              {!soloParejaSinCuenta && permitirSoloPareja && (
                <CheckboxSinCuentaPareja>
                  <input
                    type="checkbox"
                    checked={false}
                    onChange={() => activarSoloPareja(true)}
                  />
                  <span>
                    Anotar sin cuenta (anónimo) — solo en pareja, sin descontar de esta cuenta
                  </span>
                </CheckboxSinCuentaPareja>
              )}
            </PanelParejaInline>
          )}
        </CampoWrapper>
      )}

      {/* Botón de Enviar */}
      {!desplegadoCategorias && (
        <BtnSubmitModerno type="submit" disabled={isSubmitting}>
          <FaCheck />{" "}
          {isSubmitting
            ? "Registrando..."
            : soloParejaSinCuenta
              ? "Registrar en pareja"
              : "Registrar Movimiento"}
        </BtnSubmitModerno>
      )}
    </FormularioStyled>
  );
};
