import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import styled from "styled-components";
import { FaPlus, FaTrash, FaGripVertical, FaRegEye, FaEye, FaPen, FaExchangeAlt, FaBan, FaUndo, FaChevronDown, FaChevronUp } from "react-icons/fa";
import { markdownATextoPlano } from "../../funciones/utils/markdown";
import { ModalNotaCuenta } from "./modalNotaCuenta";
import { ModalDetalleCuenta } from "./modalDetalleCuenta";
import { ModalTraspaso } from "./modalTraspaso";
import { resumenRendimientoPorCuenta } from "../../funciones/ahorrosRendimientos";
import { esCuentaActiva, puedeCerrarCuenta } from "../../funciones/ahorrosCuentas";
import { useEnlaceCuentasStore } from "../../stores/useEnlaceCuentasStore";

const TablaWrapper = styled.div`
  overflow-x: auto;
  border: 1px solid rgba(83, 59, 143, 0.12);
  border-radius: 12px;
  background: white;

  &::-webkit-scrollbar {
    height: 6px;
  }

  &::-webkit-scrollbar-track {
    background: rgba(83, 59, 143, 0.04);
    border-radius: 3px;
  }

  &::-webkit-scrollbar-thumb {
    background: rgba(83, 59, 143, 0.2);
    border-radius: 3px;

    &:hover {
      background: rgba(83, 59, 143, 0.3);
    }
  }
`;

const Tabla = styled.table`
  width: 100%;
  min-width: 900px;
  border-collapse: collapse;
`;

const Thead = styled.thead`
  background: rgba(83, 59, 143, 0.06);
`;

const Th = styled.th`
  padding: 10px 8px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.8px;
  color: var(--colorMorado);
  text-align: ${({ $align }) => $align || "left"};
  border-bottom: 2px solid rgba(83, 59, 143, 0.12);
  white-space: nowrap;
  user-select: none;
  cursor: ${({ $draggable }) => ($draggable ? "grab" : "default")};
  position: relative;

  &:hover {
    background: rgba(83, 59, 143, 0.08);
  }
`;

const ThCategoria = styled.th`
  padding: 10px 14px;
  font-size: 11.5px;
  font-weight: 750;
  text-transform: uppercase;
  letter-spacing: 0.8px;
  color: ${({ $color }) => $color};
  text-align: center;
  border-bottom: 2px solid ${({ $color }) => $color}40;
  background: ${({ $color }) => $color}08;
  cursor: grab;
  white-space: nowrap;
`;

const ThCategoriaContent = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
`;

const GripIcon = styled(FaGripVertical)`
  font-size: 11px;
  color: rgba(83, 59, 143, 0.3);
  cursor: grab;

  &:active {
    cursor: grabbing;
  }
`;

const Td = styled.td`
  padding: 6px 5px;
  border-bottom: 1px solid rgba(83, 59, 143, 0.06);
  vertical-align: middle;
