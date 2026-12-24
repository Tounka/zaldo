import styled from "styled-components";
import { FaExchangeAlt, FaHistory, FaHourglassHalf, FaPlus } from "react-icons/fa";
import { CardCuenta } from "../../../componentes/cards/CardCuenta";
import { useAppStore } from "../../../stores/useAppStore";
import { useCampos } from "../../../stores/useCampos";
import { useModalStore } from "../../../stores/useModalStore";
import { TxtGenerico } from "../../../componentes/genericos/titulos";
import { obtenerFondoTarjeta } from "../../../funciones/fondosTarjetas";
import {
    agruparCuentasPorClasificacion,
    esCuentaTemporal,
    obtenerEsLiquida,
    puedeCerrarCuentaTemporal,
} from "../../../funciones/utils/cuentas";
import { useFormatoMoneda } from "../../../funciones/utils/moneda";
import { useEsEscritorio } from "../../../componentes/genericos/useEsEscritorio";
import { ResponsiveContainer, Treemap } from "recharts";
import { MarcoMadriguera, TopoAsomadoMadriguera, IlustracionMadriguera, SeparadorMadriguera } from "../../../componentes/topo/Madriguera";

const ContenedorSeccionCuentas = styled.div`
    width: 100%;
    height:auto;
    max-width: 1200px;
    display: flex;
    flex-direction: column;
    gap: 48px;
    padding-top: 6px;

    @media (min-width: 1025px) {
        max-width: none;
    }
`;

const BarraTemporales = styled.div`
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px 14px;
    padding: 10px 14px;
    border: 1px dashed rgba(217, 119, 6, 0.42);
    border-radius: 12px;
    background: linear-gradient(135deg, #fffdf5 0%, #fffbeb 100%);
    box-shadow: 0 4px 12px rgba(83, 59, 143, 0.04);
`;

const InfoTemporales = styled.div`
    display: flex;
    align-items: center;
    gap: 9px;
    min-width: 0;
    color: #78350f;

    svg {
        flex-shrink: 0;
        color: #d97706;
        font-size: 14px;
    }

    div {
        display: flex;
        flex-direction: column;
        gap: 1px;
        min-width: 0;
    }

    strong {
        font-size: 12.5px;
        font-weight: 800;
        line-height: 1.2;
    }

    span {
        font-size: 11px;
        color: #92400e;
        line-height: 1.25;
    }
`;

const AccionesTemporales = styled.div`
    display: flex;
    align-items: center;
    gap: 7px;
    flex-wrap: wrap;
`;

const BtnBarraTemporal = styled.button`
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 31px;
    padding: 0 11px;
    border-radius: 999px;
    border: 1px solid ${({ $primario }) => ($primario ? "transparent" : "rgba(180, 83, 9, 0.3)")};
    background: ${({ $primario }) => ($primario ? "#d97706" : "#ffffff")};
    color: ${({ $primario }) => ($primario ? "#ffffff" : "#92400e")};
    font: inherit;
    font-size: 11.5px;
    font-weight: 800;
    cursor: pointer;
    transition: filter 0.15s ease, border-color 0.15s ease;

    svg {
        font-size: 10.5px;
    }

    &:hover {
        filter: brightness(0.96);
        border-color: #d97706;
    }

    &:focus-visible {
        outline: 2px solid #d97706;
        outline-offset: 2px;
    }
`;

const GrupoClasificacion = styled.div`
    width: 100%;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;

    & + & {
        margin-top: 6px;
        padding-top: 8px;
        border-top: 1px dashed rgba(83, 59, 143, 0.14);
    }
`;

const CabeceraGrupoClasificacion = styled.div`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 0 2px;
    color: #5b4d78;
    font-size: 10.5px;
    font-weight: 800;
    letter-spacing: 0.03em;
    text-transform: uppercase;

    .izq {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
    }

    .dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        flex-shrink: 0;
        background: ${({ $color }) => $color || "#94a3b8"};
    }

    .conteo {
        color: #8b7da6;
        font-weight: 700;
    }

    .subtotal {
        flex-shrink: 0;
        color: ${({ $esPasivo }) => ($esPasivo ? "var(--colorRojo)" : "var(--colorPrincipal)")};
        font-variant-numeric: tabular-nums;
        text-transform: none;
    }
`;

