import { useEffect, useMemo, useState } from "react";
import {
  FaDollarSign,
  FaHeart,
  FaPen,
  FaPiggyBank,
  FaReceipt,
  FaRegClock,
  FaSave,
  FaUser,
  FaWallet,
} from "react-icons/fa";
import Swal from "sweetalert2";
import {
  ModalGenerico,
  ModalEncabezado,
  ContenedorFormularioGenerico,
  RejillaCamposModal,
  CampoModalCompleto,
} from "../../../componentes/Modales/ModalGenerico";
import { SelectorCategoriaVisual } from "../../../componentes/categorias/SelectorCategoriaVisual";
import { SelectorCuentaDesplegable } from "../../../componentes/cuentas/SelectorCuentaDesplegable";
import { categoriasEsqueleto } from "../../../funciones/utils/esqueletos";
import { fechaLocalISO, fechaLocalISOConDesfase } from "../../../funciones/utils/fechas";
import { useFormatoMoneda } from "../../../funciones/utils/moneda";
import { obtenerUltimaCuentaUsada } from "../../../funciones/utils/preferenciasCaptura";
import { registrarMovimiento } from "../../../funciones/registrarMovimientos";
import {
  ORIGENES_PAGO_PAREJA,
  REGLAS_REPARTO,
  TIPOS_MOVIMIENTO_PAREJA,
  calcularVistaPreviaRepartoPareja,
  extraerPeriodoDeFechaISO,
  redondearCentavos,
} from "../../../funciones/parejaCalculos";
import {
  agregarMovimientoPareja,
  editarMovimientoPareja,
  generarIdMovimientoPareja,
} from "../../../funciones/firebase/pareja";
import {
  BtnPrimario,
  BtnSecundario,
  CajaResumenModal,
  CampoGrupo,
  CheckboxFila,
  ChipFechaPareja,
  FilaFechaPareja,
  FilaMetrica,
  GrupoPillsPareja,
  InputCampo,
  InputConIconoPareja,
  InputFechaPareja,
  MontoHeroPareja,
  PillOpcionPareja,
  SelectCampo,
} from "../estilos";

const CATEGORIAS_INTERNAS = new Set(["pagoTarjeta", "transferencia", "ingreso"]);
const CATEGORIAS_GASTO_PAREJA = categoriasEsqueleto.filter(
  (c) => !CATEGORIAS_INTERNAS.has(c.value),
);

const MODOS_ORIGEN = {
  MI_CUENTA: "miCuenta",
  FONDO: "fondo",
  PAREJA: "pareja",
};

