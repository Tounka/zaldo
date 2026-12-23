export const saludoSegunHora = () => {
    const hora = new Date().getHours();
    if (hora < 12) return "Buenos días";
    if (hora < 19) return "Buenas tardes";
    return "Buenas noches";
};

export const primerNombre = (usuario) => usuario?.nombres?.trim().split(" ")[0] || "";
