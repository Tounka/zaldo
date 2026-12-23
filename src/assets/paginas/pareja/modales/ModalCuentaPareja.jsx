import { useEffect, useState } from "react";
import {
  FaCreditCard,
  FaMoneyBillWave,
  FaPen,
  FaPiggyBank,
  FaSave,
  FaUniversity,
  FaWallet,
} from "react-icons/fa";
import Swal from "sweetalert2";
import {
  ModalGenerico,
  ModalEncabezado,
  ContenedorFormularioGenerico,
  RejillaCamposModal,
  CampoModalCompleto,
} from "../../../componentes/Modales/ModalGenerico";
import {
  COLORES_CUENTA_PAREJA,
  TIPOS_CUENTA_PAREJA,
  redondearCentavos,
} from "../../../funciones/parejaCalculos";
import {
  crearCuentaPareja,
  editarCuentaPareja,
} from "../../../funciones/firebase/pareja";
import {
  BtnPrimario,
  BtnSecundario,
  CajaResumenModal,
  CampoGrupo,
  GrupoPillsPareja,
  InputCampo,
  InputConIconoPareja,
  MontoHeroPareja,
  PillOpcionPareja,
  SelectCampo,
} from "../estilos";

const TIPOS_OPCIONES = [
  { value: TIPOS_CUENTA_PAREJA.DEBITO, label: "Débito / Banco", icono: <FaUniversity /> },
  { value: TIPOS_CUENTA_PAREJA.EFECTIVO, label: "Efectivo", icono: <FaMoneyBillWave /> },
  { value: TIPOS_CUENTA_PAREJA.INVERSION, label: "Ahorro / Cajita", icono: <FaPiggyBank /> },
  { value: TIPOS_CUENTA_PAREJA.CREDITO, label: "Tarjeta Crédito", icono: <FaCreditCard /> },
];

