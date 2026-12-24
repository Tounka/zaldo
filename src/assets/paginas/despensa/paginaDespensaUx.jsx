import { useEffect, useRef, useState } from "react";
import styled, { keyframes } from "styled-components";
import {
    FaWarehouse,
    FaShoppingCart,
    FaUtensils,
    FaClipboardCheck,
    FaChartLine,
    FaPlus,
    FaRobot,
    FaFileCsv,
    FaBoxes,
} from "react-icons/fa";
import { AREAS_DESPENSA, colorArea } from "./areasYCategorias";
import { useAppStore } from "../../stores/useAppStore";
import { useEnVivo } from "../../stores/useEnVivo";
import { useDespensaEnVivo } from "../../stores/useEscuchas";
import {
    escucharHistorialComprasDespensa,
    escucharHistorialMovimientosDespensa,
    obtenerMesKey,
    marcarNecesarioDespensa,
    registrarEntradaRapidaDespensa,
    registrarConsumoLoteDespensa,
    conciliarInventarioDespensa,
    registrarEntradaLoteIADespensa,
    guardarEdicionProductoCompleto,
    guardarAlimentoConstanteDespensa,
    eliminarAlimentoConstanteDespensa,
    registrarComidaDiariaDespensa,
    eliminarComidaDiariaDespensa,
    revertirConsumoDespensa,
} from "../../funciones/firebase/despensa";
import { precargarSonidos, sonar } from "../../funciones/sonidos";
import { centrarPestana } from "../../funciones/utils/desplazar";
import { avisarBreve, avisarError, avisarExito } from "../../funciones/utils/avisos";
import { EncabezadoPagina } from "../../componentes/genericos/encabezadoPagina";
import { MEDIA_MOVIL, MEDIA_RIEL } from "../../componentes/genericos/responsivoEstilos";

// Sub-componentes modulares
import { TabInventario } from "./tabs/TabInventario";
import { TabComidas } from "./tabs/TabComidas";
import { TabSuper } from "./tabs/TabSuper";
import { TabGastar } from "./tabs/TabGastar";
import { TabConciliacion } from "./tabs/TabConciliacion";
import { TabMetricas } from "./tabs/TabMetricas";
import { ModalEntradaRapida } from "./modales/ModalEntradaRapida";
import { BotonDatos, ModalDatos } from "../../componentes/Modales/ModalDatos";
import { exportarInventarioCSV } from "./exportarInventario";
import { ModalImportarIA } from "./modales/ModalImportarIA";
import { ModalEditarProducto } from "./modales/ModalEditarProducto";
import { TopoCargando } from "../../componentes/topo/TopoCargando";

const fadeUp = keyframes`
  from { opacity: 0; transform: translateY(16px); }
  to   { opacity: 1; transform: translateY(0); }
`;

const Pagina = styled.div`
  width: 100%;
  max-width: 960px;
  margin: 0 auto;
  min-height: 80dvh;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: env(safe-area-inset-bottom, 0px);
  animation: ${fadeUp} 0.4s ease;
  box-sizing: border-box;

  ${MEDIA_RIEL} { max-width: none; }

  @media (max-width: 480px) {
    gap: 12px;
  }
`;

const BtnPrimario = styled.button`
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  padding: 0 14px;
  border: 1px solid var(--colorMorado);
  border-radius: 11px;
  background: var(--colorMorado);
  color: white;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(83, 59, 143, 0.2);
  transition: 0.15s ease; transition-property: var(--animables);

  &:hover {
    background: var(--colorMoradoOscuro, #533b8f);
    transform: translateY(-1px);
    box-shadow: 0 4px 10px rgba(83, 59, 143, 0.3);
  }

  svg {
    font-size: 12px;
  }
`;

const Vistas = styled.nav`
  display: flex;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;

  &::-webkit-scrollbar { display: none; }

  /* En celular llega al borde para que se note que sigue. */
  ${MEDIA_MOVIL} {
    margin: 0 -12px;
    padding: 0 12px;
  }
`;

