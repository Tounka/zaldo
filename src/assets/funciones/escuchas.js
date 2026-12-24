/*
 * Escuchas compartidas: si dos pantallas piden el mismo documento, Firestore
 * recibe una sola suscripción. Al soltar la última se espera un minuto antes de
 * cerrarla, así ir y volver entre pantallas no la abre y cierra (ni la cobra) de nuevo.
 */
const GRACIA_MS = 60_000;
const activas = new Map();

const cerrar = (clave, escucha) => {
  clearTimeout(escucha.cierre);
  escucha.cerrada = true;
  if (activas.get(clave) === escucha) activas.delete(clave);
  escucha.detener?.();
};

/**
 * @param iniciar  (alCaer) => detener. `alCaer` se llama si Firestore corta la
 *                 escucha con un error: el siguiente que la pida abre una nueva.
 * @returns función para soltarla.
 */
export const compartirEscucha = (clave, iniciar, gracia = GRACIA_MS) => {
  let escucha = activas.get(clave);
  if (!escucha) {
    const nueva = { usos: 0, cierre: null, cerrada: false, detener: null };
    activas.set(clave, nueva);
    nueva.detener = iniciar(() => cerrar(clave, nueva));
    escucha = nueva;
  }

  clearTimeout(escucha.cierre);
  escucha.usos += 1;

  let suelta = false;
  return () => {
    if (suelta) return;
    suelta = true;
    escucha.usos -= 1;
    if (escucha.usos > 0 || escucha.cerrada) return;
    escucha.cierre = setTimeout(() => cerrar(clave, escucha), gracia);
  };
};

export const hayEscucha = (clave) => activas.has(clave);

/* Al cerrar sesión: sin usuario, cada escucha terminaría en permission-denied. */
export const detenerEscuchas = () => {
  [...activas].forEach(([clave, escucha]) => cerrar(clave, escucha));
};
