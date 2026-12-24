import { useEffect, useMemo } from "react";
import styled from "styled-components";
import { FaArrowRight } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { useAppStore } from "../../../stores/useAppStore";
import { MarcoMadriguera } from "../../../componentes/topo/Madriguera";
import { obtenerMovimientosPorAnioMes } from "../../../funciones/firebase/movimientos";
import { obtenerTodosPrestamos } from "../../../funciones/firebase/prestamos";
import { calcularSaldoPrestamo, construirRecordatoriosCobro } from "../../../funciones/prestamosPresentacion";
import { useFormatoMoneda } from "../../../funciones/utils/moneda";
import { describirDias, fechaCortaLegible, fechaLocalISO } from "../../../funciones/utils/fechas";
import { obtenerSaldoTotalCuenta } from "../../../funciones/utils/cuentas";
import { obtenerProximoPagoTarjeta } from "../../../funciones/utils/tarjetasCredito";

const Columna = styled.aside`
  position: sticky;
  top: 20px;
  align-self: start;
  min-width: 0;
  max-height: calc(100dvh - 40px);
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  padding-right: 2px;
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const Par = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
`;

const Cuadro = styled.button`
  min-width: 0;
  min-height: 118px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 13px 14px;
  border: 1px solid rgba(83, 59, 143, .16);
  border-radius: 16px;
  background: #fff;
  color: #211b38;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color .15s ease;

  span { font-size: 13px; font-weight: 700; }
  strong {
    margin-top: auto;
    color: ${({ $mal }) => ($mal ? "var(--colorRojo)" : "var(--colorVerde)")};
    font-size: 17px;
    font-weight: 800;
    line-height: 1.2;
    letter-spacing: -.02em;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
  small { color: #746a86; font-size: 12px; }

  &:hover { border-color: var(--colorMorado); }
  &:focus-visible { outline: 2px solid var(--colorMorado); outline-offset: 2px; }
`;

const Tarjeta = styled(MarcoMadriguera)`
  min-width: 0;
  padding: 6px 6px 8px;
  border: 1px solid rgba(83, 59, 143, .16);
  border-radius: 16px;
  background: #fff;
`;

const Cabecera = styled.button`
  width: 100%;
  min-height: 38px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 8px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--colorMorado);
  font: inherit;
  font-size: 15px;
  font-weight: 800;
  text-align: left;
  cursor: pointer;

  svg { font-size: 12px; transition: transform .15s ease; }
  &:hover svg { transform: translateX(3px); }
  &:focus-visible { outline: 2px solid var(--colorMorado); outline-offset: -2px; }
`;

const Lista = styled.ul`
  margin: 0;
  padding: 0 8px;
  list-style: none;

  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: baseline;
    gap: 0 10px;
    padding: 8px 0;
    border-top: 1px solid rgba(83, 59, 143, .1);
  }

  b {
    overflow: hidden;
    color: #211b38;
    font-size: 13.5px;
    font-weight: 700;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  strong { font-size: 13.5px; font-weight: 800; font-variant-numeric: tabular-nums; white-space: nowrap; }
  small { grid-column: 1 / -1; color: #746a86; font-size: 12px; }
  .vencido { color: var(--colorRojo); font-weight: 700; }
  .hoy { color: #92610a; font-weight: 700; }
`;

const Vacio = styled.p`
  margin: 0;
  padding: 8px;
  color: #746a86;
  font-size: 13px;
`;

const claveMesActual = () => fechaLocalISO().slice(0, 7).replace("-", "");
const segundos = (movimiento) => Number(movimiento?.fechaMovimiento?.seconds || 0);

