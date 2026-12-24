import styled from "styled-components";
import { useState, useEffect, useMemo, useCallback } from "react";
import {
    FaDollarSign,
    FaCalendarAlt,
    FaHashtag,
    FaBriefcase,
    FaCheck,
    FaClock,
    FaTrash,
    FaGift,
    FaPlus,
    FaTimes,
} from "react-icons/fa";
import { ContenedorFormularioGenerico, ModalEncabezado, ModalGenerico } from "../../../componentes/Modales/ModalGenerico";
import { SelectVisual } from "../../../componentes/genericos/SelectVisual";
import {
    CLASIFICACIONES_COBRO,
    empresaLiquidaCortesMensualmente,
    fnFormatMoney,
    obtenerClasificacionCobro,
} from "../../../funciones/ingresosCalculos";
import { eliminarRegistroPago } from "../../../funciones/firebase/ingresos";
import {
    construirRegistroPercepcion,
    cuentaDePercepcion,
    nuevaPercepcion,
    percepcionesQueAplican,
    TIPOS_PERCEPCION,
} from "../../../funciones/ingresosPercepciones";
import { registrarPagoIngreso } from "../../../funciones/registrarPagoIngreso";
import Swal from "sweetalert2";
import { useAppStore } from "../../../stores/useAppStore";

import { fechaLocalISO } from "../../../funciones/utils/fechas";
import { festejarTopo } from "../../../stores/useTopoStore";
const ContenedorModal = styled(ContenedorFormularioGenerico)`
  gap: 20px;
`;

/* ── GRID PRINCIPAL (2 COLUMNAS) ── */
const GridPrincipal = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
  gap: 24px;

  @media (max-width: 900px) {
    grid-template-columns: minmax(0, 1fr);
    gap: 20px;
  }
`;

/* ── COLUMNA IZQUIERDA (FORMULARIO) ── */
const ColumnaIzquierda = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const GrupoCampo = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const LabelCampo = styled.label`
  font-size: 12px;
  font-weight: 700;
  color: #333;
`;

const SubtituloSeccion = styled.h4`
  margin: 4px 0 0;
  font-size: 13px;
  font-weight: 800;
  color: var(--colorMorado);
`;

const FilaCampos = styled.div`
  display: grid;
  grid-template-columns: ${({ $cols = 2 }) => `repeat(${$cols}, minmax(0, 1fr))`};
  gap: 10px;

  @media (max-width: 560px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const InputWrapper = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  background: white;
  border: 1px solid rgba(83, 59, 143, 0.2);
  border-radius: 10px;
  transition: 0.15s ease; transition-property: var(--animables);

  &:focus-within {
    border-color: var(--colorMorado);
    box-shadow: 0 0 0 3px rgba(83, 59, 143, 0.1);
  }
`;

const IconoInput = styled.div`
  padding-left: 12px;
  color: var(--colorMorado);
  font-size: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
`;

const InputStyled = styled.input`
  width: 100%;
  border: none;
  background: transparent;
  padding: 10px 12px;
  font-size: 13px;
  font-weight: 600;
  color: #1a1a2e;
  font-family: inherit;
  min-width: 0;

  &:focus {
    outline: none;
  }

  /* Evita el zoom automático de iOS al enfocar. */
  @media (max-width: 600px) {
    font-size: 16px;
  }

  &::-webkit-inner-spin-button,
  &::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }
`;

const SelectWrapper = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  background: transparent;
  width: 100%;
  min-width: 0;
`;

const SelectStyled = styled(SelectVisual)`
  width: 100%;
  font-size: 13px;
  font-weight: 600;
  color: #1a1a2e;
`;

const TextareaStyled = styled.textarea`
  width: 100%;
  border: 1px solid rgba(83, 59, 143, 0.2);
  border-radius: 10px;
  padding: 10px 12px;
  font-size: 12px;
  color: #1a1a2e;
  font-family: inherit;
  resize: vertical;
  min-height: 48px;

  &:focus {
    outline: none;
    border-color: var(--colorMorado);
    box-shadow: 0 0 0 3px rgba(83, 59, 143, 0.1);
  }

  @media (max-width: 600px) {
    font-size: 16px;
  }
`;

/* ── COLUMNA DERECHA (RESUMEN Y PAGO RECIBIDO) ── */
const ColumnaDerecha = styled.div`
  background: #fbfafd;
  border: 1px solid rgba(83, 59, 143, 0.12);
  border-radius: 16px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 16px;

  @media (max-width: 520px) {
    padding: 14px;
  }
`;

const TituloResumen = styled.h4`
  margin: 0;
  font-size: 14px;
  font-weight: 800;
  color: var(--colorMorado);
`;

const ListaDesglose = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const FilaDesglose = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  color: #555;
`;

const ValorDesglose = styled.span`
  font-weight: 700;
  color: #1a1a2e;
  font-family: 'SF Mono', 'Fira Code', monospace;
`;

const TarjetaPagoTeorico = styled.div`
  background: white;
  border: 1.5px solid rgba(83, 59, 143, 0.2);
  border-radius: 12px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const LabelTeorico = styled.span`
  font-size: 13px;
  font-weight: 600;
  color: var(--colorMorado);
`;

