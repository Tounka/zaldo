import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import styled, { keyframes } from "styled-components";
import Swal from "sweetalert2";
import { FaPiggyBank, FaFileImport, FaDownload, FaChartArea, FaSyncAlt, FaChevronLeft, FaChevronRight } from "react-icons/fa";
import { useAppStore } from "../../stores/useAppStore";
import { BotonDatos, ModalDatos } from "../../componentes/Modales/ModalDatos";
import {
    obtenerOAInicializarAnio,
    guardarAhorrosSincronizado,
    escucharAhorrosAnio,
    fusionarAhorros,
    agregarCuentaLocal,
    cerrarCuentaLocal,
    reabrirCuentaLocal,
    eliminarCuentaLocal,
    eliminarFilaLocal,
    puedeCerrarCuenta,
    esCuentaActiva,
    actualizarNotaCuentaLocal,
    actualizarMontoLocal,
    traspasarLocal,
    actualizarNombreLocal,
    reordenarFilasLocal,
    importarHistorialDesdeExcel,
    importarHistorialEnVariosAnios,
    obtenerAhorrosAnio,
    construirPlanConciliacion,
    aplicarPlanConciliacion,
    importarCuentasDesdeExcel,
    agregarSnapshotHistorial,
    actualizarDetalleCuentaLocal,
    aplicarSaldosDeCuentas,
    actualizarNotaHistorial,
    actualizarIncrementosHistorial,
    corregirLecturaHistorial,
    getAnioAhorro,
    actualizarCapitalInicialLocal,
    actualizarMetaAnualLocal,
} from "../../funciones/firebase/ahorros";
import { TablaCuentas } from "../../componentes/ahorros/tablaCuentas";
import { GraficaHistorial } from "../../componentes/ahorros/graficaHistorial";
import { KpisAnuales } from "../../componentes/ahorros/kpisAnuales";
import { ModalImportar } from "../../componentes/ahorros/modalImportar";
import { ModalSaldosCuentas } from "../../componentes/ahorros/modalSaldosCuentas";
import { H2 } from "../../componentes/genericos/titulos";
import { Topo } from "../../componentes/topo/Topo";
import { TopoCargando } from "../../componentes/topo/TopoCargando";

const fadeUp = keyframes`
  from { opacity: 0; transform: translateY(16px); }
  to   { opacity: 1; transform: translateY(0); }
`;

const Pagina = styled.div`
  width: 100%;
  max-width: 1320px;
  margin: 0 auto;
  min-height: 80dvh;
  display: flex;
  flex-direction: column;
  gap: 24px;
  animation: ${fadeUp} 0.4s ease;
`;

const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
`;

const HeaderTituloWrapper = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;

  svg {
    font-size: 24px;
    color: var(--colorMorado);
  }
`;

const ControlesHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
  flex-wrap: wrap;
`;

const SelectorAnio = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;

  @media (max-width: 640px) {
    gap: 4px;
  }
`;

const BtnFlechaAnio = styled.button`
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border: 1px solid rgba(83, 59, 143, 0.2);
  border-radius: 9px;
  background: white;
  color: var(--colorMorado);
  font-size: 12px;
  cursor: pointer;
  transition: background 0.15s ease;

  &:hover:not(:disabled) {
    background: rgba(83, 59, 143, 0.06);
  }

  &:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }

  &:focus-visible {
    outline: 2px solid var(--colorMorado);
    outline-offset: 2px;
  }

  @media (max-width: 640px) {
    width: 30px;
    height: 30px;
  }
`;

/* El año seleccionado al centro; morado si es el año en curso. */
const AnioSeleccionado = styled.span`
  min-width: 64px;
  padding: 7px 12px;
  box-sizing: border-box;
  border-radius: 9px;
  background: ${({ $actual }) => ($actual ? "var(--colorMorado)" : "white")};
  border: 1px solid ${({ $actual }) => ($actual ? "var(--colorMorado)" : "rgba(83, 59, 143, 0.2)")};
  color: ${({ $actual }) => ($actual ? "white" : "#1a1a2e")};
  font-size: 13px;
  font-weight: 700;
  text-align: center;
  font-variant-numeric: tabular-nums;

  @media (max-width: 640px) {
    min-width: 56px;
    padding: 6px 8px;
    font-size: 12px;
  }
`;

