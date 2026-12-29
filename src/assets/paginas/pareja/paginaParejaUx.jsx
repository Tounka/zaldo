import { useEffect, useMemo, useState } from "react";
import {
  FaArrowDown,
  FaArrowRight,
  FaArrowUp,
  FaBalanceScale,
  FaCalendarCheck,
  FaCheckCircle,
  FaChevronLeft,
  FaChevronRight,
  FaCog,
  FaCopy,
  FaCreditCard,
  FaEdit,
  FaExclamationTriangle,
  FaExchangeAlt,
  FaHandHoldingUsd,
  FaHeart,
  FaHome,
  FaListUl,
  FaPiggyBank,
  FaPlus,
  FaReceipt,
  FaSlidersH,
  FaTrash,
  FaUndo,
  FaUserPlus,
  FaWallet,
} from "react-icons/fa";
import Swal from "sweetalert2";
import { useAppStore } from "../../stores/useAppStore";
import { useCampos } from "../../stores/useCampos";
import { TopoCargando } from "../../componentes/topo/TopoCargando";
import { BadgeCategoria } from "../../funciones/utils/coloresCategorias";
import { fechaCortaLegible } from "../../funciones/utils/fechas";
import { useFormatoMoneda } from "../../funciones/utils/moneda";
import {
  ORIGENES_PAGO_PAREJA,
  REGLAS_REPARTO,
  TIPOS_MOVIMIENTO_PAREJA,
  calcularConciliacionPareja,
  calcularResumenCuentasPareja,
  construirResumenCorte,
  desplazarPeriodoPareja,
  extraerPeriodoDeFechaISO,
  formatearPeriodoLegible,
  obtenerPeriodoActualPareja,
  obtenerRepartoEfectivo,
  redondearCentavos,
} from "../../funciones/parejaCalculos";
import {
  actualizarConfiguracionPareja,
  actualizarPerfilMiembroPareja,
  asegurarCodigoParejaIndexado,
  crearCortePareja,
  eliminarCuentaPareja,
  eliminarEspacioPareja,
  eliminarMovimientoPareja,
  escucharCortesPareja,
  escucharCuentasPareja,
  escucharMovimientosPareja,
  invitarParejaEnEspacio,
} from "../../funciones/firebase/pareja";
import { obtenerUsuarios } from "../../funciones/firebase/usuario";
import { revertirDevengoCorte } from "../../funciones/devengarPareja";
import { SearchableCollaboratorSelect } from "../prestamos/selectorColaboradores";
import { AyudaCorta } from "../../componentes/genericos/ayudaCorta";
import { FranjaCifras } from "../../componentes/genericos/franjaCifras";
import { VistaEnlacePareja } from "./VistaEnlacePareja";
import { SeccionCuentasPareja } from "./SeccionCuentasPareja";
import { ModalGastoPareja } from "./modales/ModalGastoPareja";
import { ModalAporteFondo } from "./modales/ModalAporteFondo";
import { ModalAportesMes } from "./modales/ModalAportesMes";
import { ModalDevengarCorte } from "./modales/ModalDevengarCorte";
import { ModalCuentaPareja } from "./modales/ModalCuentaPareja";
import { ModalAjustarSaldoPareja } from "./modales/ModalAjustarSaldoPareja";
import { ModalTraspasoPareja } from "./modales/ModalTraspasoPareja";
import {
  BannerAlerta,
  BannerTexto,
  BarraComparativaSegmento,
  BarraComparativaTrack,
  BarraProgresoFill,
  BarraProgresoTrack,
  BarraTabs,
  BtnMini,
  BtnPrimario,
  BtnSecundario,
  CajaResumenModal,
  CampoGrupo,
  CodigoChip,
  ControlPeriodoBanner,
  EstadoVacio,
  FilaMetrica,
  FilaDeuda,
  GridDosColumnas,
  GrupoAccionesMini,
  HeroAccionBtn,
  HeroAccionesBar,
  HeroBalanceBloque,
  HeroEtiqueta,
  HeroMainGrid,
  HeroMiembrosBox,
  HeroMontoGrande,
  HeroParejaCard,
  HeroPill,
  HeroPillsFila,
  HeroTituloGrupo,
  HeroTopRow,
  IconoMovimiento,
  InfoMovimiento,
  InputCampo,
  LadoMonto,
  ListaItems,
  MetaMovimiento,
  MontoTexto,
  PaginaContenedor,
  PanelHeader,
  PillEstado,
  PuntoColor,
  RenglonMovimiento,
  SelectCampo,
  TabBtn,
  TablaSimple,
  TarjetaMiembro,
  TarjetaPanel,
  TituloMovimiento,
} from "./estilos";

const TABS = {
  RESUMEN: "resumen",
  MOVIMIENTOS: "movimientos",
  CONCILIACION: "conciliacion",
  CORTES: "cortes",
  CONFIG: "config",
};

const ETIQUETAS_REPARTO = {
  [REGLAS_REPARTO.EQUITATIVO]: "50/50",
  [REGLAS_REPARTO.PROPORCIONAL]: "Proporcional",
  [REGLAS_REPARTO.PORCENTAJE]: "% manual",
  [REGLAS_REPARTO.MONTO]: "Monto exacto",
};

const COLORES_MIEMBROS = ["#34d399", "#c4b5fd"];

