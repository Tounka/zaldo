import { useCallback, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAppStore } from "../../stores/useAppStore";
import { useModalStore } from "../../stores/useModalStore";
import { interpretarCaptura } from "../../funciones/ia/interpretarCaptura";
import { CATEGORIAS_CAPTURA, TIPOS_CAPTURA } from "../../funciones/ia/contratoCaptura";
import { ErrorCapturaIA, solicitarCaptura } from "../../funciones/ia/solicitarCaptura";
import { RUTAS_ASISTENTE, TEMAS_CONSULTA } from "../../funciones/ia/contratoConsulta";
import { construirPanorama } from "../../funciones/ia/panorama/construirPanorama";
import {
  ErrorRespuestaAbierta,
  solicitarRespuestaAbierta,
} from "../../funciones/ia/panorama/solicitarRespuestaAbierta";
import { responderConsulta } from "../../funciones/ia/responderConsulta";
import { guardarPreferencias } from "../../funciones/firebase/preferencias";
import { responderCharla } from "../../funciones/ia/charlaGeneral";
import {
  admiteCorreccion,
  construirMensajeCorreccion,
  describirPendiente,
  fusionarCorreccion,
} from "../../funciones/ia/correccionCaptura";
import { avanceDeCategoria, sugerirPorHabito } from "../../funciones/ia/habitosCaptura";
import { cargarMovimientos } from "../../funciones/ia/cargarDatosConsulta";
import { haceMeses } from "../../funciones/ia/reglasConsulta";
import { seguimientosDeConsulta } from "../../funciones/ia/seguimientosConsulta";
import { elegirParaDeshacer, leerDeshacer } from "../../funciones/ia/deshacerCaptura";
import { historialParaIA, notaDeApp } from "../../funciones/ia/memoriaConversacion";
import {
  construirEmpresa,
  ESQUEMAS_TRABAJO,
  esquemaTrabajo,
  leerHoras,
  leerMonto,
  siguienteDatoTrabajo,
  SUGERENCIAS,
} from "../../funciones/ia/sugerencias/elegirSugerencia";
import {
  cargarSugerencia,
  descartarSugerencia,
  marcarSugerenciaOfrecida,
  posponerSugerencia,
} from "../../funciones/ia/sugerencias/cargarSugerencia";
import { guardarEmpresa, obtenerOAInicializarIngresosAnio } from "../../funciones/firebase/ingresos";
import {
  deshacerMovimiento,
  deshacerMovimientoEntreCuentas,
  puedeDeshacerse,
  registrarMovimiento,
  registrarMovimientoEntreCuentas,
} from "../../funciones/registrarMovimientos";
import {
  deshacerSalidaDespensa,
  obtenerCatalogoDespensa,
  registrarCompraDespensa,
  registrarSalidaDespensa,
} from "../../funciones/registrarCompraDespensa";
import { obtenerConteosCuentas, obtenerUltimaCuentaUsada, ordenarCategoriasPorUso } from "../../funciones/utils/preferenciasCaptura";
import { normalizarNombre } from "../../funciones/ia/interpretarAltas";
import { empleoDeIngresoSuelto, empleosActivos } from "../../funciones/ia/interpretarPagosEmpleo";
import {
  construirRegistroPagoEmpresa,
  construirRegistroPercepcion,
  cuentaDePercepcion,
  pagoEsperadoEmpresa,
  percepcionesQueAplican,
  siguientePeriodo,
} from "../../funciones/ingresosPercepciones";
import { deshacerPagoIngreso, registrarPagoIngreso } from "../../funciones/registrarPagoIngreso";
import { altaDeCuenta } from "../../funciones/firebase/cuentas";
import { altaDeInstitucion } from "../../funciones/firebase/instituciones";
import { tipoDeCuentaInput } from "../../funciones/utils/esqueletos";
import { formatearMonedaSegunPreferencia } from "../../funciones/utils/moneda";
import { fechaCortaLegible, fechaLocalISO } from "../../funciones/utils/fechas";

/*
 * Conversación del asistente de captura.
 *
 * La IA solo propone (interpretarCaptura ya validó cuentas, montos y fechas).
 * Lo que falte se pregunta aquí, una cosa a la vez, con opciones que se
 * pueden tocar o escribir. Nada se guarda sin un "Guardar" explícito, y el
 * guardado pasa por registrarMovimientos, el mismo camino que los modales.
 *
 * Una compra del súper ("compré 2 leches y detergente") llega como propuesta
 * "despensa": primero se confirman los productos y luego se propone el gasto
 * en la cuenta, que el usuario puede cancelar.
 *
 * Las preguntas ("¿en qué gasté más este mes?") llegan como `consulta`: la
 * IA solo dice qué se pregunta y responderConsulta calcula la respuesta con
 * los datos reales, en el navegador. Un reporte ("hazme un reporte de…")
 * llega igual, como consulta con tema "reporte", y se responde con una
 * tarjeta para verlo o descargarlo (reportes/generarReporte.js).
 *
 * Una foto (ticket o productos) viaja reducida junto al mensaje y se trata
 * igual que un texto: la IA propone y el usuario confirma.
 *
 * Las altas ("abre una cuenta Nómina en BBVA") llegan como propuestas
 * "institucion" y "cuenta", instituciones primero. Si a una cuenta le falta
 * institución, se pregunta antes de confirmar. Se guardan con altaDeInstitucion
 * y altaDeCuenta, las mismas funciones de los modales.
 *
 * Con acceso a la IA, al abrir el chat se puede ofrecer una sugerencia del día
 * (ia/sugerencias/): registrar el trabajo, agregar cuentas o anotar lo que
 * faltó. El trabajo se pregunta aquí mismo, paso a paso, y se guarda con
 * guardarEmpresa; una cuenta nueva se le pide a la IA como cualquier alta.
 *
 * El pago de un empleo ("ya me pagaron la quincena y los vales") llega como
 * "pagoEmpleo": va a Ingresos con su empresa y percepciones y se deposita en
 * la cuenta configurada del empleo (no en la que la IA crea ver), por
 * registrarPagoIngreso, el mismo camino del modal de Ingresos.
 *
 * Varias cosas en un mensaje ("gasté 200 en tacos, 80 de uber y pasé 500 a
 * ahorro") se confirman juntas con "Guardar todo"; a lo que le falte un dato
 * se le pregunta después. Si el mensaje además trae una pregunta, se contesta
 * al final, ya con lo guardado.
 *
 * Todo lo que se guarda entra a una pila: "deshaz", "borra los dos últimos",
 * "deshaz todo" o el botón Deshacer lo regresan (gastos, ingresos,
 * transferencias, pagos de tarjeta, pagos de empleo y salidas de despensa).
 *
 * A la IA le viaja una memoria corta de la conversación (memoriaConversacion.js)
 * y la sección abierta, para entender "otro igual pero de 300".
 *
 * La conversación vive solo en memoria: contiene datos financieros y no se
 * guarda en localStorage.
 */

const PASOS = {
  CUENTA: "cuenta",
  ORIGEN: "origen",
  DESTINO: "destino",
  CATEGORIA: "categoria",
  INSTITUCION: "institucion",
  CONFIRMAR: "confirmar",
  /* Respuesta escrita (nombre, monto, horas): no hay opciones que tocar salvo cancelar. */
  TEXTO: "texto",
  ESQUEMA: "esquema",
  CUENTA_PAGO: "cuentaPago",
  TIPO_CUENTA: "tipoCuenta",
  EMPLEO: "empleo",
};

const OPCION = {
  GUARDAR: "__guardar",
  EDITAR: "__editar",
  CANCELAR: "__cancelar",
  CREAR_INSTITUCION: "__crearInstitucion",
  POSPONER: "__posponer",
  DESCARTAR: "__descartar",
  NINGUNA: "__ninguna",
  SIN_PERCEPCIONES: "__sinPercepciones",
  CAMBIAR_CUENTA: "__cambiarCuenta",
  UNO_POR_UNO: "__unoPorUno",
};

const PALABRAS_SI = ["si", "sí", "ok", "va", "dale", "guardar", "guarda", "guardalo", "confirmar", "listo", "correcto"];
const PALABRAS_NO = ["no", "cancelar", "cancela", "olvidalo", "nada"];

const CATEGORIAS_POR_PREGUNTA = 8;
const LIMITE_MEMORIA = 24;

let contadorMensajes = 0;
const nuevoId = () => `m${Date.now()}-${++contadorMensajes}`;

const normalizar = (texto) => String(texto || "")
  .normalize("NFD")
  .replace(/[̀-ͯ]/g, "")
  .replace(/[¡!¿?.,]/g, "")
  .replace(/\s+/g, " ")
  .trim()
  .toLowerCase();

const mensajeBienvenida = () => ({
  id: nuevoId(),
  autor: "bot",
  /* El panel la dibuja como tarjeta (BienvenidaAsistente); el texto sigue en el historial. */
  tipo: "bienvenida",
  texto: "Hola, soy Elliot, tu asistente de Zaldo. Cuéntame qué gastaste, recibiste (incluido el pago de tu trabajo, con bonos y vales) o moviste entre cuentas, mándame la foto de un ticket, pídeme crear una cuenta o pregúntame por tus gastos, saldos, ahorros o despensa.",
});

const cuentasActivas = () => useAppStore.getState().cuentas
  .filter((cuenta) => cuenta?.id && cuenta.activo !== false);

// Siempre la versión del store: otro guardado pudo cambiar el saldo.
const cuentaVigente = (cuenta) => (cuenta
  ? useAppStore.getState().cuentas.find((actual) => actual.id === cuenta.id) || cuenta
  : null);

const etiquetaCategoria = (valor) => CATEGORIAS_CAPTURA
  .find((categoria) => categoria.value === valor)?.label || "Sin categoría";

const NOMBRE_TIPO = {
  [TIPOS_CAPTURA.GASTO]: "gasto",
  [TIPOS_CAPTURA.INGRESO]: "ingreso",
};

const institucionesActivas = () => (useAppStore.getState().instituciones || [])
  .filter((institucion) => institucion?.id && institucion.activo !== false);

/*
 * Institución de una cuenta por crear: la elegida en el chat o, si no, la que
 * se llame como dijo la IA. Se busca en el store en cada paso porque puede
 * haberse creado unos mensajes antes.
 */
const institucionDeCuenta = (propuesta) => {
  const instituciones = institucionesActivas();
  if (propuesta.institucionId) return instituciones.find((item) => item.id === propuesta.institucionId) || null;
  const buscado = normalizarNombre(propuesta.institucionNombre);
  return buscado ? instituciones.find((item) => normalizarNombre(item.nombre) === buscado) || null : null;
};

const NOMBRE_TIPO_CUENTA = Object.fromEntries(tipoDeCuentaInput.map(({ value, label }) => [value, label]));

const resumenInstitucion = (propuesta) => ({
  titulo: "Nueva institución",
  monto: "",
  tono: "transferencia",
  filas: [["Nombre", propuesta.nombre]],
  advertencias: propuesta.advertencias || [],
});

const resumenCuenta = (propuesta) => {
  const esCredito = propuesta.tipoDeCuenta === "credito";
  return {
    titulo: "Nueva cuenta",
    monto: "",
    tono: "transferencia",
    filas: [
      ["Nombre", propuesta.nombre],
      ["Tipo", NOMBRE_TIPO_CUENTA[propuesta.tipoDeCuenta]],
      ["Institución", institucionDeCuenta(propuesta)?.nombre || `${propuesta.institucionNombre} (nueva)`],
      ["Dinero disponible al momento", propuesta.esLiquida ? "Sí" : "No"],
      esCredito && propuesta.limiteDeCredito ? ["Límite", formatearMonedaSegunPreferencia(propuesta.limiteDeCredito)] : null,
      esCredito && propuesta.fechaDeCorte ? ["Día de corte", String(propuesta.fechaDeCorte)] : null,
      esCredito && propuesta.fechaLimiteDePago ? ["Día límite de pago", String(propuesta.fechaLimiteDePago)] : null,
    ].filter(Boolean),
    advertencias: [
      ...(propuesta.advertencias || []),
      "Empieza con saldo en $0; ajústalo desde Cuentas si ya tiene dinero.",
    ],
  };
};

/* Qué falta para poder confirmar. */
const PASO_POR_DATO_TRABAJO = {
  nombre: PASOS.TEXTO,
  esquema: PASOS.ESQUEMA,
  monto: PASOS.TEXTO,
  horas: PASOS.TEXTO,
  cuenta: PASOS.CUENTA_PAGO,
  confirmar: PASOS.CONFIRMAR,
};

