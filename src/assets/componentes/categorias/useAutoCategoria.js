import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAppStore } from "../../stores/useAppStore";
import { sugerirPorHabito } from "../../funciones/ia/habitosCaptura";
import { capturaIADisponible } from "../../funciones/ia/solicitarCaptura";
import { tieneAccesoIA } from "../../funciones/ia/accesoIA";
import { solicitarCategorizar } from "../../funciones/ia/solicitarCategorizar";

const LARGO_MIN_AUTO = 4;
const LARGO_MIN_MANUAL = 2;
const ESPERA_DEBOUNCE_MS = 750;

/**
 * Sugiere la categoría de un movimiento combinando:
 *   1. Hábito local (`sugerirPorHabito`, instantáneo y sin costo).
 *   2. Endpoint `POST /categorizar` del Worker (cuando no hay hábito claro).
 *
 * Nunca sobrescribe una categoría elegida manualmente ni un valor inicial
 * precargado salvo que la persona pulse el botón de sugerencia.
 */
export const useAutoCategoria = ({
  nota = "",
  tipoDeMovimiento = "gasto",
  categoriaActual = "",
  disabled = false,
  autoIA = true,
  permitida = null,
  onAplicar,
}) => {
  const movimientosPorMes = useAppStore((state) => state.movimientos);
  const movimientos = useMemo(
    () => Object.values(movimientosPorMes || {}).flat(),
    [movimientosPorMes],
  );

  // Guardamos referencia estable para callbacks y validación dentro de efectos.
  const onAplicarRef = useRef(onAplicar);
  onAplicarRef.current = onAplicar;
  const permitidaRef = useRef(permitida);
  permitidaRef.current = permitida;

  // Si el formulario ya nació con una categoría (p. ej. al editar o repetir),
  // la respetamos como manual para no pisarla al abrir.
  const manualRef = useRef(Boolean(categoriaActual));
  const abortRef = useRef(null);
  const solicitudRef = useRef(0);
  const ultimaAutoRef = useRef("");

  const [estado, setEstado] = useState("idle"); // "idle" | "buscando" | "sugerida" | "sinMatch" | "error"
  const [origen, setOrigen] = useState(null); // "historial" | "ia" | null
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  const [iaPermitida, setIaPermitida] = useState(null);

  const esPermitida = useCallback((categoria) => {
    if (!categoria) return false;
    if (tipoDeMovimiento !== "ingreso" && categoria === "ingreso") return false;
    if (permitidaRef.current && !permitidaRef.current(categoria)) return false;
    return true;
  }, [tipoDeMovimiento]);

  // Revisión silenciosa de acceso (cacheada 10 min en accesoIA.js).
  useEffect(() => {
    if (disabled || !capturaIADisponible()) {
      setIaPermitida(false);
      return;
    }
    let vigente = true;
    tieneAccesoIA().then((permitido) => {
      if (vigente) setIaPermitida(permitido);
    });
    return () => { vigente = false; };
  }, [disabled]);

  // Cancelar cualquier petición al desmontar.
  useEffect(() => () => {
    abortRef.current?.abort();
  }, []);

  const marcarManual = useCallback(() => {
    manualRef.current = true;
    abortRef.current?.abort();
    setEstado("idle");
    setOrigen(null);
    setMotivo("");
    setError("");
  }, []);

  const ejecutarIA = useCallback(async ({ forzar = false } = {}) => {
    const texto = String(nota || "").trim();
    if (disabled || texto.length < (forzar ? LARGO_MIN_MANUAL : LARGO_MIN_AUTO)) return;
    if (!forzar && manualRef.current) return;
    if (!capturaIADisponible()) {
      if (forzar) {
        setEstado("error");
        setError("La IA no está configurada.");
      }
      return;
    }

    const id = ++solicitudRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setEstado("buscando");
    setError("");

    try {
      const resultado = await solicitarCategorizar({
        nota: texto,
        tipoDeMovimiento,
        signal: controller.signal,
      });
      if (id !== solicitudRef.current) return;
      if (!forzar && manualRef.current) return;

      if (resultado.categoria && esPermitida(resultado.categoria)) {
        ultimaAutoRef.current = `${tipoDeMovimiento}:${texto.toLowerCase()}`;
        setOrigen("ia");
        setMotivo(resultado.motivo || "");
        setEstado("sugerida");
        onAplicarRef.current?.(resultado.categoria);
      } else {
        setOrigen(null);
        setMotivo(resultado.motivo || "");
        setEstado("sinMatch");
      }
    } catch (err) {
      if (err?.name === "AbortError" || id !== solicitudRef.current) return;
      if (forzar) {
        setEstado("error");
        setError(err?.message || "No se pudo sugerir.");
      } else {
        setEstado("idle");
      }
    }
  }, [nota, tipoDeMovimiento, disabled, esPermitida]);

  // Sugerencia automática al escribir la nota: hábito local primero, IA con debounce.
  useEffect(() => {
    if (disabled) return undefined;
    const texto = String(nota || "").trim();

    if (texto.length < LARGO_MIN_MANUAL) {
      abortRef.current?.abort();
      if (!manualRef.current && estado !== "idle") {
        setEstado("idle");
        setOrigen(null);
        setMotivo("");
        setError("");
      }
      return undefined;
    }

    if (manualRef.current) return undefined;

    // 1. Hábito local (instantáneo y gratis).
    const { categoria: habito } = sugerirPorHabito({ nota: texto, tipo: tipoDeMovimiento, movimientos });
    if (habito && esPermitida(habito)) {
      abortRef.current?.abort();
      if (categoriaActual !== habito) {
        onAplicarRef.current?.(habito);
      }
      setOrigen("historial");
      setMotivo("Basada en tus movimientos anteriores");
      setError("");
      setEstado("sugerida");
      return undefined;
    }

    // 2. Respaldo con IA si está habilitada y la nota es suficientemente clara.
    if (!autoIA || !iaPermitida || texto.length < LARGO_MIN_AUTO) return undefined;
    const clave = `${tipoDeMovimiento}:${texto.toLowerCase()}`;
    if (ultimaAutoRef.current === clave) return undefined;

    const timer = setTimeout(() => {
      ejecutarIA({ forzar: false });
    }, ESPERA_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [nota, tipoDeMovimiento, movimientos, disabled, autoIA, iaPermitida, categoriaActual, esPermitida, ejecutarIA, estado]);

  return {
    estado,
    origen,
    motivo,
    error,
    puedeUsarIA: capturaIADisponible() && iaPermitida !== false,
    sugerirConIA: () => ejecutarIA({ forzar: true }),
    marcarManual,
  };
};
