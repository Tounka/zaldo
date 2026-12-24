/*
 * Cálculo puro de lo que un movimiento le hace a los saldos. Cada movimiento
 * guarda sus `efectos` ([{ cuentaId, saldo, msi }]) para poder editarlo o
 * borrarlo devolviendo exactamente lo que movió, también en transferencias.
 */

export const aCentavos = (valor) => {
  const numero = Math.round((Number(valor) || 0) * 100) / 100;
  return numero === 0 ? 0 : numero;
};

const segundosDe = (movimiento) => Number(movimiento?.fechaMovimiento?.seconds);
const nanosDe = (movimiento) => Number(movimiento?.fechaMovimiento?.nanoseconds || 0);

/* Los registros anteriores a `movId` se reconocen por fecha, monto, cuenta y nota. */
export const mismoMovimiento = (a, b) => {
  if (!a || !b) return false;
  if (a.movId && b.movId) return a.movId === b.movId;
  return Number.isFinite(segundosDe(a))
    && segundosDe(a) === segundosDe(b)
    && nanosDe(a) === nanosDe(b)
    && Number(a.monto) === Number(b.monto)
    && (a.cuentaAsociada || "") === (b.cuentaAsociada || "")
    && (a.nota || "") === (b.nota || "");
};

export const indiceDeMovimiento = (lista = [], movimiento) => {
  const candidatos = lista.reduce((indices, actual, indice) => (
    mismoMovimiento(actual, movimiento) ? [...indices, indice] : indices
  ), []);
  if (candidatos.length < 2) return candidatos[0] ?? -1;
  return candidatos.find((indice) => (lista[indice].categoria || "") === (movimiento.categoria || "")) ?? candidatos[0];
};

export const reemplazarMovimiento = (lista = [], original, nuevo) => {
  const indice = indiceDeMovimiento(lista, original);
  return indice === -1 ? lista : lista.map((actual, posicion) => (posicion === indice ? nuevo : actual));
};

export const quitarMovimiento = (lista = [], original) => {
  const indice = indiceDeMovimiento(lista, original);
  return indice === -1 ? lista : lista.filter((_, posicion) => posicion !== indice);
};

/* Lo que entra a un crédito paga primero el saldo normal, luego MSI; el resto queda a favor. */
export const repartirAbono = (cuenta, monto) => {
  if (cuenta?.tipoDeCuenta !== "credito") return { saldo: aCentavos(monto), msi: 0 };
  const deuda = Math.max(0, -Number(cuenta.saldoALaFecha || 0));
  const deudaMSI = Math.max(0, -Number(cuenta.saldoALaFechaMSI || 0));
  const aNormal = Math.min(monto, deuda);
  const aMSI = Math.min(monto - aNormal, deudaMSI);
  return { saldo: aCentavos(monto - aMSI), msi: aCentavos(aMSI) };
};

export const esTransferencia = (movimiento = {}) => Boolean(
  movimiento.esTransferencia || movimiento.cuentaDestino,
);

/**
 * Efectos de un movimiento que se va a aplicar sobre `cuentas` ({ id: cuenta }).
 * @param movimiento  Con el monto ya firmado (los gastos son negativos).
 */
export const calcularEfectos = (movimiento, cuentas = {}) => {
  const monto = aCentavos(movimiento.monto);
  const origen = cuentas[movimiento.cuentaAsociada];
  if (!movimiento.cuentaAsociada) return [];

  const enMSI = movimiento.categoria === "ajusteDeSaldoMSI"
    || (monto < 0 && origen?.tipoDeCuenta === "credito" && movimiento.pagoAMeses === "msi");
  const esAjuste = ["ajusteDeSaldo", "ajusteDeSaldoMSI"].includes(movimiento.categoria);

  let propio = { saldo: monto, msi: 0 };
  if (enMSI) propio = { saldo: 0, msi: monto };
  else if (monto > 0 && !esAjuste) propio = repartirAbono(origen, monto);

  const efectos = [{ cuentaId: movimiento.cuentaAsociada, ...propio }];
  if (esTransferencia(movimiento) && movimiento.cuentaDestino) {
    efectos.push({
      cuentaId: movimiento.cuentaDestino,
      ...repartirAbono(cuentas[movimiento.cuentaDestino], Math.abs(monto)),
    });
  }
  return efectos;
};

/*
 * Lo que movió un registro ya guardado. En los anteriores a `efectos` no se
 * sabe cómo se repartió un abono a crédito, así que va completo al saldo
 * normal: el total de la tarjeta queda exacto.
 */
export const efectosGuardados = (movimiento) => (
  Array.isArray(movimiento.efectos) ? movimiento.efectos : calcularEfectos(movimiento, movimiento.cuentaAsociada
    ? { [movimiento.cuentaAsociada]: { tipoDeCuenta: movimiento.pagoAMeses === "msi" ? "credito" : "" } }
    : {})
);

export const invertirEfectos = (efectos = []) => efectos.map(({ cuentaId, saldo, msi }) => ({
  cuentaId, saldo: aCentavos(-saldo), msi: aCentavos(-msi),
}));

export const aplicarEfectos = (cuentas, efectos = []) => efectos.reduce((acumulado, { cuentaId, saldo, msi }) => {
  const cuenta = acumulado[cuentaId];
  if (!cuenta) return acumulado;
  return {
    ...acumulado,
    [cuentaId]: {
      ...cuenta,
      saldoALaFecha: aCentavos(Number(cuenta.saldoALaFecha || 0) + saldo),
      ...(msi || cuenta.saldoALaFechaMSI !== undefined
        ? { saldoALaFechaMSI: aCentavos(Number(cuenta.saldoALaFechaMSI || 0) + msi) }
        : {}),
    },
  };
}, { ...cuentas });
