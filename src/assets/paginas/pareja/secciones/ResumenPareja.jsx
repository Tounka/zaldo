import { FaArrowRight } from "react-icons/fa";
import { TarjetaResumen } from "../../../componentes/cards/CardResumenCuentaHome";
import { CifraViva } from "../../../componentes/genericos/CifraViva";
import { useFormatoMoneda } from "../../../funciones/utils/moneda";
import { RenglonPareja } from "../RenglonPareja";
import { CuentasPareja } from "./CuentasPareja";
import {
  BarraProgresoFill,
  BarraProgresoTrack,
  BotonTarjeta,
  BtnTexto,
  Columna,
  Columnas,
  EstadoVacio,
  ListaRenglones,
  PanelHeader,
  PersonaFondo,
  TarjetaPanel,
  TarjetasResumen,
} from "../estilos";

const contarGastos = (cantidad) => (cantidad === 1 ? "1 gasto" : `${cantidad} gastos`);

export const ResumenPareja = ({
  conciliacion,
  resumenCuentas,
  previewCorte,
  cuentasPareja,
  movimientos,
  miembros,
  nombresPorUid,
  miUid,
  accionesCuentas,
  onVerAportes,
  onVerMovimientos,
  onVerCortes,
  onVerConciliacion,
  onEditarMovimiento,
  onEliminarMovimiento,
}) => {
  const formatoMoneda = useFormatoMoneda();
  const { fondo, periodoResumen, resumenPorMiembro } = conciliacion;
  const conCuentas = cuentasPareja.length > 0;
  const hayReembolsos = fondo.totalPorReembolsar > 0;
  const alCorriente = !conciliacion.transferenciaDirecta
    && !conciliacion.reposicionesFondo.length
    && !conciliacion.reembolsosPendientesFondo.length;

  const desgloseCuentas = conCuentas && [
    `Líquido ${formatoMoneda(resumenCuentas.totalLiquido)}`,
    resumenCuentas.totalNoLiquido > 0 && `Ahorro ${formatoMoneda(resumenCuentas.totalNoLiquido)}`,
    resumenCuentas.totalDeudaCredito > 0 && `Crédito -${formatoMoneda(resumenCuentas.totalDeudaCredito)}`,
  ].filter(Boolean).join(" · ");

  return (
    <>
      <TarjetasResumen data-tour="pareja-kpis" aria-label="Resumen del mes">
        <TarjetaResumen
          titulo={conCuentas ? "En cuentas" : "En el fondo"}
          valor={<CifraViva valor={conCuentas ? resumenCuentas.saldoNetoCuentas : fondo.saldoTotal} />}
          detalle={<strong>{conCuentas ? `Líquido ${formatoMoneda(resumenCuentas.totalLiquido)}` : "Aportes menos gastos"}</strong>}
          title={desgloseCuentas || undefined}
        />
        <BotonTarjeta type="button" data-tour="pareja-btn-aportes-mes" onClick={onVerAportes}>
          <TarjetaResumen
            titulo="Aportes"
            valor={<CifraViva valor={periodoResumen.totalAportes} />}
            detalle={<strong>Meta {formatoMoneda(periodoResumen.metaAportesMensual)}</strong>}
          />
        </BotonTarjeta>
        <BotonTarjeta type="button" onClick={onVerMovimientos}>
          <TarjetaResumen
            titulo="Gastos"
            valor={<CifraViva valor={periodoResumen.totalGastos} />}
            detalle={<strong>{contarGastos(periodoResumen.cantidadGastos)}</strong>}
          />
        </BotonTarjeta>
        <BotonTarjeta type="button" onClick={onVerCortes}>
          <TarjetaResumen
            titulo="Sin cortar"
            valor={<CifraViva valor={previewCorte?.totalGastos || 0} />}
            detalle={<strong>{previewCorte ? contarGastos(previewCorte.cantidadGastos) : "Todo cortado"}</strong>}
          />
        </BotonTarjeta>
      </TarjetasResumen>

      <Columnas>
        <Columna>
          <CuentasPareja
            cuentas={cuentasPareja}
            resumenCuentas={resumenCuentas}
            nombresPorUid={nombresPorUid}
            {...accionesCuentas}
          />

          <TarjetaPanel>
            <PanelHeader>
              <h2>Últimos movimientos</h2>
              {movimientos.length > 0 && (
                <BtnTexto type="button" onClick={onVerMovimientos}>
                  Ver todos ({movimientos.length}) <FaArrowRight aria-hidden="true" />
                </BtnTexto>
              )}
            </PanelHeader>
            {movimientos.length === 0 ? (
              <EstadoVacio>Nada registrado este mes.</EstadoVacio>
            ) : (
              <ListaRenglones>
                {movimientos.slice(0, 5).map((mov) => (
                  <RenglonPareja
                    key={mov.id}
                    mov={mov}
                    miembros={miembros}
                    nombresPorUid={nombresPorUid}
                    miUid={miUid}
                    onEditar={onEditarMovimiento}
                    onEliminar={onEliminarMovimiento}
                  />
                ))}
              </ListaRenglones>
            )}
          </TarjetaPanel>
        </Columna>

        <TarjetaPanel>
          <PanelHeader>
            <h2>{hayReembolsos ? "Saldo libre" : "Saldo de cada quien"}</h2>
            <BtnTexto type="button" onClick={onVerConciliacion}>
              Detalle <FaArrowRight aria-hidden="true" />
            </BtnTexto>
          </PanelHeader>
          {miembros.map((m) => {
            const r = resumenPorMiembro[m.uid];
            const avance = r.aporteEsperado > 0 ? (r.aportadoEnPeriodo / r.aporteEsperado) * 100 : 0;
            return (
              <PersonaFondo key={m.uid}>
                <div>
                  <span>{m.nombre}{m.uid === miUid ? " (tú)" : ""}</span>
                  <strong style={{ color: r.saldoEnFondo < 0 ? "var(--colorRojo)" : "var(--colorVerde)" }}>
                    {formatoMoneda(r.saldoEnFondo)}
                  </strong>
                </div>
                {r.aporteEsperado > 0 && (
                  <BarraProgresoTrack>
                    <BarraProgresoFill $pct={avance} $color={avance >= 100 ? "var(--colorVerde)" : undefined} />
                  </BarraProgresoTrack>
                )}
                <small>
                  Aportó {formatoMoneda(r.aportadoEnPeriodo)}
                  {r.aporteEsperado > 0 && ` de ${formatoMoneda(r.aporteEsperado)}`}
                </small>
                {r.porRetirarDelFondo > 0 && <small>Puede retirar {formatoMoneda(r.porRetirarDelFondo)}</small>}
              </PersonaFondo>
            );
          })}
          <Cierre alCorriente={alCorriente} total={formatoMoneda(hayReembolsos ? fondo.saldoLibre : fondo.saldoTotal)} />
        </TarjetaPanel>
      </Columnas>
    </>
  );
};

const Cierre = ({ alCorriente, total }) => (
  <PersonaFondo>
    <div><span>Total</span><strong>{total}</strong></div>
    {alCorriente && <small>Están al corriente entre ustedes</small>}
  </PersonaFondo>
);
