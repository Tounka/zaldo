import styled from "styled-components";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FaCalendarCheck, FaCheck, FaTimes } from "react-icons/fa";
import { ContenedorFormularioGenerico, ModalEncabezado, ModalGenerico } from "./ModalGenerico";
import { useAppStore } from "../../stores/useAppStore";
import { useCampos } from "../../stores/useCampos";
import { useEnVivo } from "../../stores/useEnVivo";
import { useModalStore } from "../../stores/useModalStore";
import { useTutorialStore } from "../../stores/useTutorialStore";
import {
  escucharGastosRecurrentes,
  obtenerRecurrentesPendientes,
  marcarPeriodoResuelto,
} from "../../funciones/firebase/gastosRecurrentes";
import { obtenerImagenCategoriaCompra } from "../../funciones/categoriasCompra";
import { BadgeCategoria } from "../../funciones/utils/coloresCategorias";
import { fechaLocalISO } from "../../funciones/utils/fechas";
import { avisarError } from "../../funciones/utils/avisos";

const Contenedor = styled(ContenedorFormularioGenerico)`
  gap: 14px;
  padding-bottom: 22px;
`;

const Tarjeta = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 15px;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  background: #f8fafc;
`;

const FilaConcepto = styled.div`
  display: flex;
  align-items: center;
  gap: 11px;
`;

const Miniatura = styled.span`
  width: 42px;
  height: 42px;
  flex-shrink: 0;
  border: 1px solid #cbd5e1;
  border-radius: 11px;
  background: #f1f5f9 url(${({ $imagen }) => $imagen}) center / cover no-repeat;
`;

const Concepto = styled.div`
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
`;

const NombreConcepto = styled.span`
  color: #0f172a;
  font-size: 15px;
  font-weight: 800;
  line-height: 1.2;
  overflow-wrap: anywhere;
`;

const CuentaConcepto = styled.span`
  color: #64748b;
  font-size: 11px;
`;

const Campo = styled.label`
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: #211b38;
  font-size: 13px;
  font-weight: 600;
`;

const FilaCampos = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;

  @media (max-width: 420px) {
    grid-template-columns: 1fr;
  }
`;

const Entrada = styled.input`
  width: 100%;
  height: 38px;
  box-sizing: border-box;
  padding: 0 11px;
  border: 1px solid #cbd5e1;
  border-radius: 9px;
  background: #ffffff;
  color: #0f172a;
  font: inherit;
  font-size: 13px;
  outline: none;

  &:focus {
    border-color: #533b8f;
    box-shadow: 0 0 0 3px rgba(83, 59, 143, 0.12);
  }
`;

const Acciones = styled.div`
  display: flex;
  gap: 9px;

  @media (max-width: 420px) {
    flex-direction: column-reverse;

    > button {
      flex: 0 0 auto;
    }
  }
`;

const BtnOmitir = styled.button`
  flex: 1;
  height: 42px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  border: 1px solid #cbd5e1;
  border-radius: 11px;
  background: #ffffff;
  color: #64748b;
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;

  &:hover { border-color: #94a3b8; color: #475569; }
  &:disabled { opacity: 0.6; cursor: wait; }
`;

const BtnRegistrar = styled.button`
  flex: 1.4;
  height: 42px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  border: none;
  border-radius: 11px;
  background: linear-gradient(135deg, #533b8f 0%, #432d79 100%);
  color: #ffffff;
  font: inherit;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(83, 59, 143, 0.3);

  &:hover { transform: translateY(-1px); }
  &:disabled { opacity: 0.6; cursor: wait; transform: none; }
`;

const Progreso = styled.span`
  color: #94a3b8;
  font-size: 11px;
  font-weight: 700;
  text-align: center;
`;

const periodoActual = () => {
  const hoy = new Date();
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
};

/*
 * Fecha propuesta: el día que toca del mes en curso. Nunca se propone una fecha
 * futura — si el día del mes aún no llega, ese recurrente ni siquiera aparece.
 */
const fechaSugerida = (diaDelMes) => {
  const hoy = new Date();
  const dia = Math.min(Number(diaDelMes) || 1, hoy.getDate());
  return fechaLocalISO(new Date(hoy.getFullYear(), hoy.getMonth(), dia));
};

/*
 * Pregunta por los gastos recurrentes que ya tocan este mes. No registra nada
 * por su cuenta: cada uno se confirma o se omite, y tanto el monto como la
 * fecha se pueden corregir antes de registrar.
 */
