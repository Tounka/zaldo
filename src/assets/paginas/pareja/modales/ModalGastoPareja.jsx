import { useEffect, useMemo, useState } from "react";
import { FaReceipt, FaSave } from "react-icons/fa";
import Swal from "sweetalert2";
import {
  ModalGenerico,
  ModalEncabezado,
  ContenedorFormularioGenerico,
  RejillaCamposModal,
  CampoModalCompleto,
} from "../../../componentes/Modales/ModalGenerico";
import { SelectorCategoriaVisual } from "../../../componentes/categorias/SelectorCategoriaVisual";
import { categoriasEsqueleto } from "../../../funciones/utils/esqueletos";
import { fechaLocalISO } from "../../../funciones/utils/fechas";
import { useFormatoMoneda } from "../../../funciones/utils/moneda";
import {
  ORIGENES_PAGO_PAREJA,
  REGLAS_REPARTO,
  TIPOS_MOVIMIENTO_PAREJA,
  calcularRepartoGasto,
  extraerPeriodoDeFechaISO,
  redondearCentavos,
} from "../../../funciones/parejaCalculos";
import {
  agregarMovimientoPareja,
  editarMovimientoPareja,
} from "../../../funciones/firebase/pareja";
import {
  BtnPrimario,
  BtnSecundario,
  CajaResumenModal,
  CampoGrupo,
  FilaMetrica,
  InputCampo,
  SelectCampo,
} from "../estilos";

const CATEGORIAS_INTERNAS = new Set(["pagoTarjeta", "transferencia", "ingreso"]);
const CATEGORIAS_GASTO_PAREJA = categoriasEsqueleto.filter(
  (c) => !CATEGORIAS_INTERNAS.has(c.value),
);

