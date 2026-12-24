import { useState, useMemo, useEffect } from "react";
import styled from "styled-components";
import {
    FaSearch,
    FaTimes,
    FaCheck,
    FaMinus,
    FaPlus,
    FaArrowRight,
    FaArrowLeft,
    FaCheckCircle,
    FaStore,
    FaCartPlus,
} from "react-icons/fa";
import {
    ESTRUCTURA_AREAS,
    TODAS_LAS_CATEGORIAS_INTERNAS,
    resolverAreaYCategoria,
    colorCategoriaInterna,
} from "../areasYCategorias";
import { detectarIconoProducto, resolverImagenProducto, usarImagenGenerica } from "../iconosDespensa";
import { coincideBusqueda, normalizarTexto as normalizar } from "../busqueda";
import { derivarResumenProducto } from "../../../funciones/firebase/despensa";
import { sonar } from "../../../funciones/sonidos";
import { Topo } from "../../../componentes/topo/Topo";

/*
 * El carrito vive en sessionStorage: la pestaña se desmonta al cambiar de vista
 * y antes se perdía lo que llevabas seleccionado a media compra. Se guarda sin
 * el objeto `producto` (grande y cambia al comprar); lo demás basta para
 * mostrar el paso 2 y registrar la compra.
 */
const STORAGE_KEY_CARRITO = "zaldo_despensa_carrito_v1";

const leerCarrito = () => {
    try {
        const guardado = JSON.parse(sessionStorage.getItem(STORAGE_KEY_CARRITO) || "null");
        if (guardado && typeof guardado.seleccionados === "object") return guardado;
    } catch {
        // Sin carrito guardado: se arranca vacío.
    }
    return { paso: 1, tienda: "", seleccionados: {} };
};

const guardarCarrito = (carrito) => {
    try {
        if (!Object.keys(carrito.seleccionados).length && !carrito.tienda) {
            sessionStorage.removeItem(STORAGE_KEY_CARRITO);
        } else {
            sessionStorage.setItem(STORAGE_KEY_CARRITO, JSON.stringify(carrito));
        }
    } catch {
        // Solo se pierde la persistencia; el carrito sigue en memoria.
    }
};

const aItemCarrito = (item) => {
    const { presentacion } = item;
    const copia = { ...item };
    delete copia.producto;
    return {
        ...copia,
        presentacion: presentacion ? { nombre: presentacion.nombre, unidad: presentacion.unidad } : null,
    };
};

/* Milisegundos de un Timestamp de Firestore (o de lo que haya quedado en caché). */
const aMilis = (valor) => valor?.toMillis?.() ?? (valor?.seconds ? valor.seconds * 1000 : 0);

const Contenedor = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  padding-bottom: 90px;
`;

const BarraBusqueda = styled.div`
  position: relative;
  width: 100%;

  svg.lupa {
    position: absolute;
    left: 14px;
    top: 50%;
    transform: translateY(-50%);
    color: #6b6484;
  }

  svg.borrar {
    position: absolute;
    right: 14px;
    top: 50%;
    transform: translateY(-50%);
    color: #999;
    cursor: pointer;
  }
`;

const InputBuscador = styled.input`
  width: 100%;
  height: 46px;
  padding: 0 40px;
  background: #ffffff;
  border: 1px solid rgba(83, 59, 143, 0.2);
  border-radius: 12px;
  font-size: 14px;
  color: #1a1a2e;
  box-sizing: border-box;
  transition: 0.15s ease; transition-property: var(--animables);

  &:focus {
    outline: none;
    border-color: var(--colorMorado);
    box-shadow: 0 0 0 3px rgba(83, 59, 143, 0.08);
  }
`;

const IndicadorPaso = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #ffffff;
  border: 1px solid rgba(83, 59, 143, 0.12);
  border-radius: 12px;
  padding: 12px 16px;
  box-shadow: 0 1px 3px rgba(83, 59, 143, 0.03);
`;

const TextoPaso = styled.div`
  display: flex;
  flex-direction: column;

  strong {
    font-size: 14px;
    color: #1a1a2e;
    font-weight: 700;
  }

  span {
    font-size: 12px;
    color: #6b6484;
  }
`;

const BadgePaso = styled.div`
  padding: 4px 12px;
  background: ${({ $activo }) => ($activo ? "var(--colorMorado)" : "rgba(83, 59, 143, 0.08)")};
  color: ${({ $activo }) => ($activo ? "#ffffff" : "var(--colorMorado)")};
  font-size: 12px;
  font-weight: 700;
  border-radius: 20px;
`;