export const PaginaParejaUx = () => {
  const {
    usuario, cuentas, parejaActiva: pareja, invitacionesPareja: invitaciones, parejaCargada, parejaConError, setParejaActiva,
  } = useCampos(
    useAppStore,
    "usuario", "cuentas", "parejaActiva", "invitacionesPareja", "parejaCargada", "parejaConError", "setParejaActiva",
  );
  const parejaId = pareja?.id || null;
  const formatoMoneda = useFormatoMoneda();

  const [movimientos, setMovimientos] = useState([]);
  const [cortes, setCortes] = useState([]);
  const [cuentasPareja, setCuentasPareja] = useState([]);

  const [periodo, setPeriodo] = useState(obtenerPeriodoActualPareja());
  const [tab, setTab] = useState(TABS.RESUMEN);
  const [filtroTipo, setFiltroTipo] = useState("todos");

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

  // Estado del formulario de configuración
  const [nombreEdit, setNombreEdit] = useState("");
  const [reglaEdit, setReglaEdit] = useState(REGLAS_REPARTO.EQUITATIVO);
  const [salariosEdit, setSalariosEdit] = useState({});
  const [guardandoConfig, setGuardandoConfig] = useState(false);
  const [usuariosDisponibles, setUsuariosDisponibles] = useState([]);
  const [nuevoInvitadoUid, setNuevoInvitadoUid] = useState("");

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
    const unsubMovs = escucharMovimientosPareja(parejaId, setMovimientos);
    const unsubCortes = escucharCortesPareja(parejaId, setCortes);
    const unsubCuentas = escucharCuentasPareja(parejaId, setCuentasPareja);
    return () => {
      unsubMovs();
      unsubCortes();
      unsubCuentas();
      setMovimientos([]);
      setCortes([]);
      setCuentasPareja([]);
    };
  }, [parejaId]);

  useEffect(() => {
    if (!pareja?.id || (pareja.miembros?.length || 0) >= 2) return;
    asegurarCodigoParejaIndexado(pareja, usuario?.uid);
  }, [pareja, usuario?.uid]);

  // Sincroniza estado editable de configuración cuando cambia `pareja`
  useEffect(() => {
    if (!pareja) return;
    setNombreEdit(pareja.nombre || "Gastos en pareja");
    setReglaEdit(pareja.reglaRepartoPorDefecto || REGLAS_REPARTO.EQUITATIVO);
    const mapa = {};
    (pareja.miembros || []).forEach((uid) => {
      const perfil = pareja.perfiles?.[uid] || {};
      mapa[uid] = {
        nombre: perfil.nombre || "",
        salarioMensual: String(perfil.salarioMensual ?? ""),
        porcentajeAporte: String(perfil.porcentajeAporte ?? 50),
      };
    });
    setSalariosEdit(mapa);
  }, [pareja]);

  // Carga lista de usuarios solo si el espacio sigue esperando segundo miembro y entra a config
  useEffect(() => {
    if (!pareja || (pareja.miembros?.length || 0) >= 2 || tab !== TABS.CONFIG) return;
    obtenerUsuarios().then((lista) => {
      setUsuariosDisponibles(lista.filter((u) => !(pareja.miembros || []).includes(u.uid)));
    });
  }, [pareja, tab]);

  const conciliacion = useMemo(() => (
    pareja ? calcularConciliacionPareja({ pareja, movimientos, periodo }) : null
  ), [pareja, movimientos, periodo]);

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

  const movimientosDelPeriodo = useMemo(() => {
    if (filtroTipo === "todos") return movimientosDelPeriodoTodos;
    return movimientosDelPeriodoTodos.filter((m) => m.tipo === filtroTipo);
  }, [movimientosDelPeriodoTodos, filtroTipo]);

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
      title: `¿Eliminar cuenta "${cuenta.nombre}"?`,
      text: "Los movimientos históricos ya registrados se conservarán, pero esta cuenta dejará de aparecer en el saldo compartido.",
      showCancelButton: true,
      confirmButtonText: "Sí, eliminar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#db2b39",
    });
    if (!isConfirmed) return;
    await eliminarCuentaPareja(parejaId, cuenta.id);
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
    await eliminarMovimientoPareja(parejaId, mov.id);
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
      .map((m) => `<li><strong>${m.nombre}:</strong> ${formatoMoneda(resumenBase.totalPorMiembro[m.uid] || 0)}</li>`)
      .join("");

    const reembolsosHtml = (resumenBase.reembolsosSugeridos || []).length > 0
      ? `<p style="font-size:12.5px;color:#0f766e;margin-top:8px;"><strong>Por retirar del fondo (gastos con tarjeta):</strong><br/>${
        resumenBase.reembolsosSugeridos
          .map((item) => `${item.nombre.split(" ")[0]}: <strong>${formatoMoneda(item.monto)}</strong>`)
          .join(" · ")
      }</p>`
      : "";

    const { isConfirmed } = await Swal.fire({
      icon: "question",
      title: esPrecorteFinal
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
      await revertirDevengoCorte({ parejaId, corte, uid: usuario.uid });
      Swal.fire({
        icon: "success",
        title: "Devengo revertido",
        text: "Ahora puedes volver a devengarlo en otra tarjeta si lo necesitas.",
        timer: 2200,
        showConfirmButton: false,
      });
    } catch (error) {
      Swal.fire({ icon: "error", title: "Error", text: error?.message || "No se pudo revertir." });
    }
  };

  const handleGuardarConfig = async (e) => {
    e.preventDefault();
    setGuardandoConfig(true);
    try {
      await actualizarConfiguracionPareja(parejaId, {
        nombre: nombreEdit.trim() || "Gastos en pareja",
        reglaRepartoPorDefecto: reglaEdit,
      });

      await Promise.all(
        Object.entries(salariosEdit).map(([uid, datos]) =>
          actualizarPerfilMiembroPareja(parejaId, uid, {
            nombre: datos.nombre.trim() || pareja?.perfiles?.[uid]?.nombre || "Integrante",
            salarioMensual: Math.max(0, redondearCentavos(datos.salarioMensual)),
            porcentajeAporte: Math.min(100, Math.max(0, Number(datos.porcentajeAporte) || 0)),
          }),
        ),
      );

      Swal.fire({
        icon: "success",
        title: "Configuración guardada",
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (error) {
      console.error("Error al guardar configuración:", error);
      Swal.fire({ icon: "error", title: "Error", text: "No se pudieron guardar los cambios." });
    } finally {
      setGuardandoConfig(false);
    }
  };

  const handleEnviarNuevaInvitacion = async () => {
    const invitado = usuariosDisponibles.find((u) => u.uid === nuevoInvitadoUid);
    if (!invitado) return;
    await invitarParejaEnEspacio(parejaId, invitado);
    setNuevoInvitadoUid("");
    Swal.fire({
      icon: "success",
      title: "Invitación enviada",
      text: `${invitado.nombres || invitado.correo} verá la invitación al abrir Gastos en pareja.`,
    });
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
    await eliminarEspacioPareja(parejaId);
    setParejaActiva(null);
  };

  const renderRenglonMovimiento = (mov) => {
    if (mov.tipo === TIPOS_MOVIMIENTO_PAREJA.AJUSTE) {
      const diff = Number(mov.diferencia || 0);
      const positivo = diff >= 0;
      return (
        <RenglonMovimiento key={mov.id}>
          <IconoMovimiento $bg="#fef3c7" $color="#b45309">
            <FaSlidersH />
          </IconoMovimiento>
          <InfoMovimiento>
            <TituloMovimiento>
              Ajuste de saldo
              {mov.cuentaParejaNombre && (
                <PillEstado $bg="#fef3c7" $color="#92400e">
                  {mov.cuentaParejaNombre}
                </PillEstado>
              )}
            </TituloMovimiento>
            <MetaMovimiento>
              <span>{fechaCortaLegible(mov.fechaISO)}</span>
              <span>
                · {formatoMoneda(mov.saldoAnterior || 0)} → {formatoMoneda(mov.saldoNuevo || 0)}
              </span>
              {mov.nota && <span>· {mov.nota}</span>}
            </MetaMovimiento>
          </InfoMovimiento>
          <LadoMonto>
            <MontoTexto $color={positivo ? "#006c67" : "#db2b39"}>
              {positivo ? `+${formatoMoneda(diff)}` : formatoMoneda(diff)}
            </MontoTexto>
            <GrupoAccionesMini>
              <BtnMini
                type="button"
                $danger
                title="Eliminar ajuste (revierte saldo)"
                onClick={() => handleEliminarMovimiento(mov)}
              >
                <FaTrash />
              </BtnMini>
            </GrupoAccionesMini>
          </LadoMonto>
        </RenglonMovimiento>
      );
    }

    if (mov.tipo === TIPOS_MOVIMIENTO_PAREJA.TRASPASO) {
      return (
        <RenglonMovimiento key={mov.id}>
          <IconoMovimiento $bg="#e0e7ff" $color="#432d79">
            <FaExchangeAlt />
          </IconoMovimiento>
          <InfoMovimiento>
            <TituloMovimiento>
              Traspaso: {mov.cuentaOrigenParejaNombre || "Origen"} → {mov.cuentaDestinoParejaNombre || "Destino"}
            </TituloMovimiento>
            <MetaMovimiento>
              <span>{fechaCortaLegible(mov.fechaISO)}</span>
              {mov.nota && <span>· {mov.nota}</span>}
            </MetaMovimiento>
          </InfoMovimiento>
          <LadoMonto>
            <MontoTexto $color="#432d79">{formatoMoneda(mov.monto)}</MontoTexto>
            <GrupoAccionesMini>
              <BtnMini
                type="button"
                $danger
                title="Eliminar traspaso (revierte saldos)"
                onClick={() => handleEliminarMovimiento(mov)}
              >
                <FaTrash />
              </BtnMini>
            </GrupoAccionesMini>
          </LadoMonto>
        </RenglonMovimiento>
      );
    }

    if (mov.tipo === TIPOS_MOVIMIENTO_PAREJA.APORTE) {
      return (
        <RenglonMovimiento key={mov.id}>
          <IconoMovimiento $bg="#d1fae5" $color="#006c67">
            <FaArrowUp />
          </IconoMovimiento>
          <InfoMovimiento>
            <TituloMovimiento>
              Aporte al fondo compartido
              <PillEstado $bg="#d1fae5" $color="#047857">
                {nombresPorUid[mov.miembroUid] || "Integrante"}
              </PillEstado>
              {mov.cuentaParejaNombre && (
                <PillEstado $bg="#ede9fe" $color="#533b8f">
                  → {mov.cuentaParejaNombre}
                </PillEstado>
              )}
            </TituloMovimiento>
            <MetaMovimiento>
              <span>{fechaCortaLegible(mov.fechaISO)}</span>
              {mov.cuentaOrigenNombre && <span>· Desde {mov.cuentaOrigenNombre}</span>}
              {mov.nota && <span>· {mov.nota}</span>}
            </MetaMovimiento>
          </InfoMovimiento>
          <LadoMonto>
            <MontoTexto $color="#006c67">+{formatoMoneda(mov.monto)}</MontoTexto>
            <GrupoAccionesMini>
              <BtnMini
                type="button"
                title="Editar aporte"
                onClick={() => {
                  setMovimientoFondoEditar(mov);
                  setLiquidacionSugeridaModal(null);
                  setModalAporteAbierto(true);
                }}
              >
                <FaEdit />
              </BtnMini>
              <BtnMini
                type="button"
                $danger
                title="Eliminar aporte"
                onClick={() => handleEliminarMovimiento(mov)}
              >
                <FaTrash />
              </BtnMini>
            </GrupoAccionesMini>
          </LadoMonto>
        </RenglonMovimiento>
      );
    }

    if (mov.tipo === TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO) {
      return (
        <RenglonMovimiento key={mov.id}>
          <IconoMovimiento $bg="#ccfbf1" $color="#0f766e">
            <FaHandHoldingUsd />
          </IconoMovimiento>
          <InfoMovimiento>
            <TituloMovimiento>
              Reembolso del fondo
              <PillEstado $bg="#ccfbf1" $color="#0f766e">
                {nombresPorUid[mov.miembroUid] || "Integrante"}
              </PillEstado>
              {mov.cuentaParejaNombre && (
                <PillEstado $bg="#ede9fe" $color="#533b8f">
                  {mov.cuentaParejaNombre}
                </PillEstado>
              )}
            </TituloMovimiento>
            <MetaMovimiento>
              <span>{fechaCortaLegible(mov.fechaISO)}</span>
              {mov.cuentaDestinoNombre && <span>· Abonado a {mov.cuentaDestinoNombre}</span>}
              {mov.nota && <span>· {mov.nota}</span>}
            </MetaMovimiento>
          </InfoMovimiento>
          <LadoMonto>
            <MontoTexto $color="#0f766e">-{formatoMoneda(mov.monto)}</MontoTexto>
            <GrupoAccionesMini>
              <BtnMini
                type="button"
                title="Editar reembolso"
                onClick={() => {
                  setMovimientoFondoEditar(mov);
                  setLiquidacionSugeridaModal(null);
                  setModalAporteAbierto(true);
                }}
              >
                <FaEdit />
              </BtnMini>
              <BtnMini
                type="button"
                $danger
                title="Eliminar reembolso"
                onClick={() => handleEliminarMovimiento(mov)}
              >
                <FaTrash />
              </BtnMini>
            </GrupoAccionesMini>
          </LadoMonto>
        </RenglonMovimiento>
      );
    }

    if (mov.tipo === TIPOS_MOVIMIENTO_PAREJA.RETIRO) {
      return (
        <RenglonMovimiento key={mov.id}>
          <IconoMovimiento $bg="#fef3c7" $color="#b45309">
            <FaArrowDown />
          </IconoMovimiento>
          <InfoMovimiento>
            <TituloMovimiento>
              Retiro del fondo
              <PillEstado $bg="#fef3c7" $color="#92400e">
                {nombresPorUid[mov.miembroUid] || "Integrante"}
              </PillEstado>
              {mov.cuentaParejaNombre && (
                <PillEstado $bg="#ede9fe" $color="#533b8f">
                  {mov.cuentaParejaNombre}
                </PillEstado>
              )}
            </TituloMovimiento>
            <MetaMovimiento>
              <span>{fechaCortaLegible(mov.fechaISO)}</span>
              {mov.cuentaOrigenNombre && <span>· Desde {mov.cuentaOrigenNombre}</span>}
              {mov.nota && <span>· {mov.nota}</span>}
            </MetaMovimiento>
          </InfoMovimiento>
          <LadoMonto>
            <MontoTexto $color="#b45309">-{formatoMoneda(mov.monto)}</MontoTexto>
            <GrupoAccionesMini>
              <BtnMini
                type="button"
                title="Editar retiro"
                onClick={() => {
                  setMovimientoFondoEditar(mov);
                  setLiquidacionSugeridaModal(null);
                  setModalAporteAbierto(true);
                }}
              >
                <FaEdit />
              </BtnMini>
              <BtnMini
                type="button"
                $danger
                title="Eliminar retiro"
                onClick={() => handleEliminarMovimiento(mov)}
              >
                <FaTrash />
              </BtnMini>
            </GrupoAccionesMini>
          </LadoMonto>
        </RenglonMovimiento>
      );
    }

    if (mov.tipo === TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION) {
      return (
        <RenglonMovimiento key={mov.id}>
          <IconoMovimiento $bg="#dbeafe" $color="#1d4ed8">
            <FaExchangeAlt />
          </IconoMovimiento>
          <InfoMovimiento>
            <TituloMovimiento>
              Liquidación: {nombresPorUid[mov.deUid] || "Integrante"} → {nombresPorUid[mov.paraUid] || "Integrante"}
            </TituloMovimiento>
            <MetaMovimiento>
              <span>{fechaCortaLegible(mov.fechaISO)}</span>
              {mov.cuentaOrigenNombre && <span>· Desde {mov.cuentaOrigenNombre}</span>}
              {mov.nota && <span>· {mov.nota}</span>}
            </MetaMovimiento>
          </InfoMovimiento>
          <LadoMonto>
            <MontoTexto $color="#1d4ed8">{formatoMoneda(mov.monto)}</MontoTexto>
            <GrupoAccionesMini>
              <BtnMini
                type="button"
                title="Editar liquidación"
                onClick={() => {
                  setMovimientoFondoEditar(mov);
                  setLiquidacionSugeridaModal(null);
                  setModalAporteAbierto(true);
                }}
              >
                <FaEdit />
              </BtnMini>
              <BtnMini
                type="button"
                $danger
                title="Eliminar liquidación"
                onClick={() => handleEliminarMovimiento(mov)}
              >
                <FaTrash />
              </BtnMini>
            </GrupoAccionesMini>
          </LadoMonto>
        </RenglonMovimiento>
      );
    }

    // Gasto compartido
    const reparto = obtenerRepartoEfectivo(mov, miembros);
    const resumenReparto = miembros
      .map((m) => `${m.nombre.split(" ")[0]}: ${formatoMoneda(reparto[m.uid] || 0)}`)
      .join(" · ");

    return (
      <RenglonMovimiento key={mov.id}>
        <IconoMovimiento $bg="#fee2e2" $color="#db2b39">
          <FaReceipt />
        </IconoMovimiento>
        <InfoMovimiento>
          <TituloMovimiento>
            <BadgeCategoria categoria={mov.categoria} size="sm" />
            <span>{mov.nota || "Gasto compartido"}</span>
            {mov.corteId ? (
              <PillEstado $bg="#d1fae5" $color="#047857">En corte</PillEstado>
            ) : (
              <PillEstado $bg="#ede9fe" $color="#533b8f">Pendiente corte</PillEstado>
            )}
            {mov.yaRegistradoEnZaldoPorUid?.[usuario?.uid] && (
              <PillEstado $bg="#dbeafe" $color="#1d4ed8">En tu Zaldo</PillEstado>
            )}
          </TituloMovimiento>
          <MetaMovimiento>
            <span>{fechaCortaLegible(mov.fechaISO)}</span>
            <span>
              · {mov.origenPago === ORIGENES_PAGO_PAREJA.PERSONAL
                ? `Pagó ${nombresPorUid[mov.pagadoPorUid] || "uno"}${
                  mov.cuentaPersonalNombre
                    ? ` (${mov.cuentaPersonalNombre})`
                    : mov.sinCuenta
                      ? " (sin cuenta)"
                      : " (personal)"
                }`
                : mov.cuentaParejaNombre
                  ? `Pagado con ${mov.cuentaParejaNombre}`
                  : "Pagado del fondo común"}
            </span>
            <span>· {ETIQUETAS_REPARTO[mov.tipoReparto] || "50/50"}: {resumenReparto}</span>
          </MetaMovimiento>
        </InfoMovimiento>
        <LadoMonto>
          <MontoTexto $color="#db2b39">-{formatoMoneda(mov.monto)}</MontoTexto>
          {!mov.corteId && (
            <GrupoAccionesMini>
              <BtnMini
                type="button"
                title="Editar gasto"
                onClick={() => {
                  setGastoEditar(mov);
                  setCuentaParejaGastoInicial("");
                  setModalGastoAbierto(true);
                }}
              >
                <FaEdit />
              </BtnMini>
              <BtnMini
                type="button"
                $danger
                title="Eliminar gasto"
                onClick={() => handleEliminarMovimiento(mov)}
              >
                <FaTrash />
              </BtnMini>
            </GrupoAccionesMini>
          )}
        </LadoMonto>
      </RenglonMovimiento>
    );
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

  const esperandoSegundo = miembros.length < 2;
  const tieneCuentasCompartidas = cuentasPareja.length > 0;
  const montoHero = tieneCuentasCompartidas
    ? resumenCuentas.saldoNetoCuentas
    : conciliacion.fondo.saldoTotal;
  const totalPositivoFondoMiembros = miembros.reduce(
    (acc, m) => acc + Math.max(0, conciliacion.resumenPorMiembro[m.uid]?.saldoEnFondo || 0),
    0,
  );

  return (
    <PaginaContenedor>
      {/* HERO PRINCIPAL — Nuevo concepto */}
      <HeroParejaCard data-tour="pareja-header">
        <HeroTopRow>
          <HeroTituloGrupo>
            <h2>
              <FaHeart color="#f9a8d4" /> {pareja.nombre || "Gastos en pareja"}
            </h2>
          </HeroTituloGrupo>

          <ControlPeriodoBanner data-tour="pareja-periodo">
            <button
              type="button"
              aria-label="Mes anterior"
              onClick={() => setPeriodo((p) => desplazarPeriodoPareja(p, -1))}
            >
              <FaChevronLeft />
            </button>
            <span>{formatearPeriodoLegible(periodo)}</span>
            <button
              type="button"
              aria-label="Mes siguiente"
              onClick={() => setPeriodo((p) => desplazarPeriodoPareja(p, 1))}
            >
              <FaChevronRight />
            </button>
          </ControlPeriodoBanner>
        </HeroTopRow>

        <HeroMainGrid data-tour="pareja-kpis">
          <HeroBalanceBloque>
            <div>
              <HeroEtiqueta>
                <FaWallet />
                {tieneCuentasCompartidas
                  ? `Dinero neto en ${resumenCuentas.cantidadCuentas} ${resumenCuentas.cantidadCuentas === 1 ? "cuenta compartida" : "cuentas compartidas"}`
                  : "Saldo en fondo compartido"}
              </HeroEtiqueta>
              <HeroMontoGrande>{formatoMoneda(montoHero)}</HeroMontoGrande>
            </div>

            <HeroPillsFila>
              {tieneCuentasCompartidas ? (
                <>
                  <HeroPill>
                    Líquido: <strong>{formatoMoneda(resumenCuentas.totalLiquido)}</strong>
                  </HeroPill>
                  {resumenCuentas.totalNoLiquido > 0 && (
                    <HeroPill>
                      Ahorro: <strong>{formatoMoneda(resumenCuentas.totalNoLiquido)}</strong>
                    </HeroPill>
                  )}
                  {resumenCuentas.totalDeudaCredito > 0 && (
                    <HeroPill $bg="rgba(239, 68, 68, 0.25)" $border="rgba(252, 165, 165, 0.45)">
                      Crédito: <strong>-{formatoMoneda(resumenCuentas.totalDeudaCredito)}</strong>
                    </HeroPill>
                  )}
                  <HeroPill
                    $bg={resumenCuentas.estaCuadrado ? "rgba(16, 185, 129, 0.28)" : "rgba(245, 158, 11, 0.28)"}
                    $border={resumenCuentas.estaCuadrado ? "rgba(110, 231, 183, 0.5)" : "rgba(252, 211, 77, 0.55)"}
                  >
                    {resumenCuentas.estaCuadrado ? (
                      <>
                        <FaCheckCircle /> Cuadrado con el fondo
                      </>
                    ) : (
                      <>
                        <FaExclamationTriangle /> Dif. vs fondo: {resumenCuentas.diferenciaConFondo > 0 ? "+" : ""}
                        {formatoMoneda(resumenCuentas.diferenciaConFondo)}
                      </>
                    )}
                  </HeroPill>
                </>
              ) : (
                <HeroPill $bg="rgba(255, 255, 255, 0.14)">
                  Crea cuentas compartidas abajo para ubicar dónde está cada peso
                </HeroPill>
              )}
            </HeroPillsFila>

            <HeroAccionesBar>
              <HeroAccionBtn
                type="button"
                $variante="primario"
                data-tour="pareja-btn-gasto"
                onClick={() => {
                  setGastoEditar(null);
                  setCuentaParejaGastoInicial("");
                  setModalGastoAbierto(true);
                }}
              >
                <FaPlus /> Gasto compartido
              </HeroAccionBtn>

              <HeroAccionBtn
                type="button"
                $variante="verde"
                data-tour="pareja-btn-aporte"
                onClick={() => {
                  setMovimientoFondoEditar(null);
                  setModoAporte(TIPOS_MOVIMIENTO_PAREJA.APORTE);
                  setMiembroAporteInicial("");
                  setMontoAporteInicial("");
                  setLiquidacionSugeridaModal(null);
                  setModalAporteAbierto(true);
                }}
              >
                <FaPiggyBank /> Subir dinero
              </HeroAccionBtn>

              {conciliacion.usaFondoCompartido && (
                <HeroAccionBtn
                  type="button"
                  onClick={() => abrirReembolso()}
                >
                  <FaHandHoldingUsd /> Retirar / Reembolsar
                </HeroAccionBtn>
              )}
            </HeroAccionesBar>
          </HeroBalanceBloque>

          {/* Participación de cada integrante en el fondo */}
          <HeroMiembrosBox>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
              <HeroEtiqueta>
                {conciliacion.fondo.totalPorReembolsar > 0
                  ? "Saldo libre por persona (tras reembolsos)"
                  : "Saldo por persona en el fondo"}
              </HeroEtiqueta>
              <strong style={{ fontSize: "13px", color: "#ffffff" }}>
                {formatoMoneda(
                  conciliacion.fondo.totalPorReembolsar > 0
                    ? conciliacion.fondo.saldoLibre
                    : conciliacion.fondo.saldoTotal,
                )}
              </strong>
            </div>

            {totalPositivoFondoMiembros > 0 && (
              <BarraComparativaTrack style={{ background: "rgba(255,255,255,0.18)", height: "9px" }}>
                {miembros.map((m, idx) => {
                  const saldoM = Math.max(0, conciliacion.resumenPorMiembro[m.uid]?.saldoEnFondo || 0);
                  const pct = (saldoM / totalPositivoFondoMiembros) * 100;
                  return (
                    <BarraComparativaSegmento
                      key={m.uid}
                      $pct={pct}
                      $color={COLORES_MIEMBROS[idx % COLORES_MIEMBROS.length]}
                    />
                  );
                })}
              </BarraComparativaTrack>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              {miembros.map((m, idx) => {
                const r = conciliacion.resumenPorMiembro[m.uid];
                return (
                  <div
                    key={m.uid}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      fontSize: "12.5px",
                      gap: "8px",
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "7px", color: "rgba(255,255,255,0.9)" }}>
                      <PuntoColor $color={COLORES_MIEMBROS[idx % COLORES_MIEMBROS.length]} />
                      {m.nombre}{m.uid === usuario?.uid ? " (Tú)" : ""}
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                      {r.porRetirarDelFondo > 0 && (
                        <span style={{ fontSize: "11px", color: "#fde68a", fontVariantNumeric: "tabular-nums" }}>
                          (retira {formatoMoneda(r.porRetirarDelFondo)})
                        </span>
                      )}
                      <strong style={{ color: r.saldoEnFondo < 0 ? "#fca5a5" : "#ffffff", fontVariantNumeric: "tabular-nums" }}>
                        {formatoMoneda(r.saldoEnFondo)}
                      </strong>
                    </span>
                  </div>
                );
              })}
            </div>
          </HeroMiembrosBox>
        </HeroMainGrid>

      </HeroParejaCard>

      {/* Navegación por pestañas */}
      <BarraTabs data-tour="pareja-tabs">
        <TabBtn type="button" $activo={tab === TABS.RESUMEN} onClick={() => setTab(TABS.RESUMEN)}>
          <FaHome /> Resumen
          {cuentasPareja.length > 0 && (
            <PillEstado $bg={tab === TABS.RESUMEN ? "rgba(255,255,255,0.22)" : "#ede9fe"} $color={tab === TABS.RESUMEN ? "#ffffff" : "#533b8f"}>
              {cuentasPareja.length}
            </PillEstado>
          )}
        </TabBtn>
        <TabBtn type="button" $activo={tab === TABS.MOVIMIENTOS} onClick={() => setTab(TABS.MOVIMIENTOS)}>
          <FaListUl /> Movimientos
        </TabBtn>
        <TabBtn type="button" $activo={tab === TABS.CONCILIACION} onClick={() => setTab(TABS.CONCILIACION)}>
          <FaBalanceScale /> Conciliación
        </TabBtn>
        <TabBtn type="button" $activo={tab === TABS.CORTES} onClick={() => setTab(TABS.CORTES)}>
          <FaCalendarCheck /> Cortes
          {cortesPendientesMios.length > 0 && (
            <PillEstado $bg="#fef3c7" $color="#92400e">{cortesPendientesMios.length}</PillEstado>
          )}
        </TabBtn>
        <TabBtn type="button" $activo={tab === TABS.CONFIG} onClick={() => setTab(TABS.CONFIG)}>
          <FaCog /> Ajustes
        </TabBtn>
      </BarraTabs>

      {esperandoSegundo && (
        <BannerAlerta $tipo="info">
          <BannerTexto>
            <strong>Falta enlazar la segunda cuenta</strong>
            <span>
              {pareja.invitadoNombre
                ? `Invitación enviada a ${pareja.invitadoNombre}. También puedes pasarle este código:`
                : "Comparte este código con tu pareja para que enlace su cuenta desde Gastos en pareja:"}
            </span>
          </BannerTexto>
          <CodigoChip type="button" onClick={copiarCodigo} title="Copiar código">
            {pareja.codigoInvitacion} <FaCopy size={13} />
          </CodigoChip>
        </BannerAlerta>
      )}

      {cortesPendientesMios.length > 0 && (
        <BannerAlerta $tipo="aviso">
          <BannerTexto>
            <strong>
              Tienes {cortesPendientesMios.length === 1
                ? `1 corte pendiente por devengar (${cortesPendientesMios[0].etiqueta})`
                : `${cortesPendientesMios.length} cortes pendientes por devengar`}
            </strong>
            <span>
              Tu parte de {cortesPendientesMios[0].etiqueta} es de{" "}
              <strong>{formatoMoneda(cortesPendientesMios[0].totalPorMiembro?.[usuario?.uid] || 0)}</strong>.
              Aplícala en tu tarjeta/cuenta personal para que aparezca en tus gastos por categoría.
            </span>
          </BannerTexto>
          <BtnPrimario
            type="button"
            $tono="dorado"
            onClick={() => setCorteParaDevengar(cortesPendientesMios[0])}
          >
            <FaCreditCard /> Devengar en mi tarjeta
          </BtnPrimario>
        </BannerAlerta>
      )}

      {/* TAB 1: CUENTAS Y RESUMEN */}
      {tab === TABS.RESUMEN && (
        <>
          {conciliacion.reembolsosPendientesFondo.length > 0 && (
            <BannerAlerta $tipo="aviso">
              <BannerTexto>
                <strong>Por retirar del fondo (gastos con tarjeta personal)</strong>
                <span>
                  {conciliacion.reembolsosPendientesFondo
                    .map((item) => `${item.nombre.split(" ")[0]}: ${formatoMoneda(item.monto)}`)
                    .join(" · ")}
                  {!conciliacion.fondo.alcanzaParaReembolsos && (
                    ` · Faltan ${formatoMoneda(redondearCentavos(conciliacion.fondo.totalPorReembolsar - conciliacion.fondo.saldoTotal))} en el fondo`
                  )}
                </span>
              </BannerTexto>
              <BtnPrimario type="button" onClick={() => abrirReembolso()}>
                <FaHandHoldingUsd /> Retirar reembolso
              </BtnPrimario>
            </BannerAlerta>
          )}

          {conciliacion.transferenciaDirecta && (
            <BannerAlerta $tipo="aviso">
              <FilaDeuda>
                <span>
                  <strong>{conciliacion.transferenciaDirecta.deNombre}</strong> le debe a{" "}
                  <strong>{conciliacion.transferenciaDirecta.paraNombre}</strong>
                </span>
                <b>{formatoMoneda(conciliacion.transferenciaDirecta.monto)}</b>
              </FilaDeuda>
              <BtnPrimario type="button" onClick={abrirLiquidacion}>
                <FaHandHoldingUsd /> Saldar
              </BtnPrimario>
            </BannerAlerta>
          )}

          <FranjaCifras
            data-tour="pareja-btn-aportes-mes"
            cifras={[
              {
                etiqueta: "Aportes del mes",
                valor: formatoMoneda(conciliacion.periodoResumen.totalAportes),
                detalle: `Meta ${formatoMoneda(conciliacion.periodoResumen.metaAportesMensual)}`,
                tono: "bien",
                onClick: () => setModalAportesMesAbierto(true),
              },
              {
                etiqueta: "Gastos del mes",
                valor: formatoMoneda(conciliacion.periodoResumen.totalGastos),
                detalle: `${conciliacion.periodoResumen.cantidadGastos} ${conciliacion.periodoResumen.cantidadGastos === 1 ? "gasto" : "gastos"}`,
                tono: "mal",
                onClick: () => setTab(TABS.MOVIMIENTOS),
              },
              {
                etiqueta: "Falta cortar",
                valor: formatoMoneda(previewCorte?.totalGastos || 0),
                detalle: previewCorte
                  ? `${previewCorte.cantidadGastos} ${previewCorte.cantidadGastos === 1 ? "gasto" : "gastos"} sin corte`
                  : "Todo cortado",
                onClick: () => setTab(TABS.CORTES),
              },
              conciliacion.reposicionesFondo.length > 0
                ? {
                  etiqueta: `Repone ${conciliacion.reposicionesFondo[0].nombre}`,
                  valor: formatoMoneda(conciliacion.reposicionesFondo[0].monto),
                  detalle: "Déficit en el fondo",
                  tono: "aviso",
                  onClick: () => setTab(TABS.CONCILIACION),
                }
                : conciliacion.reembolsosPendientesFondo.length > 0
                  ? {
                    etiqueta: "Por retirar del fondo",
                    valor: formatoMoneda(conciliacion.fondo.totalPorReembolsar),
                    detalle: `${conciliacion.reembolsosPendientesFondo.length} ${conciliacion.reembolsosPendientesFondo.length === 1 ? "reembolso pendiente" : "reembolsos pendientes"}`,
                    tono: "aviso",
                    onClick: () => abrirReembolso(),
                  }
                  : !conciliacion.transferenciaDirecta && {
                    etiqueta: "Entre ustedes",
                    valor: "Al corriente",
                    tono: "bien",
                    onClick: () => setTab(TABS.CONCILIACION),
                  },
            ]}
          />

          <SeccionCuentasPareja
            cuentas={cuentasPareja}
            resumenCuentas={resumenCuentas}
            nombresPorUid={nombresPorUid}
            onNuevaCuenta={() => {
              setCuentaEditar(null);
              setModalCuentaAbierto(true);
            }}
            onAbrirTraspaso={(origenId) => {
              setCuentaTraspasoInicialId(origenId || "");
              setModalTraspasoAbierto(true);
            }}
            onAjustarSaldo={(cuenta) => setCuentaParaAjustar(cuenta)}
            onGastoDesdeCuenta={(cuenta) => {
              setGastoEditar(null);
              setCuentaParejaGastoInicial(cuenta.id);
              setModalGastoAbierto(true);
            }}
            onEditarCuenta={(cuenta) => {
              setCuentaEditar(cuenta);
              setModalCuentaAbierto(true);
            }}
            onEliminarCuenta={handleEliminarCuentaPareja}
          />

          <TarjetaPanel>
            <PanelHeader>
              <div>
                <h3>Últimos movimientos de {formatearPeriodoLegible(periodo)}</h3>
              </div>
              {movimientosDelPeriodoTodos.length > 0 && (
                <BtnSecundario type="button" onClick={() => setTab(TABS.MOVIMIENTOS)}>
                  Ver todos ({movimientosDelPeriodoTodos.length}) <FaArrowRight size={11} />
                </BtnSecundario>
              )}
            </PanelHeader>

            {movimientosDelPeriodoTodos.length === 0 ? (
              <EstadoVacio>
                <FaReceipt size={26} color="#b494f1" />
                <span>Aún no hay movimientos registrados en {formatearPeriodoLegible(periodo)}.</span>
              </EstadoVacio>
            ) : (
              <ListaItems>
                {movimientosDelPeriodoTodos.slice(0, 5).map(renderRenglonMovimiento)}
              </ListaItems>
            )}
          </TarjetaPanel>
        </>
      )}

      {/* TAB 2: MOVIMIENTOS */}
      {tab === TABS.MOVIMIENTOS && (
        <TarjetaPanel>
          <PanelHeader>
            <div>
              <h3>Movimientos de {formatearPeriodoLegible(periodo)}</h3>
            </div>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
              <SelectCampo
                value={filtroTipo}
                onChange={(e) => setFiltroTipo(e.target.value)}
                style={{ width: "auto", minWidth: "180px", fontSize: "13px" }}
                aria-label="Filtrar movimientos"
              >
                <option value="todos">Todos los tipos</option>
                <option value={TIPOS_MOVIMIENTO_PAREJA.GASTO}>Solo gastos</option>
                <option value={TIPOS_MOVIMIENTO_PAREJA.APORTE}>Solo aportes</option>
                <option value={TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO}>Solo reembolsos</option>
                <option value={TIPOS_MOVIMIENTO_PAREJA.RETIRO}>Solo retiros</option>
                <option value={TIPOS_MOVIMIENTO_PAREJA.AJUSTE}>Solo ajustes de saldo</option>
                <option value={TIPOS_MOVIMIENTO_PAREJA.TRASPASO}>Solo traspasos</option>
                <option value={TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION}>Solo liquidaciones</option>
              </SelectCampo>

              {previewCorte && (
                <BtnPrimario type="button" $tono="dorado" onClick={() => handleHacerCorte()} disabled={procesandoCorte}>
                  <FaCalendarCheck /> Hacer corte ({previewCorte.cantidadGastos})
                </BtnPrimario>
              )}
            </div>
          </PanelHeader>

          {movimientosDelPeriodo.length === 0 ? (
            <EstadoVacio>
              <FaReceipt size={28} color="#b494f1" />
              <span>Aún no hay movimientos registrados en {formatearPeriodoLegible(periodo)}.</span>
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", justifyContent: "center" }}>
                <BtnPrimario
                  type="button"
                  $tono="verde"
                  onClick={() => {
                    setMovimientoFondoEditar(null);
                    setModoAporte(TIPOS_MOVIMIENTO_PAREJA.APORTE);
                    setMiembroAporteInicial("");
                    setLiquidacionSugeridaModal(null);
                    setModalAporteAbierto(true);
                  }}
                >
                  <FaPiggyBank /> Subir aporte al fondo
                </BtnPrimario>
                <BtnPrimario
                  type="button"
                  onClick={() => {
                    setGastoEditar(null);
                    setCuentaParejaGastoInicial("");
                    setModalGastoAbierto(true);
                  }}
                >
                  <FaPlus /> Registrar gasto compartido
                </BtnPrimario>
              </div>
            </EstadoVacio>
          ) : (
            <ListaItems>
              {movimientosDelPeriodo.map(renderRenglonMovimiento)}
            </ListaItems>
          )}
        </TarjetaPanel>
      )}

      {/* TAB 3: CONCILIACIÓN */}
      {tab === TABS.CONCILIACION && (
        <>
          <TarjetaPanel>
            <PanelHeader>
              <div>
                <h3><FaBalanceScale color="var(--colorMorado)" /> Conciliación
                  <AyudaCorta>Aunque ganen diferente, cada quien aporta su porcentaje de salario y aquí ven al centavo cuánto del dinero en la cuenta compartida le pertenece a cada persona.</AyudaCorta>
                </h3>
              </div>
              {conciliacion.reembolsosPendientesFondo.length > 0 && (
                <BtnPrimario
                  type="button"
                  $tono="verde"
                  onClick={() => abrirReembolso()}
                >
                  <FaHandHoldingUsd /> Retirar reembolso
                </BtnPrimario>
              )}
              {conciliacion.transferenciaDirecta && (
                <BtnPrimario
                  type="button"
                  $tono="verde"
                  onClick={abrirLiquidacion}
                >
                  <FaHandHoldingUsd /> Saldar {formatoMoneda(conciliacion.transferenciaDirecta.monto)}
                </BtnPrimario>
              )}
            </PanelHeader>

            <GridDosColumnas>
              {miembros.map((m) => {
                const r = conciliacion.resumenPorMiembro[m.uid];
                const pctCumplido = r.aporteEsperado > 0
                  ? Math.min(100, (r.aportadoEnPeriodo / r.aporteEsperado) * 100)
                  : 100;
                const esMio = m.uid === usuario?.uid;

                return (
                  <TarjetaMiembro key={m.uid} $propio={esMio}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                      <strong style={{ fontSize: "15px", color: "#241842" }}>
                        {m.nombre}{esMio ? " (Tú)" : ""}
                      </strong>
                      <PillEstado $bg="#ede9fe" $color="#533b8f">
                        Peso de aporte: {r.proporcionAporte}%
                      </PillEstado>
                    </div>

                    <FilaMetrica>
                      <span>Salario configurado</span>
                      <strong>{formatoMoneda(r.salarioMensual)}</strong>
                    </FilaMetrica>
                    <FilaMetrica>
                      <span>Meta mensual ({r.porcentajeAporte}% de salario)</span>
                      <strong>{formatoMoneda(r.aporteEsperado)}</strong>
                    </FilaMetrica>
                    <FilaMetrica>
                      <span>Aportado en {formatearPeriodoLegible(periodo)}</span>
                      <strong style={{ color: "#006c67" }}>{formatoMoneda(r.aportadoEnPeriodo)}</strong>
                    </FilaMetrica>

                    {r.aporteEsperado > 0 && (
                      <div>
                        <BarraProgresoTrack>
                          <BarraProgresoFill
                            $pct={pctCumplido}
                            $color={r.faltanteAporteMes > 0 ? "#533b8f" : "#006c67"}
                          />
                        </BarraProgresoTrack>
                        <div style={{ fontSize: "11.5px", color: "#6b6182", marginTop: "4px" }}>
                          {r.faltanteAporteMes > 0
                            ? `Faltan ${formatoMoneda(r.faltanteAporteMes)} para completar su ${r.porcentajeAporte}% del mes`
                            : r.excedenteAporteMes > 0
                              ? `Completó su meta (+${formatoMoneda(r.excedenteAporteMes)} extra)`
                              : "Meta mensual completada al 100%"}
                        </div>
                      </div>
                    )}

                    <hr style={{ border: "none", borderTop: "1px solid #e9e4f5", margin: "2px 0" }} />

                    <FilaMetrica>
                      <span>Gastos que le tocaron en el mes</span>
                      <strong style={{ color: "#db2b39" }}>-{formatoMoneda(r.consumoEnPeriodo)}</strong>
                    </FilaMetrica>
                    <FilaMetrica $color={r.saldoEnFondo < 0 ? "#db2b39" : "#006c67"}>
                      <span>
                        {conciliacion.fondo.totalPorReembolsar > 0
                          ? "Saldo libre en el fondo (tras reembolsos)"
                          : "Saldo suyo disponible en el fondo común"}
                      </span>
                      <strong>{formatoMoneda(r.saldoEnFondo)}</strong>
                    </FilaMetrica>
                    {conciliacion.usaFondoCompartido ? (
                      <FilaMetrica $color={r.porRetirarDelFondo > 0 ? "#0f766e" : "#241842"}>
                        <span>Por retirar del fondo (pagos con tarjeta)</span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                          <strong>
                            {r.porRetirarDelFondo > 0 ? formatoMoneda(r.porRetirarDelFondo) : "Al corriente"}
                          </strong>
                          {r.porRetirarDelFondo > 0 && (
                            <BtnSecundario
                              type="button"
                              style={{ minHeight: "26px", fontSize: "11.5px", padding: "0 8px" }}
                              onClick={() => abrirReembolso(m.uid, r.porRetirarDelFondo)}
                            >
                              Retirar
                            </BtnSecundario>
                          )}
                        </span>
                      </FilaMetrica>
                    ) : (
                      <FilaMetrica $color={r.balanceDirecto > 0 ? "#006c67" : r.balanceDirecto < 0 ? "#db2b39" : "#241842"}>
                        <span>Balance por pagos con tarjeta personal</span>
                        <strong>
                          {r.balanceDirecto > 0
                            ? `A favor +${formatoMoneda(r.balanceDirecto)}`
                            : r.balanceDirecto < 0
                              ? `Debe ${formatoMoneda(Math.abs(r.balanceDirecto))}`
                              : "En $0"}
                        </strong>
                      </FilaMetrica>
                    )}
                  </TarjetaMiembro>
                );
              })}
            </GridDosColumnas>

            <CajaResumenModal>
              <strong>Comprobación de cuadre del fondo compartido</strong>
              <FilaMetrica>
                <span>Efectivo teórico en el fondo (Aportes − Gastos fondo − Retiros − Reembolsos)</span>
                <strong>{formatoMoneda(conciliacion.fondo.saldoTotal)}</strong>
              </FilaMetrica>
              {conciliacion.fondo.totalPorReembolsar > 0 && (
                <FilaMetrica $color="#0f766e">
                  <span>Pendiente por retirar (reembolsos de tarjetas personales)</span>
                  <strong>-{formatoMoneda(conciliacion.fondo.totalPorReembolsar)}</strong>
                </FilaMetrica>
              )}
              <FilaMetrica>
                <span>
                  {conciliacion.fondo.totalPorReembolsar > 0
                    ? `Saldo libre tras reembolsos (${miembros.map((m) => m.nombre.split(" ")[0]).join(" + ")})`
                    : `Suma de saldos propios (${miembros.map((m) => m.nombre.split(" ")[0]).join(" + ")})`}
                </span>
                <strong>
                  {formatoMoneda(
                    miembros.reduce(
                      (acc, m) => acc + (conciliacion.resumenPorMiembro[m.uid]?.saldoEnFondo || 0),
                      0,
                    ),
                  )}
                </strong>
              </FilaMetrica>
              {tieneCuentasCompartidas && resumenCuentas && (
                <FilaMetrica $color={resumenCuentas.estaCuadrado ? "#006c67" : "#b45309"}>
                  <span>Dinero real ubicado en cuentas compartidas ({resumenCuentas.cantidadCuentas})</span>
                  <strong>{formatoMoneda(resumenCuentas.saldoNetoCuentas)}</strong>
                </FilaMetrica>
              )}
            </CajaResumenModal>
          </TarjetaPanel>

          <TarjetaPanel>
            <PanelHeader>
              <div>
                <h3>Desglose por categoría ({formatearPeriodoLegible(periodo)})</h3>
              </div>
            </PanelHeader>

            {conciliacion.porCategoria.length === 0 ? (
              <EstadoVacio>No hay gastos registrados en este mes.</EstadoVacio>
            ) : (
              <TablaSimple>
                <table>
                  <thead>
                    <tr>
                      <th>Categoría</th>
                      <th>Gastos</th>
                      <th>Total</th>
                      {miembros.map((m) => (
                        <th key={m.uid}>Parte {m.nombre.split(" ")[0]}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {conciliacion.porCategoria.map((fila) => (
                      <tr key={fila.categoria}>
                        <td><BadgeCategoria categoria={fila.categoria} size="sm" /></td>
                        <td>{fila.cantidadGastos}</td>
                        <td><strong>{formatoMoneda(fila.total)}</strong></td>
                        {miembros.map((m) => (
                          <td key={m.uid}>{formatoMoneda(fila.porMiembro[m.uid] || 0)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TablaSimple>
            )}
          </TarjetaPanel>
        </>
      )}

      {/* TAB 4: CORTES Y PRECORTES */}
      {tab === TABS.CORTES && (
        <>
          <TarjetaPanel>
            <PanelHeader>
              <div>
                <h3><FaCalendarCheck color="var(--colorMorado)" /> Precorte y corte de {formatearPeriodoLegible(periodo)}
                  <AyudaCorta>Puedes hacer precortes parciales (por quincena o fecha de corte de tu tarjeta) para ver cuánto retirar del fondo hoy, o cerrar el corte completo del mes.</AyudaCorta>
                </h3>
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <BtnSecundario
                  type="button"
                  disabled={!previewCorteActivo || procesandoCorte}
                  onClick={() => handleHacerCorte({ forzarPrecorte: true })}
                >
                  <FaCalendarCheck /> {procesandoCorte ? "Guardando..." : "Guardar precorte"}
                </BtnSecundario>
                {!esModoPrecorte && (
                  <BtnPrimario
                    type="button"
                    $tono="dorado"
                    disabled={!previewCorte || procesandoCorte}
                    onClick={() => handleHacerCorte({ forzarPrecorte: false })}
                  >
                    <FaCalendarCheck /> {procesandoCorte ? "Cerrando corte..." : "Hacer corte del mes"}
                  </BtnPrimario>
                )}
              </div>
            </PanelHeader>

            {previewCorte && (
              <GridDosColumnas style={{ marginBottom: "12px" }}>
                <CampoGrupo>
                  <span>Cortar gastos hasta fecha (opcional para precorte)</span>
                  <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                    <InputCampo
                      type="date"
                      value={fechaHastaPrecorte}
                      onChange={(e) => setFechaHastaPrecorte(e.target.value)}
                    />
                    {fechaHastaPrecorte && (
                      <BtnSecundario
                        type="button"
                        style={{ minHeight: "36px", padding: "0 10px", fontSize: "12px" }}
                        onClick={() => setFechaHastaPrecorte("")}
                      >
                        Todo el mes
                      </BtnSecundario>
                    )}
                  </div>
                </CampoGrupo>
                <CampoGrupo>
                  <span>Etiqueta del precorte (opcional)</span>
                  <InputCampo
                    type="text"
                    placeholder="Ej. Precorte 1ª quincena, Corte TDC..."
                    value={etiquetaPrecorte}
                    onChange={(e) => setEtiquetaPrecorte(e.target.value)}
                    maxLength={60}
                  />
                </CampoGrupo>
              </GridDosColumnas>
            )}

            {!previewCorteActivo ? (
              <EstadoVacio>
                <FaCheckCircle size={24} color="#006c67" />
                <span>
                  {fechaHastaPrecorte
                    ? `No hay gastos sin cortar hasta ${fechaCortaLegible(fechaHastaPrecorte)}.`
                    : `No hay gastos pendientes de corte en ${formatearPeriodoLegible(periodo)}.`}
                </span>
              </EstadoVacio>
            ) : (
              <>
                <CajaResumenModal>
                  <FilaMetrica>
                    <span>
                      {esModoPrecorte
                        ? `Vista previa del precorte (${previewCorteActivo.cantidadGastos} gastos)`
                        : `Gastos listos para corte (${previewCorteActivo.cantidadGastos})`}
                    </span>
                    <strong>{formatoMoneda(previewCorteActivo.totalGastos)}</strong>
                  </FilaMetrica>
                  {miembros.map((m) => (
                    <FilaMetrica key={m.uid}>
                      <span>A devengar por {m.nombre}</span>
                      <strong>{formatoMoneda(previewCorteActivo.totalPorMiembro[m.uid] || 0)}</strong>
                    </FilaMetrica>
                  ))}
                  {previewCorteActivo.usaFondoCompartido && (previewCorteActivo.reembolsosSugeridos || []).length > 0 && (
                    <>
                      <hr style={{ border: "none", borderTop: "1px solid #e9e4f5", margin: "4px 0" }} />
                      <strong style={{ fontSize: "12.5px", color: "#0f766e" }}>
                        Por retirar del fondo en este {esModoPrecorte ? "precorte" : "corte"} (pagos con tarjeta):
                      </strong>
                      {previewCorteActivo.reembolsosSugeridos.map((item) => (
                        <FilaMetrica key={item.uid} $color="#0f766e">
                          <span>{item.nombre}</span>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                            <strong>{formatoMoneda(item.monto)}</strong>
                            <BtnSecundario
                              type="button"
                              style={{ minHeight: "26px", fontSize: "11.5px", padding: "0 8px" }}
                              onClick={() => abrirReembolso(
                                item.uid,
                                item.monto,
                                `Reembolso · ${previewCorteActivo.etiqueta}`,
                              )}
                            >
                              {item.uid === usuario?.uid ? "Jalar a mi cuenta" : "Retirar"}
                            </BtnSecundario>
                          </span>
                        </FilaMetrica>
                      ))}
                    </>
                  )}
                </CajaResumenModal>

                <TablaSimple>
                  <table>
                    <thead>
                      <tr>
                        <th>Categoría</th>
                        <th>Total</th>
                        {miembros.map((m) => (
                          <th key={m.uid}>{m.nombre.split(" ")[0]}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {previewCorteActivo.porCategoria.map((cat) => (
                        <tr key={cat.categoria}>
                          <td><BadgeCategoria categoria={cat.categoria} size="sm" /></td>
                          <td><strong>{formatoMoneda(cat.total)}</strong></td>
                          {miembros.map((m) => (
                            <td key={m.uid}>{formatoMoneda(cat.porMiembro[m.uid] || 0)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </TablaSimple>
              </>
            )}
          </TarjetaPanel>

          <TarjetaPanel>
            <PanelHeader>
              <div>
                <h3>Historial de cortes y devengos</h3>
              </div>
            </PanelHeader>

            {cortes.length === 0 ? (
              <EstadoVacio>Todavía no han realizado ningún corte mensual.</EstadoVacio>
            ) : (
              <ListaItems>
                {cortes.map((corte) => {
                  const miDevengo = corte.devengos?.[usuario?.uid];
                  const puedeDevengar = miDevengo?.estado === "pendiente";
                  const yaDevengado = miDevengo?.estado === "devengado";

                  return (
                    <TarjetaMiembro key={corte.id} $propio={puedeDevengar}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                        <div>
                          <strong style={{ fontSize: "15px", color: "#241842", display: "inline-flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                            {corte.esPrecorte ? corte.etiqueta : `Corte ${corte.etiqueta || formatearPeriodoLegible(corte.periodo)}`}
                            {corte.esPrecorte && (
                              <PillEstado $bg="#ede9fe" $color="#533b8f">Precorte</PillEstado>
                            )}
                          </strong>
                          <div style={{ fontSize: "12px", color: "#6b6182" }}>
                            {corte.cantidadGastos} gastos · Total {formatoMoneda(corte.totalGastos)}
                            {corte.fechaHastaISO && ` · Hasta ${fechaCortaLegible(corte.fechaHastaISO)}`}
                          </div>
                        </div>

                        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                          {conciliacion.usaFondoCompartido
                            && (corte.pagadoPersonalPorMiembro?.[usuario?.uid] || 0) > 0
                            && (conciliacion.resumenPorMiembro?.[usuario?.uid]?.porRetirarDelFondo || 0) > 0 && (
                              <BtnPrimario
                                type="button"
                                onClick={() => abrirReembolso(
                                  usuario.uid,
                                  Math.min(
                                    corte.pagadoPersonalPorMiembro[usuario.uid],
                                    conciliacion.resumenPorMiembro[usuario.uid].porRetirarDelFondo,
                                  ),
                                  `Reembolso · ${corte.etiqueta || formatearPeriodoLegible(corte.periodo)}`,
                                )}
                              >
                                <FaHandHoldingUsd /> Jalar a mi cuenta ({formatoMoneda(
                                  Math.min(
                                    corte.pagadoPersonalPorMiembro[usuario.uid],
                                    conciliacion.resumenPorMiembro[usuario.uid].porRetirarDelFondo,
                                  ),
                                )})
                              </BtnPrimario>
                            )}
                          {puedeDevengar && (
                            <BtnPrimario
                              type="button"
                              $tono="verde"
                              onClick={() => setCorteParaDevengar(corte)}
                            >
                              <FaCreditCard /> Devengar mi parte ({formatoMoneda(miDevengo.totalADevengar)})
                            </BtnPrimario>
                          )}
                          {yaDevengado && (
                            <BtnSecundario
                              type="button"
                              onClick={() => handleRevertirDevengo(corte)}
                            >
                              <FaUndo /> Revertir mi devengo
                            </BtnSecundario>
                          )}
                        </div>
                      </div>

                      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                        {miembros.map((m) => {
                          const dev = corte.devengos?.[m.uid];
                          const listo = dev?.estado === "devengado";
                          const sinCargo = dev?.estado === "sin_cargo";
                          return (
                            <PillEstado
                              key={m.uid}
                              $bg={listo ? "#d1fae5" : sinCargo ? "#f1f5f9" : "#fef3c7"}
                              $color={listo ? "#047857" : sinCargo ? "#475569" : "#92400e"}
                            >
                              {m.nombre.split(" ")[0]}: {formatoMoneda(corte.totalPorMiembro?.[m.uid] || 0)} ·{" "}
                              {listo
                                ? `Devengado en ${dev.cuentaNombre || "tarjeta"}`
                                : sinCargo
                                  ? "Sin cargo"
                                  : "Pendiente de devengar"}
                            </PillEstado>
                          );
                        })}
                      </div>

                      <TablaSimple>
                        <table>
                          <thead>
                            <tr>
                              <th>Categoría</th>
                              <th>Total</th>
                              {miembros.map((m) => (
                                <th key={m.uid}>{m.nombre.split(" ")[0]}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {(corte.porCategoria || []).map((cat) => (
                              <tr key={cat.categoria}>
                                <td><BadgeCategoria categoria={cat.categoria} size="sm" /></td>
                                <td><strong>{formatoMoneda(cat.total)}</strong></td>
                                {miembros.map((m) => (
                                  <td key={m.uid}>{formatoMoneda(cat.porMiembro?.[m.uid] || 0)}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </TablaSimple>
                    </TarjetaMiembro>
                  );
                })}
              </ListaItems>
            )}
          </TarjetaPanel>
        </>
      )}

      {/* TAB 5: CONFIGURACIÓN */}
      {tab === TABS.CONFIG && (
        <TarjetaPanel as="form" onSubmit={handleGuardarConfig}>
          <PanelHeader>
            <div>
              <h3><FaCog color="var(--colorMorado)" /> Ajustes de la pareja</h3>
            </div>
          </PanelHeader>

          <GridDosColumnas>
            <CampoGrupo>
              <span>Nombre del espacio</span>
              <InputCampo
                type="text"
                value={nombreEdit}
                onChange={(e) => setNombreEdit(e.target.value)}
                required
              />
            </CampoGrupo>

            <CampoGrupo>
              <span>Reparto por defecto de gastos nuevos</span>
              <SelectCampo value={reglaEdit} onChange={(e) => setReglaEdit(e.target.value)}>
                <option value={REGLAS_REPARTO.EQUITATIVO}>50% / 50% (Partes iguales)</option>
                <option value={REGLAS_REPARTO.PROPORCIONAL}>Proporcional al aporte (50% de cada salario)</option>
              </SelectCampo>
            </CampoGrupo>
          </GridDosColumnas>

          <GridDosColumnas>
            {miembros.map((m) => {
              const edit = salariosEdit[m.uid] || { nombre: m.nombre, salarioMensual: "", porcentajeAporte: "50" };
              const metaPreview = (Number(edit.salarioMensual) || 0) * ((Number(edit.porcentajeAporte) || 0) / 100);
              return (
                <TarjetaMiembro key={m.uid} $propio={m.uid === usuario?.uid}>
                  <strong>{m.nombre}{m.uid === usuario?.uid ? " (Tú)" : ""}</strong>
                  <CampoGrupo>
                    <span>Nombre visible</span>
                    <InputCampo
                      type="text"
                      value={edit.nombre}
                      onChange={(e) => setSalariosEdit((prev) => ({
                        ...prev,
                        [m.uid]: { ...edit, nombre: e.target.value },
                      }))}
                    />
                  </CampoGrupo>
                  <CampoGrupo>
                    <span>Salario mensual</span>
                    <InputCampo
                      type="number"
                      step="0.01"
                      min="0"
                      value={edit.salarioMensual}
                      onChange={(e) => setSalariosEdit((prev) => ({
                        ...prev,
                        [m.uid]: { ...edit, salarioMensual: e.target.value },
                      }))}
                    />
                  </CampoGrupo>
                  <CampoGrupo>
                    <span>% de salario que aporta al fondo</span>
                    <InputCampo
                      type="number"
                      step="1"
                      min="0"
                      max="100"
                      value={edit.porcentajeAporte}
                      onChange={(e) => setSalariosEdit((prev) => ({
                        ...prev,
                        [m.uid]: { ...edit, porcentajeAporte: e.target.value },
                      }))}
                    />
                  </CampoGrupo>
                  <span style={{ fontSize: "12px", color: "#5e5474" }}>
                    Aporte mensual esperado: <strong>{formatoMoneda(metaPreview)}</strong>
                  </span>
                </TarjetaMiembro>
              );
            })}
          </GridDosColumnas>

          {esperandoSegundo && (
            <CajaResumenModal>
              <strong>Enlazar a tu pareja</strong>
              <span>Código de invitación actual:</span>
              <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                <CodigoChip type="button" onClick={copiarCodigo}>
                  {pareja.codigoInvitacion} <FaCopy size={13} />
                </CodigoChip>
              </div>
              <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap", marginTop: "6px" }}>
                <div style={{ flex: "1 1 220px" }}>
                  <SearchableCollaboratorSelect
                    usuarios={usuariosDisponibles}
                    value={nuevoInvitadoUid}
                    onChange={setNuevoInvitadoUid}
                    placeholder="Invitar directamente por nombre o correo..."
                  />
                </div>
                <BtnSecundario
                  type="button"
                  disabled={!nuevoInvitadoUid}
                  onClick={handleEnviarNuevaInvitacion}
                >
                  <FaUserPlus /> Enviar invitación
                </BtnSecundario>
              </div>
            </CajaResumenModal>
          )}

          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
            <BtnPrimario type="button" $tono="rojo" onClick={handleEliminarEspacio}>
              <FaTrash /> Eliminar espacio
            </BtnPrimario>
            <BtnPrimario type="submit" disabled={guardandoConfig}>
              {guardandoConfig ? "Guardando..." : "Guardar configuración"}
            </BtnPrimario>
          </div>
        </TarjetaPanel>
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
        onRegistrarAporte={(uid) => {
          setMovimientoFondoEditar(null);
          setModoAporte(TIPOS_MOVIMIENTO_PAREJA.APORTE);
          setMiembroAporteInicial(uid || "");
          setLiquidacionSugeridaModal(null);
          setModalAporteAbierto(true);
        }}
        onEditarMovimiento={(mov) => {
          setMovimientoFondoEditar(mov);
          setLiquidacionSugeridaModal(null);
          setModalAporteAbierto(true);
        }}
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
        onRegistrarGastoDesdeCuenta={(cuenta) => {
          setGastoEditar(null);
          setCuentaParejaGastoInicial(cuenta.id);
          setModalGastoAbierto(true);
        }}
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
