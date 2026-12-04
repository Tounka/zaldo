import { useEffect, useMemo, useState } from "react";
import { FaHandHoldingUsd, FaPen, FaPiggyBank } from "react-icons/fa";
import Swal from "sweetalert2";
import {
  ModalGenerico,
  ModalEncabezado,
  ContenedorFormularioGenerico,
  RejillaCamposModal,
  CampoModalCompleto,
} from "../../../componentes/Modales/ModalGenerico";
import { SelectorCuentaDesplegable } from "../../../componentes/cuentas/SelectorCuentaDesplegable";
import { fechaLocalISO, fechaLocalISOConDesfase } from "../../../funciones/utils/fechas";
import { useFormatoMoneda } from "../../../funciones/utils/moneda";
import {
  TIPOS_MOVIMIENTO_PAREJA,
  extraerPeriodoDeFechaISO,
  redondearCentavos,
} from "../../../funciones/parejaCalculos";
import {
  agregarMovimientoPareja,
  actualizarPerfilMiembroPareja,
} from "../../../funciones/firebase/pareja";
import { descontarAporteDeCuentaPersonal } from "../../../funciones/devengarPareja";
import {
  BtnPrimario,
  BtnSecundario,
  CajaResumenModal,
  CampoGrupo,
  CheckboxFila,
  ChipFechaPareja,
  FilaFechaPareja,
  InputConIconoPareja,
  InputFechaPareja,
  MontoHeroPareja,
  SelectCampo,
} from "../estilos";

const PRIORIDAD_CUENTA_ORIGEN = {
  debito: 0,
  efectivo: 1,
  inversion: 2,
  credito: 3,
};

export const ModalAporteFondo = ({
  isOpen,
  onClose,
  parejaId,
  miembros = [],
  resumenPorMiembro = {},
  miUid,
  cuentasUsuario = [],
  cuentaAportePreferidaId = "",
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

  const cuentasOrdenadas = useMemo(() => (
    [...cuentasUsuario].sort((a, b) => {
      const prioA = PRIORIDAD_CUENTA_ORIGEN[a?.tipoDeCuenta] ?? 9;
      const prioB = PRIORIDAD_CUENTA_ORIGEN[b?.tipoDeCuenta] ?? 9;
      if (prioA !== prioB) return prioA - prioB;
      return Number(b?.saldoALaFecha || 0) - Number(a?.saldoALaFecha || 0);
    })
  ), [cuentasUsuario]);

  useEffect(() => {
    if (!isOpen) return;
    const hoy = fechaLocalISO();
    const fechaSugerida = periodoActual && !hoy.startsWith(periodoActual)
      ? `${periodoActual}-01`
      : hoy;

    const preferida = cuentasOrdenadas.find((c) => c.id === cuentaAportePreferidaId)
      || cuentasOrdenadas.find((c) => c.tipoDeCuenta === "debito")
      || cuentasOrdenadas.find((c) => c.tipoDeCuenta === "efectivo")
      || cuentasOrdenadas[0]
      || null;
    const esLiquida = preferida && ["debito", "efectivo"].includes(preferida.tipoDeCuenta);

    setTipo(modoInicial || TIPOS_MOVIMIENTO_PAREJA.APORTE);
    setFechaISO(fechaSugerida);
    setCuentaOrigen(preferida);
    setDescontarEnZaldo(Boolean(esLiquida));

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
      setNota(modoInicial === TIPOS_MOVIMIENTO_PAREJA.APORTE ? "Aporte mensual al fondo" : "");
    }
  }, [
    isOpen,
    modoInicial,
    miUid,
    miembros,
    resumenPorMiembro,
    cuentasOrdenadas,
    cuentaAportePreferidaId,
    periodoActual,
    liquidacionSugerida,
  ]);

  const infoMiembro = resumenPorMiembro?.[miembroUid];
  const montoNumero = Math.max(0, redondearCentavos(monto));

  const puedeDescontarDeZaldo = cuentasOrdenadas.length > 0 && (
    (tipo === TIPOS_MOVIMIENTO_PAREJA.APORTE && miembroUid === miUid)
    || (tipo === TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION && deUid === miUid)
  );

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

      const descuentaCuenta = puedeDescontarDeZaldo && descontarEnZaldo && Boolean(cuentaOrigen?.id);

      if (tipo === TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION) {
        await agregarMovimientoPareja(parejaId, {
          ...base,
          deUid,
          paraUid,
          ...(descuentaCuenta
            ? { cuentaOrigenId: cuentaOrigen.id, cuentaOrigenNombre: cuentaOrigen.nombre }
            : {}),
        });
      } else {
        await agregarMovimientoPareja(parejaId, {
          ...base,
          miembroUid: miembroUid || miUid,
          ...(descuentaCuenta
            ? { cuentaOrigenId: cuentaOrigen.id, cuentaOrigenNombre: cuentaOrigen.nombre }
            : {}),
        });
      }

      if (descuentaCuenta) {
        await descontarAporteDeCuentaPersonal({
          cuenta: cuentaOrigen,
          monto: montoNumero,
          nota: nota.trim(),
          fechaISO,
          uid: miUid,
          esLiquidacion: tipo === TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION,
        });
        actualizarPerfilMiembroPareja(parejaId, miUid, { cuentaAporteId: cuentaOrigen.id }).catch(() => {});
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
            description="El ingreso puede salir directo de tu cuenta de débito o efectivo en Zaldo."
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
                      <option key={m.uid} value={m.uid}>
                        {m.nombre}{m.uid === miUid ? " (Tú)" : ""}
                      </option>
                    ))}
                  </SelectCampo>
                </CampoGrupo>
                <CampoGrupo>
                  <span>Quién recibe</span>
                  <SelectCampo value={paraUid} onChange={(e) => setParaUid(e.target.value)}>
                    {miembros.map((m) => (
                      <option key={m.uid} value={m.uid}>
                        {m.nombre}{m.uid === miUid ? " (Tú)" : ""}
                      </option>
                    ))}
                  </SelectCampo>
                </CampoGrupo>
              </>
            )}

            <CampoGrupo as="div">
              <span>Monto</span>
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
              <span>¿Cuándo fue?</span>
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
                <span>Nota</span>
                <InputConIconoPareja>
                  <FaPen />
                  <input
                    type="text"
                    placeholder="Ej. Quincena 1, transferencia desde débito..."
                    value={nota}
                    onChange={(e) => setNota(e.target.value)}
                    maxLength={140}
                  />
                </InputConIconoPareja>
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

          {puedeDescontarDeZaldo && (
            <>
              <CheckboxFila>
                <input
                  type="checkbox"
                  checked={descontarEnZaldo}
                  onChange={(e) => setDescontarEnZaldo(e.target.checked)}
                />
                <span>
                  <strong>
                    {tipo === TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION
                      ? "Descontar este pago de una cuenta mía (débito / efectivo)"
                      : "Sacar este ingreso de una cuenta mía (débito / efectivo)"}
                  </strong>
                  <br />
                  Registra la salida en tu cuenta de Zaldo para que tu saldo real quede actualizado al instante.
                </span>
              </CheckboxFila>

              {descontarEnZaldo && (
                <SelectorCuentaDesplegable
                  etiqueta="Cuenta personal (débito / efectivo) de donde sale el dinero"
                  cuentas={cuentasOrdenadas}
                  cuentaSeleccionada={cuentaOrigen}
                  onSeleccionar={setCuentaOrigen}
                  variante="tarjeta"
                  placeholder="Elige tu cuenta de débito"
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
