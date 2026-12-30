import { AyudaCorta } from "../../../componentes/genericos/ayudaCorta";
import { useFormatoMoneda } from "../../../funciones/utils/moneda";
import { TablaCategorias } from "../TablaCategorias";
import {
  BtnSecundario,
  Columna,
  Columnas,
  EstadoVacio,
  FilaMetrica,
  PanelHeader,
  TablaSimple,
  TarjetaPanel,
} from "../estilos";

const VERDE = "var(--colorVerde)";
const ROJO = "var(--colorRojo)";

export const ConciliacionPareja = ({ conciliacion, resumenCuentas, miembros, miUid, onReembolsar }) => {
  const formatoMoneda = useFormatoMoneda();
  const { fondo, resumenPorMiembro, usaFondoCompartido, porCategoria } = conciliacion;
  const hayReembolsos = fondo.totalPorReembolsar > 0;
  const sumaSaldos = miembros.reduce((acc, m) => acc + (resumenPorMiembro[m.uid]?.saldoEnFondo || 0), 0);

  const avanceMeta = (r) => {
    if (r.aporteEsperado <= 0) return null;
    if (r.faltanteAporteMes > 0) return `Faltan ${formatoMoneda(r.faltanteAporteMes)}`;
    return r.excedenteAporteMes > 0 ? `+${formatoMoneda(r.excedenteAporteMes)} extra` : "Completa";
  };

  const balanceDirecto = (r) => {
    if (r.balanceDirecto > 0) return <strong style={{ color: VERDE }}>A favor {formatoMoneda(r.balanceDirecto)}</strong>;
    if (r.balanceDirecto < 0) return <strong style={{ color: ROJO }}>Debe {formatoMoneda(Math.abs(r.balanceDirecto))}</strong>;
    return "Al corriente";
  };

  const filas = [
    { titulo: "Salario", valor: (r) => formatoMoneda(r.salarioMensual) },
    { titulo: "Meta del mes", valor: (r) => <>{formatoMoneda(r.aporteEsperado)}<small>{r.porcentajeAporte}% del salario</small></> },
    { titulo: "Peso en los aportes", valor: (r) => `${r.proporcionAporte}%` },
    { titulo: "Aportó", valor: (r) => <><strong>{formatoMoneda(r.aportadoEnPeriodo)}</strong><small>{avanceMeta(r)}</small></> },
    { titulo: "Gastos que le tocaron", valor: (r) => formatoMoneda(r.consumoEnPeriodo) },
    {
      titulo: hayReembolsos ? "Saldo libre hoy en el fondo" : "Saldo hoy en el fondo",
      clase: "total",
      valor: (r) => <span style={{ color: r.saldoEnFondo < 0 ? ROJO : VERDE }}>{formatoMoneda(r.saldoEnFondo)}</span>,
    },
    usaFondoCompartido
      ? {
        titulo: "Por retirar (pagó con su tarjeta)",
        valor: (r, m) => (r.porRetirarDelFondo > 0 ? (
          <>
            <strong>{formatoMoneda(r.porRetirarDelFondo)}</strong>
            <br />
            <BtnSecundario
              type="button"
              style={{ minHeight: "32px", marginTop: "4px" }}
              onClick={() => onReembolsar(m.uid, r.porRetirarDelFondo)}
            >
              Retirar
            </BtnSecundario>
          </>
        ) : "Al corriente"),
      }
      : { titulo: "Pagos con tarjeta personal", valor: balanceDirecto },
  ];

  return (
    <Columnas $enOrden>
      <Columna>
        <TarjetaPanel>
          <PanelHeader>
            <h2>
              Conciliación
              <AyudaCorta>Cada quien aporta el porcentaje de su salario. Aquí se ve cuánto del dinero en común le pertenece a cada persona después de sus gastos.</AyudaCorta>
            </h2>
          </PanelHeader>
          <TablaSimple>
            <table>
              <thead>
                <tr>
                  <th scope="col">Concepto</th>
                  {miembros.map((m) => (
                    <th scope="col" key={m.uid}>{m.nombre.split(" ")[0]}{m.uid === miUid ? " (tú)" : ""}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filas.map(({ titulo, clase, valor }) => (
                  <tr key={titulo} className={clase}>
                    <th scope="row">{titulo}</th>
                    {miembros.map((m) => <td key={m.uid}>{valor(resumenPorMiembro[m.uid], m)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </TablaSimple>
        </TarjetaPanel>

        <TarjetaPanel>
          <PanelHeader><h2>Por categoría</h2></PanelHeader>
          {porCategoria.length === 0
            ? <EstadoVacio>No hay gastos este mes.</EstadoVacio>
            : <TablaCategorias filas={porCategoria} miembros={miembros} conCantidad />}
        </TarjetaPanel>
      </Columna>

      <TarjetaPanel>
        <PanelHeader>
          <h2>
            Cuadre
            <AyudaCorta>El dinero que debe haber en el fondo son los aportes menos los gastos pagados del fondo, los retiros y los reembolsos. Siempre son los saldos de hoy, aunque veas otro mes.</AyudaCorta>
          </h2>
        </PanelHeader>
        <FilaMetrica>
          <span>Debe haber en el fondo</span>
          <strong>{formatoMoneda(fondo.saldoTotal)}</strong>
        </FilaMetrica>
        {hayReembolsos && (
          <FilaMetrica>
            <span>Reembolsos por retirar</span>
            <strong>-{formatoMoneda(fondo.totalPorReembolsar)}</strong>
          </FilaMetrica>
        )}
        <FilaMetrica>
          <span>{hayReembolsos ? "Saldo libre de ambos" : "Suma de sus saldos"}</span>
          <strong>{formatoMoneda(sumaSaldos)}</strong>
        </FilaMetrica>
        {resumenCuentas?.cantidadCuentas > 0 && (
          <FilaMetrica $color={resumenCuentas.estaCuadrado ? VERDE : "#92610a"}>
            <span>Hay en cuentas</span>
            <strong>{formatoMoneda(resumenCuentas.saldoNetoCuentas)}</strong>
          </FilaMetrica>
        )}
      </TarjetaPanel>
    </Columnas>
  );
};