const BtnVistaAnual = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: 1px solid rgba(83, 59, 143, 0.22);
  border-radius: 9px;
  background: white;
  color: var(--colorMorado);
  cursor: pointer;
  transition: background 0.15s ease, transform 0.15s ease;

  &:hover {
    background: rgba(83, 59, 143, 0.06);
    transform: translateY(-1px);
  }

  &:focus-visible {
    outline: 2px solid var(--colorMorado);
    outline-offset: 2px;
  }

  svg {
    font-size: 15px;
  }

  @media (max-width: 720px) {
    width: 40px;
    height: 40px;
  }
`;

const Cargando = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  height: 200px;
  font-size: 14px;
  color: var(--colorMorado);
`;

const AnioSinDatos = styled.div`
  padding: 40px 24px;
  border: 1px dashed rgba(83, 59, 143, 0.25);
  border-radius: 14px;
  background: rgba(83, 59, 143, 0.03);
  text-align: center;
  font-size: 14px;
  line-height: 1.6;
  color: #6a6a7a;

  strong {
    color: #1a1a2e;
  }
`;

const GuardandoIndicator = styled.div`
  position: fixed;
  bottom: 20px;
  right: 20px;
  background: var(--colorMorado);
  color: white;
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  z-index: 9999;
  animation: ${fadeUp} 0.2s ease;
`;

const DEBOUNCE_MS = 2000;

// Cada documento sabe a qué año pertenece; es la única fuente confiable
// mientras el estado `year` y el `data` en mano están desfasados.
const anioDeData = (d) => Number(d?.year ?? d?.id) || null;

