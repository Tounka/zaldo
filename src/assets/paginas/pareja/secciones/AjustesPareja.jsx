import { useEffect, useRef, useState } from "react";
import { FaCopy, FaTrash } from "react-icons/fa";
import Swal from "sweetalert2";
import { obtenerUsuarios } from "../../../funciones/firebase/usuario";
import {
  actualizarConfiguracionPareja,
  actualizarPerfilMiembroPareja,
  invitarParejaEnEspacio,
} from "../../../funciones/firebase/pareja";
import { REGLAS_REPARTO, redondearCentavos } from "../../../funciones/parejaCalculos";
import { useFormatoMoneda } from "../../../funciones/utils/moneda";
import { SearchableCollaboratorSelect } from "../../prestamos/selectorColaboradores";
import {
  BtnPrimario,
  BtnSecundario,
  CampoGrupo,
  CodigoChip,
  GridDosColumnas,
  InputCampo,
  PanelHeader,
  SelectCampo,
  TarjetaPanel,
} from "../estilos";
import { useAlAbrir } from "../useAlAbrir";

const NOMBRE_POR_DEFECTO = "Gastos en pareja";

const leerPerfiles = (pareja) => Object.fromEntries((pareja.miembros || []).map((uid) => {
  const perfil = pareja.perfiles?.[uid] || {};
  return [uid, {
    nombre: perfil.nombre || "",
    salarioMensual: String(perfil.salarioMensual ?? ""),
    porcentajeAporte: String(perfil.porcentajeAporte ?? 50),
  }];
}));

