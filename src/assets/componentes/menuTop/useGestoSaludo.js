import { useCallback, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAppStore } from "../../stores/useAppStore";

const DURACION_PULSACION = 600;

/*
 * Gesto del saludo (celular) y del topo (escritorio): un toque abre el destino
 * configurado, mantener presionado lleva a Inicio o, si ya se está ahí, a
 * Mis tarjetas. `progreso` va de 0 a 100 mientras se mantiene presionado.
 */
export const useGestoSaludo = () => {
    const destino = useAppStore((state) => state.preferencias.destinoBotonPrincipal) || "/ahorros";
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const [progreso, setProgreso] = useState(0);
    const inicioRef = useRef(null);
    const cuadroRef = useRef(null);

    const tocar = useCallback(() => {
        navigate(pathname === destino ? "/home" : destino);
    }, [destino, pathname, navigate]);

    const detener = useCallback(() => {
        if (cuadroRef.current) cancelAnimationFrame(cuadroRef.current);
        inicioRef.current = null;
        setProgreso(0);
    }, []);

    const onPointerDown = useCallback((e) => {
        // Solo el botón principal; el clic derecho o el central no navegan.
        if (e.button !== 0) return;
        detener();
        inicioRef.current = Date.now();

        const avanzar = () => {
            if (!inicioRef.current) return;
            const avance = Math.min(((Date.now() - inicioRef.current) / DURACION_PULSACION) * 100, 100);
            setProgreso(avance);

            if (avance >= 100) {
                detener();
                navigate(pathname === "/home" ? "/cuentas" : "/home");
                return;
            }
            cuadroRef.current = requestAnimationFrame(avanzar);
        };

        cuadroRef.current = requestAnimationFrame(avanzar);
    }, [detener, navigate, pathname]);

    const onPointerUp = useCallback(() => {
        const fueToque = Boolean(inicioRef.current);
        detener();
        if (fueToque) tocar();
    }, [detener, tocar]);

    return {
        progreso,
        /*
         * Eventos de puntero y no touch + mouse: en celular el navegador emula
         * mousedown/mouseup después del touchend y el toque navegaba dos veces
         * (ida y vuelta), así que parecía no hacer nada.
         */
        eventos: {
            onPointerDown,
            onPointerUp,
            onPointerLeave: detener,
            onPointerCancel: detener,
            onContextMenu: (e) => e.preventDefault(),
            onKeyDown: (e) => {
                if (e.key !== "Enter" && e.key !== " ") return;
                e.preventDefault();
                tocar();
            },
        },
    };
};
