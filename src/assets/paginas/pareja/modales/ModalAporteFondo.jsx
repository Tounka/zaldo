import { useEffect, useState } from "react";
import { FaHandHoldingUsd, FaPiggyBank } from "react-icons/fa";
import Swal from "sweetalert2";
import {
  ModalGenerico,
  ModalEncabezado,
  ContenedorFormularioGenerico,
  RejillaCamposModal,
  CampoModalCompleto,
} from "../../../componentes/Modales/ModalGenerico";
import { SelectorCuentaDesplegable } from "../../../componentes/cuentas/SelectorCuentaDesplegable";
import { fechaLocalISO } from "../../../funciones/utils/fechas";
import { useFormatoMoneda } from "../../../funciones/utils/moneda";
import {
  TIPOS_MOVIMIENTO_PAREJA,
  extraerPeriodoDeFechaISO,
  redondearCentavos,
} from "../../../funciones/parejaCalculos";
import { agregarMovimientoPareja } from "../../../funciones/firebase/pareja";
import { descontarAporteDeCuentaPersonal } from "../../../funciones/devengarPareja";
import {
  BtnPrimario,
  BtnSecundario,
  CajaResumenModal,
  CampoGrupo,
  CheckboxFila,
  InputCampo,
  SelectCampo,
} from "../estilos";

