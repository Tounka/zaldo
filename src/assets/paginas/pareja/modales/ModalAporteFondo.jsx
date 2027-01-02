import { useMemo, useState } from "react";
import { FaHandHoldingUsd, FaPen, FaPiggyBank, FaSave } from "react-icons/fa";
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
  construirMovimientoFondoParejaPayload,
  extraerPeriodoDeFechaISO,
  formatearPeriodoLegible,
  redondearCentavos,
} from "../../../funciones/parejaCalculos";
import {
  agregarMovimientoPareja,
  agregarMovimientoParejaAlLote,
  actualizarPerfilMiembroPareja,
  editarMovimientoPareja,
} from "../../../funciones/firebase/pareja";
import {
  abonarReembolsoACuentaPersonal,
  descontarAporteDeCuentaPersonal,
} from "../../../funciones/devengarPareja";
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
import { useAlAbrir } from "../useAlAbrir";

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
  cuentasPareja = [],
  cuentaParejaInicialId = "",
  cuentaAportePreferidaId = "",
  periodoActual,
  modoInicial = TIPOS_MOVIMIENTO_PAREJA.APORTE,
  miembroInicial = "",
  montoInicial = "",
  notaInicial = "",
  liquidacionSugerida = null,
  movimientoEditar = null,
}) => {
  const formatoMoneda = useFormatoMoneda();
  const esEdicion = Boolean(movimientoEditar?.id);
  const [tipo, setTipo] = useState(modoInicial);
  const [miembroUid, setMiembroUid] = useState(miUid || "");
  const [deUid, setDeUid] = useState(miUid || "");
  const [paraUid, setParaUid] = useState("");
  const [monto, setMonto] = useState("");
  const [fechaISO, setFechaISO] = useState(fechaLocalISO());
  const [nota, setNota] = useState("");
  const [descontarEnZaldo, setDescontarEnZaldo] = useState(false);
  const [cuentaOrigen, setCuentaOrigen] = useState(null);
  const [cuentaParejaId, setCuentaParejaId] = useState("");
  const [guardando, setGuardando] = useState(false);

  const cuentasOrdenadas = useMemo(() => (
    [...cuentasUsuario].sort((a, b) => {
      const prioA = PRIORIDAD_CUENTA_ORIGEN[a?.tipoDeCuenta] ?? 9;
      const prioB = PRIORIDAD_CUENTA_ORIGEN[b?.tipoDeCuenta] ?? 9;
      if (prioA !== prioB) return prioA - prioB;
      return Number(b?.saldoALaFecha || 0) - Number(a?.saldoALaFecha || 0);
    })
  ), [cuentasUsuario]);

  useAlAbrir(isOpen && (movimientoEditar?.id || "nuevo"), () => {
    const hoy = fechaLocalISO();

    if (movimientoEditar?.id) {
      const tipoEdit = movimientoEditar.tipo || TIPOS_MOVIMIENTO_PAREJA.APORTE;
      setTipo(tipoEdit);
      setMonto(String(movimientoEditar.monto ?? ""));
      setFechaISO(movimientoEditar.fechaISO || hoy);
      setNota(movimientoEditar.nota || "");
      setDescontarEnZaldo(false);
      setCuentaOrigen(null);
      setCuentaParejaId(movimientoEditar.cuentaParejaId || "");

      if (tipoEdit === TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION) {
        const deInicial = movimientoEditar.deUid || miUid || miembros[0]?.uid || "";
        const paraInicial = movimientoEditar.paraUid
          || miembros.find((m) => m.uid !== deInicial)?.uid
          || "";
        setDeUid(deInicial);
        setParaUid(paraInicial);
        setMiembroUid(deInicial);
      } else {
        const activo = movimientoEditar.miembroUid || miUid || miembros[0]?.uid || "";
        const otro = miembros.find((m) => m.uid !== activo)?.uid || "";
        setMiembroUid(activo);
        setDeUid(activo);
        setParaUid(otro);
      }
      return;
    }

    const fechaSugerida = periodoActual && !hoy.startsWith(periodoActual)
      ? `${periodoActual}-01`
      : hoy;

    const preferida = cuentasOrdenadas.find((c) => c.id === cuentaAportePreferidaId)
      || cuentasOrdenadas.find((c) => c.tipoDeCuenta === "debito")
      || cuentasOrdenadas.find((c) => c.tipoDeCuenta === "efectivo")
      || cuentasOrdenadas[0]
      || null;
    const esLiquida = preferida && ["debito", "efectivo"].includes(preferida.tipoDeCuenta);

    const cuentaParejaDefault = cuentasPareja.find((c) => c.id === cuentaParejaInicialId)
      || cuentasPareja.find((c) => c.esLiquida !== false && c.tipoDeCuenta !== "credito")
      || cuentasPareja[0]
      || null;

    setTipo(modoInicial || TIPOS_MOVIMIENTO_PAREJA.APORTE);
    setFechaISO(fechaSugerida);
    setCuentaOrigen(preferida);
    setCuentaParejaId(cuentaParejaDefault?.id || "");
    const esEntradaInicial = (
      modoInicial === TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO
      || modoInicial === TIPOS_MOVIMIENTO_PAREJA.RETIRO
    );
    const esAjeno = esEntradaInicial && Boolean(miembroInicial) && miembroInicial !== miUid;
    setDescontarEnZaldo(!esAjeno && Boolean(esEntradaInicial ? preferida : esLiquida));

    if (modoInicial === TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION && liquidacionSugerida) {
      setDeUid(liquidacionSugerida.deUid);
      setParaUid(liquidacionSugerida.paraUid);
      setMonto(String(liquidacionSugerida.monto));
      setNota("Liquidación de gastos compartidos");
    } else {
      const activo = miembroInicial || miUid || miembros[0]?.uid || "";
      const otro = miembros.find((m) => m.uid !== activo)?.uid || "";
      setMiembroUid(activo);
      setDeUid(activo);
      setParaUid(otro);
      const faltante = resumenPorMiembro?.[activo]?.faltanteAporteMes || 0;
      const porRetirar = resumenPorMiembro?.[activo]?.porRetirarDelFondo || 0;
      if (montoInicial !== "" && montoInicial !== null && montoInicial !== undefined && Number(montoInicial) > 0) {
        setMonto(String(montoInicial));
      } else if (modoInicial === TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO && porRetirar > 0) {
        setMonto(String(porRetirar));
      } else if (modoInicial === TIPOS_MOVIMIENTO_PAREJA.APORTE && faltante > 0) {
        setMonto(String(faltante));
      } else {
        setMonto("");
      }
      setNota(
        notaInicial
          || (modoInicial === TIPOS_MOVIMIENTO_PAREJA.APORTE
            ? "Aporte mensual al fondo"
            : modoInicial === TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO
              ? "Reembolso de gastos con tarjeta"
              : ""),
      );
    }
  });

  const infoMiembro = resumenPorMiembro?.[miembroUid];
  const esDeOtro = miembroUid !== miUid;
  const primerNombre = infoMiembro?.nombre?.split(" ")[0] || "tu pareja";
  const montoNumero = Math.max(0, redondearCentavos(monto));

  const esEntradaPersonal = (
    tipo === TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO
    || tipo === TIPOS_MOVIMIENTO_PAREJA.RETIRO
  );

  const puedeSincronizarZaldo = !esEdicion && cuentasOrdenadas.length > 0 && (
    (tipo === TIPOS_MOVIMIENTO_PAREJA.APORTE && miembroUid === miUid)
    || esEntradaPersonal
    || (tipo === TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION && deUid === miUid)
  );

  const periodoOriginal = esEdicion
    ? (movimientoEditar.periodo || extraerPeriodoDeFechaISO(movimientoEditar.fechaISO))
    : "";
  const periodoNuevo = fechaISO ? extraerPeriodoDeFechaISO(fechaISO) : "";
  const cambiaDeMes = Boolean(esEdicion && periodoOriginal && periodoNuevo && periodoNuevo !== periodoOriginal);

  // Lo de la otra persona no entra a mi cuenta salvo que se marque a propósito.
  const cambiarMiembro = (uid) => {
    setMiembroUid(uid);
    if (esEntradaPersonal && !esEdicion) {
      setDescontarEnZaldo(uid === miUid && Boolean(cuentaOrigen));
      const pendiente = resumenPorMiembro?.[uid]?.porRetirarDelFondo || 0;
      if (tipo === TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO && pendiente > 0) setMonto(String(pendiente));
    }
  };

  const cambiarTipo = (nuevo) => {
    setTipo(nuevo);
    const esEntrada = nuevo === TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO || nuevo === TIPOS_MOVIMIENTO_PAREJA.RETIRO;
    if (esEntrada && miembroUid !== miUid) setDescontarEnZaldo(false);
  };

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
      const sincronizaCuenta = puedeSincronizarZaldo && descontarEnZaldo && Boolean(cuentaOrigen?.id);
      const cuentaParejaSeleccionada = cuentasPareja.find((c) => c.id === cuentaParejaId) || null;
      const payload = construirMovimientoFondoParejaPayload({
        tipo,
        monto: montoNumero,
        fechaISO,
        nota,
        miembroUid,
        deUid,
        paraUid,
        miUid,
        cuentaOrigen,
        cuentaPareja: tipo !== TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION ? cuentaParejaSeleccionada : null,
        descuentaCuenta: sincronizaCuenta,
        esEdicion,
      });

      if (esEdicion) {
        await editarMovimientoPareja(parejaId, movimientoEditar.id, payload);
        onClose?.();
        return;
      }

      if (!sincronizaCuenta) {
        await agregarMovimientoPareja(parejaId, payload);
        onClose?.();
        return;
      }

      const datosCuenta = {
        cuenta: cuentaOrigen,
        monto: montoNumero,
        nota: nota.trim(),
        fechaISO,
        uid: miUid,
        agregarAlLote: (lote) => agregarMovimientoParejaAlLote(lote, parejaId, payload),
      };
      const registrado = esEntradaPersonal
        ? await abonarReembolsoACuentaPersonal({
          ...datosCuenta,
          esReembolso: tipo === TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO,
        })
        : await descontarAporteDeCuentaPersonal({
          ...datosCuenta,
          esLiquidacion: tipo === TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION,
        });
      if (!registrado) throw new Error("El movimiento no se guardó en la cuenta personal.");

      if (!esEntradaPersonal) {
        actualizarPerfilMiembroPareja(parejaId, miUid, { cuentaAporteId: cuentaOrigen.id }).catch(() => {});
      }

      onClose?.();
    } catch (error) {
      console.error("Error al registrar movimiento del fondo:", error);
      Swal.fire({ icon: "error", title: "Error", text: "No se guardó nada. Intenta de nuevo." });
    } finally {
      setGuardando(false);
    }
  };

  const titulo = esEdicion
    ? (
      tipo === TIPOS_MOVIMIENTO_PAREJA.APORTE
        ? "Editar aporte al fondo compartido"
        : tipo === TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO
          ? "Editar reembolso del fondo"
          : tipo === TIPOS_MOVIMIENTO_PAREJA.RETIRO
            ? "Editar retiro del fondo"
            : "Editar liquidación entre pareja"
    )
    : (
      tipo === TIPOS_MOVIMIENTO_PAREJA.APORTE
        ? "Subir dinero al fondo compartido"
        : tipo === TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO
          ? "Retirar reembolso del fondo"
          : tipo === TIPOS_MOVIMIENTO_PAREJA.RETIRO
            ? "Registrar retiro de sobrante"
            : "Registrar liquidación entre pareja"
    );

  const tono = tipo === TIPOS_MOVIMIENTO_PAREJA.APORTE
    ? "green"
    : (tipo === TIPOS_MOVIMIENTO_PAREJA.RETIRO || tipo === TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO)
      ? "amber"
      : "blue";

  return (
    <ModalGenerico isOpen={isOpen} onClose={onClose}>
      <form onSubmit={handleGuardar}>
        <ContenedorFormularioGenerico>
          <ModalEncabezado
            icon={tipo === TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION ? <FaHandHoldingUsd /> : <FaPiggyBank />}
            title={titulo}
            tone={tono}
          />

          <RejillaCamposModal>
            <CampoModalCompleto>
              <CampoGrupo>
                <span>Tipo de operación</span>
                <SelectCampo value={tipo} onChange={(e) => cambiarTipo(e.target.value)}>
                  <option value={TIPOS_MOVIMIENTO_PAREJA.APORTE}>Aporte al fondo compartido</option>
                  <option value={TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO}>Reembolso de gastos con tarjeta</option>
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
                  <span>
                    {tipo === TIPOS_MOVIMIENTO_PAREJA.APORTE
                      ? "¿Quién aporta?"
                      : tipo === TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO
                        ? "¿De quién es el reembolso?"
                        : "¿De quién es el dinero?"}
                  </span>
                  <SelectCampo value={miembroUid} onChange={(e) => cambiarMiembro(e.target.value)}>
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

            {tipo !== TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION && cuentasPareja.length > 0 && (
              <CampoModalCompleto>
                <CampoGrupo>
                  <span>
                    {tipo === TIPOS_MOVIMIENTO_PAREJA.APORTE
                      ? "¿A qué cuenta compartida entra?"
                      : "¿De qué cuenta compartida sale?"}
                  </span>
                  <SelectCampo value={cuentaParejaId} onChange={(e) => setCuentaParejaId(e.target.value)}>
                    <option value="">Fondo general (sin cuenta específica)</option>
                    {cuentasPareja.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre} ({formatoMoneda(c.saldoALaFecha || 0)})
                      </option>
                    ))}
                  </SelectCampo>
                </CampoGrupo>
              </CampoModalCompleto>
            )}
          </RejillaCamposModal>

          {cambiaDeMes && (
            <CajaResumenModal>
              <span>
                <strong>Cambio de mes:</strong> al guardar, este registro se moverá de{" "}
                <strong>{formatearPeriodoLegible(periodoOriginal)}</strong> a{" "}
                <strong>{formatearPeriodoLegible(periodoNuevo)}</strong>.
              </span>
            </CajaResumenModal>
          )}

          {esEdicion && (movimientoEditar?.cuentaOrigenNombre || movimientoEditar?.cuentaDestinoNombre) && (
            <CajaResumenModal>
              <span>
                Este movimiento se {movimientoEditar.cuentaOrigenNombre ? "descontó originalmente de" : "abonó originalmente a"}{" "}
                <strong>{movimientoEditar.cuentaOrigenNombre || movimientoEditar.cuentaDestinoNombre}</strong>.
                Al editarlo aquí solo se actualiza en Gastos en pareja (tu movimiento en esa cuenta personal no se modifica).
              </span>
            </CajaResumenModal>
          )}

          {tipo === TIPOS_MOVIMIENTO_PAREJA.APORTE && infoMiembro && infoMiembro.aporteEsperado > 0 && (
            <CajaResumenModal>
              <span>
                Meta mensual de <strong>{infoMiembro.nombre}</strong> ({infoMiembro.porcentajeAporte}% de{" "}
                {formatoMoneda(infoMiembro.salarioMensual)}):{" "}
                <strong>{formatoMoneda(infoMiembro.aporteEsperado)}</strong>.
                Lleva <strong>{formatoMoneda(infoMiembro.aportadoEnPeriodo)}</strong> este mes.
              </span>
              {!esEdicion && infoMiembro.faltanteAporteMes > 0 && (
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

          {tipo === TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO && infoMiembro && (
            <CajaResumenModal>
              <span>
                <strong>{infoMiembro.nombre}</strong> tiene{" "}
                <strong>{formatoMoneda(infoMiembro.porRetirarDelFondo || 0)}</strong> pendientes por retirar
                del fondo por gastos pagados con su tarjeta personal.
              </span>
              {!esEdicion && (infoMiembro.porRetirarDelFondo || 0) > 0 && (
                <div>
                  <BtnSecundario
                    type="button"
                    style={{ minHeight: "32px", fontSize: "12px", padding: "0 10px" }}
                    onClick={() => setMonto(String(infoMiembro.porRetirarDelFondo))}
                  >
                    Usar pendiente ({formatoMoneda(infoMiembro.porRetirarDelFondo)})
                  </BtnSecundario>
                </div>
              )}
            </CajaResumenModal>
          )}

          {puedeSincronizarZaldo && (
            <>
              <CheckboxFila>
                <input
                  type="checkbox"
                  checked={descontarEnZaldo}
                  onChange={(e) => setDescontarEnZaldo(e.target.checked)}
                />
                <span>
                  <strong>
                    {esEntradaPersonal
                      ? (esDeOtro
                        ? `El dinero de ${primerNombre} entró a una cuenta mía`
                        : "Abonar este dinero a una cuenta mía en Zaldo (débito / tarjeta de crédito)")
                      : tipo === TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION
                        ? "Descontar este pago de una cuenta mía (débito / efectivo)"
                        : "Sacar este ingreso de una cuenta mía (débito / efectivo)"}
                  </strong>
                  <br />
                  {esEntradaPersonal
                    ? "Registra el ingreso o abono a tarjeta en tu cuenta personal de Zaldo para que quede cuadrada al instante."
                    : "Registra la salida en tu cuenta de Zaldo para que tu saldo real quede actualizado al instante."}
                </span>
              </CheckboxFila>

              {descontarEnZaldo && (
                <SelectorCuentaDesplegable
                  etiqueta={
                    esEntradaPersonal
                      ? "Cuenta personal (débito / crédito) donde entra el dinero"
                      : "Cuenta personal (débito / efectivo) de donde sale el dinero"
                  }
                  cuentas={cuentasOrdenadas}
                  cuentaSeleccionada={cuentaOrigen}
                  onSeleccionar={setCuentaOrigen}
                  variante="tarjeta"
                  placeholder={esEntradaPersonal ? "Elige tu cuenta o tarjeta" : "Elige tu cuenta de débito"}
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
              {esEdicion && <FaSave />} {guardando ? "Guardando..." : esEdicion ? "Guardar cambios" : "Guardar registro"}
            </BtnPrimario>
          </div>
        </ContenedorFormularioGenerico>
      </form>
    </ModalGenerico>
  );
};
