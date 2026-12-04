import { useAppStore } from "../stores/useAppStore";
import { festejarTopo } from "../stores/useTopoStore";
import { registrarMovimiento, deshacerMovimiento } from "./registrarMovimientos";
import { agregarMovimiento, eliminarMovimiento } from "./firebase/movimientos";
import { actualizarDevengoEnCorte, actualizarPerfilMiembroPareja } from "./firebase/pareja";
import { construirMovimientosDevengo, redondearCentavos } from "./parejaCalculos";
import { CONFIG_CATEGORIAS } from "./utils/coloresCategorias";
import { convertirADatosFecha, fechaLocalISO } from "./utils/fechas";

const etiquetasCategoriasMap = Object.fromEntries(
  Object.entries(CONFIG_CATEGORIAS).map(([clave, cfg]) => [clave, cfg.label]),
);

const agregarSoloACacheMovimientos = (movimiento) => {
  const { movimientos, setMovimientos } = useAppStore.getState();
  if (Object.keys(movimientos).length === 0) return;

  const fecha = movimiento?.fechaMovimiento?.toDate
    ? convertirADatosFecha(movimiento.fechaMovimiento.toDate())
    : convertirADatosFecha(new Date());
  const key = `${fecha.anio}${fecha.mes}`;

  setMovimientos((prev) => ({
    ...prev,
    [key]: [...(prev[key] || []), movimiento],
  }));
};

const quitarDeCacheMovimientosLocal = (movimiento) => {
  const { movimientos, setMovimientos } = useAppStore.getState();
  const fecha = movimiento?.fechaMovimiento?.toDate
    ? convertirADatosFecha(movimiento.fechaMovimiento.toDate())
    : null;
  if (!fecha) return;
  const key = `${fecha.anio}${fecha.mes}`;
  if (!movimientos[key]) return;

  setMovimientos((prev) => {
    const lista = prev[key] || [];
    const idx = lista.findIndex((actual) => (
      Number(actual.fechaMovimiento?.seconds) === Number(movimiento.fechaMovimiento?.seconds)
      && Number(actual.fechaMovimiento?.nanoseconds || 0) === Number(movimiento.fechaMovimiento?.nanoseconds || 0)
      && Number(actual.monto) === Number(movimiento.monto)
      && (actual.nota || "") === (movimiento.nota || "")
    ));
    if (idx === -1) return prev;
    return { ...prev, [key]: lista.filter((_, i) => i !== idx) };
  });
};

/**
 * Devenga los gastos de un corte mensual en la cuenta/tarjeta personal del
 * usuario autenticado.
 *
 * - Ejecuta cada movimiento de forma secuencial para encadenar el saldo nuevo
 *   de la cuenta y evitar sobreescrituras si hay varias categorías en el corte.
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

  let cuentaActual = { ...cuenta };
  const movimientosGenerados = [];
  let totalDevengado = 0;

  for (const item of movimientosPlan) {
    if (afectarSaldo) {
      const resultado = await registrarMovimiento({
        valores: item,
        cuenta: cuentaActual,
        uid,
        festejar: false,
      });
      if (!resultado?.movimiento) {
        throw new Error("Ocurrió un error al registrar uno de los gastos en tu tarjeta.");
      }
      cuentaActual = resultado.cuenta;
      movimientosGenerados.push({
        fechaMovimiento: resultado.movimiento.fechaMovimiento,
        monto: resultado.movimiento.monto,
        cuentaAsociada: resultado.movimiento.cuentaAsociada,
        nombreCuenta: resultado.movimiento.nombreCuenta,
        categoria: resultado.movimiento.categoria,
        nota: resultado.movimiento.nota,
      });
    } else {
      const movimiento = await agregarMovimiento(
        {
          ...item,
          cuentaAsociada: cuentaActual.id,
          nombreCuenta: cuentaActual.nombre,
        },
        uid,
      );
      if (!movimiento) {
        throw new Error("Ocurrió un error al guardar uno de los movimientos del corte.");
      }
      agregarSoloACacheMovimientos(movimiento);
      movimientosGenerados.push({
        fechaMovimiento: movimiento.fechaMovimiento,
        monto: movimiento.monto,
        cuentaAsociada: movimiento.cuentaAsociada,
        nombreCuenta: movimiento.nombreCuenta,
        categoria: movimiento.categoria,
        nota: movimiento.nota,
      });
    }

    totalDevengado = redondearCentavos(totalDevengado + Number(item.monto || 0));
  }

  const infoDevengo = {
    estado: "devengado",
    totalADevengar: redondearCentavos(corte?.totalPorMiembro?.[uid] ?? totalDevengado),
    totalDevengado,
    cuentaId: cuentaActual.id,
    cuentaNombre: cuentaActual.nombre,
    afectoSaldo: Boolean(afectarSaldo),
    modoAgrupacion,
    fechaDevengoISO: fechaFinal,
    cantidadMovimientos: movimientosGenerados.length,
    movimientosGenerados,
  };

  await actualizarDevengoEnCorte(parejaId, corte.id, uid, infoDevengo);

  if (recordarCuenta) {
    actualizarPerfilMiembroPareja(parejaId, uid, { cuentaDevengoId: cuentaActual.id }).catch(() => {});
  }

  festejarTopo("celebrando", `¡Corte devengado en ${cuentaActual.nombre}!`);

  return { infoDevengo, cuenta: cuentaActual };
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

  const cuentas = useAppStore.getState().cuentas || [];
  let cuentaActual = cuentas.find((c) => c.id === devengo.cuentaId) || null;
  const generados = Array.isArray(devengo.movimientosGenerados) ? devengo.movimientosGenerados : [];

  for (const mov of generados) {
    if (devengo.afectoSaldo && cuentaActual) {
      const res = await deshacerMovimiento({
        movimiento: mov,
        valores: { tipoDeMovimiento: "gasto", pagoAMeses: null },
        cuenta: cuentaActual,
        uid,
      });
      if (res?.cuenta) cuentaActual = res.cuenta;
    } else {
      await eliminarMovimiento(mov, uid);
      quitarDeCacheMovimientosLocal(mov);
    }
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
  return devengoReiniciado;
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
  });
};
