import { useEffect, useMemo, useState } from "react";
import {
  FaBalanceScale,
  FaCalendarCheck,
  FaChevronLeft,
  FaChevronRight,
  FaCog,
  FaHome,
  FaListUl,
  FaPlus,
} from "react-icons/fa";
import Swal from "sweetalert2";
import { avisarError } from "../../funciones/utils/avisos";
import { useAppStore } from "../../stores/useAppStore";
import { useCampos } from "../../stores/useCampos";
import { TopoCargando } from "../../componentes/topo/TopoCargando";
import { EncabezadoPagina } from "../../componentes/genericos/encabezadoPagina";
import { useEsMovil } from "../../componentes/genericos/useEsMovil";
import { centrarPestana } from "../../funciones/utils/desplazar";
import { fechaCortaLegible } from "../../funciones/utils/fechas";
import { useFormatoMoneda } from "../../funciones/utils/moneda";
import {
  TIPOS_MOVIMIENTO_PAREJA,
  calcularConciliacionPareja,
  calcularResumenCuentasPareja,
  construirResumenCorte,
  detectarReembolsoPorReasignar,
  desplazarPeriodoPareja,
  extraerPeriodoDeFechaISO,
  formatearPeriodoLegible,
  obtenerPeriodoActualPareja,
} from "../../funciones/parejaCalculos";
import {
  asegurarCodigoParejaIndexado,
  crearCortePareja,
  editarMovimientoPareja,
  eliminarCuentaPareja,
  eliminarEspacioPareja,
  eliminarMovimientoPareja,
  escucharCortesPareja,
  escucharCuentasPareja,
  escucharMovimientosPareja,
} from "../../funciones/firebase/pareja";
import { revertirDevengoCorte } from "../../funciones/devengarPareja";
import { VistaEnlacePareja } from "./VistaEnlacePareja";
import { AvisosPareja } from "./secciones/AvisosPareja";
import { ResumenPareja } from "./secciones/ResumenPareja";
import { MovimientosPareja } from "./secciones/MovimientosPareja";
import { ConciliacionPareja } from "./secciones/ConciliacionPareja";
import { CortesPareja } from "./secciones/CortesPareja";
import { AjustesPareja } from "./secciones/AjustesPareja";
import { ModalGastoPareja } from "./modales/ModalGastoPareja";
import { ModalAporteFondo } from "./modales/ModalAporteFondo";
import { ModalAportesMes } from "./modales/ModalAportesMes";
import { ModalDevengarCorte } from "./modales/ModalDevengarCorte";
import { ModalCuentaPareja } from "./modales/ModalCuentaPareja";
import { ModalAjustarSaldoPareja } from "./modales/ModalAjustarSaldoPareja";
import { ModalTraspasoPareja } from "./modales/ModalTraspasoPareja";
import {
  AccionesPareja,
  Aviso,
  BarraTabs,
  BtnPrimario,
  BtnSecundario,
  ControlPeriodo,
  ListaAvisos,
  PaginaContenedor,
  TabBtn,
} from "./estilos";

const TABS = {
  RESUMEN: "resumen",
  MOVIMIENTOS: "movimientos",
  CONCILIACION: "conciliacion",
  CORTES: "cortes",
  CONFIG: "config",
};

const PESTANAS = [
  { id: TABS.RESUMEN, nombre: "Resumen", icono: <FaHome aria-hidden="true" /> },
  { id: TABS.MOVIMIENTOS, nombre: "Movimientos", icono: <FaListUl aria-hidden="true" /> },
  { id: TABS.CONCILIACION, nombre: "Conciliación", icono: <FaBalanceScale aria-hidden="true" /> },
  { id: TABS.CORTES, nombre: "Cortes", icono: <FaCalendarCheck aria-hidden="true" /> },
  { id: TABS.CONFIG, nombre: "Ajustes", icono: <FaCog aria-hidden="true" /> },
];

