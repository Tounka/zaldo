import styled from "styled-components";
import { useEffect, useMemo, useState } from "react";
import { FaArrowRight, FaCheck, FaExchangeAlt, FaExclamationTriangle } from "react-icons/fa";
import { useAppStore } from "../../stores/useAppStore";
import { useCampos } from "../../stores/useCampos";
import { useModalStore } from "../../stores/useModalStore";
import { ContenedorFormularioGenerico, ModalEncabezado, ModalGenerico } from "./ModalGenerico";
import { categoriasEsqueleto } from "../../funciones/utils/esqueletos";
import { obtenerImagenCategoriaCompra } from "../../funciones/categoriasCompra";
import { SelectVisual } from "../genericos/SelectVisual";
import { SelectorCuentaDesplegable } from "../cuentas/SelectorCuentaDesplegable";
import { advertenciaTransferencia, registrarMovimientoEntreCuentas } from "../../funciones/registrarMovimientos";
import { fechaLocalISO } from "../../funciones/utils/fechas";
import { useFormatoMoneda } from "../../funciones/utils/moneda";
import Swal from "sweetalert2";

const ModalContenido = styled(ContenedorFormularioGenerico)`
  gap: 16px;
`;

const PasosSeleccion = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;

  @media (max-width: 680px) { grid-template-columns: 1fr; }
`;

const Paso = styled.section`
  min-height: 142px;
  padding: 12px;
  border: 1px solid ${({ $activo }) => ($activo ? "#cbb7ed" : "#e7e0ed")};
  border-radius: 14px;
  background: ${({ $activo }) => ($activo ? "#fcfaff" : "#faf9fb")};
`;

const PasoTitulo = styled.div`
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 9px;
  color: ${({ $activo }) => ($activo ? "#553785" : "#948b9c")};
  font-size: 13px;
  font-weight: 700;

  span {
    display: grid;
    width: 19px;
    height: 19px;
    place-items: center;
    border-radius: 50%;
    background: ${({ $activo }) => ($activo ? "var(--colorMorado)" : "#d9d1df")};
    color: white;
    font-size: 10px;
  }
`;

const Formulario = styled.form`
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 10px;
  align-items: end;

  > * { grid-column: span 2; }
  > .ancho { grid-column: 1 / -1; }
  > .medio { grid-column: span 3; }

  @media (max-width: 520px) {
    > *, > .medio { grid-column: span 3; }
    > .categoria, > .nota { grid-column: 1 / -1; }
  }
`;

/* La miniatura acompana al select sin alterar su alto. */
const FilaCategoria = styled.span`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const MiniaturaCategoria = styled.span`
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  border: 1px solid #ddd6e6;
  border-radius: 8px;
  background: #f5f3f8 url(${({ $imagen }) => $imagen}) center / cover no-repeat;
`;

const Campo = styled.label`
  display: flex;
  flex-direction: column;
  gap: 5px;
  color: #211b38;
  font-size: 13px;
  font-weight: 600;

  input, select {
    width: 100%;
    height: 40px;
    border: 1px solid #ddd6e6;
    border-radius: 9px;
    padding: 0 11px;
    outline: none;
    background: #fff;
    color: #40374d;
    font: inherit;
    font-size: 12px;
    text-transform: none;
    letter-spacing: normal;

    &:focus { border-color: var(--colorMorado); box-shadow: 0 0 0 3px rgba(83, 59, 143, .1); }
  }
`;

