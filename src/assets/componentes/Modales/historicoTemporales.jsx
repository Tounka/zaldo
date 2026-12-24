import { useCallback, useEffect, useMemo, useState } from "react";
import styled from "styled-components";
import {
  FaArchive,
  FaCalendarAlt,
  FaChevronDown,
  FaChevronUp,
  FaExchangeAlt,
  FaHistory,
  FaHourglassEnd,
  FaHourglassHalf,
  FaListUl,
  FaPlus,
  FaSearch,
  FaUndo,
} from "react-icons/fa";
import { useAppStore } from "../../stores/useAppStore";
import { useModalStore } from "../../stores/useModalStore";
import { ModalEncabezado, ModalGenerico } from "./ModalGenerico";
import { obtenerCuentasTemporalesHistorico } from "../../funciones/firebase/cuentas";
import { obtenerMovimientosPorAnioMes } from "../../funciones/firebase/movimientos";
import {
  calcularDiasVigenciaCuenta,
  esCuentaTemporal,
  estadoFechaTemporal,
  fechaDeTimestampSeguro,
  filtrarMovimientosDeCuenta,
  generarClavesMesEntreFechas,
  obtenerClasificacionCuenta,
  obtenerSaldoTotalCuenta,
  puedeCerrarCuentaTemporal,
} from "../../funciones/utils/cuentas";
import {
  confirmarCierreCuentaTemporal,
  confirmarReaperturaCuentaTemporal,
} from "../../funciones/cerrarCuentaTemporalUI";
import { adaptadorTxtLabel } from "../../funciones/utils/adaptadorTxtLabel";
import { categoriasEsqueleto, tipoDeCuentaInput } from "../../funciones/utils/esqueletos";
import { fechaCortaLegible, fechaLocalISO } from "../../funciones/utils/fechas";
import { useFormatoMoneda } from "../../funciones/utils/moneda";
import { renderizarMarkdownConListas } from "../../funciones/utils/markdown";

const Contenido = styled.div`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px 20px 24px;
  box-sizing: border-box;

  @media (max-width: 640px) {
    padding: 14px 14px 22px;
    gap: 12px;
  }
`;

const BarraSuperior = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
`;

const Tabs = styled.div`
  display: inline-flex;
  gap: 6px;
  padding: 4px;
  border-radius: 12px;
  border: 1px solid rgba(83, 59, 143, 0.16);
  background: #f6f3fc;
`;

const Tab = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 0 12px;
  border: 0;
  border-radius: 9px;
  background: ${({ $activo }) => ($activo ? "var(--colorMorado)" : "transparent")};
  color: ${({ $activo }) => ($activo ? "#ffffff" : "#5a4a78")};
  font: inherit;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;

  span.badge {
    min-width: 18px;
    padding: 1px 6px;
    border-radius: 999px;
    background: ${({ $activo }) => ($activo ? "rgba(255,255,255,0.22)" : "rgba(83,59,143,0.12)")};
    font-size: 10.5px;
  }
`;

const BtnNuevaTemporal = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 34px;
  padding: 0 13px;
  border: 0;
  border-radius: 999px;
  background: #d97706;
  color: #ffffff;
  font: inherit;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  transition: filter 0.15s ease;

  &:hover {
    filter: brightness(0.95);
  }
`;

const Buscador = styled.label`
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 12px;
  border: 1px solid #e2d9f3;
  border-radius: 10px;
  background: #faf8fe;
  color: #7b6e95;

  &:focus-within {
    border-color: var(--colorMorado);
    background: #ffffff;
    box-shadow: 0 0 0 3px rgba(83, 59, 143, 0.1);
  }

  input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: none;
    background: transparent;
    color: #1f1735;
    font: inherit;
    font-size: 13px;
  }
`;

const Lista = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: min(560px, max(240px, calc(100dvh - 280px)));
  overflow-y: auto;
  overscroll-behavior: contain;
  padding-right: 4px;

  &::-webkit-scrollbar {
    width: 6px;
  }
  &::-webkit-scrollbar-thumb {
    background: #d5cce6;
    border-radius: 999px;
  }
`;

