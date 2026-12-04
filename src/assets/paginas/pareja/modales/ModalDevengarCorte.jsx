import { useEffect, useMemo, useState } from "react";
import { FaCheckCircle, FaCreditCard } from "react-icons/fa";
import Swal from "sweetalert2";
import {
  ModalGenerico,
  ModalEncabezado,
  ContenedorFormularioGenerico,
  RejillaCamposModal,
  CampoModalCompleto,
} from "../../../componentes/Modales/ModalGenerico";
import { SelectorCuentaDesplegable } from "../../../componentes/cuentas/SelectorCuentaDesplegable";
import { BadgeCategoria, CONFIG_CATEGORIAS } from "../../../funciones/utils/coloresCategorias";
import { fechaLocalISO } from "../../../funciones/utils/fechas";
import { useFormatoMoneda } from "../../../funciones/utils/moneda";
import { construirMovimientosDevengo } from "../../../funciones/parejaCalculos";
import { devengarCorteEnCuentaPersonal } from "../../../funciones/devengarPareja";
import {
  BtnPrimario,
  BtnSecundario,
  CajaResumenModal,
  CampoGrupo,
  CheckboxFila,
  FilaMetrica,
  InputCampo,
  SelectCampo,
} from "../estilos";

const etiquetasCategoriasMap = Object.fromEntries(
  Object.entries(CONFIG_CATEGORIAS).map(([clave, cfg]) => [clave, cfg.label]),
);

