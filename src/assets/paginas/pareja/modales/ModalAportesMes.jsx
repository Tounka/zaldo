import { useMemo, useState } from "react";
import {
  FaArrowDown,
  FaArrowUp,
  FaChevronLeft,
  FaChevronRight,
  FaCreditCard,
  FaEdit,
  FaPiggyBank,
  FaReceipt,
  FaUsers,
} from "react-icons/fa";
import {
  ModalGenerico,
  ModalEncabezado,
  ModalBannerAside,
  ContenedorFormularioGenerico,
} from "../../../componentes/Modales/ModalGenerico";
import { BadgeCategoria } from "../../../funciones/utils/coloresCategorias";
import { fechaCortaLegible } from "../../../funciones/utils/fechas";
import { useFormatoMoneda } from "../../../funciones/utils/moneda";
import {
  TIPOS_MOVIMIENTO_PAREJA,
  construirResumenAportesMes,
  desplazarPeriodoPareja,
} from "../../../funciones/parejaCalculos";
import {
  BarraComparativaSegmento,
  BarraComparativaTrack,
  BarraProgresoFill,
  BarraProgresoTrack,
  BtnMini,
  BtnPrimario,
  BtnSecundario,
  CajaResumenModal,
  ChipFechaPareja,
  ControlPeriodoBanner,
  EstadoVacio,
  FilaMetrica,
  GridDosColumnas,
  GrupoAccionesMini,
  IconoMovimiento,
  InfoMovimiento,
  LadoMonto,
  ListaItems,
  MetaMovimiento,
  MontoAporteDestacado,
  MontoTexto,
  PillEstado,
  PuntoColor,
  RenglonMovimiento,
  TarjetaMiembro,
  TituloMovimiento,
} from "../estilos";

const COLORES_MIEMBRO = ["#533b8f", "#059669", "#0891b2", "#d97706"];