const SeccionCuentaCard = styled(MarcoMadriguera)`
    width: 100%;
    height: auto;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 14px 16px 16px;
    border: 1px solid rgba(83, 59, 143, 0.2);
    border-radius: 4px;
    background: #fff;
    box-shadow: 0 6px 18px rgba(83, 59, 143, 0.06);
`;

const CabeceraSeccion = styled.div`
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
`;

const BtnNuevoMovimientoSeccion = styled.button`
    flex: 0 0 auto;
    width: 28px;
    height: 28px;
    display: grid;
    place-items: center;
    border: 0;
    border-radius: 50%;
    appearance: none;
    background: ${({ $esPasivo }) => ($esPasivo ? "var(--colorRojo)" : "var(--colorPrincipal)")};
    color: var(--colorBlanco);
    font-size: 12px;
    cursor: pointer;
    transition: transform 0.2s ease, filter 0.2s ease;

    &:hover {
        filter: brightness(1.1);
        transform: rotate(90deg);
    }

    &:focus-visible {
        outline: 2px solid var(--colorPrincipal);
        outline-offset: 2px;
    }

    &:disabled {
        opacity: 0.4;
        cursor: not-allowed;
        transform: none;
    }
`;

const BtnMoverDinero = styled(BtnNuevoMovimientoSeccion)`
    margin-left: auto;
    border: 1px solid rgba(83, 59, 143, 0.35);
    background: #fff;
    color: var(--colorPrincipal);

    &:hover { transform: none; border-color: var(--colorPrincipal); }
`;

const ContenedorSeccionCuenta = styled.div`
    width: 100%;
    min-width: 0;
    height:auto;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(260px, 0.9fr);
    gap: 14px;
    align-items: start;

   @media (max-width: 700px ) {
        /* minmax(0, …): con 1fr a secas las notas largas ensanchaban la columna. */
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto auto;
    }
`;

const PanelGrafica = styled.div`
    min-height: 200px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 7px;
    border-left: 1px solid rgba(83, 59, 143, 0.16);

    .treemap-node {
        cursor: pointer;
        transition: filter 0.2s ease;
    }

    .treemap-node:hover {
        filter: brightness(1.12);
    }

    .treemap-node:focus-visible {
        outline: none;
        filter: brightness(1.12);
    }

    .treemap-node:focus-visible rect {
        stroke: #fff;
        stroke-width: 3px;
    }

    @media (max-width: 700px) {
        border-left: 0;
        border-top: 1px solid rgba(83, 59, 143, 0.16);
    }
`;

const TreemapLeyenda = styled.div`
    width: 100%;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(125px, 1fr));
    align-items: center;
    gap: 4px 14px;
    padding: 0 8px 2px;
`;

const TreemapLeyendaItem = styled.div`
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    padding: 2px 0;
`;

const TreemapLeyendaImagen = styled.span`
    flex: 0 0 auto;
    width: 13px;
    height: 13px;
    border: none;
    border-radius: 50%;
    background-color: #d9d1ed;
    background-image: url(${({ $imagen }) => $imagen});
    background-position: center;
    background-size: cover;
`;

const TreemapLeyendaNombre = styled.span`
    min-width: 0;
    overflow: hidden;
    color: var(--colorPrincipal);
    font-size: 10px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
`;

const TreemapLeyendaPorcentaje = styled.span`
    flex: 0 0 auto;
    margin-left: auto;
    color: var(--colorPrincipal);
    font-size: 10px;
    font-weight: 700;
    white-space: nowrap;
`;

const ContenedorLista = styled.div`
    width: 100%;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 7px;
    overflow: hidden;
`;

const EstadoVacio = styled.div`
    padding: 17px;
    border: 1px dashed rgba(83, 59, 143, 0.3);
    border-radius: 4px;
    color: var(--colorPrincipal);
    font-size: 12px;
    text-align: center;
`;

const obtenerSaldoTotal = (cuenta) =>
    (cuenta?.saldoALaFecha ?? 0) + (cuenta?.saldoALaFechaMSI ?? 0);

const coloresHeatmapMorado = [
    "#b494f1",
    "#8c70cd",
    "#6749a2",
    "#432d79",
];

const coloresHeatmapRojo = [
    "#f29aa2",
    "#ef6a74",
    "#db2b39",
    "#a91f2a",
];

