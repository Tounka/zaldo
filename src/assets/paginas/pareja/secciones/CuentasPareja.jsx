import { FaExchangeAlt, FaPlus, FaReceipt, FaTrash } from "react-icons/fa";
import { MarcoMadriguera } from "../../../componentes/topo/Madriguera";
import { useFormatoMoneda } from "../../../funciones/utils/moneda";
import { TIPOS_CUENTA_PAREJA } from "../../../funciones/parejaCalculos";
import {
  AccionesPanel,
  BarraCuenta,
  BtnMini,
  BtnPrimario,
  BtnSecundario,
  Cuadre,
  EstadoVacio,
  FilaCuenta,
  GrupoAccionesMini,
  PanelHeader,
  TarjetaPanel,
} from "../estilos";

const TIPOS = {
  [TIPOS_CUENTA_PAREJA.DEBITO]: "Débito",
  [TIPOS_CUENTA_PAREJA.EFECTIVO]: "Efectivo",
  [TIPOS_CUENTA_PAREJA.INVERSION]: "Ahorro",
  [TIPOS_CUENTA_PAREJA.CREDITO]: "Crédito",
};

const describirCuenta = (cuenta, nombresPorUid, resumen) => {
  const esCredito = cuenta.tipoDeCuenta === TIPOS_CUENTA_PAREJA.CREDITO;
  const parte = resumen?.distribucion?.find((item) => item.id === cuenta.id);
  return [
    TIPOS[cuenta.tipoDeCuenta] || TIPOS[TIPOS_CUENTA_PAREJA.DEBITO],
    cuenta.institucion,
    cuenta.responsableUid ? nombresPorUid[cuenta.responsableUid]?.split(" ")[0] || "Integrante" : "Ambos",
    !esCredito && cuenta.esLiquida === false && "No líquida",
    parte && `${Math.round(parte.porcentaje)}% del dinero`,
    cuenta.nota,
  ].filter(Boolean).join(" · ");
};

export const CuentasPareja = ({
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
  const diferencia = resumenCuentas?.diferenciaConFondo || 0;

  return (
    <TarjetaPanel as={MarcoMadriguera} data-tour="pareja-cuentas">
      <PanelHeader>
        <h2>Cuentas</h2>
        <AccionesPanel>
          {cuentas.length >= 2 && (
            <BtnSecundario type="button" onClick={() => onAbrirTraspaso("")}>
              <FaExchangeAlt aria-hidden="true" /> Traspaso
            </BtnSecundario>
          )}
          {cuentas.length > 0 && (
            <BtnSecundario type="button" onClick={onNuevaCuenta}>
              <FaPlus aria-hidden="true" /> Cuenta
            </BtnSecundario>
          )}
        </AccionesPanel>
      </PanelHeader>

      {cuentas.length === 0 ? (
        <EstadoVacio>
          <span>Agrega dónde guardan el dinero en común: una cuenta, efectivo en casa o una tarjeta.</span>
          <BtnPrimario type="button" onClick={onNuevaCuenta}>
            <FaPlus aria-hidden="true" /> Agregar cuenta
          </BtnPrimario>
        </EstadoVacio>
      ) : (
        <>
          {cuentas.map((cuenta) => {
            const saldo = Number(cuenta.saldoALaFecha || 0);
            return (
              <FilaCuenta key={cuenta.id}>
                <BarraCuenta $color={saldo < 0 ? "var(--colorRojo)" : cuenta.color || "var(--colorMorado)"}>
                  <button type="button" title={`Editar ${cuenta.nombre}`} onClick={() => onEditarCuenta(cuenta)}>
                    <b>{cuenta.nombre}</b>
                  </button>
                  <button
                    type="button"
                    title="Ajustar saldo"
                    aria-label={`Ajustar saldo de ${cuenta.nombre}: ${formatoMoneda(saldo)}`}
                    onClick={() => onAjustarSaldo(cuenta)}
                  >
                    {formatoMoneda(saldo)}
                  </button>
                </BarraCuenta>
                <GrupoAccionesMini>
                  <BtnMini type="button" title="Registrar gasto" aria-label={`Registrar gasto con ${cuenta.nombre}`} onClick={() => onGastoDesdeCuenta(cuenta)}>
                    <FaReceipt />
                  </BtnMini>
                  <BtnMini type="button" $danger title="Eliminar cuenta" aria-label={`Eliminar ${cuenta.nombre}`} onClick={() => onEliminarCuenta(cuenta)}>
                    <FaTrash />
                  </BtnMini>
                </GrupoAccionesMini>
                <small>{describirCuenta(cuenta, nombresPorUid, resumenCuentas)}</small>
              </FilaCuenta>
            );
          })}

          {resumenCuentas && (
            <Cuadre $color={resumenCuentas.estaCuadrado ? "var(--colorVerde)" : "#92610a"}>
              <span>Según los registros debería haber {formatoMoneda(resumenCuentas.saldoFondoTeorico)}</span>
              <strong>
                {resumenCuentas.estaCuadrado
                  ? "Cuadra exacto"
                  : `${diferencia > 0 ? "Sobran" : "Faltan"} ${formatoMoneda(Math.abs(diferencia))}`}
              </strong>
            </Cuadre>
          )}
        </>
      )}
    </TarjetaPanel>
  );
};
