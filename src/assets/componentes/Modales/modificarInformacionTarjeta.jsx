import styled from "styled-components";
import { avisarError } from "../../funciones/utils/avisos";
import {
  CampoModalCompleto,
  ContenedorFormularioGenerico,
  ModalEncabezado,
  ModalGenerico,
  RejillaCamposModal,
} from "./ModalGenerico";
import { useState, useRef, useEffect } from "react";
import { useAppStore } from "../../stores/useAppStore";
import { useCampos } from "../../stores/useCampos";
import { useModalStore } from "../../stores/useModalStore";
import { Form, Formik, useFormikContext } from "formik";
import { BtnSubmit, FieldForm, SelectForm } from "../genericos/formulariosV1";
import { validarCampoRequerido, validarCampoNumerico } from "../../funciones/validaciones";
import { modificarInformacionCuenta } from "../../funciones/firebase/cuentas";
import { motion, AnimatePresence } from "framer-motion";
import {
  FaRegCreditCard,
  FaCalendarAlt,
  FaMoneyBillWave,
  FaPiggyBank,
  FaUniversity,
  FaChartLine,
  FaDollarSign,
  FaCalendarCheck,
  FaRegStar,
  FaStar,
  FaTimes,
  FaCheck,
  FaChevronDown,
  FaHourglassHalf,
  FaArchive,
  FaExchangeAlt,
  FaHistory,
  FaPlus,
  FaStickyNote,
  FaTag,
} from "react-icons/fa";
import { adaptadorTimestampATxt } from "../../funciones/utils/adaptadorTxtLabel";
import { FONDOS_TARJETAS } from "../../funciones/fondosTarjetas";
import {
  CLASIFICACIONES_CUENTA,
  esCuentaTemporal,
  obtenerClasificacionCuenta,
  obtenerValorSelectorLiquidez,
  puedeCerrarCuentaTemporal,
} from "../../funciones/utils/cuentas";
import { obtenerEstadoPagoTarjeta } from "../../funciones/utils/tarjetasCredito";
import { EditorNotasMarkdown } from "../genericos/editorNotasMarkdown";
import { confirmarCierreCuentaTemporal } from "../../funciones/cerrarCuentaTemporalUI";
import { formatearMonedaSegunPreferencia } from "../../funciones/utils/moneda";

// 🎨 Estilos
const Formulario = styled(Form)`
  display: flex;
  flex-direction: column;
`;

const ContenedorInputs = styled.div`
  width: 100%;
  height: 100%;
  justify-content: start;
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const CamposCuenta = styled(RejillaCamposModal)`
  align-items: start;
`;

const ContenedorSelectorLiquidez = styled.div`
  margin-top: auto;
  width: 100%;
`;

const ContenedorFondoYPreferencias = styled.div`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const FilaFondoYSwitches = styled.div`
  display: flex;
  align-items: stretch;
  gap: 12px;
  width: 100%;

  @media (max-width: 480px) {
    gap: 8px;
  }
`;

const ColumnaFondo = styled.div`
  flex: 0 0 150px;
  width: 150px;
  display: flex;
  flex-direction: column;
  gap: 6px;

  @media (max-width: 480px) {
    flex: 0 0 120px;
    width: 120px;
  }
`;

const ColumnaSwitches = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  justify-content: space-between;
`;

const SwitchesWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
  justify-content: space-between;
`;

const EtiquetaSeccion = styled.span`
  color: #2f2147;
  font-size: 12px;
  font-weight: 700;
  display: block;
`;

const ConfiguracionCard = styled.label`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  flex: 1;
  min-height: 42px;
  box-sizing: border-box;
  border: 1.5px solid ${({ $activa, $tipo }) =>
    $activa
      ? $tipo === "preferida"
        ? "#d8b85a"
        : $tipo === "temporal"
          ? "#f59e0b"
          : "#86efac"
      : "rgba(83, 59, 143, .3)"};
  border-radius: 11px;
  background: ${({ $activa, $tipo }) =>
    $activa
      ? $tipo === "preferida"
        ? "#fffbec"
        : $tipo === "temporal"
          ? "#fffbeb"
          : "#f0fdf4"
      : "#fbf9ff"};
  color: ${({ $activa, $tipo }) =>
    $activa
      ? $tipo === "preferida"
        ? "#8d6813"
        : $tipo === "temporal"
          ? "#92400e"
          : "#166534"
      : "#2f2147"};
  cursor: pointer;
  transition: 0.18s ease; transition-property: var(--animables);

  input {
    width: 16px;
    height: 16px;
    accent-color: ${({ $tipo }) =>
      $tipo === "preferida"
        ? "#b88717"
        : $tipo === "temporal"
          ? "#d97706"
          : "#15803d"};
    flex-shrink: 0;
    cursor: pointer;
  }

  &:hover {
    border-color: ${({ $activa, $tipo }) =>
      $activa
        ? $tipo === "preferida"
          ? "#b88717"
          : $tipo === "temporal"
            ? "#d97706"
            : "#15803d"
        : "var(--colorMorado)"};
    transform: translateY(-1px);
    box-shadow: 0 3px 8px rgba(0, 0, 0, 0.05);
  }
`;