const TarjetaCuentaHistorico = styled.article`
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 13px 14px;
  border: 1px solid rgba(83, 59, 143, 0.16);
  border-left: 5px solid ${({ $color }) => $color || "#f59e0b"};
  border-radius: 14px;
  background: #ffffff;
  box-shadow: 0 3px 10px rgba(36, 24, 62, 0.04);
`;

const CabeceraItem = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
`;

const TituloBloque = styled.div`
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
  flex: 1 1 220px;

  h3 {
    margin: 0;
    color: #211b38;
    font-size: 15px;
    font-weight: 800;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
`;

const Pills = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
`;

const Pill = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  background: ${({ $bg }) => $bg || "#f1ecfc"};
  color: ${({ $color }) => $color || "#4b3874"};
  font-size: 10.5px;
  font-weight: 800;

  .dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: ${({ $punto }) => $punto || "currentColor"};
  }
`;

const SaldoActual = styled.div`
  text-align: right;
  flex-shrink: 0;

  small {
    display: block;
    color: #746a86;
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
  }

  strong {
    font-size: 15px;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    color: ${({ $negativo, $cero }) => (
      $cero ? "#15803d" : $negativo ? "var(--colorRojo)" : "var(--colorPrincipal)"
    )};
  }
`;

const MetaFechas = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  color: #675d7d;
  font-size: 11.5px;

  span {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }

  svg {
    font-size: 10.5px;
    color: #8b7da6;
  }
`;

const TextoNota = styled.p`
  margin: 0;
  padding: 7px 10px;
  border-radius: 9px;
  background: #faf8fe;
  border: 1px solid #ede7f9;
  color: #3f3458;
  font-size: 12px;
  line-height: 1.35;

  strong {
    color: #211b38;
  }
`;

const PieAcciones = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
`;

const GrupoBotones = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
`;

const BtnAccion = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 31px;
  padding: 0 11px;
  border-radius: 9px;
  border: 1px solid ${({ $variante }) => (
    $variante === "verde"
      ? "transparent"
      : $variante === "morado"
        ? "rgba(83, 59, 143, 0.28)"
        : "#e2d9f3"
  )};
  background: ${({ $variante }) => (
    $variante === "verde"
      ? "#15803d"
      : $variante === "morado"
        ? "#f6f2ff"
        : "#ffffff"
  )};
  color: ${({ $variante }) => (
    $variante === "verde"
      ? "#ffffff"
      : $variante === "morado"
        ? "var(--colorMorado)"
        : "#44385c"
  )};
  font: inherit;
  font-size: 11.5px;
  font-weight: 800;
  cursor: pointer;
  transition: filter 0.15s ease, border-color 0.15s ease;

  &:hover:not(:disabled) {
    filter: brightness(0.96);
    border-color: var(--colorMorado);
  }

  &:disabled {
    opacity: 0.48;
    cursor: not-allowed;
  }
`;

const PanelMovimientos = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 11px;
  background: #f8f6fd;
  border: 1px solid #e6def7;
`;

