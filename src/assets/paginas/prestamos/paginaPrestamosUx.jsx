import styled, { keyframes } from "styled-components";
import { useEffect, useState, useMemo, useCallback } from "react";
import {
    FaPlus,
    FaSearch,
    FaHandHoldingUsd,
    FaUsers,
    FaCheckSquare,
    FaTimes,
} from "react-icons/fa";
import { useAppStore } from "../../stores/useAppStore";
import {
    obtenerTodosPrestamos,
    asignarPrestamosEnBloque,
    reconstruirIndiceAsignaciones,
} from "../../funciones/firebase/prestamos";
import { obtenerUsuarios } from "../../funciones/firebase/usuario";
import { SearchableCollaboratorSelect } from "./selectorColaboradores";
import { fnFormatMoney } from "../../funciones/prestamosCalculos";
import { calcularSaldoPrestamo, construirRecordatoriosCobro, obtenerTipoPrestamo } from "../../funciones/prestamosPresentacion";
import { EncabezadoPagina } from "../../componentes/genericos/encabezadoPagina";
import { TarjetaResumen } from "../../componentes/cards/CardResumenCuentaHome";
import { CabeceraLista, CardNotaDeuda } from "./cardNotaDeuda";
import { ModalCrearNotaDeuda } from "./modalCrearNotaDeuda";
import { ModalRegistrarAbono } from "./modalRegistrarAbono";
import { ModalEditarPrestamo } from "./modalEditarPrestamo";
import Swal from "sweetalert2";

const fadeUp = keyframes`
  from { opacity: 0; transform: translateY(14px); }
  to   { opacity: 1; transform: translateY(0); }
`;

const PaginaContenedor = styled.div`
  width: 100%;
  max-width: 1560px;
  margin: 0 auto;
  min-height: 80dvh;
  display: flex;
  flex-direction: column;
  gap: 18px;
  animation: ${fadeUp} 0.35s ease;
  padding-bottom: 32px;
`;