const siguientePaso = (propuesta) => {
  if (["despensa", "salidaDespensa", "lecturaAmplia", "institucion", "sugerencia", "alcanceGastos", "deshacer", "lote"].includes(propuesta.accion)) return PASOS.CONFIRMAR;
  if (propuesta.accion === "trabajo") return PASO_POR_DATO_TRABAJO[siguienteDatoTrabajo(propuesta.trabajo)];
  // Ya con el tipo (y el nombre, si no es efectivo) se le pasa a la IA como un alta normal.
  if (propuesta.accion === "nuevaCuenta") return propuesta.tipo ? PASOS.TEXTO : PASOS.TIPO_CUENTA;
  if (propuesta.accion === "cuenta") {
    return institucionDeCuenta(propuesta) || propuesta.crearInstitucion ? PASOS.CONFIRMAR : PASOS.INSTITUCION;
  }

  if (propuesta.accion === "pagoEmpleo") {
    if (!propuesta.empresa) return PASOS.EMPLEO;
    if (!propuesta.soloPercepciones && !propuesta.monto) return PASOS.TEXTO;
    if (!propuesta.cuenta && !propuesta.cuentaRespondida) return PASOS.CUENTA_PAGO;
    return PASOS.CONFIRMAR;
  }

  if (propuesta.accion === "transferencia") {
    if (!propuesta.cuentaOrigen) return PASOS.ORIGEN;
    if (!propuesta.cuentaDestino) return PASOS.DESTINO;
    return PASOS.CONFIRMAR;
  }

  if (!propuesta.cuenta) return PASOS.CUENTA;
  if (!propuesta.valores.categoria && !propuesta.categoriaRespondida) return PASOS.CATEGORIA;
  return PASOS.CONFIRMAR;
};

/*
 * Valores finales para guardar: el pago a meses solo aplica a gastos con
 * crédito, y si la IA no lo dijo se usa la preferencia del usuario.
 */
const valoresFinales = (propuesta) => {
  const { valores } = propuesta;
  const cuenta = cuentaVigente(propuesta.cuenta);
  const esGastoCredito = valores.tipoDeMovimiento === TIPOS_CAPTURA.GASTO && cuenta?.tipoDeCuenta === "credito";
  const msiPorDefecto = useAppStore.getState().preferencias?.msiPorDefectoEnCredito;

  return {
    ...valores,
    pagoAMeses: esGastoCredito ? valores.pagoAMeses || (msiPorDefecto ? "msi" : "revolvente") : null,
  };
};

/*
 * Las advertencias sobre algo que se va a preguntar (cuenta, categoría) sobran
 * en el resumen: para entonces el usuario ya lo eligió.
 */
const advertenciasVigentes = (propuesta) => (propuesta.advertencias || [])
  .filter((texto) => !(propuesta.cuentaPreguntada && /cuenta|origen|destino/i.test(texto)))
  .filter((texto) => !(propuesta.categoriaRespondida && /categor/i.test(texto)));

const describirProducto = ({ cantidad, unidad, producto, presentacion }) => {
  const medida = unidad === "pz" ? `${cantidad} ×` : `${cantidad} ${unidad}`;
  return `${medida} ${producto}${presentacion ? ` (${presentacion})` : ""}`;
};

/* Lo que se va a crear se distingue de lo que entra a productos que ya tienes. */
const ETIQUETA_ESTADO_PRODUCTO = {
  nuevo: " · nuevo",
  presentacion_nueva: " · presentación nueva",
};

const cantidadLegible = (numero) => String(Math.round(Number(numero) * 100) / 100);

const resumenSalidaDespensa = (propuesta) => ({
  titulo: `Salida de despensa · ${propuesta.items.length} producto${propuesta.items.length === 1 ? "" : "s"}`,
  monto: "",
  tono: "despensa",
  filas: [
    ...propuesta.items.map((item) => [
      `−${cantidadLegible(item.cantidad)} ${item.producto} (${item.presentacion})`,
      `quedan ${cantidadLegible(item.stockAntes - item.cantidad)}`,
    ]),
    ["Motivo", propuesta.motivo],
  ],
  advertencias: propuesta.advertencias || [],
});

const resumenDespensa = (propuesta) => ({
  titulo: `Despensa · ${propuesta.items.length} producto${propuesta.items.length === 1 ? "" : "s"}`,
  monto: propuesta.totalTicket ? formatearMonedaSegunPreferencia(propuesta.totalTicket) : "",
  tono: "despensa",
  filas: [
    ...propuesta.items.map((item) => [
      `${describirProducto(item)}${ETIQUETA_ESTADO_PRODUCTO[item.estado] || ""}`,
      item.costoTotal ? formatearMonedaSegunPreferencia(item.costoTotal) : "",
    ]),
    propuesta.tienda ? ["Tienda", propuesta.tienda] : null,
    ["Fecha", propuesta.fecha === fechaLocalISO() ? "Hoy" : fechaCortaLegible(propuesta.fecha)],
  ].filter(Boolean),
  advertencias: propuesta.advertencias || [],
});

/*
 * Gasto que acompaña a una compra de despensa. Ya va con su categoría, así
 * que solo se pregunta la cuenta si la IA no la identificó.
 */
const gastoDeDespensa = (compra) => ({
  accion: "movimiento",
  cuenta: compra.cuenta,
  valores: {
    tipoDeMovimiento: TIPOS_CAPTURA.GASTO,
    monto: String(compra.totalTicket),
    categoria: "despensa",
    nota: compra.tienda ? `Súper ${compra.tienda}` : "Compra de despensa",
    fechaMovimiento: compra.fecha,
    esPersonal: false,
    esExtraordinario: false,
  },
  advertencias: [],
  categoriaRespondida: true,
});

const resumenTrabajo = ({ trabajo }) => {
  const esquema = esquemaTrabajo(trabajo.tipoEsquema);
  const cuenta = cuentasActivas().find((actual) => actual.id === trabajo.cuentaId);
  return {
    titulo: "Nuevo trabajo",
    monto: esquema.campoMonto ? `${formatearMonedaSegunPreferencia(trabajo[esquema.campoMonto])} ${esquema.unidad}` : "",
    tono: "ingreso",
    filas: [
      ["Nombre", trabajo.nombre],
      ["Forma de pago", esquema.etiqueta],
      trabajo.horasSemanales ? ["Horas por semana", String(trabajo.horasSemanales)] : null,
      ["Te depositan en", cuenta?.nombre || "Ninguna en especial"],
    ].filter(Boolean),
    advertencias: ["Bonos, RESICO y el color los puedes ajustar después en Ingresos."],
  };
};

/*
 * Con el empleo ya elegido: su cuenta (si el usuario no nombró otra), lo que
 * normalmente cobra (si no dijo cuánto) y las percepciones que tocan.
 */
const completarPagoConEmpleo = (propuesta, empresa) => {
  propuesta.empresa = empresa;
  if (!propuesta.cuentaExplicita) {
    propuesta.cuenta = cuentasActivas().find((cuenta) => cuenta.id === empresa.cuentaPorDefectoId) || null;
  }
  if (!propuesta.monto && !propuesta.soloPercepciones) {
    const esperado = pagoEsperadoEmpresa(empresa).total;
    if (esperado > 0) {
      propuesta.monto = Math.round(esperado * 100) / 100;
      propuesta.advertencias = [...(propuesta.advertencias || []), "No dijiste el monto: usé lo que normalmente cobras en este empleo."];
    }
  }
  if (!propuesta.soloPercepciones) {
    percepcionesQueAplican(empresa, propuesta.fecha, propuesta.registrosAnio || []).forEach((percepcion) => {
      if (propuesta.percepciones.some((fila) => fila.percepcion.id === percepcion.id) || !(Number(percepcion.monto) > 0)) return;
      propuesta.percepciones.push({ percepcion, monto: Number(percepcion.monto), cuentaId: cuentaDePercepcion(percepcion, empresa), sugerida: true });
    });
  }
};

/* Un percepción con cuenta propia (vales) va a la suya; las demás siguen al pago. */
const cuentaFinalPercepcion = (fila, propuesta) => fila.percepcion.cuentaId || propuesta.cuenta?.id || "";

const nombreCuenta = (id) => cuentasActivas().find((cuenta) => cuenta.id === id)?.nombre || "sin cuenta";

const totalPagoEmpleo = (propuesta) => (propuesta.soloPercepciones ? 0 : Number(propuesta.monto || 0))
  + propuesta.percepciones.reduce((suma, fila) => suma + Number(fila.monto || 0), 0);

const resumenPagoEmpleo = (propuesta) => ({
  titulo: propuesta.soloPercepciones ? `Percepción · ${propuesta.empresa.nombre}` : `Pago de ${propuesta.empresa.nombre}`,
  monto: `+${formatearMonedaSegunPreferencia(totalPagoEmpleo(propuesta))}`,
  tono: "ingreso",
  filas: [
    propuesta.soloPercepciones ? null : [
      propuesta.horas ? `Sueldo (${propuesta.horas} h)` : "Sueldo",
      `${formatearMonedaSegunPreferencia(propuesta.monto)} → ${propuesta.cuenta?.nombre || "sin cuenta"}`,
    ],
    ...propuesta.percepciones.map((fila) => [
      `${fila.percepcion.nombre}${fila.sugerida ? " · toca hoy" : ""}`,
      `${formatearMonedaSegunPreferencia(fila.monto)} → ${nombreCuenta(cuentaFinalPercepcion(fila, propuesta))}`,
    ]),
    ["Fecha", propuesta.fecha === fechaLocalISO() ? "Hoy" : fechaCortaLegible(propuesta.fecha)],
    propuesta.nota ? ["Nota", propuesta.nota] : null,
  ].filter(Boolean),
  advertencias: [
    ...(propuesta.advertencias || []),
    propuesta.percepciones.some((fila) => fila.sugerida)
      ? "Agregué las percepciones configuradas en tu empleo que tocan en esta fecha; si no llegaron, elige “Sin percepciones”."
      : "",
    propuesta.cuenta ? "" : "Sin cuenta, queda en Ingresos pero no mueve ningún saldo.",
  ].filter(Boolean),
});

/*
 * Respaldo: si la IA lo tomó como un ingreso suelto pero se lee como el pago
 * de un empleo, se trata como tal. La cuenta que la IA eligió solo se respeta
 * si el empleo no tiene una configurada.
 */
const pagoDesdeIngresoSuelto = (propuesta, texto, empresas, registrosAnio) => {
  if (propuesta.accion !== "movimiento" || propuesta.valores.tipoDeMovimiento !== TIPOS_CAPTURA.INGRESO) return null;
  const coincidencia = empleoDeIngresoSuelto(texto, propuesta.valores.nota, empresas);
  if (!coincidencia) return null;

  const pago = {
    accion: "pagoEmpleo",
    empresa: null,
    monto: Number(propuesta.valores.monto) || null,
    horas: null,
    fecha: propuesta.valores.fechaMovimiento,
    cuenta: propuesta.cuenta,
    cuentaExplicita: false,
    percepciones: [],
    soloPercepciones: false,
    nota: "",
    advertencias: [],
    empleos: empresas,
    registrosAnio,
  };
  if (coincidencia.empresa) {
    const tieneCuenta = cuentasActivas().some((cuenta) => cuenta.id === coincidencia.empresa.cuentaPorDefectoId);
    pago.cuentaExplicita = !tieneCuenta && Boolean(propuesta.cuenta);
    completarPagoConEmpleo(pago, coincidencia.empresa);
  }
  return pago;
};

/* Renglón corto de un registro: [qué es, monto]. Lo usan el resumen de varios y el de deshacer. */
const filaDeRegistro = (propuesta) => {
  const cuantos = (items) => `${items.length} producto${items.length === 1 ? "" : "s"}`;
  switch (propuesta.accion) {
    case "transferencia": {
      const destino = cuentaVigente(propuesta.cuentaDestino);
      const origen = cuentaVigente(propuesta.cuentaOrigen);
      return [
        `${destino?.tipoDeCuenta === "credito" ? "Pago de tarjeta" : "Transferencia"} · ${origen?.nombre || "falta el origen"} → ${destino?.nombre || "falta el destino"}`,
        formatearMonedaSegunPreferencia(propuesta.monto),
      ];
    }
    case "pagoEmpleo":
      return propuesta.empresa
        ? [`Pago de ${propuesta.empresa.nombre}`, `+${formatearMonedaSegunPreferencia(totalPagoEmpleo(propuesta))}`]
        : ["Pago de tu empleo · falta elegirlo", ""];
    case "despensa":
      return [`Despensa · ${cuantos(propuesta.items)}`, propuesta.totalTicket ? formatearMonedaSegunPreferencia(propuesta.totalTicket) : ""];
    case "salidaDespensa":
      return [`Salida de despensa · ${cuantos(propuesta.items)}`, ""];
    case "institucion":
      return [`Nueva institución · ${propuesta.nombre}`, ""];
    case "cuenta":
      return [`Nueva cuenta · ${propuesta.nombre}`, ""];
    case "trabajo":
      return [`Nuevo trabajo · ${propuesta.trabajo.nombre || ""}`, ""];
    default: {
      const { valores } = propuesta;
      const esGasto = valores.tipoDeMovimiento === TIPOS_CAPTURA.GASTO;
      return [
        [
          esGasto ? "Gasto" : "Ingreso",
          valores.nota || (valores.categoria ? etiquetaCategoria(valores.categoria) : ""),
          cuentaVigente(propuesta.cuenta)?.nombre || "falta la cuenta",
        ].filter(Boolean).join(" · "),
        `${esGasto ? "-" : "+"}${formatearMonedaSegunPreferencia(valores.monto)}`,
      ];
    }
  }
};

const ES_REGISTRO = ["movimiento", "transferencia", "pagoEmpleo", "despensa", "salidaDespensa", "institucion", "cuenta", "trabajo", "lote"];

