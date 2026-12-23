import {
  FaBriefcase, FaCreditCard, FaHandHoldingUsd, FaHeart, FaHome, FaMoneyBillWave,
  FaPiggyBank, FaShoppingBag, FaUserCircle, FaUserShield, FaWarehouse,
} from "react-icons/fa";

/* Secciones de la app; las usan el menú de celular y el riel de escritorio. */
export const obtenerOpcionesMenu = ({ pathname, usuario }) => [
  { txt: "Inicio", icono: FaHome, ruta: "/home" },
  { txt: "Ingresos", icono: FaBriefcase, ruta: "/ingresos" },
  { txt: "Movimientos", icono: FaMoneyBillWave, ruta: "/movimientos" },
  { txt: "Planear compras", icono: FaShoppingBag, ruta: "/compras" },
  { txt: "Mis tarjetas", icono: FaCreditCard, ruta: "/cuentas" },
  { txt: "Préstamos", icono: FaHandHoldingUsd, ruta: "/prestamos", activa: ["/prestamos", "/cobranza"].includes(pathname) },
  { txt: "Ahorros", icono: FaPiggyBank, ruta: "/ahorros", activa: pathname.startsWith("/ahorros") },
  { txt: "Despensa", icono: FaWarehouse, ruta: "/despensa" },
  { txt: "Gastos en pareja", icono: FaHeart, ruta: "/pareja" },
  { txt: "Mi perfil", icono: FaUserCircle, ruta: "/perfil" },
  // Solo con el claim de super admin (usuario.js); la página también lo valida.
  ...(usuario?.superadmin === true ? [{ txt: "Super admin", icono: FaUserShield, ruta: "/superadmin" }] : []),
].map((opcion) => ({ ...opcion, activa: opcion.activa ?? pathname === opcion.ruta }));