export const ModalGastoPareja = ({
  isOpen,
  onClose,
  parejaId,
  miembros = [],
  miUid,
  cuentasUsuario = [],
  reglaPorDefecto = REGLAS_REPARTO.EQUITATIVO,
  periodoActual,
  gastoEditar = null,
}) => {
  const formatoMoneda = useFormatoMoneda();
  const otroMiembro = useMemo(
    () => miembros.find((m) => m.uid !== miUid) || null,
    [miembros, miUid],
  );

  const [monto, setMonto] = useState("");
  const [categoria, setCategoria] = useState("comida");
  const [fechaISO, setFechaISO] = useState(fechaLocalISO());
  const [nota, setNota] = useState("");
  const [modoOrigen, setModoOrigen] = useState(MODOS_ORIGEN.MI_CUENTA);
  const [cuentaSeleccionada, setCuentaSeleccionada] = useState(null);
  const [pagoAMeses, setPagoAMeses] = useState("revolvente");
  const [registrarEnZaldo, setRegistrarEnZaldo] = useState(true);
  const [desplegadoCategorias, setDesplegadoCategorias] = useState(false);

  const [tipoReparto, setTipoReparto] = useState(reglaPorDefecto || REGLAS_REPARTO.EQUITATIVO);
  const [porcentajePrimero, setPorcentajePrimero] = useState("50");
  const [montoPrimero, setMontoPrimero] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setDesplegadoCategorias(false);

    const ultimaId = obtenerUltimaCuentaUsada();
    const cuentaInicial = cuentasUsuario.find((c) => c.id === ultimaId)
      || cuentasUsuario.find((c) => c.preferida)
      || cuentasUsuario[0]
      || null;
    setCuentaSeleccionada(cuentaInicial);
    setPagoAMeses("revolvente");

    if (gastoEditar) {
      setMonto(String(gastoEditar.monto ?? ""));
      setCategoria(gastoEditar.categoria || "comida");
      setFechaISO(gastoEditar.fechaISO || fechaLocalISO());
      setNota(gastoEditar.nota || "");
      if (gastoEditar.origenPago === ORIGENES_PAGO_PAREJA.PERSONAL) {
        setModoOrigen(
          gastoEditar.pagadoPorUid === miUid || !otroMiembro
            ? MODOS_ORIGEN.MI_CUENTA
            : MODOS_ORIGEN.PAREJA,
        );
      } else {
        setModoOrigen(MODOS_ORIGEN.FONDO);
      }
      setRegistrarEnZaldo(false);
      setTipoReparto(gastoEditar.tipoReparto || reglaPorDefecto || REGLAS_REPARTO.EQUITATIVO);
      const primeroUid = miembros[0]?.uid;
      setPorcentajePrimero(
        primeroUid && gastoEditar.porcentajesReparto?.[primeroUid] !== undefined
          ? String(gastoEditar.porcentajesReparto[primeroUid])
          : "50",
      );
      setMontoPrimero(
        primeroUid && gastoEditar.reparto?.[primeroUid] !== undefined
          ? String(gastoEditar.reparto[primeroUid])
          : "",
      );
      return;
    }

    const hoy = fechaLocalISO();
    const fechaSugerida = periodoActual && !hoy.startsWith(periodoActual)
      ? `${periodoActual}-01`
      : hoy;
    setMonto("");
    setCategoria("comida");
    setFechaISO(fechaSugerida);
    setNota("");
    setModoOrigen(cuentasUsuario.length > 0 ? MODOS_ORIGEN.MI_CUENTA : MODOS_ORIGEN.FONDO);
    setRegistrarEnZaldo(cuentasUsuario.length > 0);
    setTipoReparto(reglaPorDefecto || REGLAS_REPARTO.EQUITATIVO);
    setPorcentajePrimero("50");
    setMontoPrimero("");
  }, [isOpen, gastoEditar, miUid, otroMiembro, miembros, cuentasUsuario, reglaPorDefecto, periodoActual]);

  const montoNumero = Math.max(0, redondearCentavos(monto));
  const pagadoPorUidEfectivo = modoOrigen === MODOS_ORIGEN.PAREJA && otroMiembro
    ? otroMiembro.uid
    : (miUid || miembros[0]?.uid || "");

  const vistaPrevia = useMemo(() => (
    calcularVistaPreviaRepartoPareja({
      monto: montoNumero,
      miembros,
      tipoReparto,
      porcentajePrimero,
      montoPrimero,
      prioritarioUid: pagadoPorUidEfectivo,
    })
  ), [montoNumero, miembros, tipoReparto, porcentajePrimero, montoPrimero, pagadoPorUidEfectivo]);

  const esMiCuenta = modoOrigen === MODOS_ORIGEN.MI_CUENTA;
  const esTarjetaCredito = esMiCuenta && cuentaSeleccionada?.tipoDeCuenta === "credito";

  const handleGuardar = async (e) => {
    e.preventDefault();
    if (montoNumero <= 0) {
      Swal.fire({ icon: "warning", title: "Monto inválido", text: "Ingresa un monto mayor a cero." });
      return;
    }
    if (!categoria) {
      Swal.fire({ icon: "warning", title: "Elige una categoría", text: "Selecciona la categoría del gasto." });
      return;
    }
    if (!gastoEditar && esMiCuenta && registrarEnZaldo && !cuentaSeleccionada?.id) {
      Swal.fire({ icon: "warning", title: "Elige una cuenta", text: "Selecciona la cuenta o tarjeta con la que pagaste." });
      return;
    }

    setGuardando(true);
    try {
      const origenPago = modoOrigen === MODOS_ORIGEN.FONDO
        ? ORIGENES_PAGO_PAREJA.FONDO
        : ORIGENES_PAGO_PAREJA.PERSONAL;

      const datosGasto = {
        tipo: TIPOS_MOVIMIENTO_PAREJA.GASTO,
        monto: montoNumero,
        categoria,
        fechaISO,
        periodo: extraerPeriodoDeFechaISO(fechaISO),
        nota: nota.trim(),
        origenPago,
        pagadoPorUid: origenPago === ORIGENES_PAGO_PAREJA.PERSONAL ? pagadoPorUidEfectivo : miUid,
        tipoReparto,
        reparto: vistaPrevia.reparto,
        porcentajesReparto: vistaPrevia.porcentajes,
      };

      if (gastoEditar?.id) {
        await editarMovimientoPareja(parejaId, gastoEditar.id, datosGasto);
        onClose?.();
        return;
      }

      const debeRegistrarEnZaldo = esMiCuenta && registrarEnZaldo && Boolean(cuentaSeleccionada?.id);
      const parejaMovId = generarIdMovimientoPareja(parejaId);

      if (debeRegistrarEnZaldo) {
        const res = await registrarMovimiento({
          valores: {
            monto: montoNumero,
            tipoDeMovimiento: "gasto",
            categoria,
            nota: nota.trim(),
            fechaMovimiento: fechaISO,
            esPersonal: true,
            esExtraordinario: false,
            pagoAMeses: esTarjetaCredito ? pagoAMeses : null,
            parejaId,
            parejaMovimientoId: parejaMovId,
          },
          cuenta: cuentaSeleccionada,
          uid: miUid,
          festejar: false,
        });
        if (!res?.movimiento) {
          throw new Error("No se pudo descontar de tu cuenta en Zaldo.");
        }
      }

      await agregarMovimientoPareja(
        parejaId,
        {
          ...datosGasto,
          ...(esMiCuenta && cuentaSeleccionada?.id
            ? {
                cuentaPersonalId: cuentaSeleccionada.id,
                cuentaPersonalNombre: cuentaSeleccionada.nombre,
                pagoAMeses: esTarjetaCredito ? pagoAMeses : null,
              }
            : {}),
          ...(debeRegistrarEnZaldo
            ? {
                yaRegistradoEnZaldoPorUid: { [miUid]: true },
                registradoDesdeZaldo: true,
              }
            : {}),
          creadoPor: miUid,
        },
        parejaMovId,
      );

      onClose?.();
    } catch (error) {
      console.error("Error al guardar gasto compartido:", error);
      Swal.fire({
        icon: "error",
        title: "No se pudo guardar",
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
            icon={<FaReceipt />}
            title={gastoEditar ? "Editar gasto compartido" : "Nuevo gasto compartido"}
            description="Registra el gasto como en tu pantalla principal y se divide automáticamente."
          />

          {/* Selector de origen al estilo Zaldo */}
          <CampoGrupo as="div">
            <span>¿De dónde salió el dinero?</span>
            <GrupoPillsPareja $cols={otroMiembro ? 3 : 2}>
              <PillOpcionPareja
                type="button"
                $activo={modoOrigen === MODOS_ORIGEN.MI_CUENTA}
                onClick={() => {
                  setModoOrigen(MODOS_ORIGEN.MI_CUENTA);
                  if (!gastoEditar && cuentasUsuario.length > 0) setRegistrarEnZaldo(true);
                }}
              >
                <FaWallet /> Mi cuenta
              </PillOpcionPareja>
              <PillOpcionPareja
                type="button"
                $activo={modoOrigen === MODOS_ORIGEN.FONDO}
                onClick={() => setModoOrigen(MODOS_ORIGEN.FONDO)}
              >
                <FaPiggyBank /> Fondo común
              </PillOpcionPareja>
              {otroMiembro && (
                <PillOpcionPareja
                  type="button"
                  $activo={modoOrigen === MODOS_ORIGEN.PAREJA}
                  onClick={() => setModoOrigen(MODOS_ORIGEN.PAREJA)}
                >
                  <FaUser /> Pagó {otroMiembro.nombre.split(" ")[0]}
                </PillOpcionPareja>
              )}
            </GrupoPillsPareja>
          </CampoGrupo>

          {/* Selector visual de cuenta/tarjeta del usuario */}
          {!gastoEditar && esMiCuenta && cuentasUsuario.length > 0 && (
            <>
              <SelectorCuentaDesplegable
                etiqueta="Cuenta o tarjeta con la que pagaste"
                cuentas={cuentasUsuario}
                cuentaSeleccionada={cuentaSeleccionada}
                onSeleccionar={setCuentaSeleccionada}
                variante="tarjeta"
                placeholder="Elige tu cuenta o tarjeta"
              />
              <CheckboxFila>
                <input
                  type="checkbox"
                  checked={registrarEnZaldo}
                  onChange={(e) => setRegistrarEnZaldo(e.target.checked)}
                />
                <span>
                  <strong>Registrar también en esta cuenta de Zaldo ahora</strong>
                  <br />
                  Descuenta el gasto de tu saldo de inmediato, igual que desde la pantalla principal.
                </span>
              </CheckboxFila>
            </>
          )}

          <RejillaCamposModal>
            <CampoGrupo as="div">
              <span>Monto total</span>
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
                <span>Categoría</span>
                <SelectorCategoriaVisual
                  value={categoria}
                  onChange={setCategoria}
                  categorias={CATEGORIAS_GASTO_PAREJA}
                  permitirSinCategoria={false}
                  desplegado={desplegadoCategorias}
                  onDesplegadoChange={setDesplegadoCategorias}
                />
              </CampoGrupo>
            </CampoModalCompleto>

            {!desplegadoCategorias && esTarjetaCredito && !gastoEditar && registrarEnZaldo && (
              <CampoModalCompleto>
                <CampoGrupo as="div">
                  <span>Forma de pago en tarjeta de crédito</span>
                  <GrupoPillsPareja $cols={2}>
                    <PillOpcionPareja
                      type="button"
                      $activo={pagoAMeses === "revolvente"}
                      onClick={() => setPagoAMeses("revolvente")}
                    >
                      <FaDollarSign /> Contado (No MSI)
                    </PillOpcionPareja>
                    <PillOpcionPareja
                      type="button"
                      $activo={pagoAMeses === "msi"}
                      onClick={() => setPagoAMeses("msi")}
                    >
                      <FaRegClock /> A Meses (MSI)
                    </PillOpcionPareja>
                  </GrupoPillsPareja>
                </CampoGrupo>
              </CampoModalCompleto>
            )}

            {!desplegadoCategorias && (
              <>
                <CampoModalCompleto>
                  <CampoGrupo>
                    <span>Cómo se divide el gasto</span>
                    <SelectCampo value={tipoReparto} onChange={(e) => setTipoReparto(e.target.value)}>
                      <option value={REGLAS_REPARTO.EQUITATIVO}>50% / 50% (Partes iguales)</option>
                      <option value={REGLAS_REPARTO.PROPORCIONAL}>Proporcional a sus aportes</option>
                      <option value={REGLAS_REPARTO.PORCENTAJE}>Porcentaje manual</option>
                      <option value={REGLAS_REPARTO.MONTO}>Montos exactos</option>
                    </SelectCampo>
                  </CampoGrupo>
                </CampoModalCompleto>

                {tipoReparto === REGLAS_REPARTO.PORCENTAJE && miembros.length === 2 && (
                  <CampoModalCompleto>
                    <CampoGrupo>
                      <span>Porcentaje para {miembros[0].nombre} (el resto va para {miembros[1].nombre})</span>
                      <InputCampo
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={porcentajePrimero}
                        onChange={(e) => setPorcentajePrimero(e.target.value)}
                      />
                    </CampoGrupo>
                  </CampoModalCompleto>
                )}

                {tipoReparto === REGLAS_REPARTO.MONTO && miembros.length === 2 && (
                  <CampoModalCompleto>
                    <CampoGrupo>
                      <span>Monto para {miembros[0].nombre} (el resto va para {miembros[1].nombre})</span>
                      <InputCampo
                        type="number"
                        min="0"
                        max={montoNumero || undefined}
                        step="0.01"
                        value={montoPrimero}
                        onChange={(e) => setMontoPrimero(e.target.value)}
                      />
                    </CampoGrupo>
                  </CampoModalCompleto>
                )}

                <CampoModalCompleto>
                  <CampoGrupo as="div">
                    <span>Nota / concepto</span>
                    <InputConIconoPareja>
                      <FaPen />
                      <input
                        type="text"
                        placeholder="Ej. Cena en pareja, súper semanal, luz..."
                        value={nota}
                        onChange={(e) => setNota(e.target.value)}
                        maxLength={140}
                      />
                    </InputConIconoPareja>
                  </CampoGrupo>
                </CampoModalCompleto>
              </>
            )}
          </RejillaCamposModal>

          {!desplegadoCategorias && (
            <>
              <CajaResumenModal>
                <strong>
                  <FaHeart color="#9d174d" style={{ marginRight: 6, verticalAlign: "middle" }} />
                  Vista previa del reparto
                </strong>
                {miembros.length >= 2 ? (
                  miembros.map((m) => (
                    <FilaMetrica key={m.uid}>
                      <span>
                        {m.nombre}{m.uid === miUid ? " (Tú)" : ""} ({vistaPrevia.porcentajes[m.uid] ?? 0}%)
                      </span>
                      <strong>{formatoMoneda(vistaPrevia.reparto[m.uid] ?? 0)}</strong>
                    </FilaMetrica>
                  ))
                ) : (
                  <span>
                    Se guardará con la regla elegida y se repartirá al enlazar la segunda cuenta.
                  </span>
                )}
              </CajaResumenModal>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "4px" }}>
                <BtnSecundario type="button" onClick={onClose} disabled={guardando}>
                  Cancelar
                </BtnSecundario>
                <BtnPrimario type="submit" disabled={guardando}>
                  <FaSave /> {guardando ? "Guardando..." : gastoEditar ? "Guardar cambios" : "Registrar gasto"}
                </BtnPrimario>
              </div>
            </>
          )}
        </ContenedorFormularioGenerico>
      </form>
    </ModalGenerico>
  );
};
