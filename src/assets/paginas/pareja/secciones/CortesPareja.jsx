import { FaCalendarCheck, FaCreditCard, FaHandHoldingUsd, FaUndo } from "react-icons/fa";
import { AyudaCorta } from "../../../componentes/genericos/ayudaCorta";
import { fechaCortaLegible } from "../../../funciones/utils/fechas";
import { useFormatoMoneda } from "../../../funciones/utils/moneda";
import { formatearPeriodoLegible } from "../../../funciones/parejaCalculos";
import { TablaCategorias } from "../TablaCategorias";
import {
  AccionesPanel,
  BtnPrimario,
  BtnSecundario,
  CampoGrupo,
  CorteItem,
  EstadoVacio,
  FilaMetrica,
  GridDosColumnas,
  InputCampo,
  PanelHeader,
  PillEstado,
  TarjetaPanel,
} from "../estilos";

const describirDevengo = (devengo) => {
  if (devengo?.estado === "devengado") return { texto: `devengado en ${devengo.cuentaNombre || "tarjeta"}`, color: "var(--colorVerde)" };
  if (devengo?.estado === "sin_cargo") return { texto: "sin cargo" };
  return { texto: "pendiente de devengar", color: "#92610a" };
};

export const CortesPareja = ({
  periodo,
  cortes,
  conciliacion,
  miembros,
  miUid,
  hayGastosPorCortar,
  vistaPrevia,
  esPrecorte,
  fechaHasta,
  onFechaHasta,
  etiqueta,
  onEtiqueta,
  procesando,
  onHacerCorte,
  onReembolsar,
  onDevengar,
  onRevertir,
}) => {
  const formatoMoneda = useFormatoMoneda();
  const reembolsos = vistaPrevia?.usaFondoCompartido ? vistaPrevia.reembolsosSugeridos || [] : [];
  const miPorRetirar = conciliacion.usaFondoCompartido
    ? conciliacion.resumenPorMiembro?.[miUid]?.porRetirarDelFondo || 0
    : 0;

  return (
    <>
      <TarjetaPanel>
        <PanelHeader>
          <h2>
            Corte de {formatearPeriodoLegible(periodo)}
            <AyudaCorta>El corte cierra los gastos del mes para que cada quien cargue su parte en su tarjeta. Un precorte hace lo mismo solo con los gastos hasta una fecha.</AyudaCorta>
          </h2>
          <AccionesPanel>
            <BtnSecundario
              type="button"
              disabled={!vistaPrevia || procesando}
              onClick={() => onHacerCorte({ forzarPrecorte: true })}
            >
              {procesando ? "Guardando..." : "Guardar precorte"}
            </BtnSecundario>
            {!esPrecorte && (
              <BtnPrimario type="button" disabled={!hayGastosPorCortar || procesando} onClick={() => onHacerCorte()}>
                <FaCalendarCheck aria-hidden="true" /> {procesando ? "Cerrando..." : "Hacer corte"}
              </BtnPrimario>
            )}
          </AccionesPanel>
        </PanelHeader>

        {hayGastosPorCortar && (
          <GridDosColumnas>
            <CampoGrupo as="div">
              <span>Precorte hasta (opcional)</span>
              <div style={{ display: "flex", gap: "8px" }}>
                <InputCampo
                  type="date"
                  aria-label="Precorte hasta"
                  value={fechaHasta}
                  onChange={(e) => onFechaHasta(e.target.value)}
                />
                {fechaHasta && (
                  <BtnSecundario type="button" style={{ whiteSpace: "nowrap" }} onClick={() => onFechaHasta("")}>
                    Todo el mes
                  </BtnSecundario>
                )}
              </div>
            </CampoGrupo>
            <CampoGrupo>
              <span>Nombre del precorte (opcional)</span>
              <InputCampo
                type="text"
                placeholder="Ej. Primera quincena"
                value={etiqueta}
                onChange={(e) => onEtiqueta(e.target.value)}
                maxLength={60}
              />
            </CampoGrupo>
          </GridDosColumnas>
        )}

        {!vistaPrevia ? (
          <EstadoVacio>
            {fechaHasta
              ? `No hay gastos sin cortar hasta ${fechaCortaLegible(fechaHasta)}.`
              : `No hay gastos por cortar en ${formatearPeriodoLegible(periodo)}.`}
          </EstadoVacio>
        ) : (
          <>
            <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
              <FilaMetrica>
                <span>{vistaPrevia.cantidadGastos === 1 ? "1 gasto" : `${vistaPrevia.cantidadGastos} gastos`} por cortar</span>
                <strong>{formatoMoneda(vistaPrevia.totalGastos)}</strong>
              </FilaMetrica>
              {miembros.map((m) => (
                <FilaMetrica key={m.uid}>
                  <span>Le toca a {m.nombre}</span>
                  <strong>{formatoMoneda(vistaPrevia.totalPorMiembro[m.uid] || 0)}</strong>
                </FilaMetrica>
              ))}
              {reembolsos.map((item) => (
                <FilaMetrica key={`reembolso-${item.uid}`}>
                  <span>{item.nombre} puede retirar del fondo</span>
                  <AccionesPanel style={{ justifyContent: "flex-end" }}>
                    <strong>{formatoMoneda(item.monto)}</strong>
                    <BtnSecundario
                      type="button"
                      style={{ minHeight: "32px" }}
                      onClick={() => onReembolsar(item.uid, item.monto, `Reembolso · ${vistaPrevia.etiqueta}`)}
                    >
                      {item.uid === miUid ? "Pasar a mi cuenta" : "Retirar"}
                    </BtnSecundario>
                  </AccionesPanel>
                </FilaMetrica>
              ))}
            </div>
            <TablaCategorias filas={vistaPrevia.porCategoria} miembros={miembros} />
          </>
        )}
      </TarjetaPanel>

      <TarjetaPanel>
        <PanelHeader><h2>Historial</h2></PanelHeader>
        {cortes.length === 0 ? (
          <EstadoVacio>Todavía no hay cortes.</EstadoVacio>
        ) : (
          <div>
            {cortes.map((corte) => {
              const nombreCorte = corte.etiqueta || formatearPeriodoLegible(corte.periodo);
              const miDevengo = corte.devengos?.[miUid];
              const reembolso = Math.min(corte.pagadoPersonalPorMiembro?.[miUid] || 0, miPorRetirar);

              return (
                <CorteItem key={corte.id}>
                  <header>
                    <div>
                      <h3>{corte.esPrecorte ? nombreCorte : `Corte ${nombreCorte}`}</h3>
                      <small>
                        {[
                          corte.esPrecorte && "Precorte",
                          corte.cantidadGastos === 1 ? "1 gasto" : `${corte.cantidadGastos} gastos`,
                          formatoMoneda(corte.totalGastos),
                          corte.fechaHastaISO && `hasta ${fechaCortaLegible(corte.fechaHastaISO)}`,
                        ].filter(Boolean).join(" · ")}
                      </small>
                    </div>
                    <AccionesPanel>
                      {reembolso > 0 && (
                        <BtnSecundario
                          type="button"
                          onClick={() => onReembolsar(miUid, reembolso, `Reembolso · ${nombreCorte}`)}
                        >
                          <FaHandHoldingUsd aria-hidden="true" /> Pasar {formatoMoneda(reembolso)} a mi cuenta
                        </BtnSecundario>
                      )}
                      {miDevengo?.estado === "pendiente" && (
                        <BtnPrimario type="button" onClick={() => onDevengar(corte)}>
                          <FaCreditCard aria-hidden="true" /> Devengar {formatoMoneda(miDevengo.totalADevengar)}
                        </BtnPrimario>
                      )}
                      {miDevengo?.estado === "devengado" && (
                        <BtnSecundario type="button" onClick={() => onRevertir(corte)}>
                          <FaUndo aria-hidden="true" /> Revertir
                        </BtnSecundario>
                      )}
                    </AccionesPanel>
                  </header>

                  {miembros.map((m) => {
                    const { texto, color } = describirDevengo(corte.devengos?.[m.uid]);
                    return (
                      <small key={m.uid}>
                        {m.nombre.split(" ")[0]}: {formatoMoneda(corte.totalPorMiembro?.[m.uid] || 0)},{" "}
                        <PillEstado $color={color}>{texto}</PillEstado>
                      </small>
                    );
                  })}

                  <details>
                    <summary>Ver categorías</summary>
                    <TablaCategorias filas={corte.porCategoria || []} miembros={miembros} />
                  </details>
                </CorteItem>
              );
            })}
          </div>
        )}
      </TarjetaPanel>
    </>
  );
};