/* Columna derecha de Inicio en escritorio: lo próximo y lo más reciente. */
export const PanelLateral = () => {
  const navigate = useNavigate();
  const formato = useFormatoMoneda();
  const usuario = useAppStore((state) => state.usuario);
  const cuentas = useAppStore((state) => state.cuentas);
  const movimientos = useAppStore((state) => state.movimientos);
  const setMovimientos = useAppStore((state) => state.setMovimientos);
  const prestamos = useAppStore((state) => state.prestamosPorUsuario[`${usuario?.uid}_false`]);
  const setPrestamosCache = useAppStore((state) => state.setPrestamosCache);

  const uid = usuario?.uid;
  const clave = claveMesActual();
  const delMes = movimientos?.[clave];

  // Las mismas cachés que usan Movimientos y Préstamos: si ya están, no se lee nada.
  useEffect(() => {
    if (!uid || delMes) return;
    obtenerMovimientosPorAnioMes(uid, clave).then((datos) => {
      setMovimientos((prev) => (prev?.[clave] ? prev : { ...prev, [clave]: datos?.movimientos || [] }));
    });
  }, [uid, clave, delMes, setMovimientos]);

  useEffect(() => {
    if (!uid || prestamos) return;
    obtenerTodosPrestamos(uid, false, usuario)
      .then((datos) => setPrestamosCache(uid, false, datos))
      .catch((error) => console.warn("No se pudieron leer los préstamos para Inicio:", error));
  }, [uid, usuario, prestamos, setPrestamosCache]);

  const pagos = useMemo(() => cuentas
    .map((cuenta) => ({ cuenta, pago: obtenerProximoPagoTarjeta(cuenta) }))
    .filter(({ pago }) => pago)
    .map(({ cuenta, pago }) => ({
      id: `pago-${cuenta.id}`, titulo: cuenta.nombre, accion: "Pagar tarjeta", monto: pago.saldo, dias: pago.dias, esPago: true,
    })), [cuentas]);

  const cobros = useMemo(() => construirRecordatoriosCobro(prestamos || []).map((rec) => ({
    id: `cobro-${rec.prestamo.id}`, titulo: rec.titulo, accion: "Cobrar", monto: rec.montoSugerido, dias: rec.dias,
  })), [prestamos]);

  const agenda = [...pagos, ...cobros].sort((a, b) => a.dias - b.dias).slice(0, 5);
  const recientes = [...(delMes || [])].sort((a, b) => segundos(b) - segundos(a)).slice(0, 5);
  const conDeuda = cuentas.filter((cuenta) => cuenta.tipoDeCuenta === "credito" && obtenerSaldoTotalCuenta(cuenta) < 0);
  const porPagar = conDeuda.reduce((total, cuenta) => total - obtenerSaldoTotalCuenta(cuenta), 0);
  const porCobrar = (prestamos || []).reduce((total, prestamo) => total + calcularSaldoPrestamo(prestamo).pendiente, 0);
  const activos = (prestamos || []).filter((prestamo) => calcularSaldoPrestamo(prestamo).pendiente > 0).length;

  return (
    <Columna aria-label="Próximos pagos y movimientos recientes">
      <Par>
        <Cuadro type="button" $mal={porPagar > 0} onClick={() => navigate("/cuentas")}>
          <span>Debes en tarjetas</span>
          <strong>{formato(porPagar)}</strong>
          <small>{conDeuda.length === 1 ? "1 tarjeta" : `${conDeuda.length} tarjetas`}</small>
        </Cuadro>
        <Cuadro type="button" onClick={() => navigate("/prestamos")}>
          <span>Te deben</span>
          <strong>{formato(porCobrar)}</strong>
          <small>{activos === 1 ? "1 préstamo" : `${activos} préstamos`}</small>
        </Cuadro>
      </Par>

      <Tarjeta>
        <Cabecera type="button" onClick={() => navigate(agenda[0]?.esPago ? "/cuentas" : "/prestamos")}>
          Lo que viene <FaArrowRight aria-hidden="true" />
        </Cabecera>
        {agenda.length ? (
          <Lista>
            {agenda.map(({ id, titulo, accion, monto, dias, esPago }) => {
              const { texto, tono } = describirDias(dias);
              return (
                <li key={id}>
                  <b title={titulo}>{titulo}</b>
                  <strong style={{ color: esPago ? "var(--colorRojo)" : "var(--colorVerde)" }}>{formato(monto)}</strong>
                  <small>{accion} · <span className={tono}>{texto.toLowerCase()}</span></small>
                </li>
              );
            })}
          </Lista>
        ) : <Vacio>Sin pagos ni cobros con fecha.</Vacio>}
      </Tarjeta>

      <Tarjeta>
        <Cabecera type="button" onClick={() => navigate("/movimientos")}>
          Últimos movimientos <FaArrowRight aria-hidden="true" />
        </Cabecera>
        {recientes.length ? (
          <Lista>
            {recientes.map((movimiento, indice) => (
              <li key={`${segundos(movimiento)}-${indice}`}>
                <b title={movimiento.nota || movimiento.nombreCuenta}>{movimiento.nota || movimiento.nombreCuenta || "Movimiento"}</b>
                <strong style={{ color: movimiento.cuentaDestino ? "var(--colorMorado)" : Number(movimiento.monto) < 0 ? "#211b38" : "var(--colorVerde)" }}>{formato(movimiento.cuentaDestino ? Math.abs(movimiento.monto) : movimiento.monto)}</strong>
                <small>{fechaCortaLegible(fechaLocalISO(new Date(segundos(movimiento) * 1000)))}{movimiento.nota && movimiento.nombreCuenta ? ` · ${movimiento.nombreCuenta}` : ""}</small>
              </li>
            ))}
          </Lista>
        ) : <Vacio>{delMes ? "Nada registrado este mes." : "Cargando…"}</Vacio>}
      </Tarjeta>
    </Columna>
  );
};
