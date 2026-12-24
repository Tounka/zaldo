import { fechaLocalISO } from "../utils/fechas";
import {
  CATEGORIAS_CAPTURA,
  CATEGORIAS_INTERNAS,
  LIMITE_CAPTURAS_POR_MENSAJE,
  LIMITE_NOTA_CAPTURA,
  TIPOS_CAPTURA,
  VERSION_CONTRATO_CAPTURA,
} from "./contratoCaptura";
import { interpretarDespensa, interpretarSalidaDespensa } from "./interpretarDespensa.js";
import { interpretarAltas } from "./interpretarAltas.js";
import { interpretarPagosEmpleo } from "./interpretarPagosEmpleo.js";
import { LIMITE_PREGUNTA_IA } from "./metodoAnalisis.js";
import { interpretarDeshacer } from "./deshacerCaptura.js";
import {
  LIMITE_RESPUESTA_IA,
  LIMITE_TEXTO_CONSULTA,
  MARCAS_CONSULTA,
  REPORTES_CONSULTA,
  RUTAS_ASISTENTE,
  TEMAS_CONSULTA,
} from "./contratoConsulta.js";

/*
 * Convierte la respuesta de la IA en propuestas listas para los modales que ya
 * existen. Todo lo que llega de la IA se trata como dato no confiable: se
 * revisa campo por campo y lo que no cuadra se descarta con un aviso, en vez
 * de "arreglarlo" adivinando.
 *
 * No escribe nada. El resultado se usa así:
 *   - accion "movimiento"    → abrirAgregarMovimiento({ cuenta, valores })
 *   - accion "transferencia" → abrirMovimientoEntreCuentas({ cuentaOrigen, cuentaDestino })
 *   - `despensa` (compra del súper) → registrarEntradaLoteIADespensa
 * y el usuario confirma antes de guardar.
 */

const VALORES_CATEGORIA = new Set(CATEGORIAS_CAPTURA.map((categoria) => categoria.value));
const LIMITE_DUDAS = 5;
const DIAS_ANTIGUEDAD_SOSPECHOSA = 365;

const normalizarTexto = (valor) => String(valor || "")
  .normalize("NFD")
  .replace(/[̀-ͯ]/g, "")
  .replace(/\s+/g, " ")
  .trim()
  .toLowerCase();

const limpiarTexto = (valor, limite) => String(valor ?? "")
  .replace(/\s+/g, " ")
  .trim()
  .slice(0, limite);

/*
 * Los modelos a veces envuelven el JSON en ```json ... ```. Se acepta eso y
 * también un objeto ya parseado (cuando el proveedor devuelve tool_use).
 */
export const leerRespuestaIA = (respuesta) => {
  if (respuesta && typeof respuesta === "object") return respuesta;

  const texto = String(respuesta || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");

  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
};

const leerMonto = (valor) => {
  const monto = Number(valor);
  if (!Number.isFinite(monto) || monto <= 0) return null;
  return Math.round(monto * 100) / 100;
};

/*
 * Primero por id exacto; si la IA mandó el nombre en lugar del id, se acepta
 * solo cuando coincide con UNA cuenta. Ante dos cuentas parecidas no se elige.
 */
const resolverCuenta = (referencia, cuentas) => {
  if (!referencia) return null;

  const porId = cuentas.find((cuenta) => cuenta.id === referencia);
  if (porId) return porId;

  const buscado = normalizarTexto(referencia);
  const porNombre = cuentas.filter((cuenta) => normalizarTexto(cuenta.nombre) === buscado);
  return porNombre.length === 1 ? porNombre[0] : null;
};

const esFechaReal = (texto) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const [anio, mes, dia] = texto.split("-").map(Number);
  const fecha = new Date(anio, mes - 1, dia);
  return fecha.getFullYear() === anio && fecha.getMonth() === mes - 1 && fecha.getDate() === dia;
};

const resolverFecha = (valor, hoyISO, advertencias) => {
  if (!valor) return hoyISO;

  const texto = String(valor).trim();
  if (!esFechaReal(texto)) {
    advertencias.push(`La fecha "${texto}" no es válida; se usó hoy.`);
    return hoyISO;
  }

  // YYYY-MM-DD se compara bien como texto.
  if (texto > hoyISO) {
    advertencias.push(`La fecha ${texto} es futura; se usó hoy.`);
    return hoyISO;
  }

  const limite = new Date(`${hoyISO}T12:00:00`);
  limite.setDate(limite.getDate() - DIAS_ANTIGUEDAD_SOSPECHOSA);
  if (texto < fechaLocalISO(limite)) {
    advertencias.push(`La fecha ${texto} tiene más de un año; revísala.`);
  }

  return texto;
};

