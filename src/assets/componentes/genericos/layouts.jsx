import { useEffect, useState } from "react";
import { useLocation, useOutlet } from "react-router-dom";
import { AnimatePresence, motion as Motion } from "framer-motion";
import styled from "styled-components";
import { MenuTop } from "../menuTop";
import { ModalesGlobales } from "../Modales/ModalesGlobales";
import { TopoFestejo } from "../topo/TopoFestejo";
import { AlAbrir, CapaDiferida, EnReposo, PantallaDiferida } from "./CargaDiferida";
import { diferido, precargarPartes } from "../../funciones/cargaDiferida";
import { useEnlaceCuentasStore } from "../../stores/useEnlaceCuentasStore";

const AsistenteFlotante = diferido(() => import("../asistenteIA/AsistenteFlotante"), "AsistenteFlotante");
const GestorTutoriales = diferido(() => import("../tutoriales/GestorTutoriales"), "GestorTutoriales");
const ModalGastosRecurrentesPendientes = diferido(() => import("../Modales/gastosRecurrentesPendientes"), "ModalGastosRecurrentesPendientes");
const LienzoEnlaceCuentas = diferido(() => import("../enlaceCuentas/LienzoEnlaceCuentas"), "LienzoEnlaceCuentas");

export const Contenedor100vdh = styled.div`
    width: 100dvw;
    height: 100dvh;
    display: flex;
    justify-content: center;
    align-items: center;
`
export const Contenedor100 = styled.div`
    width: 100%;
    height: 100%;
    display: flex;
    justify-content: ${props => props.top ? "start" : "center"} ;
    flex-direction: ${({ direction }) => direction || "row"} ;
    gap: ${({ gap }) => gap || "0"} ;
    align-items:  center;
    overflow-x: hidden;
`

export const LayoutApp = styled(Contenedor100vdh)`
    margin-left: ${props => props.user ? "var(--anchoMenuLateral)" : "0"};
    width: ${props => props.user ? "calc(100dvw - var(--anchoMenuLateral))" : "100%"};
    transition: margin-left .3s ease;
`


export const ContenedorApp = styled.div`
  display: flex;
  padding-top: var(--alturaTopMenu);
  padding-left: var(--anchoRiel);
  box-sizing: border-box;
  width: 100%;
  height: 100%;   
  max-height: auto;
      @media (max-width: 400px) {
      padding-top: calc(var(--alturaTopMenuTelefono)  );

    }
`;
const ContenedorRutas = styled.div`
  width: 100%;
  min-width: 0;
  /* Abajo, espacio para que la burbuja del asistente no tape lo último. */
  padding: 20px 20px 92px;
  height: auto;

  @media (max-width: 600px) {
    padding: 14px 12px 84px;
  }
`;

/*
 * Congela la página que sale: AnimatePresence la sigue pintando durante su
 * animación de salida y, si leyera <Outlet /> en vivo, ya mostraría la nueva.
 */
const OutletCongelado = () => {
    const outlet = useOutlet();
    const [congelado] = useState(outlet);
    return <PantallaDiferida>{congelado}</PantallaDiferida>;
};

export const LayoutConMenu = () => {
    const location = useLocation();
    const enlazando = useEnlaceCuentasStore((state) => Boolean(state.cuentaOrigen));

    useEffect(() => precargarPartes(), []);

    return (
        <ContenedorApp>
            <MenuTop />
            <ContenedorRutas>
                <AnimatePresence mode="wait" initial={false}>
                    <Motion.div
                        key={location.pathname}
                        style={{ maxWidth: 1560, margin: "0 auto" }}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.18, ease: "easeOut" }}
                    >
                        <OutletCongelado />
                    </Motion.div>
                </AnimatePresence>
            </ContenedorRutas>


            <ModalesGlobales />
            <AlAbrir abierto={enlazando}><LienzoEnlaceCuentas /></AlAbrir>
            <EnReposo><AsistenteFlotante /></EnReposo>
            {/* Sin esperar al reposo: si la pregunta llega tarde se encima a lo que ya se abrió. */}
            <CapaDiferida><ModalGastosRecurrentesPendientes /></CapaDiferida>
            <EnReposo><GestorTutoriales /></EnReposo>
            <TopoFestejo />
        </ContenedorApp>
    )
}