const BotonPrincipal = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 42px;
  padding: 0 16px;
  border: none;
  border-radius: 9px;
  background: var(--colorMorado);
  color: #fff;
  font-size: 12px;
  font-weight: 900;
  cursor: pointer;
  grid-column: 1 / -1;

  &:disabled { cursor: not-allowed; opacity: .6; }
  &:hover:not(:disabled) { background: #6948a7; }
`;

const AyudaFlujo = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 11px;
  border-radius: 9px;
  background: ${({ $aviso }) => ($aviso ? "#fff6e5" : "#f5f1fb")};
  color: ${({ $aviso }) => ($aviso ? "#7a500b" : "#675681")};
  font-size: 12px;

  svg { flex: 0 0 auto; color: ${({ $aviso }) => ($aviso ? "#a46108" : "var(--colorMorado)")}; }
`;

const ordenarCuentasPorPreferencia = (cuentas = []) => [...cuentas].sort((a, b) => (
  Number(Boolean(b.preferida)) - Number(Boolean(a.preferida))
  || String(a.nombre || "").localeCompare(String(b.nombre || ""), "es")
));

export const ModalAgregarMovimientoEntreCuentas = () => {
  const { cuentas, usuario } = useCampos(useAppStore, "cuentas", "usuario");
  const {
    isOpenMovimientoEntreCuentas,
    cuentaOrigenMovimiento,
    cuentaDestinoMovimiento,
    valoresMovimientoEntreCuentas,
    cerrarMovimientoEntreCuentas,
  } = useCampos(
    useModalStore,
    "isOpenMovimientoEntreCuentas", "cuentaOrigenMovimiento", "cuentaDestinoMovimiento", "valoresMovimientoEntreCuentas", "cerrarMovimientoEntreCuentas",
  );
  const formatoMoneda = useFormatoMoneda();
  const [cuentaOrigen, setCuentaOrigen] = useState(null);
  const [cuentaDestino, setCuentaDestino] = useState(null);
  const [monto, setMonto] = useState("");
  const [comision, setComision] = useState("");
  const [fecha, setFecha] = useState(fechaLocalISO());
  const [categoria, setCategoria] = useState("");
  const [nota, setNota] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpenMovimientoEntreCuentas) return;
    setCuentaOrigen(cuentaOrigenMovimiento || null);
    setCuentaDestino(cuentaDestinoMovimiento || null);
    setMonto(valoresMovimientoEntreCuentas?.monto ? String(valoresMovimientoEntreCuentas.monto) : "");
    setFecha(valoresMovimientoEntreCuentas?.fechaMovimiento || fechaLocalISO());
    setNota(valoresMovimientoEntreCuentas?.nota || "");
    setComision("");
    setCategoria("");
  }, [cuentaDestinoMovimiento, cuentaOrigenMovimiento, valoresMovimientoEntreCuentas, isOpenMovimientoEntreCuentas]);

  const ordenadas = useMemo(() => ordenarCuentasPorPreferencia(cuentas), [cuentas]);
  const esPagoTarjeta = cuentaDestino?.tipoDeCuenta === "credito";
  const advertencia = advertenciaTransferencia({
    cuentaOrigen, monto: Number(monto || 0) + Number(comision || 0),
  });

  const seleccionarOrigen = (cuenta) => {
    setCuentaOrigen(cuenta);
    if (cuenta?.id === cuentaDestino?.id) setCuentaDestino(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    if (!cuentaOrigen || !cuentaDestino || !(Number(monto) > 0)) {
      Swal.fire({ icon: "info", title: "Faltan datos", text: "Elige de dónde sale, a dónde entra y un monto mayor a cero." });
      return;
    }

    setIsSubmitting(true);
    try {
      const resultado = await registrarMovimientoEntreCuentas({
        cuentaOrigen,
        cuentaDestino,
        monto,
        nota: nota.trim(),
        comision,
        fechaMovimiento: fecha,
        categoria: esPagoTarjeta ? "pagoTarjeta" : categoria || "transferencia",
        uid: usuario.uid,
      });
      if (resultado) cerrarMovimientoEntreCuentas();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalGenerico isOpen={isOpenMovimientoEntreCuentas} onClose={cerrarMovimientoEntreCuentas} wide maxAncho="740px">
      <ModalContenido>
        <ModalEncabezado icon={<FaExchangeAlt />} title={esPagoTarjeta ? "Pagar tarjeta" : "Mover dinero"} />

        <PasosSeleccion>
          <Paso $activo>
            <PasoTitulo $activo><span>{cuentaOrigen ? <FaCheck /> : "1"}</span> Sale de</PasoTitulo>
            <SelectorCuentaDesplegable
              cuentas={ordenadas}
              cuentaSeleccionada={cuentaOrigen}
              onSeleccionar={seleccionarOrigen}
              placeholder="Elige la cuenta de salida"
              variante="tarjeta"
            />
          </Paso>

          <Paso $activo>
            <PasoTitulo $activo><span>{cuentaDestino ? <FaCheck /> : "2"}</span> Entra a</PasoTitulo>
            <SelectorCuentaDesplegable
              cuentas={ordenadas.filter((cuenta) => cuenta.id !== cuentaOrigen?.id)}
              cuentaSeleccionada={cuentaDestino}
              onSeleccionar={setCuentaDestino}
              placeholder="Elige la cuenta o tarjeta"
              variante="tarjeta"
            />
          </Paso>
        </PasosSeleccion>

        {cuentaOrigen && cuentaDestino && Number(monto) > 0 && (
          <AyudaFlujo $aviso={Boolean(advertencia)} role="status">
            {advertencia ? <FaExclamationTriangle /> : <FaArrowRight />}
            <span>{cuentaOrigen.nombre} envía {formatoMoneda(Number(monto))} a {cuentaDestino.nombre}. {advertencia}</span>
          </AyudaFlujo>
        )}

        <Formulario onSubmit={handleSubmit}>
          <Campo>Monto<input type="number" inputMode="decimal" min="0.01" step=".01" value={monto} onChange={(event) => setMonto(event.target.value)} placeholder="0.00" required /></Campo>
          <Campo>Comisión<input type="number" inputMode="decimal" min="0" step=".01" value={comision} onChange={(event) => setComision(event.target.value)} placeholder="Opcional" /></Campo>
          <Campo>Fecha<input type="date" max={fechaLocalISO()} value={fecha} onChange={(event) => setFecha(event.target.value)} required /></Campo>
          {!esPagoTarjeta && (
            <Campo className="medio categoria">Categoría<FilaCategoria>{categoria && <MiniaturaCategoria $imagen={obtenerImagenCategoriaCompra(categoria)} aria-hidden="true" />}<SelectVisual value={categoria} onChange={(event) => setCategoria(event.target.value)} placeholder="Transferencia"> <option value="">Transferencia</option>{categoriasEsqueleto.filter((item) => !["pagoTarjeta", "transferencia"].includes(item.value)).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</SelectVisual></FilaCategoria></Campo>
          )}
          <Campo className={esPagoTarjeta ? "ancho nota" : "medio nota"}>Nota<input value={nota} onChange={(event) => setNota(event.target.value)} placeholder="Opcional" /></Campo>
          <BotonPrincipal type="submit" disabled={isSubmitting || !cuentaOrigen || !cuentaDestino}><FaExchangeAlt /> {isSubmitting ? "Guardando..." : esPagoTarjeta ? "Registrar pago" : "Mover dinero"}</BotonPrincipal>
        </Formulario>
      </ModalContenido>
    </ModalGenerico>
  );
};
