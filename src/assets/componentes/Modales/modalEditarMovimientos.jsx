import { useState } from "react";
import { avisarError } from "../../funciones/utils/avisos";
import { useAppStore } from "../../stores/useAppStore";
import { corregirMovimiento } from "../../funciones/registrarMovimientos";
import {
  confirmarBorradoMovimiento, mensajeDeFallo, preguntarSiFueAMeses,
} from "../../funciones/confirmarBorradoMovimiento";
import { Field, Form, Formik } from "formik";
import styled from "styled-components";
import {
  FaPen,
  FaDollarSign,
  FaArrowDown,
  FaArrowUp,
  FaUser,
  FaCheck,
  FaEdit,
  FaExclamationTriangle,
  FaEyeSlash,
  FaTrashAlt,
  FaMagic,
  FaSpinner,
} from "react-icons/fa";
import { fechaLocalISO } from "../../funciones/utils/fechas";
import { BadgeCategoria } from "../../funciones/utils/coloresCategorias";
import { ContenedorFormularioGenerico, ModalEncabezado, RejillaCamposModal } from "./ModalGenerico";
import { SelectorCategoriaVisual } from "../categorias/SelectorCategoriaVisual";
import { useAutoCategoria } from "../categorias/useAutoCategoria";
import { normalizarCategoriaCompra } from "../../funciones/categoriasCompra";

const ContenedorModal = styled(ContenedorFormularioGenerico)`
  gap: 16px;
  padding-bottom: 24px;
`;

const FormularioStyled = styled(Form)`
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const MontoHeroContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const MontoHeroInputWrapper = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  height: 54px;
  padding: 0 16px;
  border: 2px solid #cbd5e1;
  border-radius: 12px;
  background: #ffffff;
  transition: 0.2s ease; transition-property: var(--animables);

  &:focus-within {
    border-color: #533b8f;
    box-shadow: 0 0 0 4px rgba(83, 59, 143, 0.15);
  }

  span.moneda {
    font-size: 22px;
    font-weight: 800;
    color: #533b8f;
  }

  input {
    width: 100%;
    border: none;
    outline: none;
    background: transparent;
    font-size: 24px;
    font-weight: 800;
    color: #0f172a;
    font-family: 'SF Mono', 'Fira Code', monospace;
  }
`;

const AvisoMonto = styled.p`
  margin: 0;
  color: #94a3b8;
  font-size: 11px;
  text-align: center;
`;

const CampoWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const BotonSugerirIA = styled.button`
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 9px;
  border: 1px solid #d8cff0;
  border-radius: 8px;
  background: #f5f3ff;
  color: #5b21b6;
  font: inherit;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;

  &:hover:not(:disabled) {
    background: #ede9fe;
    border-color: #7c3aed;
  }

  &:disabled {
    opacity: 0.55;
    cursor: default;
  }

  svg {
    font-size: 10px;
  }

  .girar {
    animation: girarAutoCatEdit 0.9s linear infinite;
  }

  @keyframes girarAutoCatEdit {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
`;

const BadgeAutoCategoria = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  width: fit-content;
  margin-top: 2px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 700;
  color: ${({ $error, $origen }) => (
    $error ? "#b91c1c" : $origen === "historial" ? "#047857" : "#5b21b6"
  )};
  background: ${({ $error, $origen }) => (
    $error ? "#fef2f2" : $origen === "historial" ? "#ecfdf5" : "#f5f3ff"
  )};
  border: 1px solid ${({ $error, $origen }) => (
    $error ? "#fecaca" : $origen === "historial" ? "#a7f3d0" : "#ddd6fe"
  )};

  svg {
    font-size: 9.5px;
  }
`;

const InputConIcono = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  height: 42px;
  padding: 0 12px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: #f8fafc;
  transition: 0.2s ease; transition-property: var(--animables);

  &:focus-within {
    border-color: #533b8f;
    background: #ffffff;
    box-shadow: 0 0 0 3px rgba(83, 59, 143, 0.12);
  }

  svg {
    color: #533b8f;
    font-size: 14px;
    flex-shrink: 0;
  }

  input,
  select {
    width: 100%;
    border: none;
    outline: none;
    background: transparent;
    font-size: 13px;
    color: #0f172a;
    font-family: inherit;

    &::placeholder {
      color: #94a3b8;
    }
  }
`;

