import { useModalStore } from "../../stores/useModalStore";
import { diferido } from "../../funciones/cargaDiferida";
import { AlAbrir } from "../genericos/CargaDiferida";

/* Bandera de useModalStore que abre cada modal → su componente. */
const MODALES = {
  isOpenAgregarMovimiento: diferido(() => import("./agregaMovimiento"), "ModalAgregarMovimiento"),
  isOpenMovimientoEntreCuentas: diferido(() => import("./movimientoEntreCuentas"), "ModalAgregarMovimientoEntreCuentas"),
  isOpenModificarTarjeta: diferido(() => import("./modificarInformacionTarjeta"), "ModalModificarTarjeta"),
  isOpenModificarMontoCuenta: diferido(() => import("./modificarMontoCuenta"), "ModalModificarMontoCuenta"),
  isOpenAgregarCuenta: diferido(() => import("./agregarCuenta"), "ModalAgregarCuenta"),
  isOpenHistoricoTemporales: diferido(() => import("./historicoTemporales"), "ModalHistoricoTemporales"),
  isOpenInstituciones: diferido(() => import("./instituciones"), "ModalInstituciones"),
  isOpenAgregarInstituciones: diferido(() => import("./AgregarInstitucion"), "ModalAgregarIntituciones"),
};

const ModalGlobal = ({ bandera }) => {
  const Componente = MODALES[bandera];
  const abierto = useModalStore((state) => Boolean(state[bandera]));
  return <AlAbrir abierto={abierto}><Componente /></AlAbrir>;
};

export const ModalesGlobales = () => Object.keys(MODALES).map((bandera) => (
  <ModalGlobal key={bandera} bandera={bandera} />
));