const resolverCategoria = (valor, tipo, advertencias) => {
  const categoria = String(valor || "").trim();
  if (!categoria) return "";

  if (CATEGORIAS_INTERNAS.includes(categoria)) {
    advertencias.push("Parece un movimiento entre tus cuentas; si lo es, regístralo como transferencia.");
    return "";
  }

  if (!VALORES_CATEGORIA.has(categoria)) {
    advertencias.push(`La categoría "${categoria}" no existe; elige una.`);
    return "";
  }

  // "ingreso" como categoría solo tiene sentido en un ingreso.
  if (categoria === "ingreso" && tipo !== TIPOS_CAPTURA.INGRESO) return "";

  return categoria;
};

const leerDudas = (dudas) => (Array.isArray(dudas) ? dudas : [])
  .map((duda) => limpiarTexto(duda, LIMITE_NOTA_CAPTURA))
  .filter(Boolean)
  .slice(0, LIMITE_DUDAS);

const construirMovimiento = (captura, monto, cuentas, hoyISO, advertencias) => {
  const tipo = captura.tipo;
  const cuenta = resolverCuenta(captura.cuentaId, cuentas);
  if (!cuenta) advertencias.push("No quedó clara la cuenta; elígela antes de guardar.");

  const esGasto = tipo === TIPOS_CAPTURA.GASTO;
  const valores = {
    tipoDeMovimiento: tipo,
    // El formulario trabaja el monto como texto, igual que cuando se teclea.
    monto: String(monto),
    categoria: resolverCategoria(captura.categoria, tipo, advertencias),
    nota: limpiarTexto(captura.nota, LIMITE_NOTA_CAPTURA),
    fechaMovimiento: resolverFecha(captura.fecha, hoyISO, advertencias),
    esPersonal: esGasto && captura.esPersonal === true,
    esExtraordinario: esGasto && captura.esExtraordinario === true,
  };

  // Si no se indica, se deja el valor por defecto que pone el propio modal.
  if (esGasto && cuenta?.tipoDeCuenta === "credito"
    && ["msi", "revolvente"].includes(captura.pagoAMeses)) {
    valores.pagoAMeses = captura.pagoAMeses;
  }

  // Si la IA no dijo nada de "personal", el hook aplica la preferencia del perfil.
  return { accion: "movimiento", cuenta, valores, personalIndicado: esGasto && typeof captura.esPersonal === "boolean" };
};

const construirTransferencia = (captura, monto, cuentas, advertencias, hoyISO) => {
  const cuentaOrigen = resolverCuenta(captura.cuentaId, cuentas);
  let cuentaDestino = resolverCuenta(captura.cuentaDestinoId, cuentas);

  if (!cuentaOrigen) advertencias.push("No quedó clara la cuenta de origen.");
  if (!cuentaDestino) advertencias.push("No quedó clara la cuenta de destino.");

  if (cuentaOrigen && cuentaDestino && cuentaOrigen.id === cuentaDestino.id) {
    advertencias.push("Origen y destino son la misma cuenta; elige el destino.");
    cuentaDestino = null;
  }

  return {
    accion: "transferencia",
    cuentaOrigen,
    cuentaDestino,
    monto,
    fechaMovimiento: resolverFecha(captura.fecha, hoyISO, advertencias),
    nota: limpiarTexto(captura.nota, LIMITE_NOTA_CAPTURA),
  };
};

const TEMAS_VALIDOS = new Set(Object.values(TEMAS_CONSULTA));
const TODAS_LAS_CATEGORIAS = new Set([...VALORES_CATEGORIA, ...CATEGORIAS_INTERNAS]);

/*
 * Consulta sobre los datos del usuario. Un periodo inválido no descarta la
 * pregunta: queda en null y responderConsulta usa el periodo por defecto.
 */
const interpretarConsulta = (consulta, cuentas, hoyISO) => {
  if (!consulta || typeof consulta !== "object" || !TEMAS_VALIDOS.has(consulta.tema)) return null;

  const fecha = (valor) => {
    const texto = String(valor || "").trim();
    return esFechaReal(texto) ? texto : null;
  };

  let desde = fecha(consulta.desde);
  let hasta = fecha(consulta.hasta);
  if (hasta && hasta > hoyISO) hasta = hoyISO;
  if (desde && hasta && desde > hasta) [desde, hasta] = [hasta, desde];

  const categoria = TODAS_LAS_CATEGORIAS.has(consulta.categoria) ? consulta.categoria : "";

  return {
    tema: consulta.tema,
    desde,
    hasta,
    categoria,
    cuenta: resolverCuenta(consulta.cuentaId, cuentas),
    texto: limpiarTexto(consulta.texto, LIMITE_TEXTO_CONSULTA),
    marca: MARCAS_CONSULTA.includes(consulta.marca) ? consulta.marca : "",
    orden: consulta.orden === "menor" ? "menor" : "mayor",
    // Un id de reporte solo tiene sentido con el tema "reporte".
    reporte: consulta.tema === TEMAS_CONSULTA.REPORTE && REPORTES_CONSULTA.includes(consulta.reporte)
      ? consulta.reporte
      : "",
    pregunta: consulta.tema === TEMAS_CONSULTA.REPORTE ? limpiarTexto(consulta.pregunta, LIMITE_PREGUNTA_IA) : "",
  };
};