const escaparHtml = (texto) => String(texto ?? "").replace(/[&<>"']/g, (caracter) => `&#${caracter.charCodeAt(0)};`);

export const PaginaParejaUx = () => {
  const {
    usuario, cuentas, parejaActiva: pareja, invitacionesPareja: invitaciones, parejaCargada, parejaConError, setParejaActiva,
  } = useCampos(
    useAppStore,
    "usuario", "cuentas", "parejaActiva", "invitacionesPareja", "parejaCargada", "parejaConError", "setParejaActiva",
  );
  const parejaId = pareja?.id || null;
  const formatoMoneda = useFormatoMoneda();
  const esMovil = useEsMovil();

  const [movimientos, setMovimientos] = useState([]);
  const [cortes, setCortes] = useState([]);
  const [cuentasPareja, setCuentasPareja] = useState([]);
  const [errorDatos, setErrorDatos] = useState(false);

  const [periodo, setPeriodo] = useState(obtenerPeriodoActualPareja());
  const [tab, setTab] = useState(TABS.RESUMEN);
  // Modales existentes
  const [modalGastoAbierto, setModalGastoAbierto] = useState(false);
  const [gastoEditar, setGastoEditar] = useState(null);
  const [cuentaParejaGastoInicial, setCuentaParejaGastoInicial] = useState("");
  const [modalAporteAbierto, setModalAporteAbierto] = useState(false);
  const [movimientoFondoEditar, setMovimientoFondoEditar] = useState(null);
  const [modalAportesMesAbierto, setModalAportesMesAbierto] = useState(false);
  const [modoAporte, setModoAporte] = useState(TIPOS_MOVIMIENTO_PAREJA.APORTE);
  const [miembroAporteInicial, setMiembroAporteInicial] = useState("");
  const [montoAporteInicial, setMontoAporteInicial] = useState("");
  const [notaAporteInicial, setNotaAporteInicial] = useState("");
  const [liquidacionSugeridaModal, setLiquidacionSugeridaModal] = useState(null);
  const [corteParaDevengar, setCorteParaDevengar] = useState(null);
  const [procesandoCorte, setProcesandoCorte] = useState(false);
  const [fechaHastaPrecorte, setFechaHastaPrecorte] = useState("");
  const [etiquetaPrecorte, setEtiquetaPrecorte] = useState("");

  // Modales nuevos de cuentas compartidas
  const [modalCuentaAbierto, setModalCuentaAbierto] = useState(false);
  const [cuentaEditar, setCuentaEditar] = useState(null);
  const [cuentaParaAjustar, setCuentaParaAjustar] = useState(null);
  const [modalTraspasoAbierto, setModalTraspasoAbierto] = useState(false);
  const [cuentaTraspasoInicialId, setCuentaTraspasoInicialId] = useState("");

  useEffect(() => {
    if (!parejaConError) return;
    Swal.fire({
      icon: "error",
      title: "No se pudo cargar",
      text: "Verifica tu conexión o los permisos de Firestore para el módulo de pareja.",
    });
  }, [parejaConError]);

  // Listeners en tiempo real mientras exista un espacio enlazado
  useEffect(() => {
    if (!parejaId) return undefined;
    const alFallar = () => setErrorDatos(true);
    const unsubMovs = escucharMovimientosPareja(parejaId, setMovimientos, alFallar);
    const unsubCortes = escucharCortesPareja(parejaId, setCortes, alFallar);
    const unsubCuentas = escucharCuentasPareja(parejaId, setCuentasPareja, alFallar);
    return () => {
      unsubMovs();
      unsubCortes();
      unsubCuentas();
      setMovimientos([]);
      setCortes([]);
      setCuentasPareja([]);
      setErrorDatos(false);
    };
  }, [parejaId]);

  useEffect(() => {
    if (!pareja?.id || (pareja.miembros?.length || 0) >= 2) return;
    asegurarCodigoParejaIndexado(pareja, usuario?.uid);
  }, [pareja, usuario?.uid]);

  const conciliacion = useMemo(() => (
    pareja ? calcularConciliacionPareja({ pareja, movimientos, periodo, saldosAlDia: true }) : null
  ), [pareja, movimientos, periodo]);

  const reembolsoPorReasignar = useMemo(
    () => detectarReembolsoPorReasignar({ conciliacion, movimientos }),
    [conciliacion, movimientos],
  );

  const resumenCuentas = useMemo(() => (
    conciliacion
      ? calcularResumenCuentasPareja({
        cuentas: cuentasPareja,
        saldoFondoTeorico: conciliacion.fondo.saldoTotal,
      })
      : null
  ), [cuentasPareja, conciliacion]);

  const previewCorte = useMemo(() => (
    pareja
      ? construirResumenCorte({ pareja, movimientos, periodo, creadoPorUid: usuario?.uid })
      : null
  ), [pareja, movimientos, periodo, usuario?.uid]);

  const esModoPrecorte = Boolean(fechaHastaPrecorte || etiquetaPrecorte.trim());

  const previewCorteActivo = useMemo(() => (
    pareja
      ? construirResumenCorte({
        pareja,
        movimientos,
        periodo,
        creadoPorUid: usuario?.uid,
        fechaHastaISO: fechaHastaPrecorte || null,
        etiquetaPersonalizada: etiquetaPrecorte,
        esPrecorte: esModoPrecorte,
      })
      : null
  ), [pareja, movimientos, periodo, usuario?.uid, fechaHastaPrecorte, etiquetaPrecorte, esModoPrecorte]);

  const movimientosDelPeriodoTodos = useMemo(() => (
    movimientos.filter((m) => (m.periodo || extraerPeriodoDeFechaISO(m.fechaISO)) === periodo)
  ), [movimientos, periodo]);

  const cortesPendientesMios = useMemo(() => (
    cortes.filter((c) => c?.devengos?.[usuario?.uid]?.estado === "pendiente")
  ), [cortes, usuario?.uid]);

  const miPerfilPareja = pareja?.perfiles?.[usuario?.uid] || {};
  const miembros = useMemo(() => conciliacion?.miembros || [], [conciliacion]);
  const nombresPorUid = useMemo(
    () => Object.fromEntries(miembros.map((m) => [m.uid, m.nombre])),
    [miembros],
  );

  const copiarCodigo = async () => {
    if (!pareja?.codigoInvitacion) return;
    try {
      await navigator.clipboard.writeText(pareja.codigoInvitacion);
      Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: `Código ${pareja.codigoInvitacion} copiado`,
        showConfirmButton: false,
        timer: 1800,
      });
    } catch {
      Swal.fire({ icon: "info", title: "Código de invitación", text: pareja.codigoInvitacion });
    }
  };

  const handleEliminarCuentaPareja = async (cuenta) => {
    const { isConfirmed } = await Swal.fire({
      icon: "warning",
      titleText: `¿Eliminar cuenta "${cuenta.nombre}"?`,
      text: "Los movimientos históricos ya registrados se conservarán, pero esta cuenta dejará de aparecer en el saldo compartido.",
      showCancelButton: true,
      confirmButtonText: "Sí, eliminar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#db2b39",
    });
    if (!isConfirmed) return;
    try {
      await eliminarCuentaPareja(parejaId, cuenta.id);
    } catch (error) {
      avisarError("No se pudo eliminar la cuenta. Intenta de nuevo.", error);
    }
  };

  const handleEliminarMovimiento = async (mov) => {
    if (mov.corteId) {
      Swal.fire({
        icon: "info",
        title: "Movimiento ya en corte",
        text: "Este gasto ya forma parte de un corte mensual cerrado y no puede eliminarse.",
      });
      return;
    }
    const detalleZaldo = mov.registradoDesdeZaldo && mov.cuentaPersonalNombre
      ? ` (esto solo lo quita de Pareja; tu movimiento en ${mov.cuentaPersonalNombre} se conserva)`
      : "";
    const detalleCuentaPareja = mov.cuentaParejaNombre || mov.cuentaOrigenParejaNombre
      ? " También se revertirá el saldo de la cuenta compartida."
      : "";
    const { isConfirmed } = await Swal.fire({
      icon: "warning",
      title: "¿Eliminar este registro?",
      text: `${mov.nota || mov.tipo} por ${formatoMoneda(mov.monto)}${detalleCuentaPareja}${detalleZaldo}`,
      showCancelButton: true,
      confirmButtonText: "Sí, eliminar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#db2b39",
    });
    if (!isConfirmed) return;
    try {
      await eliminarMovimientoPareja(parejaId, mov.id);
    } catch (error) {
      avisarError("No se pudo eliminar el registro. Intenta de nuevo.", error);
    }
  };

  const abrirGasto = ({ gasto = null, cuentaId = "" } = {}) => {
    setGastoEditar(gasto);
    setCuentaParejaGastoInicial(cuentaId);
    setModalGastoAbierto(true);
  };

  const abrirAporte = (uid = "") => {
    setMovimientoFondoEditar(null);
    setModoAporte(TIPOS_MOVIMIENTO_PAREJA.APORTE);
    setMiembroAporteInicial(uid);
    setMontoAporteInicial("");
    setLiquidacionSugeridaModal(null);
    setModalAporteAbierto(true);
  };

  const editarMovimiento = (mov) => {
    if (!mov.tipo || mov.tipo === TIPOS_MOVIMIENTO_PAREJA.GASTO) {
      abrirGasto({ gasto: mov });
      return;
    }
    setMovimientoFondoEditar(mov);
    setLiquidacionSugeridaModal(null);
    setModalAporteAbierto(true);
  };

  const abrirLiquidacion = () => {
    setMovimientoFondoEditar(null);
    setModoAporte(TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION);
    setMiembroAporteInicial("");
    setMontoAporteInicial("");
    setLiquidacionSugeridaModal(conciliacion.transferenciaDirecta);
    setModalAporteAbierto(true);
  };

  const abrirReembolso = (uidObjetivo = "", montoObjetivo = "", notaObjetivo = "") => {
    const listaPendientes = conciliacion?.reembolsosPendientesFondo || [];
    const propio = listaPendientes.find((item) => item.uid === usuario?.uid);
    const elegido = uidObjetivo
      ? { uid: uidObjetivo, monto: montoObjetivo }
      : (propio || listaPendientes[0] || { uid: usuario?.uid || "", monto: "" });

    setMovimientoFondoEditar(null);
    setModoAporte(TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO);
    setMiembroAporteInicial(elegido.uid || "");
    setMontoAporteInicial(elegido.monto ? String(elegido.monto) : "");
    setNotaAporteInicial(notaObjetivo || "");
    setLiquidacionSugeridaModal(null);
    setModalAporteAbierto(true);
  };

  const handleReasignarReembolso = async () => {
    const { movimiento, deUid, paraUid, monto } = reembolsoPorReasignar;
    const { isConfirmed } = await Swal.fire({
      icon: "question",
      titleText: `¿Pasar el reembolso a ${nombresPorUid[paraUid]}?`,
      text: `${formatoMoneda(monto)} del ${fechaCortaLegible(movimiento.fechaISO)}. Los saldos de las cuentas no cambian.`,
      showCancelButton: true,
      confirmButtonText: "Sí, pasarlo",
      cancelButtonText: "Cancelar",
    });
    if (!isConfirmed) return;
    try {
      await editarMovimientoPareja(parejaId, movimiento.id, { miembroUid: paraUid, recibidoPorUid: deUid });
    } catch (error) {
      avisarError("No se pudo cambiar el reembolso. Intenta de nuevo.", error);
    }
  };

  const handleHacerCorte = async ({ forzarPrecorte = false } = {}) => {
    const esPrecorteFinal = Boolean(forzarPrecorte || esModoPrecorte);
    const resumenBase = esPrecorteFinal
      ? construirResumenCorte({
        pareja,
        movimientos,
        periodo,
        creadoPorUid: usuario?.uid,
        fechaHastaISO: fechaHastaPrecorte || null,
        etiquetaPersonalizada: etiquetaPrecorte,
        esPrecorte: true,
      })
      : previewCorte;

    if (!resumenBase) {
      Swal.fire({
        icon: "info",
        title: "Sin gastos pendientes",
        text: fechaHastaPrecorte
          ? `No hay gastos sin cortar hasta ${fechaCortaLegible(fechaHastaPrecorte)}.`
          : `No hay gastos sin cortar en ${formatearPeriodoLegible(periodo)}.`,
      });
      return;
    }

    const resumenLineas = miembros
      .map((m) => `<li><strong>${escaparHtml(m.nombre)}:</strong> ${formatoMoneda(resumenBase.totalPorMiembro[m.uid] || 0)}</li>`)
      .join("");

    const reembolsosHtml = (resumenBase.reembolsosSugeridos || []).length > 0
      ? `<p style="font-size:12.5px;color:#0f766e;margin-top:8px;"><strong>Por retirar del fondo (gastos con tarjeta):</strong><br/>${
        resumenBase.reembolsosSugeridos
          .map((item) => `${escaparHtml(item.nombre.split(" ")[0])}: <strong>${formatoMoneda(item.monto)}</strong>`)
          .join(" · ")
      }</p>`
      : "";

    const { isConfirmed } = await Swal.fire({
      icon: "question",
      titleText: esPrecorteFinal
        ? `¿Guardar ${resumenBase.etiqueta}?`
        : `¿Hacer corte de ${resumenBase.etiqueta}?`,
      html: `
        <p style="font-size:13px;color:#444;">
          Se cerrarán <strong>${resumenBase.cantidadGastos} gastos</strong> por un total de
          <strong>${formatoMoneda(resumenBase.totalGastos)}</strong>:
        </p>
        <ul style="text-align:left;font-size:13px;margin:10px auto;max-width:260px;">${resumenLineas}</ul>
        ${reembolsosHtml}
        <p style="font-size:12px;color:#666;">
          ${esPrecorteFinal
            ? "Los gastos nuevos que registres después en este mes quedarán listos para el siguiente precorte o el corte final."
            : "Después cada persona podrá devengar su parte en su tarjeta o cuenta personal de Zaldo."}
        </p>
      `,
      showCancelButton: true,
      confirmButtonText: esPrecorteFinal ? "Guardar precorte" : "Cerrar corte",
      cancelButtonText: "Cancelar",
    });

    if (!isConfirmed) return;

    setProcesandoCorte(true);
    try {
      const nuevoCorte = await crearCortePareja(parejaId, resumenBase);
      setFechaHastaPrecorte("");
      setEtiquetaPrecorte("");
      setTab(TABS.CORTES);

      if ((nuevoCorte.totalPorMiembro?.[usuario?.uid] || 0) > 0) {
        setCorteParaDevengar(nuevoCorte);
      } else {
        Swal.fire({
          icon: "success",
          title: esPrecorteFinal ? "Precorte guardado" : "Corte cerrado",
          text: `${nuevoCorte.etiqueta} se guardó correctamente.`,
        });
      }
    } catch (error) {
      console.error("Error al crear corte:", error);
      Swal.fire({ icon: "error", title: "Error", text: "No se pudo cerrar el corte." });
    } finally {
      setProcesandoCorte(false);
    }
  };

  const handleRevertirDevengo = async (corte) => {
    const { isConfirmed } = await Swal.fire({
      icon: "warning",
      title: "¿Revertir tu devengo?",
      text: "Se borrarán los movimientos que generó este corte en tu Zaldo y se restaurará el saldo de tu tarjeta si había sido descontado.",
      showCancelButton: true,
      confirmButtonText: "Sí, revertir",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#db2b39",
    });
    if (!isConfirmed) return;

    try {
      const { noEncontrados } = await revertirDevengoCorte({ parejaId, corte, uid: usuario.uid });
      if (noEncontrados > 0) {
        Swal.fire({
          icon: "warning",
          title: "Revisa tus movimientos",
          text: `El corte volvió a pendiente, pero ${noEncontrados === 1 ? "1 movimiento ya no estaba" : `${noEncontrados} movimientos ya no estaban`} donde se registró. Si le cambiaste la fecha, bórralo a mano antes de volver a devengar.`,
        });
        return;
      }
      Swal.fire({
        icon: "success",
        title: "Devengo revertido",
        text: "Ahora puedes volver a devengarlo en otra tarjeta si lo necesitas.",
        timer: 2200,
        showConfirmButton: false,
      });
    } catch (error) {
      avisarError("No se pudo revertir completo. El corte sigue devengado; intenta de nuevo para terminar.", error);
    }
  };

  const handleEliminarEspacio = async () => {
    const { isConfirmed } = await Swal.fire({
      icon: "warning",
      title: "¿Eliminar espacio en pareja?",
      text: "Se borrarán todas las cuentas compartidas, registros del fondo y el historial de cortes. Los gastos ya devengados en tus tarjetas personales se conservan.",
      showCancelButton: true,
      confirmButtonText: "Sí, eliminar espacio",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#db2b39",
    });
    if (!isConfirmed) return;
    try {
      await eliminarEspacioPareja(parejaId);
      setParejaActiva(null);
    } catch (error) {
      avisarError("No se pudo eliminar todo el espacio. Intenta de nuevo.", error);
    }
  };

  if (!parejaCargada && !pareja) {
    return (
      <PaginaContenedor>
        <TopoCargando mensaje="Cargando gastos en pareja..." />
      </PaginaContenedor>
    );
  }

  if (!pareja) {
    return (
      <PaginaContenedor>
        <VistaEnlacePareja
          usuario={usuario}
          invitaciones={invitaciones}
          onParejaLista={setParejaActiva}
        />
      </PaginaContenedor>
    );
  }

  const controlPeriodo = (
    <ControlPeriodo data-tour="pareja-periodo">
      <button type="button" aria-label="Mes anterior" onClick={() => setPeriodo((p) => desplazarPeriodoPareja(p, -1))}>
        <FaChevronLeft />
      </button>
      <span aria-live="polite">{formatearPeriodoLegible(periodo)}</span>
      <button type="button" aria-label="Mes siguiente" onClick={() => setPeriodo((p) => desplazarPeriodoPareja(p, 1))}>
        <FaChevronRight />
      </button>
    </ControlPeriodo>
  );
  const comunes = { miembros, nombresPorUid, miUid: usuario?.uid };

  return (
    <PaginaContenedor>
      <EncabezadoPagina titulo="Pareja" junto={esMovil ? controlPeriodo : null} data-tour="pareja-header">
        {!esMovil && controlPeriodo}
        <AccionesPareja>
          {conciliacion.usaFondoCompartido && (
            <BtnSecundario type="button" title="Retirar o reembolsar del fondo" onClick={() => abrirReembolso()}>Retirar</BtnSecundario>
          )}
          <BtnSecundario type="button" data-tour="pareja-btn-aporte" onClick={() => abrirAporte()}>Subir dinero</BtnSecundario>
          <BtnPrimario type="button" data-tour="pareja-btn-gasto" onClick={() => abrirGasto()}>
            <FaPlus aria-hidden="true" /> Gasto
          </BtnPrimario>
        </AccionesPareja>
      </EncabezadoPagina>

      <BarraTabs data-tour="pareja-tabs" aria-label="Vistas de pareja">
        {PESTANAS.map(({ id, nombre, icono }) => (
          <TabBtn
            key={id}
            type="button"
            $activo={tab === id}
            aria-current={tab === id ? "page" : undefined}
            onClick={(evento) => {
              setTab(id);
              centrarPestana(evento.currentTarget);
            }}
          >
            {icono} {nombre}
            {id === TABS.CORTES && cortesPendientesMios.length > 0 && <b>{cortesPendientesMios.length}</b>}
          </TabBtn>
        ))}
      </BarraTabs>

      {errorDatos && (
        <ListaAvisos role="alert">
          <Aviso>
            <div>
              <strong>No se pudieron cargar todos los datos</strong>
              <small>Lo que ves puede estar incompleto. Revisa tu conexión y recarga la página.</small>
            </div>
          </Aviso>
        </ListaAvisos>
      )}

      <AvisosPareja
        pareja={pareja}
        conciliacion={conciliacion}
        cortesPendientes={cortesPendientesMios}
        miUid={usuario?.uid}
        conSaldos={tab === TABS.RESUMEN || tab === TABS.CONCILIACION}
        onCopiarCodigo={copiarCodigo}
        onDevengar={setCorteParaDevengar}
        reembolsoPorReasignar={reembolsoPorReasignar}
        onReembolsar={() => abrirReembolso()}
        onReasignar={handleReasignarReembolso}
        onSaldar={abrirLiquidacion}
        onAportar={abrirAporte}
      />

      {tab === TABS.RESUMEN && (
        <ResumenPareja
          {...comunes}
          conciliacion={conciliacion}
          resumenCuentas={resumenCuentas}
          previewCorte={previewCorte}
          cuentasPareja={cuentasPareja}
          movimientos={movimientosDelPeriodoTodos}
          accionesCuentas={{
            onNuevaCuenta: () => {
              setCuentaEditar(null);
              setModalCuentaAbierto(true);
            },
            onAbrirTraspaso: (origenId) => {
              setCuentaTraspasoInicialId(origenId || "");
              setModalTraspasoAbierto(true);
            },
            onAjustarSaldo: setCuentaParaAjustar,
            onGastoDesdeCuenta: (cuenta) => abrirGasto({ cuentaId: cuenta.id }),
            onEditarCuenta: (cuenta) => {
              setCuentaEditar(cuenta);
              setModalCuentaAbierto(true);
            },
            onEliminarCuenta: handleEliminarCuentaPareja,
          }}
          onVerAportes={() => setModalAportesMesAbierto(true)}
          onVerMovimientos={() => setTab(TABS.MOVIMIENTOS)}
          onVerCortes={() => setTab(TABS.CORTES)}
          onVerConciliacion={() => setTab(TABS.CONCILIACION)}
          onEditarMovimiento={editarMovimiento}
          onEliminarMovimiento={handleEliminarMovimiento}
        />
      )}

      {tab === TABS.MOVIMIENTOS && (
        <MovimientosPareja
          {...comunes}
          movimientos={movimientosDelPeriodoTodos}
          gastosPorCortar={previewCorte?.cantidadGastos || 0}
          procesandoCorte={procesandoCorte}
          onHacerCorte={() => handleHacerCorte()}
          onNuevoGasto={() => abrirGasto()}
          onNuevoAporte={() => abrirAporte()}
          onEditar={editarMovimiento}
          onEliminar={handleEliminarMovimiento}
        />
      )}

      {tab === TABS.CONCILIACION && (
        <ConciliacionPareja
          conciliacion={conciliacion}
          resumenCuentas={resumenCuentas}
          miembros={miembros}
          miUid={usuario?.uid}
          onReembolsar={abrirReembolso}
        />
      )}

      {tab === TABS.CORTES && (
        <CortesPareja
          periodo={periodo}
          cortes={cortes}
          conciliacion={conciliacion}
          miembros={miembros}
          miUid={usuario?.uid}
          hayGastosPorCortar={Boolean(previewCorte)}
          vistaPrevia={previewCorteActivo}
          esPrecorte={esModoPrecorte}
          fechaHasta={fechaHastaPrecorte}
          onFechaHasta={setFechaHastaPrecorte}
          etiqueta={etiquetaPrecorte}
          onEtiqueta={setEtiquetaPrecorte}
          procesando={procesandoCorte}
          onHacerCorte={handleHacerCorte}
          onReembolsar={abrirReembolso}
          onDevengar={setCorteParaDevengar}
          onRevertir={handleRevertirDevengo}
        />
      )}

      {tab === TABS.CONFIG && (
        <AjustesPareja
          pareja={pareja}
          miembros={miembros}
          miUid={usuario?.uid}
          onCopiarCodigo={copiarCodigo}
          onEliminarEspacio={handleEliminarEspacio}
        />
      )}

      {/* Modales */}
      <ModalGastoPareja
        isOpen={modalGastoAbierto}
        onClose={() => {
          setModalGastoAbierto(false);
          setGastoEditar(null);
          setCuentaParejaGastoInicial("");
        }}
        parejaId={parejaId}
        miembros={miembros}
        miUid={usuario?.uid}
        cuentasUsuario={cuentas}
        cuentasPareja={cuentasPareja}
        cuentaParejaInicialId={cuentaParejaGastoInicial}
        reglaPorDefecto={pareja.reglaRepartoPorDefecto}
        periodoActual={periodo}
        gastoEditar={gastoEditar}
      />

      <ModalAportesMes
        isOpen={modalAportesMesAbierto}
        onClose={() => setModalAportesMesAbierto(false)}
        pareja={pareja}
        movimientos={movimientos}
        periodo={periodo}
        onCambiarPeriodo={setPeriodo}
        miUid={usuario?.uid}
        onRegistrarAporte={(uid) => abrirAporte(uid || "")}
        onEditarMovimiento={editarMovimiento}
      />

      <ModalAporteFondo
        isOpen={modalAporteAbierto}
        onClose={() => {
          setModalAporteAbierto(false);
          setMovimientoFondoEditar(null);
          setMiembroAporteInicial("");
          setMontoAporteInicial("");
          setNotaAporteInicial("");
        }}
        parejaId={parejaId}
        miembros={miembros}
        resumenPorMiembro={conciliacion?.resumenPorMiembro}
        miUid={usuario?.uid}
        cuentasUsuario={cuentas}
        cuentasPareja={cuentasPareja}
        cuentaAportePreferidaId={miPerfilPareja.cuentaAporteId || ""}
        periodoActual={periodo}
        modoInicial={modoAporte}
        miembroInicial={miembroAporteInicial}
        montoInicial={montoAporteInicial}
        notaInicial={notaAporteInicial}
        liquidacionSugerida={liquidacionSugeridaModal}
        movimientoEditar={movimientoFondoEditar}
      />

      <ModalDevengarCorte
        isOpen={Boolean(corteParaDevengar)}
        onClose={() => setCorteParaDevengar(null)}
        parejaId={parejaId}
        corte={corteParaDevengar}
        miUid={usuario?.uid}
        cuentasUsuario={cuentas}
        cuentaPreferidaId={miPerfilPareja.cuentaDevengoId || ""}
      />

      <ModalCuentaPareja
        isOpen={modalCuentaAbierto}
        onClose={() => {
          setModalCuentaAbierto(false);
          setCuentaEditar(null);
        }}
        parejaId={parejaId}
        miembros={miembros}
        miUid={usuario?.uid}
        cuentaEditar={cuentaEditar}
      />

      <ModalAjustarSaldoPareja
        isOpen={Boolean(cuentaParaAjustar)}
        onClose={() => setCuentaParaAjustar(null)}
        parejaId={parejaId}
        cuenta={cuentaParaAjustar}
        miUid={usuario?.uid}
        onRegistrarGastoDesdeCuenta={(cuenta) => abrirGasto({ cuentaId: cuenta.id })}
      />

      <ModalTraspasoPareja
        isOpen={modalTraspasoAbierto}
        onClose={() => {
          setModalTraspasoAbierto(false);
          setCuentaTraspasoInicialId("");
        }}
        parejaId={parejaId}
        cuentasPareja={cuentasPareja}
        miUid={usuario?.uid}
        cuentaOrigenInicialId={cuentaTraspasoInicialId}
      />
    </PaginaContenedor>
  );
};
