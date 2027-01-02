import {
  FaArrowDown,
  FaArrowUp,
  FaEdit,
  FaExchangeAlt,
  FaHandHoldingUsd,
  FaSlidersH,
  FaTrash,
} from "react-icons/fa";
import { obtenerImagenCategoriaCompra } from "../../funciones/categoriasCompra";
import { obtenerEstiloCategoria } from "../../funciones/utils/coloresCategorias";
import { fechaCortaLegible } from "../../funciones/utils/fechas";
import { useFormatoMoneda } from "../../funciones/utils/moneda";
import {
  ORIGENES_PAGO_PAREJA,
  REGLAS_REPARTO,
  TIPOS_MOVIMIENTO_PAREJA as TIPOS,
  obtenerRepartoEfectivo,
} from "../../funciones/parejaCalculos";
import {
  BtnMini,
  GrupoAccionesMini,
  IconoMovimiento,
  InfoMovimiento,
  MetaMovimiento,
  RenglonMovimiento,
} from "./estilos";

const VERDE = "var(--colorVerde)";
const ROJO = "var(--colorRojo)";
const MORADO = "var(--colorMorado)";

const ETIQUETAS_REPARTO = {
  [REGLAS_REPARTO.EQUITATIVO]: "50/50",
  [REGLAS_REPARTO.PROPORCIONAL]: "Proporcional",
  [REGLAS_REPARTO.PORCENTAJE]: "% manual",
  [REGLAS_REPARTO.MONTO]: "Monto exacto",
};

const describirPago = (mov, nombre) => {
  if (mov.origenPago !== ORIGENES_PAGO_PAREJA.PERSONAL) {
    return mov.cuentaParejaNombre ? `Pagado con ${mov.cuentaParejaNombre}` : "Pagado del fondo";
  }
  const cuenta = mov.cuentaPersonalNombre || (mov.sinCuenta ? "sin cuenta" : "personal");
  return `Pagó ${nombre(mov.pagadoPorUid)} (${cuenta})`;
};

