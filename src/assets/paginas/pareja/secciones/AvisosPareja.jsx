import { FaCopy } from "react-icons/fa";
import { useFormatoMoneda } from "../../../funciones/utils/moneda";
import { redondearCentavos } from "../../../funciones/parejaCalculos";
import { Aviso, BtnPrimario, BtnSecundario, CodigoChip, ListaAvisos } from "../estilos";

const primerNombre = (nombre = "") => nombre.split(" ")[0] || "Integrante";

const describirDeuda = ({ deUid, deNombre, paraUid, paraNombre }, monto, miUid) => {
  if (paraUid === miUid) return `${primerNombre(deNombre)} te debe ${monto}`;
  if (deUid === miUid) return `Le debes ${monto} a ${primerNombre(paraNombre)}`;
  return `${primerNombre(deNombre)} le debe ${monto} a ${primerNombre(paraNombre)}`;
};

export const AvisosPareja = ({
  pareja,
  conciliacion,
  cortesPendientes,
  miUid,
  conSaldos,
  onCopiarCodigo,
  onDevengar,
  reembolsoPorReasignar,
  onReembolsar,
  onReasignar,
  onSaldar,
  onAportar,
}) => {
  const formatoMoneda = useFormatoMoneda();
  const { fondo, reembolsosPendientesFondo, reposicionesFondo, transferenciaDirecta } = conciliacion;
  const [corte] = cortesPendientes;
  const avisos = [];

  if (conSaldos && transferenciaDirecta) {
    avisos.push({
      id: "deuda",
      titulo: describirDeuda(transferenciaDirecta, formatoMoneda(transferenciaDirecta.monto), miUid),
      accion: <BtnPrimario type="button" onClick={onSaldar}>Saldar</BtnPrimario>,
    });
  }

  if (conSaldos && reembolsoPorReasignar) {
    const { deUid, paraUid, monto } = reembolsoPorReasignar;
    const nombreDe = (uid) => primerNombre(conciliacion.resumenPorMiembro[uid]?.nombre);
    avisos.push({
      id: "reasignar",
      titulo: `${deUid === miUid ? "Retiraste" : `${nombreDe(deUid)} retiró`} ${formatoMoneda(monto)} de más. ¿${paraUid === miUid ? "Era tu reembolso" : `Era el reembolso de ${nombreDe(paraUid)}`}?`,
      accion: <BtnPrimario type="button" onClick={onReasignar}>{paraUid === miUid ? "Sí, era mío" : `Sí, de ${nombreDe(paraUid)}`}</BtnPrimario>,
    });
  }

  if (conSaldos && reembolsosPendientesFondo.length > 0 && fondo.totalPorReembolsar - (reembolsoPorReasignar?.monto || 0) > 0.009) {
    const faltante = redondearCentavos(fondo.totalPorReembolsar - fondo.saldoTotal);
    avisos.push({
      id: "reembolso",
      titulo: `Por retirar del fondo: ${reembolsosPendientesFondo
        .map((item) => `${primerNombre(item.nombre)} ${formatoMoneda(item.monto)}`)
        .join(", ")}`,
      detalle: fondo.alcanzaParaReembolsos
        ? "Gastos que pagaron con su tarjeta"
        : `Faltan ${formatoMoneda(faltante)} en el fondo`,
      accion: <BtnPrimario type="button" onClick={onReembolsar}>Retirar</BtnPrimario>,
    });
  }

  if (conSaldos) {
    reposicionesFondo.forEach((item) => avisos.push({
      id: `reposicion-${item.uid}`,
      titulo: `${item.uid === miUid ? "Te falta" : `A ${primerNombre(item.nombre)} le falta`} reponer ${formatoMoneda(item.monto)} al fondo`,
      accion: <BtnSecundario type="button" onClick={() => onAportar(item.uid)}>Subir dinero</BtnSecundario>,
    }));
  }

  if (corte) {
    avisos.push({
      id: "corte",
      titulo: `Tu parte de ${corte.etiqueta}: ${formatoMoneda(corte.totalPorMiembro?.[miUid] || 0)}`,
      detalle: cortesPendientes.length > 1
        ? `${cortesPendientes.length} cortes por pasar a tus cuentas`
        : "Falta pasarla a tu tarjeta o cuenta",
      accion: <BtnSecundario type="button" onClick={() => onDevengar(corte)}>Devengar</BtnSecundario>,
    });
  }

  if ((pareja.miembros?.length || 0) < 2) {
    avisos.push({
      id: "enlace",
      titulo: "Falta enlazar a tu pareja",
      detalle: pareja.invitadoNombre
        ? `Invitación enviada a ${pareja.invitadoNombre}. También sirve este código`
        : "Compártele este código",
      accion: (
        <CodigoChip type="button" onClick={onCopiarCodigo} title="Copiar código">
          {pareja.codigoInvitacion} <FaCopy size={13} aria-hidden="true" />
        </CodigoChip>
      ),
    });
  }

  if (!avisos.length) return null;

  return (
    <ListaAvisos aria-label="Pendientes">
      {avisos.map(({ id, titulo, detalle, accion }) => (
        <Aviso key={id}>
          <div>
            <strong>{titulo}</strong>
            {detalle && <small>{detalle}</small>}
          </div>
          {accion}
        </Aviso>
      ))}
    </ListaAvisos>
  );
};
