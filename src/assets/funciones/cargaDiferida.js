import { lazy } from "react";

/*
 * Pantallas y modales que se descargan aparte. Lo que se declara con
 * `diferido` también se adelanta en reposo (precargarPartes), para que al
 * abrirlo ya esté en el equipo.
 */
const partes = [];
const CLAVE_RECARGA = "zaldo_recarga_version";

/*
 * Al publicar una versión nueva desaparecen los archivos de la anterior: quien
 * dejó la app abierta no podría entrar a una pantalla que no había visitado.
 * Se recarga una sola vez para tomar la versión vigente.
 */
const importarORecargar = (importar) => importar().catch((error) => {
  let ultima = 0;
  try {
    ultima = Number(sessionStorage.getItem(CLAVE_RECARGA)) || 0;
    sessionStorage.setItem(CLAVE_RECARGA, String(Date.now()));
  } catch {
    throw error;
  }
  if (!navigator.onLine || Date.now() - ultima < 60_000) throw error;
  window.location.reload();
  return new Promise(() => {});
});

/* Lo que alguien está esperando ver en este momento. */
const cargas = new Set();
const cargar = (importar) => {
  const carga = importarORecargar(importar);
  const terminar = () => cargas.delete(carga);
  cargas.add(carga);
  carga.then(terminar, terminar);
  return carga;
};

/** @param nombre Exportación con nombre del módulo que es el componente. */
export const diferido = (importar, nombre, { adelantar = true } = {}) => {
  if (adelantar) partes.push(importar);
  return lazy(() => cargar(importar).then((modulo) => ({ default: modulo[nombre] })));
};

/* Safari no tiene requestIdleCallback. */
const alDesocuparse = (tarea) => {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(tarea, { timeout: 3000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(tarea, 600);
  return () => clearTimeout(id);
};

/* Corre `tarea` cuando ya se ve la página: no le quita red ni procesador mientras carga. */
export const enReposo = (tarea) => {
  let vigente = true;
  let cancelar = () => {};
  const esperar = async () => {
    while (cargas.size) await Promise.allSettled(cargas);
    if (vigente) cancelar = alDesocuparse(tarea);
  };
  esperar();
  return () => {
    vigente = false;
    cancelar();
  };
};

/* De una en una y solo en reposo: adelantar no debe competir con lo que se está usando. */
export const precargarPartes = () => {
  if (navigator.connection?.saveData) return () => {};
  let cancelar = () => {};
  let vigente = true;
  const pendientes = [...partes];
  const siguiente = () => {
    const importar = pendientes.shift();
    if (!importar || !vigente) return;
    importar().catch(() => {}).then(() => {
      if (vigente) cancelar = enReposo(siguiente);
    });
  };
  cancelar = enReposo(siguiente);
  return () => {
    vigente = false;
    cancelar();
  };
};