const CarruselCategorias = styled.div`
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 4px;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const ChipCategoria = styled.button`
  padding: 6px 14px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  border: 1px solid ${({ $color, $activo }) => ($activo ? $color : "rgba(83, 59, 143, 0.15)")};
  background: ${({ $color, $activo }) => ($activo ? $color : "#ffffff")};
  color: ${({ $activo }) => ($activo ? "#ffffff" : "#6b6484")};
  transition: 0.15s ease; transition-property: var(--animables);

  &:hover {
    background: ${({ $color, $activo }) => ($activo ? $color : "rgba(83, 59, 143, 0.06)")};
  }
`;

/* ─── Lista de lo que falta en casa ─── */
const PanelFaltantes = styled.section`
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 14px;
  border: 1px solid rgba(211, 84, 0, 0.22);
  background: linear-gradient(180deg, rgba(243, 156, 18, 0.08), rgba(243, 156, 18, 0.02));
`;

const CabeceraFaltantes = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;

  h3 {
    margin: 0;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    font-weight: 800;
    color: #8a3b00;
  }

  small {
    font-weight: 600;
    color: #a0643a;
  }
`;

const BotonLlenarCarrito = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 36px;
  padding: 0 14px;
  border: none;
  border-radius: 9px;
  background: #d35400;
  color: #ffffff;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;

  &:hover:not(:disabled) {
    background: #b84a00;
  }

  &:disabled {
    background: rgba(211, 84, 0, 0.35);
    cursor: default;
  }
`;

const ListaFaltantes = styled.div`
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 2px;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const ChipFaltante = styled.button`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  max-width: 220px;
  min-height: 44px;
  padding: 6px 12px 6px 6px;
  border-radius: 12px;
  border: 1.5px solid ${({ $enCarrito }) => ($enCarrito ? "var(--colorMorado)" : "rgba(211, 84, 0, 0.25)")};
  background: ${({ $enCarrito }) => ($enCarrito ? "rgba(83, 59, 143, 0.08)" : "#ffffff")};
  text-align: left;
  cursor: pointer;

  img {
    width: 32px;
    height: 32px;
    object-fit: contain;
    flex-shrink: 0;
  }

  span {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  strong {
    font-size: 12.5px;
    color: #211b38;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  small {
    font-size: 11px;
    font-weight: 700;
    color: ${({ $enCarrito }) => ($enCarrito ? "var(--colorMorado)" : "#b84a00")};
  }
`;

/* ─── Paso 1: Grid de selección para el súper ─── */
const GridSeleccion = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 12px;

  @media (min-width: 600px) {
    grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  }
`;

const BotonAgregarNuevo = styled.button`
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 48px;
  padding: 10px 14px;
  border: 1.5px dashed #2f7d54;
  border-radius: 12px;
  background: rgba(47, 125, 84, 0.06);
  color: #1f5a3b;
  font-size: 13.5px;
  text-align: left;
  cursor: pointer;

  svg {
    flex-shrink: 0;
  }

  > span {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  small {
    font-size: 11.5px;
    color: #4d7a60;
  }

  &:hover {
    background: rgba(47, 125, 84, 0.12);
  }
`;

const TarjetaSeleccionable = styled.div`
  position: relative;
  background: ${({ $seleccionado }) => ($seleccionado ? "rgba(83, 59, 143, 0.05)" : "#ffffff")};
  border: 1.5px solid ${({ $seleccionado }) => ($seleccionado ? "var(--colorMorado)" : "rgba(83, 59, 143, 0.12)")};
  border-radius: 14px;
  padding: 14px 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 8px;
  cursor: pointer;
  box-shadow: ${({ $seleccionado }) => ($seleccionado ? "0 4px 14px rgba(83, 59, 143, 0.15)" : "0 1px 3px rgba(83, 59, 143, 0.03)")};
  transition: 0.2s ease; transition-property: var(--animables);
  user-select: none;

  &:hover {
    transform: translateY(-2px);
    border-color: var(--colorMorado);
    box-shadow: 0 4px 12px rgba(83, 59, 143, 0.1);
  }

  img {
    width: 68px;
    height: 68px;
    object-fit: contain;
    filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.12));
  }

  h5 {
    margin: 0;
    font-size: 13px;
    font-weight: 800;
    color: #211b38;
    line-height: 1.2;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  span.enCasa {
    font-size: 11px;
    font-weight: 700;
  }

  span.precioRef {
    font-size: 11px;
    font-weight: 700;
    font-family: 'SF Mono', 'Fira Code', monospace;
    color: #2f7d54;
    background: rgba(47, 125, 84, 0.1);
    padding: 3px 8px;
    border-radius: 6px;
  }
`;

const CheckBadge = styled.div`
  position: absolute;
  top: 8px;
  right: 8px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--colorMorado);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  box-shadow: 0 2px 6px rgba(83, 59, 143, 0.35);
