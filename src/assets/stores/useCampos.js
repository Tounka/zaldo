import { useShallow } from "zustand/react/shallow";

/**
 * Lee solo los campos indicados: `useStore()` completo vuelve a pintar el
 * componente con cualquier cambio del store, aunque no lo use.
 *   const { usuario, cuentas } = useCampos(useAppStore, "usuario", "cuentas");
 */
export const useCampos = (useStore, ...campos) => useStore(
  useShallow((estado) => Object.fromEntries(campos.map((campo) => [campo, estado[campo]]))),
);