const MontoTeoricoDestacado = styled.div`
  font-size: 22px;
  font-weight: 900;
  color: var(--colorMorado);
  font-family: 'SF Mono', 'Fira Code', monospace;
`;

const Separador = styled.hr`
  border: none;
  border-top: 1px solid rgba(83, 59, 143, 0.1);
  margin: 0;
`;

/* ── PAGO RECIBIDO (PILLS & REAL) ── */
const SeccionPagoRecibido = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const ContenedorPills = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
`;

const PillEstado = styled.button`
  padding: 10px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: 0.15s ease; transition-property: var(--animables);
  border: 1px solid ${({ $activo }) => ($activo ? "var(--colorMorado)" : "rgba(83, 59, 143, 0.2)")};
  background: ${({ $activo }) => ($activo ? "var(--colorMorado)" : "white")};
  color: ${({ $activo }) => ($activo ? "white" : "#666")};
  box-shadow: ${({ $activo }) => ($activo ? "0 2px 8px rgba(83, 59, 143, 0.25)" : "none")};

  &:hover {
    background: ${({ $activo }) => ($activo ? "var(--colorMorado)" : "rgba(83, 59, 143, 0.04)")};
  }
`;

const ContenedorDiferencia = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 4px;
`;

const ValorDiferencia = styled.span`
  font-size: 15px;
  font-weight: 800;
  font-family: 'SF Mono', 'Fira Code', monospace;
  color: ${({ $diff }) => ($diff < 0 ? "#dc3545" : $diff > 0 ? "#28a745" : "#666")};
`;

/* ── FOOTER BOTONES ── */
const FooterBotones = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 10px;
  border-top: 1px solid rgba(83, 59, 143, 0.1);
  flex-wrap: wrap;
  gap: 10px;

  @media (max-width: 520px) {
    > button {
      width: 100%;
      justify-content: center;
    }
  }
`;

const GrupoBotonesFin = styled.div`
  display: flex;
  gap: 10px;
  margin-left: auto;

  @media (max-width: 520px) {
    width: 100%;

    button {
      flex: 1;
      justify-content: center;
    }
  }
`;

const BtnCancelar = styled.button`
  background: white;
  border: 1px solid rgba(83, 59, 143, 0.2);
  color: #555;
  border-radius: 10px;
  padding: 10px 18px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: 0.15s ease; transition-property: var(--animables);

  &:hover {
    background: #f5f5f5;
  }
