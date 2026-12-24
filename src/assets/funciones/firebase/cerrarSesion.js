import { signOut } from "firebase/auth";
import { auth } from "./dbFirebase";
import { useAppStore } from "../../stores/useAppStore";
import { detenerEscuchas } from "../escuchas";

export const cerrarSesion = async () => {
    detenerEscuchas();
    await signOut(auth);
    useAppStore.getState().setUsuario(null);
    window.location.reload();
};
