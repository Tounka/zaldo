export const convertirTimestampADatosFecha = (timestamp) => {
  if (!timestamp || typeof timestamp.toDate !== 'function') {
    return null; 
  }

  const fecha = timestamp.toDate(); 
  return {
    anio: fecha.getFullYear().toString(),
    mes: (fecha.getMonth() + 1).toString().padStart(2, '0'),
    dia: fecha.getDate().toString().padStart(2, '0'),
  };
};

export const convertirADatosFecha = (fecha) => {
  return {
    anio: fecha.getFullYear().toString(),
    mes: (fecha.getMonth() + 1).toString().padStart(2, '0'),
    dia: fecha.getDate().toString().padStart(2, '0'),
  };
};

/*
 * Fecha local en formato YYYY-MM-DD, el que usan los <input type="date">.
 * No se usa toISOString() porque convierte a UTC y en México adelanta el día.
 */
export const fechaLocalISO = (fecha = new Date()) => {
  const { anio, mes, dia } = convertirADatosFecha(fecha);
  return `${anio}-${mes}-${dia}`;
};

export const fechaLocalISOConDesfase = (dias = 0) => {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + dias);
  return fechaLocalISO(fecha);
};

/* Texto corto para mostrar una fecha ya elegida ("12 mar 2026"). */
export const fechaCortaLegible = (fechaISO) => {
  if (!fechaISO) return '';
  return new Date(`${fechaISO}T12:00:00`).toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};


/* "30 dic", para cuando el año sobra. */
export const fechaDiaMes = (fechaISO) => (fechaISO
  ? new Date(`${fechaISO}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "short" })
  : "");

/* Hoy, mañana, en N días o vencido. `dias` negativo = ya pasó. */
export const describirDias = (dias) => {
    if (dias < 0) return { texto: `Vencido · ${-dias} ${dias === -1 ? "día" : "días"}`, tono: "vencido" };
    if (dias === 0) return { texto: "Hoy", tono: "hoy" };
    if (dias === 1) return { texto: "Mañana", tono: "hoy" };
    return { texto: `En ${dias} días`, tono: "proximo" };
};