const IconoSwitch = styled.span`
  display: grid;
  place-items: center;
  font-size: 15px;
  flex-shrink: 0;
  color: ${({ $tipo, $activa }) => {
    if ($tipo === "preferida") return $activa ? "#b88717" : "#6b5a85";
    if ($tipo === "temporal") return $activa ? "#d97706" : "#6b5a85";
    if ($tipo === "pago") return $activa ? "#16a34a" : "#6b5a85";
    return "inherit";
  }};
`;

const SelectorClasificacionCard = styled.label`
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 8px 11px;
  border: 1.5px solid ${({ $color }) => ($color ? `${$color}99` : "rgba(83, 59, 143, .28)")};
  border-left: 5px solid ${({ $color }) => $color || "rgba(83, 59, 143, .3)"};
  border-radius: 11px;
  background: #ffffff;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;

  &:focus-within {
    border-color: var(--colorMorado);
    border-left-color: ${({ $color }) => $color || "var(--colorMorado)"};
    box-shadow: 0 0 0 3px rgba(83, 59, 143, 0.12);
  }
`;

const EtiquetaClasificacion = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #4b3874;
  font-size: 11px;
  font-weight: 800;
`;

const PuntoClasificacion = styled.span`
  width: 9px;
  height: 9px;
  border-radius: 50%;
  flex-shrink: 0;
  background: ${({ $color }) => $color || "#cbd5e1"};
`;

const SelectClasificacion = styled.select`
  width: 100%;
  border: 0;
  outline: none;
  background: transparent;
  color: #211b38;
  font: inherit;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
`;

const PanelTemporalDetalles = styled(RejillaCamposModal)`
  padding: 10px 12px;
  border: 1px dashed #f59e0b;
  border-radius: 12px;
  background: #fffdf5;
  gap: 10px;
`;

const CajaCierreTemporal = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 11px 13px;
  border-radius: 12px;
  border: 1px solid ${({ $lista }) => ($lista ? "#86efac" : "#fcd34d")};
  background: ${({ $lista }) => ($lista ? "#f0fdf4" : "#fffbeb")};
  color: ${({ $lista }) => ($lista ? "#166534" : "#92400e")};
  font-size: 12px;

  strong {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    font-weight: 800;
  }

  p {
    margin: 0;
    line-height: 1.35;
    font-size: 11.5px;
    color: ${({ $lista }) => ($lista ? "#166534" : "#78350f")};
  }
`;

const AccionesCierreTemporal = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
`;

const BotonCierreTemporal = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 34px;
  padding: 0 12px;
  border-radius: 9px;
  border: 1px solid ${({ $primario }) => ($primario ? "transparent" : "rgba(146, 64, 14, 0.3)")};
  background: ${({ $primario }) => ($primario ? "#15803d" : "#ffffff")};
  color: ${({ $primario }) => ($primario ? "#ffffff" : "#92400e")};
  font: inherit;
  font-size: 11.5px;
  font-weight: 800;
  cursor: pointer;
  transition: filter 0.15s ease, background-color 0.15s ease;

  &:hover:not(:disabled) {
    filter: brightness(0.96);
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

const TextoSwitch = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 1px;

  span {
    font-size: 12px;
    font-weight: 800;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  small {
    color: #5f5271;
    font-size: 10px;
    font-weight: 500;
    line-height: 1.15;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;

/* =======================
   ANIMACIONES & FONDO CARD
======================= */

const gridAnimacion = {
  hidden: { opacity: 0, scale: 0.96, y: 8 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      duration: 0.24,
      ease: [0.16, 1, 0.3, 1],
      staggerChildren: 0.02,
      delayChildren: 0.02,
    },
  },
  exit: {
    opacity: 0,
    scale: 0.95,
    y: -8,
    transition: {
      duration: 0.18,
      ease: [0.4, 0, 0.2, 1],
    },
  },
};

const cardAnimacion = {
  hidden: { opacity: 0, y: 12, scale: 0.9 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: "spring",
      damping: 22,
      stiffness: 350,
      mass: 0.75,
    },
  },
  exit: {
    opacity: 0,
    y: 8,
    scale: 0.92,
    transition: { duration: 0.14, ease: [0.4, 0, 1, 1] },
  },
};

const cabeceraAnimacion = {
  hidden: { opacity: 0, y: -8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.2, ease: "easeOut" },
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: 0.14, ease: "easeIn" },
  },
};

const TarjetaUnicaWrapper = styled(motion.div)`
  width: 100%;
  height: 100%;
  display: flex;
  align-items: stretch;
`;

const TarjetaUnicaBoton = styled(motion.button)`
  position: relative;
  width: 100%;
  min-height: 94px;
  height: 100%;
  aspect-ratio: 1.58;
  display: block;
  padding: 0;
  overflow: hidden;
  border: 2px solid #000000;
  border-radius: 11px;
  background: #30215f;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.18);
  cursor: pointer;
  isolation: isolate;
  transition: border-color 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease;

  &::after {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 1;
    background: linear-gradient(
      180deg,
      transparent 34%,
      rgba(23, 15, 55, 0.12) 57%,
      rgba(23, 15, 55, 0.42) 100%
    );
    pointer-events: none;
  }

  &:hover {
    border-color: #000000;
    transform: translateY(-2px);
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.28);
  }

  &:focus-visible {
    outline: none;
    box-shadow: 0 0 0 3px rgba(83, 59, 143, 0.3);
  }