/* Texto de un registro para la memoria de la conversación y para buscarlo al deshacer. */
const describirHecho = (propuesta) => {
  switch (propuesta.accion) {
    case "lote":
      return propuesta.propuestas.map(describirHecho).join(" / ");
    case "institucion":
      return `institución nueva: ${propuesta.nombre}`;
    case "cuenta":
      return `cuenta nueva: ${propuesta.nombre} (${propuesta.tipoDeCuenta})`;
    case "trabajo":
      return `empleo nuevo: ${propuesta.trabajo.nombre || ""}`;
    case "salidaDespensa":
      return `salida de despensa: ${propuesta.items.map((item) => `${cantidadLegible(item.cantidad)} ${item.producto}`).join(" | ")}`;
    case "pagoEmpleo":
      return propuesta.empresa ? describirPendiente(propuesta) : "pago de un empleo";
    default:
      return describirPendiente(propuesta);
  }
};

const resumenDeshacer = ({ entradas }) => ({
  titulo: entradas.length === 1 ? "Borrar registro" : `Borrar ${entradas.length} registros`,
  monto: "",
  tono: "gasto",
  filas: entradas.map((entrada) => entrada.fila),
  advertencias: ["Se borra y los saldos regresan a como estaban."],
});

/*
 * Revierte una entrada de la pila por el mismo camino con que se guardó.
 * @returns {{ sinSaldo: boolean, cuentas: object[] } | null} null si no se borró nada.
 */
const revertirEntrada = async (entrada, uid) => {
  const { datos } = entrada;

  if (entrada.tipo === "transferencia") {
    const resultado = await deshacerMovimientoEntreCuentas({ ...datos, uid });
    if (!resultado) return null;
    return resultado.sinSaldo
      ? { sinSaldo: true, cuentas: [] }
      : { sinSaldo: false, cuentas: [resultado.cuentaOrigen, resultado.cuentaDestino] };
  }

  if (entrada.tipo === "pagoEmpleo") {
    const { sinSaldo } = await deshacerPagoIngreso({ ...datos, uid });
    return { sinSaldo, cuentas: sinSaldo ? [] : datos.depositos.map(({ cuenta }) => cuentaVigente(cuenta)) };
  }

  if (entrada.tipo === "salidaDespensa") {
    await deshacerSalidaDespensa({ uid, movimientos: datos.movimientos });
    return { sinSaldo: false, cuentas: [] };
  }

  const cuenta = cuentasActivas().find((actual) => actual.id === datos.cuentaId);
  const resultado = cuenta ? await deshacerMovimiento({ movimiento: datos.movimiento, valores: datos.valores, cuenta, uid }) : null;
  if (!resultado) return null;
  return { sinSaldo: Boolean(resultado.sinSaldo), cuentas: resultado.cuenta ? [resultado.cuenta] : [] };
};

/* ── Varias cosas en un mensaje ── */

const estaLista = (propuesta) => siguientePaso(propuesta) === PASOS.CONFIRMAR;

const resumenLote = ({ propuestas }) => ({
  titulo: `${propuestas.length} registros`,
  monto: "",
  tono: "transferencia",
  filas: propuestas.map((propuesta) => {
    const [texto, monto] = filaDeRegistro(propuesta);
    return [estaLista(propuesta) || /falta/.test(texto) ? texto : `${texto} · falta un dato`, monto];
  }),
  advertencias: [
    ...new Set(propuestas.filter(estaLista).flatMap((propuesta) => (
      ["movimiento", "transferencia"].includes(propuesta.accion) ? advertenciasVigentes(propuesta) : propuesta.advertencias || []
    ))),
  ].slice(0, 4),
});

const textoLote = ({ propuestas }) => {
  const listas = propuestas.filter(estaLista).length;
  return listas === propuestas.length
    ? `Encontré ${propuestas.length} cosas por registrar. ¿Las guardo todas?`
    : `Encontré ${propuestas.length} cosas por registrar. ${listas} están completas; de las demás me falta un dato y te lo pregunto después.`;
};

const opcionesLote = ({ propuestas }) => {
  const listas = propuestas.filter(estaLista).length;
  return [
    { valor: OPCION.GUARDAR, etiqueta: listas === propuestas.length ? "Guardar todo" : `Guardar ${listas} listos`, tono: "principal" },
    { valor: OPCION.UNO_POR_UNO, etiqueta: "Revisar uno por uno", tono: "editar" },
    { valor: OPCION.CANCELAR, etiqueta: "Cancelar", tono: "cancelar" },
  ];
};

/* Sección de la app que está abierta, entre las que el asistente conoce. */
const pantallaDeRuta = (ruta) => Object.keys(RUTAS_ASISTENTE)
  .filter((conocida) => ruta === conocida || String(ruta || "").startsWith(`${conocida}/`))
  .sort((a, b) => b.length - a.length)[0] || null;

const construirResumen = (propuesta) => {
  if (propuesta.accion === "deshacer") return resumenDeshacer(propuesta);
  if (propuesta.accion === "lote") return resumenLote(propuesta);
  if (propuesta.accion === "pagoEmpleo") return resumenPagoEmpleo(propuesta);
  if (propuesta.accion === "trabajo") return resumenTrabajo(propuesta);
  if (propuesta.accion === "despensa") return resumenDespensa(propuesta);
  if (propuesta.accion === "salidaDespensa") return resumenSalidaDespensa(propuesta);
  if (propuesta.accion === "institucion") return resumenInstitucion(propuesta);
  if (propuesta.accion === "cuenta") return resumenCuenta(propuesta);

  if (propuesta.accion === "transferencia") {
    const destino = cuentaVigente(propuesta.cuentaDestino);
    return {
      titulo: destino?.tipoDeCuenta === "credito" ? "Pago de tarjeta" : "Transferencia",
      monto: formatearMonedaSegunPreferencia(propuesta.monto),
      tono: "transferencia",
      filas: [
        ["De", cuentaVigente(propuesta.cuentaOrigen)?.nombre],
        ["A", destino?.nombre],
        ["Fecha", !propuesta.fechaMovimiento || propuesta.fechaMovimiento === fechaLocalISO() ? "Hoy" : fechaCortaLegible(propuesta.fechaMovimiento)],
        propuesta.nota ? ["Nota", propuesta.nota] : null,
      ].filter(Boolean),
      advertencias: advertenciasVigentes(propuesta),
    };
  }

  const valores = valoresFinales(propuesta);
  const esGasto = valores.tipoDeMovimiento === TIPOS_CAPTURA.GASTO;
  const fecha = valores.fechaMovimiento === fechaLocalISO() ? "Hoy" : fechaCortaLegible(valores.fechaMovimiento);
  const etiquetas = [
    valores.pagoAMeses === "msi" ? "A meses sin intereses" : null,
    valores.esPersonal ? "Personal" : null,
    valores.esExtraordinario ? "Extraordinario" : null,
  ].filter(Boolean);

  return {
    titulo: esGasto ? "Gasto" : "Ingreso",
    monto: `${esGasto ? "-" : "+"}${formatearMonedaSegunPreferencia(valores.monto)}`,
    tono: esGasto ? "gasto" : "ingreso",
    filas: [
      ["Cuenta", cuentaVigente(propuesta.cuenta)?.nombre],
      ["Categoría", etiquetaCategoria(valores.categoria)],
      ["Fecha", fecha],
      valores.nota ? ["Nota", valores.nota] : null,
      etiquetas.length ? ["Detalle", etiquetas.join(" · ")] : null,
    ].filter(Boolean),
    advertencias: advertenciasVigentes(propuesta),
  };
};

const preferencias = () => useAppStore.getState().preferencias || {};

/*
 * Uso de cada cuenta: lo recordado en el navegador más los movimientos que ya
 * estén en caché, para que el orden sirva desde el primer día.
 */
const usoDeCuentas = () => {
  const uso = { ...obtenerConteosCuentas() };
  Object.values(useAppStore.getState().movimientos || {}).flat().forEach((movimiento) => {
    const id = movimiento?.cuentaAsociada;
    if (id) uso[id] = (Number(uso[id]) || 0) + 1;
  });
  return uso;
};

/*
 * Orden de las cuentas: la última usada primero (casi siempre es la que
 * sigue), luego las más usadas. En un gasto las tarjetas de crédito desempatan
 * hacia arriba; en un ingreso van al final, porque ahí casi nunca entra dinero.
 * El panel muestra solo las primeras y deja desplegar el resto.
 */
const opcionesCuentas = (excluirId, tipoDeMovimiento) => {
  const ultima = obtenerUltimaCuentaUsada();
  const uso = usoDeCuentas();
  const peso = (cuenta) => {
    const esCredito = cuenta.tipoDeCuenta === "credito";
    if (tipoDeMovimiento === TIPOS_CAPTURA.GASTO) return Number(esCredito);
    if (tipoDeMovimiento === TIPOS_CAPTURA.INGRESO) return -Number(esCredito);
    return 0;
  };
  const criterios = [
    (cuenta) => Number(cuenta.id === ultima),
    (cuenta) => Number(uso[cuenta.id]) || 0,
    peso,
  ];

  return [
    ...cuentasActivas()
      .filter((cuenta) => cuenta.id !== excluirId)
      .sort((a, b) => {
        for (const criterio of criterios) {
          const diferencia = criterio(b) - criterio(a);
          if (diferencia) return diferencia;
        }
        return 0;
      })
      .map((cuenta) => ({
        valor: cuenta.id,
        etiqueta: cuenta.nombre,
        icono: cuenta.tipoDeCuenta === "credito" ? "credito" : undefined,
      })),
    { valor: OPCION.CANCELAR, etiqueta: "Cancelar", tono: "cancelar" },
  ];
};

const categoriasPara = (propuesta) => CATEGORIAS_CAPTURA.filter((categoria) => (
  propuesta.valores.tipoDeMovimiento === TIPOS_CAPTURA.INGRESO || categoria.value !== "ingreso"
));

const opcionesCategorias = (propuesta) => [
  ...(preferencias().ordenarCategoriasPorUso === false
    ? categoriasPara(propuesta)
    : ordenarCategoriasPorUso(categoriasPara(propuesta)))
    .slice(0, CATEGORIAS_POR_PREGUNTA)
    .map((categoria) => ({ valor: categoria.value, etiqueta: categoria.label })),
  { valor: "", etiqueta: "Sin categoría", tono: "neutro" },
];

const OPCIONES_CONFIRMAR = [
  { valor: OPCION.GUARDAR, etiqueta: "Guardar", tono: "principal" },
  { valor: OPCION.EDITAR, etiqueta: "Editar en formulario", tono: "editar" },
  { valor: OPCION.CANCELAR, etiqueta: "Cancelar", tono: "cancelar" },
];

/*
 * Lo que el usuario configuró en /perfil, igual que en el formulario de alta
 * (agregaMovimiento.jsx): gasto personal por defecto, categoría por defecto y
 * abrir en la última cuenta. Lo que la IA entendió explícitamente manda.
 */
const aplicarPreferencias = (propuesta) => {
  if (propuesta.accion !== "movimiento") return;
  const prefs = preferencias();
  const { valores } = propuesta;
  const esGasto = valores.tipoDeMovimiento === TIPOS_CAPTURA.GASTO;

  if (esGasto && !propuesta.personalIndicado && prefs.gastoPersonalPorDefecto) valores.esPersonal = true;

  if (esGasto && !valores.categoria && !propuesta.categoriaRespondida
    && CATEGORIAS_CAPTURA.some((categoria) => categoria.value === prefs.categoriaPorDefecto)) {
    valores.categoria = prefs.categoriaPorDefecto;
  }

  if (!propuesta.cuenta && prefs.recordarUltimaCuenta) {
    const ultima = cuentasActivas().find((cuenta) => cuenta.id === obtenerUltimaCuentaUsada());
    if (ultima) {
      propuesta.cuenta = ultima;
      propuesta.advertencias = [
        ...(propuesta.advertencias || []).filter((texto) => !/cuenta/i.test(texto)),
        `Usé tu última cuenta (${ultima.nombre}), como indica tu perfil.`,
      ];
    }
  }
};

const MESES_HABITOS = 3;

const leFaltaAlgo = (propuesta) => propuesta.accion === "movimiento" && propuesta.valores.nota
  && (!propuesta.cuenta || (!propuesta.valores.categoria && !propuesta.categoriaRespondida));

/*
 * Lo que la IA dejó vacío se llena con lo que la persona suele hacer con ese
 * concepto (habitosCaptura.js). Va antes que las preferencias del perfil.
 */
const aplicarHabitos = (propuesta, historial) => {
  if (!leFaltaAlgo(propuesta) || !historial.length) return;
  const { valores } = propuesta;
  const habito = sugerirPorHabito({ nota: valores.nota, tipo: valores.tipoDeMovimiento, movimientos: historial });

  if (!valores.categoria && !propuesta.categoriaRespondida
    && valores.tipoDeMovimiento === TIPOS_CAPTURA.GASTO
    && CATEGORIAS_CAPTURA.some((categoria) => categoria.value === habito.categoria)) {
    valores.categoria = habito.categoria;
    propuesta.advertencias = [
      ...(propuesta.advertencias || []).filter((texto) => !/categor/i.test(texto)),
      `Lo puse en ${etiquetaCategoria(habito.categoria)}, como tus registros anteriores de “${valores.nota}”.`,
    ];
  }

  const cuenta = !propuesta.cuenta && cuentasActivas().find((actual) => actual.id === habito.cuentaId);
  if (cuenta) {
    propuesta.cuenta = cuenta;
    propuesta.advertencias = [
      ...(propuesta.advertencias || []).filter((texto) => !/cuenta/i.test(texto)),
      `Usé ${cuenta.nombre}, la cuenta que sueles usar para “${valores.nota}”.`,
    ];
  }
};