export const ModalAportesMes = ({
  isOpen,
  onClose,
  pareja,
  movimientos = [],
  periodo,
  onCambiarPeriodo,
  miUid,
  onRegistrarAporte,
  onEditarMovimiento,
}) => {
  const formatoMoneda = useFormatoMoneda();
  const [vista, setVista] = useState("fondo"); // "fondo" | "total"
  const [filtroMiembroUid, setFiltroMiembroUid] = useState("todos");

  const resumen = useMemo(() => (
    pareja
      ? construirResumenAportesMes({ pareja, movimientos, periodo })
      : null
  ), [pareja, movimientos, periodo]);

  const nombresPorUid = useMemo(() => (
    Object.fromEntries((resumen?.porMiembro || []).map((m) => [m.uid, m.nombre]))
  ), [resumen]);

  const hayPagosPersonales = (resumen?.totalPagadoPersonal || 0) > 0;
  const vistaActiva = vista === "total" && hayPagosPersonales ? "total" : "fondo";

  const detalleFiltrado = useMemo(() => {
    if (!resumen) return [];
    const base = vistaActiva === "total"
      ? [
        ...resumen.aportesDetalle,
        ...resumen.pagosPersonalesDetalle,
      ].sort((a, b) => String(b.fechaISO || "").localeCompare(String(a.fechaISO || "")))
      : resumen.aportesDetalle;

    if (filtroMiembroUid === "todos") return base;
    return base.filter((mov) => {
      if (mov.tipo === TIPOS_MOVIMIENTO_PAREJA.GASTO) {
        return mov.pagadoPorUid === filtroMiembroUid;
      }
      return mov.miembroUid === filtroMiembroUid;
    });
  }, [resumen, vistaActiva, filtroMiembroUid]);

  if (!resumen) return null;

  const totalBarra = vistaActiva === "total"
    ? resumen.totalDesembolsadoMes
    : resumen.totalAportesFondo;

  return (
    <ModalGenerico isOpen={isOpen} onClose={onClose} wide maxAncho="820px">
      <ContenedorFormularioGenerico>
        <ModalEncabezado
          icon={<FaUsers />}
          title={`Aportes de ${resumen.etiqueta}`}
          description="Revisa cuánto lleva aportado cada persona en el mes, qué tanto falta de su meta y el historial de depósitos."
          tone="primary"
        >
          {onCambiarPeriodo && (
            <ModalBannerAside>
              <ControlPeriodoBanner>
                <button
                  type="button"
                  aria-label="Mes anterior"
                  onClick={() => onCambiarPeriodo(desplazarPeriodoPareja(periodo, -1))}
                >
                  <FaChevronLeft size={11} />
                </button>
                <span>{resumen.etiqueta}</span>
                <button
                  type="button"
                  aria-label="Mes siguiente"
                  onClick={() => onCambiarPeriodo(desplazarPeriodoPareja(periodo, 1))}
                >
                  <FaChevronRight size={11} />
                </button>
              </ControlPeriodoBanner>
            </ModalBannerAside>
          )}
        </ModalEncabezado>

        {/* Resumen global y barra comparativa entre personas */}
        <CajaResumenModal style={{ gap: "10px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
            <div>
              <strong style={{ fontSize: "13.5px", color: "#241842" }}>
                {vistaActiva === "total"
                  ? "Total puesto entre ambos en el mes (fondo + tarjetas personales)"
                  : "Aportes al fondo común del mes"}
              </strong>
              <div style={{ fontSize: "12px", color: "#5e5474", marginTop: "2px" }}>
                {vistaActiva === "total" ? (
                  <>
                    Fondo neto: <strong>{formatoMoneda(resumen.totalAportesNetosFondo)}</strong>
                    {" · "}
                    Tarjetas personales: <strong>{formatoMoneda(resumen.totalPagadoPersonal)}</strong>
                  </>
                ) : resumen.metaMensualTotal > 0 ? (
                  <>
                    Meta conjunta: <strong>{formatoMoneda(resumen.metaMensualTotal)}</strong>
                    {" · "}
                    {resumen.faltanteGlobal > 0
                      ? `Faltan ${formatoMoneda(resumen.faltanteGlobal)} (${resumen.porcentajeMetaGlobal}%)`
                      : `Meta mensual alcanzada (${resumen.porcentajeMetaGlobal}%)`}
                  </>
                ) : (
                  "Configura los salarios en Configuración para ver una meta mensual automática."
                )}
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <strong style={{ fontSize: "20px", color: "#006c67" }}>
                {formatoMoneda(totalBarra)}
              </strong>
            </div>
          </div>

          {hayPagosPersonales && (
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
              <ChipFechaPareja
                type="button"
                $activo={vistaActiva === "fondo"}
                onClick={() => setVista("fondo")}
              >
                <FaPiggyBank style={{ marginRight: "5px", verticalAlign: "-1px" }} />
                Solo aportes al fondo
              </ChipFechaPareja>
              <ChipFechaPareja
                type="button"
                $activo={vistaActiva === "total"}
                onClick={() => setVista("total")}
              >
                <FaCreditCard style={{ marginRight: "5px", verticalAlign: "-1px" }} />
                Fondo + pagos con tarjeta personal
              </ChipFechaPareja>
            </div>
          )}

          {/* Barra comparativa de participación */}
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <BarraComparativaTrack>
              {resumen.porMiembro.map((m, idx) => {
                const pct = vistaActiva === "total"
                  ? m.participacionTotalMesPct
                  : m.participacionAportesPct;
                return (
                  <BarraComparativaSegmento
                    key={m.uid}
                    $pct={pct}
                    $color={COLORES_MIEMBRO[idx % COLORES_MIEMBRO.length]}
                    title={`${m.nombre}: ${pct}%`}
                  />
                );
              })}
            </BarraComparativaTrack>

            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", fontSize: "12px" }}>
              {resumen.porMiembro.map((m, idx) => {
                const color = COLORES_MIEMBRO[idx % COLORES_MIEMBRO.length];
                const pct = vistaActiva === "total"
                  ? m.participacionTotalMesPct
                  : m.participacionAportesPct;
                const montoMostrar = vistaActiva === "total"
                  ? m.totalDesembolsadoMes
                  : m.aportadoFondo;
                return (
                  <span
                    key={m.uid}
                    style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: "#2f2349" }}
                  >
                    <PuntoColor $color={color} />
                    <strong>{m.primerNombre}:</strong> {formatoMoneda(montoMostrar)} ({pct}%)
                  </span>
                );
              })}
            </div>
          </div>
        </CajaResumenModal>

        {/* Tarjetas por persona */}
        <GridDosColumnas>
          {resumen.porMiembro.map((m, idx) => {
            const color = COLORES_MIEMBRO[idx % COLORES_MIEMBRO.length];
            const esMio = m.uid === miUid;
            const cumplioMeta = m.aporteEsperado > 0 && m.faltanteMeta <= 0;
            const sinAportes = m.aportadoFondo <= 0;

            let badgeBg = "#ede9fe";
            let badgeColor = "#533b8f";
            let badgeTexto = `${m.porcentajeMeta}% de su meta`;

            if (m.aporteEsperado <= 0) {
              badgeBg = m.aportadoFondo > 0 ? "#d1fae5" : "#f1f5f9";
              badgeColor = m.aportadoFondo > 0 ? "#047857" : "#475569";
              badgeTexto = m.aportadoFondo > 0 ? `${m.cantidadAportes} aporte${m.cantidadAportes === 1 ? "" : "s"}` : "Sin aportes";
            } else if (cumplioMeta) {
              badgeBg = "#d1fae5";
              badgeColor = "#047857";
              badgeTexto = m.excedenteMeta > 0 ? "Meta superada" : "Meta completada";
            } else if (sinAportes) {
              badgeBg = "#fee2e2";
              badgeColor = "#b91c1c";
              badgeTexto = "Sin aportes aún";
            }

            const montoHero = vistaActiva === "total" ? m.totalDesembolsadoMes : m.aportadoFondo;

            return (
              <TarjetaMiembro key={m.uid} $propio={esMio}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "7px", minWidth: 0 }}>
                    <PuntoColor $color={color} />
                    <strong style={{ fontSize: "14.5px", color: "#241842" }}>
                      {m.nombre}{esMio ? " (Tú)" : ""}
                    </strong>
                  </div>
                  <PillEstado $bg={badgeBg} $color={badgeColor}>
                    {badgeTexto}
                  </PillEstado>
                </div>

                <div>
                  <MontoAporteDestacado $color={montoHero > 0 ? "#006c67" : "#64748b"}>
                    {formatoMoneda(montoHero)}
                  </MontoAporteDestacado>
                  <div style={{ fontSize: "12px", color: "#675e7c", marginTop: "2px" }}>
                    {vistaActiva === "total"
                      ? "Total puesto en el mes (fondo neto + pagos personales)"
                      : m.aporteEsperado > 0
                        ? `de ${formatoMoneda(m.aporteEsperado)} esperados (${m.porcentajeAporte}% de su salario)`
                        : "Aportado al fondo común este mes"}
                  </div>
                </div>

                {m.aporteEsperado > 0 && (
                  <div>
                    <BarraProgresoTrack>
                      <BarraProgresoFill
                        $pct={Math.min(100, m.porcentajeMeta)}
                        $color={cumplioMeta ? "#059669" : color}
                      />
                    </BarraProgresoTrack>
                    <div style={{ fontSize: "11.5px", color: "#5e5474", marginTop: "4px", fontWeight: 600 }}>
                      {m.faltanteMeta > 0
                        ? `Le faltan ${formatoMoneda(m.faltanteMeta)} para completar su meta del mes`
                        : m.excedenteMeta > 0
                          ? `Completó su meta (+${formatoMoneda(m.excedenteMeta)} extra)`
                          : "Completó su meta mensual al 100%"}
                    </div>
                  </div>
                )}

                <hr style={{ border: "none", borderTop: "1px solid #e9e4f5", margin: "2px 0" }} />

                <FilaMetrica>
                  <span>
                    Aportes al fondo ({m.cantidadAportes})
                  </span>
                  <strong style={{ color: "#006c67" }}>{formatoMoneda(m.aportadoFondo)}</strong>
                </FilaMetrica>

                {m.retirosFondo > 0 && (
                  <FilaMetrica>
                    <span>Retiros del fondo ({m.cantidadRetiros})</span>
                    <strong style={{ color: "#b45309" }}>-{formatoMoneda(m.retirosFondo)}</strong>
                  </FilaMetrica>
                )}

                <FilaMetrica>
                  <span>
                    Pagado con tarjeta personal ({m.cantidadPagosPersonal})
                  </span>
                  <strong>{formatoMoneda(m.pagadoPersonal)}</strong>
                </FilaMetrica>

                {(m.liquidacionesEnviadasMes > 0 || m.liquidacionesRecibidasMes > 0) && (
                  <FilaMetrica>
                    <span>Liquidaciones netas del mes</span>
                    <strong>
                      {formatoMoneda(m.liquidacionesEnviadasMes - m.liquidacionesRecibidasMes)}
                    </strong>
                  </FilaMetrica>
                )}

                <FilaMetrica>
                  <span>Total puesto en el mes</span>
                  <strong style={{ color: "#241842" }}>{formatoMoneda(m.totalDesembolsadoMes)}</strong>
                </FilaMetrica>

                <FilaMetrica>
                  <span>Parte de gastos que le tocó</span>
                  <strong style={{ color: "#db2b39" }}>-{formatoMoneda(m.consumoMes)}</strong>
                </FilaMetrica>

                {onRegistrarAporte && (
                  <BtnPrimario
                    type="button"
                    $tono="verde"
                    style={{ width: "100%", marginTop: "4px", minHeight: "36px", fontSize: "12.5px" }}
                    onClick={() => onRegistrarAporte(m.uid)}
                  >
                    <FaPiggyBank />
                    {m.faltanteMeta > 0
                      ? `Subir aporte de ${m.primerNombre} (faltan ${formatoMoneda(m.faltanteMeta)})`
                      : `Subir aporte de ${m.primerNombre}`}
                  </BtnPrimario>
                )}
              </TarjetaMiembro>
            );
          })}
        </GridDosColumnas>

        {/* Historial de aportes del mes */}
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
            <strong style={{ fontSize: "13.5px", color: "#241842" }}>
              {vistaActiva === "total"
                ? `Detalle de aportes y pagos personales (${detalleFiltrado.length})`
                : `Aportes al fondo en ${resumen.etiqueta} (${detalleFiltrado.length})`}
            </strong>

            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
              <ChipFechaPareja
                type="button"
                $activo={filtroMiembroUid === "todos"}
                onClick={() => setFiltroMiembroUid("todos")}
              >
                Todos
              </ChipFechaPareja>
              {resumen.porMiembro.map((m) => (
                <ChipFechaPareja
                  key={m.uid}
                  type="button"
                  $activo={filtroMiembroUid === m.uid}
                  onClick={() => setFiltroMiembroUid(m.uid)}
                >
                  {m.primerNombre}
                </ChipFechaPareja>
              ))}
            </div>
          </div>

          {detalleFiltrado.length === 0 ? (
            <EstadoVacio style={{ padding: "18px 12px" }}>
              <FaPiggyBank size={22} color="#b494f1" />
              <span>
                {filtroMiembroUid === "todos"
                  ? `Todavía no hay aportes registrados en ${resumen.etiqueta}.`
                  : `${nombresPorUid[filtroMiembroUid] || "Esta persona"} aún no tiene movimientos en esta vista durante ${resumen.etiqueta}.`}
              </span>
            </EstadoVacio>
          ) : (
            <ListaItems style={{ maxHeight: "240px", overflowY: "auto", paddingRight: "2px" }}>
              {detalleFiltrado.map((mov) => {
                if (mov.tipo === TIPOS_MOVIMIENTO_PAREJA.APORTE) {
                  return (
                    <RenglonMovimiento key={mov.id} style={{ padding: "10px 12px" }}>
                      <IconoMovimiento $bg="#d1fae5" $color="#006c67" style={{ width: "32px", height: "32px", fontSize: "13px" }}>
                        <FaArrowUp />
                      </IconoMovimiento>
                      <InfoMovimiento>
                        <TituloMovimiento style={{ fontSize: "13px" }}>
                          Aporte al fondo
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
                        <MontoTexto $color="#006c67" style={{ fontSize: "14px" }}>
                          +{formatoMoneda(mov.monto)}
                        </MontoTexto>
                        {onEditarMovimiento && (
                          <GrupoAccionesMini>
                            <BtnMini
                              type="button"
                              title="Editar aporte"
                              onClick={() => onEditarMovimiento(mov)}
                            >
                              <FaEdit />
                            </BtnMini>
                          </GrupoAccionesMini>
                        )}
                      </LadoMonto>
                    </RenglonMovimiento>
                  );
                }

                if (mov.tipo === TIPOS_MOVIMIENTO_PAREJA.RETIRO) {
                  return (
                    <RenglonMovimiento key={mov.id} style={{ padding: "10px 12px" }}>
                      <IconoMovimiento $bg="#fef3c7" $color="#b45309" style={{ width: "32px", height: "32px", fontSize: "13px" }}>
                        <FaArrowDown />
                      </IconoMovimiento>
                      <InfoMovimiento>
                        <TituloMovimiento style={{ fontSize: "13px" }}>
                          Retiro del fondo
                          <PillEstado $bg="#fef3c7" $color="#92400e">
                            {nombresPorUid[mov.miembroUid] || "Integrante"}
                          </PillEstado>
                        </TituloMovimiento>
                        <MetaMovimiento>
                          <span>{fechaCortaLegible(mov.fechaISO)}</span>
                          {mov.nota && <span>· {mov.nota}</span>}
                        </MetaMovimiento>
                      </InfoMovimiento>
                      <LadoMonto>
                        <MontoTexto $color="#b45309" style={{ fontSize: "14px" }}>
                          -{formatoMoneda(mov.monto)}
                        </MontoTexto>
                        {onEditarMovimiento && (
                          <GrupoAccionesMini>
                            <BtnMini
                              type="button"
                              title="Editar retiro"
                              onClick={() => onEditarMovimiento(mov)}
                            >
                              <FaEdit />
                            </BtnMini>
                          </GrupoAccionesMini>
                        )}
                      </LadoMonto>
                    </RenglonMovimiento>
                  );
                }

                return (
                  <RenglonMovimiento key={mov.id} style={{ padding: "10px 12px" }}>
                    <IconoMovimiento $bg="#ede9fe" $color="#533b8f" style={{ width: "32px", height: "32px", fontSize: "13px" }}>
                      <FaReceipt />
                    </IconoMovimiento>
                    <InfoMovimiento>
                      <TituloMovimiento style={{ fontSize: "13px" }}>
                        <BadgeCategoria categoria={mov.categoria} size="sm" />
                        <span>{mov.nota || "Gasto pagado con tarjeta personal"}</span>
                        <PillEstado $bg="#ede9fe" $color="#533b8f">
                          {nombresPorUid[mov.pagadoPorUid] || "Integrante"}
                        </PillEstado>
                      </TituloMovimiento>
                      <MetaMovimiento>
                        <span>{fechaCortaLegible(mov.fechaISO)}</span>
                        <span>
                          · {mov.cuentaPersonalNombre ? `Pagado con ${mov.cuentaPersonalNombre}` : "Pago personal"}
                        </span>
                      </MetaMovimiento>
                    </InfoMovimiento>
                    <LadoMonto>
                      <MontoTexto $color="#533b8f" style={{ fontSize: "14px" }}>
                        {formatoMoneda(mov.monto)}
                      </MontoTexto>
                    </LadoMonto>
                  </RenglonMovimiento>
                );
              })}
            </ListaItems>
          )}
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "4px" }}>
          <BtnSecundario type="button" onClick={onClose}>
            Cerrar
          </BtnSecundario>
        </div>
      </ContenedorFormularioGenerico>
    </ModalGenerico>
  );
};
