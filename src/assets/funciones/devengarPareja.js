import { festejarTopo } from "../stores/useTopoStore";
import { borrarMovimiento, registrarMovimiento, registrarMovimientosEnLote } from "./registrarMovimientos";
import {
  actualizarDevengoAlLote, actualizarDevengoEnCorte, actualizarPerfilMiembroPareja,
} from "./firebase/pareja";
import { construirMovimientosDevengo, redondearCentavos } from "./parejaCalculos";
import { CONFIG_CATEGORIAS } from "./utils/coloresCategorias";
import { fechaLocalISO } from "./utils/fechas";
import { recordarUltimaCuentaUsada, registrarUsoCategoria } from "./utils/preferenciasCaptura";

const etiquetasCategoriasMap = Object.fromEntries(
  Object.entries(CONFIG_CATEGORIAS).map(([clave, cfg]) => [clave, cfg.label]),
);

/**
 * Devenga los gastos de un corte mensual en la cuenta/tarjeta personal del
 * usuario autenticado.
 *
 * - Los movimientos, el saldo y el estado del corte van en un solo lote: si algo
 *   falla no se guarda nada y se puede reintentar sin duplicar cargos.
 * - Si `afectarSaldo` es `false`, crea los movimientos por categoría en el
 *   historial de Zaldo sin volver a descontar el saldo de la cuenta (útil si el
 *   usuario ya descontó su 50% de salario al transferirlo al fondo compartido).
 */
export const devengarCorteEnCuentaPersonal = async ({
  parejaId,
  corte,
  uid,
  cuenta,
  modoAgrupacion = "categoria",
  afectarSaldo = true,
  fechaISO = "",
  recordarCuenta = true,
}) => {
  if (!parejaId || !corte?.id || !uid || !cuenta?.id) {
    throw new Error("Faltan datos para devengar el corte en tu tarjeta.");
  }

  const estadoPrevio = corte?.devengos?.[uid]?.estado;
  if (estadoPrevio === "devengado") {
    throw new Error("Ya devengaste tu parte de este corte.");
  }

  const fechaFinal = fechaISO || fechaLocalISO();
  const movimientosPlan = construirMovimientosDevengo({
    corte,
    uid,
    modoAgrupacion,
    fechaISO: fechaFinal,
    etiquetasCategorias: etiquetasCategoriasMap,
  });

  if (movimientosPlan.length === 0) {
    throw new Error("No tienes monto por devengar en este corte.");
  }

  const totalDevengado = redondearCentavos(
    movimientosPlan.reduce((total, item) => total + Number(item.monto || 0), 0),
  );
  let infoDevengo = null;

  const resultado = await registrarMovimientosEnLote({
    lista: movimientosPlan,
    cuenta,
    uid,
    afectarSaldo,
    agregarAlLote: (lote, movimientos) => {
      infoDevengo = {
        estado: "devengado",
        totalADevengar: redondearCentavos(corte?.totalPorMiembro?.[uid] ?? totalDevengado),
        totalDevengado,
        cuentaId: cuenta.id,
        cuentaNombre: cuenta.nombre,
        afectoSaldo: Boolean(afectarSaldo),
        modoAgrupacion,
        fechaDevengoISO: fechaFinal,
        cantidadMovimientos: movimientos.length,
        movimientosGenerados: movimientos.map((mov) => ({
          movId: mov.movId,
          fechaMovimiento: mov.fechaMovimiento,
          monto: mov.monto,
          cuentaAsociada: mov.cuentaAsociada,
          nombreCuenta: mov.nombreCuenta,
          categoria: mov.categoria,
          nota: mov.nota,
        })),
      };
      actualizarDevengoAlLote(lote, parejaId, corte.id, uid, infoDevengo);
    },
  });
  if (!resultado) throw new Error("No se registró ningún cargo. Intenta de nuevo.");

  if (afectarSaldo) {
    recordarUltimaCuentaUsada(cuenta.id);
    movimientosPlan.forEach((item) => registrarUsoCategoria(item.categoria));
  }

  if (recordarCuenta) {
    actualizarPerfilMiembroPareja(parejaId, uid, { cuentaDevengoId: cuenta.id }).catch(() => {});
  }

  festejarTopo("celebrando", `¡Corte devengado en ${cuenta.nombre}!`);

  return { infoDevengo, cuenta: resultado.cuenta };
};