const ChipVista = styled.button`
  flex: 0 0 auto;
  min-height: 38px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 0 14px;
  border: 1px solid ${({ $activa }) => ($activa ? "var(--colorMorado)" : "rgba(83, 59, 143, .2)")};
  border-radius: 999px;
  background: ${({ $activa }) => ($activa ? "var(--colorMorado)" : "#fff")};
  color: ${({ $activa }) => ($activa ? "#fff" : "#433463")};
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color .15s ease, color .15s ease;

  svg { font-size: 12px; }

  &:hover { background: ${({ $activa }) => ($activa ? "var(--colorMorado)" : "#f2effd")}; }
  &:focus-visible { outline: 2px solid var(--colorMorado); outline-offset: -3px; }

  ${MEDIA_MOVIL} { min-height: 40px; }
`;

const BarraTabs = styled.nav`
  display: flex;
  align-items: center;
  gap: 6px;
  background: white;
  border: 1px solid rgba(83, 59, 143, 0.12);
  border-radius: 12px;
  padding: 6px;
  overflow-x: auto;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const TabBoton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 8px 15px;
  border: 1.5px solid ${({ $activo, $colorArea }) => ($activo ? ($colorArea || "var(--colorMorado)") : "transparent")};
  border-radius: 9px;
  background: ${({ $activo, $colorArea }) => ($activo ? ($colorArea || "var(--colorMorado)") : "transparent")};
  color: ${({ $activo }) => ($activo ? "#ffffff" : "#1a1a2e")};
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  box-shadow: ${({ $activo }) => ($activo ? "0 2px 8px rgba(0, 0, 0, 0.12)" : "none")};
  transition: 0.2s cubic-bezier(0.16, 1, 0.3, 1); transition-property: var(--animables);

  &:hover {
    background: ${({ $activo, $colorArea }) => ($activo ? ($colorArea || "var(--colorMorado)") : "rgba(83, 59, 143, 0.06)")};
    color: ${({ $activo, $colorArea }) => ($activo ? "#ffffff" : ($colorArea || "var(--colorMorado)"))};
    transform: translateY(-1px);
  }

  @media (max-width: 640px) {
    padding: 7px 11px;
    font-size: 12px;
  }
`;

const PantallaCarga = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  gap: 12px;
  color: #6b6484;
  font-weight: 600;
  background: white;
  border: 1px solid rgba(83, 59, 143, 0.1);
  border-radius: 12px;