`;

const BtnGuardar = styled.button`
  background: var(--colorMorado);
  color: white;
  border: none;
  border-radius: 10px;
  padding: 10px 22px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  box-shadow: 0 4px 12px rgba(83, 59, 143, 0.25);
  transition: 0.15s ease; transition-property: var(--animables);

  &:hover {
    background: var(--colorMoradoSecundario);
    transform: translateY(-1px);
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

const BtnEliminar = styled.button`
  background: rgba(220, 53, 69, 0.08);
  color: #dc3545;
  border: 1px solid rgba(220, 53, 69, 0.2);
  border-radius: 10px;
  padding: 10px 14px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;

  &:hover {
    background: #dc3545;
    color: white;
  }
`;

// Los registros antiguos no siempre guardaban el precio unitario. En esos
// casos lo reconstruimos desde el subtotal y la unidad correcta, evitando
// tratar el subtotal completo como salario diario al editar.
const ListaPercepciones = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const FilaPercepcion = styled.div`
  display: grid;
  grid-template-columns: auto minmax(0, 1.2fr) minmax(90px, 0.6fr) minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid rgba(83, 59, 143, 0.14);
  border-radius: 10px;
  background: ${({ $activa }) => ($activa ? "rgba(83, 59, 143, 0.04)" : "transparent")};
  opacity: ${({ $activa }) => ($activa ? 1 : 0.6)};

  input[type="checkbox"] {
    accent-color: var(--colorMorado);
    width: 16px;
    height: 16px;
  }

  @media (max-width: 640px) {
    grid-template-columns: auto minmax(0, 1fr) auto;

    & > :nth-child(3),
    & > :nth-child(4) {
      grid-column: 2 / 4;
    }

    /* Quitar junto al concepto, no al final de la fila. */
    & > :nth-child(5) {
      grid-column: 3;
      grid-row: 1;
    }
  }
`;

const InputPercepcion = styled.input`
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  border: 1px solid rgba(83, 59, 143, 0.2);
  border-radius: 8px;
  padding: 7px 9px;
  font-size: 12px;
  font-weight: 600;
  color: #1a1a2e;
  font-family: inherit;
  background: white;

  &:focus {
    outline: none;
    border-color: var(--colorMorado);
  }

  @media (max-width: 600px) {
    font-size: 16px;
  }
`;

const BtnMini = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1px dashed rgba(83, 59, 143, 0.35);
  border-radius: 9px;
  background: transparent;
  color: var(--colorMorado);
  font-size: 12px;
  font-weight: 700;
  padding: 7px 10px;
  cursor: pointer;

  &:hover {
    background: rgba(83, 59, 143, 0.06);
  }
`;

const BtnQuitar = styled.button`
  border: none;
  background: transparent;
  color: #b33a3a;
  cursor: pointer;
  padding: 4px;
  display: inline-flex;
`;

const AyudaPercepciones = styled.small`
  color: #777;
  font-size: 11px;
`;

const filaDesdePercepcion = (percepcion, empresa, incluir = true) => ({
    percepcion,
    incluir,
    monto: String(percepcion.monto || ""),
    cuentaId: cuentaDePercepcion(percepcion, empresa),
    nombre: percepcion.nombre,
    tipo: percepcion.tipo,
});

const obtenerPrecioUnitarioInicial = (registro, empresas) => {
    if (!registro) return 577;

    if (registro.precioUnitario !== undefined && registro.precioUnitario !== null && registro.precioUnitario !== "") {
        return registro.precioUnitario;
    }

    if (registro.precioHora !== undefined && registro.precioHora !== null && registro.precioHora !== "") {
        return registro.precioHora;
    }

    const subtotal = Number(registro.montoTeorico);
    if (!Number.isFinite(subtotal)) return 577;

    const empresa = empresas.find((item) => item.id === registro.empresaId);
    const tipoEsquema = empresa?.tipoEsquema || "";
    const horas = Number(registro.horasReportadas);
    const dias = Number(registro.diasTrabajados);

    if (horas > 0) return subtotal / horas;
    if (!["quincenal", "mensual"].includes(tipoEsquema) && dias > 0) return subtotal / dias;

    return subtotal;
};

const ETIQUETA_PRECIO_UNITARIO = {
    por_horas: "Precio hora",
    quincenal: "Pago de la quincena",
    mensual: "Pago del mes",
};

export const ModalNuevoIngreso = ({
    isOpen,
    onClose,
    registro = null,
    empresaPreseleccionada = null,
    empresas = [],
    uid,
    year,
    dataIngresos,
    onGuardado,
}) => {
    const cuentas = useAppStore((state) => state.cuentas);
    const [cargando, setCargando] = useState(false);

    // Empresa inicial seleccionada
    const [empresaId, setEmpresaId] = useState("");
    const [fecha, setFecha] = useState("");
    const [numeroPeriodo, setNumeroPeriodo] = useState("");
    const [diasTrabajados, setDiasTrabajados] = useState(5);
    const [horasTrabajadas, setHorasTrabajadas] = useState(11);
    const [precioUnitario, setPrecioUnitario] = useState(577); // salarioDiario o precioHora o quincenaBase
    const [extra, setExtra] = useState(0); // 6to dia o bono
    const [tipoPago, setTipoPago] = useState("Corte Semanal");
    const [clasificacionCobro, setClasificacionCobro] = useState(CLASIFICACIONES_COBRO.PAGO);
    const [notas, setNotas] = useState("");
    const [estado, setEstado] = useState("Pagado");
    const [montoReal, setMontoReal] = useState("");
    const [cuentaDestinoId, setCuentaDestinoId] = useState("");
    // Bonos, vales y demás percepciones que acompañan a este pago (solo al registrar uno nuevo).
    const [percepcionesPago, setPercepcionesPago] = useState([]);


    // Encontrar la empresa actual
    const empresaActual = useMemo(() => {
        return empresas.find((e) => e.id === empresaId) || empresas[0] || {};
    }, [empresas, empresaId]);

    const prellenarSegunEmpresa = useCallback((emp) => {
        if (!emp) return;
        const hoyIso = emp.fechaSugerida || fechaLocalISO();
        setFecha(hoyIso);

        const tipo = emp.tipoEsquema || "diario_sexto_dia";
        const cortesSeLiquidan = empresaLiquidaCortesMensualmente(emp);
        setCuentaDestinoId(emp.cuentaPorDefectoId || "");

        if (tipo === "por_horas") {
            const horas = Number(emp.horasSemanales || 0);
            const precio = Number(emp.precioHora || 0);
            const bono = Number(emp.bonoInternet || 0);
            const calc = (horas * precio) + bono;
            setHorasTrabajadas(horas);
            setDiasTrabajados(3);
            setPrecioUnitario(precio);
            setExtra(bono);
            setTipoPago("Semana (Horas)");
            setClasificacionCobro(cortesSeLiquidan ? CLASIFICACIONES_COBRO.CORTE : CLASIFICACIONES_COBRO.PAGO);
            setEstado(cortesSeLiquidan ? "Pendiente" : "Pagado");
            setMontoReal(String(calc));
        } else if (tipo === "quincenal") {
            const base = Number(emp.quincenaBase || 0);
            setDiasTrabajados(15);
            setHorasTrabajadas(0);
            setPrecioUnitario(base);
            setExtra(0);
            setTipoPago("Quincena");
            setClasificacionCobro(CLASIFICACIONES_COBRO.PAGO);
            setEstado("Pagado");
            setMontoReal(String(base));
        } else if (tipo === "diario_sexto_dia") {
            const salario = Number(emp.salarioDiario || 0);
            const dias = Number(emp.diasTrabajadosDefault || 5);
            const sexto = emp.incluirSextoDia !== false ? salario : 0;
            const calc = (dias * salario) + sexto;
            setDiasTrabajados(dias);
            setHorasTrabajadas(0);
            setPrecioUnitario(salario);
            setExtra(sexto);
            setTipoPago("Corte Semanal");
            setClasificacionCobro(CLASIFICACIONES_COBRO.PAGO);
            setEstado("Pagado");
            setMontoReal(String(calc));
        } else {
            setDiasTrabajados(1);
            setPrecioUnitario(0);
            setExtra(0);
            setTipoPago("Honorarios / Libre");
            setClasificacionCobro(CLASIFICACIONES_COBRO.PAGO);
            setEstado("Pagado");
            setMontoReal("");
        }

        // Sugerir número de periodo
        const regsEmp = (dataIngresos?.registros || []).filter((r) => r.empresaId === emp.id && !r.percepcionId);
        const proxPeriodo = regsEmp.length + 1;
        setNumeroPeriodo(proxPeriodo);
    }, [dataIngresos?.registros]);

    // Pre-llenado al abrir el modal o cambiar de registro
    useEffect(() => {
        if (!isOpen) return;

        if (registro) {
            // Edición de registro existente
            setEmpresaId(registro.empresaId || "");
            setFecha(registro.fecha || "");
            setNumeroPeriodo(registro.numeroPeriodo || "");
            setDiasTrabajados(registro.diasTrabajados ?? 5);
            setHorasTrabajadas(registro.horasReportadas ?? 11);
            setPrecioUnitario(obtenerPrecioUnitarioInicial(registro, empresas));
            setExtra(registro.montoExtra || 0);
            setTipoPago(registro.tipo || "Quincena");
            setClasificacionCobro(obtenerClasificacionCobro(registro, empresas.find((empresa) => empresa.id === registro.empresaId)));
            setNotas(registro.notas || "");
            setEstado(registro.estado || "Pagado");
            setMontoReal(registro.montoReal !== undefined && registro.montoReal !== null ? String(registro.montoReal) : "");
            setCuentaDestinoId(registro.cuentaDestinoId || empresaPreseleccionada?.cuentaPorDefectoId || "");
        } else {
            // Nuevo registro: Seleccionar empresa y pre-llenar valores predeterminados
            const emp = empresaPreseleccionada || empresas[0];
            const empId = emp?.id || (empresas[0]?.id || "");
            setEmpresaId(empId);
            prellenarSegunEmpresa(emp || empresas[0]);
        }
    }, [isOpen, registro, empresaPreseleccionada, empresas, prellenarSegunEmpresa]);

    useEffect(() => {
        if (!isOpen || registro || !empresaActual?.id) {
            setPercepcionesPago([]);
            return;
        }
        const aplican = percepcionesQueAplican(empresaActual, fecha, dataIngresos?.registros || []);
        setPercepcionesPago((actuales) => {
            const manuales = actuales.filter((fila) => fila.percepcion.esManual);
            return [...aplican.map((percepcion) => filaDesdePercepcion(percepcion, empresaActual)), ...manuales];
        });
    }, [isOpen, registro, empresaActual, fecha, dataIngresos?.registros]);

    const actualizarPercepcion = (indice, cambios) => setPercepcionesPago((actuales) => actuales
        .map((fila, i) => (i === indice ? { ...fila, ...cambios } : fila)));

    const agregarPercepcionManual = (tipo) => {
        const base = { ...nuevaPercepcion(), tipo, nombre: TIPOS_PERCEPCION.find((t) => t.value === tipo)?.label || "Bono", esManual: true };
        setPercepcionesPago((actuales) => [...actuales, { ...filaDesdePercepcion(base, empresaActual), monto: "" }]);
    };

    const totalPercepciones = useMemo(() => percepcionesPago
        .filter((fila) => fila.incluir)
        .reduce((suma, fila) => suma + (parseFloat(fila.monto) || 0), 0), [percepcionesPago]);

    const handleCambiarEmpresa = (nuevaEmpId) => {
        setEmpresaId(nuevaEmpId);
        const emp = empresas.find((e) => e.id === nuevaEmpId);
        prellenarSegunEmpresa(emp);
    };

    // Cálculos teóricos en vivo
    const calculosTeoricos = useMemo(() => {
        const tipo = empresaActual?.tipoEsquema || "diario_sexto_dia";

        let subtotal = 0;
        let pagoTeorico = 0;
        const extraNum = parseFloat(extra) || 0;
        const precioNum = parseFloat(precioUnitario) || 0;

        if (tipo === "por_horas") {
            const hrs = parseFloat(horasTrabajadas) || 0;
            subtotal = hrs * precioNum;
            pagoTeorico = subtotal + extraNum;
        } else if (tipo === "quincenal") {
            subtotal = precioNum;
            pagoTeorico = subtotal + extraNum;
        } else {
            // Por defecto: diario + 6to día
            const d = parseFloat(diasTrabajados) || 0;
            subtotal = d * precioNum;
            pagoTeorico = subtotal + extraNum;
        }

        return {
            subtotal,
            pagoTeorico,
        };
    }, [empresaActual, diasTrabajados, horasTrabajadas, precioUnitario, extra]);

    // Cálculo de Diferencia (Monto Real - Pago Teórico)
    const diferencia = useMemo(() => {
        const real = parseFloat(montoReal) || 0;
        return real - calculosTeoricos.pagoTeorico;
    }, [montoReal, calculosTeoricos.pagoTeorico]);

    // Al alternar pill de Estado a Pagado
    const handleToggleEstadoPill = (nuevoEstado) => {
        setEstado(nuevoEstado);
        if (nuevoEstado === "Pagado" && (!montoReal || parseFloat(montoReal) === 0)) {
            setMontoReal(String(calculosTeoricos.pagoTeorico));
        }
    };

    const handleGuardar = async (e) => {
        e?.preventDefault?.();
        if (!empresaId) {
            Swal.fire("Atención", "Selecciona una empresa para este pago.", "warning");
            return;
        }

        setCargando(true);
        try {
            const fechaD = new Date((fecha || fechaLocalISO()) + "T12:00:00");
            const mes = !isNaN(fechaD.getTime()) ? fechaD.getMonth() + 1 : 1;

            const esPagoPorHoras = empresaActual.tipoEsquema === "por_horas" || tipoPago === "Semana (Horas)";
            const registroAGuardar = {
                id: registro?.id || "reg_" + Date.now() + "_" + Math.random().toString(36).substring(2, 6),
                empresaId,
                empresaNombre: empresaActual.nombre || "Empresa",
                fecha: fecha || fechaLocalISO(),
                mes,
                numeroPeriodo: Number(numeroPeriodo) || 1,
                diasTrabajados: esPagoPorHoras ? null : (diasTrabajados ? Number(diasTrabajados) : null),
                horasReportadas: esPagoPorHoras && horasTrabajadas ? Number(horasTrabajadas) : null,
                precioUnitario: Number(precioUnitario) || 0,
                precioHora: esPagoPorHoras ? Number(precioUnitario) : null,
                montoTeorico: Number(calculosTeoricos.subtotal),
                montoExtra: Number(extra) || 0,
                tipo: tipoPago,
                clasificacionCobro,
                estado,
                montoReal: montoReal !== "" ? Number(montoReal) : calculosTeoricos.pagoTeorico,
                notas,
                cuentaDestinoId: cuentaDestinoId || "",
                pagoGrupoId: registro?.pagoGrupoId || `pago_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            };

            const percepcionesAGuardar = percepcionesPago
                .filter((fila) => fila.incluir && parseFloat(fila.monto) > 0)
                .map((fila) => construirRegistroPercepcion(
                    { ...fila.percepcion, nombre: fila.nombre || fila.percepcion.nombre, tipo: fila.tipo },
                    {
                        empresa: empresaActual,
                        fecha: registroAGuardar.fecha,
                        numeroPeriodo: registroAGuardar.numeroPeriodo,
                        pagoGrupoId: registroAGuardar.pagoGrupoId,
                        monto: parseFloat(fila.monto),
                        cuentaDestinoId: fila.cuentaId,
                    },
                ));

            // Un ingreso cobrado se refleja también en Movimientos. Los cortes
            // pendientes no modifican saldos hasta que realmente se reciban.
            const { dataActualizada } = await registrarPagoIngreso({
                uid,
                year,
                empresa: empresaActual,
                registros: [registroAGuardar, ...percepcionesAGuardar],
                estadosPrevios: registro ? { [registro.id]: registro.estado } : {},
            });
            if (!registro) festejarTopo(...(estado === "Pagado" ? ["celebrando", "¡Ingreso cobrado!"] : ["pensando", "Queda pendiente de cobro"]));

            onGuardado?.(dataActualizada);
            onClose();

            // El servicio lo guardó en el año de su fecha: avisar para que no parezca perdido
            if (!isNaN(fechaD.getTime()) && fechaD.getFullYear() !== Number(year)) {
                Swal.fire({
                    icon: "info",
                    title: `Guardado en ${fechaD.getFullYear()}`,
                    text: `La fecha del pago es de ${fechaD.getFullYear()}, así que se registró en ese año. Cambia el selector de año para verlo.`,
                });
            }
        } catch (error) {
            console.error("Error al guardar pago:", error);
            Swal.fire("Error", "No se pudo guardar el registro.", "error");
        } finally {
            setCargando(false);
        }
    };

    const handleEliminar = async () => {
        if (!registro?.id) return;
        const confirmacion = await Swal.fire({
            title: "¿Eliminar este pago?",
            text: "Esta acción no se puede deshacer.",
            icon: "warning",
            showCancelButton: true,
            confirmButtonText: "Sí, eliminar",
            confirmButtonColor: "#dc3545",
            cancelButtonText: "Cancelar",
        });

        if (confirmacion.isConfirmed) {
            setCargando(true);
            try {
                const dataActualizada = await eliminarRegistroPago(uid, year, dataIngresos, registro.id);
                onGuardado?.(dataActualizada);
                onClose();
            } catch (error) {
                console.error("Error al eliminar:", error);
            } finally {
                setCargando(false);
            }
        }
    };

    return (
        <ModalGenerico isOpen={isOpen} onClose={onClose} wide>
            <ContenedorModal>
                <ModalEncabezado
                    icon={<FaDollarSign />}
                    title={registro ? "Editar pago / percepción" : "Nuevo ingreso / percepción"}
                />

                <GridPrincipal>
                    {/* ── COLUMNA IZQUIERDA ── */}
                    <ColumnaIzquierda>
                        {/* Selector de Empleo */}
                        <GrupoCampo>
                            <LabelCampo>Empleo</LabelCampo>
                            <SelectWrapper>
                                <SelectStyled
                                    value={empresaId}
                                    onChange={(e) => handleCambiarEmpresa(e.target.value)}
                                >
                                    {empresas.map((emp) => (
                                        <option key={emp.id} value={emp.id}>
                                            {emp.nombre}
                                        </option>
                                    ))}
                                </SelectStyled>
                            </SelectWrapper>
                        </GrupoCampo>

                        <GrupoCampo>
                            <LabelCampo>Cuenta que recibe el ingreso</LabelCampo>
                            <SelectWrapper>
                                <SelectStyled
                                    value={cuentaDestinoId}
                                    onChange={(e) => setCuentaDestinoId(e.target.value)}
                                >
                                    <option value="">No registrar en una cuenta</option>
                                    {(cuentas || []).map((cuenta) => (
                                        <option key={cuenta.id} value={cuenta.id}>
                                            {cuenta.nombre || "Sin nombre"}
                                        </option>
                                    ))}
                                </SelectStyled>
                            </SelectWrapper>
                            <small style={{ color: "#777", fontSize: 11 }}>
                                Se usa la cuenta por defecto de la empresa, pero puedes cambiarla o quitarla.
                            </small>
                        </GrupoCampo>

                        {/* Sección Periodo */}
                        <SubtituloSeccion>Periodo</SubtituloSeccion>
                        <FilaCampos $cols={3}>
                            <GrupoCampo>
                                <LabelCampo>Fecha de corte</LabelCampo>
                                <InputWrapper>
                                    <IconoInput>
                                        <FaCalendarAlt />
                                    </IconoInput>
                                    <InputStyled
                                        type="date"
                                        value={fecha}
                                        onChange={(e) => setFecha(e.target.value)}
                                    />
                                </InputWrapper>
                            </GrupoCampo>

                            <GrupoCampo>
                                <LabelCampo>Semana / Quincena #</LabelCampo>
                                <InputWrapper>
                                    <IconoInput>
                                        <FaHashtag />
                                    </IconoInput>
                                    <InputStyled
                                        type="number" inputMode="decimal"
                                        value={numeroPeriodo}
                                        onChange={(e) => setNumeroPeriodo(e.target.value)}
                                    />
                                </InputWrapper>
                            </GrupoCampo>

                            <GrupoCampo>
                                <LabelCampo>
                                    {empresaActual?.tipoEsquema === "por_horas" ? "Horas trabajadas" : "Días trabajados"}
                                </LabelCampo>
                                <InputWrapper>
                                    <IconoInput>
                                        <FaBriefcase />
                                    </IconoInput>
                                    {empresaActual?.tipoEsquema === "por_horas" ? (
                                        <InputStyled
                                            type="number" inputMode="decimal"
                                            step="0.5"
                                            value={horasTrabajadas}
                                            onChange={(e) => setHorasTrabajadas(e.target.value)}
                                        />
                                    ) : (
                                        <InputStyled
                                            type="number" inputMode="decimal"
                                            value={diasTrabajados}
                                            onChange={(e) => setDiasTrabajados(e.target.value)}
                                        />
                                    )}
                                </InputWrapper>
                            </GrupoCampo>
                        </FilaCampos>

                        {/* Sección Cálculo */}
                        <SubtituloSeccion>Cálculo</SubtituloSeccion>
                        <FilaCampos $cols={2}>
                            <GrupoCampo>
                                <LabelCampo>
                                    {empresaActual?.tipoEsquema === "por_horas"
                                        ? "Precio por hora"
                                        : empresaActual?.tipoEsquema === "quincenal"
                                            ? "Quincena base"
                                            : "Monto teórico base (salario diario)"}
                                </LabelCampo>
                                <InputWrapper>
                                    <IconoInput>
                                        <FaDollarSign />
                                    </IconoInput>
                                    <InputStyled
                                        type="number" inputMode="decimal"
                                        value={precioUnitario}
                                        onChange={(e) => setPrecioUnitario(e.target.value)}
                                    />
                                </InputWrapper>
                            </GrupoCampo>

                            <GrupoCampo>
                                <LabelCampo>
                                    {empresaActual?.tipoEsquema === "por_horas"
                                        ? "Bono Internet / Extras $"
                                        : "Extra (6to día / Bono / Otros $)"}
                                </LabelCampo>
                                <InputWrapper>
                                    <IconoInput>
                                        <FaDollarSign />
                                    </IconoInput>
                                    <InputStyled
                                        type="number" inputMode="decimal"
                                        value={extra}
                                        onChange={(e) => setExtra(e.target.value)}
                                    />
                                </InputWrapper>
                            </GrupoCampo>
                        </FilaCampos>

                        {/* Tipo de pago y cobro */}
                        <FilaCampos $cols={3}>
                            <GrupoCampo>
                                <LabelCampo>Tipo de pago</LabelCampo>
                                <SelectWrapper>
                                    <SelectStyled
                                        value={tipoPago}
                                        onChange={(e) => setTipoPago(e.target.value)}
                                    >
                                        <option value="Corte Semanal">Corte Semanal</option>
                                        <option value="Quincena">Quincena</option>
                                        <option value="Bono">Bono</option>
                                        <option value="Semana (Horas)">Semana (Horas)</option>
                                        <option value="Liquidación">Liquidación</option>
                                        <option value="Finiquito">Finiquito</option>
                                        <option value="Honorarios / Libre">Honorarios / Libre</option>
                                        <option value="Ajuste / Extra">Ajuste / Extra</option>
                                    </SelectStyled>
                                </SelectWrapper>
                            </GrupoCampo>

                            <GrupoCampo>
                                <LabelCampo>Se contabiliza como</LabelCampo>
                                <SelectWrapper>
                                    <SelectStyled
                                        value={clasificacionCobro}
                                        onChange={(e) => setClasificacionCobro(e.target.value)}
                                    >
                                        <option value={CLASIFICACIONES_COBRO.PAGO}>Pago recibido directo</option>
                                        <option value={CLASIFICACIONES_COBRO.CORTE}>Corte por liquidar</option>
                                        <option value={CLASIFICACIONES_COBRO.LIQUIDACION}>Liquidación recibida</option>
                                    </SelectStyled>
                                </SelectWrapper>
                            </GrupoCampo>

                            <GrupoCampo>
                                <LabelCampo>Notas / Desglose</LabelCampo>
                                <TextareaStyled
                                    value={notas}
                                    onChange={(e) => setNotas(e.target.value)}
                                />
                            </GrupoCampo>
                        </FilaCampos>

                        {!registro && (
                            <>
                                <SubtituloSeccion>Bonos, vales y otras percepciones</SubtituloSeccion>
                                <ListaPercepciones>
                                    {percepcionesPago.map((fila, indice) => (
                                        <FilaPercepcion key={fila.percepcion.id} $activa={fila.incluir}>
                                            <input
                                                type="checkbox"
                                                checked={fila.incluir}
                                                onChange={(e) => actualizarPercepcion(indice, { incluir: e.target.checked })}
                                                aria-label={`Incluir ${fila.nombre}`}
                                            />
                                            <InputPercepcion
                                                value={fila.nombre}
                                                onChange={(e) => actualizarPercepcion(indice, { nombre: e.target.value })}
                                                placeholder="Concepto"
                                            />
                                            <InputPercepcion
                                                type="number"
                                                inputMode="decimal"
                                                value={fila.monto}
                                                onChange={(e) => actualizarPercepcion(indice, { monto: e.target.value })}
                                                placeholder="$0"
                                            />
                                            <SelectStyled
                                                value={fila.cuentaId}
                                                onChange={(e) => actualizarPercepcion(indice, { cuentaId: e.target.value })}
                                            >
                                                <option value="">No registrar en una cuenta</option>
                                                {(cuentas || []).map((cuenta) => (
                                                    <option key={cuenta.id} value={cuenta.id}>{cuenta.nombre || "Sin nombre"}</option>
                                                ))}
                                            </SelectStyled>
                                            {fila.percepcion.esManual ? (
                                                <BtnQuitar
                                                    type="button"
                                                    onClick={() => setPercepcionesPago((actuales) => actuales.filter((_, i) => i !== indice))}
                                                    aria-label="Quitar"
                                                >
                                                    <FaTimes />
                                                </BtnQuitar>
                                            ) : <span />}
                                        </FilaPercepcion>
                                    ))}
                                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                        <BtnMini type="button" onClick={() => agregarPercepcionManual("bono")}>
                                            <FaPlus /> Bono
                                        </BtnMini>
                                        <BtnMini type="button" onClick={() => agregarPercepcionManual("vales")}>
                                            <FaGift /> Vales de despensa
                                        </BtnMini>
                                    </div>
                                    <AyudaPercepciones>
                                        Cada percepción se guarda como su propio ingreso y se deposita en la cuenta elegida.
                                        Las que se repiten configúralas en el empleo (Editar empresa → Percepciones recurrentes).
                                    </AyudaPercepciones>
                                </ListaPercepciones>
                            </>
                        )}
                    </ColumnaIzquierda>

                    {/* ── COLUMNA DERECHA (RESUMEN EXACTO A PROPUESTA 1) ── */}
                    <ColumnaDerecha>
                        <TituloResumen>Resumen del cálculo</TituloResumen>

                        <ListaDesglose>
                            <FilaDesglose>
                                <span>
                                    {ETIQUETA_PRECIO_UNITARIO[empresaActual?.tipoEsquema] || "Salario diario"}
                                </span>
                                <ValorDesglose>{fnFormatMoney(precioUnitario)}</ValorDesglose>
                            </FilaDesglose>
                            <FilaDesglose>
                                <span>
                                    {empresaActual?.tipoEsquema === "por_horas" ? "Horas trabajadas" : "Días trabajados"}
                                </span>
                                <ValorDesglose>
                                    {empresaActual?.tipoEsquema === "por_horas" ? `${horasTrabajadas} hrs` : `× ${diasTrabajados}`}
                                </ValorDesglose>
                            </FilaDesglose>
                            <FilaDesglose>
                                <span>Subtotal</span>
                                <ValorDesglose>{fnFormatMoney(calculosTeoricos.subtotal)}</ValorDesglose>
                            </FilaDesglose>
                            <FilaDesglose>
                                <span>
                                    {empresaActual?.tipoEsquema === "por_horas" ? "Bono Internet" : "6to día / Bono / Otros"}
                                </span>
                                <ValorDesglose style={{ color: Number(extra) > 0 ? "#28a745" : "inherit" }}>
                                    + {fnFormatMoney(extra)}
                                </ValorDesglose>
                            </FilaDesglose>
                        </ListaDesglose>

                        <TarjetaPagoTeorico>
                            <LabelTeorico>Pago teórico</LabelTeorico>
                            <MontoTeoricoDestacado>
                                {fnFormatMoney(calculosTeoricos.pagoTeorico)} <span style={{ fontSize: 13, fontWeight: 700 }}>MXN</span>
                            </MontoTeoricoDestacado>
                        </TarjetaPagoTeorico>

                        {totalPercepciones > 0 && (
                            <ListaDesglose>
                                <FilaDesglose>
                                    <span>Bonos / vales / percepciones</span>
                                    <ValorDesglose style={{ color: "#28a745" }}>+ {fnFormatMoney(totalPercepciones)}</ValorDesglose>
                                </FilaDesglose>
                                <FilaDesglose>
                                    <span><b>Total del pago</b></span>
                                    <ValorDesglose>{fnFormatMoney((parseFloat(montoReal) || 0) + totalPercepciones)}</ValorDesglose>
                                </FilaDesglose>
                            </ListaDesglose>
                        )}

                        <Separador />

                        {/* Sección Pago Recibido */}
                        <SeccionPagoRecibido>
                            <TituloResumen style={{ fontSize: 13 }}>Pago recibido</TituloResumen>

                            <GrupoCampo>
                                <LabelCampo>Estado</LabelCampo>
                                <ContenedorPills>
                                    <PillEstado
                                        type="button"
                                        $activo={estado === "Pagado"}
                                        onClick={() => handleToggleEstadoPill("Pagado")}
                                    >
                                        <FaCheck /> Pagado
                                    </PillEstado>
                                    <PillEstado
                                        type="button"
                                        $activo={estado === "Pendiente"}
                                        onClick={() => handleToggleEstadoPill("Pendiente")}
                                    >
                                        <FaClock /> Pendiente
                                    </PillEstado>
                                </ContenedorPills>
                            </GrupoCampo>

                            <GrupoCampo>
                                <LabelCampo>Monto real confirmado / pagado</LabelCampo>
                                <InputWrapper>
                                    <IconoInput>
                                        <FaDollarSign />
                                    </IconoInput>
                                    <InputStyled
                                        type="number" inputMode="decimal"
                                        value={montoReal}
                                        onChange={(e) => setMontoReal(e.target.value)}
                                    />
                                </InputWrapper>
                            </GrupoCampo>

                            <ContenedorDiferencia>
                                <LabelCampo style={{ margin: 0 }}>Diferencia</LabelCampo>
                                <ValorDiferencia $diff={diferencia}>
                                    {diferencia > 0 ? `+${fnFormatMoney(diferencia)} ▲` : diferencia < 0 ? `${fnFormatMoney(diferencia)} ▼` : `${fnFormatMoney(0)} MXN`}
                                </ValorDiferencia>
                            </ContenedorDiferencia>
                        </SeccionPagoRecibido>
                    </ColumnaDerecha>
                </GridPrincipal>

                {/* ── FOOTER BOTONES ── */}
                <FooterBotones>
                    {registro && (
                        <BtnEliminar type="button" onClick={handleEliminar} disabled={cargando}>
                            <FaTrash /> Eliminar Registro
                        </BtnEliminar>
                    )}

                    <GrupoBotonesFin>
                        <BtnCancelar type="button" onClick={onClose} disabled={cargando}>
                            Cancelar
                        </BtnCancelar>
                        <BtnGuardar type="button" onClick={handleGuardar} disabled={cargando}>
                            <FaCheck /> {cargando ? "Guardando..." : "Guardar Pago"}
                        </BtnGuardar>
                    </GrupoBotonesFin>
                </FooterBotones>
            </ContenedorModal>
        </ModalGenerico>
    );
};
