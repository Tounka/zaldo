import { useEffect } from "react";
import "./App.css";
import { rutasConMenu, rutasSinMenu } from "./routes";
import { Route, Routes, useNavigate, useLocation } from "react-router-dom";
import { useAppStore } from "./assets/stores/useAppStore";
import { useModalStore } from "./assets/stores/useModalStore";
import { LayoutConMenu } from "./assets/componentes/genericos/layouts";
import { auth } from "./assets/funciones/firebase/dbFirebase";
import { onAuthStateChanged } from "firebase/auth";
import { obtenerPerfilAutenticado } from "./assets/funciones/firebase/usuario";
import { precargarTopo } from "./assets/componentes/topo/topoAssets";
import { obtenerFondoTarjeta } from "./assets/funciones/fondosTarjetas";
import { useCampos } from "./assets/stores/useCampos";
import { useSesionEnVivo } from "./assets/stores/useEscuchas";

function App() {
  const { usuario, cuentas, setUsuario, precargarAhorros } = useCampos(useAppStore, "usuario", "cuentas", "setUsuario", "precargarAhorros");
  const abrirAgregarMovimiento = useModalStore((state) => state.abrirAgregarMovimiento);
  const navigate = useNavigate();
  const location = useLocation();

  // Rehidrata la sesión al refrescar en cualquier ruta; en "/" el login lleva su propio flujo.
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (usuarioAuth) => {
      if (!usuarioAuth) {
        setUsuario(null);
        return;
      }
      if (window.location.pathname === "/") return;
      if (useAppStore.getState().usuario?.uid === usuarioAuth.uid) return;
      setUsuario(await obtenerPerfilAutenticado(usuarioAuth));
    });
    return unsubscribe;
  }, [setUsuario]);

  // Los avisos usan al topo: sin esto se ve en blanco un instante y luego "brinca".
  useEffect(() => {
    precargarTopo(["feliz", "preocupado", "celebrando"]);
  }, []);

  /* Son backgrounds CSS: el navegador no los pide hasta que la tarjeta se pinta. */
  useEffect(() => {
    new Set(cuentas.map(obtenerFondoTarjeta)).forEach((src) => {
      const img = new Image();
      img.decoding = "async";
      img.src = src;
    });
  }, [cuentas]);

  const uid = usuario?.uid && auth.currentUser?.uid === usuario.uid ? usuario.uid : null;
  useSesionEnVivo(uid, usuario?.correo || usuario?.email || "");

  useEffect(() => {
    if (uid) precargarAhorros(uid);
  }, [uid, precargarAhorros]);

  useEffect(() => {
    if (usuario === null) navigate("/");
  }, [usuario, navigate]);

  /*
   * Acceso directo de la PWA (?nuevoMovimiento=1): abre el modal de captura y
   * limpia el parámetro, para que recargar no lo vuelva a disparar.
   */
  useEffect(() => {
    if (!usuario?.uid) return;

    const parametros = new URLSearchParams(location.search);
    if (parametros.get("nuevoMovimiento") !== "1") return;

    abrirAgregarMovimiento({});
    navigate(location.pathname, { replace: true });
  }, [usuario, location.search, location.pathname, abrirAgregarMovimiento, navigate]);

  /*
   * Sin `key` en <Routes>: el layout (menú, modales, asistente) se monta una
   * sola vez y solo la página anima al navegar (ver LayoutConMenu). Antes todo
   * se desmontaba en cada cambio de ruta y las imágenes volvían a aparecer de golpe.
   */
  return (
    <Routes>
      {rutasSinMenu.map((ruta, index) => (
        <Route
          key={index}
          path={ruta.path}
          element={ruta.element}
        />
      ))}

      <Route element={<LayoutConMenu />}>
        {rutasConMenu.map((ruta, index) => (
          <Route
            key={index}
            path={ruta.path}
            element={ruta.element}
          />
        ))}
      </Route>
    </Routes>
  );
}

export default App;