/* "Llevas $X en Comida este mes…" después de guardar un gasto. */
const fraseAvance = (valores, historial) => {
  const avance = avanceDeCategoria({
    categoria: valores.categoria,
    fechaISO: valores.fechaMovimiento,
    hoyISO: fechaLocalISO(),
    movimientos: historial,
  });
  if (!avance || avance.total <= Number(valores.monto)) return "";
  const antes = avance.mesPasado > 0
    ? `; el mes pasado a esta fecha llevabas ${formatearMonedaSegunPreferencia(avance.mesPasado)}`
    : "";
  return ` Llevas ${formatearMonedaSegunPreferencia(avance.total)} en ${etiquetaCategoria(valores.categoria)} este mes${antes}.`;
};

/*
 * Lectura amplia: cuando la lista fija de temas no alcanzó, se ofrece revisar
 * todos los módulos (panorama/construirPanorama.js). Si el siguiente mensaje
 * tampoco se pudo contestar, se revisa sin preguntar.
 */
const OPCIONES_LECTURA_AMPLIA = [
  { valor: OPCION.GUARDAR, etiqueta: "Revisa todos mis datos", tono: "principal" },
  { valor: OPCION.CANCELAR, etiqueta: "No, así está bien", tono: "cancelar" },
];

const CONFIANZA = { alta: "Alta", media: "Media", baja: "Baja" };

const resumenRespuestaAmplia = (resultado) => ({
  titulo: "Revisé todos tus datos",
  monto: "",
  tono: "transferencia",
  filas: [["Qué tan seguro estoy", CONFIANZA[resultado.confianza]]],
  puntos: resultado.hallazgos,
  advertencias: [
    ...resultado.faltantes,
    resultado.cifrasCalculadas ? "La respuesta incluye cálculos hechos a partir de tus cifras; revísalos." : "",
  ].filter(Boolean),
});

const OPCIONES_CONFIRMAR_ALTA = [
  { valor: OPCION.GUARDAR, etiqueta: "Crear", tono: "principal" },
  { valor: OPCION.CANCELAR, etiqueta: "Cancelar", tono: "cancelar" },
];

/* Instituciones para una cuenta nueva; si la IA nombró una que no existe, se ofrece crearla. */
const opcionesInstituciones = (propuesta) => [
  ...(propuesta.institucionNombre && !institucionDeCuenta(propuesta)
    ? [{ valor: OPCION.CREAR_INSTITUCION, etiqueta: `Crear ${propuesta.institucionNombre}`, tono: "principal" }]
    : []),
  ...institucionesActivas().map((institucion) => ({ valor: institucion.id, etiqueta: institucion.nombre })),
  { valor: OPCION.CANCELAR, etiqueta: "Cancelar", tono: "cancelar" },
];

const OPCIONES_CONFIRMAR_SALIDA = [
  { valor: OPCION.GUARDAR, etiqueta: "Descontar de la despensa", tono: "principal" },
  { valor: OPCION.CANCELAR, etiqueta: "Cancelar", tono: "cancelar" },
];

const OPCIONES_CONFIRMAR_DESPENSA = [
  { valor: OPCION.GUARDAR, etiqueta: "Agregar a la despensa", tono: "principal" },
  { valor: OPCION.CANCELAR, etiqueta: "Cancelar", tono: "cancelar" },
];

/* ── Sugerencias del día ── */

/* "Mis gastos": solo lo personal o todo. El valor es el de `alcanceGastosAsistente`. */
const OPCIONES_ALCANCE_GASTOS = [
  { valor: "personal", etiqueta: "Solo personales", tono: "principal" },
  { valor: "todos", etiqueta: "Todos mis gastos", tono: "neutro" },
];

const OPCIONES_SUGERENCIA = [
  { valor: OPCION.GUARDAR, etiqueta: "Sí, hagámoslo", tono: "principal" },
  { valor: OPCION.POSPONER, etiqueta: "Después", tono: "neutro" },
  { valor: OPCION.DESCARTAR, etiqueta: "No me interesa", tono: "cancelar" },
];

const OPCIONES_SUGERENCIA_REGISTRO = [
  { valor: OPCION.GUARDAR, etiqueta: "Sí, te cuento", tono: "principal" },
  { valor: OPCION.POSPONER, etiqueta: "No gasté nada", tono: "neutro" },
  { valor: OPCION.DESCARTAR, etiqueta: "No me lo preguntes", tono: "cancelar" },
];

const OPCIONES_SUGERENCIA_TARJETA = [
  { valor: OPCION.GUARDAR, etiqueta: "Registrar el pago", tono: "principal" },
  { valor: OPCION.POSPONER, etiqueta: "Después", tono: "neutro" },
  { valor: OPCION.DESCARTAR, etiqueta: "No me avises", tono: "cancelar" },
];

const OPCIONES_SUGERENCIA_RITMO = [
  { valor: OPCION.GUARDAR, etiqueta: "Sí, muéstrame", tono: "principal" },
  { valor: OPCION.POSPONER, etiqueta: "Después", tono: "neutro" },
  { valor: OPCION.DESCARTAR, etiqueta: "No me avises", tono: "cancelar" },
];

const OPCIONES_POR_SUGERENCIA = {
  [SUGERENCIAS.REGISTRO]: OPCIONES_SUGERENCIA_REGISTRO,
  [SUGERENCIAS.TARJETA]: OPCIONES_SUGERENCIA_TARJETA,
  [SUGERENCIAS.RITMO]: OPCIONES_SUGERENCIA_RITMO,
};

const OPCIONES_DESHACER = [
  { valor: OPCION.GUARDAR, etiqueta: "Sí, bórralo", tono: "principal" },
  { valor: OPCION.CANCELAR, etiqueta: "No, déjalo", tono: "cancelar" },
];

/* Consulta vacía con la forma que deja interpretarCaptura. */
const consultaDeTema = (tema) => ({
  tema, desde: null, hasta: null, categoria: "", cuenta: null, texto: "", marca: "", orden: "mayor", reporte: "", pregunta: "",
});

const OPCION_CANCELAR = { valor: OPCION.CANCELAR, etiqueta: "Cancelar", tono: "cancelar" };

const OPCIONES_ESQUEMA = [
  ...ESQUEMAS_TRABAJO.map(({ valor, etiqueta }) => ({ valor, etiqueta })),
  OPCION_CANCELAR,
];

const opcionesConfirmarPago = (propuesta) => [
  { valor: OPCION.GUARDAR, etiqueta: "Guardar", tono: "principal" },
  ...(propuesta.percepciones.some((fila) => fila.sugerida) && !propuesta.soloPercepciones
    ? [{ valor: OPCION.SIN_PERCEPCIONES, etiqueta: "Sin percepciones", tono: "neutro" }]
    : []),
  { valor: OPCION.CAMBIAR_CUENTA, etiqueta: "Cambiar cuenta", tono: "editar" },
  OPCION_CANCELAR,
];

const opcionesEmpleos = (propuesta) => [
  ...empleosActivos(propuesta.empleos).map((empleo) => ({ valor: empleo.id, etiqueta: empleo.nombre })),
  OPCION_CANCELAR,
];

const OPCIONES_CONFIRMAR_TRABAJO = [
  { valor: OPCION.GUARDAR, etiqueta: "Guardar", tono: "principal" },
  OPCION_CANCELAR,
];

const TIPOS_CUENTA_NUEVA = [
  { valor: "efectivo", etiqueta: "Efectivo" },
  { valor: "debito", etiqueta: "Tarjeta de débito" },
  { valor: "credito", etiqueta: "Tarjeta de crédito" },
];

const OPCIONES_TIPO_CUENTA = [...TIPOS_CUENTA_NUEVA, OPCION_CANCELAR];

const PREGUNTA_TEXTO_TRABAJO = {
  nombre: () => "¿Cómo se llama la empresa o el trabajo?",
  monto: (trabajo) => `${esquemaTrabajo(trabajo.tipoEsquema).preguntaMonto} Escribe solo la cantidad, por ejemplo 4500.`,
  horas: () => "¿Cuántas horas trabajas a la semana, más o menos?",
};

const textoPregunta = (propuesta) => {
  if (propuesta.accion === "pagoEmpleo") return `¿Cuánto te pagaron de ${propuesta.empresa.nombre}? Escribe solo la cantidad, por ejemplo 4500.`;
  return propuesta.accion === "trabajo"
    ? PREGUNTA_TEXTO_TRABAJO[siguienteDatoTrabajo(propuesta.trabajo)](propuesta.trabajo)
    : "¿Cómo se llama y de qué banco es? Por ejemplo “Nómina BBVA” o “Oro Banamex”.";
};

/*
 * Guarda lo que se escribió en el paso de texto. Devuelve un aviso si no
 * sirve (un monto que no es número), o null si se aceptó.
 */
const aplicarTexto = (propuesta, texto) => {
  if (propuesta.accion === "pagoEmpleo") {
    const monto = leerMonto(texto);
    if (!monto) return "No entendí la cantidad. Escribe solo el número, por ejemplo 4500.";
    propuesta.monto = monto;
    return null;
  }

  if (propuesta.accion === "nuevaCuenta") {
    propuesta.detalle = texto.slice(0, 80);
    return null;
  }

  const { trabajo } = propuesta;
  const dato = siguienteDatoTrabajo(trabajo);
  if (dato === "nombre") {
    if (texto.length < 2) return "Escribe el nombre de la empresa o el trabajo.";
    trabajo.nombre = texto.slice(0, 60);
    return null;
  }
  if (dato === "monto") {
    const monto = leerMonto(texto);
    if (!monto) return "No entendí la cantidad. Escribe solo el número, por ejemplo 4500.";
    trabajo[esquemaTrabajo(trabajo.tipoEsquema).campoMonto] = monto;
    return null;
  }
  const horas = leerHoras(texto);
  if (!horas) return "Escribe las horas como número, por ejemplo 40.";
  trabajo.horasSemanales = horas;
  return null;
};

/* Lo que se le pide a la IA para dar de alta la cuenta; ella propone y el usuario confirma. */
const mensajeAltaCuenta = ({ tipo, detalle }) => (tipo === "efectivo"
  ? "Crea una cuenta de efectivo llamada Efectivo"
  : `Crea una cuenta de ${tipo === "credito" ? "crédito" : "débito"}: ${detalle}`);

/*
 * Busca lo que el usuario escribió entre las opciones de la pregunta. Para
 * categorías se buscan todas, no solo las que se mostraron como botón.
 */
const buscarOpcionEscrita = (texto, pregunta, propuesta) => {
  const buscado = normalizar(texto);
  if (!buscado) return null;

  if (PALABRAS_NO.includes(buscado)) return { valor: OPCION.CANCELAR, etiqueta: texto };

  if (pregunta.paso === PASOS.CONFIRMAR && propuesta.accion !== "alcanceGastos") {
    if (PALABRAS_SI.includes(buscado)) return { valor: OPCION.GUARDAR, etiqueta: texto };
    if (propuesta.accion === "lote") {
      if (/^(guarda(r|los|las)? )?tod[oa]s?$/.test(buscado)) return { valor: OPCION.GUARDAR, etiqueta: texto };
      if (/uno por uno|una por una|revis/.test(buscado)) return { valor: OPCION.UNO_POR_UNO, etiqueta: texto };
    }
    if (buscado.startsWith("editar") && ["movimiento", "transferencia"].includes(propuesta.accion)) {
      return { valor: OPCION.EDITAR, etiqueta: texto };
    }
    return null;
  }

  const candidatas = pregunta.paso === PASOS.CATEGORIA
    ? [
      ...categoriasPara(propuesta).map((categoria) => ({ valor: categoria.value, etiqueta: categoria.label })),
      { valor: "", etiqueta: "Sin categoría" },
    ]
    : pregunta.opciones.filter((opcion) => !opcion.valor.startsWith("__"));

  const exactas = candidatas.filter((opcion) => normalizar(opcion.etiqueta) === buscado);
  if (exactas.length === 1) return exactas[0];

  // "la bbva" → "BBVA Oro": se acepta solo si hay una única coincidencia.
  const parciales = candidatas.filter((opcion) => {
    const etiqueta = normalizar(opcion.etiqueta);
    return etiqueta && (etiqueta.includes(buscado) || buscado.includes(etiqueta));
  });
  return parciales.length === 1 ? parciales[0] : null;
};

