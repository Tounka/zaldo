import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FaArrowDown,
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
  FaExchangeAlt,
  FaHandHoldingUsd,
  FaHeart,
  FaListUl,
  FaPiggyBank,
  FaPlus,
  FaReceipt,
  FaTrash,
  FaUndo,
  FaUserPlus,
  FaWallet,
} from "react-icons/fa";
import Swal from "sweetalert2";
import { useAppStore } from "../../stores/useAppStore";
import { H2 } from "../../componentes/genericos/titulos";
import { TopoCargando } from "../../componentes/topo/TopoCargando";
import { BadgeCategoria } from "../../funciones/utils/coloresCategorias";
import { fechaCortaLegible } from "../../funciones/utils/fechas";
import { useFormatoMoneda } from "../../funciones/utils/moneda";
import {
  ORIGENES_PAGO_PAREJA,
  REGLAS_REPARTO,
  TIPOS_MOVIMIENTO_PAREJA,
  calcularConciliacionPareja,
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
  eliminarEspacioPareja,
  eliminarMovimientoPareja,
  escucharCortesPareja,
  escucharMovimientosPareja,
  escucharPareja,
  invitarParejaEnEspacio,
  obtenerEstadoParejaUsuario,
} from "../../funciones/firebase/pareja";
import { obtenerUsuarios } from "../../funciones/firebase/usuario";
import { revertirDevengoCorte } from "../../funciones/devengarPareja";
import { SearchableCollaboratorSelect } from "../prestamos/selectorColaboradores";
import { VistaEnlacePareja } from "./VistaEnlacePareja";
import { ModalGastoPareja } from "./modales/ModalGastoPareja";
import { ModalAporteFondo } from "./modales/ModalAporteFondo";
import { ModalDevengarCorte } from "./modales/ModalDevengarCorte";
import {
  AccionesHeader,
  BannerAlerta,
  BannerTexto,
  BarraProgresoFill,
  BarraProgresoTrack,
  BarraTabs,
  BtnIconoPeriodo,
  BtnMini,
  BtnPrimario,
  BtnSecundario,
  CajaResumenModal,
  CampoGrupo,
  CardKpi,
  CodigoChip,
  ControlPeriodo,
  EstadoVacio,
  FilaMetrica,
  GridDosColumnas,
  GridKpis,
  GrupoAccionesMini,
  HeaderPrincipal,
  IconoMovimiento,
  InfoMovimiento,
  InputCampo,
  KpiDetalle,
  KpiEtiqueta,
  KpiIcono,
  KpiTop,
  KpiValor,
  LadoMonto,
  ListaItems,
  MetaMovimiento,
  MontoTexto,
  PaginaContenedor,
  PanelHeader,
  PillEstado,
  RenglonMovimiento,
  SelectCampo,
  Subtitulo,
  TabBtn,
  TablaSimple,
  TarjetaMiembro,
  TarjetaPanel,
  TextoPeriodo,
  TituloGrupo,
  TituloMovimiento,
} from "./estilos";