`;

const IndicadorCambiar = styled.span`
  position: absolute;
  top: 5px;
  right: 5px;
  z-index: 3;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2.5px 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.95);
  color: #1e1538;
  font-size: 9px;
  font-weight: 800;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
  transition: 0.15s ease; transition-property: var(--animables);

  svg {
    font-size: 8px;
  }

  ${TarjetaUnicaBoton}:hover & {
    background: var(--colorMorado, #7c3aed);
    color: #ffffff;
  }
`;

const FondoImagenModal = styled.img`
  position: absolute;
  inset: 0;
  z-index: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
`;

const FondoEtiquetaModal = styled.span`
  position: absolute;
  left: 5px;
  right: 5px;
  bottom: 5px;
  z-index: 2;
  display: block;
  width: fit-content;
  max-width: calc(100% - 10px);
  padding: 3px 6px;
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.96);
  color: #1e1538;
  font-size: 10px;
  font-weight: 800;
  line-height: 1.15;
  text-align: left;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
  border: 1px solid rgba(0, 0, 0, 0.1);
  pointer-events: none;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const CabeceraDesplegable = styled(motion.div)`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 2px 0 8px;
`;

const TituloDesplegable = styled.span`
  color: #4b3874;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.05em;
  text-transform: uppercase;
`;

const BotonCerrarX = styled(motion.button)`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border: 1.5px solid #000000;
  border-radius: 8px;
  background: #ffffff;
  color: #000000;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.12);
  transition: 0.15s ease; transition-property: var(--animables);

  &:hover {
    background: #000000;
    color: #ffffff;
    transform: scale(1.02);
  }

  svg {
    font-size: 11px;
  }
`;

const GaleriaGrid = styled(motion.div)`
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
  padding-top: 4px;

  @media (max-width: 560px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
  }
`;

const OpcionFondoBoton = styled(motion.button)`
  position: relative;
  min-width: 0;
  aspect-ratio: 1.58;
  display: block;
  padding: 0;
  overflow: hidden;
  border: 2px solid ${({ $activo }) => ($activo ? "var(--colorMorado, #7c3aed)" : "#000000")};
  border-radius: 10px;
  background: #231647;
  transform: ${({ $activo }) => ($activo ? "scale(0.98)" : "scale(1)")};
  box-shadow: ${({ $activo }) =>
    $activo
      ? "0 0 0 2px #7c3aed, 0 6px 18px rgba(0, 0, 0, 0.35)"
      : "0 3px 8px rgba(0, 0, 0, 0.18)"};
  cursor: pointer;
  isolation: isolate;
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s ease;

  &::after {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 1;
    background: linear-gradient(
      180deg,
      transparent 32%,
      rgba(15, 10, 35, 0.15) 55%,
      rgba(15, 10, 35, 0.52) 100%
    );
    pointer-events: none;
  }

  &:hover,
  &:focus-visible {
    outline: none;
    box-shadow: ${({ $activo }) =>
      $activo
        ? "0 0 0 2.5px #7c3aed, 0 8px 22px rgba(0, 0, 0, 0.45)"
        : "0 6px 16px rgba(0, 0, 0, 0.28)"};
  }
`;

const BadgeCheckSeleccionado = styled(motion.span)`
  position: absolute;
  top: 4px;
  right: 4px;
  z-index: 3;
  width: 20px;
  height: 20px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--colorMorado, #7c3aed);
  border: 1.5px solid #000000;
  color: #ffffff;
  font-size: 9px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
`;