export const ModalCuentaPareja = ({
  isOpen,
  onClose,
  parejaId,
  miembros = [],
  miUid = "",
  cuentaEditar = null,
}) => {
  const esEdicion = Boolean(cuentaEditar?.id);

  const [nombre, setNombre] = useState("");
  const [tipoDeCuenta, setTipoDeCuenta] = useState(TIPOS_CUENTA_PAREJA.DEBITO);
  const [institucion, setInstitucion] = useState("");
  const [responsableUid, setResponsableUid] = useState("");
  const [esLiquida, setEsLiquida] = useState(true);
  const [saldoInicial, setSaldoInicial] = useState("0");
  const [color, setColor] = useState(COLORES_CUENTA_PAREJA[0]);
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (cuentaEditar?.id) {
      setNombre(cuentaEditar.nombre || "");
      setTipoDeCuenta(cuentaEditar.tipoDeCuenta || TIPOS_CUENTA_PAREJA.DEBITO);
      setInstitucion(cuentaEditar.institucion || "");
      setResponsableUid(cuentaEditar.responsableUid || "");
      setEsLiquida(
        cuentaEditar.esLiquida !== undefined
          ? Boolean(cuentaEditar.esLiquida)
          : cuentaEditar.tipoDeCuenta !== TIPOS_CUENTA_PAREJA.INVERSION,
      );
      setSaldoInicial(String(Math.abs(Number(cuentaEditar.saldoALaFecha || 0))));
      setColor(cuentaEditar.color || COLORES_CUENTA_PAREJA[0]);
      setNota(cuentaEditar.nota || "");
      return;
    }

    setNombre("");
    setTipoDeCuenta(TIPOS_CUENTA_PAREJA.DEBITO);
    setInstitucion("");
    setResponsableUid("");
    setEsLiquida(true);
    setSaldoInicial("0");
    setColor(COLORES_CUENTA_PAREJA[0]);
    setNota("");
  }, [isOpen, cuentaEditar]);

  const handleCambiarTipo = (nuevoTipo) => {
    setTipoDeCuenta(nuevoTipo);
    if (nuevoTipo === TIPOS_CUENTA_PAREJA.CREDITO) {
      setEsLiquida(false);
    } else if (nuevoTipo === TIPOS_CUENTA_PAREJA.INVERSION) {
      setEsLiquida(false);
    } else {
      setEsLiquida(true);
    }
  };

  const handleGuardar = async (e) => {
    e.preventDefault();
    const nombreLimpio = nombre.trim();
    if (!nombreLimpio) {
      Swal.fire({ icon: "warning", title: "Falta el nombre", text: "Escribe un nombre para identificar esta cuenta." });
      return;
    }

    setGuardando(true);
    try {
      if (esEdicion) {
        await editarCuentaPareja(parejaId, cuentaEditar.id, {
          nombre: nombreLimpio,
          tipoDeCuenta,
          institucion: institucion.trim(),
          responsableUid,
          esLiquida: tipoDeCuenta === TIPOS_CUENTA_PAREJA.CREDITO ? false : esLiquida,
          color,
          nota: nota.trim(),
        });
      } else {
        await crearCuentaPareja(parejaId, {
          nombre: nombreLimpio,
          tipoDeCuenta,
          institucion: institucion.trim(),
          responsableUid,
          esLiquida: tipoDeCuenta === TIPOS_CUENTA_PAREJA.CREDITO ? false : esLiquida,
          saldoInicial: redondearCentavos(saldoInicial || 0),
          color,
          nota: nota.trim(),
          creadoPor: miUid,
        });
      }
      onClose?.();
    } catch (error) {
      console.error("Error al guardar cuenta compartida:", error);
      Swal.fire({
        icon: "error",
        title: "No se pudo guardar",
        text: error?.message || "Intenta de nuevo.",
      });
    } finally {
      setGuardando(false);
    }
  };

  const esCredito = tipoDeCuenta === TIPOS_CUENTA_PAREJA.CREDITO;

  return (
    <ModalGenerico isOpen={isOpen} onClose={onClose}>
      <form onSubmit={handleGuardar}>
        <ContenedorFormularioGenerico>
          <ModalEncabezado
            icon={<FaWallet />}
            title={esEdicion ? "Editar cuenta compartida" : "Nueva cuenta compartida"}
            description="Crea cuentas (débito, efectivo, cajita o tarjeta) para saber exactamente dónde está el dinero de la pareja."
          />

          <CampoGrupo as="div">
            <span>Tipo de cuenta</span>
            <GrupoPillsPareja $cols={2}>
              {TIPOS_OPCIONES.map((op) => (
                <PillOpcionPareja
                  key={op.value}
                  type="button"
                  $activo={tipoDeCuenta === op.value}
                  onClick={() => handleCambiarTipo(op.value)}
                >
                  {op.icono} {op.label}
                </PillOpcionPareja>
              ))}
            </GrupoPillsPareja>
          </CampoGrupo>

          <RejillaCamposModal>
            <CampoGrupo>
              <span>Nombre de la cuenta</span>
              <InputCampo
                type="text"
                placeholder={esCredito ? "Ej. Nu Crédito Pareja" : "Ej. BBVA Pareja, Sobre Casa, Cajita Nu"}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                maxLength={60}
                required
                autoFocus
              />
            </CampoGrupo>

            <CampoGrupo>
              <span>Banco / Ubicación (opcional)</span>
              <InputCampo
                type="text"
                placeholder="Ej. BBVA, Nu, Efectivo en casa..."
                value={institucion}
                onChange={(e) => setInstitucion(e.target.value)}
                maxLength={50}
              />
            </CampoGrupo>

            <CampoGrupo>
              <span>¿Quién la resguarda?</span>
              <SelectCampo value={responsableUid} onChange={(e) => setResponsableUid(e.target.value)}>
                <option value="">Ambos / Cuenta conjunta</option>
                {miembros.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.nombre}{m.uid === miUid ? " (Tú)" : ""}
                  </option>
                ))}
              </SelectCampo>
            </CampoGrupo>

            {!esCredito && (
              <CampoGrupo>
                <span>Liquidez</span>
                <SelectCampo
                  value={esLiquida ? "true" : "false"}
                  onChange={(e) => setEsLiquida(e.target.value === "true")}
                >
                  <option value="true">Sí, disponible hoy (líquida)</option>
                  <option value="false">No líquida (ahorro / plazo)</option>
                </SelectCampo>
              </CampoGrupo>
            )}

            {!esEdicion && (
              <CampoModalCompleto>
                <CampoGrupo as="div">
                  <span>{esCredito ? "Deuda actual (por pagar)" : "Saldo inicial actual"}</span>
                  <MontoHeroPareja>
                    <span className="moneda">$</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      placeholder="0.00"
                      value={saldoInicial}
                      onChange={(e) => setSaldoInicial(e.target.value)}
                    />
                  </MontoHeroPareja>
                </CampoGrupo>
              </CampoModalCompleto>
            )}

            <CampoModalCompleto>
              <CampoGrupo as="div">
                <span>Color identificador</span>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", paddingTop: "2px" }}>
                  {COLORES_CUENTA_PAREJA.map((hex) => {
                    const activo = color === hex;
                    return (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Color ${hex}`}
                        onClick={() => setColor(hex)}
                        style={{
                          width: "28px",
                          height: "28px",
                          borderRadius: "50%",
                          border: activo ? "3px solid #1f1635" : "2px solid rgba(15,23,42,0.12)",
                          background: hex,
                          cursor: "pointer",
                          transform: activo ? "scale(1.1)" : "scale(1)",
                          transition: "transform 0.15s ease",
                        }}
                      />
                    );
                  })}
                </div>
              </CampoGrupo>
            </CampoModalCompleto>

            <CampoModalCompleto>
              <CampoGrupo as="div">
                <span>Nota (opcional)</span>
                <InputConIconoPareja>
                  <FaPen />
                  <input
                    type="text"
                    placeholder="Ej. Aquí depositamos la quincena para renta y súper..."
                    value={nota}
                    onChange={(e) => setNota(e.target.value)}
                    maxLength={120}
                  />
                </InputConIconoPareja>
              </CampoGrupo>
            </CampoModalCompleto>
          </RejillaCamposModal>

          {esEdicion && (
            <CajaResumenModal>
              <span>
                Para modificar el dinero actual de esta cuenta, usa el botón <strong>Ajustar saldo</strong> en la tarjeta de la cuenta para que quede registrado en el historial.
              </span>
            </CajaResumenModal>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "4px" }}>
            <BtnSecundario type="button" onClick={onClose} disabled={guardando}>
              Cancelar
            </BtnSecundario>
            <BtnPrimario type="submit" disabled={guardando}>
              <FaSave /> {guardando ? "Guardando..." : esEdicion ? "Guardar cambios" : "Crear cuenta"}
            </BtnPrimario>
          </div>
        </ContenedorFormularioGenerico>
      </form>
    </ModalGenerico>
  );
};