`;

/*
 * Marco dorado del enlace entre cuentas (el mismo de /home): el candidato late,
 * la cuenta ya elegida como salida se queda fija y las demás disponibles se
 * marcan suave para facilitar el segundo toque en celular.
 */
const TdMonto = styled(Td)`
  position: relative;
  box-shadow: ${({ $enlace }) => {
    if ($enlace === "origen") return "inset 0 0 0 2px #f1c40f";
    if ($enlace === "disponible") return "inset 0 0 0 1.5px rgba(241, 196, 15, 0.45)";
    return "none";
  }};
  background: ${({ $enlace }) => {
    if ($enlace === "origen") return "rgba(241, 196, 15, 0.1)";
    if ($enlace === "candidata") return "rgba(241, 196, 15, 0.08)";
    if ($enlace === "disponible") return "rgba(241, 196, 15, 0.035)";
    return "transparent";
  }};
  cursor: ${({ $enlace }) => ($enlace ? "pointer" : "auto")};
  transform: ${({ $pressing }) => ($pressing ? "scale(0.985)" : "none")};
  transition: transform 0.12s ease, background 0.15s ease;
  animation: ${({ $enlace }) => ($enlace === "candidata" ? "latidoEnlaceAhorro 1.1s ease-in-out infinite alternate" : "none")};
  ${({ $pressing, $enlaceActivo }) => ($pressing || $enlaceActivo) && `
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  `}

  input {
    cursor: ${({ $enlace }) => ($enlace ? "pointer" : "text")};
    ${({ $enlaceActivo }) => $enlaceActivo && `
      pointer-events: none;
      user-select: none;
      -webkit-user-select: none;
    `}
  }

  @keyframes latidoEnlaceAhorro {
    from { box-shadow: inset 0 0 0 2px rgba(241, 196, 15, 0.5); }
    to { box-shadow: inset 0 0 0 2px #f1c40f, 0 0 10px rgba(241, 196, 15, 0.55); }
  }
`;

const CeldaConcepto = styled.div`
  min-width: 125px;
  display: flex;
  flex-direction: column;
  gap: 3px;
`;

const FechaUltimoMovimiento = styled.span`
  width: fit-content;
  max-width: 100%;
  overflow: hidden;
  padding: 2px 6px;
  border-radius: 4px;
  background: ${({ $sinMovimiento }) => $sinMovimiento ? "#f4f1f5" : "rgba(18, 128, 92, .08)"};
  color: ${({ $sinMovimiento }) => $sinMovimiento ? "#958c9b" : "#26725d"};
  font-size: 9.5px;
  font-weight: 700;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const FilaEyebrow = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  min-width: 0;
`;

const BtnCerrarCuenta = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px;
  border: 1px solid rgba(219, 43, 57, 0.28);
  border-radius: 4px;
  background: rgba(219, 43, 57, 0.06);
  color: #b33a3a;
  font-size: 9.5px;
  font-weight: 700;
  line-height: 1.35;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;

  svg {
    font-size: 9px;
  }

  &:hover {
    background: rgba(219, 43, 57, 0.14);
    border-color: var(--colorRojo);
    color: var(--colorRojo);
  }

  &:focus-visible {
    outline: 2px solid var(--colorRojo);
    outline-offset: 1px;
  }
`;

/* Rendimiento del año de la cuenta, compacto, junto a sus botones. */
const RendimientoCuenta = styled.span`
  flex-shrink: 0;
  font-size: 10px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: ${({ $negativo }) => ($negativo ? "#c2303c" : "#1f8a52")};
  white-space: nowrap;
`;

const TasaCuenta = styled.span`
  color: #6b6a75;
  font-weight: 700;
`;

const BtnNota = styled.button`
  position: relative;
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  width: 20px;
  height: 18px;
  padding: 0;
  border: 1px solid ${({ $conNota }) => ($conNota ? "rgba(83, 59, 143, 0.45)" : "transparent")};
  border-radius: 4px;
  background: ${({ $conNota }) => ($conNota ? "rgba(83, 59, 143, 0.1)" : "transparent")};
  color: ${({ $conNota }) => ($conNota ? "var(--colorMorado)" : "#a59cb0")};
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;

  svg {
    font-size: 11px;
  }

  &:hover {
    border-color: var(--colorMorado);
    background: rgba(83, 59, 143, 0.12);
    color: var(--colorMorado);
  }

  &:focus-visible {
    outline: 2px solid var(--colorMorado);
    outline-offset: 1px;
  }
`;

const InputEditable = styled.input`
  width: 100%;
  border: 1px solid transparent;
  border-radius: 6px;
  padding: 7px ${({ $isMonto }) => ($isMonto ? 4 : 10)}px;
  font-size: 13.5px;
  font-weight: ${({ $isMonto }) => ($isMonto ? 600 : 400)};
  color: #1a1a2e;
  background: transparent;
  text-align: ${({ $align }) => $align || "left"};
  font-family: ${({ $isMonto }) => ($isMonto ? "'SF Mono', 'Fira Code', monospace" : "inherit")};
  transition: border-color 0.15s ease, background 0.15s ease;

  /* Sin flechas: le quitaban el lugar a los centavos. */
  appearance: textfield;
  &::-webkit-inner-spin-button { appearance: none; margin: 0; }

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
    color: #d0d0d0;
    font-style: italic;
  }
`;

const InputControlado = ({ value: valueProp, onCommit, ...rest }) => {
    const [local, setLocal] = useState(valueProp ?? "");
    const commitRef = useRef(false);

    useEffect(() => {
        if (!commitRef.current) {
            setLocal(valueProp ?? "");
        }
    }, [valueProp]);

    const handleChange = useCallback((e) => {
        setLocal(e.target.value);
        commitRef.current = true;
    }, []);

    const doCommit = useCallback(() => {
        commitRef.current = false;
        if (String(local) !== String(valueProp ?? "")) {
            onCommit?.(local);
        }
    }, [local, valueProp, onCommit]);

    const handleKeyDown = useCallback((e) => {
        if (e.key === "Enter") {
            e.target.blur();
        }
    }, []);

    return (
        <InputEditable
            {...rest}
            value={local}
            onChange={handleChange}
            onBlur={doCommit}
            onKeyDown={handleKeyDown}
        />
    );
};

const BtnEliminar = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: #b3a9bd;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, opacity 0.15s ease;
  opacity: 0.35;

  tr:hover &,
  &:focus-visible {
    opacity: 1;
  }

  /* En táctil no hay hover: si no, el botón nunca aparece. */
  @media (hover: none) {
    opacity: 1;
  }

  &:hover {
    background: rgba(219, 43, 57, 0.1);
    color: var(--colorRojo);
  }

  svg {
    font-size: 11px;
  }
`;

const FilaTotal = styled.tr`
  background: rgba(83, 59, 143, 0.06);

  td {
    padding: 12px 6px;
    font-size: 13px;
    white-space: nowrap;
    font-weight: 700;
    color: var(--colorMorado);
    border-top: 2px solid rgba(83, 59, 143, 0.15);
    border-bottom: none;
    font-family: 'SF Mono', 'Fira Code', monospace;
  }
`;

const AccionesTabla = styled.div`
  display: flex;
  border-top: 1px solid rgba(83, 59, 143, 0.08);

  > * + * {
    border-left: 1px solid rgba(83, 59, 143, 0.08);
  }
`;

const BtnAgregarFila = styled.button`
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  padding: 11px;
  border: none;
  background: transparent;
  color: var(--colorMorado);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease;

  &:hover {
    background: rgba(83, 59, 143, 0.06);
  }

  svg {
    font-size: 11px;
  }
`;

const Vacio = styled.td`
  padding: 24px;
  text-align: center;
  font-size: 13px;
  color: #c0c0c0;
  font-style: italic;
`;

const NumFila = styled.td`
  padding: 4px 8px;
  font-size: 10px;
  color: #c0c0c0;
  text-align: center;
  border-right: 1px solid rgba(83, 59, 143, 0.06);
  user-select: none;
  cursor: grab;
  width: 30px;

  &:active {
    cursor: grabbing;
  }
`;

const SeccionCerradas = styled.div`
  margin-top: 10px;
  border: 1px solid rgba(83, 59, 143, 0.12);
  border-radius: 12px;
  background: white;
  overflow: hidden;
`;

const BtnToggleCerradas = styled.button`
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px;
  border: none;
  background: rgba(83, 59, 143, 0.03);
  color: #5c5168;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;

  > span {
    display: inline-flex;
    align-items: center;
    gap: 7px;
  }

  &:hover {
    background: rgba(83, 59, 143, 0.06);
    color: var(--colorMorado);
  }

  &:focus-visible {
    outline: 2px solid var(--colorMorado);
    outline-offset: -2px;
  }
`;

const ListaCerradas = styled.div`
  display: flex;
  flex-direction: column;
  border-top: 1px solid rgba(83, 59, 143, 0.08);
`;

const ItemCerrada = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 9px 14px;
  border-bottom: 1px solid rgba(83, 59, 143, 0.06);

  &:last-child {
    border-bottom: none;
  }
`;

const InfoCerrada = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  min-width: 0;
  flex: 1 1 200px;

  strong {
    font-size: 13px;
    font-weight: 700;
    color: #3f3651;
  }

  small {
    font-size: 11px;
    color: #8a8a9a;
  }
`;

const BadgeCategoriaCerrada = styled.span`
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 700;
  color: ${({ $color }) => $color};
  background: ${({ $color }) => `${$color}14`};
`;

const AccionesCerrada = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 6px;
`;

const BtnReabrir = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  border: 1px solid rgba(83, 59, 143, 0.25);
  border-radius: 7px;
  background: white;
  color: var(--colorMorado);
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;

  svg {
    font-size: 10px;
  }

  &:hover {
    background: rgba(83, 59, 143, 0.08);
    border-color: var(--colorMorado);
  }

  &:focus-visible {
    outline: 2px solid var(--colorMorado);
    outline-offset: 1px;
  }
`;

const COLORES_CATEGORIAS = {
    liquido: "#006c67",
    inversiones: "#533b8f",
    inversionesLargo: "#cca43b",
    responsabilidades: "#db2b39",
};

const NOMBRES_CATEGORIAS = {
    liquido: "Líquido",
    inversiones: "Inversiones",
    inversionesLargo: "A Largo",
    responsabilidades: "Resp.",
};

const formatMoney = (n) =>
    Number(n || 0).toLocaleString("es-MX", {
        style: "currency",
        currency: "MXN",
    });

/* $1,234 → "$1.2k": cabe junto al nombre de la cuenta. */
const formatoCompacto = (n) => {
    const valor = Number(n || 0);
    const absoluto = Math.abs(valor);
    const signo = valor < 0 ? "-" : "";
    if (absoluto >= 1000) return `${signo}$${(absoluto / 1000).toFixed(absoluto >= 10000 ? 0 : 1)}k`;
    return `${signo}$${absoluto.toFixed(absoluto >= 100 ? 0 : 2)}`;
};

const obtenerUltimoMovimiento = (valor) => {
    if (!valor) return { texto: "Sin movimientos", titulo: "Esta cuenta aún no tiene un cambio de monto registrado", sinMovimiento: true };

    const fecha = typeof valor?.toDate === "function"
        ? valor.toDate()
        : typeof valor?.seconds === "number"
            ? new Date(valor.seconds * 1000)
            : new Date(`${String(valor).slice(0, 10)}T12:00:00`);

    if (Number.isNaN(fecha.getTime())) return { texto: "Sin movimientos", titulo: "No se pudo leer la fecha del último movimiento", sinMovimiento: true };

    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    fecha.setHours(0, 0, 0, 0);
    const dias = Math.max(0, Math.floor((hoy.getTime() - fecha.getTime()) / 86400000));
    const fechaCompleta = fecha.toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" });

    if (dias === 0) return { texto: "Movido hoy", titulo: `Último movimiento: ${fechaCompleta}`, sinMovimiento: false };
    if (dias === 1) return { texto: "Hace 1 día", titulo: `Último movimiento: ${fechaCompleta}`, sinMovimiento: false };
    return { texto: `Hace ${dias} días`, titulo: `Último movimiento: ${fechaCompleta}`, sinMovimiento: false };
};

const tieneModificador = (e) => e.shiftKey || e.ctrlKey || e.metaKey;
const esTeclaModificadora = (e) => e.key === "Shift" || e.key === "Control" || e.key === "Meta";
const LONG_PRESS_MS = 450;
const UMBRAL_MOVIMIENTO_PX = 10;

const formatFechaCierre = (fechaKey) => {
    if (!fechaKey) return "";
    const [y, m, d] = String(fechaKey).split("-").map(Number);
    const fecha = y && m && d ? new Date(y, m - 1, d) : null;
    if (!fecha || Number.isNaN(fecha.getTime())) return "";
    return fecha.toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" });
};

/*
 * Celda del monto. Igual que en /home: con Shift sobre el monto (o manteniendo
 * presionado en celular) la celda se arma; el primer toque/clic fija la cuenta
 * de salida y el segundo, en otra cuenta, abre el traspaso con ambas ya puestas.
 */
const CeldaMonto = ({ cuenta, categoria, onCompletarEnlace, children }) => {
    const armado = useEnlaceCuentasStore((estado) => estado.armado);
    const cuentaOrigen = useEnlaceCuentasStore((estado) => estado.cuentaOrigen);
    const armar = useEnlaceCuentasStore((estado) => estado.armar);
    const desarmar = useEnlaceCuentasStore((estado) => estado.desarmar);
    const seleccionarOrigen = useEnlaceCuentasStore((estado) => estado.seleccionarOrigen);
    const setCuentaHover = useEnlaceCuentasStore((estado) => estado.setCuentaHover);
    const cancelar = useEnlaceCuentasStore((estado) => estado.cancelar);
    const registrarRect = useEnlaceCuentasStore((estado) => estado.registrarRect);
    const olvidarRect = useEnlaceCuentasStore((estado) => estado.olvidarRect);
    const [hover, setHover] = useState(false);
    const [isPressing, setIsPressing] = useState(false);
    const celdaRef = useRef(null);
    const timerRef = useRef(null);
    const resetLongPressTimerRef = useRef(null);
    const isLongPressRef = useRef(false);
    const startPosRef = useRef({ x: 0, y: 0 });
    const movedWhileEnlaceRef = useRef(false);
    const manejoEnMouseDownRef = useRef(false);
    const ultimoPointerTypeRef = useRef("mouse");

    const id = cuenta?.id;
    const enlaceEnCurso = Boolean(cuentaOrigen);
    const esOrigen = Boolean(id && cuentaOrigen?.id === id);
    const candidata = Boolean(id) && hover && (armado || enlaceEnCurso) && !esOrigen;
    const destinoDisponible = Boolean(id) && enlaceEnCurso && !esOrigen && !candidata;
    const resaltada = candidata || esOrigen;

    // La flecha del lienzo se dibuja sobre la posición de la celda.
    useEffect(() => {
        if (!id || !resaltada) return undefined;
        const publicar = () => {
            const rect = celdaRef.current?.getBoundingClientRect();
            if (rect) registrarRect(id, { x: rect.left, y: rect.top, width: rect.width, height: rect.height });
        };
        publicar();
        window.addEventListener("scroll", publicar, true);
        window.addEventListener("resize", publicar);
        return () => {
            window.removeEventListener("scroll", publicar, true);
            window.removeEventListener("resize", publicar);
            olvidarRect(id);
        };
    }, [id, olvidarRect, registrarRect, resaltada]);

    useEffect(() => {
        if (!hover || !id) return undefined;
        const alPresionar = (e) => { if (esTeclaModificadora(e)) armar(); };
        const alSoltar = (e) => { if (esTeclaModificadora(e)) desarmar(); };
        window.addEventListener("keydown", alPresionar);
        window.addEventListener("keyup", alSoltar);
        return () => {
            window.removeEventListener("keydown", alPresionar);
            window.removeEventListener("keyup", alSoltar);
        };
    }, [armar, desarmar, hover, id]);

    useEffect(() => () => {
        if (timerRef.current) clearTimeout(timerRef.current);
        if (resetLongPressTimerRef.current) clearTimeout(resetLongPressTimerRef.current);
    }, []);

    const referencia = useCallback(() => ({ id, nombre: cuenta?.nombre || "", categoria }), [categoria, cuenta?.nombre, id]);

    const avanzarEnlace = useCallback(() => {
        if (!id) return;
        const origenActual = useEnlaceCuentasStore.getState().cuentaOrigen;
        if (!origenActual) {
            if (document.activeElement instanceof HTMLElement) {
                document.activeElement.blur();
            }
            seleccionarOrigen(referencia());
            return;
        }
        const origenId = origenActual.id;
        cancelar();
        if (origenId !== id) onCompletarEnlace?.(origenId, id);
    }, [cancelar, id, onCompletarEnlace, referencia, seleccionarOrigen]);

    const cancelarLongPressMobile = useCallback(() => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
        setIsPressing(false);
    }, []);

    const alPointerDown = (e) => {
        ultimoPointerTypeRef.current = e?.pointerType || "mouse";
        if (ultimoPointerTypeRef.current === "mouse" || !id) return;

        movedWhileEnlaceRef.current = false;
        isLongPressRef.current = false;
        startPosRef.current = { x: e?.clientX ?? 0, y: e?.clientY ?? 0 };
        if (resetLongPressTimerRef.current) {
            clearTimeout(resetLongPressTimerRef.current);
            resetLongPressTimerRef.current = null;
        }

        // Con una cuenta de salida ya elegida, un toque en otra completa el traspaso.
        if (useEnlaceCuentasStore.getState().cuentaOrigen) return;

        setIsPressing(true);
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
            timerRef.current = null;
            isLongPressRef.current = true;
            setIsPressing(false);
            celdaRef.current?.querySelector("input")?.blur?.();
            try {
                if (typeof navigator !== "undefined" && navigator.vibrate) {
                    navigator.vibrate(45);
                }
            } catch {
                // Ignorar si no está disponible
            }
            avanzarEnlace();
        }, LONG_PRESS_MS);
    };

    const alPointerMove = (e) => {
        if (e?.pointerType === "mouse") return;
        const dx = Math.abs((e?.clientX ?? 0) - startPosRef.current.x);
        const dy = Math.abs((e?.clientY ?? 0) - startPosRef.current.y);
        if (dx > UMBRAL_MOVIMIENTO_PX || dy > UMBRAL_MOVIMIENTO_PX) {
            movedWhileEnlaceRef.current = true;
            cancelarLongPressMobile();
        }
    };

    const alPointerUp = (e) => {
        if (e?.pointerType === "mouse") return;
        cancelarLongPressMobile();
        if (isLongPressRef.current) {
            // Respaldo por si el navegador móvil no dispara click tras el long-press.
            resetLongPressTimerRef.current = setTimeout(() => {
                isLongPressRef.current = false;
                resetLongPressTimerRef.current = null;
            }, 250);
        }
    };

    // En mousedown para que el input no tome el foco al elegir la cuenta con ratón.
    const alPresionarCelda = (e) => {
        if (!id) return;
        if (isLongPressRef.current) {
            e.preventDefault();
            e.stopPropagation();
            manejoEnMouseDownRef.current = true;
            return;
        }
        if (!tieneModificador(e) && !enlaceEnCurso) return;
        e.preventDefault();
        e.stopPropagation();
        if (ultimoPointerTypeRef.current !== "mouse") return;
        manejoEnMouseDownRef.current = true;
        avanzarEnlace();
    };

    const alClickCelda = (e) => {
        if (isLongPressRef.current) {
            isLongPressRef.current = false;
            manejoEnMouseDownRef.current = false;
            if (resetLongPressTimerRef.current) {
                clearTimeout(resetLongPressTimerRef.current);
                resetLongPressTimerRef.current = null;
            }
            e.preventDefault();
            e.stopPropagation();
            return;
        }
        if (manejoEnMouseDownRef.current) {
            manejoEnMouseDownRef.current = false;
            e.preventDefault();
            e.stopPropagation();
            return;
        }
        if (movedWhileEnlaceRef.current) {
            movedWhileEnlaceRef.current = false;
            return;
        }
        if (!id || (!tieneModificador(e) && !enlaceEnCurso)) return;
        e.preventDefault();
        e.stopPropagation();
        avanzarEnlace();
    };

    const estadoEnlace = esOrigen
        ? "origen"
        : (candidata || isPressing)
            ? "candidata"
            : destinoDisponible
                ? "disponible"
                : null;

    return (
        <TdMonto
            ref={celdaRef}
            $enlace={estadoEnlace}
            $pressing={isPressing}
            $enlaceActivo={enlaceEnCurso}
            title={esOrigen
                ? "Cuenta de salida · toca o haz clic en el monto de otra cuenta"
                : (candidata || destinoDisponible) && enlaceEnCurso
                    ? `Traspasar a ${cuenta?.nombre || "esta cuenta"}`
                    : candidata
                        ? "Shift + clic: elegir esta cuenta como salida"
                        : undefined}
            onPointerDown={alPointerDown}
            onPointerMove={alPointerMove}
            onPointerUp={alPointerUp}
            onPointerCancel={cancelarLongPressMobile}
            onPointerLeave={cancelarLongPressMobile}
            onMouseDown={alPresionarCelda}
            onClick={alClickCelda}
            onFocusCapture={(e) => {
                if (isLongPressRef.current || useEnlaceCuentasStore.getState().cuentaOrigen) {
                    e.preventDefault?.();
                    e.target?.blur?.();
                }
            }}
            onContextMenu={(e) => {
                if (id && (isPressing || isLongPressRef.current || enlaceEnCurso)) {
                    e.preventDefault();
                    e.stopPropagation();
                }
            }}
            onMouseEnter={(e) => {
                setHover(true);
                if (!id) return;
                if (tieneModificador(e)) armar();
                if (enlaceEnCurso && !esOrigen) setCuentaHover(referencia());
            }}
            onMouseMove={(e) => {
                if (!id) return;
                if (tieneModificador(e)) armar();
                else if (armado) desarmar();
            }}
            onMouseLeave={() => {
                setHover(false);
                if (id) desarmar();
            }}
        >
            {children}
        </TdMonto>
    );
};

export const TablaCuentas = ({
    cuentas = {},
    onAgregarFila,
    onEliminarFila,
    onCerrarCuenta,
    onReabrirCuenta,
    onEliminarCuentaCerrada,
    onActualizarNota,
    onActualizarDetalle,
    historial = [],
    onActualizarMonto,
    onActualizarNombre,
    onReordenarFilas,
    onCrearCuenta,
    onTraspasar,
}) => {
    const [ordenCategorias, setOrdenCategorias] = useState([
        "liquido",
        "inversiones",
        "inversionesLargo",
        "responsabilidades",
    ]);
    const [dragCat, setDragCat] = useState(null);
    const [dragFila, setDragFila] = useState(null);
    const [dragOverFila, setDragOverFila] = useState(null);
    const [notaAbierta, setNotaAbierta] = useState(null);
    const [detalleAbierto, setDetalleAbierto] = useState(null);
    const [traspasoAbierto, setTraspasoAbierto] = useState(null);
    const [mostrarCerradas, setMostrarCerradas] = useState(false);
    const rendimientos = useMemo(() => resumenRendimientoPorCuenta(historial), [historial]);

    const cancelarEnlace = useEnlaceCuentasStore((estado) => estado.cancelar);
    const enlaceEnCurso = useEnlaceCuentasStore((estado) => Boolean(estado.cuentaOrigen));

    // El store es el mismo de /home: no se lleva un enlace a medias de una página a otra.
    useEffect(() => {
        cancelarEnlace();
        return cancelarEnlace;
    }, [cancelarEnlace]);

    useEffect(() => {
        if (!enlaceEnCurso) return undefined;
        const alPresionar = (e) => { if (e.key === "Escape") cancelarEnlace(); };
        window.addEventListener("keydown", alPresionar);
        return () => window.removeEventListener("keydown", alPresionar);
    }, [cancelarEnlace, enlaceEnCurso]);

    const activasPorCat = useMemo(() => {
        const mapa = {};
        ordenCategorias.forEach((cat) => {
            mapa[cat] = (cuentas[cat] || []).filter(esCuentaActiva);
        });
        return mapa;
    }, [cuentas, ordenCategorias]);

    const cuentasCerradas = useMemo(() => (
        ordenCategorias.flatMap((cat) => (cuentas[cat] || [])
            .filter((cuenta) => !esCuentaActiva(cuenta))
            .map((cuenta) => ({ cat, cuenta })))
    ), [cuentas, ordenCategorias]);

    const totalCuentas = Object.values(activasPorCat).reduce((suma, lista) => suma + lista.length, 0);

    const maxFilas = Math.max(
        ...ordenCategorias.map((cat) => (activasPorCat[cat] || []).length),
        0
    );

    const getCuenta = (cat, idx) => (activasPorCat[cat] || [])[idx] || null;

    const cuentaDetalle = useMemo(() => {
        if (!detalleAbierto) return null;
        const c = (cuentas[detalleAbierto.categoria] || []).find((item) => item.id === detalleAbierto.id);
        if (!c || !esCuentaActiva(c)) return null;
        return {
            categoria: detalleAbierto.categoria,
            nombreCategoria: NOMBRES_CATEGORIAS[detalleAbierto.categoria],
            id: c.id,
            nombre: c.nombre,
            monto: Number(c.monto || 0),
            descripcion: c.descripcion || "",
            rendimientoEstimado: c.rendimientoEstimado ?? "",
        };
    }, [cuentas, detalleAbierto]);

    const cuentaNota = useMemo(() => {
        if (!notaAbierta) return null;
        const c = (cuentas[notaAbierta.categoria] || []).find((item) => item.id === notaAbierta.id);
        if (!c || !esCuentaActiva(c)) return null;
        return {
            categoria: notaAbierta.categoria,
            nombreCategoria: NOMBRES_CATEGORIAS[notaAbierta.categoria],
            id: c.id,
            nombre: c.nombre,
            nota: c.nota || "",
        };
    }, [cuentas, notaAbierta]);

    const handleDragStartCat = (cat) => setDragCat(cat);

    const handleDragOverCat = (e, cat) => {
        e.preventDefault();
        if (!dragCat || dragCat === cat) return;
        const nuevo = [...ordenCategorias];
        const from = nuevo.indexOf(dragCat);
        const to = nuevo.indexOf(cat);
        nuevo.splice(from, 1);
        nuevo.splice(to, 0, dragCat);
        setOrdenCategorias(nuevo);
        setDragCat(cat);
    };

    const handleDragStartFila = (e, idx) => {
        setDragFila(idx);
        e.dataTransfer.effectAllowed = "move";
    };

    const handleDragOverFila = (e, idx) => {
        e.preventDefault();
        if (dragFila === null || dragFila === idx) return;
        setDragOverFila(idx);
    };

    const handleDropFila = (e, idx) => {
        e.preventDefault();
        if (dragFila !== null && dragFila !== idx && onReordenarFilas) {
            onReordenarFilas(dragFila, idx);
        }
        setDragFila(null);
        setDragOverFila(null);
    };

    const totales = {};
    let capitalTotal = 0;
    ordenCategorias.forEach((cat) => {
        const suma = (activasPorCat[cat] || []).reduce((acc, c) => acc + Number(c.monto || 0), 0);
        totales[cat] = suma;
        if (cat === "responsabilidades") {
            capitalTotal -= suma;
        } else {
            capitalTotal += suma;
        }
    });

    const algunaCategoriaTieneFilas = maxFilas > 0;

    return (
        <div>
        <TablaWrapper data-tour="ahorros-tabla">
            <Tabla>
                <Thead>
                    <tr>
                        <Th style={{ width: "30px" }}></Th>
                        {ordenCategorias.map((cat) => (
                            <ThCategoria
                                key={`${cat}-concepto`}
                                $color={COLORES_CATEGORIAS[cat]}
                                colSpan={2}
                                draggable
                                onDragStart={() => handleDragStartCat(cat)}
                                onDragOver={(e) => handleDragOverCat(e, cat)}
                                onDragEnd={() => setDragCat(null)}
                            >
                                <ThCategoriaContent>
                                    <GripIcon />
                                    {NOMBRES_CATEGORIAS[cat]}
                                </ThCategoriaContent>
                            </ThCategoria>
                        ))}
                        <Th style={{ width: "36px" }}></Th>
                    </tr>
                    <tr>
                        <Th></Th>
                        {ordenCategorias.map((cat) => (
                            <React.Fragment key={`${cat}-header`}>
                                <Th $align="left" style={{ fontSize: "11px", padding: "8px 10px", minWidth: "125px" }}>
                                    Cuenta · último movimiento
                                </Th>
                                <Th $align="right" style={{ fontSize: "11px", padding: "8px 10px", minWidth: "85px" }}>
                                    Monto
                                </Th>
                            </React.Fragment>
                        ))}
                        <Th></Th>
                    </tr>
                </Thead>
                <tbody>
                    {!algunaCategoriaTieneFilas ? (
                        <tr>
                            <Vacio colSpan={ordenCategorias.length * 2 + 2}>
                                Sin cuentas. Agrega una fila para comenzar.
                            </Vacio>
                        </tr>
                    ) : (
                        Array.from({ length: maxFilas }, (_, rowIdx) => (
                            <tr
                                key={rowIdx}
                                style={{
                                    background: dragOverFila === rowIdx ? "rgba(83, 59, 143, 0.06)" : undefined,
                                }}
                                onDragOver={(e) => handleDragOverFila(e, rowIdx)}
                                onDrop={(e) => handleDropFila(e, rowIdx)}
                            >
                                <NumFila
                                    draggable
                                    onDragStart={(e) => handleDragStartFila(e, rowIdx)}
                                    onDragEnd={() => { setDragFila(null); setDragOverFila(null); }}
                                >
                                    {rowIdx + 1}
                                </NumFila>
          {ordenCategorias.map((cat) => {
            const cuenta = getCuenta(cat, rowIdx);
            const ultimoMovimiento = cuenta
              ? obtenerUltimoMovimiento(cuenta.fechaUltimoMovimiento)
              : null;
            return (
              <React.Fragment key={`${cat}-${rowIdx}`}>
                <Td>
                  <CeldaConcepto>
                    <InputControlado
                      value={cuenta?.nombre || ""}
                      placeholder="—"
                      onCommit={(val) => {
                        if (cuenta) {
                          onActualizarNombre(cat, cuenta.id, val);
                        } else if (val && onCrearCuenta) {
                          onCrearCuenta(cat, val, 0);
                        }
                      }}
                    />
                    {ultimoMovimiento && (
                      <FilaEyebrow>
                        <FechaUltimoMovimiento
                          $sinMovimiento={ultimoMovimiento.sinMovimiento}
                          title={ultimoMovimiento.titulo}
                        >
                          {ultimoMovimiento.texto}
                        </FechaUltimoMovimiento>
                        <BtnNota
                          type="button"
                          $conNota={Boolean(cuenta.nota)}
                          title={cuenta.nota ? `Nota: ${markdownATextoPlano(cuenta.nota)}` : "Agregar nota"}
                          aria-label={cuenta.nota ? `Ver nota de ${cuenta.nombre || "la cuenta"}` : `Agregar nota a ${cuenta.nombre || "la cuenta"}`}
                          onClick={() => setNotaAbierta({ categoria: cat, id: cuenta.id })}
                        >
                          {cuenta.nota ? <FaEye /> : <FaRegEye />}
                        </BtnNota>
                        {onActualizarDetalle && (
                          <BtnNota
                            type="button"
                            $conNota={Boolean(cuenta.descripcion || (cuenta.rendimientoEstimado ?? "") !== "")}
                            title={cuenta.descripcion ? `Detalle: ${cuenta.descripcion}` : "Editar detalle (descripción, rendimiento estimado)"}
                            aria-label={`Editar detalle de ${cuenta.nombre || "la cuenta"}`}
                            onClick={() => setDetalleAbierto({ categoria: cat, id: cuenta.id })}
                          >
                            <FaPen />
                          </BtnNota>
                        )}
                        {onCerrarCuenta && puedeCerrarCuenta(cuenta) && (
                          <BtnCerrarCuenta
                            type="button"
                            title={`Cerrar o cancelar ${cuenta.nombre || "esta cuenta"} (saldo en $0)`}
                            aria-label={`Cerrar cuenta ${cuenta.nombre || "sin nombre"}`}
                            onClick={() => onCerrarCuenta(cat, cuenta)}
                          >
                            <FaBan aria-hidden="true" /> Cerrar cuenta
                          </BtnCerrarCuenta>
                        )}
                        {Math.abs(rendimientos[cuenta.id]?.rendimiento || 0) >= 0.01 && (
                          <RendimientoCuenta
                            $negativo={rendimientos[cuenta.id].rendimiento < 0}
                            title={`Rendimiento del año: ${formatMoney(rendimientos[cuenta.id].rendimiento)}${rendimientos[cuenta.id].tasaAnual !== null ? ` · ~${rendimientos[cuenta.id].tasaAnual}% anual, compuesto sobre el saldo de cada día (meter o sacar dinero no la mueve)` : ""}`}
                          >
                            {rendimientos[cuenta.id].rendimiento > 0 ? "+" : ""}{formatoCompacto(rendimientos[cuenta.id].rendimiento)}
                            {rendimientos[cuenta.id].tasaAnual !== null && (
                              <TasaCuenta> · {rendimientos[cuenta.id].tasaAnual}%</TasaCuenta>
                            )}
                          </RendimientoCuenta>
                        )}
                      </FilaEyebrow>
                    )}
                  </CeldaConcepto>
                </Td>
                                            <CeldaMonto
                                                cuenta={cuenta}
                                                categoria={cat}
                                                onCompletarEnlace={onTraspasar
                                                    ? (origenId, destinoId) => setTraspasoAbierto({ origenId, destinoId })
                                                    : null}
                                            >
                                                <InputControlado
                                                    type="number" inputMode="decimal"
                                                    $isMonto
                                                    $align="right"
                                                    readOnly={enlaceEnCurso}
                                                    tabIndex={enlaceEnCurso ? -1 : undefined}
                                                    value={cuenta?.monto ?? ""}
                                                    placeholder="$0"
                                                    min="0"
                                                    step="0.01"
                                                    onCommit={(val) => {
                                                        if (cuenta) {
                                                            onActualizarMonto(cat, cuenta.id, val);
                                                        } else if (val && onCrearCuenta) {
                                                            onCrearCuenta(cat, "", val);
                                                        }
                                                    }}
                                                />
                                            </CeldaMonto>
                                        </React.Fragment>
                                    );
                                })}
                                <Td>
                                    {ordenCategorias.some((cat) => getCuenta(cat, rowIdx)) && (
                                        <BtnEliminar
                                            type="button"
                                            title={`Quitar fila ${rowIdx + 1}`}
                                            aria-label={`Quitar fila ${rowIdx + 1}`}
                                            onClick={() => onEliminarFila?.(
                                                rowIdx,
                                                ordenCategorias
                                                    .map((cat) => ({ cat, cuenta: getCuenta(cat, rowIdx) }))
                                                    .filter(({ cuenta }) => cuenta)
                                                    .map(({ cat, cuenta }) => ({
                                                        categoria: NOMBRES_CATEGORIAS[cat],
                                                        nombre: cuenta.nombre,
                                                        monto: Number(cuenta.monto || 0),
                                                    })),
                                            )}
                                        >
                                            <FaTrash />
                                        </BtnEliminar>
                                    )}
                                </Td>
                            </tr>
                        ))
                    )}
                    <FilaTotal>
                        <td></td>
                        {ordenCategorias.map((cat) => (
                            <React.Fragment key={`${cat}-total`}>
                                <td style={{ textAlign: "left", fontSize: "11px", fontWeight: 700, fontFamily: "inherit", letterSpacing: "0.5px" }}>
                                    {NOMBRES_CATEGORIAS[cat]}
                                </td>
                                <td style={{ textAlign: "right", fontSize: "13px" }}>
                                    {formatMoney(totales[cat])}
                                </td>
                            </React.Fragment>
                        ))}
                        <td style={{ textAlign: "right", fontWeight: 800, fontSize: "14px" }}>
                            {formatMoney(capitalTotal)}
                        </td>
                    </FilaTotal>
                </tbody>
            </Tabla>
            <AccionesTabla>
                <BtnAgregarFila onClick={onAgregarFila}>
                    <FaPlus /> Agregar fila
                </BtnAgregarFila>
                {onTraspasar && totalCuentas >= 2 && (
                    <BtnAgregarFila
                        type="button"
                        title="También: Shift + clic (o mantén presionado el monto en celular) en una cuenta y luego en otra"
                        onClick={() => setTraspasoAbierto({ origenId: "", destinoId: "" })}
                    >
                        <FaExchangeAlt /> Traspaso entre cuentas
                    </BtnAgregarFila>
                )}
            </AccionesTabla>
            <ModalTraspaso
                inicial={traspasoAbierto}
                cuentas={cuentas}
                onClose={() => setTraspasoAbierto(null)}
                onConfirmar={onTraspasar}
            />
            <ModalDetalleCuenta
                cuenta={cuentaDetalle}
                resumen={cuentaDetalle ? rendimientos[cuentaDetalle.id] : null}
                onClose={() => setDetalleAbierto(null)}
                onGuardar={onActualizarDetalle}
                onCerrarCuenta={onCerrarCuenta}
            />
            <ModalNotaCuenta
                cuenta={cuentaNota}
                onClose={() => setNotaAbierta(null)}
                onGuardar={onActualizarNota}
            />
        </TablaWrapper>
        {cuentasCerradas.length > 0 && (
            <SeccionCerradas>
                <BtnToggleCerradas
                    type="button"
                    aria-expanded={mostrarCerradas}
                    onClick={() => setMostrarCerradas((prev) => !prev)}
                >
                    <span>
                        <FaBan aria-hidden="true" />
                        Cuentas cerradas ({cuentasCerradas.length})
                    </span>
                    {mostrarCerradas ? <FaChevronUp aria-hidden="true" /> : <FaChevronDown aria-hidden="true" />}
                </BtnToggleCerradas>
                {mostrarCerradas && (
                    <ListaCerradas>
                        {cuentasCerradas.map(({ cat, cuenta }) => {
                            const fechaCierre = formatFechaCierre(cuenta.fechaCierre);
                            const rend = rendimientos[cuenta.id];
                            return (
                                <ItemCerrada key={cuenta.id}>
                                    <InfoCerrada>
                                        <BadgeCategoriaCerrada $color={COLORES_CATEGORIAS[cat]}>
                                            {NOMBRES_CATEGORIAS[cat]}
                                        </BadgeCategoriaCerrada>
                                        <strong>{cuenta.nombre || "Sin nombre"}</strong>
                                        {fechaCierre && <small>Cerrada el {fechaCierre}</small>}
                                        {Math.abs(rend?.rendimiento || 0) >= 0.01 && (
                                            <RendimientoCuenta $negativo={rend.rendimiento < 0}>
                                                {rend.rendimiento > 0 ? "+" : ""}{formatoCompacto(rend.rendimiento)}
                                                {rend.tasaAnual !== null && (
                                                    <TasaCuenta> · {rend.tasaAnual}%</TasaCuenta>
                                                )}
                                            </RendimientoCuenta>
                                        )}
                                    </InfoCerrada>
                                    <AccionesCerrada>
                                        {onReabrirCuenta && (
                                            <BtnReabrir
                                                type="button"
                                                onClick={() => onReabrirCuenta(cat, cuenta)}
                                                title={`Reabrir ${cuenta.nombre || "esta cuenta"}`}
                                            >
                                                <FaUndo aria-hidden="true" /> Reabrir
                                            </BtnReabrir>
                                        )}
                                        {onEliminarCuentaCerrada && (
                                            <BtnEliminar
                                                type="button"
                                                style={{ opacity: 1 }}
                                                onClick={() => onEliminarCuentaCerrada(cat, cuenta)}
                                                title={`Eliminar definitivamente ${cuenta.nombre || "esta cuenta"}`}
                                                aria-label={`Eliminar definitivamente ${cuenta.nombre || "la cuenta"}`}
                                            >
                                                <FaTrash />
                                            </BtnEliminar>
                                        )}
                                    </AccionesCerrada>
                                </ItemCerrada>
                            );
                        })}
                    </ListaCerradas>
                )}
            </SeccionCerradas>
        )}
        </div>
    );
};