const SelectorTipoWrapper = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  padding: 4px;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: #f1f5f9;
`;

const BotonTipo = styled.button`
  height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: 0;
  border-radius: 9px;
  background: ${({ $activo, $tipo }) => {
    if (!$activo) return "transparent";
    return $tipo === "gasto"
      ? "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)"
      : "linear-gradient(135deg, #10b981 0%, #059669 100%)";
  }};
  color: ${({ $activo }) => ($activo ? "#ffffff" : "#64748b")};
  font: inherit;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, transform 0.15s ease;

  &:hover {
    background: ${({ $activo }) => ($activo ? undefined : "#e2e8f0")};
    color: ${({ $activo }) => ($activo ? "#ffffff" : "#1e293b")};
  }

  &:focus-visible {
    outline: 2px solid #533b8f;
    outline-offset: 2px;
  }

  @media (max-width: 480px) {
    height: 38px;
    font-size: 12px;
  }
`;

const InputNotaPrincipal = styled(InputConIcono)`
  height: 54px;
`;

const RejillaCamposPrincipales = styled(RejillaCamposModal)`
  align-items: start;
`;

const RejillaCategorias = styled.div`
  width: 100%;
`;

/* Layout Categoría a la izquierda + Switches a la derecha */
const FilaCategoriaYSwitches = styled.div`
  display: flex;
  align-items: stretch;
  gap: 10px;
  width: 100%;

  @media (max-width: 440px) {
    gap: 8px;
  }
`;

const ColumnaCategoria = styled.div`
  flex: 0 0 135px;
  width: 135px;
  display: flex;
  flex-direction: column;

  @media (max-width: 480px) {
    flex: 0 0 115px;
    width: 115px;
  }
`;

const ColumnaSwitches = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  justify-content: space-between;
`;

const RejillaClasificacion = styled(RejillaCamposModal)`
  align-items: stretch;

  > label {
    height: 100%;
    box-sizing: border-box;
  }
`;

const TarjetaGastoPersonal = styled.label`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 12px;
  border: 1.5px solid ${({ $checked }) => ($checked ? "#a78bfa" : "#e2e8f0")};
  background: ${({ $checked }) => ($checked ? "#f5f3ff" : "#ffffff")};
  cursor: pointer;
  transition: 0.2s ease; transition-property: var(--animables);
  flex: 1;
  min-height: 48px;

  &:hover {
    border-color: #7c3aed;
  }

  @media (max-width: 480px) {
    padding: 6px 9px;
  }
`;

const TarjetaGastoExtraordinario = styled(TarjetaGastoPersonal)`
  border-color: ${({ $checked }) => ($checked ? "#f59e0b" : "#e2e8f0")};
  background: ${({ $checked }) => ($checked ? "#fffbeb" : "#ffffff")};

  &:hover {
    border-color: #d97706;
  }
`;

const InfoPersonal = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
`;

const TituloPersonal = styled.span`
  font-size: 12px;
  font-weight: 700;
  color: ${({ $checked }) => ($checked ? "#5b21b6" : "#334155")};
  display: flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

  svg {
    font-size: 11px;
    flex-shrink: 0;
  }
`;

const SubtituloPersonal = styled.span`
  font-size: 10px;
  color: #64748b;
  line-height: 1.15;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;

const SwitchTrack = styled.div`
  width: 36px;
  height: 20px;
  border-radius: 999px;
  background: ${({ $checked }) => ($checked ? "#7c3aed" : "#cbd5e1")};
  position: relative;
  transition: background 0.2s ease;
  flex-shrink: 0;

  &::after {
    content: "";
    position: absolute;
    top: 2px;
    left: ${({ $checked }) => ($checked ? "18px" : "2px")};
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: #ffffff;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
    transition: left 0.2s ease;
  }

  input {
    display: none;
  }
`;

const AvisoMovimientoInterno = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px;
  border: 1px solid #d8cff0;
  border-radius: 12px;
  background: #f2effd;
  color: #3730a3;
  font-size: 12px;
  line-height: 1.4;

  svg {
    font-size: 16px;
    color: #432d79;
    flex-shrink: 0;
    margin-top: 2px;
  }