export const useConversacionCaptura = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const rutaRef = useRef(location.pathname);
  rutaRef.current = location.pathname;
  const [mensajes, setMensajes] = useState(() => [mensajeBienvenida()]);
  const [pensando, setPensando] = useState(false);
  const [estadoAvatar, setEstadoAvatar] = useState("reposo");
  /* Pregunta activa: { paso, mensajeId, opciones }. Solo esa acepta respuesta. */
  const [pregunta, setPregunta] = useState(null);

  const colaRef = useRef([]);
  const actualRef = useRef(null);
  const temporizadorFelizRef = useRef(null);
  // Última pregunta respondida ({ mensaje, consulta }): da contexto a "no, mejor…".
  const consultaAnteriorRef = useRef(null);
  // Pregunta que no se pudo contestar con la lista fija ({ pregunta }); habilita la lectura amplia.
  const fallaRef = useRef(null);
  // consultarIA se declara más abajo; el alta de cuenta guiada la necesita antes.
  const consultarIARef = useRef(null);
  // La sugerencia del día se busca una vez por sesión.
  const sugerenciaRevisadaRef = useRef(false);
  // Lo guardado en esta conversación, en orden ({ id, grupo, tipo, reversible, fila, busqueda, datos }): es lo que "deshaz" regresa.
  const pilaRef = useRef([]);
  // Memoria corta que viaja a la IA: mensajes del usuario y notas de lo que se hizo con ellos.
  const memoriaRef = useRef([]);
  // Se declaran más abajo; `continuar` las necesita para la pregunta que venía con un registro.
  const responderSinIARef = useRef(null);
  const revisarTodoRef = useRef(null);
  // Última pregunta amplia: "¿y si fueran 20 mil?" se contesta junto con ella.
  const abiertaAnteriorRef = useRef("");
  // Movimientos de los últimos meses (promesa), para hábitos y avance; se leen una vez por sesión.
  const historialRef = useRef(null);

  const leerHistorial = useCallback(() => {
    const uid = useAppStore.getState().usuario?.uid;
    if (!uid) return Promise.resolve([]);
    if (!historialRef.current) {
      const hoyISO = fechaLocalISO();
      historialRef.current = cargarMovimientos(uid, { desde: haceMeses(hoyISO, MESES_HABITOS), hasta: hoyISO })
        .catch(() => {
          historialRef.current = null;
          return [];
        });
    }
    return historialRef.current;
  }, []);

  const agregar = useCallback((mensaje) => {
    const completo = { id: nuevoId(), ...mensaje };
    setMensajes((previos) => [...previos, completo]);
    return completo.id;
  }, []);

  const decirBot = useCallback((texto, extra = {}) => agregar({ autor: "bot", texto, ...extra }), [agregar]);

  const recordar = useCallback((rol, texto) => {
    memoriaRef.current = [...memoriaRef.current, { rol, texto }].slice(-LIMITE_MEMORIA);
  }, []);

  /*
   * Apunta un guardado en la pila de deshacer y en la memoria. `datos` es lo
   * que hace falta para revertirlo; sin datos queda como no reversible.
   * @returns los botones de seguimiento del mensaje de éxito (Deshacer), si aplica.
   */
  const anotarGuardado = useCallback((propuesta, { grupo, datos = null, reversible = Boolean(datos) }) => {
    const busqueda = describirHecho(propuesta);
    const entrada = { id: nuevoId(), grupo, tipo: propuesta.accion, reversible, fila: filaDeRegistro(propuesta), busqueda, datos };
    pilaRef.current = [...pilaRef.current, entrada];
    recordar("asistente", notaDeApp(`Guardado: ${busqueda}`));
    return reversible ? [{ etiqueta: "Deshacer", deshacer: { ids: [entrada.id] } }] : undefined;
  }, [recordar]);

  const celebrar = useCallback(() => {
    clearTimeout(temporizadorFelizRef.current);
    setEstadoAvatar("feliz");
    temporizadorFelizRef.current = setTimeout(() => setEstadoAvatar("reposo"), 2500);
  }, []);

  const preguntar = useCallback((propuesta) => {
    const paso = siguientePaso(propuesta);
    let texto;
    let opciones;
    let resumen;

    switch (paso) {
      case PASOS.CUENTA:
        propuesta.cuentaPreguntada = true;
        texto = `¿Con qué cuenta fue este ${NOMBRE_TIPO[propuesta.valores.tipoDeMovimiento]} de ${formatearMonedaSegunPreferencia(propuesta.valores.monto)}?`;
        opciones = opcionesCuentas(null, propuesta.valores.tipoDeMovimiento);
        break;
      case PASOS.ORIGEN:
        propuesta.cuentaPreguntada = true;
        texto = `¿De qué cuenta salen los ${formatearMonedaSegunPreferencia(propuesta.monto)}?`;
        opciones = opcionesCuentas(propuesta.cuentaDestino?.id);
        break;
      case PASOS.DESTINO:
        propuesta.cuentaPreguntada = true;
        texto = `¿A qué cuenta van los ${formatearMonedaSegunPreferencia(propuesta.monto)}?`;
        opciones = opcionesCuentas(propuesta.cuentaOrigen?.id);
        break;
      case PASOS.INSTITUCION:
        texto = `¿En qué institución va la cuenta “${propuesta.nombre}”?`;
        opciones = opcionesInstituciones(propuesta);
        break;
      case PASOS.CATEGORIA:
        texto = `¿En qué categoría lo pongo?${propuesta.valores.nota ? ` (${propuesta.valores.nota})` : ""}`;
        opciones = opcionesCategorias(propuesta);
        break;
      case PASOS.TEXTO:
        texto = textoPregunta(propuesta);
        opciones = [OPCION_CANCELAR];
        break;
      case PASOS.ESQUEMA:
        texto = `¿Cómo te pagan en ${propuesta.trabajo.nombre}?`;
        opciones = OPCIONES_ESQUEMA;
        break;
      case PASOS.EMPLEO:
        texto = `¿De qué empleo es este pago${propuesta.monto ? ` de ${formatearMonedaSegunPreferencia(propuesta.monto)}` : ""}?`;
        opciones = opcionesEmpleos(propuesta);
        break;
      case PASOS.CUENTA_PAGO: {
        texto = propuesta.accion === "pagoEmpleo"
          ? `¿En qué cuenta te cayó el pago de ${propuesta.empresa.nombre}?`
          : "¿A qué cuenta te depositan?";
        const cuentas = opcionesCuentas(null, TIPOS_CAPTURA.INGRESO);
        opciones = [
          ...cuentas.slice(0, -1),
          { valor: OPCION.NINGUNA, etiqueta: "Ninguna en especial", tono: "neutro" },
          cuentas[cuentas.length - 1],
        ];
        break;
      }
      case PASOS.TIPO_CUENTA:
        texto = "¿Qué cuenta agregamos?";
        opciones = OPCIONES_TIPO_CUENTA;
        break;
      default:
        texto = {
          despensa: "¿Agrego esto a tu despensa?",
          salidaDespensa: "¿Lo descuento de tu despensa?",
          lecturaAmplia: propuesta.motivo,
          institucion: "¿Creo esta institución?",
          cuenta: "¿Creo esta cuenta?",
          sugerencia: propuesta.texto,
          alcanceGastos: "Cuando me preguntas por tus gastos, ¿cuento solo los que marcaste como personales o todos? Lo recuerdo para la próxima.",
          trabajo: "¿Lo guardo así?",
          pagoEmpleo: "¿Lo registro así en Ingresos?",
          deshacer: propuesta.entradas?.length > 1 ? "¿Borro estos registros?" : "¿Borro este registro?",
          lote: propuesta.accion === "lote" ? textoLote(propuesta) : "",
        }[propuesta.accion] || (propuesta.esGastoDeDespensa ? "¿Registro también el gasto en tu cuenta?" : "¿Lo guardo así?");
        opciones = {
          despensa: OPCIONES_CONFIRMAR_DESPENSA,
          salidaDespensa: OPCIONES_CONFIRMAR_SALIDA,
          lecturaAmplia: OPCIONES_LECTURA_AMPLIA,
          institucion: OPCIONES_CONFIRMAR_ALTA,
          cuenta: OPCIONES_CONFIRMAR_ALTA,
          sugerencia: OPCIONES_POR_SUGERENCIA[propuesta.clave] || OPCIONES_SUGERENCIA,
          deshacer: OPCIONES_DESHACER,
          alcanceGastos: OPCIONES_ALCANCE_GASTOS,
          trabajo: OPCIONES_CONFIRMAR_TRABAJO,
          pagoEmpleo: propuesta.accion === "pagoEmpleo" ? opcionesConfirmarPago(propuesta) : null,
          lote: propuesta.accion === "lote" ? opcionesLote(propuesta) : null,
        }[propuesta.accion] || OPCIONES_CONFIRMAR;
        resumen = ["sugerencia", "alcanceGastos"].includes(propuesta.accion) ? undefined : construirResumen(propuesta);
    }

    const mensajeId = decirBot(texto, { opciones, resumen });
    setPregunta({ paso, mensajeId, opciones });
  }, [decirBot]);

  /* Pasa a la siguiente propuesta de la cola, o termina. */
  const continuar = useCallback(() => {
    if (!actualRef.current) actualRef.current = colaRef.current.shift() || null;

    // La pregunta que venía en el mismo mensaje que un registro: se contesta sin confirmar nada.
    if (actualRef.current?.accion === "consulta") {
      const { consulta, texto } = actualRef.current;
      actualRef.current = null;
      setPregunta(null);
      if (consulta.tema === TEMAS_CONSULTA.ABIERTA) revisarTodoRef.current?.(texto);
      else responderSinIARef.current?.(consulta, texto);
      return;
    }

    if (actualRef.current) {
      preguntar(actualRef.current);
      return;
    }

    setPregunta(null);
  }, [preguntar]);

  const terminarActual = useCallback(() => {
    actualRef.current = null;
    continuar();
  }, [continuar]);

  /* Lee todos los módulos y deja que la IA conteste con conclusiones (POST /respuesta). */
  const revisarTodo = useCallback(async (preguntaCompleta) => {
    const uid = useAppStore.getState().usuario?.uid;
    fallaRef.current = null;
    setPensando(true);
    setEstadoAvatar("pensando");
    decirBot("Reviso todos tus datos de los últimos 12 meses. Dame unos segundos.");

    try {
      const panorama = await construirPanorama({ uid, pregunta: preguntaCompleta, hoyISO: fechaLocalISO() });
      const memoria = memoriaRef.current;
      // La pregunta ya va aparte: el último turno del usuario no se repite.
      const historial = historialParaIA(memoria.at(-1)?.rol === "usuario" ? memoria.slice(0, -1) : memoria);
      const resultado = await solicitarRespuestaAbierta({ pregunta: preguntaCompleta, panorama, historial });
      recordar("asistente", notaDeApp(`Respondí revisando todos sus datos: ${resultado.respuesta}`));
      if (consultaAnteriorRef.current) consultaAnteriorRef.current.respuesta = resultado.respuesta;
      setEstadoAvatar("reposo");
      decirBot(resultado.respuesta, { resumen: resumenRespuestaAmplia(resultado) });
    } catch (error) {
      setEstadoAvatar("reposo");
      if (!(error instanceof ErrorRespuestaAbierta)) console.error("Error al revisar todos los datos", error);
      decirBot(error instanceof ErrorRespuestaAbierta ? error.message : "No pude revisar todos tus datos. Intenta de nuevo.");
    } finally {
      setPensando(false);
    }
  }, [decirBot, recordar]);
  revisarTodoRef.current = revisarTodo;

  /*
   * Guarda una propuesta ya confirmada (o deshace lo elegido) y lo cuenta con
   * `decir`. Lo guardado de un mismo jalón comparte `grupo`.
   */
  const ejecutar = useCallback(async (propuesta, { decir = decirBot, grupo = nuevoId() } = {}) => {
    const uid = useAppStore.getState().usuario?.uid;

    try {
      if (propuesta.accion === "deshacer") {
        const borradas = [];
        const fallidas = [];
        const sinSaldo = [];
        const cuentasTocadas = new Map();
        const historial = await leerHistorial();

        // Del más reciente al más antiguo, al revés de como se guardaron.
        for (const entrada of [...propuesta.entradas].reverse()) {
          const resultado = await revertirEntrada(entrada, uid).catch((error) => {
            console.error("Error al deshacer desde el asistente", error);
            return null;
          });
          if (!resultado) {
            fallidas.push(entrada);
            continue;
          }
          borradas.push(entrada);
          if (resultado.sinSaldo) sinSaldo.push(entrada);
          resultado.cuentas.filter(Boolean).forEach((cuenta) => cuentasTocadas.set(cuenta.id, cuenta));
          pilaRef.current = pilaRef.current.filter((actual) => actual.id !== entrada.id);
          const posicion = entrada.datos.enHistorial ? historial.indexOf(entrada.datos.enHistorial) : -1;
          if (posicion !== -1) historial.splice(posicion, 1);
          recordar("asistente", notaDeApp(`Borrado: ${entrada.busqueda}`));
        }

        setEstadoAvatar("reposo");
        const nombres = (entradas) => entradas.map((entrada) => entrada.fila[0]).join("; ");
        if (!borradas.length) {
          decir("No pude borrarlo. Revísalo en Movimientos; desde ahí lo puedes editar.");
        } else {
          const saldos = [...cuentasTocadas.values()]
            .map((cuenta) => `${cuenta.nombre}: ${formatearMonedaSegunPreferencia(cuenta.saldoALaFecha)}`)
            .join(", ");
          decir([
            borradas.length === 1 ? "Listo, lo borré." : `Listo, borré ${borradas.length} registros.`,
            saldos ? `Saldo de ${saldos}.` : "",
            sinSaldo.length ? `No pude regresar el saldo de: ${nombres(sinSaldo)}. Ajústalo desde Cuentas.` : "",
            fallidas.length ? `No pude borrar: ${nombres(fallidas)}. Revísalo en Movimientos.` : "",
          ].filter(Boolean).join(" "), { estado: sinSaldo.length || fallidas.length ? "aviso" : "exito" });
        }
      } else if (propuesta.accion === "despensa") {
        const resultado = await registrarCompraDespensa({ uid, compra: propuesta });
        celebrar();
        const cuantos = resultado.totalImportados ?? propuesta.items.length;
        anotarGuardado(propuesta, { grupo });
        decir(`Agregué ${cuantos} producto${cuantos === 1 ? "" : "s"} a tu despensa.`, { estado: "exito" });

        if (propuesta.totalTicket > 0) {
          // Va al frente de la cola: es parte de la misma compra.
          const gasto = { ...gastoDeDespensa(propuesta), esGastoDeDespensa: true };
          if (leFaltaAlgo(gasto)) aplicarHabitos(gasto, await leerHistorial());
          aplicarPreferencias(gasto);
          colaRef.current.unshift(gasto);
        } else {
          decir("No me dijiste cuánto pagaste, así que no registré el gasto. Si quieres, dime algo como “pagué 380 del súper con la BBVA”.");
        }
      } else if (propuesta.accion === "pagoEmpleo") {
        const { empresa, fecha } = propuesta;
        const pagoGrupoId = `pago_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const numeroPeriodo = propuesta.soloPercepciones ? null : siguientePeriodo(empresa, propuesta.registrosAnio || []);
        const registros = [];
        if (!propuesta.soloPercepciones) {
          registros.push(construirRegistroPagoEmpresa(empresa, {
            fecha,
            monto: propuesta.monto,
            horas: propuesta.horas,
            notas: propuesta.nota,
            cuentaDestinoId: propuesta.cuenta?.id || "",
            numeroPeriodo,
            pagoGrupoId,
            recibido: true,
          }));
        }
        propuesta.percepciones.forEach((fila) => registros.push(construirRegistroPercepcion(fila.percepcion, {
          empresa,
          fecha,
          numeroPeriodo,
          pagoGrupoId,
          monto: fila.monto,
          cuentaDestinoId: cuentaFinalPercepcion(fila, propuesta),
        })));

        const { depositos } = await registrarPagoIngreso({ uid, year: Number(fecha.slice(0, 4)), empresa, registros });
        celebrar();
        const detalle = depositos.length
          ? ` Deposité ${depositos.map(({ cuenta, monto }) => `${formatearMonedaSegunPreferencia(monto)} en ${cuenta.nombre} (saldo ${formatearMonedaSegunPreferencia(cuenta.saldoALaFecha)})`).join(" y ")}.`
          : " No moví ningún saldo porque no tiene cuenta.";
        const seguimientos = anotarGuardado(propuesta, {
          grupo,
          datos: { registros, depositos },
          reversible: depositos.every((deposito) => puedeDeshacerse(deposito)),
        });
        decir(`Listo. Registré ${formatearMonedaSegunPreferencia(totalPagoEmpleo(propuesta))} de ${empresa.nombre} en Ingresos.${detalle}`, { estado: "exito", seguimientos });
      } else if (propuesta.accion === "trabajo") {
        // Mismo camino que ModalEmpresa: el año en curso, creado si todavía no existe.
        const year = new Date().getFullYear();
        const ingresos = await obtenerOAInicializarIngresosAnio(uid, year);
        const empresa = construirEmpresa(propuesta.trabajo);
        await guardarEmpresa(uid, year, ingresos, empresa);
        celebrar();
        anotarGuardado(propuesta, { grupo });
        decir(`Listo. Registré ${empresa.nombre} en Ingresos.${empresa.recordatorioRecurrenteActivo
          ? " Cada sábado te recordaré registrar tus horas."
          : ""}`, { estado: "exito" });
      } else if (propuesta.accion === "institucion") {
        const nueva = await altaDeInstitucion({ nombreInstitucion: propuesta.nombre }, uid);
        if (!nueva) throw new Error("No se creó la institución");
        useAppStore.getState().setInstituciones((previas) => [...previas, nueva]);
        celebrar();
        anotarGuardado(propuesta, { grupo });
        decir(`Listo. Creé la institución ${nueva.nombre}.`, { estado: "exito" });
      } else if (propuesta.accion === "cuenta") {
        // Si se eligió "Crear …" en la pregunta de institución, va primero.
        let institucion = institucionDeCuenta(propuesta);
        if (!institucion && propuesta.crearInstitucion) {
          institucion = await altaDeInstitucion({ nombreInstitucion: propuesta.institucionNombre }, uid);
          if (!institucion) throw new Error("No se creó la institución");
          useAppStore.getState().setInstituciones((previas) => [...previas, institucion]);
        }
        const nueva = await altaDeCuenta({
          nombreCuenta: propuesta.nombre,
          tipoDeCuenta: propuesta.tipoDeCuenta,
          institucionAsociada: institucion.id,
          esLiquida: propuesta.esLiquida,
          fechaDeCorte: propuesta.fechaDeCorte ?? "",
          fechaLimiteDePago: propuesta.fechaLimiteDePago ?? "",
          limiteDeCredito: propuesta.limiteDeCredito ?? "",
        }, uid);
        if (!nueva) throw new Error("No se creó la cuenta");
        useAppStore.getState().setCuentas((previas) => [...previas, nueva]);
        celebrar();
        anotarGuardado(propuesta, { grupo });
        decir(`Listo. Creé la cuenta ${nueva.nombre} en ${institucion.nombre}. Ya puedes registrar movimientos en ella.`, { estado: "exito" });
      } else if (propuesta.accion === "salidaDespensa") {
        const resultado = await registrarSalidaDespensa({ uid, salida: propuesta });
        celebrar();
        const cuantos = propuesta.items.length;
        const seguimientos = anotarGuardado(propuesta, { grupo, datos: { movimientos: resultado.movimientos } });
        decir(`Desconté ${cuantos} producto${cuantos === 1 ? "" : "s"} de tu despensa.`, { estado: "exito", seguimientos });
      } else if (propuesta.accion === "transferencia") {
        const resultado = await registrarMovimientoEntreCuentas({
          cuentaOrigen: cuentaVigente(propuesta.cuentaOrigen),
          cuentaDestino: cuentaVigente(propuesta.cuentaDestino),
          monto: propuesta.monto,
          nota: propuesta.nota,
          fechaMovimiento: propuesta.fechaMovimiento,
          uid,
        });

        if (resultado) {
          celebrar();
          const seguimientos = anotarGuardado(propuesta, { grupo, datos: { movimiento: resultado.movimiento } });
          decir(`Listo. Moví ${formatearMonedaSegunPreferencia(propuesta.monto)} de ${resultado.cuentaOrigen.nombre} a ${resultado.cuentaDestino.nombre}.`, { estado: "exito", seguimientos });
        } else {
          setEstadoAvatar("reposo");
          decir("No pude guardar la transferencia. Inténtalo de nuevo en un momento.");
        }
      } else {
        const valores = valoresFinales(propuesta);
        // Antes de guardar: así el historial no trae todavía este movimiento.
        const historial = await leerHistorial();
        const resultado = await registrarMovimiento({
          valores,
          cuenta: cuentaVigente(propuesta.cuenta),
          uid,
        });

        if (resultado) {
          celebrar();
          const tipo = NOMBRE_TIPO[valores.tipoDeMovimiento];
          const esGasto = valores.tipoDeMovimiento === TIPOS_CAPTURA.GASTO;
          const enHistorial = {
            monto: esGasto ? -Number(valores.monto) : Number(valores.monto),
            categoria: valores.categoria,
            nota: valores.nota,
            cuentaAsociada: resultado.cuenta.id,
            fechaISO: valores.fechaMovimiento,
          };
          historial.push(enHistorial);
          const seguimientos = anotarGuardado(propuesta, {
            grupo,
            datos: { movimiento: resultado.movimiento, valores, cuentaId: resultado.cuenta.id, enHistorial },
            reversible: puedeDeshacerse({ valores, cuenta: resultado.cuenta }),
          });
          const avance = esGasto ? fraseAvance(valores, historial) : "";
          decir(`Listo. Guardé el ${tipo} de ${formatearMonedaSegunPreferencia(valores.monto)}. Saldo de ${resultado.cuenta.nombre}: ${formatearMonedaSegunPreferencia(resultado.cuenta.saldoALaFecha)}.${avance}`, { estado: "exito", seguimientos });
        } else {
          setEstadoAvatar("reposo");
          decir("No pude guardar el movimiento. Inténtalo de nuevo en un momento.");
        }
      }
    } catch (error) {
      console.error("Error al guardar desde el asistente", error);
      setEstadoAvatar("reposo");
      decir("Algo falló al guardar. Inténtalo de nuevo.");
    }
  }, [anotarGuardado, celebrar, decirBot, leerHistorial, recordar]);

  const guardar = useCallback(async (propuesta) => {
    setPregunta(null);

    if (propuesta.accion === "lecturaAmplia") {
      await revisarTodo(propuesta.pregunta);
      terminarActual();
      return;
    }

    setPensando(true);
    setEstadoAvatar("pensando");

    try {
      if (propuesta.accion === "lote") {
        // Se guarda lo completo de un jalón; a lo demás se le pregunta su dato después.
        const listas = propuesta.propuestas.filter(estaLista);
        const pendientes = propuesta.propuestas.filter((item) => !listas.includes(item));
        const grupo = nuevoId();
        const guardadas = [];
        const avisos = [];
        const ids = [];
        const apuntar = (item) => (texto, extra = {}) => {
          if (extra.estado === "exito") guardadas.push(texto.replace(/^Listo\.\s*/, ""));
          else avisos.push(`${filaDeRegistro(item)[0]}: ${texto}`);
          (extra.seguimientos || []).forEach((seguimiento) => seguimiento.deshacer && ids.push(...seguimiento.deshacer.ids));
        };

        for (const item of listas) await ejecutar(item, { grupo, decir: apuntar(item) });

        const completo = guardadas.length === listas.length;
        decirBot(completo ? `Listo, guardé las ${listas.length} cosas.` : `Guardé ${guardadas.length} de ${listas.length}.`, {
          estado: completo ? "exito" : "aviso",
          resumen: { titulo: "Guardado", monto: "", tono: "transferencia", filas: [], puntos: guardadas, advertencias: avisos },
          seguimientos: ids.length ? [{ etiqueta: ids.length > 1 ? "Deshacer todo" : "Deshacer", deshacer: { ids } }] : undefined,
        });
        colaRef.current.unshift(...pendientes);
      } else {
        await ejecutar(propuesta);
      }
    } finally {
      setPensando(false);
    }

    terminarActual();
  }, [decirBot, ejecutar, revisarTodo, terminarActual]);

  const editarEnFormulario = useCallback((propuesta) => {
    const modales = useModalStore.getState();

    if (propuesta.accion === "transferencia") {
      modales.abrirMovimientoEntreCuentas({
        cuentaOrigen: cuentaVigente(propuesta.cuentaOrigen),
        cuentaDestino: cuentaVigente(propuesta.cuentaDestino),
        valores: { monto: propuesta.monto, nota: propuesta.nota, fechaMovimiento: propuesta.fechaMovimiento },
      });
    } else {
      modales.abrirAgregarMovimiento({
        cuenta: cuentaVigente(propuesta.cuenta),
        valores: valoresFinales(propuesta),
      });
    }

    decirBot("Te abrí el formulario con los datos. Ajusta lo que necesites y guárdalo desde ahí.");
    terminarActual();
  }, [decirBot, terminarActual]);

  /* La cuenta nueva la propone la IA como cualquier alta; aquí solo se arma el pedido. */
  const pedirAltaCuenta = useCallback((propuesta) => {
    setPregunta(null);
    actualRef.current = null;
    consultarIARef.current?.(mensajeAltaCuenta(propuesta));
  }, []);

  /* Respuesta a una consulta con sus botones de seguimiento. */
  const decirRespuesta = useCallback((respuesta, consulta) => {
    recordar("asistente", notaDeApp(`Respondí su pregunta (${consulta.tema}): ${respuesta.texto}`));
    return decirBot(respuesta.texto, {
      resumen: respuesta.resumen,
      reporte: respuesta.reporte,
      seguimientos: respuesta.resumen ? seguimientosDeConsulta(consulta, fechaLocalISO()) : undefined,
    });
  }, [decirBot, recordar]);

  /* Responde una consulta ya armada (un seguimiento o un aviso), sin pasar por la IA. */
  const responderSinIA = useCallback(async (consulta, textoUsuario) => {
    const uid = useAppStore.getState().usuario?.uid;
    setPensando(true);
    setEstadoAvatar("pensando");
    try {
      const respuesta = await responderConsulta(consulta, { uid });
      fallaRef.current = null;
      abiertaAnteriorRef.current = "";
      if (respuesta.preguntarAlcance) {
        colaRef.current.push({ accion: "alcanceGastos", consulta });
        continuar();
        return;
      }
      consultaAnteriorRef.current = { mensaje: textoUsuario, consulta: { ...consulta, cuentaId: consulta.cuenta?.id || null } };
      decirRespuesta(respuesta, consulta);
    } catch (error) {
      console.error("Error del asistente", error);
      decirBot("Algo falló. Inténtalo de nuevo.");
    } finally {
      setPensando(false);
      setEstadoAvatar("reposo");
    }
  }, [continuar, decirBot, decirRespuesta]);
  responderSinIARef.current = responderSinIA;

  /* Sí, Después o No me interesa sobre la sugerencia del día. */
  const responderSugerencia = useCallback((propuesta, opcion) => {
    setPregunta(null);
    actualRef.current = null;

    if (opcion.valor === OPCION.DESCARTAR) {
      descartarSugerencia(propuesta.clave);
      decirBot("Va, no te lo vuelvo a sugerir. Puedes apagar todas las sugerencias en Perfil → Preferencias.");
      continuar();
      return;
    }

    if (opcion.valor !== OPCION.GUARDAR) {
      posponerSugerencia(propuesta.clave);
      decirBot({
        [SUGERENCIAS.REGISTRO]: "¡Bien! Te vuelvo a preguntar en unos días.",
        [SUGERENCIAS.TARJETA]: "Va, te lo recuerdo mañana.",
        [SUGERENCIAS.RITMO]: "Va. Si sigue así, te aviso la próxima semana.",
      }[propuesta.clave] || "Sin problema, te lo recuerdo en unos días.");
      continuar();
      return;
    }

    if (propuesta.clave === SUGERENCIAS.RITMO) {
      responderSinIA(consultaDeTema(TEMAS_CONSULTA.COMPARAR_GASTOS), "¿Cómo voy este mes?");
      return;
    }

    if (propuesta.clave === SUGERENCIAS.TARJETA) {
      const tarjeta = cuentasActivas().find((cuenta) => cuenta.id === propuesta.cuentaId);
      if (!tarjeta || !(propuesta.monto > 0)) {
        decirBot("Dime cuánto pagaste y desde qué cuenta, por ejemplo “pagué 3,500 de la tarjeta desde mi débito”.");
        continuar();
        return;
      }
      actualRef.current = {
        accion: "transferencia",
        cuentaOrigen: null,
        cuentaDestino: tarjeta,
        monto: propuesta.monto,
        nota: "",
        advertencias: ["Puse lo que debes hoy en la tarjeta. Si pagaste otra cantidad, dímelo (“fueron 2,000”)."],
      };
      preguntar(actualRef.current);
      return;
    }

    if (propuesta.clave === SUGERENCIAS.REGISTRO) {
      decirBot("Cuéntame qué fue, por ejemplo “ayer gasté 120 en comida con efectivo”. Puedes poner varios en un mismo mensaje o mandarme la foto del ticket.");
      continuar();
      return;
    }

    actualRef.current = propuesta.clave === SUGERENCIAS.TRABAJO
      ? { accion: "trabajo", trabajo: {} }
      : { accion: "nuevaCuenta" };
    preguntar(actualRef.current);
  }, [continuar, decirBot, preguntar, responderSinIA]);

  /*
   * Solo personales o todos: se guarda en Preferencias (sigue a cualquier
   * dispositivo) y la pregunta pendiente se contesta con esa elección.
   */
  const responderAlcance = useCallback(async (propuesta, opcion) => {
    setPregunta(null);
    actualRef.current = null;
    const { usuario, setPreferencias } = useAppStore.getState();
    setPreferencias({ alcanceGastosAsistente: opcion.valor });
    guardarPreferencias(usuario?.uid, { alcanceGastosAsistente: opcion.valor })
      .catch((error) => console.error("No se guardó el alcance de gastos", error));
    decirBot("Listo, lo recuerdo. Puedes cambiarlo en Perfil → Preferencias.");

    setPensando(true);
    setEstadoAvatar("pensando");
    try {
      const consulta = { ...propuesta.consulta, marca: opcion.valor };
      decirRespuesta(await responderConsulta(consulta, { uid: usuario?.uid }), consulta);
    } catch (error) {
      console.error("Error del asistente", error);
      decirBot("Algo falló. Inténtalo de nuevo.");
    } finally {
      setPensando(false);
      setEstadoAvatar("reposo");
    }
    continuar();
  }, [continuar, decirBot, decirRespuesta]);

  const aplicarRespuesta = useCallback((opcion) => {
    const propuesta = actualRef.current;
    if (!propuesta || !pregunta) return;

    agregar({ autor: "usuario", texto: opcion.etiqueta });

    if (propuesta.accion === "sugerencia") {
      responderSugerencia(propuesta, opcion);
      return;
    }

    if (propuesta.accion === "alcanceGastos" && opcion.valor !== OPCION.CANCELAR) {
      responderAlcance(propuesta, opcion);
      return;
    }

    if (opcion.valor === OPCION.CANCELAR) {
      setPregunta(null);
      if (propuesta.accion === "lecturaAmplia") fallaRef.current = null;
      if (ES_REGISTRO.includes(propuesta.accion)) recordar("asistente", notaDeApp(`Cancelado, no se guardó: ${describirHecho(propuesta)}`));
      decirBot({
        lecturaAmplia: "Va. Si quieres, pregúntamelo de otra forma.",
        alcanceGastos: "Va. Te lo vuelvo a preguntar la próxima vez.",
        deshacer: "Va, lo dejo como está.",
      }[propuesta.accion] || "Va, no guardé nada de eso.");
      terminarActual();
      return;
    }

    if (opcion.valor === OPCION.GUARDAR) {
      guardar(propuesta);
      return;
    }

    if (opcion.valor === OPCION.EDITAR) {
      setPregunta(null);
      editarEnFormulario(propuesta);
      return;
    }

    if (opcion.valor === OPCION.UNO_POR_UNO) {
      setPregunta(null);
      colaRef.current.unshift(...propuesta.propuestas);
      terminarActual();
      return;
    }

    if (opcion.valor === OPCION.SIN_PERCEPCIONES) {
      propuesta.percepciones = propuesta.percepciones.filter((fila) => !fila.sugerida);
      preguntar(propuesta);
      return;
    }

    if (opcion.valor === OPCION.CAMBIAR_CUENTA) {
      propuesta.cuenta = null;
      propuesta.cuentaRespondida = false;
      propuesta.cuentaExplicita = true;
      preguntar(propuesta);
      return;
    }

    const cuenta = cuentasActivas().find((actual) => actual.id === opcion.valor);
    switch (pregunta.paso) {
      case PASOS.CUENTA:
        propuesta.cuenta = cuenta;
        break;
      case PASOS.ORIGEN:
        propuesta.cuentaOrigen = cuenta;
        break;
      case PASOS.DESTINO:
        propuesta.cuentaDestino = cuenta;
        break;
      case PASOS.INSTITUCION:
        if (opcion.valor === OPCION.CREAR_INSTITUCION) propuesta.crearInstitucion = true;
        else propuesta.institucionId = opcion.valor;
        break;
      case PASOS.CATEGORIA:
        propuesta.valores = { ...propuesta.valores, categoria: opcion.valor };
        propuesta.categoriaRespondida = true;
        break;
      case PASOS.ESQUEMA:
        propuesta.trabajo.tipoEsquema = opcion.valor;
        break;
      case PASOS.CUENTA_PAGO:
        if (propuesta.accion === "pagoEmpleo") {
          propuesta.cuenta = opcion.valor === OPCION.NINGUNA ? null : cuenta || null;
          propuesta.cuentaRespondida = true;
          break;
        }
        propuesta.trabajo.cuentaId = opcion.valor === OPCION.NINGUNA ? "" : opcion.valor;
        propuesta.trabajo.cuentaRespondida = true;
        break;
      case PASOS.EMPLEO: {
        const empleo = empleosActivos(propuesta.empleos).find((actual) => actual.id === opcion.valor);
        if (empleo) completarPagoConEmpleo(propuesta, empleo);
        break;
      }
      case PASOS.TIPO_CUENTA:
        propuesta.tipo = opcion.valor;
        // El efectivo no tiene banco ni nombre que preguntar.
        if (opcion.valor === "efectivo") {
          pedirAltaCuenta(propuesta);
          return;
        }
        break;
      default:
        break;
    }

    preguntar(propuesta);
  }, [agregar, decirBot, editarEnFormulario, guardar, pedirAltaCuenta, pregunta, preguntar, recordar, responderAlcance, responderSugerencia, terminarActual]);

  /* Arma la confirmación de un deshacer, o explica por qué no se puede. */
  const prepararDeshacer = useCallback((pedido) => {
    const { entradas, bloqueadas } = elegirParaDeshacer(pilaRef.current, pedido);
    const nombres = bloqueadas.map((entrada) => entrada.fila[0]).join("; ");

    if (!entradas.length) {
      if (bloqueadas.length) {
        decirBot(`Eso no lo puedo deshacer desde aquí (${nombres}). Corrígelo en su sección de la app.`);
      } else {
        decirBot(pilaRef.current.length
          ? "No encontré ese registro entre lo que guardé en esta conversación. Lo demás lo puedes corregir en Movimientos."
          : "Solo puedo deshacer lo que guardé en esta conversación. Lo demás lo puedes corregir en Movimientos.");
      }
      return null;
    }

    if (bloqueadas.length) decirBot(`Esto no lo puedo deshacer desde aquí: ${nombres}.`, { estado: "aviso" });
    return { accion: "deshacer", entradas };
  }, [decirBot]);

  const consultarIA = useCallback(async (texto, imagen = null) => {
    setPensando(true);
    setEstadoAvatar("pensando");

    try {
      const cuentas = cuentasActivas();
      const uid = useAppStore.getState().usuario?.uid;
      // Sin catálogo igual se puede capturar; solo habría más riesgo de duplicar productos.
      const catalogoDespensa = uid ? await obtenerCatalogoDespensa(uid).catch(() => null) : null;
      const instituciones = institucionesActivas();
      // Los empleos de Ingresos: así "ya me pagaron" va a su empresa y a su cuenta de depósito.
      const ingresosAnio = uid
        ? await obtenerOAInicializarIngresosAnio(uid, new Date().getFullYear()).catch(() => null)
        : null;
      const empresasIngresos = ingresosAnio?.empresas || [];
      const registrosIngresos = ingresosAnio?.registros || [];
      // Lo anterior de la conversación va como contexto; este mensaje se apunta después de armarlo.
      const turnosPrevios = historialParaIA(memoriaRef.current, consultaAnteriorRef.current);
      recordar("usuario", imagen ? `[foto] ${texto}`.trim() : texto);
      const respuesta = await solicitarCaptura({
        mensaje: texto,
        cuentas,
        instituciones,
        catalogoDespensa,
        empleos: empresasIngresos,
        imagen,
        anterior: consultaAnteriorRef.current,
        historial: turnosPrevios,
        pantalla: pantallaDeRuta(rutaRef.current),
      });
      const {
        propuestas,
        descartadas,
        despensa,
        salidaDespensa,
        altas,
        pagosEmpleo,
        consulta,
        deshacer,
        respuesta: textoLibre,
        irA,
      } = interpretarCaptura(respuesta, {
        cuentas,
        instituciones,
        catalogoDespensa,
        empresasIngresos,
        registrosIngresos,
      });

      // Un "ingreso" que en realidad es el pago del empleo se registra en Ingresos.
      if (pagosEmpleo.length === 0) {
        propuestas.forEach((propuesta, indice) => {
          const pago = pagoDesdeIngresoSuelto(propuesta, texto, empresasIngresos, registrosIngresos);
          if (pago) propuestas[indice] = pago;
        });
      }
      pagosEmpleo.forEach((pago) => Object.assign(pago, { empleos: empresasIngresos, registrosAnio: registrosIngresos }));
      propuestas.unshift(...pagosEmpleo);
      // Las altas van primero: un gasto del mismo mensaje puede necesitar la cuenta nueva.
      propuestas.unshift(...altas);
      if (despensa) propuestas.unshift({ accion: "despensa", ...despensa });
      if (salidaDespensa?.items.length) propuestas.unshift({ accion: "salidaDespensa", ...salidaDespensa });
      // Una salida que no encontró nada que descontar igual explica por qué.
      if (salidaDespensa && !salidaDespensa.items.length) {
        salidaDespensa.advertencias.forEach((motivo) => descartadas.push({ indice: -1, motivo }));
      }

      // Una pregunta se responde con los datos reales; nunca con cifras de la IA.
      const esAbierta = consulta?.tema === TEMAS_CONSULTA.ABIERTA && propuestas.length === 0;
      const respuestaConsulta = consulta && !esAbierta && propuestas.length === 0
        ? await responderConsulta(consulta, { uid })
        : null;
      // Solo una pregunta sirve de contexto a la siguiente; registrar algo lo limpia.
      consultaAnteriorRef.current = respuestaConsulta || esAbierta
        ? { mensaje: texto, respuesta: respuestaConsulta?.texto || "", consulta: { ...consulta, cuentaId: consulta.cuenta?.id || null } }
        : null;
      const abiertaAnterior = abiertaAnteriorRef.current;
      abiertaAnteriorRef.current = esAbierta ? texto : "";

      // Los ingresos sin categoría van a "Ingreso": no tiene caso preguntarlo.
      propuestas.forEach((propuesta) => {
        if (propuesta.accion === "movimiento"
          && propuesta.valores.tipoDeMovimiento === TIPOS_CAPTURA.INGRESO
          && !propuesta.valores.categoria) {
          propuesta.valores.categoria = "ingreso";
        }
      });
      const historial = propuestas.some(leFaltaAlgo) ? await leerHistorial() : [];
      propuestas.forEach((propuesta) => {
        aplicarHabitos(propuesta, historial);
        aplicarPreferencias(propuesta);
      });

      setEstadoAvatar("reposo");
      setPensando(false);

      if (irA) {
        navigate(irA);
        decirBot(`Te llevé a ${RUTAS_ASISTENTE[irA]}.`, { estado: "exito" });
      }

      // "Borra lo del uber": se confirma antes que cualquier registro nuevo del mismo mensaje.
      const porDeshacer = deshacer ? prepararDeshacer(deshacer) : null;
      if (deshacer && propuestas.length === 0) {
        fallaRef.current = null;
        if (porDeshacer) {
          colaRef.current.push(porDeshacer);
          continuar();
        }
        return;
      }

      // Aún no elige si "mis gastos" son solo los personales o todos: se pregunta una vez.
      if (respuestaConsulta?.preguntarAlcance) {
        fallaRef.current = null;
        colaRef.current.push({ accion: "alcanceGastos", consulta });
        continuar();
        return;
      }

      /*
       * Sin respuesta útil (una consulta que no encontró nada que mostrar).
       * La primera vez se ofrece revisar todo; si el mensaje que
       * sigue tampoco se resuelve (o es un "no me contestaste"), se revisa ya.
       */
      const sinRespuesta = propuestas.length === 0 && !irA && !imagen
        && (esAbierta || (respuestaConsulta && !respuestaConsulta.resumen && !respuestaConsulta.reporte));
      const fallaAnterior = fallaRef.current;
      if (fallaAnterior && propuestas.length === 0 && !irA && !imagen && (sinRespuesta || !consulta)) {
        if (respuestaConsulta) decirBot(respuestaConsulta.texto);
        await revisarTodo(`${fallaAnterior.pregunta}\n${texto}`);
        return;
      }
      // Una pregunta abierta se contesta de una vez: pedir confirmación solo retrasaba la respuesta.
      if (esAbierta && !irA && !imagen) {
        await revisarTodo(abiertaAnterior ? `${abiertaAnterior}\n${texto}` : texto);
        return;
      }
      if (sinRespuesta) {
        fallaRef.current = { pregunta: texto };
        if (respuestaConsulta) decirBot(respuestaConsulta.texto);
        colaRef.current.push({
          accion: "lecturaAmplia",
          pregunta: texto,
          motivo: "Eso es lo que encontré con lo que reviso normalmente. ¿Quieres que revise todos tus datos para contestarte mejor?",
        });
        continuar();
        return;
      }
      fallaRef.current = null;

      if (respuestaConsulta) {
        decirRespuesta(respuestaConsulta, consulta);
        return;
      }

      // Si se entendió algo útil, los "no es una captura" sobran.
      if (propuestas.length > 0 || !textoLibre) {
        descartadas.forEach(({ motivo }) => decirBot(motivo, { estado: "aviso" }));
      }

      if (propuestas.length === 0) {
        if (textoLibre) {
          recordar("asistente", textoLibre);
          decirBot(textoLibre);
        } else if (!irA) {
          decirBot(imagen
            ? "No encontré nada que registrar en esa imagen. Prueba con una foto más clara del ticket."
            : "No entendí si quieres registrar algo o preguntar por tus datos. Prueba con “gasté 150 en tacos con efectivo” o “¿en qué gasté más este mes?”.");
        }
        return;
      }

      // Con dos o más completas se confirman juntas; si no, una por una como siempre.
      const porLote = propuestas.filter(estaLista).length >= 2;
      if (propuestas.length > 1 && !porLote) {
        decirBot(`Encontré ${propuestas.length} cosas por registrar. Vamos una por una.`);
      }

      colaRef.current.push(
        ...(porDeshacer ? [porDeshacer] : []),
        ...(porLote ? [{ accion: "lote", propuestas }] : propuestas),
        // La pregunta del mismo mensaje se contesta al final, ya con lo guardado.
        ...(consulta ? [{ accion: "consulta", consulta, texto }] : []),
      );
      continuar();
    } catch (error) {
      setEstadoAvatar("reposo");
      setPensando(false);
      if (!(error instanceof ErrorCapturaIA)) console.error("Error del asistente", error);
      decirBot(error instanceof ErrorCapturaIA ? error.message : "Algo falló. Inténtalo de nuevo.");
    }
  }, [continuar, decirBot, decirRespuesta, leerHistorial, navigate, prepararDeshacer, recordar, revisarTodo]);
  consultarIARef.current = consultarIA;

  /* "No, fueron 250", "ponlo ayer", "quita el detergente": la IA corrige el registro que espera confirmación. */
  const corregirConIA = useCallback(async (texto) => {
    const propuesta = actualRef.current;
    const noEntendi = () => decirBot("No entendí qué cambiar. Dime solo el cambio (“fueron 250”, “ponlo ayer”, “con efectivo”), o responde “sí” para guardarlo o “cancelar”.");
    const mensaje = construirMensajeCorreccion(propuesta, texto);
    if (!mensaje) {
      noEntendi();
      return;
    }

    setPensando(true);
    setEstadoAvatar("pensando");
    try {
      const cuentas = cuentasActivas();
      const instituciones = institucionesActivas();
      const uid = useAppStore.getState().usuario?.uid;
      // Cada registro se corrige con el mismo contexto con que se interpretó.
      const catalogoDespensa = propuesta.accion === "despensa" && uid
        ? await obtenerCatalogoDespensa(uid).catch(() => null)
        : null;
      const empresasIngresos = propuesta.accion === "pagoEmpleo" ? propuesta.empleos || [] : [];
      const registrosIngresos = propuesta.accion === "pagoEmpleo" ? propuesta.registrosAnio || [] : [];

      const respuesta = await solicitarCaptura({ mensaje, cuentas, instituciones, catalogoDespensa, empleos: empresasIngresos });
      const corregida = fusionarCorreccion(propuesta, interpretarCaptura(respuesta, {
        cuentas,
        instituciones,
        catalogoDespensa,
        empresasIngresos,
        registrosIngresos,
      }));

      if (!corregida) {
        noEntendi();
        return;
      }
      actualRef.current = corregida;
      preguntar(corregida);
    } catch (error) {
      if (!(error instanceof ErrorCapturaIA)) console.error("Error al corregir desde el asistente", error);
      decirBot(error instanceof ErrorCapturaIA ? error.message : "Algo falló. Inténtalo de nuevo.");
    } finally {
      setPensando(false);
      setEstadoAvatar("reposo");
    }
  }, [decirBot, preguntar]);

  const enviarTexto = useCallback((texto) => {
    const limpio = String(texto || "").trim();
    if (!limpio || pensando) return;

    // Paso de texto libre (nombre del trabajo, monto, horas, banco): lo escrito es la respuesta.
    if (pregunta?.paso === PASOS.TEXTO && actualRef.current && !PALABRAS_NO.includes(normalizar(limpio))) {
      const propuesta = actualRef.current;
      agregar({ autor: "usuario", texto: limpio });
      const aviso = aplicarTexto(propuesta, limpio);
      if (aviso) decirBot(aviso);
      else if (propuesta.accion === "nuevaCuenta") pedirAltaCuenta(propuesta);
      else preguntar(propuesta);
      return;
    }

    // Hay una pregunta abierta: lo escrito se toma como respuesta.
    if (pregunta && actualRef.current) {
      const opcion = buscarOpcionEscrita(limpio, pregunta, actualRef.current);
      if (opcion) {
        aplicarRespuesta({ ...opcion, etiqueta: limpio });
        return;
      }

      // Ignorar la sugerencia del día y escribir otra cosa la deja para otro día.
      if (actualRef.current.accion === "sugerencia") {
        setPregunta(null);
        actualRef.current = null;
        agregar({ autor: "usuario", texto: limpio });
        const charla = responderCharla(limpio);
        if (charla) decirBot(charla);
        else consultarIA(limpio);
        return;
      }

      // Con la oferta de revisar todo (o la de solo personales/todos) abierta, escribir otra cosa es otra pregunta.
      if (["lecturaAmplia", "alcanceGastos"].includes(actualRef.current.accion)) {
        setPregunta(null);
        actualRef.current = null;
        agregar({ autor: "usuario", texto: limpio });
        consultarIA(limpio);
        return;
      }

      agregar({ autor: "usuario", texto: limpio });
      if (admiteCorreccion(actualRef.current)) {
        corregirConIA(limpio);
        return;
      }
      if (actualRef.current.accion === "deshacer") {
        decirBot("Responde “sí” para borrarlo o “no” para dejarlo.");
        return;
      }
      if (actualRef.current.accion === "lote") {
        decirBot("Responde “sí” para guardar todo o “cancelar”. Para cambiar alguno, elige “Revisar uno por uno”.");
        return;
      }
      decirBot(pregunta.paso === PASOS.CONFIRMAR
        ? "Responde “sí” para guardarlo, “editar” para abrirlo en el formulario o “cancelar”."
        : "No encontré esa opción. Toca una de las de arriba o escribe “cancelar”.");
      return;
    }

    agregar({ autor: "usuario", texto: limpio });

    // "Deshaz", "borra los dos últimos", "deshaz todo": lo guardado en esta conversación, sin gastar una llamada a la IA.
    const pedidoDeshacer = leerDeshacer(limpio);
    if (pedidoDeshacer) {
      const propuesta = prepararDeshacer(pedidoDeshacer);
      if (propuesta) {
        actualRef.current = propuesta;
        preguntar(propuesta);
      }
      return;
    }

    // "Hola", "gracias", "¿qué puedes hacer?": se contesta sin gastar una llamada a la IA.
    const charla = responderCharla(limpio);
    if (charla) {
      decirBot(charla);
      return;
    }

    consultarIA(limpio);
  }, [agregar, aplicarRespuesta, consultarIA, corregirConIA, decirBot, pedirAltaCuenta, pensando, pregunta, preguntar, prepararDeshacer]);

  /*
   * Al abrir el chat: si hay una sugerencia para hoy y no hay nada en curso,
   * se ofrece. Si las preferencias aún no cargan, se reintenta en la próxima
   * apertura.
   */
  const ofrecerSugerencia = useCallback(async () => {
    if (sugerenciaRevisadaRef.current || pensando || actualRef.current) return;
    if (!useAppStore.getState().preferenciasCargadas) return;
    sugerenciaRevisadaRef.current = true;

    const sugerencia = await cargarSugerencia();
    if (!sugerencia) return;
    // Mientras se buscaba, el usuario empezó otra cosa: se intenta en la siguiente apertura.
    if (actualRef.current || colaRef.current.length) {
      sugerenciaRevisadaRef.current = false;
      return;
    }

    marcarSugerenciaOfrecida();
    actualRef.current = { accion: "sugerencia", ...sugerencia };
    preguntar(actualRef.current);
  }, [pensando, preguntar]);

  /*
   * Foto de un ticket o de productos. Si había una pregunta abierta se da por
   * cancelada: la imagen empieza una captura nueva.
   */
  const enviarImagen = useCallback((imagen, texto = "") => {
    if (!imagen || pensando) return;
    const limpio = String(texto || "").trim();

    if (pregunta && actualRef.current) {
      colaRef.current = [];
      actualRef.current = null;
      setPregunta(null);
    }

    agregar({ autor: "usuario", texto: limpio, imagen });
    consultarIA(limpio, imagen);
  }, [agregar, consultarIA, pensando, pregunta]);

  const elegirOpcion = useCallback((mensajeId, opcion) => {
    if (pensando || pregunta?.mensajeId !== mensajeId) return;
    aplicarRespuesta(opcion);
  }, [aplicarRespuesta, pensando, pregunta]);

  /* Botón de seguimiento bajo la última respuesta ("¿Y el mes pasado?"). */
  const elegirSeguimiento = useCallback((mensajeId, indice) => {
    if (pensando || pregunta || actualRef.current) return;
    const seguimiento = mensajes.find((mensaje) => mensaje.id === mensajeId)?.seguimientos?.[indice];
    if (!seguimiento) return;
    agregar({ autor: "usuario", texto: seguimiento.etiqueta });

    if (seguimiento.deshacer) {
      const propuesta = prepararDeshacer(seguimiento.deshacer);
      if (propuesta) {
        actualRef.current = propuesta;
        preguntar(propuesta);
      }
      return;
    }

    recordar("usuario", seguimiento.etiqueta);
    responderSinIA(seguimiento.consulta, seguimiento.etiqueta);
  }, [agregar, mensajes, pensando, pregunta, preguntar, prepararDeshacer, recordar, responderSinIA]);

  const reiniciar = useCallback(() => {
    colaRef.current = [];
    pilaRef.current = [];
    memoriaRef.current = [];
    abiertaAnteriorRef.current = "";
    consultaAnteriorRef.current = null;
    fallaRef.current = null;
    actualRef.current = null;
    setPregunta(null);
    setPensando(false);
    setEstadoAvatar("reposo");
    setMensajes([mensajeBienvenida()]);
  }, []);

  return {
    mensajes,
    pensando,
    estadoAvatar,
    preguntaActivaId: pregunta?.mensajeId || null,
    enviarTexto,
    enviarImagen,
    elegirOpcion,
    elegirSeguimiento,
    reiniciar,
    ofrecerSugerencia,
  };
};
