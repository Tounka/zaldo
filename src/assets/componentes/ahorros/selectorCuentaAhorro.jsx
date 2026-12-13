import { useEffect, useRef, useState } from "react";
import styled, { keyframes } from "styled-components";
import {
    FaCheck,
    FaChevronDown,
    FaPen,
    FaPlus,
    FaTrash,
    FaUser,
    FaUsers,
} from "react-icons/fa";
import {
    MAX_DESCRIPCION_PERFIL,
    MAX_NOMBRE_PERFIL,
    NOMBRE_PERFIL_PRINCIPAL,
    normalizarPerfilId,
    validarNombrePerfilAhorro,
} from "../../funciones/ahorrosPerfiles";
import {
    ContenedorFormularioGenerico,
    ModalEncabezado,
    ModalGenerico,
} from "../Modales/ModalGenerico";

const aparecer = keyframes`
  from { opacity: 0; transform: translateY(-4px); }
  to   { opacity: 1; transform: translateY(0); }
`;

const Wrapper = styled.div`
  position: relative;
  display: inline-flex;
  align-items: center;
`;

const BotonSelector = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  max-width: 210px;
  padding: 0 11px;
  border-radius: 9px;
  border: 1px solid ${({ $esSecundaria }) => (
    $esSecundaria ? "var(--colorMorado)" : "rgba(83, 59, 143, 0.22)"
  )};
  background: ${({ $esSecundaria }) => ($esSecundaria ? "var(--colorMorado)" : "white")};
  color: ${({ $esSecundaria }) => ($esSecundaria ? "white" : "var(--colorMorado)")};
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, transform 0.15s ease;

  &:hover {
    background: ${({ $esSecundaria }) => (
      $esSecundaria ? "var(--colorMoradoSecundario, #654ca8)" : "rgba(83, 59, 143, 0.06)"
    )};
  }

  &:focus-visible {
    outline: 2px solid var(--colorMorado);
    outline-offset: 2px;
  }

  .icono-cuenta {
    font-size: 12px;
    flex-shrink: 0;
    opacity: 0.9;
  }

  .etiqueta {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .flecha {
    font-size: 10px;
    flex-shrink: 0;
    opacity: 0.8;
    transform: rotate(${({ $abierto }) => ($abierto ? "180deg" : "0deg")});
    transition: transform 0.18s ease;
  }

  @media (max-width: 640px) {
    height: 32px;
    max-width: 165px;
    padding: 0 9px;
    font-size: 12px;
  }
`;

const Menu = styled.div`
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  min-width: 260px;
  max-width: min(320px, calc(100vw - 24px));
  background: white;
  border: 1px solid rgba(83, 59, 143, 0.16);
  border-radius: 12px;
  box-shadow: 0 12px 32px rgba(26, 20, 56, 0.16);
  padding: 6px;
  z-index: 1200;
  animation: ${aparecer} 0.14s ease;

  @media (max-width: 520px) {
    left: auto;
    right: -12px;
    min-width: 245px;
  }
`;

const TituloSeccion = styled.div`
  padding: 6px 10px 4px;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #8a839e;
`;

const Lista = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 260px;
  overflow-y: auto;
`;

const FilaCuenta = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  border-radius: 8px;
  background: ${({ $activa }) => ($activa ? "rgba(83, 59, 143, 0.09)" : "transparent")};
  transition: background 0.12s ease;

  &:hover {
    background: ${({ $activa }) => (
      $activa ? "rgba(83, 59, 143, 0.12)" : "rgba(83, 59, 143, 0.05)"
    )};
  }
`;

const OpcionCuenta = styled.button`
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 10px;
  border: none;
  border-radius: 8px;
  background: transparent;
  text-align: left;
  cursor: pointer;
  color: #1a1a2e;
  font: inherit;

  &:focus-visible {
    outline: 2px solid var(--colorMorado);
    outline-offset: -2px;
  }
`;

const AvatarCuenta = styled.span`
  width: 28px;
  height: 28px;
  border-radius: 8px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  background: ${({ $activa }) => ($activa ? "var(--colorMorado)" : "rgba(83, 59, 143, 0.1)")};
  color: ${({ $activa }) => ($activa ? "white" : "var(--colorMorado)")};
  font-size: 12px;
  font-weight: 800;
`;

const InfoCuenta = styled.span`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;

  strong {
    font-size: 13px;
    font-weight: 700;
    color: ${({ $activa }) => ($activa ? "var(--colorMorado)" : "#1a1a2e")};
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    font-size: 11px;
    color: #7c7591;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const IconoCheck = styled(FaCheck)`
  font-size: 11px;
  color: var(--colorMorado);
  flex-shrink: 0;
`;

const AccionesCuenta = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding-right: 6px;
  flex-shrink: 0;
`;

const BtnIconoAccion = styled.button`
  width: 26px;
  height: 26px;
  display: grid;
  place-items: center;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: ${({ $peligro }) => ($peligro ? "#b94a48" : "#6c6482")};
  cursor: pointer;
  transition: background 0.12s ease, color 0.12s ease;

  &:hover {
    background: ${({ $peligro }) => (
      $peligro ? "rgba(185, 74, 72, 0.1)" : "rgba(83, 59, 143, 0.1)"
    )};
    color: ${({ $peligro }) => ($peligro ? "#a12c2c" : "var(--colorMorado)")};
  }

  &:focus-visible {
    outline: 2px solid var(--colorMorado);
    outline-offset: 1px;
  }

  svg {
    font-size: 11px;
  }
`;

const Separador = styled.hr`
  margin: 6px 4px;
  border: none;
  border-top: 1px solid rgba(83, 59, 143, 0.12);
`;

const BotonNuevaCuenta = styled.button`
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 9px 12px;
  border: none;
  border-radius: 8px;
  background: rgba(83, 59, 143, 0.08);
  color: var(--colorMorado);
  font: inherit;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;

  &:hover {
    background: var(--colorMorado);
    color: white;
  }

  &:focus-visible {
    outline: 2px solid var(--colorMorado);
    outline-offset: 2px;
  }

  svg {
    font-size: 11px;
  }
`;

const FormularioModal = styled(ContenedorFormularioGenerico)`
  gap: 14px;
  padding-top: 16px;
`;

const Campo = styled.label`
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: #3f3651;
  font-size: 12px;
  font-weight: 800;

  input {
    width: 100%;
    box-sizing: border-box;
    min-height: 40px;
    border: 1.5px solid rgba(83, 59, 143, 0.2);
    border-radius: 9px;
    padding: 8px 11px;
    font: inherit;
    font-size: 14px;
    font-weight: 500;
    color: #1a1a2e;
    background: #fff;

    &:focus {
      outline: none;
      border-color: var(--colorMorado);
      box-shadow: 0 0 0 3px rgba(83, 59, 143, 0.12);
    }

    @media (max-width: 600px) {
      font-size: 16px;
    }
  }
`;

const AyudaCampo = styled.small`
  color: #7c7591;
  font-size: 11px;
  font-weight: 500;
`;

const ErrorTexto = styled.div`
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(194, 48, 60, 0.08);
  color: #b4232c;
  font-size: 12px;
  font-weight: 600;
`;

const AccionesModal = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
`;

const BotonModal = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 38px;
  padding: 0 16px;
  border: 1.5px solid var(--colorMorado);
  border-radius: 9px;
  background: ${({ $secundario }) => ($secundario ? "#ffffff" : "var(--colorMorado)")};
  color: ${({ $secundario }) => ($secundario ? "var(--colorMorado)" : "#ffffff")};
  font: inherit;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  &:focus-visible {
    outline: 2px solid var(--colorMorado);
    outline-offset: 2px;
  }
`;

const inicialDeNombre = (nombre) =>
    String(nombre || "?").trim().charAt(0).toUpperCase() || "?";

/**
 * Botón selector junto al título "Mis Ahorros" para cambiar entre la cuenta
 * principal y cuentas de ahorro adicionales (ej. "Abuela"), así como crear,
 * editar o eliminar cuentas adicionales.
 */
export const SelectorCuentaAhorro = ({
    perfiles = [],
    perfilActivoId = null,
    onSeleccionar,
    onCrear,
    onEditar,
    onEliminar,
}) => {
    const [abierto, setAbierto] = useState(false);
    const [modalAbierto, setModalAbierto] = useState(false);
    const [perfilEditando, setPerfilEditando] = useState(null);
    const [nombre, setNombre] = useState("");
    const [descripcion, setDescripcion] = useState("");
    const [error, setError] = useState("");
    const [enviando, setEnviando] = useState(false);

    const wrapperRef = useRef(null);
    const idActivo = normalizarPerfilId(perfilActivoId);
    const perfilActivo = idActivo ? perfiles.find((p) => p.id === idActivo) || null : null;
    const etiquetaActiva = perfilActivo ? perfilActivo.nombre : NOMBRE_PERFIL_PRINCIPAL;

    useEffect(() => {
        if (!abierto) return undefined;
        const alHacerClicFuera = (evento) => {
            if (!wrapperRef.current?.contains(evento.target)) {
                setAbierto(false);
            }
        };
        const alPresionarTecla = (evento) => {
            if (evento.key === "Escape") {
                setAbierto(false);
            }
        };
        document.addEventListener("mousedown", alHacerClicFuera);
        document.addEventListener("keydown", alPresionarTecla);
        return () => {
            document.removeEventListener("mousedown", alHacerClicFuera);
            document.removeEventListener("keydown", alPresionarTecla);
        };
    }, [abierto]);

    const abrirModalCrear = () => {
        setAbierto(false);
        setPerfilEditando(null);
        setNombre("");
        setDescripcion("");
        setError("");
        setModalAbierto(true);
    };

    const abrirModalEditar = (perfil) => {
        setAbierto(false);
        setPerfilEditando(perfil);
        setNombre(perfil.nombre || "");
        setDescripcion(perfil.descripcion || "");
        setError("");
        setModalAbierto(true);
    };

    const cerrarModal = () => {
        if (enviando) return;
        setModalAbierto(false);
        setPerfilEditando(null);
        setError("");
    };

    const handleSeleccionar = (nuevoId) => {
        setAbierto(false);
        onSeleccionar?.(normalizarPerfilId(nuevoId));
    };

    const handleEliminar = (perfil) => {
        setAbierto(false);
        onEliminar?.(perfil);
    };

    const handleSubmit = async (evento) => {
        evento.preventDefault();
        const validacion = validarNombrePerfilAhorro(nombre, perfiles, perfilEditando?.id);
        if (!validacion.valido) {
            setError(validacion.error);
            return;
        }

        setEnviando(true);
        setError("");
        try {
            if (perfilEditando) {
                await onEditar?.(perfilEditando.id, {
                    nombre: validacion.nombre,
                    descripcion: descripcion.trim(),
                });
            } else {
                await onCrear?.({
                    nombre: validacion.nombre,
                    descripcion: descripcion.trim(),
                });
            }
            setModalAbierto(false);
            setPerfilEditando(null);
        } catch (err) {
            console.error("Error al guardar cuenta de ahorro:", err);
            setError("No se pudo guardar la cuenta. Intenta de nuevo.");
        } finally {
            setEnviando(false);
        }
    };

    return (
        <Wrapper ref={wrapperRef}>
            <BotonSelector
                type="button"
                $abierto={abierto}
                $esSecundaria={Boolean(perfilActivo)}
                aria-expanded={abierto}
                aria-haspopup="menu"
                aria-label={`Cuenta de ahorro actual: ${etiquetaActiva}. Cambiar o crear nueva cuenta`}
                title={perfilActivo ? `Viendo ahorros de ${etiquetaActiva}` : "Cambiar o crear cuenta de ahorro"}
                onClick={() => setAbierto((v) => !v)}
                data-tour="ahorros-cuentas"
            >
                <FaUser className="icono-cuenta" aria-hidden="true" />
                <span className="etiqueta">{etiquetaActiva}</span>
                <FaChevronDown className="flecha" aria-hidden="true" />
            </BotonSelector>

            {abierto && (
                <Menu role="menu" aria-label="Cuentas de ahorro">
                    <TituloSeccion>Cuentas de ahorro</TituloSeccion>
                    <Lista>
                        <FilaCuenta $activa={!idActivo}>
                            <OpcionCuenta
                                type="button"
                                role="menuitemradio"
                                aria-checked={!idActivo}
                                onClick={() => handleSeleccionar(null)}
                            >
                                <AvatarCuenta $activa={!idActivo}>
                                    <FaUser aria-hidden="true" />
                                </AvatarCuenta>
                                <InfoCuenta $activa={!idActivo}>
                                    <strong>{NOMBRE_PERFIL_PRINCIPAL}</strong>
                                    <small>Tus ahorros principales</small>
                                </InfoCuenta>
                                {!idActivo && <IconoCheck aria-hidden="true" />}
                            </OpcionCuenta>
                        </FilaCuenta>

                        {perfiles.map((perfil) => {
                            const activa = perfil.id === idActivo;
                            return (
                                <FilaCuenta key={perfil.id} $activa={activa}>
                                    <OpcionCuenta
                                        type="button"
                                        role="menuitemradio"
                                        aria-checked={activa}
                                        onClick={() => handleSeleccionar(perfil.id)}
                                    >
                                        <AvatarCuenta $activa={activa}>
                                            {inicialDeNombre(perfil.nombre)}
                                        </AvatarCuenta>
                                        <InfoCuenta $activa={activa}>
                                            <strong>{perfil.nombre}</strong>
                                            {perfil.descripcion && <small>{perfil.descripcion}</small>}
                                        </InfoCuenta>
                                        {activa && <IconoCheck aria-hidden="true" />}
                                    </OpcionCuenta>

                                    {(onEditar || onEliminar) && (
                                        <AccionesCuenta>
                                            {onEditar && (
                                                <BtnIconoAccion
                                                    type="button"
                                                    aria-label={`Editar ${perfil.nombre}`}
                                                    title={`Editar ${perfil.nombre}`}
                                                    onClick={() => abrirModalEditar(perfil)}
                                                >
                                                    <FaPen aria-hidden="true" />
                                                </BtnIconoAccion>
                                            )}
                                            {onEliminar && (
                                                <BtnIconoAccion
                                                    type="button"
                                                    $peligro
                                                    aria-label={`Eliminar ${perfil.nombre}`}
                                                    title={`Eliminar ${perfil.nombre}`}
                                                    onClick={() => handleEliminar(perfil)}
                                                >
                                                    <FaTrash aria-hidden="true" />
                                                </BtnIconoAccion>
                                            )}
                                        </AccionesCuenta>
                                    )}
                                </FilaCuenta>
                            );
                        })}
                    </Lista>

                    {onCrear && (
                        <>
                            <Separador />
                            <BotonNuevaCuenta type="button" onClick={abrirModalCrear}>
                                <FaPlus aria-hidden="true" />
                                Nueva cuenta
                            </BotonNuevaCuenta>
                        </>
                    )}
                </Menu>
            )}

            <ModalGenerico
                isOpen={modalAbierto}
                onClose={cerrarModal}
                encabezado={
                    <ModalEncabezado
                        icon={<FaUsers />}
                        title={perfilEditando ? "Editar cuenta de ahorro" : "Nueva cuenta de ahorro"}
                        description={
                            perfilEditando
                                ? "Actualiza el nombre o la nota de esta cuenta."
                                : "Lleva un registro independiente de ahorros (por ejemplo, para tu abuela o un fondo aparte)."
                        }
                    />
                }
            >
                <FormularioModal as="form" onSubmit={handleSubmit}>
                    <Campo>
                        Nombre de la cuenta
                        <input
                            type="text"
                            value={nombre}
                            onChange={(e) => {
                                setNombre(e.target.value);
                                if (error) setError("");
                            }}
                            maxLength={MAX_NOMBRE_PERFIL}
                            placeholder="Ej. Abuela, Mamá, Fondo casa..."
                            disabled={enviando}
                        />
                    </Campo>

                    <Campo>
                        Descripción (opcional)
                        <input
                            type="text"
                            value={descripcion}
                            onChange={(e) => setDescripcion(e.target.value)}
                            maxLength={MAX_DESCRIPCION_PERFIL}
                            placeholder="Ej. Dinero que le gestiono a mi abuela"
                            disabled={enviando}
                        />
                        <AyudaCampo>
                            Sus tablas, metas, historial y vista anual se guardan por separado de tus ahorros principales.
                        </AyudaCampo>
                    </Campo>

                    {error && <ErrorTexto role="alert">{error}</ErrorTexto>}

                    <AccionesModal>
                        <BotonModal type="button" $secundario onClick={cerrarModal} disabled={enviando}>
                            Cancelar
                        </BotonModal>
                        <BotonModal type="submit" disabled={enviando || !nombre.trim()}>
                            <FaCheck aria-hidden="true" />
                            {enviando ? "Guardando..." : (perfilEditando ? "Guardar cambios" : "Crear cuenta")}
                        </BotonModal>
                    </AccionesModal>
                </FormularioModal>
            </ModalGenerico>
        </Wrapper>
    );
};