export const ModalDevengarCorte = ({
  isOpen,
  onClose,
  parejaId,
  corte,
  miUid,
  cuentasUsuario = [],
  cuentaPreferidaId = "",
}) => {
  const formatoMoneda = useFormatoMoneda();
  const [cuentaSeleccionada, setCuentaSeleccionada] = useState(null);
  const [modoAgrupacion, setModoAgrupacion] = useState("categoria");
  const [afectarSaldo, setAfectarSaldo] = useState(true);
  const [fechaISO, setFechaISO] = useState(fechaLocalISO());
  const [procesando, setProcesando] = useState(false);

  const yaRegistradoEnZaldo = Number(corte?.yaRegistradoPersonalPorMiembro?.[miUid] || 0);
  const totalADevengar = Number(corte?.totalPorMiembro?.[miUid] || 0);

  useEffect(() => {
    if (!isOpen) return;
    const preferida = cuentasUsuario.find((c) => c.id === cuentaPreferidaId)
      || cuentasUsuario.find((c) => c.preferida)
      || cuentasUsuario[0]
      || null;
    setCuentaSeleccionada(preferida);
    setModoAgrupacion("categoria");
    // Si ya registraste pagos personales directos en Zaldo por al menos tu parte,
    // no descontamos saldo otra vez por defecto para evitar cobros dobles.
    setAfectarSaldo(yaRegistradoEnZaldo < totalADevengar || yaRegistradoEnZaldo === 0);
    setFechaISO(fechaLocalISO());
  }, [isOpen, cuentasUsuario, cuentaPreferidaId, yaRegistradoEnZaldo, totalADevengar]);

  const movimientosPreview = useMemo(() => (
    construirMovimientosDevengo({
      corte,
      uid: miUid,
      modoAgrupacion,
      fechaISO,
      etiquetasCategorias: etiquetasCategoriasMap,
    })
  ), [corte, miUid, modoAgrupacion, fechaISO]);

  const handleConfirmar = async (e) => {
    e.preventDefault();
    if (!cuentaSeleccionada?.id) {
      Swal.fire({
        icon: "warning",
        title: "Elige una tarjeta o cuenta",
        text: "Selecciona en qué cuenta tuya de Zaldo se registrarán tus gastos del corte.",
      });
      return;
    }

    setProcesando(true);
    try {
      await devengarCorteEnCuentaPersonal({
        parejaId,
        corte,
        uid: miUid,
        cuenta: cuentaSeleccionada,
        modoAgrupacion,
        afectarSaldo,
        fechaISO,
        recordarCuenta: true,
      });
      Swal.fire({
        icon: "success",
        title: "¡Corte devengado!",
        text: `Se registraron ${movimientosPreview.length} movimientos por ${formatoMoneda(totalADevengar)} en ${cuentaSeleccionada.nombre}.`,
        timer: 2600,
        showConfirmButton: false,
      });
      onClose?.();
    } catch (error) {
      console.error("Error al devengar corte:", error);
      Swal.fire({
        icon: "error",
        title: "No se pudo devengar",
        text: error?.message || "Ocurrió un error al registrar los gastos en tu tarjeta.",
      });
    } finally {
      setProcesando(false);
    }
  };

  return (
    <ModalGenerico isOpen={isOpen} onClose={onClose}>
      <form onSubmit={handleConfirmar}>
        <ContenedorFormularioGenerico>
          <ModalEncabezado
            icon={<FaCreditCard />}
            title={`Devengar corte · ${corte?.etiqueta || ""}`}
            description="Aplica tu parte proporcional de los gastos compartidos en tu tarjeta o cuenta de Zaldo."
            tone="primary"
          />

          <SelectorCuentaDesplegable
            etiqueta="Tarjeta o cuenta personal donde se cargarán tus gastos"
            cuentas={cuentasUsuario}
            cuentaSeleccionada={cuentaSeleccionada}
            onSeleccionar={setCuentaSeleccionada}
            variante="tarjeta"
            placeholder="Elige tu tarjeta o cuenta"
          />

          <RejillaCamposModal>
            <CampoGrupo>
              <span>Cómo crear tus movimientos</span>
              <SelectCampo value={modoAgrupacion} onChange={(e) => setModoAgrupacion(e.target.value)}>
                <option value="categoria">Agrupado por categoría (Recomendado)</option>
                <option value="detallado">Gasto por gasto (detallado)</option>
              </SelectCampo>
            </CampoGrupo>

            <CampoGrupo>
              <span>Fecha de devengo</span>
              <InputCampo
                type="date"
                value={fechaISO}
                onChange={(e) => setFechaISO(e.target.value)}
                required
              />
            </CampoGrupo>

            <CampoModalCompleto>
              <CheckboxFila>
                <input
                  type="checkbox"
                  checked={afectarSaldo}
                  onChange={(e) => setAfectarSaldo(e.target.checked)}
                />
                <span>
                  <strong>Descontar del saldo de la tarjeta/cuenta seleccionada</strong>
                  <br />
                  {yaRegistradoEnZaldo > 0
                    ? `Ya registraste ${formatoMoneda(yaRegistradoEnZaldo)} directo desde tus cuentas en Zaldo durante este corte; déjalo desmarcado si no quieres volver a descontar saldo.`
                    : "Desmárcalo si ya descontaste tu aporte al depositarlo al fondo y solo quieres que aparezcan tus gastos por categoría en tus reportes."}
                </span>
              </CheckboxFila>
            </CampoModalCompleto>
          </RejillaCamposModal>

          <CajaResumenModal>
            <FilaMetrica>
              <span><strong>Movimientos que se crearán en tu Zaldo ({movimientosPreview.length})</strong></span>
              <strong>{formatoMoneda(totalADevengar)}</strong>
            </FilaMetrica>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px", maxHeight: "180px", overflowY: "auto", marginTop: "4px" }}>
              {movimientosPreview.map((mov, idx) => (
                <FilaMetrica key={`${mov.categoria}-${idx}`}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", minWidth: 0 }}>
                    <BadgeCategoria categoria={mov.categoria} size="sm" />
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {mov.nota}
                    </span>
                  </span>
                  <strong>-{formatoMoneda(mov.monto)}</strong>
                </FilaMetrica>
              ))}
            </div>
          </CajaResumenModal>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "4px" }}>
            <BtnSecundario type="button" onClick={onClose} disabled={procesando}>
              Cancelar
            </BtnSecundario>
            <BtnPrimario
              type="submit"
              $tono="verde"
              disabled={procesando || movimientosPreview.length === 0 || !cuentaSeleccionada}
            >
              <FaCheckCircle /> {procesando ? "Devengando..." : `Devengar ${formatoMoneda(totalADevengar)}`}
            </BtnPrimario>
          </div>
        </ContenedorFormularioGenerico>
      </form>
    </ModalGenerico>
  );
};