const ResumenMovs = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  font-size: 11.5px;
  font-weight: 700;
  color: #4b3874;

  .entradas { color: #059669; }
  .salidas { color: #dc2626; }
`;

const ListaMovs = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  max-height: 220px;
  overflow-y: auto;
  scrollbar-width: thin;

  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 2px 10px;
    padding: 7px 0;
    border-top: 1px solid rgba(83, 59, 143, 0.1);
  }

  li:first-child {
    border-top: 0;
  }

  b {
    font-size: 12px;
    color: #211b38;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    grid-column: 1 / -1;
    font-size: 10.5px;
    color: #6e6385;
  }

  strong {
    font-size: 12.5px;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
`;

const EstadoVacio = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 36px 16px;
  border: 1.5px dashed #d8cee9;
  border-radius: 14px;
  background: #faf8fe;
  color: #685d7f;
  text-align: center;

  svg {
    font-size: 26px;
    color: #d97706;
  }

  strong {
    color: #211b38;
    font-size: 14px;
  }

  p {
    margin: 0;
    max-width: 420px;
    font-size: 12px;
    line-height: 1.4;
  }
`;

const formatearFechaSegura = (valor) => {
  const fecha = fechaDeTimestampSeguro(valor);
  if (!fecha) return "—";
  return fechaCortaLegible(fechaLocalISO(fecha));
};

const normalizarTexto = (texto) => String(texto || "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase();

export const ModalHistoricoTemporales = () => {
  const { usuario, cuentas, movimientos, setMovimientos } = useAppStore();
  const {
    isOpenHistoricoTemporales,
    setIsOpenHistoricoTemporales,
    abrirAgregarCuenta,
    abrirAgregarMovimiento,
    abrirMovimientoEntreCuentas,
  } = useModalStore();
  const formatoMoneda = useFormatoMoneda();

  const [tab, setTab] = useState("archivadas");
  const [busqueda, setBusqueda] = useState("");
  const [archivadas, setArchivadas] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [expandidaMovs, setExpandidaMovs] = useState({});
  const [expandidaNotas, setExpandidaNotas] = useState({});
  const [movsPorCuenta, setMovsPorCuenta] = useState({});
  const [cargandoMovs, setCargandoMovs] = useState({});

  const activas = useMemo(
    () => (cuentas || []).filter((cuenta) => esCuentaTemporal(cuenta)),
    [cuentas]
  );

  const cargarHistorico = useCallback(async () => {
    if (!usuario?.uid) return;
    setCargando(true);
    const lista = await obtenerCuentasTemporalesHistorico(usuario.uid);
    setArchivadas(lista);
    setCargando(false);
  }, [usuario?.uid]);

  useEffect(() => {
    if (!isOpenHistoricoTemporales) return;
    setBusqueda("");
    cargarHistorico();
  }, [isOpenHistoricoTemporales, cargarHistorico]);

  const onClose = () => setIsOpenHistoricoTemporales(false);

  const toggleMovimientos = async (cuenta) => {
    const id = cuenta.id;
    const seAbre = !expandidaMovs[id];
    setExpandidaMovs((prev) => ({ ...prev, [id]: seAbre }));
    if (!seAbre || movsPorCuenta[id] || !usuario?.uid) return;

    setCargandoMovs((prev) => ({ ...prev, [id]: true }));
    try {
      const claves = generarClavesMesEntreFechas(
        cuenta.fechaDeCreacion,
        cuenta.fechaCierre || new Date(),
        24
      );
      const cache = movimientos || {};
      const faltantes = claves.filter((clave) => !Array.isArray(cache[clave]));

      const leidos = {};
      if (faltantes.length > 0) {
        const resultados = await Promise.all(
          faltantes.map(async (clave) => {
            const data = await obtenerMovimientosPorAnioMes(usuario.uid, clave);
            return [clave, data?.movimientos || []];
          })
        );
        resultados.forEach(([clave, lista]) => {
          leidos[clave] = lista;
        });
        setMovimientos((prev) => ({ ...(prev || {}), ...leidos }));
      }

      const combinados = claves.flatMap((clave) => cache[clave] || leidos[clave] || []);
      const propios = filtrarMovimientosDeCuenta(combinados, id).sort((a, b) => {
        const tA = fechaDeTimestampSeguro(a.fechaMovimiento)?.getTime() || 0;
        const tB = fechaDeTimestampSeguro(b.fechaMovimiento)?.getTime() || 0;
        return tB - tA;
      });
      setMovsPorCuenta((prev) => ({ ...prev, [id]: propios }));
    } finally {
      setCargandoMovs((prev) => ({ ...prev, [id]: false }));
    }
  };

  const handleCerrarActiva = async (cuenta) => {
    const archivada = await confirmarCierreCuentaTemporal(cuenta, usuario?.uid);
    if (!archivada) return;
    setArchivadas((prev) => [archivada, ...prev.filter((item) => item.id !== archivada.id)]);
    setTab("archivadas");
  };

  const handleReabrir = async (cuenta) => {
    const reabierta = await confirmarReaperturaCuentaTemporal(cuenta, usuario?.uid);
    if (!reabierta) return;
    setArchivadas((prev) => prev.filter((item) => item.id !== cuenta.id));
  };

  const handleMoverSaldo = (cuenta) => {
    const saldo = obtenerSaldoTotalCuenta(cuenta);
    onClose();
    if (saldo > 0) {
      abrirMovimientoEntreCuentas({ cuentaOrigen: cuenta });
    } else {
      abrirMovimientoEntreCuentas({ cuentaDestino: cuenta });
    }
  };

  const handleRegistrarMovimiento = (cuenta) => {
    onClose();
    abrirAgregarMovimiento({ cuenta });
  };

  const listaBase = tab === "archivadas" ? archivadas : activas;
  const listaFiltrada = useMemo(() => {
    const termino = normalizarTexto(busqueda.trim());
    if (!termino) return listaBase;
    return listaBase.filter((cuenta) => {
      const clasificacion = obtenerClasificacionCuenta(cuenta).label;
      return normalizarTexto([
        cuenta.nombre,
        cuenta.motivoTemporal,
        cuenta.notaCierre,
        clasificacion,
      ].join(" ")).includes(termino);
    });
  }, [listaBase, busqueda]);

  return (
    <ModalGenerico
      isOpen={isOpenHistoricoTemporales}
      onClose={onClose}
      wide
      maxAncho="820px"
      encabezado={
        <ModalEncabezado
          icon={<FaHistory />}
          title="Cuentas temporales e histórico"
          badge={archivadas.length + activas.length}
        />
      }
    >
      <Contenido>
        <BarraSuperior>
          <Tabs role="tablist" aria-label="Estado de cuentas temporales">
            <Tab
              type="button"
              role="tab"
              aria-selected={tab === "archivadas"}
              $activo={tab === "archivadas"}
              onClick={() => setTab("archivadas")}
            >
              <FaHourglassEnd aria-hidden="true" />
              Histórico archivado
              <span className="badge">{archivadas.length}</span>
            </Tab>
            <Tab
              type="button"
              role="tab"
              aria-selected={tab === "activas"}
              $activo={tab === "activas"}
              onClick={() => setTab("activas")}
            >
              <FaHourglassHalf aria-hidden="true" />
              Activas ahora
              <span className="badge">{activas.length}</span>
            </Tab>
          </Tabs>

          <BtnNuevaTemporal
            type="button"
            onClick={() => {
              onClose();
              abrirAgregarCuenta({ temporal: true });
            }}
          >
            <FaPlus aria-hidden="true" /> Nueva temporal
          </BtnNuevaTemporal>
        </BarraSuperior>

        {listaBase.length >= 4 && (
          <Buscador>
            <FaSearch aria-hidden="true" />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre, motivo o clasificación..."
              aria-label="Buscar cuenta temporal"
            />
          </Buscador>
        )}

        <Lista>
          {tab === "archivadas" && cargando ? (
            <EstadoVacio>
              <FaHistory aria-hidden="true" />
              <strong>Cargando histórico…</strong>
            </EstadoVacio>
          ) : listaFiltrada.length === 0 ? (
            <EstadoVacio>
              {tab === "archivadas" ? <FaHourglassEnd aria-hidden="true" /> : <FaHourglassHalf aria-hidden="true" />}
              <strong>
                {busqueda.trim()
                  ? "No hay coincidencias"
                  : tab === "archivadas"
                    ? "Aún no tienes cuentas temporales archivadas"
                    : "No tienes cuentas temporales activas"}
              </strong>
              <p>
                {tab === "archivadas"
                  ? "Cuando liquides en $0.00 una cuenta temporal y la cierres, aparecerá aquí con sus fechas, notas y movimientos."
                  : "Crea una cuenta temporal para compromisos de pago o saldos pasajeros (como compras o préstamos de familia)."}
              </p>
            </EstadoVacio>
          ) : (
            listaFiltrada.map((cuenta) => {
              const clasificacion = obtenerClasificacionCuenta(cuenta);
              const saldoTotal = obtenerSaldoTotalCuenta(cuenta);
              const dias = calcularDiasVigenciaCuenta(cuenta);
              const esArchivada = tab === "archivadas";
              const estadoFecha = !esArchivada ? estadoFechaTemporal(cuenta) : null;
              const estadoCierre = !esArchivada ? puedeCerrarCuentaTemporal(cuenta) : null;
              const movs = movsPorCuenta[cuenta.id];
              const abiertaMovs = Boolean(expandidaMovs[cuenta.id]);
              const abiertaNotas = Boolean(expandidaNotas[cuenta.id]);
              const tieneNotas = Boolean(cuenta?.beneficiosMarkdown?.trim());

              const entradas = (movs || []).reduce((acc, m) => {
                if (m.cuentaDestino === cuenta.id) return acc + Math.abs(Number(m.monto || 0));
                if (m.cuentaAsociada === cuenta.id && Number(m.monto) > 0) return acc + Number(m.monto);
                return acc;
              }, 0);
              const salidas = (movs || []).reduce((acc, m) => {
                if (m.cuentaAsociada === cuenta.id && Number(m.monto) < 0) return acc + Math.abs(Number(m.monto));
                return acc;
              }, 0);

              return (
                <TarjetaCuentaHistorico
                  key={cuenta.id}
                  $color={clasificacion.color || "#f59e0b"}
                >
                  <CabeceraItem>
                    <TituloBloque>
                      <h3>{cuenta.nombre || "Sin nombre"}</h3>
                      <Pills>
                        <Pill>
                          {adaptadorTxtLabel(tipoDeCuentaInput, cuenta.tipoDeCuenta) || "Cuenta"}
                        </Pill>
                        {clasificacion.value && (
                          <Pill $bg="#f8f6fc" $color="#34274f" $punto={clasificacion.color}>
                            <span className="dot" aria-hidden="true" />
                            {clasificacion.label}
                          </Pill>
                        )}
                        {esArchivada ? (
                          <Pill $bg="#ecfdf5" $color="#166534">Cerrada</Pill>
                        ) : (
                          <Pill
                            $bg={estadoFecha?.tono === "vencida" ? "#fee2e2" : "#fef3c7"}
                            $color={estadoFecha?.tono === "vencida" ? "#b91c1c" : "#92400e"}
                          >
                            <FaHourglassHalf aria-hidden="true" />
                            {estadoFecha?.texto || "Temporal"}
                          </Pill>
                        )}
                      </Pills>
                    </TituloBloque>

                    <SaldoActual $negativo={saldoTotal < 0} $cero={saldoTotal === 0}>
                      <small>{esArchivada ? "Saldo al cerrar" : "Saldo actual"}</small>
                      <strong>{formatoMoneda(saldoTotal)}</strong>
                    </SaldoActual>
                  </CabeceraItem>

                  <MetaFechas>
                    <span>
                      <FaCalendarAlt aria-hidden="true" />
                      Creada: {formatearFechaSegura(cuenta.fechaDeCreacion)}
                    </span>
                    {esArchivada && (
                      <span>
                        <FaArchive aria-hidden="true" />
                        Cerrada: {formatearFechaSegura(cuenta.fechaCierre || cuenta.fechaDeModificacion)}
                      </span>
                    )}
                    {!esArchivada && cuenta.fechaEstimadaCierre && (
                      <span>
                        <FaCalendarAlt aria-hidden="true" />
                        Estimada: {fechaCortaLegible(cuenta.fechaEstimadaCierre)}
                      </span>
                    )}
                    {dias && (
                      <span>
                        Vigencia: {dias === 1 ? "1 día" : `${dias} días`}
                      </span>
                    )}
                  </MetaFechas>

                  {cuenta.motivoTemporal && (
                    <TextoNota>
                      <strong>Motivo:</strong> {cuenta.motivoTemporal}
                    </TextoNota>
                  )}

                  {esArchivada && cuenta.notaCierre && (
                    <TextoNota>
                      <strong>Nota de cierre:</strong> {cuenta.notaCierre}
                    </TextoNota>
                  )}

                  <PieAcciones>
                    <GrupoBotones>
                      <BtnAccion
                        type="button"
                        $variante="morado"
                        onClick={() => toggleMovimientos(cuenta)}
                      >
                        <FaListUl aria-hidden="true" />
                        {abiertaMovs ? "Ocultar movimientos" : "Ver movimientos"}
                        {abiertaMovs ? <FaChevronUp size={9} /> : <FaChevronDown size={9} />}
                      </BtnAccion>

                      {tieneNotas && (
                        <BtnAccion
                          type="button"
                          onClick={() => setExpandidaNotas((prev) => ({
                            ...prev,
                            [cuenta.id]: !prev[cuenta.id],
                          }))}
                        >
                          {abiertaNotas ? "Ocultar notas" : "Ver notas"}
                        </BtnAccion>
                      )}
                    </GrupoBotones>

                    <GrupoBotones>
                      {esArchivada ? (
                        <BtnAccion type="button" onClick={() => handleReabrir(cuenta)}>
                          <FaUndo aria-hidden="true" /> Reabrir cuenta
                        </BtnAccion>
                      ) : estadoCierre?.puede ? (
                        <BtnAccion
                          type="button"
                          $variante="verde"
                          onClick={() => handleCerrarActiva(cuenta)}
                        >
                          <FaArchive aria-hidden="true" /> Cerrar y archivar
                        </BtnAccion>
                      ) : (
                        <>
                          <BtnAccion type="button" onClick={() => handleMoverSaldo(cuenta)}>
                            <FaExchangeAlt aria-hidden="true" /> Mover saldo
                          </BtnAccion>
                          <BtnAccion type="button" onClick={() => handleRegistrarMovimiento(cuenta)}>
                            <FaPlus aria-hidden="true" /> Movimiento
                          </BtnAccion>
                        </>
                      )}
                    </GrupoBotones>
                  </PieAcciones>

                  {abiertaNotas && tieneNotas && (
                    <PanelMovimientos>
                      {renderizarMarkdownConListas(cuenta.beneficiosMarkdown, {
                        fontSize: "11.5px",
                        color: "#4a3c60",
                        colorFuerte: "#241838",
                        colorEm: "#705096",
                      })}
                    </PanelMovimientos>
                  )}

                  {abiertaMovs && (
                    <PanelMovimientos>
                      {cargandoMovs[cuenta.id] ? (
                        <span style={{ fontSize: "12px", color: "#675d7d" }}>
                          Consultando movimientos…
                        </span>
                      ) : (movs || []).length === 0 ? (
                        <span style={{ fontSize: "12px", color: "#675d7d" }}>
                          No se encontraron movimientos registrados para esta cuenta.
                        </span>
                      ) : (
                        <>
                          <ResumenMovs>
                            <span>
                              {movs.length === 1 ? "1 movimiento" : `${movs.length} movimientos`}
                            </span>
                            <span className="entradas">Entradas: {formatoMoneda(entradas)}</span>
                            <span className="salidas">Salidas: {formatoMoneda(salidas)}</span>
                          </ResumenMovs>
                          <ListaMovs>
                            {movs.map((mov, idx) => {
                              const esEntradaPorDestino = mov.cuentaDestino === cuenta.id;
                              const montoRelativo = esEntradaPorDestino
                                ? Math.abs(Number(mov.monto || 0))
                                : Number(mov.monto || 0);
                              const categoriaTxt = adaptadorTxtLabel(categoriasEsqueleto, mov.categoria)
                                || mov.categoria
                                || "Movimiento";
                              return (
                                <li key={mov.movId || `${cuenta.id}-mov-${idx}`}>
                                  <b title={mov.nota || categoriaTxt}>
                                    {mov.nota || categoriaTxt}
                                  </b>
                                  <strong
                                    style={{
                                      color: montoRelativo >= 0 ? "#059669" : "#211b38",
                                    }}
                                  >
                                    {montoRelativo >= 0 ? "+" : ""}
                                    {formatoMoneda(montoRelativo)}
                                  </strong>
                                  <small>
                                    {formatearFechaSegura(mov.fechaMovimiento)} · {categoriaTxt}
                                    {mov.cuentaDestinoNombre
                                      ? ` · ${mov.nombreCuenta} → ${mov.cuentaDestinoNombre}`
                                      : ""}
                                  </small>
                                </li>
                              );
                            })}
                          </ListaMovs>
                        </>
                      )}
                    </PanelMovimientos>
                  )}
                </TarjetaCuentaHistorico>
              );
            })
          )}
        </Lista>
      </Contenido>
    </ModalGenerico>
  );
};