const obtenerPorcentajeTotal = (cuenta, totalSeccion) => {
    const saldo = Math.abs(obtenerSaldoTotal(cuenta));
    return totalSeccion > 0 ? (saldo / totalSeccion) * 100 : undefined;
};

const obtenerColorTreemap = (porcentaje, esPasivo) => {
    const colores = esPasivo ? coloresHeatmapRojo : coloresHeatmapMorado;
    if (porcentaje >= 50) return colores[3];
    if (porcentaje >= 25) return colores[2];
    if (porcentaje >= 10) return colores[1];
    return colores[0];
};

const TreemapContenido = ({
    x = 0,
    y = 0,
    width = 0,
    height = 0,
    depth = 0,
    children,
    name,
    fill,
    backgroundImage,
    treemapId,
    cuentaOriginal,
    onCuentaClick,
    index = 0,
}) => {
    const esCuenta = depth > 0 || !children?.length;
    const mostrarTexto = esCuenta && width > 48 && height > 35;
    const color = fill || "rgba(83, 59, 143, 0.12)";
    const idBase = String(treemapId || name || "cuenta").replace(/[^a-zA-Z0-9_-]/g, "-");
    const idSufijo = `${Math.round(x)}-${Math.round(y)}-${index}`;
    const clipId = `treemap-clip-${idBase}-${idSufijo}`;

    const handleKeyDown = (event) => {
        if (!esCuenta || !["Enter", " "].includes(event.key)) return;
        event.preventDefault();
        onCuentaClick?.(cuentaOriginal);
    };

    return (
        <g
            className="treemap-node"
            role={esCuenta ? "button" : undefined}
            tabIndex={esCuenta ? 0 : undefined}
            aria-label={esCuenta ? `Registrar movimiento en ${name || "la cuenta"}` : undefined}
            onKeyDown={handleKeyDown}
        >
            {backgroundImage && (
                <defs>
                    <clipPath id={clipId}>
                        <rect x={x} y={y} width={width} height={height} rx={4} ry={4} />
                    </clipPath>
                </defs>
            )}
            {backgroundImage && (
                <image
                    href={backgroundImage}
                    x={x}
                    y={y}
                    width={width}
                    height={height}
                    preserveAspectRatio="xMidYMid slice"
                    clipPath={`url(#${clipId})`}
                />
            )}
            <rect
                x={x}
                y={y}
                width={width}
                height={height}
                rx={4}
                ry={4}
                fill={backgroundImage ? "transparent" : color}
                stroke="rgba(255, 255, 255, 0.78)"
                strokeWidth={2}
            />
            {mostrarTexto && (
                <>
                    <text
                        x={x + 9}
                        y={y + 17}
                        fill="#fff"
                        fontSize={10}
                        fontWeight={700}
                        style={{ textShadow: "0 1px 3px rgba(0, 0, 0, 0.75)" }}
                    >
                        {String(name || "").slice(0, 18)}
                    </text>
                </>
            )}
        </g>
    );
};

const CuentaEnCard = ({ cuenta, esPasivo }) => {
    return (
        <CardCuenta
            cuenta={cuenta}
            esPasivo={esPasivo}
            esLiquida={obtenerEsLiquida(cuenta)}
        />
    );
};