const describirMovimiento = (mov, { nombre, formato, miembros, miUid }) => {
  const monto = formato(mov.monto);
  const desde = mov.cuentaOrigenNombre && `Desde ${mov.cuentaOrigenNombre}`;

  switch (mov.tipo) {
    case TIPOS.AJUSTE: {
      const diferencia = Number(mov.diferencia || 0);
      return {
        icono: <FaSlidersH />,
        titulo: "Ajuste de saldo",
        detalles: [mov.cuentaParejaNombre, `${formato(mov.saldoAnterior || 0)} → ${formato(mov.saldoNuevo || 0)}`, mov.nota],
        monto: `${diferencia >= 0 ? "+" : ""}${formato(diferencia)}`,
        color: diferencia >= 0 ? VERDE : ROJO,
        borrar: "Eliminar ajuste (revierte saldo)",
      };
    }
    case TIPOS.TRASPASO:
      return {
        icono: <FaExchangeAlt />,
        titulo: `${mov.cuentaOrigenParejaNombre || "Origen"} → ${mov.cuentaDestinoParejaNombre || "Destino"}`,
        detalles: ["Traspaso", mov.nota],
        monto,
        color: MORADO,
        borrar: "Eliminar traspaso (revierte saldos)",
      };
    case TIPOS.APORTE:
      return {
        icono: <FaArrowUp />,
        titulo: `Aporte de ${nombre(mov.miembroUid)}`,
        detalles: [mov.cuentaParejaNombre && `A ${mov.cuentaParejaNombre}`, desde, mov.nota],
        monto: `+${monto}`,
        color: VERDE,
        editar: "Editar aporte",
        borrar: "Eliminar aporte",
      };
    case TIPOS.REEMBOLSO:
      return {
        icono: <FaHandHoldingUsd />,
        titulo: `Reembolso a ${nombre(mov.miembroUid)}`,
        detalles: [
          mov.cuentaParejaNombre && `De ${mov.cuentaParejaNombre}`,
          mov.recibidoPorUid && mov.recibidoPorUid !== mov.miembroUid && `Lo recibió ${nombre(mov.recibidoPorUid)}`,
          mov.cuentaDestinoNombre && `Abonado a ${mov.cuentaDestinoNombre}`,
          mov.nota,
        ],
        monto: `-${monto}`,
        color: MORADO,
        editar: "Editar reembolso",
        borrar: "Eliminar reembolso",
      };
    case TIPOS.RETIRO:
      return {
        icono: <FaArrowDown />,
        titulo: `Retiro de ${nombre(mov.miembroUid)}`,
        detalles: [mov.cuentaParejaNombre && `De ${mov.cuentaParejaNombre}`, mov.recibidoPorUid && mov.recibidoPorUid !== mov.miembroUid && `Lo recibió ${nombre(mov.recibidoPorUid)}`, mov.cuentaDestinoNombre && `Abonado a ${mov.cuentaDestinoNombre}`, mov.nota],
        monto: `-${monto}`,
        color: ROJO,
        editar: "Editar retiro",
        borrar: "Eliminar retiro",
      };
    case TIPOS.LIQUIDACION:
      return {
        icono: <FaExchangeAlt />,
        titulo: `${nombre(mov.deUid)} le pagó a ${nombre(mov.paraUid)}`,
        detalles: ["Liquidación", desde, mov.nota],
        monto,
        color: MORADO,
        editar: "Editar liquidación",
        borrar: "Eliminar liquidación",
      };
    default: {
      const categoria = obtenerEstiloCategoria(mov.categoria).label;
      const reparto = miembros.length ? obtenerRepartoEfectivo(mov, miembros) : null;
      return {
        icono: <img src={obtenerImagenCategoriaCompra(mov.categoria)} alt="" />,
        titulo: mov.nota || categoria,
        detalles: [
          mov.nota && categoria,
          describirPago(mov, nombre),
          reparto && `${ETIQUETAS_REPARTO[mov.tipoReparto] || "50/50"}: ${miembros
            .map((m) => `${m.nombre.split(" ")[0]} ${formato(reparto[m.uid] || 0)}`)
            .join(", ")}`,
          mov.corteId && "En corte",
          mov.yaRegistradoEnZaldoPorUid?.[miUid] && "En tu Zaldo",
        ],
        monto: `-${monto}`,
        color: ROJO,
        editar: !mov.corteId && "Editar gasto",
        borrar: !mov.corteId && "Eliminar gasto",
      };
    }
  }
};

export const RenglonPareja = ({ mov, nombresPorUid = {}, miembros = [], miUid, onEditar, onEliminar }) => {
  const formato = useFormatoMoneda();
  const nombre = (uid) => nombresPorUid[uid]?.split(" ")[0] || "Integrante";
  const { icono, titulo, detalles, monto, color, editar, borrar } = describirMovimiento(mov, {
    nombre, formato, miembros, miUid,
  });
  const conEditar = Boolean(onEditar && editar);
  const conBorrar = Boolean(onEliminar && borrar);

  return (
    <RenglonMovimiento>
      <IconoMovimiento aria-hidden="true">{icono}</IconoMovimiento>
      <InfoMovimiento>
        <b>{titulo}</b>
        <MetaMovimiento>
          {[fechaCortaLegible(mov.fechaISO), ...detalles].filter(Boolean).join(" · ")}
        </MetaMovimiento>
      </InfoMovimiento>
      <strong style={{ color }}>{monto}</strong>
      {(conEditar || conBorrar) && (
        <GrupoAccionesMini>
          {conEditar && (
            <BtnMini type="button" title={editar} aria-label={editar} onClick={() => onEditar(mov)}>
              <FaEdit />
            </BtnMini>
          )}
          {conBorrar && (
            <BtnMini type="button" $danger title={borrar} aria-label={borrar} onClick={() => onEliminar(mov)}>
              <FaTrash />
            </BtnMini>
          )}
        </GrupoAccionesMini>
      )}
    </RenglonMovimiento>
  );
};
