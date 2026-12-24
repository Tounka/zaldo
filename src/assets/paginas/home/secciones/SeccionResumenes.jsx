import styled from "styled-components"
import { CardResumenCuenta } from "../../../componentes/cards/CardResumenCuentaHome";
import { useAppStore } from "../../../stores/useAppStore";
import { useMemo } from "react";
import { obtenerEsLiquida, obtenerSaldoTotalCuenta } from "../../../funciones/utils/cuentas";

const ContenedorSeccionResumenes = styled.div`
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    width: 100%;
    height: auto;
    max-width: 1200px;
    gap: 10px;

    @media (min-width: 1025px) {
        max-width: none;
    }

    /* En escritorio, Balance ocupa la tarjeta central sin alterar el orden móvil. */
    @media (min-width: 801px) {
        & > * {
            order: 1;
        }

        & > :nth-child(2) {
            order: 3;
        }

        & > :nth-child(3) {
            order: 2;
        }

        & > :nth-child(4) {
            order: 4;
        }

        & > :nth-child(5) {
            order: 5;
        }
    }

    @media (max-width: 800px) {
        grid-template-columns: repeat(6, minmax(0, 1fr));
        gap: 5px;

        & > * {
            grid-column: span 2;
            order: initial;
        }

        & > :nth-child(4) {
            grid-column: 2 / span 2;
        }

        & > :nth-child(5) {
            grid-column: 4 / span 2;
        }
    }

    @media (max-width: 500px) {
        gap: 3px;
    }
`;

export const SeccionResumenes = () => {
    const cuentas = useAppStore((state) => state.cuentas);

    const resumenes = useMemo(() => {
        const resumen = {
            activos: 0,
            pasivos: 0,
            msi: 0,
            revolvente: 0,
            activosLiquidos: 0,
        };

        cuentas.forEach(cuenta => {
            const saldo = Number(cuenta.saldoALaFecha || 0);
            const saldoMSI = Number(cuenta.saldoALaFechaMSI || 0);
            const saldoTotal = obtenerSaldoTotalCuenta(cuenta);
            const esLiquida = obtenerEsLiquida(cuenta);

            // Mismo criterio que la lista de cuentas y el modal de movimiento:
            // el signo del saldo total decide si es activo o pasivo.
            if (saldoTotal > 0) resumen.activos += saldoTotal;
            else resumen.pasivos += saldoTotal;

            switch (cuenta.tipoDeCuenta) {
                case "debito":
                case "efectivo":
                case "inversion":
                    if (esLiquida) resumen.activosLiquidos += saldoTotal;
                    break;

                case "credito":
                    if (saldo > 0 && esLiquida) resumen.activosLiquidos += saldo;
                    resumen.revolvente += saldo;
                    resumen.msi += saldoMSI || 0;
                    break;
            }

        });

        return {
            ...resumen,
            balance: resumen.activos + resumen.pasivos,
            liquidoReal: resumen.activosLiquidos + resumen.revolvente,
        };
    }, [cuentas]);

    return (
        <ContenedorSeccionResumenes data-tour="resumenes">
            <CardResumenCuenta titulo="Activos" cantidad={resumenes.activos} />
            <CardResumenCuenta
                titulo="Balance"
                cantidad={resumenes.balance}
                detalleTitulo="Líquido real"
                detalleTituloMobile="Liq."
                detalleCantidad={resumenes.liquidoReal}
                mostrarAyuda
            />
            <CardResumenCuenta titulo="Pasivos" cantidad={resumenes.pasivos} />
            <CardResumenCuenta titulo="Saldo MSI" cantidad={resumenes.msi} />
            <CardResumenCuenta titulo="Saldo Revolvente" cantidad={resumenes.revolvente} />
        </ContenedorSeccionResumenes>
    );
};
