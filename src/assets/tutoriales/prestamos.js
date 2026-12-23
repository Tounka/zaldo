/*
 * Tutorial de Préstamos: notas de deuda, abonos y próximas fechas de cobro.
 */
import { FiFilePlus, FiFilter, FiList, FiPieChart } from "react-icons/fi";

export const pasosPrestamos = () => [
    {
        element: '[data-tour="pres-nueva"]',
        icono: FiFilePlus,
        popover: {
            title: "Nueva nota de deuda",
            description: "Registra a quién le prestaste, cuánto, el interés y cada cuándo te paga.",
        },
    },
    {
        element: '[data-tour="pres-kpis"]',
        icono: FiPieChart,
        popover: {
            title: "Cómo va tu cartera",
            description: "Lo que te falta por cobrar, lo que toca esta semana, lo ya cobrado y el total prestado.",
        },
    },
    {
        element: '[data-tour="pres-filtros"]',
        icono: FiFilter,
        popover: {
            title: "Encuentra una nota",
            description: "Filtra por estado o busca por deudor o notas.",
        },
    },
    {
        element: '[data-tour="pres-tabla"]',
        icono: FiList,
        popover: {
            title: "Quién sigue y cuánto falta",
            description: "Van ordenados por la próxima fecha de cobro, con el monto sugerido. En cada nota registras abonos, ves el historial con su comprobante y editas o archivas la nota.",
            side: "top",
        },
    },
];