const SeccionCuenta = ({ titulo, cuentas }) => {
    const { abrirAgregarMovimiento, abrirMovimientoEntreCuentas } = useCampos(useModalStore, "abrirAgregarMovimiento", "abrirMovimientoEntreCuentas");
    const esEscritorio = useEsEscritorio();
    const formatoMoneda = useFormatoMoneda();
    const esPasivo = titulo === "Pasivos";
    const { tieneClasificaciones, grupos } = agruparCuentasPorClasificacion(cuentas);
    const cuentasOrdenadas = grupos.flatMap((grupo) => grupo.cuentas);
    const totalSeccion = cuentasOrdenadas.reduce(
        (total, cuenta) => total + Math.abs(obtenerSaldoTotal(cuenta)),
        0
    );

    const datosParaTreemap = [{
        name: titulo,
        children: cuentasOrdenadas
            .filter(cuenta => Math.abs(obtenerSaldoTotal(cuenta)) > 0)
            .map((cuenta, index) => {
                const porcentaje = obtenerPorcentajeTotal(cuenta, totalSeccion) || 0;

                return {
                    name: cuenta.nombre,
                    treemapId: cuenta.id ?? `${titulo}-${index}`,
                    size: Math.abs(obtenerSaldoTotal(cuenta)),
                    percentage: porcentaje,
                    fill: obtenerColorTreemap(porcentaje, esPasivo),
                    backgroundImage: obtenerFondoTarjeta(cuenta),
                    cuentaOriginal: cuenta,
                };
            }),
    }];

    const handleTreemapClick = (node) => {
        const cuenta = node?.cuentaOriginal || cuentas.find((item) => item.id === node?.treemapId);
        if (cuenta) abrirAgregarMovimiento({ cuenta });
    };

    const handleTreemapKeyClick = (cuenta) => {
        if (cuenta) abrirAgregarMovimiento({ cuenta });
    };

    return (
        <SeccionCuentaCard>
            <TopoAsomadoMadriguera />
            <CabeceraSeccion>
                <TxtGenerico size="18px" color="var(--colorPrincipal)">
                    {titulo}
                </TxtGenerico>

                {titulo === "Activos" && !esEscritorio && (
                    <BtnMoverDinero
                        type="button"
                        onClick={() => abrirMovimientoEntreCuentas()}
                        title="Mover dinero entre cuentas"
                        aria-label="Mover dinero entre cuentas"
                    >
                        <FaExchangeAlt aria-hidden="true" />
                    </BtnMoverDinero>
                )}
                <BtnNuevoMovimientoSeccion
                    type="button"
                    $esPasivo={esPasivo}
                    disabled={cuentas.length === 0}
                    onClick={() => abrirAgregarMovimiento({
                        cuentas: cuentas.map((cuenta) => cuenta.id),
                    })}
                    title={`Nuevo movimiento en ${titulo}`}
                    aria-label={`Nuevo movimiento en una cuenta de ${titulo}`}
                >
                    <FaPlus aria-hidden="true" />
                </BtnNuevoMovimientoSeccion>
            </CabeceraSeccion>
            <SeparadorMadriguera />

            <ContenedorSeccionCuenta>
                <ContenedorLista>
                    {cuentasOrdenadas.length > 0 ? (
                        tieneClasificaciones ? (
                            grupos.map((grupo) => (
                                <GrupoClasificacion key={grupo.clave || "sin-clasificar"}>
                                    <CabeceraGrupoClasificacion
                                        $color={grupo.clasificacion.color}
                                        $esPasivo={esPasivo}
                                    >
                                        <span className="izq">
                                            <span className="dot" aria-hidden="true" />
                                            <span>{grupo.clasificacion.label}</span>
                                            <span className="conteo">({grupo.cuentas.length})</span>
                                        </span>
                                        {grupo.subtotal > 0 && (
                                            <span className="subtotal">
                                                {formatoMoneda(grupo.subtotal)}
                                            </span>
                                        )}
                                    </CabeceraGrupoClasificacion>
                                    {grupo.cuentas.map((cuenta, index) => (
                                        <CuentaEnCard
                                            cuenta={cuenta}
                                            esPasivo={esPasivo}
                                            key={cuenta.id ?? `cuenta-${grupo.clave}-${index}`}
                                        />
                                    ))}
                                </GrupoClasificacion>
                            ))
                        ) : (
                            cuentasOrdenadas.map((cuenta, index) => (
                                <CuentaEnCard
                                    cuenta={cuenta}
                                    esPasivo={esPasivo}
                                    key={cuenta.id ?? `cuenta${index}`}
                                />
                            ))
                        )
                    ) : (
                        <EstadoVacio><IlustracionMadriguera variante="camara-vacia" ancho={100} />No hay cuentas en esta sección.</EstadoVacio>
                    )}
                </ContenedorLista>

                <PanelGrafica>
                    {datosParaTreemap[0].children.length > 0 ? (
                        <>
                            <ResponsiveContainer width="100%" height={190}>
                                <Treemap
                                    data={datosParaTreemap[0].children}
                                    dataKey="size"
                                    nameKey="name"
                                    type="flat"
                                    aspectRatio={1.55}
                                    content={<TreemapContenido onCuentaClick={handleTreemapKeyClick} />}
                                    onClick={handleTreemapClick}
                                    isAnimationActive
                                    animationDuration={450}
                                />
                            </ResponsiveContainer>
                            <TreemapLeyenda aria-label={`Cuentas de ${titulo}`} role="list">
                                {datosParaTreemap[0].children.map((dato) => (
                                    <TreemapLeyendaItem
                                        key={`leyenda-${dato.treemapId}`}
                                        title={dato.name}
                                        $color={dato.fill}
                                        role="listitem"
                                    >
                                        <TreemapLeyendaImagen
                                            $color={dato.fill}
                                            $imagen={dato.backgroundImage}
                                            aria-hidden="true"
                                        />
                                        <TreemapLeyendaNombre>{dato.name}</TreemapLeyendaNombre>
                                        <TreemapLeyendaPorcentaje>
                                            {`${Number(dato.percentage || 0).toFixed(1)}%`}
                                        </TreemapLeyendaPorcentaje>
                                    </TreemapLeyendaItem>
                                ))}
                            </TreemapLeyenda>
                        </>
                    ) : (
                        <span style={{ color: "var(--colorPrincipal)", fontSize: "12px", textAlign: "center" }}>
                            <IlustracionMadriguera variante={titulo === "Sin Saldo" ? "camara-vacia" : esPasivo ? "camara-tarjetas" : "camara-monedas"} ancho={108} />
                            No hay datos para mostrar
                        </span>
                    )}
                </PanelGrafica>
            </ContenedorSeccionCuenta>
        </SeccionCuentaCard>
    );
};