export const AjustesPareja = ({ pareja, miembros, miUid, onCopiarCodigo, onEliminarEspacio }) => {
  const formatoMoneda = useFormatoMoneda();
  const [nombre, setNombre] = useState("");
  const [regla, setRegla] = useState(REGLAS_REPARTO.EQUITATIVO);
  const [perfiles, setPerfiles] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [usuarios, setUsuarios] = useState([]);
  const [invitadoUid, setInvitadoUid] = useState("");
  const esperandoSegundo = (pareja.miembros?.length || 0) < 2;

  const perfilesIniciales = useRef({});

  useAlAbrir(`${pareja.id}-${pareja.miembros?.length || 0}`, () => {
    const iniciales = leerPerfiles(pareja);
    perfilesIniciales.current = iniciales;
    setNombre(pareja.nombre || NOMBRE_POR_DEFECTO);
    setRegla(pareja.reglaRepartoPorDefecto || REGLAS_REPARTO.EQUITATIVO);
    setPerfiles(iniciales);
  });

  useEffect(() => {
    if (!esperandoSegundo) return undefined;
    let activo = true;
    obtenerUsuarios().then((lista) => {
      if (activo) setUsuarios(lista.filter((u) => !(pareja.miembros || []).includes(u.uid)));
    });
    return () => { activo = false; };
  }, [pareja, esperandoSegundo]);

  const cambiarPerfil = (uid, campo) => (e) => {
    const { value } = e.target;
    setPerfiles((previos) => ({ ...previos, [uid]: { ...previos[uid], [campo]: value } }));
  };

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    try {
      await actualizarConfiguracionPareja(pareja.id, {
        nombre: nombre.trim() || NOMBRE_POR_DEFECTO,
        reglaRepartoPorDefecto: regla,
      });
      // Solo lo que se tocó aquí, para no pisar lo que la otra persona haya cambiado.
      const editados = Object.entries(perfiles).filter(([uid, datos]) => (
        Object.entries(datos).some(([campo, valor]) => valor !== perfilesIniciales.current[uid]?.[campo])
      ));
      await Promise.all(editados.map(([uid, datos]) => (
        actualizarPerfilMiembroPareja(pareja.id, uid, {
          nombre: datos.nombre.trim() || pareja.perfiles?.[uid]?.nombre || "Integrante",
          salarioMensual: Math.max(0, redondearCentavos(datos.salarioMensual)),
          porcentajeAporte: Math.min(100, Math.max(0, Number(datos.porcentajeAporte) || 0)),
        })
      )));
      perfilesIniciales.current = perfiles;
      Swal.fire({ icon: "success", title: "Ajustes guardados", timer: 1800, showConfirmButton: false });
    } catch (error) {
      console.error("Error al guardar configuración:", error);
      Swal.fire({ icon: "error", title: "Error", text: "No se pudieron guardar los cambios." });
    } finally {
      setGuardando(false);
    }
  };

  const invitar = async () => {
    const invitado = usuarios.find((u) => u.uid === invitadoUid);
    if (!invitado) return;
    await invitarParejaEnEspacio(pareja.id, invitado);
    setInvitadoUid("");
    Swal.fire({
      icon: "success",
      title: "Invitación enviada",
      text: `${invitado.nombres || invitado.correo} verá la invitación al abrir Gastos en pareja.`,
    });
  };

  return (
    <>
      <TarjetaPanel as="form" onSubmit={guardar}>
        <PanelHeader>
          <h2>Ajustes</h2>
          <BtnPrimario type="submit" disabled={guardando}>{guardando ? "Guardando..." : "Guardar"}</BtnPrimario>
        </PanelHeader>

        <GridDosColumnas>
          <CampoGrupo>
            <span>Nombre del espacio</span>
            <InputCampo type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
          </CampoGrupo>
          <CampoGrupo>
            <span>Reparto de gastos nuevos</span>
            <SelectCampo value={regla} onChange={(e) => setRegla(e.target.value)}>
              <option value={REGLAS_REPARTO.EQUITATIVO}>Partes iguales (50/50)</option>
              <option value={REGLAS_REPARTO.PROPORCIONAL}>Proporcional a lo que aporta cada quien</option>
            </SelectCampo>
          </CampoGrupo>

          {miembros.map((m) => {
            const datos = perfiles[m.uid] || { nombre: m.nombre, salarioMensual: "", porcentajeAporte: "50" };
            const aporte = (Number(datos.salarioMensual) || 0) * ((Number(datos.porcentajeAporte) || 0) / 100);
            return (
              <div key={m.uid} style={{ display: "flex", flexDirection: "column", gap: "12px", minWidth: 0 }}>
                <CampoGrupo>
                  <span>{m.uid === miUid ? "Tu nombre" : "Nombre de tu pareja"}</span>
                  <InputCampo type="text" value={datos.nombre} onChange={cambiarPerfil(m.uid, "nombre")} />
                </CampoGrupo>
                <CampoGrupo>
                  <span>Salario mensual</span>
                  <InputCampo type="number" step="0.01" min="0" value={datos.salarioMensual} onChange={cambiarPerfil(m.uid, "salarioMensual")} />
                </CampoGrupo>
                <CampoGrupo>
                  <span>% del salario que aporta ({formatoMoneda(aporte)} al mes)</span>
                  <InputCampo type="number" step="1" min="0" max="100" value={datos.porcentajeAporte} onChange={cambiarPerfil(m.uid, "porcentajeAporte")} />
                </CampoGrupo>
              </div>
            );
          })}
        </GridDosColumnas>
      </TarjetaPanel>

      {esperandoSegundo && (
        <TarjetaPanel>
          <PanelHeader>
            <h2>Invitar</h2>
            <CodigoChip type="button" onClick={onCopiarCodigo} title="Copiar código">
              {pareja.codigoInvitacion} <FaCopy size={13} aria-hidden="true" />
            </CodigoChip>
          </PanelHeader>
          <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
            <div style={{ flex: "1 1 220px" }}>
              <SearchableCollaboratorSelect
                usuarios={usuarios}
                value={invitadoUid}
                onChange={setInvitadoUid}
                placeholder="Buscar por nombre o correo..."
              />
            </div>
            <BtnSecundario type="button" disabled={!invitadoUid} onClick={invitar}>Enviar invitación</BtnSecundario>
          </div>
        </TarjetaPanel>
      )}

      <BtnSecundario type="button" $peligro style={{ alignSelf: "flex-start" }} onClick={onEliminarEspacio}>
        <FaTrash aria-hidden="true" /> Eliminar espacio
      </BtnSecundario>
    </>
  );
};