export const ModalAporteFondo = ({
  isOpen,
  onClose,
  parejaId,
  miembros = [],
  resumenPorMiembro = {},
  miUid,
  cuentasUsuario = [],
  periodoActual,
  modoInicial = TIPOS_MOVIMIENTO_PAREJA.APORTE,
  liquidacionSugerida = null,
}) => {
  const formatoMoneda = useFormatoMoneda();
  const [tipo, setTipo] = useState(modoInicial);
  const [miembroUid, setMiembroUid] = useState(miUid || "");
  const [deUid, setDeUid] = useState(miUid || "");
  const [paraUid, setParaUid] = useState("");
  const [monto, setMonto] = useState("");
  const [fechaISO, setFechaISO] = useState(fechaLocalISO());
  const [nota, setNota] = useState("");
  const [descontarEnZaldo, setDescontarEnZaldo] = useState(false);
  const [cuentaOrigen, setCuentaOrigen] = useState(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const hoy = fechaLocalISO();
    const fechaSugerida = periodoActual && !hoy.startsWith(periodoActual)
      ? `${periodoActual}-01`
      : hoy;

    setTipo(modoInicial || TIPOS_MOVIMIENTO_PAREJA.APORTE);
    setFechaISO(fechaSugerida);
    setDescontarEnZaldo(false);
    setCuentaOrigen(cuentasUsuario.find((c) => c.tipoDeCuenta !== "credito") || cuentasUsuario[0] || null);

    if (modoInicial === TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION && liquidacionSugerida) {
      setDeUid(liquidacionSugerida.deUid);
      setParaUid(liquidacionSugerida.paraUid);
      setMonto(String(liquidacionSugerida.monto));
      setNota("Liquidación de gastos compartidos");
    } else {
      const activo = miUid || miembros[0]?.uid || "";
      const otro = miembros.find((m) => m.uid !== activo)?.uid || "";
      setMiembroUid(activo);
      setDeUid(activo);
      setParaUid(otro);
      const faltante = resumenPorMiembro?.[activo]?.faltanteAporteMes || 0;
      setMonto(modoInicial === TIPOS_MOVIMIENTO_PAREJA.APORTE && faltante > 0 ? String(faltante) : "");
      setNota(modoInicial === TIPOS_MOVIMIENTO_PAREJA.APORTE ? "Aporte mensual (50% salario)" : "");
    }
  }, [isOpen, modoInicial, miUid, miembros, resumenPorMiembro, cuentasUsuario, periodoActual, liquidacionSugerida]);

  const infoMiembro = resumenPorMiembro?.[miembroUid];
  const montoNumero = Math.max(0, redondearCentavos(monto));

  const handleGuardar = async (e) => {
    e.preventDefault();
    if (montoNumero <= 0) {
      Swal.fire({ icon: "warning", title: "Monto inválido", text: "Ingresa un monto mayor a cero." });
      return;
    }

    if (tipo === TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION && (!deUid || !paraUid || deUid === paraUid)) {
      Swal.fire({ icon: "warning", title: "Integrantes inválidos", text: "Quien paga y quien recibe deben ser distintos." });
      return;
    }

    setGuardando(true);
    try {
      const base = {
        tipo,
        monto: montoNumero,
        fechaISO,
        periodo: extraerPeriodoDeFechaISO(fechaISO),
        nota: nota.trim(),
        creadoPor: miUid,
      };

      if (tipo === TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION) {
        await agregarMovimientoPareja(parejaId, {
          ...base,
          deUid,
          paraUid,
        });
      } else {
        await agregarMovimientoPareja(parejaId, {
          ...base,
          miembroUid: miembroUid || miUid,
        });

        // Opcional: reflejar el aporte como transferencia desde una cuenta personal del usuario actual
        if (
          tipo === TIPOS_MOVIMIENTO_PAREJA.APORTE
          && miembroUid === miUid
          && descontarEnZaldo
          && cuentaOrigen?.id
        ) {
          await descontarAporteDeCuentaPersonal({
            cuenta: cuentaOrigen,
            monto: montoNumero,
            nota: nota.trim(),
            fechaISO,
            uid: miUid,
          });
        }
      }

      onClose?.();
    } catch (error) {
      console.error("Error al registrar movimiento del fondo:", error);
      Swal.fire({ icon: "error", title: "Error", text: "No se pudo guardar el registro." });
    } finally {
      setGuardando(false);
    }
  };

  const titulo = tipo === TIPOS_MOVIMIENTO_PAREJA.APORTE
    ? "Subir dinero al fondo compartido"
    : tipo === TIPOS_MOVIMIENTO_PAREJA.RETIRO
      ? "Registrar retiro del fondo"
      : "Registrar liquidación entre pareja";

  const tono = tipo === TIPOS_MOVIMIENTO_PAREJA.APORTE
    ? "green"
    : tipo === TIPOS_MOVIMIENTO_PAREJA.RETIRO
      ? "amber"
      : "blue";

  return (
    <ModalGenerico isOpen={isOpen} onClose={onClose}>
      <form onSubmit={handleGuardar}>
        <ContenedorFormularioGenerico>
          <ModalEncabezado
            icon={tipo === TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION ? <FaHandHoldingUsd /> : <FaPiggyBank />}
            title={titulo}
            description="Lleva el control exacto de cuánto dinero ha puesto cada persona en la cuenta compartida."
            tone={tono}
          />

          <RejillaCamposModal>
            <CampoModalCompleto>
              <CampoGrupo>
                <span>Tipo de operación</span>
                <SelectCampo value={tipo} onChange={(e) => setTipo(e.target.value)}>
                  <option value={TIPOS_MOVIMIENTO_PAREJA.APORTE}>Aporte al fondo compartido</option>
                  <option value={TIPOS_MOVIMIENTO_PAREJA.RETIRO}>Retiro de sobrante del fondo</option>
                  {miembros.length === 2 && (
                    <option value={TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION}>Liquidación directa entre ambos</option>
                  )}
                </SelectCampo>
              </CampoGrupo>
            </CampoModalCompleto>

            {tipo !== TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION ? (
              <CampoModalCompleto>
                <CampoGrupo>
                  <span>{tipo === TIPOS_MOVIMIENTO_PAREJA.APORTE ? "¿Quién aporta?" : "¿Quién retira?"}</span>
                  <SelectCampo value={miembroUid} onChange={(e) => setMiembroUid(e.target.value)}>
                    {miembros.map((m) => (
                      <option key={m.uid} value={m.uid}>
                        {m.nombre}{m.uid === miUid ? " (Tú)" : ""}
                      </option>
                    ))}
                  </SelectCampo>
                </CampoGrupo>
              </CampoModalCompleto>
            ) : (
              <>
                <CampoGrupo>
                  <span>Quién paga</span>
                  <SelectCampo value={deUid} onChange={(e) => setDeUid(e.target.value)}>
                    {miembros.map((m) => (
                      <option key={m.uid} value={m.uid}>{m.nombre}</option>
                    ))}
                  </SelectCampo>
                </CampoGrupo>
                <CampoGrupo>
                  <span>Quién recibe</span>
                  <SelectCampo value={paraUid} onChange={(e) => setParaUid(e.target.value)}>
                    {miembros.map((m) => (
                      <option key={m.uid} value={m.uid}>{m.nombre}</option>
                    ))}
                  </SelectCampo>
                </CampoGrupo>
              </>
            )}

            <CampoGrupo>
              <span>Monto</span>
              <InputCampo
                type="number"
                step="0.01"
                min="0.01"
                placeholder="Ej. 5000.00"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                required
              />
            </CampoGrupo>

            <CampoGrupo>
              <span>Fecha</span>
              <InputCampo
                type="date"
                value={fechaISO}
                onChange={(e) => setFechaISO(e.target.value)}
                required
              />
            </CampoGrupo>

            <CampoModalCompleto>
              <CampoGrupo>
                <span>Nota</span>
                <InputCampo
                  type="text"
                  placeholder="Ej. Quincena 1, aporte 50% salario..."
                  value={nota}
                  onChange={(e) => setNota(e.target.value)}
                  maxLength={140}
                />
              </CampoGrupo>
            </CampoModalCompleto>
          </RejillaCamposModal>

          {tipo === TIPOS_MOVIMIENTO_PAREJA.APORTE && infoMiembro && infoMiembro.aporteEsperado > 0 && (
            <CajaResumenModal>
              <span>
                Meta mensual de <strong>{infoMiembro.nombre}</strong> ({infoMiembro.porcentajeAporte}% de{" "}
                {formatoMoneda(infoMiembro.salarioMensual)}):{" "}
                <strong>{formatoMoneda(infoMiembro.aporteEsperado)}</strong>.
                Lleva <strong>{formatoMoneda(infoMiembro.aportadoEnPeriodo)}</strong> este mes.
              </span>
              {infoMiembro.faltanteAporteMes > 0 && (
                <div>
                  <BtnSecundario
                    type="button"
                    style={{ minHeight: "32px", fontSize: "12px", padding: "0 10px" }}
                    onClick={() => setMonto(String(infoMiembro.faltanteAporteMes))}
                  >
                    Usar faltante del mes ({formatoMoneda(infoMiembro.faltanteAporteMes)})
                  </BtnSecundario>
                </div>
              )}
            </CajaResumenModal>
          )}

          {tipo === TIPOS_MOVIMIENTO_PAREJA.APORTE && miembroUid === miUid && cuentasUsuario.length > 0 && (
            <>
              <CheckboxFila>
                <input
                  type="checkbox"
                  checked={descontarEnZaldo}
                  onChange={(e) => setDescontarEnZaldo(e.target.checked)}
                />
                <span>
                  <strong>También descontar de una de mis cuentas en Zaldo</strong>
                  <br />
                  Registra una salida por transferencia en tu cuenta personal para que tu saldo en Zaldo quede actualizado.
                </span>
              </CheckboxFila>

              {descontarEnZaldo && (
                <SelectorCuentaDesplegable
                  etiqueta="Cuenta personal de donde sale el aporte"
                  cuentas={cuentasUsuario}
                  cuentaSeleccionada={cuentaOrigen}
                  onSeleccionar={setCuentaOrigen}
                />
              )}
            </>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "4px" }}>
            <BtnSecundario type="button" onClick={onClose} disabled={guardando}>
              Cancelar
            </BtnSecundario>
            <BtnPrimario
              type="submit"
              $tono={tipo === TIPOS_MOVIMIENTO_PAREJA.APORTE ? "verde" : "primario"}
              disabled={guardando}
            >
              {guardando ? "Guardando..." : "Guardar registro"}
            </BtnPrimario>
          </div>
        </ContenedorFormularioGenerico>
      </form>
    </ModalGenerico>
  );
};
