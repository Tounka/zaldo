import {
  FaCheckCircle,
  FaCreditCard,
  FaEdit,
  FaExclamationTriangle,
  FaExchangeAlt,
  FaMoneyBillWave,
  FaPiggyBank,
  FaPlus,
  FaReceipt,
  FaSlidersH,
  FaTrash,
  FaUniversity,
  FaWallet,
} from "react-icons/fa";
import { useFormatoMoneda } from "../../funciones/utils/moneda";
import { TIPOS_CUENTA_PAREJA } from "../../funciones/parejaCalculos";
import {
  BarraComparativaSegmento,
  BarraDistribucionTrack,
  BtnCuentaAccion,
  BtnMini,
  BtnPrimario,
  BtnSecundario,
  CajaResumenModal,
  CardCuentaPareja,
  CuentaAccionesFila,
  CuentaCardTop,
  CuentaIconoBadge,
  CuentaSaldoTexto,
  EstadoVacio,
  FilaMetrica,
  GridCuentasPareja,
  GrupoAccionesMini,
  ItemLeyendaDistribucion,
  LeyendaDistribucion,
  PanelHeader,
  PillEstado,
  PuntoColor,
  TarjetaPanel,
} from "./estilos";

const META_TIPO_CUENTA = {
  [TIPOS_CUENTA_PAREJA.DEBITO]: { label: "Débito", icono: <FaUniversity /> },
  [TIPOS_CUENTA_PAREJA.EFECTIVO]: { label: "Efectivo", icono: <FaMoneyBillWave /> },
  [TIPOS_CUENTA_PAREJA.INVERSION]: { label: "Ahorro / Cajita", icono: <FaPiggyBank /> },
  [TIPOS_CUENTA_PAREJA.CREDITO]: { label: "Crédito", icono: <FaCreditCard /> },
};

