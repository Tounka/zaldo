import styled from "styled-components";
import { FaExchangeAlt, FaHourglassHalf, FaPlus } from "react-icons/fa";
import { SeccionResumenes } from "./secciones/SeccionResumenes";
import { SeccionCuentas } from "./secciones/SeccionCuentas";
import { PanelLateral } from "./secciones/PanelLateral";
import { EncabezadoPagina } from "../../componentes/genericos/encabezadoPagina";
import { useEsEscritorio } from "../../componentes/genericos/useEsEscritorio";
import { useAppStore } from "../../stores/useAppStore";
import { useModalStore } from "../../stores/useModalStore";
import { primerNombre, saludoSegunHora } from "../../funciones/utils/saludo";

const ContenedorHomeUx = styled.div`
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
`;

const Escritorio = styled.div`
    width: 100%;
    max-width: 1560px;
    margin: 0 auto;
    display: grid;
    grid-template-columns: minmax(0, 1fr) clamp(264px, 21vw, 320px);
    align-items: start;
    gap: 16px 20px;

    > header { grid-column: 1 / -1; }
`;

const BtnOscuro = styled.button`
    min-height: 36px;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 0 14px;
    border: 0;
    border-radius: 999px;
    background: #25183f;
    color: #f9f6ff;
    font: inherit;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: background-color .15s ease;

    svg { font-size: 11px; }
    &:hover { background: var(--colorMorado); }
    &:focus-visible { outline: 2px solid var(--colorMorado); outline-offset: 2px; }
`;

const BtnTemporal = styled(BtnOscuro)`
    background: #d97706;
    color: #fff;

    &:hover { background: #b45309; }
    &:focus-visible { outline-color: #d97706; }
`;

const BtnRedondo = styled.button`
    width: 36px;
    height: 36px;
    display: grid;
    place-items: center;
    padding: 0;
    border: 1px solid rgba(83, 59, 143, .25);
    border-radius: 50%;
    background: #fff;
    color: var(--colorMorado);
    font-size: 13px;
    cursor: pointer;

    &:hover { border-color: var(--colorMorado); }
    &:focus-visible { outline: 2px solid var(--colorMorado); outline-offset: 2px; }
`;

export const HomeUx = () => {
    const esEscritorio = useEsEscritorio();
    const usuario = useAppStore((state) => state.usuario);
    const abrirAgregarMovimiento = useModalStore((state) => state.abrirAgregarMovimiento);
    const abrirMovimientoEntreCuentas = useModalStore((state) => state.abrirMovimientoEntreCuentas);
    const setIsOpenHistoricoTemporales = useModalStore((state) => state.setIsOpenHistoricoTemporales);

    if (!esEscritorio) {
        return (
            <ContenedorHomeUx>
                <SeccionResumenes />
                <SeccionCuentas />
            </ContenedorHomeUx>
        );
    }

    return (
        <Escritorio>
            <EncabezadoPagina titulo={`${saludoSegunHora()}, ${primerNombre(usuario)}`.replace(/, $/, "")}>
                <BtnTemporal type="button" onClick={() => setIsOpenHistoricoTemporales(true)}>
                    <FaHourglassHalf aria-hidden="true" /> Cuentas temporales
                </BtnTemporal>
                <BtnOscuro type="button" onClick={() => abrirAgregarMovimiento()}>
                    <FaPlus aria-hidden="true" /> Nuevo movimiento
                </BtnOscuro>
                <BtnRedondo
                    type="button"
                    onClick={() => abrirMovimientoEntreCuentas()}
                    title="Pasar dinero entre cuentas"
                    aria-label="Pasar dinero entre cuentas"
                >
                    <FaExchangeAlt aria-hidden="true" />
                </BtnRedondo>
            </EncabezadoPagina>
            <ContenedorHomeUx>
                <SeccionResumenes />
                <SeccionCuentas />
            </ContenedorHomeUx>
            <PanelLateral />
        </Escritorio>
    );
};
