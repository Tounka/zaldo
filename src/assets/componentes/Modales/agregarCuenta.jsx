import styled from "styled-components";
import { avisarError } from "../../funciones/utils/avisos";
import {
  CampoModalCompleto,
  ContenedorFormularioGenerico,
  ModalEncabezado,
  ModalGenerico,
  RejillaCamposModal,
} from "./ModalGenerico";
import { useEffect, useState } from "react";
import { useAppStore } from "../../stores/useAppStore";
import { useCampos } from "../../stores/useCampos";
import { useModalStore } from "../../stores/useModalStore";
import { Form, Formik, useFormikContext } from "formik";
import { BtnSubmit, FieldForm, SelectForm } from "../genericos/formulariosV1";
import { validarCampoRequerido } from "../../funciones/validaciones";
import { HiLibrary } from "react-icons/hi";
import {
  FaCalendarAlt,
  FaCalendarCheck,
  FaCreditCard,
  FaHistory,
  FaHourglassHalf,
  FaPiggyBank,
  FaStickyNote,
  FaTag,
} from "react-icons/fa";
import { tipoDeCuentaInput } from "../../funciones/utils/esqueletos";
import { altaDeCuenta } from "../../funciones/firebase/cuentas";
import { CLASIFICACIONES_CUENTA, obtenerClasificacionCuenta } from "../../funciones/utils/cuentas";

const Formulario = styled(Form)`
  display: flex;
  flex-direction: column;
`;

const ContenedorInputs = styled(RejillaCamposModal)`
  width: 100%;
  height: 100%;
  align-content: start;
  gap: 10px;
`;

const TarjetaTemporal = styled.label`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1.5px solid ${({ $activa }) => ($activa ? "#f59e0b" : "rgba(83, 59, 143, 0.28)")};
  background: ${({ $activa }) => ($activa ? "#fffbeb" : "#fbf9ff")};
  color: ${({ $activa }) => ($activa ? "#92400e" : "#2f2147")};
  cursor: pointer;
  transition: 0.16s ease; transition-property: var(--animables);

  input {
    width: 16px;
    height: 16px;
    accent-color: #d97706;
    flex-shrink: 0;
    cursor: pointer;
  }

  &:hover {
    border-color: ${({ $activa }) => ($activa ? "#d97706" : "var(--colorMorado)")};
  }
`;

const IconoTemporal = styled.span`
  display: grid;
  place-items: center;
  font-size: 15px;
  flex-shrink: 0;
  color: ${({ $activa }) => ($activa ? "#d97706" : "#6b5a85")};
`;

const TextoTemporal = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;

  span {
    font-size: 12.5px;
    font-weight: 800;
    line-height: 1.2;
  }

  small {
    color: #5f5271;
    font-size: 10.5px;
    font-weight: 500;
    line-height: 1.25;
  }
`;

const PanelCamposTemporal = styled(RejillaCamposModal)`
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px dashed #f59e0b;
  background: #fffdf5;
  gap: 10px;
`;

const PuntoColorPreview = styled.span`
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: ${({ $color }) => $color || "#cbd5e1"};
  box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.9), 0 0 0 3px rgba(83, 59, 143, 0.16);
`;

const BtnVerHistorico = styled.button`
  align-self: center;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: #6b5a85;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;

  &:hover {
    background: rgba(83, 59, 143, 0.08);
    color: var(--colorMorado);
  }