/**
 * Revierte un devengo hecho por el usuario actual (p. ej. si eligió otra
 * tarjeta): borra los movimientos generados en su Zaldo y, si había descontado
 * saldo, regresa el monto a esa tarjeta.
 */
export const revertirDevengoCorte = async ({ parejaId, corte, uid }) => {
  const devengo = corte?.devengos?.[uid];
  if (!devengo || devengo.estado !== "devengado") {
    throw new Error("Este corte no tiene un devengo tuyo para revertir.");
  }

  const generados = Array.isArray(devengo.movimientosGenerados) ? devengo.movimientosGenerados : [];
  let noEncontrados = 0;

  // Si uno falla, lanza y el corte sigue devengado; al reintentar, los ya borrados se omiten.
  for (const movimiento of generados) {
    const resultado = await borrarMovimiento({ movimiento, uid, ajustarSaldo: Boolean(devengo.afectoSaldo) });
    if (!resultado) noEncontrados += 1;
  }

  const devengoReiniciado = {
    estado: (corte?.totalPorMiembro?.[uid] || 0) > 0 ? "pendiente" : "sin_cargo",
    totalADevengar: redondearCentavos(corte?.totalPorMiembro?.[uid] || 0),
    cuentaId: "",
    cuentaNombre: "",
    afectoSaldo: true,
    modoAgrupacion: "categoria",
    fechaDevengoISO: "",
    movimientosGenerados: [],
  };

  await actualizarDevengoEnCorte(parejaId, corte.id, uid, devengoReiniciado);
  return { devengo: devengoReiniciado, noEncontrados };
};

/**
 * Opcionalmente registra el aporte al fondo compartido (o liquidación) como
 * salida/transferencia en una cuenta personal (p. ej. débito) en Zaldo para
 * mantener sus saldos cuadrados al instante.
 */
export const descontarAporteDeCuentaPersonal = async ({
  cuenta,
  monto,
  nota,
  fechaISO,
  uid,
  esLiquidacion = false,
  agregarAlLote = null,
}) => {
  if (!cuenta?.id || !uid || Number(monto) <= 0) return null;
  const prefijo = esLiquidacion ? "Liquidación pareja" : "Aporte fondo pareja";
  const notaDefecto = esLiquidacion
    ? "Liquidación de gastos compartidos en pareja"
    : "Aporte al fondo compartido en pareja";
  return registrarMovimiento({
    valores: {
      monto: redondearCentavos(monto),
      tipoDeMovimiento: "gasto",
      categoria: "transferencia",
      nota: nota ? `${prefijo} · ${nota}` : notaDefecto,
      fechaMovimiento: fechaISO || fechaLocalISO(),
      esPersonal: false,
      esExtraordinario: false,
      pagoAMeses: null,
    },
    cuenta,
    uid,
    festejar: false,
    agregarAlLote,
  });
};

/**
 * Opcionalmente registra el reembolso o retiro del fondo compartido como
 * ingreso/abono en una cuenta personal de Zaldo (débito, efectivo o abono a
 * tarjeta de crédito) para que el saldo personal quede cuadrado al instante.
 */
export const abonarReembolsoACuentaPersonal = async ({
  cuenta,
  monto,
  nota,
  fechaISO,
  uid,
  esReembolso = true,
  agregarAlLote = null,
}) => {
  if (!cuenta?.id || !uid || Number(monto) <= 0) return null;
  const esCredito = cuenta.tipoDeCuenta === "credito";
  const prefijo = esReembolso ? "Reembolso fondo pareja" : "Retiro fondo pareja";
  const notaDefecto = esReembolso
    ? "Reembolso de gastos compartidos desde el fondo en pareja"
    : "Retiro de sobrante del fondo en pareja";
  return registrarMovimiento({
    valores: {
      monto: redondearCentavos(monto),
      tipoDeMovimiento: "ingreso",
      categoria: esCredito ? "pagoTarjeta" : "transferencia",
      nota: nota ? `${prefijo} · ${nota}` : notaDefecto,
      fechaMovimiento: fechaISO || fechaLocalISO(),
      esPersonal: false,
      esExtraordinario: false,
      pagoAMeses: null,
    },
    cuenta,
    uid,
    festejar: false,
    agregarAlLote,
  });
};
