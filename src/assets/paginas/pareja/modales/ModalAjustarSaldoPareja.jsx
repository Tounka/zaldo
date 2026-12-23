import { useEffect, useState } from "react";
import { FaPen, FaPlus, FaSave, FaSlidersH } from "react-icons/fa";
import Swal from "sweetalert2";
import {
  ModalGenerico,
  ModalEncabezado,
  ContenedorFormularioGenerico,
  RejillaCamposModal,
  CampoModalCompleto,
} from "../../../componentes/Modales/ModalGenerico";
import { fechaLocalISO, fechaLocalISOConDesfase } from "../../../funciones/utils/fechas";
import { useFormatoMoneda } from "../../../funciones/utils/moneda";
import {
  TIPOS_CUENTA_PAREJA,
  redondearCentavos,
} from "../../../funciones/parejaCalculos";
import { ajustarSaldoCuentaPareja } from "../../../funciones/firebase/pareja";
import {
  BtnPrimario,
  BtnSecundario,
  CajaResumenModal,
  CampoGrupo,
  ChipFechaPareja,
  FilaFechaPareja,
  FilaMetrica,
  InputConIconoPareja,
  InputFechaPareja,
  MontoHeroPareja,
} from "../estilos";

export const ModalAjustarSaldoPareja = ({
  isOpen,
  onClose,
  parejaId,
  cuenta = null,
  miUid = "",
  onRegistrarGastoDesdeCuenta = null,
}) => {
  const formatoMoneda = useFormatoMoneda();
  const esCredito = cuenta?.tipoDeCuenta === TIPOS_CUENTA_PAREJA.CREDITO;
  const saldoActual = redondearCentavos(cuenta?.saldoALaFecha || 0);
  const saldoActualVisible = esCredito ? Math.abs(saldoActual) : saldoActual;

  const [nuevoSaldo, setNuevoSaldo] = useState("");
  const [fechaISO, setFechaISO] = useState(fechaLocalISO());
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!isOpen || !cuenta) return;
    setNuevoSaldo(String(esCredito ? Math.abs(Number(cuenta.saldoALaFecha || 0)) : Number(cuenta.saldoALaFecha || 0)));
    setFechaISO(fechaLocalISO());
    setNota("");
  }, [isOpen, cuenta, esCredito]);

  if (!cuenta) return null;

  const valorNumerico = redondearCentavos(nuevoSaldo || 0);
  const saldoDestinoReal = esCredito ? -Math.abs(valorNumerico) : valorNumerico;
  const diferencia = redondearCentavos(saldoDestinoReal - saldoActual);

  const handleGuardar = async (e) => {
    e.preventDefault();
    if (diferencia === 0) {
      onClose?.();
      return;
    }

    setGuardando(true);
    try {
      await ajustarSaldoCuentaPareja({
        parejaId,
        cuenta,
        nuevoSaldoReal: valorNumerico,
        nota: nota.trim() || "Ajuste de saldo",
        fechaISO,
        uid: miUid,
      });
      onClose?.();
    } catch (error) {
      console.error("Error al ajustar saldo de cuenta compartida:", error);
      Swal.fire({
        icon: "error",
        title: "No se pudo ajustar",
        text: error?.message || "Intenta de nuevo.",
      });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <ModalGenerico isOpen={isOpen} onClose={onClose}>
      <form onSubmit={handleGuardar}>
        <ContenedorFormularioGenerico>
          <ModalEncabezado
            icon={<FaSlidersH />}
            title={`Ajustar saldo · ${cuenta.nombre}`}
            description="Actualiza el saldo real de esta cuenta compartida, igual que en la pantalla principal."
            tone="amber"
          />

          {onRegistrarGastoDesdeCuenta && (
            <BtnSecundario
              type="button"
              style={{ width: "100%", borderStyle: "dashed" }}
              onClick={() => {
                onClose?.();
                onRegistrarGastoDesdeCuenta(cuenta);
              }}
            >
              <FaPlus /> ¿Fue un gasto compartido? Registrar gasto en esta cuenta
            </BtnSecundario>
          )}

          <RejillaCamposModal>
            <CampoGrupo as="div">
              <span>{esCredito ? "Nueva deuda real (por pagar)" : "Nuevo saldo real actual"}</span>
              <MontoHeroPareja>
                <span className="moneda">$</span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  value={nuevoSaldo}
                  onChange={(e) => setNuevoSaldo(e.target.value)}
                  required
                  autoFocus
                />
              </MontoHeroPareja>
            </CampoGrupo>

            <CampoGrupo as="div">
              <span>Fecha del ajuste</span>
              <FilaFechaPareja>
                <ChipFechaPareja
                  type="button"
                  $activo={fechaISO === fechaLocalISO()}
                  onClick={() => setFechaISO(fechaLocalISO())}
                >
                  Hoy
                </ChipFechaPareja>
                <ChipFechaPareja
                  type="button"
                  $activo={fechaISO === fechaLocalISOConDesfase(-1)}
                  onClick={() => setFechaISO(fechaLocalISOConDesfase(-1))}
                >
                  Ayer
                </ChipFechaPareja>
                <InputFechaPareja
                  type="date"
                  value={fechaISO}
                  onChange={(e) => setFechaISO(e.target.value)}
                  required
                />
              </FilaFechaPareja>
            </CampoGrupo>

            <CampoModalCompleto>
              <CampoGrupo as="div">
                <span>Motivo / nota (opcional)</span>
                <InputConIconoPareja>
                  <FaPen />
                  <input
                    type="text"
                    placeholder="Ej. Rendimiento mensual, cuadre de efectivo, comisión..."
                    value={nota}
                    onChange={(e) => setNota(e.target.value)}
                    maxLength={140}
                  />
                </InputConIconoPareja>
              </CampoGrupo>
            </CampoModalCompleto>
          </RejillaCamposModal>

          <CajaResumenModal>
            <FilaMetrica>
              <span>{esCredito ? "Deuda registrada antes" : "Saldo registrado antes"}</span>
              <strong>{formatoMoneda(saldoActualVisible)}</strong>
            </FilaMetrica>
            <FilaMetrica>
              <span>{esCredito ? "Nueva deuda" : "Nuevo saldo"}</span>
              <strong>{formatoMoneda(valorNumerico)}</strong>
            </FilaMetrica>
            <FilaMetrica $color={diferencia > 0 ? "#006c67" : diferencia < 0 ? "#db2b39" : "#475569"}>
              <span>Diferencia que se registrará</span>
              <strong>
                {diferencia > 0 ? `+${formatoMoneda(diferencia)}` : formatoMoneda(diferencia)}
              </strong>
            </FilaMetrica>
          </CajaResumenModal>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "4px" }}>
            <BtnSecundario type="button" onClick={onClose} disabled={guardando}>
              Cancelar
            </BtnSecundario>
            <BtnPrimario type="submit" $tono="dorado" disabled={guardando || diferencia === 0}>
              <FaSave /> {guardando ? "Ajustando..." : "Guardar ajuste"}
            </BtnPrimario>
          </div>
        </ContenedorFormularioGenerico>
      </form>
    </ModalGenerico>
  );
};