const TABS = {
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

export const PaginaParejaUx = () => {
  const { usuario, cuentas, setParejaActiva, setInvitacionesPareja } = useAppStore();
  const formatoMoneda = useFormatoMoneda();

  const [cargando, setCargando] = useState(true);
  const [parejaId, setParejaId] = useState(null);
  const [pareja, setPareja] = useState(null);
  const [invitaciones, setInvitaciones] = useState([]);
  const [movimientos, setMovimientos] = useState([]);
  const [cortes, setCortes] = useState([]);

  const [periodo, setPeriodo] = useState(obtenerPeriodoActualPareja());
  const [tab, setTab] = useState(TABS.MOVIMIENTOS);
  const [filtroTipo, setFiltroTipo] = useState("todos");

  // Modales
  const [modalGastoAbierto, setModalGastoAbierto] = useState(false);
  const [gastoEditar, setGastoEditar] = useState(null);
  const [modalAporteAbierto, setModalAporteAbierto] = useState(false);
  const [modoAporte, setModoAporte] = useState(TIPOS_MOVIMIENTO_PAREJA.APORTE);
  const [liquidacionSugeridaModal, setLiquidacionSugeridaModal] = useState(null);
  const [corteParaDevengar, setCorteParaDevengar] = useState(null);
  const [procesandoCorte, setProcesandoCorte] = useState(false);

  // Estado del formulario de configuración
  const [nombreEdit, setNombreEdit] = useState("");
  const [reglaEdit, setReglaEdit] = useState(REGLAS_REPARTO.EQUITATIVO);
  const [salariosEdit, setSalariosEdit] = useState({});
  const [guardandoConfig, setGuardandoConfig] = useState(false);
  const [usuariosDisponibles, setUsuariosDisponibles] = useState([]);
  const [nuevoInvitadoUid, setNuevoInvitadoUid] = useState("");

  const cargarEstadoInicial = useCallback(async () => {
    if (!usuario?.uid) return;
    setCargando(true);
    try {
      const { parejas, invitaciones: invs } = await obtenerEstadoParejaUsuario(
        usuario.uid,
        usuario.correo || usuario.email || "",
      );
      setInvitaciones(invs);
      setInvitacionesPareja(invs);
      if (parejas.length > 0) {
        setParejaId(parejas[0].id);
        setPareja(parejas[0]);
        setParejaActiva(parejas[0]);
      } else {
        setParejaId(null);
        setPareja(null);
        setParejaActiva(null);
      }
    } catch (error) {
      console.error("Error al cargar gastos en pareja:", error);
      Swal.fire({
        icon: "error",
        title: "No se pudo cargar",
        text: "Verifica tu conexión o los permisos de Firestore para el módulo de pareja.",
      });
    } finally {
      setCargando(false);
    }
  }, [usuario?.uid, usuario?.correo, usuario?.email, setInvitacionesPareja, setParejaActiva]);

  useEffect(() => {
    cargarEstadoInicial();
  }, [cargarEstadoInicial]);

  // Listeners en tiempo real mientras exista un espacio enlazado
  useEffect(() => {
    if (!parejaId) return undefined;
    const unsubPareja = escucharPareja(parejaId, (data) => {
      if (!data) {
        setPareja(null);
        setParejaId(null);
        setParejaActiva(null);
        return;
      }
      setPareja(data);
      setParejaActiva(data);
    });
    const unsubMovs = escucharMovimientosPareja(parejaId, setMovimientos);
    const unsubCortes = escucharCortesPareja(parejaId, setCortes);
    return () => {
      unsubPareja();
      unsubMovs();
      unsubCortes();
    };
  }, [parejaId, setParejaActiva]);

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

  const previewCorte = useMemo(() => (
    pareja
      ? construirResumenCorte({ pareja, movimientos, periodo, creadoPorUid: usuario?.uid })
      : null
  ), [pareja, movimientos, periodo, usuario?.uid]);

  const movimientosDelPeriodo = useMemo(() => {
    const lista = movimientos.filter(
      (m) => (m.periodo || extraerPeriodoDeFechaISO(m.fechaISO)) === periodo,
    );
    if (filtroTipo === "todos") return lista;
    return lista.filter((m) => m.tipo === filtroTipo);
  }, [movimientos, periodo, filtroTipo]);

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
    const { isConfirmed } = await Swal.fire({
      icon: "warning",
      title: "¿Eliminar este registro?",
      text: `${mov.nota || mov.tipo} por ${formatoMoneda(mov.monto)}${detalleZaldo}`,
      showCancelButton: true,
      confirmButtonText: "Sí, eliminar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#db2b39",
    });
    if (!isConfirmed) return;
    await eliminarMovimientoPareja(parejaId, mov.id);
  };

  const handleHacerCorte = async () => {
    if (!previewCorte) {
      Swal.fire({
        icon: "info",
        title: "Sin gastos pendientes",
        text: `No hay gastos sin cortar en ${formatearPeriodoLegible(periodo)}.`,
      });
      return;
    }

    const resumenLineas = miembros
      .map((m) => `<li><strong>${m.nombre}:</strong> ${formatoMoneda(previewCorte.totalPorMiembro[m.uid] || 0)}</li>`)
      .join("");

    const { isConfirmed } = await Swal.fire({
      icon: "question",
      title: `¿Hacer corte de ${previewCorte.etiqueta}?`,
      html: `
        <p style="font-size:13px;color:#444;">
          Se cerrarán <strong>${previewCorte.cantidadGastos} gastos</strong> por un total de
          <strong>${formatoMoneda(previewCorte.totalGastos)}</strong>:
        </p>
        <ul style="text-align:left;font-size:13px;margin:10px auto;max-width:260px;">${resumenLineas}</ul>
        <p style="font-size:12px;color:#666;">
          Después cada persona podrá devengar su parte en su tarjeta o cuenta personal de Zaldo.
        </p>
      `,
      showCancelButton: true,
      confirmButtonText: "Cerrar corte",
      cancelButtonText: "Cancelar",
    });

    if (!isConfirmed) return;

    setProcesandoCorte(true);
    try {
      const nuevoCorte = await crearCortePareja(parejaId, previewCorte);
      setTab(TABS.CORTES);

      if ((nuevoCorte.totalPorMiembro?.[usuario?.uid] || 0) > 0) {
        setCorteParaDevengar(nuevoCorte);
      } else {
        Swal.fire({
          icon: "success",
          title: "Corte cerrado",
          text: `El corte de ${nuevoCorte.etiqueta} se guardó correctamente.`,
        });
      }
    } catch (error) {
      console.error("Error al crear corte:", error);
      Swal.fire({ icon: "error", title: "Error", text: "No se pudo cerrar el corte del mes." });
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
      text: "Se borrarán todos los registros del fondo compartido y el historial de cortes. Los gastos ya devengados en tus tarjetas personales se conservan.",
      showCancelButton: true,
      confirmButtonText: "Sí, eliminar espacio",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#db2b39",
    });
    if (!isConfirmed) return;
    await eliminarEspacioPareja(parejaId);
    setParejaId(null);
    setPareja(null);
    setParejaActiva(null);
    setMovimientos([]);
    setCortes([]);
  };

  if (cargando) {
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
          onParejaLista={(nueva) => {
            setParejaId(nueva.id);
            setPareja(nueva);
            setParejaActiva(nueva);
          }}
          onRecargarEstado={cargarEstadoInicial}
        />
      </PaginaContenedor>
    );
  }

  const esperandoSegundo = miembros.length < 2;

  return (
    <PaginaContenedor>
      <HeaderPrincipal data-tour="pareja-header">
        <TituloGrupo>
          <H2 color="var(--colorMorado)" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <FaHeart /> {pareja.nombre || "Gastos en pareja"}
          </H2>
          <Subtitulo>
            {esperandoSegundo
              ? "Esperando a que tu pareja enlace su cuenta · Ya puedes empezar a configurar y registrar."
              : `Enlazado con ${miembros.map((m) => m.nombre).join(" y ")} · Reparto base ${ETIQUETAS_REPARTO[pareja.reglaRepartoPorDefecto] || "50/50"}`}
          </Subtitulo>
        </TituloGrupo>

        <AccionesHeader>
          <ControlPeriodo data-tour="pareja-periodo">
            <BtnIconoPeriodo
              type="button"
              aria-label="Mes anterior"
              onClick={() => setPeriodo((p) => desplazarPeriodoPareja(p, -1))}
            >
              <FaChevronLeft />
            </BtnIconoPeriodo>
            <TextoPeriodo>{formatearPeriodoLegible(periodo)}</TextoPeriodo>
            <BtnIconoPeriodo
              type="button"
              aria-label="Mes siguiente"
              onClick={() => setPeriodo((p) => desplazarPeriodoPareja(p, 1))}
            >
              <FaChevronRight />
            </BtnIconoPeriodo>
          </ControlPeriodo>

          <BtnPrimario
            type="button"
            $tono="verde"
            data-tour="pareja-btn-aporte"
            onClick={() => {
              setModoAporte(TIPOS_MOVIMIENTO_PAREJA.APORTE);
              setLiquidacionSugeridaModal(null);
              setModalAporteAbierto(true);
            }}
          >
            <FaPiggyBank /> Subir dinero
          </BtnPrimario>

          <BtnPrimario
            type="button"
            data-tour="pareja-btn-gasto"
            onClick={() => {
              setGastoEditar(null);
              setModalGastoAbierto(true);
            }}
          >
            <FaPlus /> Gasto compartido
          </BtnPrimario>
        </AccionesHeader>
      </HeaderPrincipal>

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

      {/* KPIs Principales */}
      <GridKpis data-tour="pareja-kpis">
        <CardKpi>
          <KpiTop>
            <KpiEtiqueta>Saldo en fondo compartido</KpiEtiqueta>
            <KpiIcono $bg="#d1fae5" $color="#006c67"><FaWallet /></KpiIcono>
          </KpiTop>
          <KpiValor $color={conciliacion.fondo.saldoTotal < 0 ? "#db2b39" : "#006c67"}>
            {formatoMoneda(conciliacion.fondo.saldoTotal)}
          </KpiValor>
          <KpiDetalle>
            {miembros.map((m) => {
              const r = conciliacion.resumenPorMiembro[m.uid];
              return (
                <span key={m.uid}>
                  {m.nombre}:{" "}
                  <strong style={{ color: r.saldoEnFondo < 0 ? "#db2b39" : "#241842" }}>
                    {formatoMoneda(r.saldoEnFondo)}
                  </strong>
                </span>
              );
            })}
          </KpiDetalle>
        </CardKpi>

        <CardKpi>
          <KpiTop>
            <KpiEtiqueta>Aportes de {formatearPeriodoLegible(periodo)}</KpiEtiqueta>
            <KpiIcono $bg="#ede9fe" $color="#533b8f"><FaPiggyBank /></KpiIcono>
          </KpiTop>
          <KpiValor>{formatoMoneda(conciliacion.periodoResumen.totalAportes)}</KpiValor>
          <KpiDetalle>
            <span>
              Meta (50% salarios): <strong>{formatoMoneda(conciliacion.periodoResumen.metaAportesMensual)}</strong>
            </span>
            {miembros.map((m) => {
              const r = conciliacion.resumenPorMiembro[m.uid];
              return (
                <span key={m.uid}>
                  {m.nombre}: {formatoMoneda(r.aportadoEnPeriodo)}
                  {r.aporteEsperado > 0 ? ` / ${formatoMoneda(r.aporteEsperado)}` : ""}
                </span>
              );
            })}
          </KpiDetalle>
        </CardKpi>

        <CardKpi>
          <KpiTop>
            <KpiEtiqueta>Gastos del mes</KpiEtiqueta>
            <KpiIcono $bg="#fee2e2" $color="#db2b39"><FaReceipt /></KpiIcono>
          </KpiTop>
          <KpiValor $color="#db2b39">{formatoMoneda(conciliacion.periodoResumen.totalGastos)}</KpiValor>
          <KpiDetalle>
            <span>
              {conciliacion.periodoResumen.cantidadGastos} gastos ·{" "}
              <strong>{conciliacion.periodoResumen.cantidadGastosPendientesCorte}</strong> sin corte
            </span>
            {miembros.map((m) => {
              const r = conciliacion.resumenPorMiembro[m.uid];
              return (
                <span key={m.uid}>
                  Parte {m.nombre}: <strong>{formatoMoneda(r.consumoEnPeriodo)}</strong>
                </span>
              );
            })}
          </KpiDetalle>
        </CardKpi>

        <CardKpi>
          <KpiTop>
            <KpiEtiqueta>Conciliación directa</KpiEtiqueta>
            <KpiIcono $bg="#fef3c7" $color="#b45309"><FaBalanceScale /></KpiIcono>
          </KpiTop>
          {conciliacion.transferenciaDirecta ? (
            <>
              <KpiValor $color="#b45309">
                {formatoMoneda(conciliacion.transferenciaDirecta.monto)}
              </KpiValor>
              <KpiDetalle>
                <span>
                  <strong>{conciliacion.transferenciaDirecta.deNombre}</strong> le debe a{" "}
                  <strong>{conciliacion.transferenciaDirecta.paraNombre}</strong> por gastos con tarjeta personal.
                </span>
              </KpiDetalle>
            </>
          ) : conciliacion.reposicionesFondo.length > 0 ? (
            <>
              <KpiValor $color="#db2b39">
                {formatoMoneda(conciliacion.reposicionesFondo[0].monto)}
              </KpiValor>
              <KpiDetalle>
                <span>
                  <strong>{conciliacion.reposicionesFondo[0].nombre}</strong> tiene saldo negativo en el fondo común.
                </span>
              </KpiDetalle>
            </>
          ) : (
            <>
              <KpiValor $color="#006c67">Al corriente</KpiValor>
              <KpiDetalle>
                <span>Sin deudas pendientes por pagos personales ni déficits en el fondo.</span>
              </KpiDetalle>
            </>
          )}
        </CardKpi>
      </GridKpis>

      {/* Navegación por pestañas */}
      <BarraTabs data-tour="pareja-tabs">
        <TabBtn type="button" $activo={tab === TABS.MOVIMIENTOS} onClick={() => setTab(TABS.MOVIMIENTOS)}>
          <FaListUl /> Movimientos
        </TabBtn>
        <TabBtn type="button" $activo={tab === TABS.CONCILIACION} onClick={() => setTab(TABS.CONCILIACION)}>
          <FaBalanceScale /> Conciliación
        </TabBtn>
        <TabBtn type="button" $activo={tab === TABS.CORTES} onClick={() => setTab(TABS.CORTES)}>
          <FaCalendarCheck /> Cortes y Devengos
          {cortesPendientesMios.length > 0 && (
            <PillEstado $bg="#fef3c7" $color="#92400e">{cortesPendientesMios.length}</PillEstado>
          )}
        </TabBtn>
        <TabBtn type="button" $activo={tab === TABS.CONFIG} onClick={() => setTab(TABS.CONFIG)}>
          <FaCog /> Configuración
        </TabBtn>
      </BarraTabs>

      {/* TAB 1: MOVIMIENTOS */}
      {tab === TABS.MOVIMIENTOS && (
        <TarjetaPanel>
          <PanelHeader>
            <div>
              <h3>Movimientos de {formatearPeriodoLegible(periodo)}</h3>
              <p>Aportes al fondo común, gastos compartidos y liquidaciones del mes.</p>
            </div>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
              <SelectCampo
                value={filtroTipo}
                onChange={(e) => setFiltroTipo(e.target.value)}
                style={{ width: "auto", minHeight: "36px", fontSize: "12.5px" }}
                aria-label="Filtrar movimientos"
              >
                <option value="todos">Todos los tipos</option>
                <option value={TIPOS_MOVIMIENTO_PAREJA.GASTO}>Solo gastos</option>
                <option value={TIPOS_MOVIMIENTO_PAREJA.APORTE}>Solo aportes</option>
                <option value={TIPOS_MOVIMIENTO_PAREJA.RETIRO}>Solo retiros</option>
                <option value={TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION}>Solo liquidaciones</option>
              </SelectCampo>

              {previewCorte && (
                <BtnPrimario type="button" $tono="dorado" onClick={handleHacerCorte} disabled={procesandoCorte}>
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
                    setModoAporte(TIPOS_MOVIMIENTO_PAREJA.APORTE);
                    setModalAporteAbierto(true);
                  }}
                >
                  <FaPiggyBank /> Subir aporte al fondo
                </BtnPrimario>
                <BtnPrimario
                  type="button"
                  onClick={() => {
                    setGastoEditar(null);
                    setModalGastoAbierto(true);
                  }}
                >
                  <FaPlus /> Registrar gasto compartido
                </BtnPrimario>
              </div>
            </EstadoVacio>
          ) : (
            <ListaItems>
              {movimientosDelPeriodo.map((mov) => {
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
                            ? `Pagó ${nombresPorUid[mov.pagadoPorUid] || "uno"}${mov.cuentaPersonalNombre ? ` (${mov.cuentaPersonalNombre})` : " (personal)"}`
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
              })}
            </ListaItems>
          )}
        </TarjetaPanel>
      )}

      {/* TAB 2: CONCILIACIÓN */}
      {tab === TABS.CONCILIACION && (
        <>
          <TarjetaPanel>
            <PanelHeader>
              <div>
                <h3><FaBalanceScale color="var(--colorMorado)" /> Conciliación individual y del fondo común</h3>
                <p>
                  Aunque ganen diferente, cada quien aporta su porcentaje de salario y aquí ven al centavo cuánto del dinero en la cuenta compartida le pertenece a cada persona.
                </p>
              </div>
              {conciliacion.transferenciaDirecta && (
                <BtnPrimario
                  type="button"
                  $tono="verde"
                  onClick={() => {
                    setModoAporte(TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION);
                    setLiquidacionSugeridaModal(conciliacion.transferenciaDirecta);
                    setModalAporteAbierto(true);
                  }}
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
                      <span>Saldo suyo disponible en el fondo común</span>
                      <strong>{formatoMoneda(r.saldoEnFondo)}</strong>
                    </FilaMetrica>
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
                  </TarjetaMiembro>
                );
              })}
            </GridDosColumnas>

            <CajaResumenModal>
              <strong>Comprobación de cuadre del fondo compartido</strong>
              <FilaMetrica>
                <span>Aportes acumulados - Gastos del fondo - Retiros</span>
                <strong>{formatoMoneda(conciliacion.fondo.saldoTotal)}</strong>
              </FilaMetrica>
              <FilaMetrica>
                <span>Suma de saldos propios ({miembros.map((m) => m.nombre.split(" ")[0]).join(" + ")})</span>
                <strong>
                  {formatoMoneda(
                    miembros.reduce(
                      (acc, m) => acc + (conciliacion.resumenPorMiembro[m.uid]?.saldoEnFondo || 0),
                      0,
                    ),
                  )}
                </strong>
              </FilaMetrica>
            </CajaResumenModal>
          </TarjetaPanel>

          <TarjetaPanel>
            <PanelHeader>
              <div>
                <h3>Desglose por categoría ({formatearPeriodoLegible(periodo)})</h3>
                <p>Cuánto se gastó en cada categoría y cuánto le corresponde a cada persona.</p>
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

      {/* TAB 3: CORTES Y DEVENGOS */}
      {tab === TABS.CORTES && (
        <>
          <TarjetaPanel>
            <PanelHeader>
              <div>
                <h3><FaCalendarCheck color="var(--colorMorado)" /> Corte pendiente de {formatearPeriodoLegible(periodo)}</h3>
                <p>
                  Al cerrar el corte, los gastos compartidos se agrupan por categoría para que cada quien los devengue en su tarjeta/cuenta personal.
                </p>
              </div>
              <BtnPrimario
                type="button"
                $tono="dorado"
                disabled={!previewCorte || procesandoCorte}
                onClick={handleHacerCorte}
              >
                <FaCalendarCheck /> {procesandoCorte ? "Cerrando corte..." : "Hacer corte del mes"}
              </BtnPrimario>
            </PanelHeader>

            {!previewCorte ? (
              <EstadoVacio>
                <FaCheckCircle size={24} color="#006c67" />
                <span>No hay gastos pendientes de corte en {formatearPeriodoLegible(periodo)}.</span>
              </EstadoVacio>
            ) : (
              <>
                <CajaResumenModal>
                  <FilaMetrica>
                    <span>Gastos listos para corte ({previewCorte.cantidadGastos})</span>
                    <strong>{formatoMoneda(previewCorte.totalGastos)}</strong>
                  </FilaMetrica>
                  {miembros.map((m) => (
                    <FilaMetrica key={m.uid}>
                      <span>A devengar por {m.nombre}</span>
                      <strong>{formatoMoneda(previewCorte.totalPorMiembro[m.uid] || 0)}</strong>
                    </FilaMetrica>
                  ))}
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
                      {previewCorte.porCategoria.map((cat) => (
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
                <p>Cada persona devenga su parte en su propia cuenta/tarjeta de Zaldo.</p>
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
                          <strong style={{ fontSize: "15px", color: "#241842" }}>
                            Corte {corte.etiqueta || formatearPeriodoLegible(corte.periodo)}
                          </strong>
                          <div style={{ fontSize: "12px", color: "#6b6182" }}>
                            {corte.cantidadGastos} gastos · Total {formatoMoneda(corte.totalGastos)}
                          </div>
                        </div>

                        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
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

                      {/* Estado de devengo de cada integrante */}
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

      {/* TAB 4: CONFIGURACIÓN */}
      {tab === TABS.CONFIG && (
        <TarjetaPanel as="form" onSubmit={handleGuardarConfig}>
          <PanelHeader>
            <div>
              <h3><FaCog color="var(--colorMorado)" /> Configuración de la pareja</h3>
              <p>Ajusta los salarios mensuales, el % de aporte (50% por defecto) y la regla de reparto.</p>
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
        }}
        parejaId={parejaId}
        miembros={miembros}
        miUid={usuario?.uid}
        cuentasUsuario={cuentas}
        reglaPorDefecto={pareja.reglaRepartoPorDefecto}
        periodoActual={periodo}
        gastoEditar={gastoEditar}
      />

      <ModalAporteFondo
        isOpen={modalAporteAbierto}
        onClose={() => setModalAporteAbierto(false)}
        parejaId={parejaId}
        miembros={miembros}
        resumenPorMiembro={conciliacion?.resumenPorMiembro}
        miUid={usuario?.uid}
        cuentasUsuario={cuentas}
        cuentaAportePreferidaId={miPerfilPareja.cuentaAporteId || ""}
        periodoActual={periodo}
        modoInicial={modoAporte}
        liquidacionSugerida={liquidacionSugeridaModal}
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
    </PaginaContenedor>
  );
};