`;

const OPCIONES_CLASIFICACION = CLASIFICACIONES_CUENTA.map(({ label, value }) => ({ label, value }));

export const ModalAgregarCuenta = () => {
  const { usuario, instituciones, setCuentas } = useCampos(useAppStore, "usuario", "instituciones", "setCuentas");
  const {
    isOpenAgregarCuenta,
    agregarCuentaComoTemporal,
    setIsOpenAgregarCuenta,
    setIsOpenHistoricoTemporales,
  } = useCampos(
    useModalStore,
    "isOpenAgregarCuenta", "agregarCuentaComoTemporal", "setIsOpenAgregarCuenta", "setIsOpenHistoricoTemporales",
  );
  const [institucionesLabel, setInstitucionesLabel] = useState([]);

  useEffect(() => {
    const institucionesTratadas = instituciones.map((institucion) => ({
      label: institucion.nombre,
      value: institucion.id,
    }));
    setInstitucionesLabel(institucionesTratadas);
  }, [instituciones]);

  const onClose = () => {
    setIsOpenAgregarCuenta(false);
  };

  const handleActualizar = (cuenta) => {
    if (!cuenta) return;
    setCuentas((prev) => [...prev, cuenta]);
  };

  const [isSubmitting, setIsSubmitting] = useState(false);

  const validateForm = (values) => {
    const errors = {};

    const { error: nombreError } = validarCampoRequerido(values.nombreCuenta);
    const { error: institucionError } = validarCampoRequerido(values.institucionAsociada);
    const { error: tipoCuentaError } = validarCampoRequerido(values.tipoDeCuenta);

    if (nombreError) {
      errors.nombreCuenta = nombreError;
    }

    // En cuentas temporales la institución es opcional (ej. compromiso familiar).
    if (!values.esTemporal && institucionError) {
      errors.institucionAsociada = institucionError;
    }

    if (tipoCuentaError) {
      errors.tipoDeCuenta = tipoCuentaError;
    }

    const { error: liquidezError } = validarCampoRequerido(values.esLiquida);
    if (liquidezError) {
      errors.esLiquida = liquidezError;
    }

    if (values.tipoDeCuenta === "credito") {
      ["fechaDeCorte", "fechaLimiteDePago"].forEach((campo) => {
        if (
          values[campo] !== "" &&
          (
            !Number.isInteger(Number(values[campo])) ||
            Number(values[campo]) < 1 ||
            Number(values[campo]) > 31
          )
        ) {
          errors[campo] = "El día debe estar entre 1 y 31";
        }
      });
    }

    return errors;
  };

  const initialValues = {
    nombreCuenta: "",
    institucionAsociada: "",
    tipoDeCuenta: "",
    esLiquida: "",
    clasificacionCuenta: agregarCuentaComoTemporal ? "compromisoPago" : "",
    esTemporal: Boolean(agregarCuentaComoTemporal),
    motivoTemporal: "",
    fechaEstimadaCierre: "",
    fechaDeCorte: "",
    fechaLimiteDePago: "",
  };

  const onSubmit = async (values, { resetForm }) => {
    if (!isSubmitting) {
      setIsSubmitting(true);
      try {
        const cuenta = await altaDeCuenta(values, usuario.uid);
        if (cuenta) {
          handleActualizar(cuenta);
          resetForm();
          onClose();
        }
      } catch (error) {
        avisarError("No se pudo crear la cuenta. Intenta de nuevo.", error);
      }
      setIsSubmitting(false);
    }
  };

  return (
    <ModalGenerico isOpen={isOpenAgregarCuenta} onClose={onClose}>
      <Formik
        validate={validateForm}
        initialValues={initialValues}
        onSubmit={onSubmit}
        enableReinitialize={true}
      >
        {({ handleSubmit }) => (
          <Formulario onSubmit={handleSubmit}>
            <FormularioAgregarCuenta
              instituciones={institucionesLabel}
              isSubmitting={isSubmitting}
              onVerHistorico={() => {
                onClose();
                setIsOpenHistoricoTemporales(true);
              }}
            />
          </Formulario>
        )}
      </Formik>
    </ModalGenerico>
  );
};

export const FormularioAgregarCuenta = ({ instituciones, isSubmitting = false, onVerHistorico }) => {
  const { values, setFieldValue } = useFormikContext();
  const clasificacion = obtenerClasificacionCuenta({
    clasificacionCuenta: values.clasificacionCuenta,
  });

  const opcionesInstitucion = values.esTemporal
    ? [{ label: "Sin institución (temporal)", value: "" }, ...instituciones]
    : instituciones;

  return (
    <ContenedorFormularioGenerico>
      <ModalEncabezado
        icon={values.esTemporal ? <FaHourglassHalf /> : <HiLibrary />}
        title={values.esTemporal ? "Nueva cuenta temporal" : "Agregar Cuenta"}
        badge={values.esTemporal ? "Temporal" : undefined}
      />
      <ContenedorInputs>
        <SelectForm
          label={values.esTemporal ? "Institución (opcional)" : "Institución"}
          id="institucionAsociada"
          name="institucionAsociada"
          placeholder={values.esTemporal ? "Sin institución (opcional)" : "Selecciona la institución"}
          options={opcionesInstitucion}
          icon={<HiLibrary />}
        />
        <FieldForm
          label="Nombre de la cuenta"
          id="nombreCuenta"
          name="nombreCuenta"
          type="text"
          placeholder={values.esTemporal ? "Ej. Compromiso pago abuela" : "Ej. Nómina, Ahorro"}
        />
        <SelectForm
          label="Tipo de cuenta"
          id="tipoDeCuenta"
          name="tipoDeCuenta"
          placeholder="Selecciona el tipo"
          options={tipoDeCuentaInput}
          icon={<FaCreditCard />}
        />
        <SelectForm
          label="Liquidez"
          id="esLiquida"
          name="esLiquida"
          placeholder="¿Es líquida?"
          options={[
            { label: "Sí, es líquida", value: "true" },
            { label: "No, no es líquida", value: "false" },
          ]}
          icon={<FaPiggyBank />}
        />
        <CampoModalCompleto>
          <SelectForm
            label="Clasificación (color y orden en /home)"
            id="clasificacionCuenta"
            name="clasificacionCuenta"
            placeholder="Sin clasificar"
            options={OPCIONES_CLASIFICACION}
            icon={clasificacion.color ? <PuntoColorPreview $color={clasificacion.color} /> : <FaTag />}
          />
        </CampoModalCompleto>

        <CampoModalCompleto>
          <TarjetaTemporal $activa={Boolean(values.esTemporal)}>
            <input
              type="checkbox"
              checked={Boolean(values.esTemporal)}
              onChange={(event) => {
                const activa = event.target.checked;
                setFieldValue("esTemporal", activa);
                if (activa && !values.clasificacionCuenta) {
                  setFieldValue("clasificacionCuenta", "compromisoPago");
                }
              }}
            />
            <IconoTemporal $activa={Boolean(values.esTemporal)}>
              <FaHourglassHalf />
            </IconoTemporal>
            <TextoTemporal>
              <span>Cuenta temporal</span>
              <small>
                Solo existirá un rato. Cuenta en tus totales mientras esté activa y podrás cerrarla al quedar en $0 conservando su histórico.
              </small>
            </TextoTemporal>
          </TarjetaTemporal>
        </CampoModalCompleto>

        {values.esTemporal && (
          <CampoModalCompleto>
            <PanelCamposTemporal>
              <FieldForm
                id="motivoTemporal"
                name="motivoTemporal"
                type="text"
                placeholder="Ej. Compromiso de pago de mi abuela"
                label="Motivo o referencia (opcional)"
                icon={<FaStickyNote />}
              />
              <FieldForm
                id="fechaEstimadaCierre"
                name="fechaEstimadaCierre"
                type="date"
                placeholder="Fecha estimada"
                label="Fecha estimada de cierre (opcional)"
                icon={<FaCalendarCheck />}
              />
            </PanelCamposTemporal>
          </CampoModalCompleto>
        )}

        {values.tipoDeCuenta === "credito" && (
          <>
            <FieldForm
              id="fechaDeCorte"
              name="fechaDeCorte"
              type="number"
              min={1}
              max={31}
              placeholder="Día de corte (opcional)"
              label="Día de corte"
              icon={<FaCalendarAlt />}
            />
            <FieldForm
              id="fechaLimiteDePago"
              name="fechaLimiteDePago"
              type="number"
              min={1}
              max={31}
              placeholder="Día límite (opcional)"
              label="Día límite de pago"
              icon={<FaCalendarCheck />}
            />
          </>
        )}
      </ContenedorInputs>
      <BtnSubmit type="submit" disabled={isSubmitting}>
        {values.esTemporal ? "Crear cuenta temporal" : "Crear cuenta"}
      </BtnSubmit>
      {onVerHistorico && (
        <BtnVerHistorico type="button" onClick={onVerHistorico}>
          <FaHistory aria-hidden="true" /> Ver histórico de cuentas temporales
        </BtnVerHistorico>
      )}
    </ContenedorFormularioGenerico>
  );
};