export const ModalGastoPareja = ({
  isOpen,
  onClose,
  parejaId,
  miembros = [],
  miUid,
  reglaPorDefecto = REGLAS_REPARTO.EQUITATIVO,
  periodoActual,
  gastoEditar = null,
}) => {
  const formatoMoneda = useFormatoMoneda();
  const [monto, setMonto] = useState("");
  const [categoria, setCategoria] = useState("comida");
  const [fechaISO, setFechaISO] = useState(fechaLocalISO());
  const [nota, setNota] = useState("");
  const [origenPago, setOrigenPago] = useState(ORIGENES_PAGO_PAREJA.FONDO);
  const [pagadoPorUid, setPagadoPorUid] = useState(miUid || "");
  const [tipoReparto, setTipoReparto] = useState(reglaPorDefecto || REGLAS_REPARTO.EQUITATIVO);
  const [porcentajePrimero, setPorcentajePrimero] = useState("50");
  const [montoPrimero, setMontoPrimero] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (gastoEditar) {
      setMonto(String(gastoEditar.monto ?? ""));
      setCategoria(gastoEditar.categoria || "comida");
      setFechaISO(gastoEditar.fechaISO || fechaLocalISO());
      setNota(gastoEditar.nota || "");
      setOrigenPago(gastoEditar.origenPago || ORIGENES_PAGO_PAREJA.FONDO);
      setPagadoPorUid(gastoEditar.pagadoPorUid || miUid || miembros[0]?.uid || "");
      setTipoReparto(gastoEditar.tipoReparto || reglaPorDefecto || REGLAS_REPARTO.EQUITATIVO);
      const primeroUid = miembros[0]?.uid;
      if (primeroUid && gastoEditar.porcentajesReparto?.[primeroUid] !== undefined) {
        setPorcentajePrimero(String(gastoEditar.porcentajesReparto[primeroUid]));
      } else {
        setPorcentajePrimero("50");
      }
      if (primeroUid && gastoEditar.reparto?.[primeroUid] !== undefined) {
        setMontoPrimero(String(gastoEditar.reparto[primeroUid]));
      } else {
        setMontoPrimero("");
      }
      return;
    }

    // Nuevo gasto: si el usuario está viendo otro mes, sugerimos una fecha dentro de ese mes
    const hoy = fechaLocalISO();
    const fechaSugerida = periodoActual && !hoy.startsWith(periodoActual)
      ? `${periodoActual}-01`
      : hoy;
    setMonto("");
    setCategoria("comida");
    setFechaISO(fechaSugerida);
    setNota("");
    setOrigenPago(ORIGENES_PAGO_PAREJA.FONDO);
    setPagadoPorUid(miUid || miembros[0]?.uid || "");
    setTipoReparto(reglaPorDefecto || REGLAS_REPARTO.EQUITATIVO);
    setPorcentajePrimero("50");
    setMontoPrimero("");
  }, [isOpen, gastoEditar, miUid, miembros, reglaPorDefecto, periodoActual]);

  const montoNumero = Math.max(0, redondearCentavos(monto));

  const vistaPrevia = useMemo(() => {
    const primeroUid = miembros[0]?.uid;
    const segundoUid = miembros[1]?.uid;
    const pctA = Math.min(100, Math.max(0, Number(porcentajePrimero) || 0));
    const porcentajesManuales = primeroUid && segundoUid
      ? { [primeroUid]: pctA, [segundoUid]: redondearCentavos(100 - pctA) }
      : null;

    const mA = Math.min(montoNumero, Math.max(0, redondearCentavos(montoPrimero)));
    const montosManuales = primeroUid && segundoUid
      ? { [primeroUid]: mA, [segundoUid]: redondearCentavos(montoNumero - mA) }
      : null;

    return calcularRepartoGasto({
      monto: montoNumero,
      miembros,
      tipoReparto,
      porcentajesManuales,
      montosManuales,
      prioritarioUid: pagadoPorUid || miUid,
    });
  }, [montoNumero, miembros, tipoReparto, porcentajePrimero, montoPrimero, pagadoPorUid, miUid]);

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

    setGuardando(true);
    try {
      const datosGasto = {
        tipo: TIPOS_MOVIMIENTO_PAREJA.GASTO,
        monto: montoNumero,
        categoria,
        fechaISO,
        periodo: extraerPeriodoDeFechaISO(fechaISO),
        nota: nota.trim(),
        origenPago,
        pagadoPorUid: origenPago === ORIGENES_PAGO_PAREJA.PERSONAL ? (pagadoPorUid || miUid) : miUid,
        tipoReparto,
        reparto: vistaPrevia.reparto,
        porcentajesReparto: vistaPrevia.porcentajes,
      };

      if (gastoEditar?.id) {
        await editarMovimientoPareja(parejaId, gastoEditar.id, datosGasto);
      } else {
        await agregarMovimientoPareja(parejaId, {
          ...datosGasto,
          creadoPor: miUid,
        });
      }
      onClose?.();
    } catch (error) {
      console.error("Error al guardar gasto compartido:", error);
      Swal.fire({ icon: "error", title: "No se pudo guardar", text: "Intenta de nuevo." });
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
            description="El gasto se divide automáticamente y quedará listo para el corte mensual."
          />

          <RejillaCamposModal>
            <CampoGrupo>
              <span>Monto total</span>
              <InputCampo
                type="number"
                step="0.01"
                min="0.01"
                placeholder="Ej. 400.00"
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
              <CampoGrupo as="div">
                <span>Categoría</span>
                <SelectorCategoriaVisual
                  value={categoria}
                  onChange={setCategoria}
                  categorias={CATEGORIAS_GASTO_PAREJA}
                  permitirSinCategoria={false}
                />
              </CampoGrupo>
            </CampoModalCompleto>

            <CampoModalCompleto>
              <CampoGrupo>
                <span>Nota / concepto</span>
                <InputCampo
                  type="text"
                  placeholder="Ej. Cena en pareja, súper semanal, luz..."
                  value={nota}
                  onChange={(e) => setNota(e.target.value)}
                  maxLength={140}
                />
              </CampoGrupo>
            </CampoModalCompleto>

            <CampoGrupo>
              <span>¿De dónde salió el dinero?</span>
              <SelectCampo value={origenPago} onChange={(e) => setOrigenPago(e.target.value)}>
                <option value={ORIGENES_PAGO_PAREJA.FONDO}>Cuenta compartida (fondo común)</option>
                <option value={ORIGENES_PAGO_PAREJA.PERSONAL}>Tarjeta / dinero personal de uno</option>
              </SelectCampo>
            </CampoGrupo>

            {origenPago === ORIGENES_PAGO_PAREJA.PERSONAL ? (
              <CampoGrupo>
                <span>¿Quién lo pagó?</span>
                <SelectCampo value={pagadoPorUid} onChange={(e) => setPagadoPorUid(e.target.value)}>
                  {miembros.map((m) => (
                    <option key={m.uid} value={m.uid}>
                      {m.nombre}{m.uid === miUid ? " (Tú)" : ""}
                    </option>
                  ))}
                </SelectCampo>
              </CampoGrupo>
            ) : (
              <CampoGrupo>
                <span>Cómo se divide el gasto</span>
                <SelectCampo value={tipoReparto} onChange={(e) => setTipoReparto(e.target.value)}>
                  <option value={REGLAS_REPARTO.EQUITATIVO}>50% / 50% (Partes iguales)</option>
                  <option value={REGLAS_REPARTO.PROPORCIONAL}>Proporcional al aporte (50% salario)</option>
                  <option value={REGLAS_REPARTO.PORCENTAJE}>Porcentaje manual</option>
                  <option value={REGLAS_REPARTO.MONTO}>Montos exactos</option>
                </SelectCampo>
              </CampoGrupo>
            )}

            {origenPago === ORIGENES_PAGO_PAREJA.PERSONAL && (
              <CampoModalCompleto>
                <CampoGrupo>
                  <span>Cómo se divide el gasto</span>
                  <SelectCampo value={tipoReparto} onChange={(e) => setTipoReparto(e.target.value)}>
                    <option value={REGLAS_REPARTO.EQUITATIVO}>50% / 50% (Partes iguales)</option>
                    <option value={REGLAS_REPARTO.PROPORCIONAL}>Proporcional al aporte (50% salario)</option>
                    <option value={REGLAS_REPARTO.PORCENTAJE}>Porcentaje manual</option>
                    <option value={REGLAS_REPARTO.MONTO}>Montos exactos</option>
                  </SelectCampo>
                </CampoGrupo>
              </CampoModalCompleto>
            )}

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
          </RejillaCamposModal>

          <CajaResumenModal>
            <strong>Vista previa del reparto en el corte</strong>
            {miembros.map((m) => (
              <FilaMetrica key={m.uid}>
                <span>
                  {m.nombre}{m.uid === miUid ? " (Tú)" : ""} ({vistaPrevia.porcentajes[m.uid] ?? 0}%)
                </span>
                <strong>{formatoMoneda(vistaPrevia.reparto[m.uid] ?? 0)}</strong>
              </FilaMetrica>
            ))}
          </CajaResumenModal>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "4px" }}>
            <BtnSecundario type="button" onClick={onClose} disabled={guardando}>
              Cancelar
            </BtnSecundario>
            <BtnPrimario type="submit" disabled={guardando}>
              <FaSave /> {guardando ? "Guardando..." : gastoEditar ? "Guardar cambios" : "Registrar gasto"}
            </BtnPrimario>
          </div>
        </ContenedorFormularioGenerico>
      </form>
    </ModalGenerico>
  );
};