`;

const BarraFlotanteInferior = styled.div`
  position: fixed;
  bottom: 0;
  left: var(--anchoRiel, 0px);
  right: 0;
  background: #ffffff;
  border-top: 1px solid rgba(83, 59, 143, 0.12);
  padding: 12px 20px calc(12px + env(safe-area-inset-bottom, 0px));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  box-shadow: 0 -4px 16px rgba(83, 59, 143, 0.08);
  z-index: 100;

  @media (max-width: 480px) {
    padding: 10px 14px calc(10px + env(safe-area-inset-bottom, 0px));
    gap: 10px;
  }
`;

const BotonContinuar = styled.button`
  height: 44px;
  padding: 0 20px;
  background: var(--colorMorado);
  color: #ffffff;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  white-space: nowrap;
  box-shadow: 0 2px 8px rgba(83, 59, 143, 0.25);
  transition: 0.15s ease; transition-property: var(--animables);

  @media (max-width: 480px) {
    padding: 0 14px;
    font-size: 13px;
  }

  &:hover:not(:disabled) {
    background: var(--colorMoradoOscuro, #533b8f);
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(83, 59, 143, 0.35);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    box-shadow: none;
  }
`;

const BotonVolver = styled.button`
  height: 40px;
  padding: 0 14px;
  background: transparent;
  color: #6b6484;
  border: 1px solid rgba(83, 59, 143, 0.2);
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  align-self: flex-start;
  transition: 0.15s ease; transition-property: var(--animables);

  &:hover {
    background: rgba(83, 59, 143, 0.05);
    color: var(--colorMorado);
  }
`;

/* ─── Paso 2: Ajuste de cantidades y precios en el súper ─── */
const CampoTienda = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  background: #ffffff;
  border: 1px solid rgba(83, 59, 143, 0.15);
  border-radius: 10px;
  padding: 8px 12px;

  svg {
    color: var(--colorMorado);
    font-size: 14px;
  }

  input {
    flex: 1;
    border: none;
    font-size: 13px;
    color: #1a1a2e;
    background: transparent;

    &:focus {
      outline: none;
    }
  }
`;

const ListaCompras = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const FilaSuper = styled.div`
  background: #ffffff;
  border: 1px solid rgba(83, 59, 143, 0.12);
  border-radius: 14px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-shadow: 0 1px 3px rgba(83, 59, 143, 0.03);

  @media (min-width: 640px) {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
`;

const InfoSuperItem = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;

  img {
    width: 52px;
    height: 52px;
    object-fit: contain;
    flex-shrink: 0;
  }

  div.textos {
    display: flex;
    flex-direction: column;
    gap: 2px;

    strong {
      font-size: 14px;
      color: #211b38;
      font-weight: 700;
    }

    small {
      font-size: 12px;
      color: #6b6484;
    }
  }
`;

const ControlesCompra = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;

  @media (max-width: 640px) {
    width: 100%;
    justify-content: space-between;
  }
`;

const ControlStepper = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  background: #ffffff;
  border: 1px solid rgba(83, 59, 143, 0.15);
  border-radius: 8px;
  padding: 3px 6px;
`;

const BotonStep = styled.button`
  width: 28px;
  height: 28px;
  border-radius: 6px;
  border: 1px solid rgba(83, 59, 143, 0.2);
  background: #ffffff;
  color: var(--colorMorado);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 11px;
  transition: 0.15s ease; transition-property: var(--animables);

  &:hover {
    background: var(--colorMorado);
    color: #ffffff;
    border-color: var(--colorMorado);
  }
`;

const InputCantidad = styled.input`
  width: 40px;
  border: none;
  background: transparent;
  text-align: center;
  font-size: 14px;
  font-weight: 700;
  font-family: 'SF Mono', 'Fira Code', monospace;
  color: #1a1a2e;

  &:focus {
    outline: none;
  }
`;

const CajaPrecioHoy = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  background: #fbfbfe;
  border: 1px solid rgba(83, 59, 143, 0.18);
  border-radius: 8px;
  padding: 4px 8px;

  span.simbolo {
    font-weight: 700;
    color: #6b6484;
    font-size: 13px;
  }

  input {
    width: 65px;
    border: none;
    background: transparent;
    font-size: 14px;
    font-weight: 700;
    font-family: 'SF Mono', 'Fira Code', monospace;
    color: #1a1a2e;

    &:focus {
      outline: none;
    }
  }
`;

const SemaforoBadge = styled.div`
  font-size: 11px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 6px;
  background: ${({ $tipo }) =>
    $tipo === "bueno" ? "rgba(47, 125, 84, 0.12)" :
    $tipo === "caro" ? "rgba(192, 57, 43, 0.12)" :
    "rgba(83, 59, 143, 0.08)"};
  color: ${({ $tipo }) =>
    $tipo === "bueno" ? "#2f7d54" :
    $tipo === "caro" ? "#c0392b" :
    "#6b6484"};
`;

const SubtotalTexto = styled.div`
  font-size: 13px;
  font-weight: 700;
  font-family: 'SF Mono', 'Fira Code', monospace;
  color: #1a1a2e;
  white-space: nowrap;
`;

const EstadoVacio = styled.div`
  text-align: center;
  padding: 40px 20px;
  color: #6b6484;
  background: #ffffff;
  border-radius: 16px;
  border: 1px dashed #cbc7e2;

  svg {
    font-size: 36px;
    color: #cbc7e2;
    margin-bottom: 12px;
  }

  p {
    margin: 0;
    font-size: 14px;
  }
`;

const formatearPesos = (n) => Number(n || 0).toLocaleString("es-MX", { style: "currency", currency: "MXN" });

export const TabSuper = ({
    catalogo,
    onConfirmarCompras,
    areaSeleccionada = "Todas",
}) => {
    const [carritoInicial] = useState(leerCarrito);
    const [paso, setPaso] = useState(() => (
        Object.keys(carritoInicial.seleccionados).length ? carritoInicial.paso : 1
    ));
    const [busqueda, setBusqueda] = useState("");
    const [categoriaSeleccionada, setCategoriaSeleccionada] = useState("Todas");
    const [seleccionados, setSeleccionados] = useState(carritoInicial.seleccionados); // { [key]: itemCompra }
    const [tienda, setTienda] = useState(carritoInicial.tienda || "");
    const [guardando, setGuardando] = useState(false);

    useEffect(() => {
        guardarCarrito({ paso, tienda, seleccionados });
    }, [paso, tienda, seleccionados]);

    // Extraer lista plana de productos y presentaciones
    const itemsSuper = useMemo(() => {
        if (!catalogo?.productos) return [];
        const lista = [];

        Object.values(catalogo.productos).forEach((prod) => {
            if (prod.activo === false) return;
            const { area, categoria } = resolverAreaYCategoria(prod);
            const presentaciones = Object.values(prod.presentaciones || {}).filter((pr) => pr.activa !== false);
            const resumen = derivarResumenProducto(prod);
            // Lo que hay en casa viaja con cada tarjeta para decidir en el pasillo.
            const enCasa = {
                enCasa: resumen.resumenStock,
                estadoStock: resumen.estadoStock,
                necesario: Boolean(prod.necesario),
                falta: resumen.faltante,
            };

            if (!presentaciones.length) {
                lista.push({
                    key: `${prod.id}_base`,
                    productoId: prod.id,
                    presentacionId: null,
                    producto: prod,
                    presentacion: null,
                    nombre: prod.nombre,
                    nombreCompleto: prod.nombre,
                    area,
                    categoria,
                    imagen: resolverImagenProducto(prod),
                    ultimoPrecio: 0,
                    buenPrecio: 0,
                    ultimaCompra: 0,
                    ...enCasa,
                });
            } else {
                presentaciones.forEach((pres) => {
                    lista.push({
                        key: `${prod.id}_${pres.id}`,
                        productoId: prod.id,
                        presentacionId: pres.id,
                        producto: prod,
                        presentacion: pres,
                        nombre: prod.nombre,
                        nombreCompleto: `${prod.nombre} (${pres.nombre})`,
                        area,
                        categoria,
                        imagen: resolverImagenProducto({ ...prod, imagen: pres.imagen || prod.imagen }),
                        ultimoPrecio: Number(pres.ultimoPrecioPagado || pres.precioAproximado || 0),
                        buenPrecio: Number(pres.buenPrecio || 0),
                        ultimaCompra: aMilis(pres.ultimaCompra),
                        ...enCasa,
                    });
                });
            }
        });

        return lista;
    }, [catalogo]);

    // Categorías disponibles según área
    const categoriasDisponibles = useMemo(() => {
        if (areaSeleccionada !== "Todas" && ESTRUCTURA_AREAS[areaSeleccionada]) {
            return ESTRUCTURA_AREAS[areaSeleccionada].categorias.map((c) => c.nombre);
        }
        return TODAS_LAS_CATEGORIAS_INTERNAS;
    }, [areaSeleccionada]);

    // Filtrar según área, categoría y texto
    const itemsFiltrados = useMemo(() => {
        return itemsSuper
            .filter((item) => {
                if (areaSeleccionada !== "Todas" && item.area !== areaSeleccionada) return false;
                if (categoriaSeleccionada !== "Todas" && item.categoria !== categoriaSeleccionada) return false;
                return coincideBusqueda(busqueda, item.nombreCompleto, item.categoria, item.area);
            })
            // Lo que falta en casa va primero; el resto conserva su orden.
            .sort((a, b) => Number(b.falta) - Number(a.falta));
    }, [itemsSuper, areaSeleccionada, categoriaSeleccionada, busqueda]);

    /*
     * Lista de compras: un renglón por producto que falta (agotado, bajo el
     * mínimo o con la campana). Se sugiere la presentación comprada más
     * recientemente, que suele ser la que se vuelve a llevar.
     */
    const faltantes = useMemo(() => {
        const porProducto = new Map();
        itemsSuper.forEach((item) => {
            if (!item.falta) return;
            if (areaSeleccionada !== "Todas" && item.area !== areaSeleccionada) return;
            const previo = porProducto.get(item.productoId);
            if (!previo || item.ultimaCompra > previo.ultimaCompra) porProducto.set(item.productoId, item);
        });
        return Array.from(porProducto.values()).sort((a, b) => a.nombre.localeCompare(b.nombre));
    }, [itemsSuper, areaSeleccionada]);

    /*
     * Lo que no está en el catálogo se agrega desde el buscador: antes había que
     * salir del súper y capturarlo aparte con Entrada rápida. El producto se
     * crea al confirmar la compra.
     */
    const itemNuevo = useMemo(() => {
        const nombre = busqueda.trim().replace(/\s+/g, " ");
        if (nombre.length < 2) return null;
        const clave = normalizar(nombre);
        const existe = itemsSuper.some((item) => normalizar(item.nombre) === clave);
        if (existe) return null;
        const { area, categoria } = resolverAreaYCategoria({ nombre });
        const nombreFormateado = nombre.charAt(0).toUpperCase() + nombre.slice(1);
        return {
            key: `nuevo_${clave}`,
            productoId: null,
            presentacionId: null,
            presentacion: null,
            nombre: nombreFormateado,
            nombreCompleto: nombreFormateado,
            area,
            categoria,
            imagen: detectarIconoProducto(nombre, categoria),
            ultimoPrecio: 0,
            buenPrecio: 0,
            esNuevo: true,
        };
    }, [busqueda, itemsSuper]);

    const nuevosEnCarrito = Object.values(seleccionados).filter((item) => item.esNuevo);

    // Alternar selección de producto en Paso 1
    const toggleSeleccion = (item) => {
        sonar(seleccionados[item.key] ? "quitarCarrito" : "agregarCarrito");
        setSeleccionados((prev) => {
            const copia = { ...prev };
            if (copia[item.key]) {
                delete copia[item.key];
            } else {
                // Sugerir precio: buenPrecio si existe, sino ultimoPrecio
                const precioSugerido = item.buenPrecio > 0 ? item.buenPrecio : (item.ultimoPrecio || 0);
                copia[item.key] = {
                    ...aItemCarrito(item),
                    cantidad: 1,
                    precioUnitario: precioSugerido,
                };
            }
            return copia;
        });
    };

    const faltantesPendientes = faltantes.filter((item) => !seleccionados[item.key]);

    const agregarFaltantes = () => {
        if (!faltantesPendientes.length) return;
        sonar("llenarCarrito");
        setSeleccionados((prev) => {
            const copia = { ...prev };
            faltantesPendientes.forEach((item) => {
                copia[item.key] = {
                    ...aItemCarrito(item),
                    cantidad: 1,
                    precioUnitario: item.buenPrecio > 0 ? item.buenPrecio : (item.ultimoPrecio || 0),
                };
            });
            return copia;
        });
    };

    const textoFaltante = (item) => {
        if (item.estadoStock === "agotado") return "Agotado";
        if (item.estadoStock === "bajo") return `Quedan ${item.enCasa}`;
        return "Marcado con campana";
    };

    /*
     * El campo guarda el texto tal cual mientras se escribe: antes un campo
     * vacío saltaba a 1 al instante y en el celular no se podía borrar para
     * escribir "3". Se normaliza al salir del campo.
     */
    const escribirCantidad = (key, valor) => {
        setSeleccionados((prev) => (prev[key] ? { ...prev, [key]: { ...prev[key], cantidad: valor } } : prev));
    };

    const normalizarCantidad = (key) => {
        setSeleccionados((prev) => {
            const item = prev[key];
            if (!item) return prev;
            const num = Number(item.cantidad);
            return { ...prev, [key]: { ...item, cantidad: num > 0 ? Math.round(num * 100) / 100 : 1 } };
        });
    };

    const actualizarCantidad = (key, delta) => {
        setSeleccionados((prev) => {
            const item = prev[key];
            if (!item) return prev;
            const actual = Number(item.cantidad || 1);
            const nueva = Math.max(0.1, Math.round((actual + delta) * 10) / 10);
            return {
                ...prev,
                [key]: { ...item, cantidad: nueva },
            };
        });
    };

    const actualizarPrecio = (key, nuevoPrecio) => {
        setSeleccionados((prev) => {
            const item = prev[key];
            if (!item) return prev;
            return {
                ...prev,
                [key]: { ...item, precioUnitario: nuevoPrecio },
            };
        });
    };

    const totalSeleccionados = Object.keys(seleccionados).length;

    // Calcular monto total de la compra en Paso 2
    const totalCompraEstimada = useMemo(() => {
        return Object.values(seleccionados).reduce((acc, item) => {
            const cant = Number(item.cantidad || 1);
            const prec = Number(item.precioUnitario || 0);
            return acc + (cant * prec);
        }, 0);
    }, [seleccionados]);

    const handleConfirmarCompras = async () => {
        const compras = Object.values(seleccionados).map((item) => ({
            ...item,
            cantidad: Number(item.cantidad || 1),
            precioUnitario: Number(item.precioUnitario || 0),
            precioTotal: Math.round((Number(item.cantidad || 1) * Number(item.precioUnitario || 0)) * 100) / 100,
        }));

        if (!compras.length) return;

        setGuardando(true);
        try {
            if (onConfirmarCompras) {
                await onConfirmarCompras(compras, tienda);
            }
            setSeleccionados({});
            setPaso(1);
        } catch (error) {
            console.error("Error al registrar compras del súper:", error);
        } finally {
            setGuardando(false);
        }
    };

    return (
        <Contenedor>
            {/* Header indicador del paso */}
            <IndicadorPaso>
                <TextoPaso>
                    <strong>
                        {paso === 1
                            ? "Toca lo que vas a comprar"
                            : "Confirma cantidades y precios"}
                    </strong>
                </TextoPaso>
                <BadgePaso $activo={paso === 2}>
                    Paso {paso} de 2
                </BadgePaso>
            </IndicadorPaso>

            {paso === 1 ? (
                <>
                    {/* Buscador */}
                    <BarraBusqueda>
                        <FaSearch className="lupa" />
                        <InputBuscador
                            type="text"
                            placeholder="Buscar producto para el súper..."
                            value={busqueda}
                            onChange={(e) => setBusqueda(e.target.value)}
                        />
                        {busqueda && <FaTimes className="borrar" onClick={() => setBusqueda("")} />}
                    </BarraBusqueda>

                    {/* Categorías internas del área seleccionada */}
                    <CarruselCategorias>
                        <ChipCategoria
                            type="button"
                            $color="var(--colorMorado, #6c5ce7)"
                            $activo={categoriaSeleccionada === "Todas"}
                            onClick={() => setCategoriaSeleccionada("Todas")}
                        >
                            Todas las categorías
                        </ChipCategoria>
                        {categoriasDisponibles.map((cat) => (
                            <ChipCategoria
                                key={cat}
                                type="button"
                                $color={colorCategoriaInterna(cat, areaSeleccionada)}
                                $activo={categoriaSeleccionada === cat}
                                onClick={() => setCategoriaSeleccionada(cat)}
                            >
                                {cat}
                            </ChipCategoria>
                        ))}
                    </CarruselCategorias>

                    {faltantes.length > 0 && !busqueda && (
                        <PanelFaltantes aria-label="Lo que falta en casa">
                            <CabeceraFaltantes>
                                <h3>
                                    <Topo estado="senalando" tamano={44} />
                                    Te falta
                                    <small>
                                        {faltantes.length} {faltantes.length === 1 ? "producto" : "productos"}
                                    </small>
                                </h3>
                                <BotonLlenarCarrito
                                    type="button"
                                    onClick={agregarFaltantes}
                                    disabled={!faltantesPendientes.length}
                                >
                                    <FaCartPlus />
                                    {faltantesPendientes.length ? "Agregar todo al carrito" : "Todo en el carrito"}
                                </BotonLlenarCarrito>
                            </CabeceraFaltantes>
                            <ListaFaltantes>
                                {faltantes.map((item) => {
                                    const enCarrito = Boolean(seleccionados[item.key]);
                                    return (
                                        <ChipFaltante
                                            key={item.key}
                                            type="button"
                                            $enCarrito={enCarrito}
                                            onClick={() => toggleSeleccion(item)}
                                            aria-pressed={enCarrito}
                                            title={enCarrito ? "Quitar del carrito" : "Agregar al carrito"}
                                        >
                                            <img src={item.imagen} alt="" onError={usarImagenGenerica} />
                                            <span>
                                                <strong>{item.nombreCompleto}</strong>
                                                <small>{enCarrito ? "✓ En el carrito" : textoFaltante(item)}</small>
                                            </span>
                                        </ChipFaltante>
                                    );
                                })}
                            </ListaFaltantes>
                        </PanelFaltantes>
                    )}

                    {itemNuevo && !seleccionados[itemNuevo.key] && (
                        <BotonAgregarNuevo
                            type="button"
                            onClick={() => {
                                toggleSeleccion(itemNuevo);
                                setBusqueda("");
                            }}
                        >
                            <FaPlus />
                            <span>
                                <span>Agregar <strong>«{itemNuevo.nombre}»</strong> al carrito</span>
                                <small>Producto nuevo · {itemNuevo.categoria}</small>
                            </span>
                        </BotonAgregarNuevo>
                    )}

                    {nuevosEnCarrito.length > 0 && (
                        <CarruselCategorias>
                            {nuevosEnCarrito.map((item) => (
                                <ChipCategoria
                                    key={item.key}
                                    type="button"
                                    $color="#2f7d54"
                                    $activo
                                    onClick={() => toggleSeleccion(item)}
                                    title="Quitar del carrito"
                                >
                                    Nuevo: {item.nombre} <FaTimes />
                                </ChipCategoria>
                            ))}
                        </CarruselCategorias>
                    )}

                    {/* Grid de productos seleccionables (idéntico a TabGastar) */}
                    {itemsFiltrados.length === 0 ? (
                        <EstadoVacio>
                            <Topo estado="excavando" tamano={130} />
                            <p>
                                {itemNuevo
                                    ? "Aún no lo tienes registrado. Agrégalo con el botón de arriba."
                                    : "No se encontraron productos en esta categoría."}
                            </p>
                        </EstadoVacio>
                    ) : (
                        <GridSeleccion>
                            {itemsFiltrados.map((item) => {
                                const estaSeleccionado = !!seleccionados[item.key];
                                return (
                                    <TarjetaSeleccionable
                                        key={item.key}
                                        $seleccionado={estaSeleccionado}
                                        onClick={() => toggleSeleccion(item)}
                                    >
                                        {estaSeleccionado && (
                                            <CheckBadge>
                                                <FaCheck />
                                            </CheckBadge>
                                        )}
                                        <img
                                            src={item.imagen}
                                            alt={item.nombreCompleto}
                                            onError={usarImagenGenerica}
                                        />
                                        <h5>{item.nombreCompleto}</h5>
                                        <span
                                            className="enCasa"
                                            style={{ color: item.falta ? "#b84a00" : "#6b6484" }}
                                        >
                                            En casa: {item.enCasa}
                                        </span>
                                        {item.buenPrecio > 0 ? (
                                            <span className="precioRef">
                                                Buen precio: ${item.buenPrecio}
                                            </span>
                                        ) : item.ultimoPrecio > 0 ? (
                                            <span className="precioRef">
                                                Último: ${item.ultimoPrecio}
                                            </span>
                                        ) : (
                                            <span className="precioRef" style={{ color: "#6b6484", background: "rgba(107, 100, 132, 0.1)" }}>
                                                Sin precio ref.
                                            </span>
                                        )}
                                    </TarjetaSeleccionable>
                                );
                            })}
                        </GridSeleccion>
                    )}

                    {/* Barra flotante inferior para avanzar */}
                    {totalSeleccionados > 0 && (
                        <BarraFlotanteInferior data-barra-fija>
                            <div>
                                <strong style={{ color: "var(--colorMorado)", fontSize: "14px" }}>
                                    {totalSeleccionados} {totalSeleccionados === 1 ? "producto" : "productos"} en carrito
                                </strong>
                            </div>
                            <BotonContinuar type="button" onClick={() => setPaso(2)}>
                                Continuar <FaArrowRight />
                            </BotonContinuar>
                        </BarraFlotanteInferior>
                    )}
                </>
            ) : (
                <>
                    {/* Paso 2: Configuración de compras y precios */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                        <BotonVolver type="button" onClick={() => setPaso(1)}>
                            <FaArrowLeft /> Volver a selección
                        </BotonVolver>

                        <CampoTienda>
                            <FaStore />
                            <input
                                type="text"
                                placeholder="Tienda (Walmart, Aurrera, Soriana...)"
                                value={tienda}
                                onChange={(e) => setTienda(e.target.value)}
                            />
                        </CampoTienda>
                    </div>

                    <ListaCompras>
                        {Object.values(seleccionados).map((item) => {
                            const cant = Number(item.cantidad || 1);
                            const precioHoy = Number(item.precioUnitario || 0);
                            const tieneBuenPrecio = item.buenPrecio > 0;
                            const subtotal = Math.round(cant * precioHoy * 100) / 100;

                            let tipoSemaforo = "neutral";
                            let textoSemaforo = "Sin precio ref.";

                            if (precioHoy > 0 && tieneBuenPrecio) {
                                const diff = (item.buenPrecio - precioHoy).toFixed(2);
                                if (precioHoy <= item.buenPrecio) {
                                    tipoSemaforo = "bueno";
                                    textoSemaforo = `¡Buen precio! (-$${Math.abs(diff)})`;
                                } else {
                                    tipoSemaforo = "caro";
                                    textoSemaforo = `Caro (+$${Math.abs(diff)})`;
                                }
                            } else if (tieneBuenPrecio) {
                                textoSemaforo = `Estándar: $${item.buenPrecio}`;
                            }

                            return (
                                <FilaSuper key={item.key}>
                                    <InfoSuperItem>
                                        <img
                                            src={item.imagen}
                                            alt={item.nombreCompleto}
                                            onError={usarImagenGenerica}
                                        />
                                        <div className="textos">
                                            <strong>{item.nombreCompleto}</strong>
                                            <small>{item.categoria} • {item.area}</small>
                                        </div>
                                    </InfoSuperItem>

                                    <ControlesCompra>
                                        {/* Stepper de Cantidad */}
                                        <ControlStepper>
                                            <BotonStep
                                                type="button"
                                                onClick={() => actualizarCantidad(item.key, -1)}
                                                disabled={Number(item.cantidad) <= 1}
                                            >
                                                <FaMinus />
                                            </BotonStep>
                                            <InputCantidad
                                                type="number"
                                                min="0.1"
                                                step="1"
                                                value={item.cantidad}
                                                onChange={(e) => escribirCantidad(item.key, e.target.value)}
                                                onBlur={() => normalizarCantidad(item.key)}
                                                inputMode="decimal"
                                            />
                                            <BotonStep
                                                type="button"
                                                onClick={() => actualizarCantidad(item.key, 1)}
                                            >
                                                <FaPlus />
                                            </BotonStep>
                                        </ControlStepper>

                                        {/* Precio Unitario Hoy */}
                                        <CajaPrecioHoy>
                                            <span className="simbolo">$</span>
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.5"
                                                placeholder="0.00"
                                                value={item.precioUnitario}
                                                inputMode="decimal"
                                                onChange={(e) => actualizarPrecio(item.key, e.target.value)}
                                            />
                                        </CajaPrecioHoy>

                                        {/* Semáforo comparador */}
                                        <SemaforoBadge $tipo={tipoSemaforo}>
                                            {textoSemaforo}
                                        </SemaforoBadge>

                                        {/* Subtotal */}
                                        <SubtotalTexto>
                                            Subtotal: {formatearPesos(subtotal)}
                                        </SubtotalTexto>
                                    </ControlesCompra>
                                </FilaSuper>
                            );
                        })}
                    </ListaCompras>

                    {/* Barra flotante inferior para confirmar compra */}
                    <BarraFlotanteInferior data-barra-fija>
                        <div>
                            <span style={{ fontSize: "12px", color: "#6b6484", display: "block" }}>
                                {totalSeleccionados} {totalSeleccionados === 1 ? "artículo" : "artículos"}
                            </span>
                            <strong style={{ fontSize: "16px", color: "#2f7d54" }}>
                                Total: {formatearPesos(totalCompraEstimada)}
                            </strong>
                        </div>
                        <BotonContinuar
                            type="button"
                            onClick={handleConfirmarCompras}
                            disabled={guardando || totalSeleccionados === 0}
                        >
                            <FaCheckCircle /> {guardando ? "Registrando..." : "Confirmar e ingresar"}
                        </BotonContinuar>
                    </BarraFlotanteInferior>
                </>
            )}
        </Contenedor>
    );
};