const SelectorFondoTarjetaVisual = ({
  value = 0,
  onChange,
  desplegado = false,
  onDesplegadoChange,
}) => {
  const timeoutRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const seleccionado =
    Number.isInteger(Number(value)) && Number(value) >= 0 && Number(value) < FONDOS_TARJETAS.length
      ? Number(value)
      : 0;
  const fondoActual = FONDOS_TARJETAS[seleccionado];

  const handleSeleccionar = (indice) => {
    onChange?.(indice);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      onDesplegadoChange?.(false);
    }, 160);
  };

  return (
    <AnimatePresence mode="wait" initial={false}>
      {!desplegado ? (
        <TarjetaUnicaWrapper
          key="resumen"
          initial={{ opacity: 0, scale: 0.92, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: -6 }}
          transition={{ type: "spring", damping: 22, stiffness: 320 }}
        >
          <TarjetaUnicaBoton
            type="button"
            onClick={() => onDesplegadoChange?.(true)}
            whileHover={{ scale: 1.025, y: -2 }}
            whileTap={{ scale: 0.96 }}
            aria-label={`Fondo seleccionado: Fondo ${seleccionado + 1}. Toca para cambiar.`}
            aria-expanded="false"
          >
            <IndicadorCambiar>
              Cambiar <FaChevronDown />
            </IndicadorCambiar>
            <FondoImagenModal src={fondoActual} alt="" />
            <FondoEtiquetaModal>Fondo {seleccionado + 1}</FondoEtiquetaModal>
          </TarjetaUnicaBoton>
        </TarjetaUnicaWrapper>
      ) : (
        <motion.div
          key="cuadricula"
          variants={gridAnimacion}
          initial="hidden"
          animate="visible"
          exit="exit"
          style={{ width: "100%" }}
        >
          <CabeceraDesplegable
            variants={cabeceraAnimacion}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <TituloDesplegable>Seleccionar fondo de tarjeta</TituloDesplegable>
            <BotonCerrarX
              type="button"
              onClick={() => onDesplegadoChange?.(false)}
              whileTap={{ scale: 0.94 }}
              aria-label="Cerrar catálogo de fondos"
            >
              <FaTimes /> Cerrar
            </BotonCerrarX>
          </CabeceraDesplegable>

          <GaleriaGrid role="listbox" aria-label="Fondos disponibles">
            {FONDOS_TARJETAS.map((fondo, indice) => {
              const activo = seleccionado === indice;
              return (
                <OpcionFondoBoton
                  key={fondo}
                  variants={cardAnimacion}
                  type="button"
                  role="option"
                  aria-selected={activo}
                  $activo={activo}
                  animate={{ scale: activo ? 0.98 : 1 }}
                  whileHover={activo ? { scale: 0.98 } : { scale: 1.03, y: -2 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => handleSeleccionar(indice)}
                >
                  <AnimatePresence>
                    {activo && (
                      <BadgeCheckSeleccionado
                        initial={{ scale: 0, rotate: -45 }}
                        animate={{ scale: 1, rotate: 0 }}
                        exit={{ scale: 0, rotate: 45 }}
                        transition={{ type: "spring", stiffness: 450, damping: 20 }}
                        aria-hidden="true"
                      >
                        <FaCheck />
                      </BadgeCheckSeleccionado>
                    )}
                  </AnimatePresence>
                  <FondoImagenModal src={fondo} alt="" />
                  <FondoEtiquetaModal>Fondo {indice + 1}</FondoEtiquetaModal>
                </OpcionFondoBoton>
              );
            })}
          </GaleriaGrid>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

const SeccionFondoYPreferencias = ({ tipoDeCuenta }) => {
  const [desplegadoFondo, setDesplegadoFondo] = useState(false);
  const { values, setFieldValue } = useFormikContext();
  const clasificacionActual = obtenerClasificacionCuenta({
    clasificacionCuenta: values.clasificacionCuenta,
  });

  return (
    <ContenedorFondoYPreferencias>
      {desplegadoFondo ? (
        <SelectorFondoTarjetaVisual
          value={values.fondoTarjeta}
          onChange={(nuevoFondo) => setFieldValue("fondoTarjeta", nuevoFondo)}
          desplegado={desplegadoFondo}
          onDesplegadoChange={setDesplegadoFondo}
        />
      ) : (
        <FilaFondoYSwitches>
          <ColumnaFondo>
            <EtiquetaSeccion>Fondo</EtiquetaSeccion>
            <SelectorFondoTarjetaVisual
              value={values.fondoTarjeta}
              onChange={(nuevoFondo) => setFieldValue("fondoTarjeta", nuevoFondo)}
              desplegado={desplegadoFondo}
              onDesplegadoChange={setDesplegadoFondo}
            />
          </ColumnaFondo>

          <ColumnaSwitches>
            <EtiquetaSeccion>Preferencias</EtiquetaSeccion>
            <SwitchesWrapper>
              <ConfiguracionCard $activa={Boolean(values.preferida)} $tipo="preferida">
                <input
                  type="checkbox"
                  checked={Boolean(values.preferida)}
                  onChange={(event) => setFieldValue("preferida", event.target.checked)}
                />
                <IconoSwitch $activa={Boolean(values.preferida)} $tipo="preferida">
                  {values.preferida ? <FaStar /> : <FaRegStar />}
                </IconoSwitch>
                <TextoSwitch>
                  <span>Tarjeta preferida</span>
                  <small>Aparecerá primero al pagar una tarjeta</small>
                </TextoSwitch>
              </ConfiguracionCard>

              <ConfiguracionCard $activa={Boolean(values.esTemporal)} $tipo="temporal">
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
                <IconoSwitch $activa={Boolean(values.esTemporal)} $tipo="temporal">
                  <FaHourglassHalf />
                </IconoSwitch>
                <TextoSwitch>
                  <span>Cuenta temporal</span>
                  <small>Solo existirá un rato; archivable en $0 con histórico</small>
                </TextoSwitch>
              </ConfiguracionCard>

              {tipoDeCuenta === "credito" && (
                <ConfiguracionCard
                  $activa={Boolean(values.pagoDelPeriodoActual)}
                  $tipo="pago"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(values.pagoDelPeriodoActual)}
                    onChange={(event) =>
                      setFieldValue("pagoDelPeriodoActual", event.target.checked)
                    }
                  />
                  <IconoSwitch $activa={Boolean(values.pagoDelPeriodoActual)} $tipo="pago">
                    <FaCalendarCheck />
                  </IconoSwitch>
                  <TextoSwitch>
                    <span>Pago de este mes realizado</span>
                    <small>Se reinicia automáticamente el próximo mes</small>
                  </TextoSwitch>
                </ConfiguracionCard>
              )}

              <SelectorClasificacionCard $color={clasificacionActual.color}>
                <EtiquetaClasificacion>
                  {clasificacionActual.color ? (
                    <PuntoClasificacion $color={clasificacionActual.color} aria-hidden="true" />
                  ) : (
                    <FaTag aria-hidden="true" />
                  )}
                  Clasificación de la cuenta
                </EtiquetaClasificacion>
                <SelectClasificacion
                  id="clasificacionCuenta"
                  name="clasificacionCuenta"
                  value={values.clasificacionCuenta || ""}
                  onChange={(event) => setFieldValue("clasificacionCuenta", event.target.value)}
                >
                  {CLASIFICACIONES_CUENTA.map((item) => (
                    <option key={item.value || "sin-clasificar"} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </SelectClasificacion>
              </SelectorClasificacionCard>
            </SwitchesWrapper>
          </ColumnaSwitches>
        </FilaFondoYSwitches>
      )}

      {!desplegadoFondo && values.esTemporal && (
        <PanelTemporalDetalles>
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
        </PanelTemporalDetalles>
      )}
    </ContenedorFondoYPreferencias>
  );
};

const BeneficiosTarjeta = ({ tipoDeCuenta }) => {
  const { values, setFieldValue } = useFormikContext();
  const esDebito = tipoDeCuenta === "debito";

  return (
    <EditorNotasMarkdown
      id="beneficiosMarkdown"
      value={values.beneficiosMarkdown || ""}
      onChange={(texto) => setFieldValue("beneficiosMarkdown", texto)}
      etiqueta={esDebito ? "Notas de la cuenta" : "Beneficios y notas"}
      textoVacio={esDebito ? "Agregar notas de la cuenta" : "Agregar beneficios o notas"}
      placeholder={
        esDebito
          ? "Ej.\n- Tarjeta de nómina\n- Rendimiento diario\n**Meta**: $10,000"
          : "Ej.\n- Sin anualidad\n- **2x1** en cines\n_Acceso a salas VIP_"
      }
      alturaMinima={92}
      alturaMaxima={150}
    />
  );
};

const SelectorLiquidez = () => (
  <ContenedorSelectorLiquidez>
    <SelectForm
      id="esLiquida"
      name="esLiquida"
      label="Liquidez de la cuenta"
      placeholder="¿Es una cuenta líquida?"
      options={[
        { label: "Sí, es líquida", value: "true" },
        { label: "No, no es líquida", value: "false" },
      ]}
      icon={<FaMoneyBillWave />}
    />
  </ContenedorSelectorLiquidez>
);

export const ModalModificarTarjeta = () => {
  const cuentaSeleccionada = useAppStore((state) => state.cuentaSeleccionada);
  const { isOpenModificarTarjeta, setIsOpenModificarTarjeta } = useCampos(useModalStore, "isOpenModificarTarjeta", "setIsOpenModificarTarjeta");
  const onClose = () => setIsOpenModificarTarjeta(false);

  return (
    <ModalGenerico isOpen={isOpenModificarTarjeta} onClose={onClose}>
      <EditorTarjeta cuenta={cuentaSeleccionada} onGuardado={onClose} />
    </ModalGenerico>
  );
};

/*
 * Formulario de edición de una cuenta, sin el modal. Lo usan el modal de
 * siempre y el panel derecho del visor de tarjetas (/cuentas).
 */
export const EditorTarjeta = ({ cuenta: cuentaSeleccionada, onGuardado, onCerradaTemporal, conEncabezado = true }) => {
  const { usuario, setCuentas } = useCampos(useAppStore, "usuario", "setCuentas");
  const {
    abrirAgregarMovimiento,
    abrirMovimientoEntreCuentas,
    setIsOpenModificarTarjeta,
    setIsOpenHistoricoTemporales,
  } = useCampos(
    useModalStore,
    "abrirAgregarMovimiento", "abrirMovimientoEntreCuentas", "setIsOpenModificarTarjeta", "setIsOpenHistoricoTemporales",
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleActualizarData = (values) => {
    setCuentas((cuentas) => cuentas.map((cuenta) =>
      cuenta.id === cuentaSeleccionada.id
        ? { ...cuentaSeleccionada, ...values }
        : { ...cuenta }
    ));
  };

  // 🟩 Initial values dinámico
  const esLiquida = obtenerValorSelectorLiquidez(cuentaSeleccionada);
  const camposComunes = {
    tipoDeCuenta: cuentaSeleccionada?.tipoDeCuenta,
    nombre: cuentaSeleccionada?.nombre || "",
    fondoTarjeta: cuentaSeleccionada?.fondoTarjeta ?? 0,
    esLiquida,
    preferida: Boolean(cuentaSeleccionada?.preferida),
    esTemporal: Boolean(cuentaSeleccionada?.esTemporal),
    motivoTemporal: cuentaSeleccionada?.motivoTemporal || "",
    fechaEstimadaCierre: cuentaSeleccionada?.fechaEstimadaCierre || "",
    clasificacionCuenta: cuentaSeleccionada?.clasificacionCuenta || "",
    beneficiosMarkdown: cuentaSeleccionada?.beneficiosMarkdown || "",
  };
  const initialValues =
    cuentaSeleccionada?.tipoDeCuenta === "credito"
      ? {
        ...camposComunes,
        fechaDeCorte: cuentaSeleccionada?.fechaDeCorte ?? "",
        fechaLimiteDePago: cuentaSeleccionada?.fechaLimiteDePago ?? "",
        limiteDeCredito: cuentaSeleccionada?.limiteDeCredito || 0,
        pagoDelPeriodoActual: obtenerEstadoPagoTarjeta(cuentaSeleccionada).pagada,
      }
      : cuentaSeleccionada?.tipoDeCuenta === "debito"
        ? {
          ...camposComunes,
          tipoDeDebito: cuentaSeleccionada?.tipoDeDebito || "",
          metaDeAhorro: cuentaSeleccionada?.metaDeAhorro || 0,
        }
        : cuentaSeleccionada?.tipoDeCuenta === "efectivo"
          ? {
            ...camposComunes,
            tipoDeEfectivo: cuentaSeleccionada?.tipoDeEfectivo || "",
            metaDeAhorro: cuentaSeleccionada?.metaDeAhorro || 0,
          }
          : {
            ...camposComunes,
            saldoInicialInversion: cuentaSeleccionada?.saldoInicialInversion || 0,
            saldoFinalInversion: cuentaSeleccionada?.saldoFinalInversion || 0,
            fechaInicioInversion: adaptadorTimestampATxt(cuentaSeleccionada?.fechaInicioInversion) || "",
            fechaFinalInversion: adaptadorTimestampATxt(cuentaSeleccionada?.fechaFinalInversion) || "",
          };

  // 🔎 Validación dinámica
  const validateForm = (values) => {
    const errors = {};
    const { error } = validarCampoRequerido(values.nombre);
    if (error) errors.nombre = error;

    if (cuentaSeleccionada?.tipoDeCuenta === "credito") {
      if (values.fechaDeCorte !== "" && (values.fechaDeCorte === null || values.fechaDeCorte === undefined || !Number.isInteger(Number(values.fechaDeCorte)) || Number(values.fechaDeCorte) < 1 || Number(values.fechaDeCorte) > 31)) {
        errors.fechaDeCorte = "El día debe estar entre 1 y 31";
      }

      if (values.fechaLimiteDePago !== "" && (values.fechaLimiteDePago === null || values.fechaLimiteDePago === undefined || !Number.isInteger(Number(values.fechaLimiteDePago)) || Number(values.fechaLimiteDePago) < 1 || Number(values.fechaLimiteDePago) > 31)) {
        errors.fechaLimiteDePago = "El día debe estar entre 1 y 31";
      }

      const { error: errorLimiteDeCredito } = validarCampoNumerico(values.limiteDeCredito);
      if (errorLimiteDeCredito) errors.limiteDeCredito = errorLimiteDeCredito;
    }

    if (cuentaSeleccionada?.tipoDeCuenta === "debito") {
      const { error: errorLiquidez } = validarCampoRequerido(values.esLiquida);
      if (errorLiquidez) errors.esLiquida = errorLiquidez;

      const { error: errorMetaDeAhorro } = validarCampoNumerico(values.metaDeAhorro);
      if (errorMetaDeAhorro) errors.metaDeAhorro = errorMetaDeAhorro;
    }

    if (cuentaSeleccionada?.tipoDeCuenta === "efectivo") {
      const { error: errorLiquidez } = validarCampoRequerido(values.esLiquida);
      if (errorLiquidez) errors.esLiquida = errorLiquidez;

      const { error: errorMetaDeAhorro } = validarCampoNumerico(values.metaDeAhorro);
      if (errorMetaDeAhorro) errors.metaDeAhorro = errorMetaDeAhorro;
    }

    if (cuentaSeleccionada?.tipoDeCuenta === "inversion") {


      const { error: errorSaldoFinalInversion } = validarCampoNumerico(values.saldoFinalInversion);
      if (errorSaldoFinalInversion) errors.saldoFinalInversion = errorSaldoFinalInversion;

      const { error: errorSaldoInicialInversion } = validarCampoNumerico(values.saldoInicialInversion);
      if (errorSaldoInicialInversion) errors.saldoInicialInversion = errorSaldoInicialInversion;

      const { error: errorFechaInicio } = validarCampoRequerido(values.fechaInicioInversion);
      if (errorFechaInicio) errors.fechaInicioInversion = errorFechaInicio;

      const { error: errorFechaFin } = validarCampoRequerido(values.fechaFinalInversion);
      if (errorFechaFin) errors.fechaFinalInversion = errorFechaFin;
    }

    return errors;
  };

  // 📤 Envío del formulario
  const onSubmit = async (values, { resetForm }) => {
    if (!isSubmitting) {

      setIsSubmitting(true);
      try {
        const dataActualizada = await modificarInformacionCuenta(
          values,
          usuario?.uid,
          cuentaSeleccionada?.id
        );
        handleActualizarData(dataActualizada);
        resetForm();
        onGuardado?.(dataActualizada);
      } catch (error) {
        avisarError("No se pudo guardar la cuenta. Intenta de nuevo.", error);
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const handleCerrarTemporal = async () => {
    if (!cuentaSeleccionada?.id || !usuario?.uid) return;
    const archivada = await confirmarCierreCuentaTemporal(cuentaSeleccionada, usuario.uid);
    if (archivada) {
      onCerradaTemporal?.(archivada);
      onGuardado?.(archivada);
    }
  };

  const handleLiquidarConTransferencia = () => {
    if (!cuentaSeleccionada) return;
    const saldo = puedeCerrarCuentaTemporal(cuentaSeleccionada).saldoTotal;
    setIsOpenModificarTarjeta(false);
    if (saldo > 0) {
      abrirMovimientoEntreCuentas({ cuentaOrigen: cuentaSeleccionada });
    } else {
      abrirMovimientoEntreCuentas({ cuentaDestino: cuentaSeleccionada });
    }
  };

  const handleLiquidarConMovimiento = () => {
    if (!cuentaSeleccionada) return;
    setIsOpenModificarTarjeta(false);
    abrirAgregarMovimiento({ cuenta: cuentaSeleccionada });
  };

  const handleVerHistoricoTemporales = () => {
    setIsOpenModificarTarjeta(false);
    setIsOpenHistoricoTemporales(true);
  };

  return (
    <Formik
      validate={validateForm}
      initialValues={initialValues}
      onSubmit={onSubmit}
      enableReinitialize={true}
    >
      {({ handleSubmit }) => (
        <Formulario onSubmit={handleSubmit}>
          <FormularioModificarTarjeta
            cuenta={cuentaSeleccionada}
            tipoDeCuenta={cuentaSeleccionada?.tipoDeCuenta}
            conEncabezado={conEncabezado}
            textoBoton={conEncabezado ? "Enviar" : "Guardar cambios"}
            onCerrarTemporal={handleCerrarTemporal}
            onLiquidarConTransferencia={handleLiquidarConTransferencia}
            onLiquidarConMovimiento={handleLiquidarConMovimiento}
            onVerHistoricoTemporales={handleVerHistoricoTemporales}
          />
        </Formulario>
      )}
    </Formik>
  );
};

// 🧩 Formulario según tipo de cuenta
export const FormularioModificarTarjeta = ({
  cuenta,
  tipoDeCuenta,
  conEncabezado = true,
  textoBoton = "Enviar",
  onCerrarTemporal,
  onLiquidarConTransferencia,
  onLiquidarConMovimiento,
  onVerHistoricoTemporales,
}) => {
  const { values } = useFormikContext();
  const mostrarCierre = Boolean(cuenta?.id && (esCuentaTemporal(cuenta) || values.esTemporal));
  const estadoCierre = puedeCerrarCuentaTemporal({ ...cuenta, esTemporal: true });

  return (
    <ContenedorFormularioGenerico>
      {conEncabezado && (
        <ModalEncabezado
          icon={<FaRegCreditCard />}
          title="Modificar Tarjeta"
        />
      )}
      <ContenedorInputs>
        <CamposCuenta>
          {tipoDeCuenta === "credito" && <FCredito />}
          {tipoDeCuenta === "debito" && <FDebito />}
          {tipoDeCuenta === "efectivo" && <FEfectivo />}
          {tipoDeCuenta === "inversion" && <FInversion />}
          {!['debito', 'efectivo'].includes(tipoDeCuenta) && <SelectorLiquidez />}
        </CamposCuenta>
        <SeccionFondoYPreferencias tipoDeCuenta={tipoDeCuenta} />
        <BeneficiosTarjeta tipoDeCuenta={tipoDeCuenta} />

        {mostrarCierre && (
          <CajaCierreTemporal $lista={estadoCierre.puede}>
            <strong>
              <FaArchive aria-hidden="true" />
              {estadoCierre.puede
                ? "Cuenta temporal lista para cerrar"
                : "Cerrar cuenta temporal (requiere saldo en $0.00)"}
            </strong>
            <p>
              {estadoCierre.puede
                ? "Su saldo está en $0.00. Puedes archivarla para quitarla de /home sin perder sus movimientos ni su ficha en el histórico."
                : `Saldo actual: ${formatearMonedaSegunPreferencia(estadoCierre.saldoTotal)}. Liquida o transfiere el saldo antes de pasarla al histórico.`}
            </p>
            <AccionesCierreTemporal>
              {!estadoCierre.puede && (
                <>
                  <BotonCierreTemporal type="button" onClick={onLiquidarConTransferencia}>
                    <FaExchangeAlt aria-hidden="true" /> Mover saldo
                  </BotonCierreTemporal>
                  <BotonCierreTemporal type="button" onClick={onLiquidarConMovimiento}>
                    <FaPlus aria-hidden="true" /> Registrar movimiento
                  </BotonCierreTemporal>
                </>
              )}
              <BotonCierreTemporal
                type="button"
                $primario={estadoCierre.puede}
                disabled={!estadoCierre.puede || !esCuentaTemporal(cuenta)}
                title={
                  !esCuentaTemporal(cuenta)
                    ? "Primero guarda la cuenta como temporal para poder cerrarla"
                    : estadoCierre.puede
                      ? "Cerrar y enviar al histórico"
                      : estadoCierre.motivo
                }
                onClick={onCerrarTemporal}
              >
                <FaArchive aria-hidden="true" />
                {!esCuentaTemporal(cuenta)
                  ? "Guarda primero para cerrar"
                  : "Cerrar y archivar"}
              </BotonCierreTemporal>
              {onVerHistoricoTemporales && (
                <BotonCierreTemporal type="button" onClick={onVerHistoricoTemporales}>
                  <FaHistory aria-hidden="true" /> Ver histórico
                </BotonCierreTemporal>
              )}
            </AccionesCierreTemporal>
          </CajaCierreTemporal>
        )}
      </ContenedorInputs>
      <BtnSubmit type="submit">{textoBoton}</BtnSubmit>
    </ContenedorFormularioGenerico>
  );
};

// 💳 Crédito
const FCredito = () => (
  <>
    <CampoModalCompleto>
      <FieldForm
        id="nombre"
        name="nombre"
        type="text"
        placeholder="Nombre de la tarjeta"
        label="Nombre de la tarjeta de crédito"
        icon={<FaRegCreditCard />}
      />
    </CampoModalCompleto>
    <FieldForm
      id="fechaDeCorte"
      name="fechaDeCorte"
      type="number" inputMode="decimal"
      min={1}
      max={31}
      placeholder="Día de corte"
      label="Día de corte (1 al 31)"
      icon={<FaCalendarAlt />}
    />
    <FieldForm
      id="fechaLimiteDePago"
      name="fechaLimiteDePago"
      type="number" inputMode="decimal"
      min={1}
      max={31}
      placeholder="Día límite de pago"
      label="Día límite de pago (1 al 31)"
      icon={<FaCalendarCheck />}
    />
    <FieldForm
      id="limiteDeCredito"
      name="limiteDeCredito"
      type="number" inputMode="decimal"
      min={0}
      placeholder="Límite de crédito"
      label="Límite de crédito disponible"
      icon={<FaMoneyBillWave />}
    />
  </>
);

// 💰 Débito
const FDebito = () => {
  const tiposDeDebitos = [
    { label: "Sí, es líquida", value: "true" },
    { label: "No, no es líquida", value: "false" },
  ];
  return (
    <>
      <CampoModalCompleto>
        <FieldForm
          id="nombre"
          name="nombre"
          type="text"
          placeholder="Nombre de la cuenta"
          label="Nombre de la cuenta de débito"
          icon={<FaUniversity />}
        />
      </CampoModalCompleto>
      <SelectForm
        id="esLiquida"
        name="esLiquida"
        placeholder="¿Es una cuenta líquida?"
        options={tiposDeDebitos}
        label="Liquidez de la cuenta"
        icon={<FaPiggyBank />}
      />
      <FieldForm
        id="metaDeAhorro"
        name="metaDeAhorro"
        type="number" inputMode="decimal"
        min={0}
        placeholder="Meta de ahorro"
        label="Meta de ahorro"
        icon={<FaPiggyBank />}
      />
    </>
  );
};

// 💵 Efectivo (igual que débito pero con sus propios campos)
const FEfectivo = () => {
  const tiposDeEfectivo = [
    { label: "Sí, es líquida", value: "true" },
    { label: "No, no es líquida", value: "false" },
  ];
  return (
    <>
      <CampoModalCompleto>
        <FieldForm
          id="nombre"
          name="nombre"
          type="text"
          placeholder="Nombre de la cuenta"
          label="Nombre de la cuenta de efectivo"
          icon={<FaMoneyBillWave />}
        />
      </CampoModalCompleto>
      <SelectForm
        id="esLiquida"
        name="esLiquida"
        placeholder="¿Es una cuenta líquida?"
        options={tiposDeEfectivo}
        label="Liquidez de la cuenta"
        icon={<FaPiggyBank />}
      />
      <FieldForm
        id="metaDeAhorro"
        name="metaDeAhorro"
        type="number" inputMode="decimal"
        min={0}
        placeholder="Meta de ahorro"
        label="Meta de ahorro"
        icon={<FaPiggyBank />}
      />
    </>
  );
};

// 📈 Inversión
const FInversion = () => (
  <>
    <CampoModalCompleto>
      <FieldForm
        id="nombre"
        name="nombre"
        type="text"
        placeholder="Nombre de la inversión"
        label="Nombre de la inversión"
        icon={<FaChartLine />}
      />
    </CampoModalCompleto>
    <FieldForm
      id="saldoInicialInversion"
      name="saldoInicialInversion"
      type="number" inputMode="decimal"
      min={0}
      placeholder="Monto inicial invertido"
      label="Monto inicial invertido"
      icon={<FaDollarSign />}
    />
    <FieldForm
      id="saldoFinalInversion"
      name="saldoFinalInversion"
      type="number" inputMode="decimal"
      min={0}
      placeholder="Monto final esperado"
      label="Monto final esperado"
      icon={<FaMoneyBillWave />}
    />
    <FieldForm
      id="fechaInicioInversion"
      name="fechaInicioInversion"
      type="date"
      placeholder="Fecha de inicio"
      label="Fecha de inicio de la inversión"
      icon={<FaCalendarAlt />}
    />
    <FieldForm
      id="fechaFinalInversion"
      name="fechaFinalInversion"
      type="date"
      placeholder="Fecha de finalización"
      label="Fecha de finalización de la inversión"
      icon={<FaCalendarCheck />}
    />
  </>
);
