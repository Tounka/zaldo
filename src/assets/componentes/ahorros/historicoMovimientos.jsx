import { useMemo, useState } from "react";
import styled from "styled-components";
import {
  FaArrowDown,
  FaArrowUp,
  FaDownload,
  FaExchangeAlt,
  FaFlagCheckered,
  FaGift,
  FaHandHoldingUsd,
  FaHistory,
  FaPiggyBank,
  FaSearch,
  FaTimes,
} from "react-icons/fa";
import { useFormatoMoneda } from "../../funciones/utils/moneda";
import {
  construirHistoricoMovimientosAhorros,
  exportarMovimientosAhorrosCSV,
  filtrarMovimientosAhorros,
  formatearFechaKeyAhorro,
  formatearMesKeyAhorro,
  resumirMovimientosAhorros,
} from "../../funciones/ahorrosMovimientos";

const LIMITE_INICIAL = 25;

const ESTILO_TIPO = {
  rendimientos: { bg: "#d1fae5", color: "#047857", icono: <FaArrowUp /> },
  interesesGenerales: { bg: "#d1fae5", color: "#047857", icono: <FaArrowUp /> },
  aumentoCapital: { bg: "#ede9fe", color: "#533b8f", icono: <FaPiggyBank /> },
  retiro: { bg: "#fee2e2", color: "#c2303c", icono: <FaArrowDown /> },
  traspaso: { bg: "#e0e7ff", color: "#3730a3", icono: <FaExchangeAlt /> },
  cashback: { bg: "#fef3c7", color: "#b45309", icono: <FaGift /> },
  prestamos: { bg: "#dbeafe", color: "#1d4ed8", icono: <FaHandHoldingUsd /> },
  apertura: { bg: "#f3e8ff", color: "#6b21a8", icono: <FaFlagCheckered /> },
  otros: { bg: "#f1f5f9", color: "#475569", icono: <FaHistory /> },
};

