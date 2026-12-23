import { useEffect, useState } from "react";
import { FaExchangeAlt, FaPen, FaSave } from "react-icons/fa";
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
import { redondearCentavos } from "../../../funciones/parejaCalculos";
import { registrarTraspasoCuentasPareja } from "../../../funciones/firebase/pareja";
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
  SelectCampo,
} from "../estilos";

export const ModalTraspasoPareja = ({
  isOpen,
  onClose,
  parejaId,
  cuentasPareja = [],
  miUid = "",
  cuentaOrigenInicialId = "",
}) => {
  const formatoMoneda = useFormatoMoneda();
  const [origenId, setOrigenId] = useState("");
  const [destinoId, setDestinoId] = useState("");
  const [monto, setMonto] = useState("");
  const [fechaISO, setFechaISO] = useState(fechaLocalISO());
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const primera = cuentasPareja.find((c) => c.id === cuentaOrigenInicialId) || cuentasPareja[0] || null;
    const segunda = cuentasPareja.find((c) => c.id !== primera?.id) || null;
    setOrigenId(primera?.id || "");
    setDestinoId(segunda?.id || "");
    setMonto("");
    setFechaISO(fechaLocalISO());
    setNota("");
  }, [isOpen, cuentasPareja, cuentaOrigenInicialId]);

  const cuentaOrigen = cuentasPareja.find((c) => c.id === origenId) || null;
  const cuentaDestino = cuentasPareja.find((c) => c.id === destinoId) || null;
  const montoNumero = Math.max(0, redondearCentavos(monto));

  const handleGuardar = async (e) => {
    e.preventDefault();
    if (!cuentaOrigen || !cuentaDestino || cuentaOrigen.id === cuentaDestino.id) {
      Swal.fire({ icon: "warning", title: "Cuentas inválidas", text: "Elige dos cuentas compartidas diferentes." });
      return;
    }
    if (montoNumero <= 0) {
      Swal.fire({ icon: "warning", title: "Monto inválido", text: "Ingresa un monto mayor a cero." });
      return;
    }

    setGuardando(true);
    try {
      await registrarTraspasoCuentasPareja({
        parejaId,
        cuentaOrigen,
        cuentaDestino,
        monto: montoNumero,
        nota: nota.trim(),
        fechaISO,
        uid: miUid,
      });
      onClose?.();
    } catch (error) {
      console.error("Error al registrar traspaso entre cuentas de pareja:", error);
      Swal.fire({
        icon: "error",
        title: "No se pudo realizar el traspaso",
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
            icon={<FaExchangeAlt />}
            title="Mover dinero entre cuentas"
            description="Transfiere saldo entre tus cuentas compartidas (ej. de débito a cajita o efectivo) sin afectar los aportes."
            tone="blue"
          />

          <RejillaCamposModal>
            <CampoGrupo>
              <span>Sale de</span>
              <SelectCampo value={origenId} onChange={(e) => setOrigenId(e.target.value)} required>
                {cuentasPareja.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} ({formatoMoneda(c.saldoALaFecha || 0)})
                  </option>
                ))}
              </SelectCampo>
            </CampoGrupo>

            <CampoGrupo>
              <span>Entra a</span>
              <SelectCampo value={destinoId} onChange={(e) => setDestinoId(e.target.value)} required>
                {cuentasPareja.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} ({formatoMoneda(c.saldoALaFecha || 0)})
                  </option>
                ))}
              </SelectCampo>
            </CampoGrupo>

            <CampoGrupo as="div">
              <span>Monto a mover</span>
              <MontoHeroPareja>
                <span className="moneda">$</span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  placeholder="0.00"
                  value={monto}
                  onChange={(e) => setMonto(e.target.value)}
                  required
                  autoFocus
                />
              </MontoHeroPareja>
            </CampoGrupo>

            <CampoGrupo as="div">
              <span>Fecha</span>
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
                <span>Nota (opcional)</span>
                <InputConIconoPareja>
                  <FaPen />
                  <input
                    type="text"
                    placeholder="Ej. Retiro a efectivo para despensa, pago de tarjeta..."
                    value={nota}
                    onChange={(e) => setNota(e.target.value)}
                    maxLength={140}
                  />
                </InputConIconoPareja>
              </CampoGrupo>
            </CampoModalCompleto>
          </RejillaCamposModal>

          {cuentaOrigen && cuentaDestino && montoNumero > 0 && (
            <CajaResumenModal>
              <FilaMetrica>
                <span>{cuentaOrigen.nombre} quedará en</span>
                <strong>{formatoMoneda(redondearCentavos((cuentaOrigen.saldoALaFecha || 0) - montoNumero))}</strong>
              </FilaMetrica>
              <FilaMetrica>
                <span>{cuentaDestino.nombre} quedará en</span>
                <strong>{formatoMoneda(redondearCentavos((cuentaDestino.saldoALaFecha || 0) + montoNumero))}</strong>
              </FilaMetrica>
            </CajaResumenModal>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "4px" }}>
            <BtnSecundario type="button" onClick={onClose} disabled={guardando}>
              Cancelar
            </BtnSecundario>
            <BtnPrimario type="submit" disabled={guardando || cuentasPareja.length < 2}>
              <FaSave /> {guardando ? "Moviendo..." : "Realizar traspaso"}
            </BtnPrimario>
          </div>
        </ContenedorFormularioGenerico>
      </form>
    </ModalGenerico>
  );
};
