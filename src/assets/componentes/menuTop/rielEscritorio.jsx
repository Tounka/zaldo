import { createElement, useState } from "react";
import styled from "styled-components";
import { FaPlus, FaQuestion } from "react-icons/fa6";
import { FaSignOutAlt, FaWallet } from "react-icons/fa";
import { useLocation, useNavigate } from "react-router-dom";
import { useAppStore } from "../../stores/useAppStore";
import { useModalStore } from "../../stores/useModalStore";
import { useTutorialStore } from "../../stores/useTutorialStore";
import { obtenerTutorial } from "../../tutoriales";
import { cerrarSesion } from "../../funciones/firebase/cerrarSesion";
import { rutaTopo } from "../topo/topoAssets";
import { obtenerOpcionesMenu } from "./opcionesMenu";
import { useGestoSaludo } from "./useGestoSaludo";

const Riel = styled.aside`
  position: fixed;
  top: 12px;
  bottom: 12px;
  left: 12px;
  z-index: 9999;
  width: 68px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 10px 0;
  border-radius: 24px;
  background: #25183f;
  color: #f9f6ff;

  @media (max-height: 760px) { gap: 5px; padding: 8px 0; }
`;

const BotonTopo = styled.button`
  position: relative;
  flex: 0 0 auto;
  width: 48px;
  height: 48px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: conic-gradient(#b494f1 ${({ $progreso }) => $progreso}%, rgba(255, 255, 255, .1) 0);
  cursor: pointer;
  touch-action: none;
  user-select: none;

  &::before {
    content: "";
    position: absolute;
    inset: 3px;
    border-radius: 50%;
    background: #3a2761;
  }

  img { position: relative; width: 36px; height: 36px; object-fit: contain; pointer-events: none; transition: transform .2s ease; }
  &:hover img { transform: translateY(-2px); }
  &:focus-visible { outline: 2px solid #b494f1; outline-offset: 2px; }
`;

const BotonMas = styled.button`
  flex: 0 0 auto;
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: #b494f1;
  color: #25183f;
  font-size: 18px;
  cursor: pointer;
  transition: background-color .15s ease;

  svg { transition: transform .2s ease; }
  &:hover { background: #c9b0f8; }
  &:hover svg { transform: rotate(90deg); }
  &:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }

  @media (max-height: 760px) { width: 40px; height: 40px; }
`;

const Secciones = styled.nav`
  flex: 1 1 auto;
  min-height: 0;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: safe center;
  gap: 4px;
  overflow-y: auto;
  scrollbar-width: none;
  &::-webkit-scrollbar { display: none; }

  @media (max-height: 760px) { gap: 1px; }
`;

const Pie = styled.div`
  flex: 0 0 auto;
  width: 40px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding-top: 6px;
  border-top: 1px solid rgba(255, 255, 255, .14);
`;

const BotonIcono = styled.button`
  flex: 0 0 auto;
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 14px;
  background: ${({ $activa }) => ($activa ? "#f4f0ff" : "transparent")};
  color: ${({ $activa }) => ($activa ? "#533b8f" : "rgba(249, 246, 255, .74)")};
  font-size: 17px;
  cursor: pointer;
  transition: background-color .15s ease, color .15s ease;

  &:hover { background: ${({ $activa }) => ($activa ? "#f4f0ff" : "rgba(255, 255, 255, .12)")}; color: ${({ $activa }) => ($activa ? "#533b8f" : "#fff")}; }
  &:focus-visible { outline: 2px solid #b494f1; outline-offset: -2px; }

  @media (max-height: 860px) { height: 37px; }
  @media (max-height: 760px) { height: 33px; font-size: 15px; border-radius: 11px; }
`;

const Etiqueta = styled.span`
  position: fixed;
  left: 90px;
  z-index: 10000;
  transform: translateY(-50%);
  padding: 6px 11px;
  border-radius: 9px;
  background: #25183f;
  color: #f9f6ff;
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
  pointer-events: none;
`;

/* Menú de escritorio. Abajo de BREAKPOINT_RIEL se usa la barra superior. */
export const RielEscritorio = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const usuario = useAppStore((state) => state.usuario);
  const setIsOpenAgregarMovimiento = useModalStore((state) => state.setIsOpenAgregarMovimiento);
  const setIsOpenAgregarCuenta = useModalStore((state) => state.setIsOpenAgregarCuenta);
  const pedirTutorial = useTutorialStore((state) => state.pedirTutorial);
  const { progreso, eventos } = useGestoSaludo();
  const [etiqueta, setEtiqueta] = useState(null);

  /*
   * La etiqueta se pinta fuera de la lista: dentro, el scroll de las secciones
   * la recortaría en pantallas bajas.
   */
  const conEtiqueta = (texto) => {
    const mostrar = (e) => {
      const { top, height } = e.currentTarget.getBoundingClientRect();
      setEtiqueta({ texto, y: top + height / 2 });
    };
    const ocultar = () => setEtiqueta(null);
    return {
      "aria-label": texto,
      onMouseEnter: mostrar,
      onMouseLeave: ocultar,
      onFocus: (e) => { if (e.currentTarget.matches(":focus-visible")) mostrar(e); },
      onBlur: ocultar,
    };
  };

  return (
    <Riel>
      <BotonTopo type="button" $progreso={progreso} data-tour="menu-titulo" {...conEtiqueta("Ir a tu atajo")} {...eventos}>
        <img src={rutaTopo("reposo")} alt="" draggable={false} />
      </BotonTopo>
      <BotonMas
        type="button"
        data-tour="menu-nuevo-movimiento"
        {...conEtiqueta("Agregar movimiento")}
        onClick={() => setIsOpenAgregarMovimiento(true)}
      >
        <FaPlus aria-hidden="true" />
      </BotonMas>

      <Secciones aria-label="Secciones" data-tour="menu-lateral" onScroll={() => setEtiqueta(null)}>
        {obtenerOpcionesMenu({ pathname, usuario }).map(({ txt, icono, ruta, activa }) => (
          <BotonIcono
            key={ruta}
            type="button"
            $activa={activa}
            aria-current={activa ? "page" : undefined}
            onClick={() => navigate(ruta)}
            {...conEtiqueta(txt)}
          >
            {createElement(icono, { "aria-hidden": true })}
          </BotonIcono>
        ))}
      </Secciones>

      <Pie>
        {obtenerTutorial(pathname) && (
          <BotonIcono type="button" data-tour="menu-ayuda" onClick={pedirTutorial} {...conEtiqueta("Ver el tutorial de esta pantalla")}>
            <FaQuestion aria-hidden="true" />
          </BotonIcono>
        )}
        <BotonIcono type="button" onClick={() => setIsOpenAgregarCuenta(true)} {...conEtiqueta("Agregar cuenta")}>
          <FaWallet aria-hidden="true" />
        </BotonIcono>
        <BotonIcono type="button" onClick={cerrarSesion} {...conEtiqueta("Salir")}>
          <FaSignOutAlt aria-hidden="true" />
        </BotonIcono>
      </Pie>

      {etiqueta && <Etiqueta role="presentation" style={{ top: etiqueta.y }}>{etiqueta.texto}</Etiqueta>}
    </Riel>
  );
};