const BtnNuevo = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 38px;
  padding: 0 16px;
  border: none;
  border-radius: 11px;
  background: var(--colorMorado);
  color: #ffffff;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.15s ease;
  flex-shrink: 0;

  &:hover { background: #45307a; }
  &:focus-visible { outline: 2px solid var(--colorMorado); outline-offset: 2px; }

  @media (max-width: 560px) {
    width: 44px;
    padding: 0;
    justify-content: center;

    span { display: none; }
  }
`;

/* ================= RESUMEN ================= */

const Resumen = styled.section`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;

  @media (max-width: 680px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }
`;

/* ================= CONTROLES ================= */

const BarraControles = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
`;

const Segmentos = styled.div`
  display: inline-flex;
  padding: 4px;
  gap: 2px;
  border-radius: 12px;
  background: #efebf8;
  overflow-x: auto;
  max-width: 100%;
`;

const Segmento = styled.button`
  padding: 7px 14px;
  border: none;
  border-radius: 9px;
  background: ${({ $activo }) => ($activo ? "#ffffff" : "transparent")};
  color: ${({ $activo }) => ($activo ? "#2d2450" : "#7a7090")};
  box-shadow: ${({ $activo }) => ($activo ? "0 2px 6px rgba(52, 37, 81, 0.12)" : "none")};
  font-size: 12.5px;
  font-weight: 800;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;

  span {
    margin-left: 4px;
    color: #a198b5;
    font-weight: 700;
  }
`;

const GrupoDerecha = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1 1 260px;
  justify-content: flex-end;
`;

const InputBuscadorWrapper = styled.label`
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 12px;
  background: #ffffff;
  border: 1px solid rgba(83, 59, 143, 0.18);
  border-radius: 12px;
  flex: 1;
  max-width: 340px;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;

  &:focus-within {
    border-color: var(--colorMorado);
    box-shadow: 0 0 0 3px rgba(83, 59, 143, 0.1);
  }

  svg {
    color: #888;
    font-size: 13px;
  }

  input {
    border: none;
    background: transparent;
    font-size: 13px;
    color: #1a1a2e;
    outline: none;
    width: 100%;
  }

  @media (max-width: 560px) {
    max-width: none;
  }
`;

/* ================= LISTA ================= */

const Lista = styled.section`
  border: 1px solid rgba(83, 59, 143, 0.12);
  border-radius: 18px;
  background: #ffffff;
  box-shadow: 0 5px 18px rgba(52, 37, 81, 0.045);
  overflow: hidden;
`;

const EstadoVacio = styled.div`
  padding: 48px 20px;
  text-align: center;
  color: #888;
  background: white;
  border: 1px dashed rgba(83, 59, 143, 0.2);
  border-radius: 18px;

  h3 { margin: 0 0 8px; color: var(--colorMorado); }
  p { margin: 0 0 16px; color: #666; font-size: 13px; }
`;

/* ================= ADMINISTRACIÓN ================= */

const BarraAdmin = styled.div`
  display: grid;
  grid-template-columns: auto minmax(240px, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid rgba(83, 59, 143, 0.16);
  border-radius: 14px;
  background: linear-gradient(110deg, rgba(83, 59, 143, 0.07), rgba(142, 109, 212, 0.04));

  @media (max-width: 1000px) {
    grid-template-columns: 1fr;
  }
`;

const AdminSelection = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--colorMorado);
  font-size: 12px;
  font-weight: 800;
  white-space: nowrap;
`;

const AdminActions = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  justify-content: flex-end;
`;

const BtnAdmin = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 40px;
  padding: 8px 13px;
  border: 1px solid ${({ $primary }) => ($primary ? "var(--colorMorado)" : "rgba(83, 59, 143, 0.2)")};
  border-radius: 10px;
  background: ${({ $primary }) => ($primary ? "var(--colorMorado)" : "#fff")};
  color: ${({ $primary }) => ($primary ? "#fff" : "var(--colorMorado)")};
  font-size: 12px;
  font-weight: 800;
  white-space: nowrap;
  cursor: pointer;
  transition: all .15s ease;

  &:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 5px 14px rgba(83, 59, 143, 0.14); }
  &:disabled { opacity: .45; cursor: not-allowed; }
`;

export const PaginaPrestamosUx = () => {
    const { usuario, setPrestamosCache, invalidarOtraCachePrestamos } = useAppStore();
    const [prestamos, setPrestamos] = useState([]);
    const [cargando, setCargando] = useState(true);

    // Filtros
    const [filtroEstado, setFiltroEstado] = useState("todos");
    const [busqueda, setBusqueda] = useState("");

    // Modales
    const [isModalCrearOpen, setIsModalCrearOpen] = useState(false);
    const [isModalAbonoOpen, setIsModalAbonoOpen] = useState(false);
    const [prestamoParaAbono, setPrestamoParaAbono] = useState(null);
    const [pagoAEditar, setPagoAEditar] = useState(null);
    const [montoAbonoSugerido, setMontoAbonoSugerido] = useState(null);
    const [fechaAbonoSugerida, setFechaAbonoSugerida] = useState(null);
    const [isModalEditarOpen, setIsModalEditarOpen] = useState(false);
    const [prestamoAEditar, setPrestamoAEditar] = useState(null);
    const [seleccionando, setSeleccionando] = useState(false);
    const [seleccionados, setSeleccionados] = useState([]);
    const [colaboradores, setColaboradores] = useState([]);
    const [colaboradoresEnBloque, setColaboradoresEnBloque] = useState([]);
    const [guardandoBloque, setGuardandoBloque] = useState(false);
    const esAdmin = usuario?.admin === true;

    // Las asignaciones hechas antes del índice `asignaciones/{cobradorUid}` no aparecen
    // para el cobrador; se indexan una sola vez por navegador (la operación es idempotente).
    useEffect(() => {
        if (!esAdmin || !usuario?.uid) return;
        const clave = `zaldo_indiceAsignaciones_v1_${usuario.uid}`;
        try {
            if (localStorage.getItem(clave)) return;
        } catch {
            // sin almacenamiento local: se intenta igual
        }
        reconstruirIndiceAsignaciones(usuario.uid)
            .then(() => {
                try { localStorage.setItem(clave, "1"); } catch { /* ignorar */ }
            })
            .catch((e) => console.warn("No se pudo reconstruir el índice de asignaciones:", e));
    }, [esAdmin, usuario?.uid]);

    /* ── Cargar Préstamos ── */
    const cargarPrestamos = useCallback(async (forzarFirebase = false) => {
        if (!usuario?.uid) return;

        const cacheKey = `${usuario.uid}_false`;
        const dataCache = useAppStore.getState().prestamosPorUsuario[cacheKey];
        if (dataCache && !forzarFirebase) {
            setPrestamos(dataCache);
            setCargando(false);
            return;
        }

        setCargando(true);
        try {
            const data = await obtenerTodosPrestamos(usuario.uid, false, usuario);
            setPrestamos(data);
            setPrestamosCache(usuario.uid, false, data);
        } catch (e) {
            console.error("Error al cargar préstamos:", e);
        } finally {
            setCargando(false);
        }
    }, [usuario, setPrestamosCache]);

    useEffect(() => {
        cargarPrestamos();
    }, [cargarPrestamos]);

    // Mantiene sincronizada la caché del store con cada actualización optimista local,
    // para que no quede obsoleta al volver a esta página desde otra ruta.
    const actualizarPrestamos = useCallback((updater) => {
        if (!usuario?.uid) return;
        const actuales = useAppStore.getState().prestamosPorUsuario[`${usuario.uid}_false`] || [];
        const next = updater(actuales);
        setPrestamos(next);
        setPrestamosCache(usuario.uid, false, next);
        invalidarOtraCachePrestamos(usuario.uid, false);
    }, [usuario?.uid, setPrestamosCache, invalidarOtraCachePrestamos]);

    useEffect(() => {
        if (esAdmin) obtenerUsuarios().then(setColaboradores);
    }, [esAdmin]);

    const kpis = useMemo(() => prestamos.reduce((acc, p) => {
        const { cobrado, pendiente, liquidado } = calcularSaldoPrestamo(p);
        acc.totalPrestado += Number(p.montoPrestado || 0);
        acc.totalCobrado += cobrado;
        acc.totalPendiente += pendiente;
        if (liquidado) acc.conteoLiquidados += 1;
        else acc.conteoPendientes += 1;
        return acc;
    }, { totalPrestado: 0, totalCobrado: 0, totalPendiente: 0, conteoPendientes: 0, conteoLiquidados: 0 }), [prestamos]);

    const recordatorios = useMemo(
        () => new Map(construirRecordatoriosCobro(prestamos).map((rec) => [rec.prestamo.id, rec])),
        [prestamos]
    );

    // Lo que toca en los próximos siete días, contando lo vencido.
    const estaSemana = useMemo(() => {
        const proximos = Array.from(recordatorios.values()).filter((rec) => rec.dias <= 7);
        return {
            monto: proximos.reduce((total, rec) => total + rec.montoSugerido, 0),
            vencidos: proximos.filter((rec) => rec.dias < 0).length,
            cuantos: proximos.length,
        };
    }, [recordatorios]);

    /* Primero lo más próximo a cobrar, luego lo que no tiene fecha y al final lo liquidado. */
    const notasFiltradas = useMemo(() => {
        const termino = busqueda.trim().toLowerCase();
        const orden = (p) => recordatorios.get(p.id)?.fecha || (calcularSaldoPrestamo(p).liquidado ? "9999-99-99" : "9999-01-01");

        return prestamos.filter((p) => {
            const { liquidado } = calcularSaldoPrestamo(p);
            if (filtroEstado === "pendientes" && liquidado) return false;
            if (filtroEstado === "liquidados" && !liquidado) return false;
            return !termino || `${p.nombre || ""} ${p.notas || ""}`.toLowerCase().includes(termino);
        }).sort((a, b) => orden(a).localeCompare(orden(b)));
    }, [prestamos, filtroEstado, busqueda, recordatorios]);

    const handleAbrirAbono = (prestamo, montoSug = null, fechaSug = null) => {
        setPrestamoParaAbono(prestamo);
        setPagoAEditar(null);
        setMontoAbonoSugerido(montoSug);
        setFechaAbonoSugerida(fechaSug);
        setIsModalAbonoOpen(true);
    };

    const handleAbonoGuardado = (prestamoId, nuevoPago) => {
        actualizarPrestamos((prev) =>
            prev.map((p) =>
                p.id === prestamoId
                    ? { ...p, pagos: [...(p.pagos || []), nuevoPago] }
                    : p
            )
        );
    };

    const handleNotaActualizada = (notaActualizada) => {
        actualizarPrestamos((prev) => notaActualizada.activo === false
            ? prev.filter((p) => p.id !== notaActualizada.id)
            : prev.map((p) => (p.id === notaActualizada.id ? notaActualizada : p))
        );
    };

    const handleNotaEliminada = (prestamoId) => {
        actualizarPrestamos((prev) => prev.filter((p) => p.id !== prestamoId));
        setSeleccionados((prev) => prev.filter((id) => id !== prestamoId));
    };

    const toggleSeleccion = (prestamoId) => {
        setSeleccionados((prev) => prev.includes(prestamoId)
            ? prev.filter((id) => id !== prestamoId)
            : [...prev, prestamoId]);
    };

    const seleccionarVisibles = () => {
        const idsVisibles = notasFiltradas.map((prestamo) => prestamo.id);
        setSeleccionados((prev) => Array.from(new Set([...prev, ...idsVisibles])));
    };

    const limpiarSeleccion = () => {
        setSeleccionados([]);
        setColaboradoresEnBloque([]);
        setSeleccionando(false);
    };

    const guardarAsignacionEnBloque = async () => {
        if (!esAdmin || seleccionados.length === 0 || colaboradoresEnBloque.length === 0) return;
        setGuardandoBloque(true);
        try {
            // Solo se reasignan los préstamos de la colección propia (no los que llegan del índice de otro dueño)
            const idsPropios = prestamos
                .filter((p) => seleccionados.includes(p.id) && (p.ownerUid || usuario.uid) === usuario.uid)
                .map((p) => p.id);
            await asignarPrestamosEnBloque(usuario.uid, idsPropios, colaboradoresEnBloque);
            actualizarPrestamos((prev) => prev.map((prestamo) => seleccionados.includes(prestamo.id)
                ? { ...prestamo, asignadoA: colaboradoresEnBloque[0], cobradoresAsignados: colaboradoresEnBloque }
                : prestamo));
            Swal.fire({ icon: "success", title: "Asignación actualizada", text: `${seleccionados.length} préstamo(s) configurado(s).`, timer: 1800, showConfirmButton: false });
            limpiarSeleccion();
        } catch (error) {
            console.error("Error al asignar préstamos en bloque:", error);
            Swal.fire("Error", "No se pudo aplicar la asignación masiva.", "error");
        } finally {
            setGuardandoBloque(false);
        }
    };

    // Cobrado contra lo que se debe en total (capital + interés).
    const totalADeber = kpis.totalCobrado + kpis.totalPendiente;
    const porcentajeCobrado = totalADeber > 0 ? (kpis.totalCobrado / totalADeber) * 100 : 0;

    return (
        <PaginaContenedor>
            <EncabezadoPagina titulo="Préstamos">
                <BtnNuevo data-tour="pres-nueva" type="button" onClick={() => setIsModalCrearOpen(true)} title="Nuevo préstamo">
                    <FaPlus aria-hidden="true" /> <span>Nuevo préstamo</span>
                </BtnNuevo>
            </EncabezadoPagina>

            <Resumen data-tour="pres-kpis" aria-label="Resumen de préstamos">
                <TarjetaResumen
                    titulo="Por cobrar"
                    valor={fnFormatMoney(kpis.totalPendiente)}
                    detalle={<strong>{kpis.conteoPendientes === 1 ? "1 activo" : `${kpis.conteoPendientes} activos`}</strong>}
                />
                <TarjetaResumen
                    titulo="Esta semana"
                    valor={fnFormatMoney(estaSemana.monto)}
                    detalle={estaSemana.vencidos > 0
                        ? <strong style={{ color: "var(--colorRojo)" }}>{estaSemana.vencidos === 1 ? "1 vencido" : `${estaSemana.vencidos} vencidos`}</strong>
                        : <strong>{estaSemana.cuantos === 1 ? "1 cobro" : `${estaSemana.cuantos} cobros`}</strong>}
                />
                <TarjetaResumen
                    titulo="Cobrado"
                    valor={fnFormatMoney(kpis.totalCobrado)}
                    detalle={<strong style={{ color: "var(--colorVerde)" }}>{Math.round(porcentajeCobrado)}% del total</strong>}
                />
                <TarjetaResumen
                    titulo="Prestado"
                    valor={fnFormatMoney(kpis.totalPrestado)}
                    detalle={<strong>{prestamos.length === 1 ? "1 préstamo" : `${prestamos.length} préstamos`}</strong>}
                />
            </Resumen>

            <BarraControles data-tour="pres-filtros">
                <Segmentos role="tablist" aria-label="Filtrar préstamos">
                    {[
                        { id: "todos", texto: "Todos", cuenta: prestamos.length },
                        { id: "pendientes", texto: "Pendientes", cuenta: kpis.conteoPendientes },
                        { id: "liquidados", texto: "Liquidados", cuenta: kpis.conteoLiquidados },
                    ].map((filtro) => (
                        <Segmento
                            key={filtro.id}
                            type="button"
                            role="tab"
                            aria-selected={filtroEstado === filtro.id}
                            $activo={filtroEstado === filtro.id}
                            onClick={() => setFiltroEstado(filtro.id)}
                        >
                            {filtro.texto}<span>{filtro.cuenta}</span>
                        </Segmento>
                    ))}
                </Segmentos>

                <GrupoDerecha>
                    <InputBuscadorWrapper>
                        <FaSearch aria-hidden="true" />
                        <input
                            type="search"
                            placeholder="Buscar por nombre o notas..."
                            aria-label="Buscar préstamos"
                            value={busqueda}
                            onChange={(e) => setBusqueda(e.target.value)}
                        />
                    </InputBuscadorWrapper>
                    {esAdmin && prestamos.length > 0 && (
                        <BtnAdmin type="button" onClick={() => (seleccionando ? limpiarSeleccion() : setSeleccionando(true))} aria-pressed={seleccionando} title="Elegir varios préstamos para asignarlos">
                            {seleccionando ? <FaTimes aria-hidden="true" /> : <FaCheckSquare aria-hidden="true" />} {seleccionando ? "Cancelar" : "Seleccionar"}
                        </BtnAdmin>
                    )}
                </GrupoDerecha>
            </BarraControles>

            {esAdmin && seleccionando && (
                <BarraAdmin>
                    <AdminSelection>
                        <FaUsers aria-hidden="true" />
                        {seleccionados.length === 1 ? "1 seleccionado" : `${seleccionados.length} seleccionados`}
                    </AdminSelection>
                    <SearchableCollaboratorSelect
                        usuarios={colaboradores}
                        value={colaboradoresEnBloque}
                        multiple
                        placeholder="Asignar colaboradores a la selección..."
                        onChange={setColaboradoresEnBloque}
                    />
                    <AdminActions>
                        <BtnAdmin type="button" onClick={seleccionarVisibles} disabled={notasFiltradas.length === 0}>
                            Todos los visibles
                        </BtnAdmin>
                        <BtnAdmin type="button" $primary onClick={guardarAsignacionEnBloque} disabled={guardandoBloque || !seleccionados.length || !colaboradoresEnBloque.length}>
                            {guardandoBloque ? "Guardando..." : "Aplicar"}
                        </BtnAdmin>
                    </AdminActions>
                </BarraAdmin>
            )}

            {cargando ? (
                <div style={{ textAlign: "center", padding: "60px 0", color: "#888" }}>
                    Cargando préstamos...
                </div>
            ) : notasFiltradas.length === 0 && prestamos.length > 0 ? (
                <EstadoVacio>
                    <FaSearch style={{ fontSize: 32, color: "var(--colorMorado)", opacity: 0.5, marginBottom: 12 }} />
                    <h3>Sin coincidencias</h3>
                    <p>Ningún préstamo coincide con la búsqueda o el filtro actual.</p>
                    <BtnNuevo type="button" onClick={() => { setBusqueda(""); setFiltroEstado("todos"); }} style={{ display: "inline-flex", width: "auto", padding: "0 18px" }}>
                        Limpiar filtros
                    </BtnNuevo>
                </EstadoVacio>
            ) : notasFiltradas.length === 0 ? (
                <EstadoVacio>
                    <FaHandHoldingUsd style={{ fontSize: 40, color: "var(--colorMorado)", opacity: 0.5, marginBottom: 12 }} />
                    <h3>Aún no hay préstamos</h3>
                    <p>Registra uno con solo el nombre y el monto prestado.</p>
                    <BtnNuevo type="button" onClick={() => setIsModalCrearOpen(true)} style={{ display: "inline-flex", width: "auto", padding: "0 18px" }}>
                        <FaPlus aria-hidden="true" /> Registrar el primero
                    </BtnNuevo>
                </EstadoVacio>
            ) : (
                <Lista data-tour="pres-tabla" aria-label="Préstamos">
                    <CabeceraLista aria-hidden="true">
                        <span>Quién</span><span>Toca cobrar</span><span>Avance</span><span>Falta</span><span />
                    </CabeceraLista>
                    {notasFiltradas.map((prestamo) => (
                        <CardNotaDeuda
                            key={prestamo.id}
                            prestamo={prestamo}
                            uid={prestamo.ownerUid || usuario?.uid}
                            modoLista
                            tipoLabel={obtenerTipoPrestamo(prestamo)}
                            recordatorio={recordatorios.get(prestamo.id)}
                            onAbrirAbono={(p, rec) => handleAbrirAbono(p, rec?.montoSugerido, rec?.fecha)}
                            onEditarNota={(p) => {
                                setPrestamoAEditar(p);
                                setIsModalEditarOpen(true);
                            }}
                            onNotaActualizada={handleNotaActualizada}
                            onNotaEliminada={handleNotaEliminada}
                            onEditarAbono={(p, pago) => {
                                setPrestamoParaAbono(p);
                                setPagoAEditar(pago);
                                setIsModalAbonoOpen(true);
                            }}
                            esAdmin={esAdmin}
                            seleccionado={seleccionados.includes(prestamo.id)}
                            onToggleSeleccion={seleccionando ? () => toggleSeleccion(prestamo.id) : undefined}
                        />
                    ))}
                </Lista>
            )}

            {/* ── MODALES ── */}
            <ModalCrearNotaDeuda
                isOpen={isModalCrearOpen}
                onClose={() => setIsModalCrearOpen(false)}
                uid={usuario?.uid}
                onNotaCreada={(nueva) => actualizarPrestamos((prev) => [nueva, ...prev])}
            />

            <ModalRegistrarAbono
                isOpen={isModalAbonoOpen}
                onClose={() => {
                    setIsModalAbonoOpen(false);
                    setPagoAEditar(null);
                }}
                prestamo={prestamoParaAbono}
                montoSugerido={montoAbonoSugerido}
                fechaSugerida={fechaAbonoSugerida}
                uid={prestamoParaAbono?.ownerUid || usuario?.uid}
                onAbonoRegistrado={handleAbonoGuardado}
                pagoAEditar={pagoAEditar}
                onAbonoEditado={handleNotaActualizada}
            />

            <ModalEditarPrestamo
                isOpen={isModalEditarOpen}
                onClose={() => setIsModalEditarOpen(false)}
                prestamo={prestamoAEditar}
                uid={prestamoAEditar?.ownerUid || usuario?.uid}
                onPrestamoActualizado={handleNotaActualizada}
                esAdmin={esAdmin}
            />
        </PaginaContenedor>
    );
};
