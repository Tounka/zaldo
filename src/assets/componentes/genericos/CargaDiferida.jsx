import { Component, Suspense, useEffect, useState } from "react";
import styled, { keyframes } from "styled-components";
import { TopoCargando } from "../topo/TopoCargando";
import { enReposo } from "../../funciones/cargaDiferida";

const aparecer = keyframes`from { opacity: 0; } to { opacity: 1; }`;

/* Con retraso: si la pantalla ya estaba adelantada no alcanza a parpadear. */
const Espera = styled.div`
  min-height: 60dvh;
  display: grid;
  place-items: center;
  animation: ${aparecer} 0.25s ease 0.25s backwards;
`;

const Aviso = styled.div`
  min-height: 60dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  color: #30244a;
  font-weight: 700;

  button {
    min-height: 40px;
    padding: 0 16px;
    border: 0;
    border-radius: 11px;
    background: var(--colorMorado);
    color: #fff;
    font-weight: 700;
    cursor: pointer;
  }
`;

class LimiteDeError extends Component {
  state = { fallo: false };

  static getDerivedStateFromError() {
    return { fallo: true };
  }

  componentDidCatch(error) {
    console.error("No se pudo mostrar esta parte:", error);
  }

  render() {
    if (!this.state.fallo) return this.props.children;
    return this.props.silencioso ? null : (
      <Aviso role="alert">
        No se pudo abrir esta pantalla.
        <button type="button" onClick={() => window.location.reload()}>Reintentar</button>
      </Aviso>
    );
  }
}

export const PantallaDiferida = ({ children }) => (
  <LimiteDeError>
    <Suspense fallback={<Espera><TopoCargando /></Espera>}>{children}</Suspense>
  </LimiteDeError>
);

/* Modales y capas: si algo falla, la página de atrás sigue funcionando. */
export const CapaDiferida = ({ children }) => (
  <LimiteDeError silencioso>
    <Suspense fallback={null}>{children}</Suspense>
  </LimiteDeError>
);

/* Se monta la primera vez que `abierto` es true y ahí se queda. */
export const AlAbrir = ({ abierto, children }) => {
  const [montado, setMontado] = useState(abierto);
  if (abierto && !montado) setMontado(true);
  return montado ? <CapaDiferida>{children}</CapaDiferida> : null;
};

/* Lo que no hace falta para el primer vistazo de la página. */
export const EnReposo = ({ children }) => {
  const [listo, setListo] = useState(false);
  useEffect(() => enReposo(() => setListo(true)), []);
  return listo ? <CapaDiferida>{children}</CapaDiferida> : null;
};