export const SeccionCuentas = () => {
    const cuentas = useAppStore((state) => state.cuentas);
    const abrirAgregarCuenta = useModalStore((state) => state.abrirAgregarCuenta);
    const setIsOpenHistoricoTemporales = useModalStore((state) => state.setIsOpenHistoricoTemporales);

    const cuentasConActivos = cuentas.filter(
        (cuenta) => obtenerSaldoTotal(cuenta) > 0
    );

    const cuentasConPasivos = cuentas.filter(
        (cuenta) => obtenerSaldoTotal(cuenta) < 0
    );

    const cuentasConSinSaldo = cuentas.filter(
        (cuenta) => obtenerSaldoTotal(cuenta) === 0
    );

    const temporalesActivas = cuentas.filter((cuenta) => esCuentaTemporal(cuenta));
    const temporalesListasParaCerrar = temporalesActivas.filter(
        (cuenta) => puedeCerrarCuentaTemporal(cuenta).puede
    ).length;

    return (
        <ContenedorSeccionCuentas data-tour="secciones-cuentas">
            <BarraTemporales>
                <InfoTemporales>
                    <FaHourglassHalf aria-hidden="true" />
                    <div>
                        <strong>
                            {temporalesActivas.length > 0
                                ? `Cuentas temporales · ${temporalesActivas.length} ${temporalesActivas.length === 1 ? "activa" : "activas"}`
                                : "Cuentas temporales"}
                        </strong>
                        <span>
                            {temporalesListasParaCerrar > 0
                                ? `${temporalesListasParaCerrar} en $0 ${temporalesListasParaCerrar === 1 ? "lista" : "listas"} para cerrar y archivar al histórico.`
                                : "Compromisos o saldos pasajeros; cuentan en tus totales y guardan histórico al cerrarse."}
                        </span>
                    </div>
                </InfoTemporales>
                <AccionesTemporales>
                    <BtnBarraTemporal
                        type="button"
                        $primario
                        onClick={() => abrirAgregarCuenta({ temporal: true })}
                    >
                        <FaPlus aria-hidden="true" /> Nueva temporal
                    </BtnBarraTemporal>
                    <BtnBarraTemporal
                        type="button"
                        onClick={() => setIsOpenHistoricoTemporales(true)}
                    >
                        <FaHistory aria-hidden="true" /> Histórico
                    </BtnBarraTemporal>
                </AccionesTemporales>
            </BarraTemporales>

            <SeccionCuenta titulo="Activos" cuentas={cuentasConActivos} />
            <SeccionCuenta titulo="Pasivos" cuentas={cuentasConPasivos} />
            <SeccionCuenta titulo="Sin Saldo" cuentas={cuentasConSinSaldo} />
        </ContenedorSeccionCuentas>
    );
};