export const SeccionCuentasPareja = ({
  cuentas = [],
  resumenCuentas,
  nombresPorUid = {},
  onNuevaCuenta,
  onAbrirTraspaso,
  onAjustarSaldo,
  onGastoDesdeCuenta,
  onEditarCuenta,
  onEliminarCuenta,
}) => {
  const formatoMoneda = useFormatoMoneda();

  return (
    <TarjetaPanel data-tour="pareja-cuentas">
      <PanelHeader>
        <div>
          <h3>
            <FaWallet color="var(--colorMorado)" /> ¿Dónde está el dinero? (Cuentas compartidas)
          </h3>
          <p>
            Crea cuentas para ubicar el dinero de la pareja, hacer ajustes de saldo y mover dinero entre ellas.
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          {cuentas.length >= 2 && (
            <BtnSecundario type="button" onClick={() => onAbrirTraspaso?.("")}>
              <FaExchangeAlt /> Traspaso
            </BtnSecundario>
          )}
          <BtnPrimario type="button" onClick={onNuevaCuenta}>
            <FaPlus /> Nueva cuenta
          </BtnPrimario>
        </div>
      </PanelHeader>

      {cuentas.length === 0 ? (
        <EstadoVacio>
          <FaWallet size={30} color="#8c70cd" />
          <strong style={{ color: "#241842", fontSize: "15px" }}>
            Aún no tienes cuentas compartidas configuradas
          </strong>
          <span style={{ maxWidth: "480px" }}>
            Crea las cuentas donde guardan el dinero en común (por ejemplo: BBVA Pareja, Efectivo en casa, Cajita Nu o Tarjeta compartida) para saber exactamente dónde está cada peso y ajustar saldos como en tu pantalla principal.
          </span>
          <BtnPrimario type="button" onClick={onNuevaCuenta}>
            <FaPlus /> Crear primera cuenta
          </BtnPrimario>
        </EstadoVacio>
      ) : (
        <>
          {/* Barra visual de distribución del dinero */}
          {resumenCuentas?.distribucion?.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <BarraDistribucionTrack>
                {resumenCuentas.distribucion.map((item) => (
                  <BarraComparativaSegmento
                    key={item.id}
                    $pct={item.porcentaje}
                    $color={item.color}
                    title={`${item.nombre}: ${formatoMoneda(item.saldo)} (${item.porcentaje}%)`}
                  />
                ))}
              </BarraDistribucionTrack>
              <LeyendaDistribucion>
                {resumenCuentas.distribucion.map((item) => (
                  <ItemLeyendaDistribucion key={item.id}>
                    <PuntoColor $color={item.color} />
                    <span>{item.nombre}</span>
                    <span style={{ color: "#6b6182", fontWeight: 600 }}>({item.porcentaje}%)</span>
                  </ItemLeyendaDistribucion>
                ))}
              </LeyendaDistribucion>
            </div>
          )}

          {/* Tarjetas de cuentas compartidas */}
          <GridCuentasPareja>
            {cuentas.map((cuenta) => {
              const tipo = cuenta.tipoDeCuenta || TIPOS_CUENTA_PAREJA.DEBITO;
              const meta = META_TIPO_CUENTA[tipo] || META_TIPO_CUENTA[TIPOS_CUENTA_PAREJA.DEBITO];
              const esCredito = tipo === TIPOS_CUENTA_PAREJA.CREDITO;
              const saldo = Number(cuenta.saldoALaFecha || 0);
              const color = cuenta.color || "#533b8f";
              const responsable = cuenta.responsableUid
                ? nombresPorUid[cuenta.responsableUid]?.split(" ")[0] || "Integrante"
                : "Ambos";
              const pctItem = resumenCuentas?.distribucion?.find((d) => d.id === cuenta.id);

              return (
                <CardCuentaPareja key={cuenta.id} $color={color}>
                  <CuentaCardTop>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                      <CuentaIconoBadge $color={color}>{meta.icono}</CuentaIconoBadge>
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: "14.5px",
                            fontWeight: 850,
                            color: "#1f1635",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                          title={cuenta.nombre}
                        >
                          {cuenta.nombre}
                        </div>
                        <div style={{ fontSize: "11.5px", color: "#6b6182", marginTop: "2px" }}>
                          {meta.label}
                          {cuenta.institucion ? ` · ${cuenta.institucion}` : ""}
                          {" · "}
                          {responsable}
                        </div>
                      </div>
                    </div>

                    <GrupoAccionesMini>
                      <BtnMini
                        type="button"
                        title="Editar cuenta"
                        onClick={() => onEditarCuenta?.(cuenta)}
                      >
                        <FaEdit />
                      </BtnMini>
                      <BtnMini
                        type="button"
                        $danger
                        title="Eliminar cuenta"
                        onClick={() => onEliminarCuenta?.(cuenta)}
                      >
                        <FaTrash />
                      </BtnMini>
                    </GrupoAccionesMini>
                  </CuentaCardTop>

                  <div>
                    <div style={{ fontSize: "11px", fontWeight: 700, color: "#766c8e", textTransform: "uppercase" }}>
                      {esCredito ? "Por pagar" : "Saldo actual"}
                    </div>
                    <CuentaSaldoTexto $negativo={saldo < 0}>
                      {esCredito && saldo < 0
                        ? `-${formatoMoneda(Math.abs(saldo))}`
                        : formatoMoneda(saldo)}
                    </CuentaSaldoTexto>
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "6px" }}>
                      {!esCredito && (
                        <PillEstado
                          $bg={cuenta.esLiquida !== false ? "#d1fae5" : "#ede9fe"}
                          $color={cuenta.esLiquida !== false ? "#047857" : "#533b8f"}
                        >
                          {cuenta.esLiquida !== false ? "Líquida" : "Ahorro / No líquida"}
                        </PillEstado>
                      )}
                      {pctItem && (
                        <PillEstado $bg="#f1f5f9" $color="#475569">
                          {pctItem.porcentaje}% del dinero
                        </PillEstado>
                      )}
                    </div>
                    {cuenta.nota && (
                      <div style={{ fontSize: "11.5px", color: "#6b6182", marginTop: "6px" }}>
                        {cuenta.nota}
                      </div>
                    )}
                  </div>

                  <CuentaAccionesFila>
                    <BtnCuentaAccion
                      type="button"
                      $tono="primario"
                      onClick={() => onAjustarSaldo?.(cuenta)}
                    >
                      <FaSlidersH /> Ajustar saldo
                    </BtnCuentaAccion>
                    <BtnCuentaAccion
                      type="button"
                      onClick={() => onGastoDesdeCuenta?.(cuenta)}
                    >
                      <FaReceipt /> Gasto
                    </BtnCuentaAccion>
                  </CuentaAccionesFila>
                </CardCuentaPareja>
              );
            })}
          </GridCuentasPareja>

          {/* Cuadre rápido: Total en cuentas vs Fondo teórico */}
          {resumenCuentas && (
            <CajaResumenModal>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                <strong style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  {resumenCuentas.estaCuadrado ? (
                    <>
                      <FaCheckCircle color="#006c67" /> Cuentas cuadradas con el fondo compartido
                    </>
                  ) : (
                    <>
                      <FaExclamationTriangle color="#b45309" /> Diferencia entre cuentas reales y fondo teórico
                    </>
                  )}
                </strong>
                <PillEstado
                  $bg={resumenCuentas.estaCuadrado ? "#d1fae5" : "#fef3c7"}
                  $color={resumenCuentas.estaCuadrado ? "#047857" : "#92400e"}
                >
                  {resumenCuentas.estaCuadrado
                    ? "Exacto ($0.00)"
                    : resumenCuentas.diferenciaConFondo > 0
                      ? `+${formatoMoneda(resumenCuentas.diferenciaConFondo)} extra en cuentas`
                      : `${formatoMoneda(resumenCuentas.diferenciaConFondo)} faltante en cuentas`}
                </PillEstado>
              </div>
              <FilaMetrica>
                <span>Total neto en cuentas compartidas ({resumenCuentas.cantidadCuentas})</span>
                <strong>{formatoMoneda(resumenCuentas.saldoNetoCuentas)}</strong>
              </FilaMetrica>
              <FilaMetrica>
                <span>Saldo teórico del fondo (aportes − gastos del fondo − retiros)</span>
                <strong>{formatoMoneda(resumenCuentas.saldoFondoTeorico)}</strong>
              </FilaMetrica>
            </CajaResumenModal>
          )}
        </>
      )}
    </TarjetaPanel>
  );
};
