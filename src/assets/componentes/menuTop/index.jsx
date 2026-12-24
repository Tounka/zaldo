import styled from "styled-components"

import { FaPlus, FaBars, FaXmark, FaQuestion } from "react-icons/fa6";
import { useState } from "react";
import { AnimatePresence, motion as Motion } from "framer-motion";
import { MenuSecundario } from "./menuSecundarioLateral";
import { useAppStore } from "../../stores/useAppStore";
import { useModalStore } from "../../stores/useModalStore";
import { useTutorialStore } from "../../stores/useTutorialStore";
import { obtenerTutorial } from "../../tutoriales";
import { useLocation } from "react-router-dom";
import { saludoSegunHora, primerNombre } from "../../funciones/utils/saludo";
import { useEsEscritorio } from "../genericos/useEsEscritorio";
import { RielEscritorio } from "./rielEscritorio";
import { useGestoSaludo } from "./useGestoSaludo";

const ContenedorMenuTop = styled.div`
    display: grid;
    grid-template-columns: 80px auto 80px;
    width: 100%;
    height: var(--alturaTopMenu);
    background-color: var(--colorMorado);
    border-radius: 0 0 20px 20px;
    overflow: visible;
    
    
    position: fixed;
    top: 0;
    left: 0;
    z-index: 9999;
    @media (max-width: 400px) {
        height: var(--alturaTopMenuTelefono);
    }
`;

const ContenedorBtnStyled = styled.button`
    width: 100%;
    height: 100%;
    display: flex;
    justify-content: center;
    align-items: center;
    font-size: 40px;
    background-color: var(--colorMoradoSecundario);
    z-index: ${({ zIndex }) => zIndex || "1000"};
    cursor: pointer;
    border: none;
    color: var(--colorMoradoFondo);
    transition: background-color 0.15s ease, color 0.15s ease, border-radius 0.2s ease, opacity 0.15s ease;
    border-radius: ${({ $lado, $isOpen }) => {
        if ($lado === "izq") return "0 0 0 20px";
        if ($lado === "der") return $isOpen ? "0 0 0 14px" : "0 0 20px 0";
        return "0";
    }};

    &:hover {
        opacity: 0.92;
    }
    &:active {
        opacity: 0.8;
    }
    
    @media (max-width: 800px) {
        font-size: 30px; 
    }
    @media (max-width: 400px) {
        font-size: 24px; 
    }
`;
const ContenedorTitulo = styled.div`
    width: 100%;
    height: 100%;
    display: flex;
    justify-content: center;
    align-items: center;
    font-size: var(--fontXl);
    
    text-align: center;
    color: var(--colorMoradoFondo);
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    /* Sin esto el navegador puede tomar el gesto y mandar pointercancel a mitad del toque. */
    touch-action: none;
    transition: opacity 0.15s ease;

    &:active {
        opacity: 0.8;
    }

    @media (max-width: 600px) {
        font-size: var(--fontLg);
        line-height: 1.1;
        
    }
       @media (max-width: 400px) {
        font-size: var(--fontSm);
        line-height: 1.1;
        
    }
`;

const IndicadorLongPress = styled.div`
    position: absolute;
    bottom: 0;
    left: 0;
    height: 3px;
    background: var(--colorMoradoSecundario);
    border-radius: 0 2px 0 0;
    width: 100%;
    transform: scaleX(var(--progreso, 0));
    transform-origin: left;
    transition: transform 0.05s linear;
    pointer-events: none;
`;

const ContenedorTituloWrapper = styled.div`
    position: relative;
    width: 100%;
    height: 100%;
    box-sizing: border-box;
    /* Reserva el hueco del botón de ayuda en ambos lados para que el saludo siga centrado. */
    padding: 0 ${({ $conAyuda }) => ($conAyuda ? "40px" : "0")};
`;

const BtnAyuda = styled.button`
    position: absolute;
    top: 50%;
    right: 8px;
    transform: translateY(-50%);
    width: 30px;
    height: 30px;
    display: grid;
    place-items: center;
    padding: 0;
    border: 1px solid rgba(238, 238, 255, 0.4);
    border-radius: 50%;
    appearance: none;
    background: transparent;
    color: var(--colorMoradoFondo);
    font-size: 13px;
    cursor: pointer;
    transition: background-color 0.15s ease;

    /* Área táctil de 44 px sin agrandar el círculo. */
    &::before {
        content: "";
        position: absolute;
        inset: -7px;
    }

    &:hover {
        background: rgba(238, 238, 255, 0.14);
    }

    &:focus-visible {
        outline: 2px solid var(--colorMoradoSecundario);
        outline-offset: 2px;
    }
`;

const BarraSuperior = () => {
    const usuario = useAppStore((state) => state.usuario);
    const setIsOpenAgregarMovimiento = useModalStore((state) => state.setIsOpenAgregarMovimiento);
    const pedirTutorial = useTutorialStore((state) => state.pedirTutorial);
    const [isOpenMenuLateral, setIsOpenMenuLateral] = useState(false);
    const { progreso, eventos } = useGestoSaludo();
    const { pathname } = useLocation();
    const hayTutorial = Boolean(obtenerTutorial(pathname));

    return (
        <ContenedorMenuTop>
            <ContenedorBtnStyled onClick={() => setIsOpenAgregarMovimiento(true)} $lado="izq" aria-label="Agregar movimiento" data-tour="menu-nuevo-movimiento">
                <FaPlus />
            </ContenedorBtnStyled>

            <ContenedorTituloWrapper $conAyuda={hayTutorial}>
                <ContenedorTitulo
                    data-tour="menu-titulo"
                    role="button"
                    tabIndex={0}
                    {...eventos}
                >
                    {saludoSegunHora()} {primerNombre(usuario)}
                </ContenedorTitulo>
                <IndicadorLongPress style={{ "--progreso": progreso / 100 }} />
                {hayTutorial && (
                    <BtnAyuda
                        type="button"
                        onClick={pedirTutorial}
                        aria-label="Ver el tutorial de esta pantalla"
                        title="Ver el tutorial de esta pantalla"
                        data-tour="menu-ayuda"
                    >
                        <FaQuestion aria-hidden="true" />
                    </BtnAyuda>
                )}
            </ContenedorTituloWrapper>

            <ContenedorBtnStyled
                onClick={() => setIsOpenMenuLateral(prev => !prev)}
                zIndex="30000"
                $lado="der"
                $isOpen={isOpenMenuLateral}
                aria-label={isOpenMenuLateral ? "Cerrar menú lateral" : "Abrir menú lateral"}
                data-tour="menu-lateral"
            >
                <AnimatePresence mode="wait" initial={false}>
                    <Motion.span
                        key={isOpenMenuLateral ? "cerrar" : "abrir"}
                        style={{ display: "grid", placeItems: "center" }}
                        initial={{ rotate: isOpenMenuLateral ? -135 : 135, scale: 0.6, opacity: 0 }}
                        animate={{ rotate: 0, scale: 1, opacity: 1 }}
                        exit={{ rotate: isOpenMenuLateral ? 135 : -135, scale: 0.6, opacity: 0 }}
                        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    >
                        {isOpenMenuLateral ? <FaXmark /> : <FaBars />}
                    </Motion.span>
                </AnimatePresence>
            </ContenedorBtnStyled>

            <MenuSecundario setIsOpenMenuLateral={setIsOpenMenuLateral} isOpen={isOpenMenuLateral} />
        </ContenedorMenuTop>

    )
}

export const MenuTop = () => (useEsEscritorio() ? <RielEscritorio /> : <BarraSuperior />);