`;

const BtnSubmitModerno = styled.button`
  height: 46px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: none;
  border-radius: 12px;
  background: linear-gradient(135deg, #533b8f 0%, #432d79 100%);
  color: #ffffff;
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(83, 59, 143, 0.35);
  transition: 0.15s ease; transition-property: var(--animables);
  margin-top: 4px;

  &:hover {
    transform: translateY(-1px);
    box-shadow: 0 6px 18px rgba(83, 59, 143, 0.45);
  }

  &:disabled {
    opacity: 0.6;
    cursor: wait;
  }
`;

const esMovimientoInterno = (movimiento = {}) =>
  Boolean(
    movimiento.esTransferencia ||
      movimiento.cuentaDestino ||
      movimiento.cuentaDestinoNombre ||
      movimiento.tipoOperacion === "transferencia" ||
      movimiento.tipoOperacion === "pago_tarjeta" ||
      movimiento.esAjusteSaldo === true ||
      ["transferencia", "pagoTarjeta", "ajusteDeSaldo", "ajusteDeSaldoMSI"].includes(
        movimiento.categoria
      )
  );

const esMovimientoInternoEstructural = (movimiento = {}) =>
  Boolean(
    movimiento.esTransferencia ||
      movimiento.cuentaDestino ||
      movimiento.cuentaDestinoNombre ||
      movimiento.tipoOperacion === "transferencia" ||
      movimiento.tipoOperacion === "pago_tarjeta" ||
      movimiento.esAjusteSaldo === true
  );

const CampoFecha = styled.label`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  color: #211b38;
  font-size: 13px;
  font-weight: 600;

  input {
    height: 40px;
    padding: 0 11px;
    border: 1px solid #ddd6e6;
    border-radius: 9px;
    background: #fff;
    color: #40374d;
    font: inherit;

    &:focus { outline: none; border-color: var(--colorMorado); box-shadow: 0 0 0 3px rgba(83, 59, 143, .1); }
  }
`;

const BtnEliminar = styled.button`
  display: inline-flex;
  align-items: center;
  align-self: center;
  gap: 7px;
  min-height: 40px;
  padding: 0 14px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--colorRojo);
  font: inherit;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;

  &:hover { background: rgba(219, 43, 57, .07); }
  &:disabled { opacity: .5; cursor: wait; }
