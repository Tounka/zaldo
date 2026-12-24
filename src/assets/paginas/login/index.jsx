import { onAuthStateChanged } from "firebase/auth";
import { LoginUx } from "./loginUx";
import { auth } from "../../funciones/firebase/dbFirebase";
import { obtenerPerfilAutenticado } from "../../funciones/firebase/usuario";
import { useCallback, useEffect, useState } from "react";
import { CrearUsuarioUx } from "./crearUsuarioUx";
import { useNavigate } from "react-router-dom";
import { useAppStore } from "../../stores/useAppStore";
import styled from "styled-components";
import { sonar } from "../../funciones/sonidos";
import {
    crearCuentaConCorreo,
    enviarRestablecimientoContrasena,
    iniciarSesionConCorreo,
    iniciarSesionConGoogle,
    mensajeErrorAutenticacion,
} from "../../funciones/firebase/autenticacion";

const ContenedorLoginUx = styled.div`
    width: 100%;
    height: 100vh;
    height: 100dvh;
    display: flex;
    justify-content: center;
    overflow: hidden;

    @media (max-width: 600px) {
        overflow-y: auto;
    }
`;

export const Login = () => {
    const [userAuth, setUserAuth] = useState(null);
    const setUsuario = useAppStore((state) => state.setUsuario);
    const [seccionLoginSeleccionada, setSeccionLoginSeleccionada] = useState("login");
    const [loading, setLoading] = useState(true);
    const [loadingAction, setLoadingAction] = useState("");
    const [errorAuth, setErrorAuth] = useState("");
    const navigate = useNavigate();

    /* `conBienvenida` solo al entrar a mano: al recargar con sesión abierta no suena. */
    const procesarUsuarioAutenticado = useCallback(async (usuario, { conBienvenida = false } = {}) => {
        setUserAuth(usuario);
        const miUsuario = await obtenerPerfilAutenticado(usuario);
        setUsuario(miUsuario);

        if (miUsuario) {
            if (conBienvenida) sonar("bienvenida");
            navigate("/home");
        } else {
            setSeccionLoginSeleccionada("crearUsuario");
        }
    }, [navigate, setUsuario]);

    const handleLoginGoogle = async () => {
        setErrorAuth("");
        setLoadingAction("google");
        try {
            const result = await iniciarSesionConGoogle();
            await procesarUsuarioAutenticado(result.user, { conBienvenida: true });
        } catch (error) {
            console.error("Error al iniciar sesión con Google:", error);
            sonar("error");
            setErrorAuth(mensajeErrorAutenticacion(error));
        } finally {
            setLoadingAction("");
        }
    };

    const handleLoginCorreo = async (correo, contrasena) => {
        setErrorAuth("");
        setLoadingAction("correo");
        try {
            const result = await iniciarSesionConCorreo(correo, contrasena);
            await procesarUsuarioAutenticado(result.user, { conBienvenida: true });
        } catch (error) {
            console.error("Error al iniciar sesión con correo:", error);
            sonar("error");
            setErrorAuth(mensajeErrorAutenticacion(error));
        } finally {
            setLoadingAction("");
        }
    };

    const handleCrearCuentaCorreo = async (correo, contrasena) => {
        setErrorAuth("");
        setLoadingAction("registro");
        try {
            const result = await crearCuentaConCorreo(correo, contrasena);
            await procesarUsuarioAutenticado(result.user, { conBienvenida: true });
        } catch (error) {
            console.error("Error al crear cuenta con correo:", error);
            sonar("error");
            setErrorAuth(mensajeErrorAutenticacion(error));
        } finally {
            setLoadingAction("");
        }
    };

    const handleRecuperarContrasena = async (correo) => {
        setErrorAuth("");
        setLoadingAction("recuperacion");
        try {
            await enviarRestablecimientoContrasena(correo);
            setErrorAuth("Te enviamos un enlace para restablecer tu contraseña.");
        } catch (error) {
            console.error("Error al enviar restablecimiento:", error);
            sonar("error");
            setErrorAuth(mensajeErrorAutenticacion(error));
        } finally {
            setLoadingAction("");
        }
    };

    // Detectar si ya hay sesión activa
    useEffect(() => {
        setLoading(true);
        const unsubscribe = onAuthStateChanged(auth, async (usuario) => {
            if (usuario) {
                await procesarUsuarioAutenticado(usuario);
            } else {
                // Si no hay usuario logueado
                setUserAuth(null);
                setUsuario(null);
                setSeccionLoginSeleccionada("login");
            }

            setLoading(false); // Ahora se ejecuta cuando ya se procesó la sesión
        });

        return () => unsubscribe();
    }, [procesarUsuarioAutenticado, setUsuario]);


    const seccionesARenderizar = {

        login: (
            <LoginUx
                loading={loading}
                loadingAction={loadingAction}
                error={errorAuth}
                handleLoginGoogle={handleLoginGoogle}
                handleLoginCorreo={handleLoginCorreo}
                handleCrearCuentaCorreo={handleCrearCuentaCorreo}
                handleRecuperarContrasena={handleRecuperarContrasena}
            />
        ),
        crearUsuario: <CrearUsuarioUx userAuth={userAuth} />,
    };

    return (
        <ContenedorLoginUx>
            {seccionesARenderizar[seccionLoginSeleccionada]}
        </ContenedorLoginUx>
    );
};
