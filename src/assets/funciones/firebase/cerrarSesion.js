import { signOut } from "firebase/auth";
import { auth } from "./dbFirebase";
import { useAppStore } from "../../stores/useAppStore";

export const cerrarSesion = async () => {
    await signOut(auth);
    useAppStore.getState().setUsuario(null);
    window.location.reload();
};