`;

export const ModalEditarMovimiento = ({ movimiento, onClose, onActualizado, onEliminado }) => {
  const usuario = useAppStore((state) => state.usuario);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [desplegadoCategorias, setDesplegadoCategorias] = useState(false);
  const movimientoInterno = esMovimientoInterno(movimiento);
  const movimientoInternoEstructural = esMovimientoInternoEstructural(movimiento);

  const initialValues = {
    monto: Math.abs(movimiento.monto),
    tipoDeMovimiento: movimiento.monto < 0 ? "gasto" : "ingreso",
    // Ajustes, transferencias y pagos de tarjeta no son categorías de compra;
    // normalizarlas las vaciaba y al guardar se perdía el tipo del movimiento.
    categoria: normalizarCategoriaCompra(movimiento.categoria || "") || movimiento.categoria || "",
    nota: movimiento.nota || "",
    fechaMovimiento: fechaLocalISO(movimiento.fechaMovimiento.toDate()),
    esPersonal:
      !movimientoInterno &&
      Boolean(
        movimiento.esPersonal ||
          (movimiento.categoria === "personal" && movimiento.monto < 0)
      ),
    ignorarEnResumen: !movimientoInterno && Boolean(movimiento.ignorarEnResumen),
    esExtraordinario: !movimientoInterno && Boolean(movimiento.esExtraordinario),
  };

  const onSubmit = async (values) => {
    if (isSubmitting) return;
    setIsSubmitting(true);

    try {
      const montoFirmado = Number(values.monto) * (values.tipoDeMovimiento === "gasto" ? -1 : 1);
      const pagoAMeses = montoFirmado !== Number(movimiento.monto) ? await preguntarSiFueAMeses(movimiento) : null;
      if (pagoAMeses === undefined) return;

      const editado = await corregirMovimiento({ movimiento, valores: values, uid: usuario.uid, pagoAMeses });
      if (!editado) {
        avisarError("Ese movimiento ya no existe. Recarga para ver tu historial al día.");
        return;
      }
      onActualizado?.(movimiento, editado);
      onClose();
    } catch (error) {
      avisarError(mensajeDeFallo(error), error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const eliminar = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    const borrado = await confirmarBorradoMovimiento(movimiento, usuario.uid);
    setIsSubmitting(false);
    if (!borrado) return;
    onEliminado?.(movimiento);
    onClose();
  };

  return (
    <ContenedorModal>
      <ModalEncabezado
        icon={<FaEdit />}
        title="Editar Movimiento"
      />

      <Formik initialValues={initialValues} onSubmit={onSubmit}>
        {({ values, setFieldValue }) => (
          <FormularioEditarContenido
            movimiento={movimiento}
            movimientoInternoEstructural={movimientoInternoEstructural}
            values={values}
            setFieldValue={setFieldValue}
            desplegadoCategorias={desplegadoCategorias}
            setDesplegadoCategorias={setDesplegadoCategorias}
            isSubmitting={isSubmitting}
            eliminar={eliminar}
          />
        )}
      </Formik>
    </ContenedorModal>
  );
};
const FormularioEditarContenido = ({
  movimiento,
  movimientoInternoEstructural,
  values,
  setFieldValue,
  desplegadoCategorias,
  setDesplegadoCategorias,
  isSubmitting,
  eliminar,
}) => {
  const movimientoInternoActual = esMovimientoInterno({
    ...movimiento,
    categoria: values.categoria,
  });

  const autoCategoria = useAutoCategoria({
    nota: values.nota,
    tipoDeMovimiento: values.tipoDeMovimiento,
    categoriaActual: values.categoria,
    disabled: movimientoInternoActual,
    autoIA: false,
    onAplicar: (cat) => setFieldValue("categoria", cat),
  });

  const seleccionarCategoriaManual = (categoria) => {
    autoCategoria.marcarManual();
    setFieldValue("categoria", categoria);
  };

  const cambiarTipoMovimiento = (tipo) => {
    setFieldValue("tipoDeMovimiento", tipo);

    // Una categoría reservada para transferencias solo debe bloquear
    // los resúmenes cuando realmente se trata de un movimiento interno.
    // Si fue elegida por error en un movimiento normal, la convertimos
    // al concepto correspondiente para que el cambio también impacte
    // los cálculos.
    if (
      !movimientoInternoEstructural &&
      ["transferencia", "pagoTarjeta", "ajusteDeSaldo", "ajusteDeSaldoMSI"].includes(values.categoria)
    ) {
      setFieldValue("categoria", tipo === "ingreso" ? "ingreso" : "");
    }
  };

  return (
          <FormularioStyled>
            {!movimientoInternoEstructural && (
              <SelectorTipoWrapper aria-label="Tipo de movimiento">
                <BotonTipo
                  type="button"
                  $tipo="gasto"
                  $activo={values.tipoDeMovimiento === "gasto"}
                  onClick={() => cambiarTipoMovimiento("gasto")}
                >
                  <FaArrowDown /> Gasto
                </BotonTipo>
                <BotonTipo
                  type="button"
                  $tipo="ingreso"
                  $activo={values.tipoDeMovimiento === "ingreso"}
                  onClick={() => cambiarTipoMovimiento("ingreso")}
                >
                  <FaArrowUp /> Ingreso
                </BotonTipo>
              </SelectorTipoWrapper>
            )}

            <RejillaCamposPrincipales>
              <MontoHeroContainer>
                <MontoHeroInputWrapper>
                  <span className="moneda">$</span>
                  <Field
                    name="monto"
                    type="number" inputMode="decimal"
                    min="0.01"
                    step="0.01"
                    required
                    placeholder="0.00"
                  />
                </MontoHeroInputWrapper>
                <AvisoMonto>
                  {movimiento.cuentaDestino
                    ? "Se corrige el saldo de ambas cuentas"
                    : "El saldo de la cuenta se ajusta con la diferencia"}
                </AvisoMonto>
              </MontoHeroContainer>

              <CampoWrapper>
                <InputNotaPrincipal>
                  <FaPen />
                  <Field name="nota" type="text" placeholder="Nota o descripción" />
                  {!movimientoInternoActual && autoCategoria.puedeUsarIA && (
                    <BotonSugerirIA
                      type="button"
                      onClick={autoCategoria.sugerirConIA}
                      disabled={autoCategoria.estado === "buscando" || String(values.nota || "").trim().length < 2}
                      title="Sugerir categoría con IA según la nota"
                      aria-label="Sugerir categoría con IA"
                    >
                      {autoCategoria.estado === "buscando"
                        ? <FaSpinner className="girar" aria-hidden="true" />
                        : <FaMagic aria-hidden="true" />}
                      IA
                    </BotonSugerirIA>
                  )}
                </InputNotaPrincipal>
                {autoCategoria.estado === "sugerida" && (
                  <BadgeAutoCategoria $origen={autoCategoria.origen} title={autoCategoria.motivo}>
                    <FaMagic aria-hidden="true" />
                    {autoCategoria.origen === "historial" ? "Según tu historial" : "Sugerida por IA"}
                  </BadgeAutoCategoria>
                )}
                {autoCategoria.estado === "sinMatch" && (
                  <BadgeAutoCategoria title={autoCategoria.motivo}>
                    Sin sugerencia clara
                  </BadgeAutoCategoria>
                )}
                {autoCategoria.estado === "error" && autoCategoria.error && (
                  <BadgeAutoCategoria $error title={autoCategoria.error}>
                    {autoCategoria.error}
                  </BadgeAutoCategoria>
                )}
              </CampoWrapper>

              <CampoFecha>
                Fecha
                <Field name="fechaMovimiento" type="date" max={fechaLocalISO()} required />
              </CampoFecha>
            </RejillaCamposPrincipales>

            <CampoWrapper>
              {desplegadoCategorias ? (
                <SelectorCategoriaVisual
                  value={values.categoria}
                  onChange={seleccionarCategoriaManual}
                  desplegado={desplegadoCategorias}
                  onDesplegadoChange={setDesplegadoCategorias}
                />
              ) : (
                <FilaCategoriaYSwitches>
                  <ColumnaCategoria>
                    <SelectorCategoriaVisual
                      value={values.categoria}
                      onChange={seleccionarCategoriaManual}
                      desplegado={desplegadoCategorias}
                      onDesplegadoChange={setDesplegadoCategorias}
                    />
                    {values.categoria && (
                      <div style={{ marginTop: 4 }}>
                        <BadgeCategoria categoria={values.categoria} size="sm" />
                      </div>
                    )}
                  </ColumnaCategoria>

                  {!movimientoInternoActual && values.tipoDeMovimiento === "gasto" && (
                    <ColumnaSwitches>
                      <TarjetaGastoPersonal $checked={values.esPersonal}>
                        <InfoPersonal>
                          <TituloPersonal $checked={values.esPersonal}>
                            <FaUser /> Gasto Personal
                          </TituloPersonal>
                          <SubtituloPersonal>
                            Se incluirá en tus métricas de consumo real
                          </SubtituloPersonal>
                        </InfoPersonal>
                        <SwitchTrack $checked={values.esPersonal}>
                          <Field type="checkbox" name="esPersonal" />
                        </SwitchTrack>
                      </TarjetaGastoPersonal>

                      <TarjetaGastoExtraordinario $checked={values.esExtraordinario}>
                        <InfoPersonal>
                          <TituloPersonal $checked={values.esExtraordinario}>
                            <FaExclamationTriangle /> Gasto extraordinario
                          </TituloPersonal>
                          <SubtituloPersonal>
                            No formará parte del promedio diario habitual
                          </SubtituloPersonal>
                        </InfoPersonal>
                        <SwitchTrack $checked={values.esExtraordinario}>
                          <Field type="checkbox" name="esExtraordinario" />
                        </SwitchTrack>
                      </TarjetaGastoExtraordinario>
                    </ColumnaSwitches>
                  )}
                </FilaCategoriaYSwitches>
              )}
            </CampoWrapper>

            {movimientoInternoActual ? (
              <AvisoMovimientoInterno>
                <FaExclamationTriangle />
                <div>
                  <strong>
                    {movimientoInternoEstructural
                      ? "Movimiento interno o ajuste"
                      : "Categoría de movimiento interno"}
                  </strong>
                  <p style={{ margin: "2px 0 0" }}>
                    {movimientoInternoEstructural
                      ? "Este registro se mantiene fuera del cálculo de gasto del mes."
                      : "Si no es una transferencia, cambia el tipo y la categoría para incluirlo en tus resúmenes."}
                  </p>
                </div>
              </AvisoMovimientoInterno>
            ) : (
              !desplegadoCategorias && (
                <TarjetaGastoPersonal $checked={values.ignorarEnResumen}>
                  <InfoPersonal>
                    <TituloPersonal $checked={values.ignorarEnResumen}>
                      <FaEyeSlash /> Excluir de los resúmenes
                    </TituloPersonal>
                    <SubtituloPersonal>
                      Para corregir un registro equivocado sin borrarlo
                    </SubtituloPersonal>
                  </InfoPersonal>
                  <SwitchTrack $checked={values.ignorarEnResumen}>
                    <Field type="checkbox" name="ignorarEnResumen" />
                  </SwitchTrack>
                </TarjetaGastoPersonal>
              )
            )}

            {!desplegadoCategorias && (
              <>
                <BtnSubmitModerno type="submit" disabled={isSubmitting}>
                  <FaCheck /> {isSubmitting ? "Guardando..." : "Guardar cambios"}
                </BtnSubmitModerno>
                <BtnEliminar type="button" disabled={isSubmitting} onClick={eliminar}>
                  <FaTrashAlt /> Eliminar movimiento
                </BtnEliminar>
              </>
            )}
          </FormularioStyled>
  );
};
