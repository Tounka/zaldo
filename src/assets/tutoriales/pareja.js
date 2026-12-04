import {
  FiCalendar,
  FiCreditCard,
  FiDollarSign,
  FiHeart,
  FiLayers,
  FiPlusCircle,
} from "react-icons/fi";

export const pasosPareja = () => [
  {
    icono: FiHeart,
    popover: {
      title: "Gastos en pareja",
      description: "Enlaza 2 cuentas de Zaldo para administrar una cuenta compartida, llevar conciliación exacta y devengar cada mes en sus tarjetas personales.",
    },
  },
  {
    element: '[data-tour="pareja-btn-aporte"]',
    icono: FiDollarSign,
    popover: {
      title: "Subir dinero al fondo común",
      description: "Registra el 50% de salario (u otro porcentaje) que cada uno aporta a la cuenta compartida. Aunque ganen distinto, el sistema lleva el saldo exacto de cada persona.",
    },
  },
  {
    element: '[data-tour="pareja-btn-gasto"]',
    icono: FiPlusCircle,
    popover: {
      title: "Registrar gastos compartidos",
      description: "Sube los gastos que hacen juntos con su categoría. Puedes dividirlos 50/50, proporcional a sus aportes o de forma manual.",
    },
  },
  {
    element: '[data-tour="pareja-kpis"]',
    icono: FiCreditCard,
    popover: {
      title: "Saldo y conciliación al instante",
      description: "Mira cuánto dinero hay en el fondo común, cuánto le pertenece a cada uno y si alguno tiene saldo a favor o por reponer.",
    },
  },
  {
    element: '[data-tour="pareja-tabs"]',
    icono: FiLayers,
    popover: {
      title: "Conciliación, Cortes y Devengos",
      description: "En <b>Conciliación</b> ves el desglose por persona y categoría. En <b>Cortes y Devengos</b> cierras el mes para que cada quien cargue su parte en su tarjeta personal.",
    },
  },
  {
    element: '[data-tour="pareja-periodo"]',
    icono: FiCalendar,
    popover: {
      title: "Cambia de mes",
      description: "Navega entre meses para revisar aportes, gastos y cortes pasados.",
    },
  },
];