export const ModalGastosRecurrentesPendientes = () => {
  const { usuario, cuentas, preferencias, preferenciasCargadas } = useCampos(useAppStore, "usuario", "cuentas", "preferencias", "preferenciasCargadas");
  const { abrirAgregarMovimiento, isOpenAgregarMovimiento } = useCampos(useModalStore, "abrirAgregarMovimiento", "isOpenAgregarMovimiento");
  const tutorialActivo = useTutorialStore((state) => state.activo);

  const [cola, setCola] = useState(null);
  const [indice, setIndice] = useState(0);
  const [monto, setMonto] = useState("");
  const [fecha, setFecha] = useState(fechaLocalISO());
  const [procesando, setProcesando] = useState(false);

  const uid = usuario?.uid;
  // El usuario puede apagar esta pregunta desde su perfil.
  const preguntar = Boolean(uid && preferenciasCargadas && preferencias.preguntarGastosRecurrentes);
  const { datos: recurrentes, confirmado } = useEnVivo(
    preguntar ? `recurrentes/${uid}` : "",
    (alCambiar, alError) => escucharGastosRecurrentes(uid, alCambiar, alError),
  );

  /*
   * La cola se arma una sola vez por sesión, al entrar y con datos del servidor:
   * dar de alta un gasto recurrente no debe abrir la pregunta en ese momento.
   */
  useEffect(() => {
    if (!preguntar || !confirmado || cola) return;
    setCola(obtenerRecurrentesPendientes(recurrentes).map((recurrente) => recurrente.id));
  }, [preguntar, confirmado, cola, recurrentes]);

  const enCola = cola?.[indice];
  const actual = useMemo(
    () => (enCola && obtenerRecurrentesPendientes(recurrentes).find((recurrente) => recurrente.id === enCola)) || null,
    [enCola, recurrentes],
  );

  // Lo que otro dispositivo ya resolvió se salta solo.
  useEffect(() => {
    if (enCola && !actual) setIndice((previo) => previo + 1);
  }, [enCola, actual]);

  /* Al cambiar de pendiente se recargan monto y fecha propuestos. */
  useEffect(() => {
    if (!actual) return;
    setMonto(String(actual.monto || ""));
    setFecha(fechaSugerida(actual.diaDelMes));
    // Por id: que llegue otra versión del mismo gasto no borra lo que se está escribiendo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actual?.id]);

  const pasarAlSiguiente = useCallback(() => {
    setIndice((previo) => previo + 1);
  }, []);

  const resolver = useCallback(async (registrar) => {
    if (!actual || procesando) return;
    setProcesando(true);

    try {
      const periodo = periodoActual();

      if (!registrar) {
        await marcarPeriodoResuelto(usuario.uid, actual.id, periodo);
      } else {
        const cuenta = cuentas.find((item) => item.id === actual.cuentaAsociada);
        const recurrenteId = actual.id;

        // El periodo se marca como resuelto solo cuando el movimiento se guarda;
        // si se cancela la captura, el gasto vuelve a preguntarse en la próxima sesión.
        abrirAgregarMovimiento({
          onGuardado: () => {
            marcarPeriodoResuelto(usuario.uid, recurrenteId, periodo)
              .catch((error) => avisarError("El movimiento se guardó, pero no se pudo marcar el gasto recurrente.", error));
          },
          cuenta: cuenta || null,
          valores: {
            cuentaAsociada: actual.cuentaAsociada || "",
            nombreCuenta: actual.nombreCuenta || cuenta?.nombre || "",
            monto: String(monto || actual.monto || ""),
            categoria: actual.categoria || "",
            nota: actual.nombre || "",
            esPersonal: Boolean(actual.esPersonal),
            tipoDeMovimiento: "gasto",
            fechaMovimiento: fecha,
          },
        });
      }
    } catch (error) {
      avisarError("No se pudo actualizar el gasto recurrente.", error);
    } finally {
      setProcesando(false);
      pasarAlSiguiente();
    }
  }, [
    actual, procesando, usuario, cuentas, monto, fecha,
    abrirAgregarMovimiento, pasarAlSiguiente,
  ]);

  /*
   * No se muestra si no hay pendientes ni encima del alta de movimiento: al
   * confirmar uno, esa captura pasa al frente y el resto espera su turno.
   * Tampoco durante un tutorial: se taparían uno al otro.
   */
  if (!actual || isOpenAgregarMovimiento || tutorialActivo) return null;

  return (
    <ModalGenerico isOpen onClose={pasarAlSiguiente}>
      <Contenedor>
        <ModalEncabezado
          icon={<FaCalendarCheck />}
          title={`¿Ya pagaste ${actual.nombre || "este gasto"}?`}
        />

        <Tarjeta>
          <FilaConcepto>
            <Miniatura
              $imagen={obtenerImagenCategoriaCompra(actual.categoria)}
              aria-hidden="true"
            />
            <Concepto>
              <NombreConcepto>{actual.nombre}</NombreConcepto>
              <CuentaConcepto>
                {actual.nombreCuenta || "Sin cuenta asignada"}
              </CuentaConcepto>
            </Concepto>
          </FilaConcepto>

          {actual.categoria && (
            <BadgeCategoria categoria={actual.categoria} size="sm" />
          )}

          <FilaCampos>
            <Campo>
              Monto
              <Entrada
                type="number"
                inputMode="decimal"
                step=".01"
                min="0"
                value={monto}
                onChange={(evento) => setMonto(evento.target.value)}
              />
            </Campo>
            <Campo>
              Fecha
              <Entrada
                type="date"
                max={fechaLocalISO()}
                value={fecha}
                onChange={(evento) => setFecha(evento.target.value)}
              />
            </Campo>
          </FilaCampos>
        </Tarjeta>

        <Acciones>
          <BtnOmitir
            type="button"
            disabled={procesando}
            onClick={() => resolver(false)}
          >
            <FaTimes /> Este mes no
          </BtnOmitir>
          <BtnRegistrar
            type="button"
            disabled={procesando}
            onClick={() => resolver(true)}
          >
            <FaCheck /> Sí, registrarlo
          </BtnRegistrar>
        </Acciones>

        {cola.length > 1 && (
          <Progreso>
            {indice + 1} de {cola.length} por revisar
          </Progreso>
        )}
      </Contenedor>
    </ModalGenerico>
  );
};