/**
 * @param respuesta  Texto u objeto devuelto por la IA.
 * @param cuentas    Cuentas activas del usuario (useAppStore().cuentas).
 * @param hoy        Inyectable para pruebas.
 * @param catalogoDespensa  Para ubicar compras y salidas en los productos que ya existen.
 * @param instituciones Instituciones activas, para no duplicarlas al crear.
 * @returns {{ version, propuestas: object[], descartadas: {indice, motivo}[], despensa: object|null,
 *            salidaDespensa: object|null, altas: object[], pagosEmpleo: object[],
 *            consulta: object|null, deshacer: object|null, respuesta: string, irA: string|null }}
 */
export const interpretarCaptura = (respuesta, {
  cuentas = [],
  instituciones = [],
  hoy = new Date(),
  catalogoDespensa = null,
  empresasIngresos = [],
  registrosIngresos = [],
} = {}) => {
  const resultado = {
    version: VERSION_CONTRATO_CAPTURA,
    propuestas: [],
    descartadas: [],
    despensa: null,
    salidaDespensa: null,
    altas: [],
    pagosEmpleo: [],
    consulta: null,
    deshacer: null,
    respuesta: "",
    irA: null,
  };
  const datos = leerRespuestaIA(respuesta);

  if (!datos || !Array.isArray(datos.capturas)) {
    resultado.descartadas.push({ indice: -1, motivo: "La respuesta de la IA no tiene el formato esperado." });
    return resultado;
  }

  const cuentasActivas = cuentas.filter((cuenta) => cuenta?.id && cuenta.activo !== false);
  const hoyISO = fechaLocalISO(hoy);

  resultado.consulta = interpretarConsulta(datos.consulta, cuentasActivas, hoyISO);
  // Un Worker anterior no manda `deshacer`: simplemente no hay.
  resultado.deshacer = interpretarDeshacer(datos.deshacer);
  resultado.respuesta = limpiarTexto(datos.respuesta, LIMITE_RESPUESTA_IA);
  resultado.irA = Object.hasOwn(RUTAS_ASISTENTE, datos.irA) ? datos.irA : null;

  // Un Worker anterior no manda `altas`: simplemente no hay.
  const altas = interpretarAltas(datos.altas, { cuentas: cuentasActivas, instituciones });
  resultado.altas = altas.propuestas;
  resultado.descartadas.push(...altas.descartadas);

  // Un Worker anterior no manda `pagosEmpleo`: simplemente no hay.
  const pagos = interpretarPagosEmpleo(datos.pagosEmpleo, {
    empresas: empresasIngresos,
    cuentas: cuentasActivas,
    registros: registrosIngresos,
    resolverFecha: (valor, advertencias) => resolverFecha(valor, hoyISO, advertencias),
  });
  resultado.pagosEmpleo = pagos.propuestas;
  resultado.descartadas.push(...pagos.descartadas);

  resultado.salidaDespensa = interpretarSalidaDespensa(datos.salidaDespensa, { catalogo: catalogoDespensa });
  resultado.despensa = interpretarDespensa(datos.despensa, {
    catalogo: catalogoDespensa,
    cuentas: cuentasActivas,
    resolverFecha: (valor, advertencias) => resolverFecha(valor, hoyISO, advertencias),
  });

  datos.capturas.forEach((captura, indice) => {
    if (indice >= LIMITE_CAPTURAS_POR_MENSAJE) {
      resultado.descartadas.push({ indice, motivo: "Se superó el máximo de capturas por mensaje." });
      return;
    }

    if (!captura || typeof captura !== "object") {
      resultado.descartadas.push({ indice, motivo: "Captura vacía." });
      return;
    }

    const tipo = captura.tipo;
    const tiposValidos = [TIPOS_CAPTURA.GASTO, TIPOS_CAPTURA.INGRESO, TIPOS_CAPTURA.TRANSFERENCIA];
    if (!tiposValidos.includes(tipo)) {
      const dudas = leerDudas(captura.dudas);
      resultado.descartadas.push({
        indice,
        motivo: dudas[0] || "No se identificó si es gasto, ingreso o transferencia.",
      });
      return;
    }

    const monto = leerMonto(captura.monto);
    if (monto === null) {
      resultado.descartadas.push({ indice, motivo: "El monto no es un número positivo." });
      return;
    }

    const advertencias = leerDudas(captura.dudas);
    const propuesta = tipo === TIPOS_CAPTURA.TRANSFERENCIA
      ? construirTransferencia(captura, monto, cuentasActivas, advertencias)
      : construirMovimiento(captura, monto, cuentasActivas, hoyISO, advertencias);

    resultado.propuestas.push({ ...propuesta, indice, advertencias });
  });

  return resultado;
};