export const HistoricoMovimientos = ({
  historial = [],
  cuentas = {},
  kpis = {},
  year,
}) => {
  const formatoMoneda = useFormatoMoneda();

  const [busqueda, setBusqueda] = useState("");
  const [tipo, setTipo] = useState("todos");
  const [cuentaId, setCuentaId] = useState("todas");
  const [mes, setMes] = useState("todos");
  const [limite, setLimite] = useState(LIMITE_INICIAL);

  const todosLosMovimientos = useMemo(
    () => construirHistoricoMovimientosAhorros({ historial, cuentas, kpis }),
    [historial, cuentas, kpis],
  );

  const opcionesCuentas = useMemo(() => {
    const mapa = new Map();
    Object.values(cuentas || {}).forEach((lista) => {
      (lista || []).forEach((c) => {
        if (c?.id && c?.nombre) mapa.set(c.id, String(c.nombre).trim());
      });
    });
    todosLosMovimientos.forEach((m) => {
      if (m.cuentaId && m.cuentaNombre && !mapa.has(m.cuentaId)) {
        mapa.set(m.cuentaId, m.cuentaNombre);
      }
      if (m.destinoId && m.destinoNombre && !mapa.has(m.destinoId)) {
        mapa.set(m.destinoId, m.destinoNombre);
      }
    });
    return Array.from(mapa.entries())
      .map(([id, nombre]) => ({ id, nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  }, [cuentas, todosLosMovimientos]);

  const opcionesMeses = useMemo(() => {
    const set = new Set();
    todosLosMovimientos.forEach((m) => {
      if (m.mesKey) set.add(m.mesKey);
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [todosLosMovimientos]);

  const filtrados = useMemo(
    () => filtrarMovimientosAhorros(todosLosMovimientos, { busqueda, tipo, cuentaId, mes }),
    [todosLosMovimientos, busqueda, tipo, cuentaId, mes],
  );

  const resumen = useMemo(() => resumirMovimientosAhorros(filtrados), [filtrados]);

  const hayFiltros = Boolean(
    busqueda.trim() || tipo !== "todos" || cuentaId !== "todas" || mes !== "todos",
  );

  const limpiarFiltros = () => {
    setBusqueda("");
    setTipo("todos");
    setCuentaId("todas");
    setMes("todos");
    setLimite(LIMITE_INICIAL);
  };

  const handleExportarCSV = () => {
    if (filtrados.length === 0) return;
    const csv = exportarMovimientosAhorrosCSV(filtrados);
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ahorros-movimientos-${year || "historico"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const visibles = filtrados.slice(0, limite);
  const faltantes = Math.max(0, filtrados.length - visibles.length);

  return (
    <Contenedor data-tour="ahorros-historico-movimientos">
      <Encabezado>
        <TituloBloque>
          <h3>
            <FaHistory /> Histórico de movimientos
            <BadgeConteo>{filtrados.length}</BadgeConteo>
          </h3>
          <p>
            Registro cronológico de rendimientos, aportes, retiros y traspasos entre cuentas del año {year}.
          </p>
        </TituloBloque>

        <BtnExportar
          type="button"
          onClick={handleExportarCSV}
          disabled={filtrados.length === 0}
          title="Descargar histórico filtrado en CSV"
        >
          <FaDownload size={12} /> Exportar CSV
        </BtnExportar>
      </Encabezado>

      {/* Resumen dinámico según filtros */}
      <StripResumen>
        <CardMetrica>
          <span>Entradas / Rendimientos</span>
          <strong style={{ color: "#047857" }}>+{formatoMoneda(resumen.totalEntradas)}</strong>
        </CardMetrica>
        <CardMetrica>
          <span>Retiros / Salidas</span>
          <strong style={{ color: "#c2303c" }}>-{formatoMoneda(resumen.totalSalidas)}</strong>
        </CardMetrica>
        <CardMetrica>
          <span>Traspasos ({resumen.cantidadTraspasos})</span>
          <strong style={{ color: "#3730a3" }}>{formatoMoneda(resumen.totalTraspasos)}</strong>
        </CardMetrica>
        <CardMetrica>
          <span>Flujo neto</span>
          <strong style={{ color: resumen.flujoNeto >= 0 ? "#047857" : "#c2303c" }}>
            {resumen.flujoNeto > 0 ? `+${formatoMoneda(resumen.flujoNeto)}` : formatoMoneda(resumen.flujoNeto)}
          </strong>
        </CardMetrica>
      </StripResumen>

      {/* Barra de filtros */}
      <BarraFiltros>
        <BuscadorWrapper>
          <FaSearch />
          <input
            type="text"
            placeholder="Buscar por cuenta, nota o concepto..."
            value={busqueda}
            onChange={(e) => {
              setBusqueda(e.target.value);
              setLimite(LIMITE_INICIAL);
            }}
          />
        </BuscadorWrapper>

        <SelectFiltro
          aria-label="Filtrar por tipo de movimiento"
          value={tipo}
          onChange={(e) => {
            setTipo(e.target.value);
            setLimite(LIMITE_INICIAL);
          }}
        >
          <option value="todos">Todos los tipos</option>
          <option value="rendimientos">Rendimientos e intereses</option>
          <option value="aumentoCapital">Aumento a capital</option>
          <option value="retiro">Retiros</option>
          <option value="traspaso">Traspasos entre cuentas</option>
          <option value="cashback">Cashback</option>
          <option value="prestamos">Préstamos</option>
          <option value="otros">Otros</option>
        </SelectFiltro>

        <SelectFiltro
          aria-label="Filtrar por cuenta"
          value={cuentaId}
          onChange={(e) => {
            setCuentaId(e.target.value);
            setLimite(LIMITE_INICIAL);
          }}
        >
          <option value="todas">Todas las cuentas</option>
          {opcionesCuentas.map((c) => (
            <option key={c.id} value={c.id}>{c.nombre}</option>
          ))}
        </SelectFiltro>

        <SelectFiltro
          aria-label="Filtrar por mes"
          value={mes}
          onChange={(e) => {
            setMes(e.target.value);
            setLimite(LIMITE_INICIAL);
          }}
        >
          <option value="todos">Todos los meses</option>
          {opcionesMeses.map((m) => (
            <option key={m} value={m}>{formatearMesKeyAhorro(m)}</option>
          ))}
        </SelectFiltro>

        {hayFiltros && (
          <BtnLimpiar type="button" onClick={limpiarFiltros}>
            <FaTimes size={11} /> Limpiar
          </BtnLimpiar>
        )}
      </BarraFiltros>

      {/* Lista de movimientos */}
      {visibles.length === 0 ? (
        <Vacio>
          {todosLosMovimientos.length === 0
            ? "Todavía no hay movimientos registrados en este año de ahorro. Con cada cambio de saldo o traspaso aparecerán aquí."
            : "No se encontraron movimientos con los filtros seleccionados."}
        </Vacio>
      ) : (
        <>
          <Lista>
            {visibles.map((mov) => {
              const estilo = ESTILO_TIPO[mov.tipo] || ESTILO_TIPO.otros;
              const esTraspaso = mov.tipo === "traspaso";
              const esApertura = mov.tipo === "apertura";

              return (
                <Renglon key={mov.id}>
                  <IconoBadge $bg={estilo.bg} $color={estilo.color}>
                    {estilo.icono}
                  </IconoBadge>

                  <Info>
                    <TituloFila>
                      <span>
                        {esTraspaso
                          ? `${mov.cuentaNombre} → ${mov.destinoNombre}`
                          : mov.cuentaNombre || mov.etiquetaTipo}
                      </span>
                      <PillTipo $bg={estilo.bg} $color={estilo.color}>
                        {mov.etiquetaTipo}
                      </PillTipo>
                    </TituloFila>
                    <MetaFila>
                      <span>{formatearFechaKeyAhorro(mov.fechaKey)}</span>
                      {!esTraspaso && !esApertura && mov.saldoAnterior !== null && mov.saldoNuevo !== null && (
                        <span>
                          · {formatoMoneda(mov.saldoAnterior)} → {formatoMoneda(mov.saldoNuevo)}
                        </span>
                      )}
                      {mov.nota && <span>· {mov.nota}</span>}
                    </MetaFila>
                  </Info>

                  <Monto
                    $color={
                      esTraspaso
                        ? "#3730a3"
                        : esApertura
                          ? "#533b8f"
                          : mov.monto >= 0
                            ? "#047857"
                            : "#c2303c"
                    }
                  >
                    {esTraspaso || esApertura
                      ? formatoMoneda(mov.monto)
                      : mov.monto > 0
                        ? `+${formatoMoneda(mov.monto)}`
                        : formatoMoneda(mov.monto)}
                  </Monto>
                </Renglon>
              );
            })}
          </Lista>

          {faltantes > 0 && (
            <PiePaginacion>
              <BtnVerMas type="button" onClick={() => setLimite((l) => l + LIMITE_INICIAL)}>
                Mostrar más ({faltantes} restantes)
              </BtnVerMas>
            </PiePaginacion>
          )}
        </>
      )}
    </Contenedor>
  );
};

/* =======================
   ESTILOS
======================= */

const Contenedor = styled.section`
  background: white;
  border: 1px solid rgba(83, 59, 143, 0.1);
  border-radius: 14px;
  padding: 22px;
  box-shadow: 0 2px 12px rgba(83, 59, 143, 0.03);
  display: flex;
  flex-direction: column;
  gap: 16px;

  @media (max-width: 600px) {
    padding: 16px;
  }
`;

const Encabezado = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
`;

const TituloBloque = styled.div`
  h3 {
    margin: 0;
    font-size: 16px;
    font-weight: 800;
    color: #1a1a2e;
    display: flex;
    align-items: center;
    gap: 8px;

    svg {
      color: var(--colorMorado);
    }
  }

  p {
    margin: 3px 0 0;
    font-size: 12.5px;
    color: #6a6a7a;
  }
`;

const BadgeConteo = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  background: rgba(83, 59, 143, 0.1);
  color: var(--colorMorado);
`;

const BtnExportar = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 36px;
  padding: 0 13px;
  border: 1px solid rgba(83, 59, 143, 0.22);
  border-radius: 9px;
  background: white;
  color: var(--colorMorado);
  font: inherit;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease;

  &:hover:not(:disabled) {
    background: rgba(83, 59, 143, 0.06);
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

const StripResumen = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;

  @media (max-width: 760px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

const CardMetrica = styled.div`
  padding: 11px 14px;
  border-radius: 11px;
  background: #faf9fe;
  border: 1px solid rgba(83, 59, 143, 0.1);
  display: flex;
  flex-direction: column;
  gap: 3px;

  span {
    font-size: 11px;
    font-weight: 700;
    color: #6b6182;
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }

  strong {
    font-size: 16px;
    font-weight: 850;
    font-variant-numeric: tabular-nums;
  }
`;

const BarraFiltros = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
`;

const BuscadorWrapper = styled.div`
  flex: 1 1 200px;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 11px;
  border: 1px solid rgba(83, 59, 143, 0.2);
  border-radius: 9px;
  background: #fcfbff;

  svg {
    color: #8c70cd;
    font-size: 13px;
    flex-shrink: 0;
  }

  input {
    width: 100%;
    border: none;
    outline: none;
    background: transparent;
    font: inherit;
    font-size: 13px;
    color: #1a1a2e;
  }
`;

const SelectFiltro = styled.select`
  height: 38px;
  padding: 0 10px;
  border: 1px solid rgba(83, 59, 143, 0.2);
  border-radius: 9px;
  background: white;
  color: #1a1a2e;
  font: inherit;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;

  &:focus {
    outline: none;
    border-color: var(--colorMorado);
  }
`;

const BtnLimpiar = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 38px;
  padding: 0 11px;
  border: 1px solid rgba(194, 48, 60, 0.25);
  border-radius: 9px;
  background: #fff5f5;
  color: #c2303c;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;

  &:hover {
    background: #fee2e2;
  }
`;

const Lista = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const Renglon = styled.div`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding: 11px 14px;
  border-radius: 12px;
  background: #fcfbff;
  border: 1px solid rgba(83, 59, 143, 0.1);
  transition: border-color 0.15s ease;

  &:hover {
    border-color: rgba(83, 59, 143, 0.24);
  }

  @media (max-width: 560px) {
    grid-template-columns: auto minmax(0, 1fr);
  }
`;

const IconoBadge = styled.div`
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  background: ${({ $bg }) => $bg};
  color: ${({ $color }) => $color};
  font-size: 13px;
  flex-shrink: 0;
`;

const Info = styled.div`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
`;

const TituloFila = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 13.5px;
  font-weight: 800;
  color: #1a1a2e;
`;

const PillTipo = styled.span`
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 800;
  background: ${({ $bg }) => $bg};
  color: ${({ $color }) => $color};
`;

const MetaFila = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11.5px;
  color: #6b6182;
`;

const Monto = styled.div`
  font-size: 14.5px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  color: ${({ $color }) => $color || "#1a1a2e"};
  white-space: nowrap;

  @media (max-width: 560px) {
    grid-column: 2;
  }
`;

const Vacio = styled.div`
  text-align: center;
  padding: 28px 16px;
  border: 1px dashed rgba(83, 59, 143, 0.22);
  border-radius: 12px;
  color: #6b6182;
  font-size: 13px;
`;

const PiePaginacion = styled.div`
  display: flex;
  justify-content: center;
`;

const BtnVerMas = styled.button`
  min-height: 36px;
  padding: 0 18px;
  border-radius: 9px;
  border: 1px solid rgba(83, 59, 143, 0.25);
  background: #f6f3fd;
  color: var(--colorMorado);
  font: inherit;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;

  &:hover {
    background: #ede9fe;
  }
`;
