import { AnimatePresence, motion as Motion } from "framer-motion";
import { rutaTopo } from "./topoAssets";
import "./topo.css";

/*
 * La mascota de Zaldo. Las pantallas piden un estado ("feliz", "excavando"...)
 * y no una imagen: si algún día el topo pasa a capas o a Rive, solo cambia
 * este componente.
 *
 * Cada estado tiene un movimiento propio en bucle (respirar, rebotar,
 * escarbar; ver topo.css) y el cambio de estado entra con un pequeño salto. Con
 * `animar={false}` se muestra la imagen quieta.
 */

export const Topo = ({
    estado = "reposo",
    tamano = 120,
    /* Texto para lectores de pantalla; vacío = decorativo. */
    alt = "",
    /* true en lo que se ve al cargar (login, avatar): evita la carga diferida. */
    prioridad = false,
    animar = true,
    className,
    style,
}) => {
    return (
        <span
            className={className}
            style={{
                display: "inline-block",
                position: "relative",
                width: tamano,
                height: tamano,
                flexShrink: 0,
                ...style,
            }}
            role={alt ? "img" : undefined}
            aria-label={alt || undefined}
            aria-hidden={alt ? undefined : true}
        >
            <AnimatePresence initial={false}>
                <Motion.span
                    key={estado}
                    style={{ position: "absolute", inset: 0, transformOrigin: "50% 92%" }}
                    initial={animar ? { opacity: 0, scale: 0.82, y: "5%" } : { opacity: 0 }}
                    animate={animar ? { opacity: 1, scale: 1, y: "0%" } : { opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.15 } }}
                    transition={{ type: "spring", stiffness: 420, damping: 18, opacity: { duration: 0.2 } }}
                >
                    <img
                        className={animar ? `topo-mov topo-mov-${estado}` : undefined}
                        src={rutaTopo(estado, 256)}
                        srcSet={`${rutaTopo(estado, 256)} 256w, ${rutaTopo(estado, 512)} 512w`}
                        sizes={`${tamano}px`}
                        width={tamano}
                        height={tamano}
                        alt=""
                        draggable={false}
                        decoding="async"
                        loading={prioridad ? "eager" : "lazy"}
                        style={{
                            display: "block",
                            width: "100%",
                            height: "100%",
                            objectFit: "contain",
                            userSelect: "none",
                            pointerEvents: "none",
                        }}
                    />
                </Motion.span>
            </AnimatePresence>
        </span>
    );
};