export const PaginaAhorrosUx = () => {
    const navigate = useNavigate();
    const { usuario, setAhorrosAnio } = useAppStore();
    const anioActual = getAnioAhorro();
    const [year, setYear] = useState(anioActual);
    const [data, setData] = useState(null);
    const [cargando, setCargando] = useState(true);
    const [guardando, setGuardando] = useState(false);
    const [modalImportar, setModalImportar] = useState(false);
    const [modalSaldosCuentas, setModalSaldosCuentas] = useState(false);
    // Memorizado: el modal reinicia su propuesta cuando cambia esta lista.
    const cuentasStore = useAppStore((state) => state.cuentas);
    const cuentasZaldo = useMemo(
        () => (cuentasStore || []).filter((cuenta) => cuenta?.id && cuenta.activo !== false),
        [cuentasStore],
    );
    const [isModalAccionesDatosOpen, setIsModalAccionesDatosOpen] = useState(false);

    const debounceRef = useRef(null);
    const dataRef = useRef(data);
    /*
     * `fechaModificacion` que el servidor tiene para cada año según esta pestaña.
     * Vive fuera de `data` para que dos guardados seguidos usen siempre la marca
     * del último, y los guardados van en fila para no competir entre sí.
     */
    const marcasRef = useRef({});
    /*
     * Última versión de cada año que esta pestaña y el servidor comparten. Es
     * la referencia de la fusión: lo que cambió desde aquí, de cada lado, se
     * combina en vez de pisarse.
     */
    const basesRef = useRef({});
    const colaGuardadoRef = useRef(Promise.resolve());

    const recordarServidor = useCallback((anio, version) => {
        marcasRef.current[anio] = version?.fechaModificacion ?? null;
        basesRef.current[anio] = version;
    }, []);

    useEffect(() => {
        dataRef.current = data;
    }, [data]);

    useEffect(() => {
        if (!usuario?.uid || !data) return;
        // Al cambiar de año este efecto corre antes de que llegue la data nueva:
        // sin este guard escribiría la data vieja bajo la llave del año nuevo,
        // y cargarDatos la leería como si fuera buena.
        if (anioDeData(data) !== year) return;
        setAhorrosAnio(usuario.uid, year, data);
    }, [data, setAhorrosAnio, usuario?.uid, year]);

    const cargarDatos = useCallback(async () => {
        if (!usuario?.uid) return;
        const cacheKey = `${usuario.uid}_${year}`;
        const dataCache = useAppStore.getState().ahorrosPorAnio[cacheKey];
        if (dataCache) {
            if (!(year in marcasRef.current)) recordarServidor(year, dataCache);
            setData(dataCache);
            setCargando(false);
            return;
        }

        setCargando(true);
        try {
            // El año anterior casi siempre ya está en memoria (vienes de verlo).
            // Pasarlo evita que el corte anual tenga que releerlo de Firestore.
            const anteriorEnCache =
                useAppStore.getState().ahorrosPorAnio[`${usuario.uid}_${year - 1}`] || null;
            const result = await obtenerOAInicializarAnio(usuario.uid, year, {
                anteriorEnCache,
                crear: year === getAnioAhorro(),
            });
            recordarServidor(year, result);
            // Sin documento se limpia: si no, se quedaría en pantalla el año anterior.
            setData(result);
            if (result) setAhorrosAnio(usuario.uid, year, result);
        } catch (error) {
            console.error("Error al cargar año de ahorros:", error);
        } finally {
            setCargando(false);
        }
    }, [recordarServidor, setAhorrosAnio, usuario?.uid, year]);

    useEffect(() => {
        cargarDatos();
    }, [cargarDatos]);

    /*
     * Documento a la escucha: lo que se guarde en otro dispositivo entra aquí
     * fusionado con lo que esta pantalla tenga sin guardar.
     */
    useEffect(() => {
        if (!usuario?.uid) return undefined;
        const enLinea = () => typeof navigator === "undefined" || navigator.onLine !== false;
        return escucharAhorrosAnio(usuario.uid, year, (remoto, { desdeCache }) => {
            if (desdeCache && enLinea()) return;
            const marca = marcasRef.current[year];
            const msRemoto = remoto.fechaModificacion?.toMillis?.() ?? 0;
            const msLocal = marca?.toMillis?.() ?? 0;
            if (msRemoto <= msLocal) return;

            const base = basesRef.current[year];
            recordarServidor(year, remoto);
            setData((previa) => {
                if (!previa || anioDeData(previa) !== year) return { ...remoto, year };
                return { ...fusionarAhorros(base, previa, remoto), year };
            });
        });
    }, [recordarServidor, usuario?.uid, year]);

    const guardar = useCallback((payload) => {
        const anio = anioDeData(payload);
        if (!usuario?.uid || !payload || !anio) return Promise.resolve();

        colaGuardadoRef.current = colaGuardadoRef.current.then(async () => {
            setGuardando(true);
            try {
                // El año sale del payload, no del estado: si el usuario ya cambió
                // de año el guardado sigue yendo al documento correcto.
                const resultado = await guardarAhorrosSincronizado(usuario.uid, anio, payload, {
                    base: basesRef.current[anio],
                    marca: marcasRef.current[anio],
                });
                if (!resultado) return;
                recordarServidor(anio, resultado.escrito);
                if (resultado.fusiono) {
                    // Lo que se editó mientras se guardaba se conserva encima de lo fusionado.
                    setData((previa) => (previa && anioDeData(previa) === anio
                        ? { ...fusionarAhorros(payload, previa, resultado.escrito), year: anio }
                        : previa));
                }
            } catch (error) {
                console.error("Error al guardar ahorros:", error);
            } finally {
                setGuardando(false);
            }
        });
        return colaGuardadoRef.current;
    }, [recordarServidor, usuario?.uid]);

    const programarGuardado = useCallback(() => {
        if (debounceRef.current) {
            clearTimeout(debounceRef.current);
        }
        debounceRef.current = setTimeout(() => {
            debounceRef.current = null;
            guardar(dataRef.current);
        }, DEBOUNCE_MS);
    }, [guardar]);

    // Al cambiar de año (o desmontar) se descarga lo que quedó pendiente
    // antes de que dataRef apunte al año nuevo.
    useEffect(() => {
        return () => {
            if (!debounceRef.current) return;
            clearTimeout(debounceRef.current);
            debounceRef.current = null;
            guardar(dataRef.current);
        };
    }, [year, guardar]);

    const handleAgregarFila = () => {
        setData((prev) => {
            const nueva = agregarCuentaLocal(prev, "liquido", "");
            return nueva;
        });
        programarGuardado();
    };

    const handleEliminarFila = async (filaIdx, cuentasFila = []) => {
        const conDatos = cuentasFila.filter((c) => (c.nombre || "").trim() || c.monto);
        if (conDatos.length > 0) {
            const escapar = (txt) => String(txt).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
            const lista = conDatos
                .map((c) => `<li><b>${escapar(c.categoria)}</b>: ${escapar(c.nombre || "Sin nombre")} · ${c.monto.toLocaleString("es-MX", { style: "currency", currency: "MXN" })}</li>`)
                .join("");
            const decision = await Swal.fire({
                icon: "warning",
                title: `¿Quitar la fila ${filaIdx + 1}?`,
                html: `Se eliminarán estas cuentas:<ul style="text-align:left;margin:10px 0 0;padding-left:20px">${lista}</ul>`,
                showCancelButton: true,
                confirmButtonText: "Quitar fila",
                cancelButtonText: "Cancelar",
                confirmButtonColor: "#b33a3a",
                cancelButtonColor: "#533b8f",
                focusCancel: true,
            });
            if (!decision.isConfirmed) return;
        }
        setData((prev) => agregarSnapshotHistorial(eliminarFilaLocal(prev, filaIdx), prev));
        programarGuardado();
    };

    const handleActualizarNotaCuenta = (categoria, cuentaId, nota) => {
        setData((prev) => actualizarNotaCuentaLocal(prev, categoria, cuentaId, nota));
        programarGuardado();
    };

    const handleActualizarDetalleCuenta = (categoria, cuentaId, detalle) => {
        setData((prev) => actualizarDetalleCuentaLocal(prev, categoria, cuentaId, detalle));
        programarGuardado();
    };

    const handleActualizarMonto = (categoria, cuentaId, nuevoMonto) => {
        setData((prev) => {
            const actualizado = actualizarMontoLocal(prev, categoria, cuentaId, nuevoMonto);
            return agregarSnapshotHistorial(actualizado, prev);
        });
        programarGuardado();
    };

    const handleTraspasar = (traspaso) => {
        setData((prev) => agregarSnapshotHistorial(traspasarLocal(prev, traspaso), prev, {
            traspaso: { origen: traspaso.origen.id, destino: traspaso.destino.id, monto: traspaso.monto },
        }));
        programarGuardado();
    };

    const handleActualizarNombre = (categoria, cuentaId, nuevoNombre) => {
        setData((prev) => actualizarNombreLocal(prev, categoria, cuentaId, nuevoNombre));
        programarGuardado();
    };

    const handleReordenarFilas = (fromIdx, toIdx) => {
        setData((prev) => {
            let nueva = prev;
            Object.keys(prev.cuentas).forEach((cat) => {
                if ((prev.cuentas[cat] || []).filter(esCuentaActiva).length > Math.max(fromIdx, toIdx)) {
                    nueva = reordenarFilasLocal(nueva, cat, fromIdx, toIdx);
                }
            });
            return nueva;
        });
        programarGuardado();
    };

    const handleCerrarCuenta = async (categoria, cuenta) => {
        if (!cuenta?.id || !puedeCerrarCuenta(cuenta)) return false;

        const tieneHistorial = (dataRef.current?.historial || []).some((h) =>
            (h.incrementos || []).some((inc) => inc?.cuentaId === cuenta.id)
        );
        const sinNombreNiContexto = !String(cuenta.nombre || "").trim()
            && !String(cuenta.nota || "").trim()
            && !String(cuenta.descripcion || "").trim()
            && (cuenta.rendimientoEstimado ?? "") === ""
            && !tieneHistorial;

        if (sinNombreNiContexto) {
            setData((prev) => eliminarCuentaLocal(prev, categoria, cuenta.id));
            programarGuardado();
            return true;
        }

        const nombre = String(cuenta.nombre || "").trim() || "Sin nombre";
        const decision = await Swal.fire({
            icon: "warning",
            title: `¿Cerrar "${nombre}"?`,
            text: "La cuenta pasará a Cuentas cerradas con saldo $0. Su rendimiento e historial del año se conservan y podrás reabrirla cuando quieras.",
            showCancelButton: true,
            confirmButtonText: "Cerrar cuenta",
            cancelButtonText: "Cancelar",
            confirmButtonColor: "#b33a3a",
            cancelButtonColor: "#533b8f",
            focusCancel: true,
        });
        if (!decision.isConfirmed) return false;

        setData((prev) => cerrarCuentaLocal(prev, categoria, cuenta.id));
        programarGuardado();
        return true;
    };

    const handleReabrirCuenta = (categoria, cuenta) => {
        if (!cuenta?.id) return;
        setData((prev) => reabrirCuentaLocal(prev, categoria, cuenta.id));
        programarGuardado();
    };

    const handleEliminarCuentaCerrada = async (categoria, cuenta) => {
        if (!cuenta?.id) return;
        const nombre = String(cuenta.nombre || "").trim() || "Sin nombre";
        const tieneHistorial = (dataRef.current?.historial || []).some((h) =>
            (h.incrementos || []).some((inc) => inc?.cuentaId === cuenta.id)
        );
        const decision = await Swal.fire({
            icon: "warning",
            title: `¿Eliminar definitivamente "${nombre}"?`,
            text: tieneHistorial
                ? "Esta cuenta tiene movimientos en el historial del año; si la eliminas definitivamente, las gráficas mostrarán «Cuenta» en lugar de su nombre."
                : "Esta acción quitará la cuenta de forma permanente.",
            showCancelButton: true,
            confirmButtonText: "Eliminar",
            cancelButtonText: "Cancelar",
            confirmButtonColor: "#b33a3a",
            cancelButtonColor: "#533b8f",
            focusCancel: true,
        });
        if (!decision.isConfirmed) return;

        setData((prev) => eliminarCuentaLocal(prev, categoria, cuenta.id));
        programarGuardado();
    };

    const handleCrearCuenta = (categoria, nombre, monto) => {
        setData((prev) => {
            let nueva = agregarCuentaLocal(prev, categoria, nombre);
            if (monto) {
                const arr = nueva.cuentas[categoria];
                const lastId = arr[arr.length - 1].id;
                nueva = actualizarMontoLocal(nueva, categoria, lastId, monto);
            }
            return agregarSnapshotHistorial(nueva, prev);
        });
        programarGuardado();
    };

    const handleActualizarMeta = (meta) => {
        // Si la meta no cambió no hay nada que registrar ni guardar.
        if (Number(meta || 0) === Number(dataRef.current?.kpis?.metaAnual || 0)) return;
        setData((prev) => actualizarMetaAnualLocal(prev, meta));
        programarGuardado();
    };

    const handleActualizarCapitalInicial = (capitalInicial) => {
        setData((prev) => actualizarCapitalInicialLocal(prev, capitalInicial));
        programarGuardado();
    };

    const handleImportarCuentas = (texto, categoria) => {
        setData((prev) => {
            const importado = importarCuentasDesdeExcel(prev, texto, categoria);
            return agregarSnapshotHistorial(importado, prev);
        });
        programarGuardado();
    };

    const handleImportarHistorial = async (texto, repartirPorAnio) => {
        const lineas = texto.trim().split("\n").filter((l) => l.trim());

        // Los registros del año en pantalla entran al estado local (y se guardan
        // con el debounce habitual, para que la tabla se actualice al instante).
        setData((prev) => importarHistorialDesdeExcel(prev, lineas));
        programarGuardado();

        if (!repartirPorAnio || !usuario?.uid) return;

        /*
         * Los registros de OTROS años se escriben directo en su documento. Antes
         * caían todos en el año seleccionado, lo que inflaba su historial y dejaba
         * "Cantidad Inicial" y ritmo diario sin sentido.
         */
        try {
            setGuardando(true);
            const repartido = await importarHistorialEnVariosAnios(usuario.uid, lineas);
            // Las cachés de los años tocados quedan obsoletas: se invalidan para
            // que al cambiar de año se relean desde Firestore.
            Object.keys(repartido).forEach((anio) => {
                if (Number(anio) === year) return;
                setAhorrosAnio(usuario.uid, Number(anio), null);
                delete marcasRef.current[Number(anio)];
            });
        } catch (error) {
            console.error("Error al repartir el historial por año:", error);
        } finally {
            setGuardando(false);
        }
    };

    /*
     * Conciliación con el año anterior. El documento del año nuevo se crea
     * copiando las cuentas del viejo; si después se sigue editando el viejo, los
     * montos quedan desfasados. Esto solo lee y arma el diff: no escribe nada.
     */
    const handlePrevisualizarConciliacion = async (anioOrigen) => {
        if (!usuario?.uid || !data) return null;
        const dataOrigen = await obtenerAhorrosAnio(usuario.uid, anioOrigen);
        if (!dataOrigen) return null;
        return construirPlanConciliacion(dataOrigen, data);
    };

    const handleAplicarConciliacion = (plan, opciones) => {
        // Se aplica sobre el estado local y se guarda con el debounce habitual,
        // igual que cualquier otra edición de la tabla.
        setData((prev) => aplicarPlanConciliacion(prev, plan, opciones));
        programarGuardado();
    };

    /*
     * Integración con Cuentas. El modal solo propone; esto corre únicamente con
     * las filas que el usuario confirmó, y deja un snapshot como cualquier
     * edición de montos.
     */
    const handleAplicarSaldosCuentas = (cambios) => {
        if (!cambios.length) return;
        setData((prev) => agregarSnapshotHistorial(aplicarSaldosDeCuentas(prev, cambios), prev));
        programarGuardado();
    };

    const handleActualizarNota = (fechaKey, nota) => {
        setData((prev) => actualizarNotaHistorial(prev, fechaKey, nota));
        programarGuardado();
    };

    const handleActualizarIncrementos = (fechaKey, incrementos) => {
        setData((prev) => actualizarIncrementosHistorial(prev, fechaKey, incrementos));
        programarGuardado();
    };

    const handleCorregirLectura = (fechaKey, capital) => {
        setData((prev) => corregirLecturaHistorial(prev, fechaKey, capital));
        programarGuardado();
    };

    const handleExportar = () => {
        if (!data) return;
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `ahorros-${year}.json`;
        a.click();
        URL.revokeObjectURL(url);
    };

    if (cargando) {
        return (
            <Pagina>
                <Cargando><TopoCargando tamano={110} /> Cargando ahorros...</Cargando>
            </Pagina>
        );
    }

    const cuentas = data?.cuentas || {};
    const historial = data?.historial || [];
    const kpis = data?.kpis || {};

    return (
        <Pagina>
            <Header>
                <HeaderTituloWrapper>
                    <FaPiggyBank />
                    <H2 size="22px" color="var(--colorMorado)">
                        Mis Ahorros
                    </H2>
                </HeaderTituloWrapper>

                <ControlesHeader>
                    <SelectorAnio data-tour="ahorros-anios">
                        <BtnFlechaAnio
                            type="button"
                            onClick={() => setYear((y) => y - 1)}
                            aria-label={`Ver ${year - 1}`}
                            title={`Ver ${year - 1}`}
                        >
                            <FaChevronLeft aria-hidden="true" />
                        </BtnFlechaAnio>
                        <AnioSeleccionado $actual={year === anioActual} aria-live="polite">{year}</AnioSeleccionado>
                        {/* Solo hasta el año siguiente: más adelante no hay nada que abrir. */}
                        <BtnFlechaAnio
                            type="button"
                            onClick={() => setYear((y) => y + 1)}
                            disabled={year >= anioActual + 1}
                            aria-label={`Ver ${year + 1}`}
                            title={`Ver ${year + 1}`}
                        >
                            <FaChevronRight aria-hidden="true" />
                        </BtnFlechaAnio>
                    </SelectorAnio>

                    <BotonDatos onClick={() => setIsModalAccionesDatosOpen(true)} />
                    <BtnVistaAnual
                        data-tour="ahorros-vista-anual"
                        type="button"
                        onClick={() => navigate("/ahorros/anual")}
                        aria-label="Ver datos anuales completos"
                        title="Ver datos anuales completos"
                    >
                        <FaChartArea />
                    </BtnVistaAnual>
                </ControlesHeader>
            </Header>

            {!data ? (
                <AnioSinDatos>
                    <Topo estado={year > anioActual ? "durmiendo" : "pensando"} tamano={110} style={{ display: "block", margin: "0 auto 10px" }} />
                    {year > anioActual ? (
                        <>
                            El año de ahorro <strong>{year}</strong> va del 01/ago/{year - 1} al 31/jul/{year}.
                            <br />
                            Se abre solo el 1 de agosto con el cierre de {year - 1}.
                        </>
                    ) : (
                        <>No hay registros de ahorro para <strong>{year}</strong>.</>
                    )}
                </AnioSinDatos>
            ) : (
            <>
            <KpisAnuales
                key={`kpis-${year}`}
                historial={historial}
                kpis={kpis}
                esAnioActivo={year === anioActual}
                onActualizarMeta={handleActualizarMeta}
                onActualizarCapitalInicial={handleActualizarCapitalInicial}
            />

            <TablaCuentas
                key={`tabla-${year}`}
                cuentas={cuentas}
                onAgregarFila={handleAgregarFila}
                onEliminarFila={handleEliminarFila}
                onCerrarCuenta={handleCerrarCuenta}
                onReabrirCuenta={handleReabrirCuenta}
                onEliminarCuentaCerrada={handleEliminarCuentaCerrada}
                onActualizarNota={handleActualizarNotaCuenta}
                onActualizarDetalle={handleActualizarDetalleCuenta}
                historial={historial}
                onActualizarMonto={handleActualizarMonto}
                onActualizarNombre={handleActualizarNombre}
                onReordenarFilas={handleReordenarFilas}
                onCrearCuenta={handleCrearCuenta}
                onTraspasar={handleTraspasar}
            />

            <GraficaHistorial
                historial={historial}
                cuentas={cuentas}
                kpis={data?.kpis || {}}
                onActualizarNota={handleActualizarNota}
                onActualizarIncrementos={handleActualizarIncrementos}
                onCorregirLectura={handleCorregirLectura}
            />
            </>
            )}

            <ModalImportar
                isOpen={modalImportar}
                onClose={() => setModalImportar(false)}
                onImportarCuentas={handleImportarCuentas}
                onImportarHistorial={handleImportarHistorial}
                onPrevisualizarConciliacion={handlePrevisualizarConciliacion}
                onAplicarConciliacion={handleAplicarConciliacion}
                anioSeleccionado={year}
            />

            <ModalSaldosCuentas
                isOpen={modalSaldosCuentas}
                onClose={() => setModalSaldosCuentas(false)}
                data={data}
                cuentasZaldo={cuentasZaldo}
                onAplicar={handleAplicarSaldosCuentas}
            />

            <ModalDatos
                isOpen={isModalAccionesDatosOpen}
                onClose={() => setIsModalAccionesDatosOpen(false)}
                titulo="Datos de ahorros"
                descripcion={`Carga o descarga tus registros de ahorros de ${year}.`}
                cargar={[
                    {
                        id: "saldos-cuentas",
                        titulo: "Traer saldos de mis cuentas",
                        descripcion: year === anioActual
                            ? "Revisa y elige qué saldos actuales de tus cuentas pasan a Ahorros."
                            : `Solo disponible en el año en curso (${anioActual}).`,
                        icono: <FaSyncAlt />,
                        onClick: () => setModalSaldosCuentas(true),
                        deshabilitado: !data || year !== anioActual || cuentasZaldo.length === 0,
                    },
                    {
                        id: "importar-excel",
                        titulo: "Importar cuentas o historial",
                        descripcion: `Copia y pega celdas desde Excel para cargar saldos de ${year}.`,
                        icono: <FaFileImport />,
                        onClick: () => setModalImportar(true),
                        deshabilitado: !data,
                    },
                ]}
                descargar={[
                    {
                        id: "exportar-json",
                        titulo: "Respaldo del año (JSON)",
                        descripcion: `Cuentas, historial y metas de ${year}.`,
                        icono: <FaDownload />,
                        onClick: handleExportar,
                        deshabilitado: !data,
                    },
                ]}
            />

            {guardando && <GuardandoIndicator>Guardando...</GuardandoIndicator>}
        </Pagina>
    );
};