`;

const STORAGE_KEY_AREA = "zaldo_despensa_area_activa";
const STORAGE_KEY_TAB = "zaldo_despensa_tab_activo";

const VISTAS_DESPENSA = [
    { id: "inventario", nombre: "Inventario", icono: <FaWarehouse aria-hidden="true" /> },
    { id: "comidas", nombre: "Comidas", icono: <FaUtensils aria-hidden="true" /> },
    { id: "super", nombre: "En el súper", icono: <FaShoppingCart aria-hidden="true" /> },
    { id: "gastar", nombre: "Gastar", icono: <FaBoxes aria-hidden="true" /> },
    { id: "conciliacion", nombre: "Conciliar", icono: <FaClipboardCheck aria-hidden="true" /> },
    { id: "metricas", nombre: "Métricas", icono: <FaChartLine aria-hidden="true" /> },
];

const SIN_HISTORIAL = [];

export const PaginaDespensaUx = () => {
    const usuario = useAppStore((state) => state.usuario);
    const uid = usuario?.uid;
    useDespensaEnVivo(uid);
    const despensa = useAppStore((state) => state.despensaPorUsuario[uid]);
    const cargando = !despensa;
    const catalogo = despensa?.catalogo || null;
    const inventario = despensa?.inventario || null;

    // Pestaña activa persistida en memoria
    const [tabActivo, setTabActivoState] = useState(() => {
        try {
            return localStorage.getItem(STORAGE_KEY_TAB) || "inventario";
        } catch {
            return "inventario";
        }
    });

    const setTabActivo = (nuevoTab) => {
        if (nuevoTab !== tabActivo) sonar("cambioVista");
        setTabActivoState(nuevoTab);
        try {
            localStorage.setItem(STORAGE_KEY_TAB, nuevoTab);
        } catch (e) {
            console.warn("Error guardando tab en localStorage:", e);
        }
    };

    // Área activa persistida en memoria (Despensa, Hogar, Baño, Aseo Personal, Todas)
    const [areaActiva, setAreaActivaState] = useState(() => {
        try {
            return localStorage.getItem(STORAGE_KEY_AREA) || "Todas";
        } catch {
            return "Todas";
        }
    });

    const setAreaActiva = (nuevaArea) => {
        setAreaActivaState(nuevaArea);
        try {
            localStorage.setItem(STORAGE_KEY_AREA, nuevaArea);
        } catch (e) {
            console.warn("Error guardando área en localStorage:", e);
        }
    };

    // Modal Entrada Rápida
    const [modalEntradaAbierto, setModalEntradaAbierto] = useState(false);
    const [productoAComprar, setProductoAComprar] = useState(null);

    // Modal Editar Producto
    const [modalEditarAbierto, setModalEditarAbierto] = useState(false);
    const [productoAEditar, setProductoAEditar] = useState(null);

    // Modal Importar con IA
    const [modalIAAbierto, setModalIAAbierto] = useState(false);
    const [modalDatosAbierto, setModalDatosAbierto] = useState(false);

    // Historial para pestaña de métricas
    const enMetricas = tabActivo === "metricas" && uid;
    const anioActual = new Date().getFullYear();
    const mesActual = obtenerMesKey(new Date());
    const comprasEnVivo = useEnVivo(
        enMetricas && `despensaCompras/${uid}/${anioActual}`,
        (alCambiar, alError) => escucharHistorialComprasDespensa(uid, anioActual, alCambiar, alError),
    );
    const movimientosEnVivo = useEnVivo(
        enMetricas && `despensaMovimientos/${uid}/${mesActual}`,
        (alCambiar, alError) => escucharHistorialMovimientosDespensa(uid, mesActual, alCambiar, alError),
    );

    // Los sonidos se sintetizan una vez; así el primer toque no suena tarde.
    useEffect(() => {
        precargarSonidos(["consumir", "agregarCarrito", "quitarCarrito", "compra", "deshacer", "cambioVista"]);
    }, []);

    // Handlers de acciones principales
    const handleAbrirEntrada = (producto = null) => {
        setProductoAComprar(producto);
        setModalEntradaAbierto(true);
    };

    const handleAbrirEditar = (producto) => {
        setProductoAEditar(producto);
        setModalEditarAbierto(true);
    };

    const handleGuardarEdicionProducto = async (productoId, datos) => {
        if (!usuario?.uid) return;
        try {
            await guardarEdicionProductoCompleto(usuario.uid, {
                productoId,
                datos,
                catalogo,
            });
            avisarExito("¡Producto actualizado exitosamente!");
        } catch (error) {
            console.error("Error al guardar edición de producto:", error);
            avisarError("No se pudo actualizar el producto");
            throw error;
        }
    };

    const handleGuardarEntradaRapida = async (datos) => {
        if (!usuario?.uid) return;
        try {
            await registrarEntradaRapidaDespensa(usuario.uid, {
                ...datos,
                catalogo,
            });
            avisarExito("¡Producto ingresado a la despensa!", { sonido: "compra" });
        } catch (error) {
            console.error("Error al guardar entrada:", error);
            avisarError("Ocurrió un error al guardar");
            throw error;
        }
    };

    const handleImportarIA = async (datos) => {
        if (!usuario?.uid) return;
        try {
            await registrarEntradaLoteIADespensa(usuario.uid, {
                ...datos,
                catalogo,
            });
            avisarExito(`¡Se importaron ${datos.items.length} productos a tu despensa!`, { sonido: "compra" });
        } catch (error) {
            console.error("Error al importar ticket IA:", error);
            avisarError("No se pudo importar el ticket");
            throw error;
        }
    };

    const handleConfirmarGasto = async (consumos, motivo) => {
        if (!usuario?.uid) return;
        try {
            await registrarConsumoLoteDespensa(usuario.uid, {
                consumos,
                motivo,
                catalogo,
            });
            avisarExito("¡Consumo registrado exitosamente!", { sonido: "consumir" });
            setTabActivo("inventario");
        } catch (error) {
            console.error("Error al registrar gasto:", error);
            avisarError("No se pudo registrar el consumo");
            throw error;
        }
    };

    /*
     * "Usé 1" desde la tarjeta del inventario. Los toques se encadenan y cada uno
     * parte del catálogo que dejó el anterior, para no descontar de más.
     */
    const catalogoVigente = () => useAppStore.getState().despensaPorUsuario[uid]?.catalogo;
    const colaConsumoRef = useRef(Promise.resolve());

    /* Va a la misma cola que "Usé 1" para partir siempre del catálogo más nuevo. */
    const handleDeshacerConsumo = (movimientos) => {
        const tarea = colaConsumoRef.current.then(async () => {
            await revertirConsumoDespensa(usuario.uid, {
                movimientos,
                catalogo: catalogoVigente(),
            });
        });
        colaConsumoRef.current = tarea.catch(() => {});
        return tarea.catch((error) => {
            console.error("Error al deshacer consumo:", error);
            avisarError("No se pudo deshacer el consumo");
        });
    };

    const handleConsumoRapido = (productoId, presentacionId) => {
        if (!usuario?.uid) return;
        const tarea = colaConsumoRef.current.then(async () => {
            const catalogoActual = catalogoVigente();
            const producto = catalogoActual?.productos?.[productoId];
            const presentacion = producto?.presentaciones?.[presentacionId];
            const stock = Number(presentacion?.stockActual || 0);
            if (!presentacion || stock <= 0) return;

            // Con menos de 1 (medio kilo, por ejemplo) se descuenta lo que queda.
            const cantidad = Math.min(1, stock);
            const res = await registrarConsumoLoteDespensa(usuario.uid, {
                consumos: [{ productoId, presentacionId, cantidad }],
                motivo: "Consumo rápido",
                catalogo: catalogoActual,
            });
            avisarBreve(`−${cantidad} ${presentacion.nombre} · ${producto.nombre}`, {
                sonido: "consumir",
                deshacer: () => handleDeshacerConsumo(res.movimientos),
            });
        });
        colaConsumoRef.current = tarea.catch(() => {});
        return tarea.catch((error) => {
            console.error("Error en consumo rápido:", error);
            avisarError("No se pudo descontar el producto");
        });
    };

    const handleConfirmarComprasSuper = async (compras, tienda) => {
        if (!usuario?.uid) return;
        try {
            // Un solo ticket y una sola escritura: antes era una compra por
            // producto y, si una fallaba, las anteriores ya se habían guardado.
            await registrarEntradaLoteIADespensa(usuario.uid, {
                items: compras.map((item) => ({
                    producto: item.nombre,
                    productoId: item.productoId,
                    presentacionId: item.presentacionId,
                    presentacion: item.presentacion?.nombre || "",
                    cantidad: Number(item.cantidad || 1),
                    unidad: item.presentacion?.unidad || "pz",
                    costoTotal: Number(item.precioTotal || (item.cantidad * item.precioUnitario)),
                    buenPrecio: Number(item.buenPrecio || 0),
                    area: item.area,
                    categoria: item.categoria,
                    icono: item.esNuevo ? item.imagen : null,
                })),
                tienda: tienda || "",
                metodoCaptura: "super",
                catalogo,
            });
            avisarExito(`¡Se registraron ${compras.length} compras en tu despensa!`, { sonido: "compra" });
            setTabActivo("inventario");
        } catch (error) {
            console.error("Error al registrar compras de súper:", error);
            avisarError("No se pudieron registrar las compras");
            throw error;
        }
    };

    const handleAplicarConciliacion = async (ajustes) => {
        if (!usuario?.uid) return;
        try {
            const res = await conciliarInventarioDespensa(usuario.uid, {
                ajustes,
                catalogo,
            });
            if (res) {
                avisarExito("¡Despensa conciliada correctamente!", { sonido: "conciliar" });
            }
        } catch (error) {
            console.error("Error al conciliar despensa:", error);
            avisarError("Error al conciliar inventario");
            throw error;
        }
    };

    const handleAlternarNecesario = async (productoId, nuevoEstado) => {
        if (!usuario?.uid) return;
        try {
            if (nuevoEstado) sonar("necesario");
            await marcarNecesarioDespensa(usuario.uid, productoId, nuevoEstado, catalogo);
        } catch (error) {
            console.error("Error al alternar necesario:", error);
            avisarError("No se pudo actualizar el producto");
        }
    };

    const handleRegistrarComida = async (datosComida) => {
        if (!usuario?.uid) return;
        try {
            await registrarComidaDiariaDespensa(usuario.uid, {
                comida: datosComida,
                catalogo,
            });
            avisarExito("¡Comida registrada exitosamente!", { sonido: "comida" });
        } catch (error) {
            console.error("Error al registrar comida:", error);
            avisarError("No se pudo registrar la comida");
            throw error;
        }
    };

    const handleEliminarComida = async ({ comidaId, mesKey, revertirInventario }) => {
        if (!usuario?.uid) return;
        try {
            await eliminarComidaDiariaDespensa(usuario.uid, {
                comidaId,
                mesKey,
                revertirInventario,
                catalogo,
            });
            avisarExito("Comida eliminada del historial");
        } catch (error) {
            console.error("Error al eliminar comida:", error);
            avisarError("No se pudo eliminar la comida");
            throw error;
        }
    };

    const handleGuardarAlimentoConstante = async (alimento) => {
        if (!usuario?.uid) return;
        try {
            await guardarAlimentoConstanteDespensa(usuario.uid, alimento, catalogo);
            avisarExito("¡Alimento frecuente guardado!");
        } catch (error) {
            console.error("Error al guardar alimento frecuente:", error);
            avisarError("No se pudo guardar el alimento");
            throw error;
        }
    };

    const handleEliminarAlimentoConstante = async (alimentoId) => {
        if (!usuario?.uid) return;
        try {
            await eliminarAlimentoConstanteDespensa(usuario.uid, alimentoId, catalogo);
            avisarExito("Alimento frecuente eliminado");
        } catch (error) {
            console.error("Error al eliminar alimento frecuente:", error);
            avisarError("No se pudo eliminar el alimento");
            throw error;
        }
    };

    return (
        <Pagina>
            <EncabezadoPagina titulo="Despensa">
                <BotonDatos onClick={() => setModalDatosAbierto(true)} />
                <BtnPrimario
                    data-tour="despensa-entrada"
                    type="button"
                    onClick={() => handleAbrirEntrada()}
                    title="Registrar entrada de producto"
                >
                    <FaPlus /> Entrada
                </BtnPrimario>
            </EncabezadoPagina>

            <Vistas data-tour="despensa-vistas" aria-label="Vistas de la despensa">
                {VISTAS_DESPENSA.map(({ id, nombre, icono }) => (
                    <ChipVista
                        key={id}
                        type="button"
                        data-tour={id === "comidas" ? "despensa-comidas" : undefined}
                        $activa={tabActivo === id}
                        aria-current={tabActivo === id ? "page" : undefined}
                        onClick={(evento) => {
                            setTabActivo(id);
                            centrarPestana(evento.currentTarget);
                        }}
                    >
                        {icono} {nombre}
                    </ChipVista>
                ))}
            </Vistas>

            {/* Barra de navegación por ÁREAS (solo en inventario y compras) */}
            {(tabActivo === "inventario" || tabActivo === "super") && (
                <BarraTabs data-tour="despensa-areas">
                    <TabBoton
                        type="button"
                        $activo={areaActiva === "Todas"}
                        onClick={() => setAreaActiva("Todas")}
                    >
                        Todas
                    </TabBoton>

                    {AREAS_DESPENSA.map((areaNombre) => {
                        const color = colorArea(areaNombre);
                        const estaActivo = areaActiva === areaNombre;
                        return (
                            <TabBoton
                                key={areaNombre}
                                type="button"
                                $activo={estaActivo}
                                $colorArea={color}
                                onClick={() => setAreaActiva(areaNombre)}
                            >
                                <span
                                    style={{
                                        width: 8,
                                        height: 8,
                                        borderRadius: "50%",
                                        backgroundColor: estaActivo ? "#ffffff" : color,
                                        display: "inline-block",
                                        transition: "background 0.2s ease",
                                    }}
                                />
                                {areaNombre}
                            </TabBoton>
                        );
                    })}
                </BarraTabs>
            )}

            {/* Contenido principal según pestaña activa */}
            {cargando ? (
                <PantallaCarga>
                    <TopoCargando tamano={120} />
                    <span>Cargando tu despensa...</span>
                </PantallaCarga>
            ) : (
                <>
                    {tabActivo === "inventario" && (
                        <TabInventario
                            catalogo={catalogo}
                            areaActiva={areaActiva}
                            setAreaActiva={setAreaActiva}
                            onAbrirEntrada={handleAbrirEntrada}
                            onAbrirEditar={handleAbrirEditar}
                            onAlternarNecesario={handleAlternarNecesario}
                            onIrAGastar={() => setTabActivo("gastar")}
                            onConsumoRapido={handleConsumoRapido}
                        />
                    )}

                    {tabActivo === "comidas" && (
                        <TabComidas
                            catalogo={catalogo}
                            inventario={inventario}
                            onRegistrarComida={handleRegistrarComida}
                            onEliminarComida={handleEliminarComida}
                            onGuardarAlimentoConstante={handleGuardarAlimentoConstante}
                            onEliminarAlimentoConstante={handleEliminarAlimentoConstante}
                            uid={uid}
                        />
                    )}

                    {tabActivo === "super" && (
                        <TabSuper
                            catalogo={catalogo}
                            areaSeleccionada={areaActiva}
                            setAreaSeleccionada={setAreaActiva}
                            onAbrirEntrada={handleAbrirEntrada}
                            onConfirmarCompras={handleConfirmarComprasSuper}
                        />
                    )}

                    {tabActivo === "gastar" && (
                        <TabGastar
                            catalogo={catalogo}
                            onConfirmarGasto={handleConfirmarGasto}
                        />
                    )}

                    {tabActivo === "conciliacion" && (
                        <TabConciliacion
                            catalogo={catalogo}
                            onAplicarConciliacion={handleAplicarConciliacion}
                        />
                    )}

                    {tabActivo === "metricas" && (
                        <TabMetricas
                            catalogo={catalogo}
                            historialCompras={comprasEnVivo.datos || SIN_HISTORIAL}
                            historialMovimientos={movimientosEnVivo.datos || SIN_HISTORIAL}
                            cargandoMovimientos={comprasEnVivo.cargando || movimientosEnVivo.cargando}
                        />
                    )}
                </>
            )}

            {/* Modal de Entrada Rápida (3 datos indispensables) */}
            <ModalEntradaRapida
                abierto={modalEntradaAbierto}
                onClose={() => {
                    setModalEntradaAbierto(false);
                    setProductoAComprar(null);
                }}
                onGuardar={handleGuardarEntradaRapida}
                catalogo={catalogo}
                productoPreseleccionado={productoAComprar}
            />

            {/* Modal de Edición de Producto y Presentaciones */}
            <ModalEditarProducto
                abierto={modalEditarAbierto}
                onClose={() => {
                    setModalEditarAbierto(false);
                    setProductoAEditar(null);
                }}
                onGuardar={handleGuardarEdicionProducto}
                producto={productoAEditar}
            />

            {/* Modal de Importación de Ticket con IA */}
            <ModalImportarIA
                abierto={modalIAAbierto}
                onClose={() => setModalIAAbierto(false)}
                onImportar={handleImportarIA}
                catalogo={catalogo}
            />

            <ModalDatos
                isOpen={modalDatosAbierto}
                onClose={() => setModalDatosAbierto(false)}
                titulo="Datos de despensa"
                cargar={[
                    {
                        id: "ticket-ia",
                        titulo: "Ticket de compra con IA",
                        descripcion: "Pega el JSON generado por la IA para registrar varias compras a la vez.",
                        icono: <FaRobot />,
                        onClick: () => setModalIAAbierto(true),
                    },
                ]}
                descargar={[
                    {
                        id: "exportar-csv",
                        titulo: "Exportar inventario (CSV)",
                        descripcion: "Una fila por presentación con área, categoría, existencias, precio y valor. Se abre en Excel o Sheets.",
                        icono: <FaFileCsv />,
                        onClick: () => exportarInventarioCSV(catalogo),
                        deshabilitado: !catalogo?.productos,
                        textoAccion: "Descargar",
                    },
                ]}
            />
        </Pagina>
    );
};
