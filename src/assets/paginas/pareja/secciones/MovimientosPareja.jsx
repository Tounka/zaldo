import { useMemo, useState } from "react";
import { FaCalendarCheck, FaPlus } from "react-icons/fa";
import { TIPOS_MOVIMIENTO_PAREJA } from "../../../funciones/parejaCalculos";
import { RenglonPareja } from "../RenglonPareja";
import {
  AccionesPanel,
  BtnPrimario,
  BtnSecundario,
  EstadoVacio,
  ListaRenglones,
  PanelHeader,
  SelectCampo,
  TarjetaPanel,
} from "../estilos";

export const MovimientosPareja = ({
  movimientos,
  miembros,
  nombresPorUid,
  miUid,
  gastosPorCortar,
  procesandoCorte,
  onHacerCorte,
  onNuevoGasto,
  onNuevoAporte,
  onEditar,
  onEliminar,
}) => {
  const [filtro, setFiltro] = useState("todos");
  const visibles = useMemo(
    () => (filtro === "todos" ? movimientos : movimientos.filter((m) => m.tipo === filtro)),
    [movimientos, filtro],
  );

  return (
    <TarjetaPanel>
      <PanelHeader>
        <h2>Movimientos</h2>
        <AccionesPanel>
          <SelectCampo
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            style={{ width: "auto", minWidth: "160px", fontSize: "13px" }}
            aria-label="Filtrar movimientos"
          >
            <option value="todos">Todos</option>
            <option value={TIPOS_MOVIMIENTO_PAREJA.GASTO}>Gastos</option>
            <option value={TIPOS_MOVIMIENTO_PAREJA.APORTE}>Aportes</option>
            <option value={TIPOS_MOVIMIENTO_PAREJA.REEMBOLSO}>Reembolsos</option>
            <option value={TIPOS_MOVIMIENTO_PAREJA.RETIRO}>Retiros</option>
            <option value={TIPOS_MOVIMIENTO_PAREJA.AJUSTE}>Ajustes de saldo</option>
            <option value={TIPOS_MOVIMIENTO_PAREJA.TRASPASO}>Traspasos</option>
            <option value={TIPOS_MOVIMIENTO_PAREJA.LIQUIDACION}>Liquidaciones</option>
          </SelectCampo>
          {gastosPorCortar > 0 && (
            <BtnSecundario type="button" onClick={onHacerCorte} disabled={procesandoCorte}>
              <FaCalendarCheck aria-hidden="true" /> Hacer corte ({gastosPorCortar})
            </BtnSecundario>
          )}
        </AccionesPanel>
      </PanelHeader>

      {visibles.length > 0 ? (
        <ListaRenglones>
          {visibles.map((mov) => (
            <RenglonPareja
              key={mov.id}
              mov={mov}
              miembros={miembros}
              nombresPorUid={nombresPorUid}
              miUid={miUid}
              onEditar={onEditar}
              onEliminar={onEliminar}
            />
          ))}
        </ListaRenglones>
      ) : movimientos.length > 0 ? (
        <EstadoVacio>
          <span>No hay movimientos de este tipo en el mes.</span>
          <BtnSecundario type="button" onClick={() => setFiltro("todos")}>Ver todos</BtnSecundario>
        </EstadoVacio>
      ) : (
        <EstadoVacio>
          <span>Nada registrado este mes.</span>
          <AccionesPanel>
            <BtnPrimario type="button" onClick={onNuevoGasto}>
              <FaPlus aria-hidden="true" /> Gasto
            </BtnPrimario>
            <BtnSecundario type="button" onClick={onNuevoAporte}>Subir dinero</BtnSecundario>
          </AccionesPanel>
        </EstadoVacio>
      )}
    </TarjetaPanel>
  );
};
