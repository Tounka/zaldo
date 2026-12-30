import { obtenerEstiloCategoria } from "../../funciones/utils/coloresCategorias";
import { useFormatoMoneda } from "../../funciones/utils/moneda";
import { TablaSimple } from "./estilos";

export const TablaCategorias = ({ filas = [], miembros = [], conCantidad = false }) => {
  const formatoMoneda = useFormatoMoneda();

  return (
    <TablaSimple>
      <table>
        <thead>
          <tr>
            <th scope="col">Categoría</th>
            {miembros.map((m) => <th scope="col" key={m.uid}>{m.nombre.split(" ")[0]}</th>)}
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((fila) => (
            <tr key={fila.categoria}>
              <th scope="row">
                {obtenerEstiloCategoria(fila.categoria).label}
                {conCantidad && <small>{fila.cantidadGastos === 1 ? "1 gasto" : `${fila.cantidadGastos} gastos`}</small>}
              </th>
              {miembros.map((m) => <td key={m.uid}>{formatoMoneda(fila.porMiembro?.[m.uid] || 0)}</td>)}
              <td><strong>{formatoMoneda(fila.total)}</strong></td>
            </tr>
          ))}
        </tbody>
      </table>
    </TablaSimple>
  );
};
