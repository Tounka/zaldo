import { useEffect, useState } from "react";
import { FaCheck, FaHeart, FaKey, FaLink, FaTimes, FaUserPlus } from "react-icons/fa";
import Swal from "sweetalert2";
import { H2 } from "../../componentes/genericos/titulos";
import { SearchableCollaboratorSelect } from "../prestamos/selectorColaboradores";
import { obtenerUsuarios } from "../../funciones/firebase/usuario";
import {
  buscarParejaPorCodigo,
  crearEspacioPareja,
  rechazarInvitacionPareja,
  unirseAPareja,
} from "../../funciones/firebase/pareja";
import { REGLAS_REPARTO } from "../../funciones/parejaCalculos";
import { useFormatoMoneda } from "../../funciones/utils/moneda";
import {
  BannerAlerta,
  BannerTexto,
  BtnPrimario,
  BtnSecundario,
  CajaResumenModal,
  CampoGrupo,
  GridDosColumnas,
  HeaderPrincipal,
  InputCampo,
  PanelHeader,
  SelectCampo,
  Subtitulo,
  TarjetaPanel,
  TituloGrupo,
} from "./estilos";

export const VistaEnlacePareja = ({
  usuario,
  invitaciones = [],
  onParejaLista,
  onRecargarEstado,
}) => {
  const formatoMoneda = useFormatoMoneda();
  const [usuariosDisponibles, setUsuariosDisponibles] = useState([]);
  const [nombreEspacio, setNombreEspacio] = useState("Gastos en pareja");
  const [miSalario, setMiSalario] = useState("");
  const [miPorcentaje, setMiPorcentaje] = useState("50");
  const [reglaReparto, setReglaReparto] = useState(REGLAS_REPARTO.EQUITATIVO);
  const [invitadoUid, setInvitadoUid] = useState("");
  const [creando, setCreando] = useState(false);

  const [codigo, setCodigo] = useState("");
  const [salarioUnirse, setSalarioUnirse] = useState("");
  const [porcentajeUnirse, setPorcentajeUnirse] = useState("50");
  const [uniendose, setUniendose] = useState(false);

  useEffect(() => {
    let activo = true;
    obtenerUsuarios().then((lista) => {
      if (!activo) return;
      setUsuariosDisponibles(lista.filter((u) => u.uid !== usuario?.uid));
    });
    return () => { activo = false; };
  }, [usuario?.uid]);

  const aporteCalculadoCrear = (Number(miSalario) || 0) * ((Number(miPorcentaje) || 0) / 100);
  const aporteCalculadoUnirse = (Number(salarioUnirse) || 0) * ((Number(porcentajeUnirse) || 0) / 100);

  const handleCrearEspacio = async (e) => {
    e.preventDefault();
    setCreando(true);
    try {
      const invitado = usuariosDisponibles.find((u) => u.uid === invitadoUid) || null;
      const nueva = await crearEspacioPareja({
        nombre: nombreEspacio,
        creador: usuario,
        salarioMensual: Number(miSalario) || 0,
        porcentajeAporte: Number(miPorcentaje) || 50,
        reglaRepartoPorDefecto: reglaReparto,
        invitado,
      });
      Swal.fire({
        icon: "success",
        title: "¡Espacio creado!",
        text: invitado
          ? `Se envió la invitación a ${invitado.nombres || invitado.correo}. También puedes compartirle el código ${nueva.codigoInvitacion}.`
          : `Comparte el código ${nueva.codigoInvitacion} con tu pareja para enlazar sus cuentas.`,
      });
      onParejaLista?.(nueva);
    } catch (error) {
      console.error("Error al crear espacio en pareja:", error);
      Swal.fire({ icon: "error", title: "Error", text: error?.message || "No se pudo crear el espacio." });
    } finally {
      setCreando(false);
    }
  };

  const handleUnirsePorCodigo = async (e) => {
    e.preventDefault();
    const limpio = codigo.trim().toUpperCase();
    if (!limpio) {
      Swal.fire({ icon: "warning", title: "Código vacío", text: "Escribe el código de 6 caracteres que compartió tu pareja." });
      return;
    }

    setUniendose(true);
    try {
      const encontrada = await buscarParejaPorCodigo(limpio);
      if (!encontrada) {
        Swal.fire({
          icon: "error",
          title: "Código no encontrado",
          text: "Verifica que el código esté bien escrito y que el espacio aún no tenga 2 cuentas enlazadas.",
        });
        return;
      }
      const unida = await unirseAPareja({
        parejaId: encontrada.id,
        usuario,
        salarioMensual: Number(salarioUnirse) || 0,
        porcentajeAporte: Number(porcentajeUnirse) || 50,
      });
      Swal.fire({
        icon: "success",
        title: "¡Cuentas enlazadas!",
        text: `Ya estás enlazado a "${unida.nombre}".`,
        timer: 2200,
        showConfirmButton: false,
      });
      onParejaLista?.(unida);
    } catch (error) {
      console.error("Error al unirse por código:", error);
      Swal.fire({ icon: "error", title: "No se pudo enlazar", text: error?.message || "Intenta de nuevo." });
    } finally {
      setUniendose(false);
    }
  };

  const handleAceptarInvitacion = async (invitacion) => {
    const { value: formValues, isConfirmed } = await Swal.fire({
      title: `Unirme a "${invitacion.nombre}"`,
      html: `
        <p style="font-size:13px;color:#555;margin-bottom:12px;">
          Configura tu salario mensual y el porcentaje que aportarás al fondo compartido (por defecto 50%).
        </p>
        <input id="swal-salario" type="number" step="0.01" min="0" class="swal2-input" placeholder="Tu salario mensual (ej. 15000)" />
        <input id="swal-pct" type="number" step="1" min="0" max="100" class="swal2-input" value="50" placeholder="% de aporte (ej. 50)" />
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: "Aceptar y enlazar",
      cancelButtonText: "Cancelar",
      preConfirm: () => ({
        salario: Number(document.getElementById("swal-salario")?.value || 0),
        porcentaje: Number(document.getElementById("swal-pct")?.value || 50),
      }),
    });

    if (!isConfirmed) return;

    try {
      const unida = await unirseAPareja({
        parejaId: invitacion.id,
        usuario,
        salarioMensual: formValues.salario,
        porcentajeAporte: formValues.porcentaje,
      });
      Swal.fire({
        icon: "success",
        title: "¡Cuentas enlazadas!",
        timer: 2000,
        showConfirmButton: false,
      });
      onParejaLista?.(unida);
    } catch (error) {
      Swal.fire({ icon: "error", title: "Error", text: error?.message || "No se pudo aceptar la invitación." });
    }
  };

  const handleRechazarInvitacion = async (invitacion) => {
    try {
      await rechazarInvitacionPareja(invitacion.id);
      onRecargarEstado?.();
    } catch (error) {
      console.error("Error al rechazar invitación:", error);
    }
  };

  return (
    <>
      <HeaderPrincipal>
        <TituloGrupo>
          <H2 color="var(--colorMorado)" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <FaHeart /> Gastos en pareja
          </H2>
          <Subtitulo>
            Enlaza 2 cuentas de Zaldo para llevar una cuenta compartida (aportando el 50% de cada salario), registrar gastos juntos, conciliar cuánto le corresponde a cada uno y devengar al corte mensual en sus tarjetas.
          </Subtitulo>
        </TituloGrupo>
      </HeaderPrincipal>

      {invitaciones.length > 0 && invitaciones.map((inv) => {
        const creadorPerfil = inv.perfiles?.[inv.creadoPor];
        return (
          <BannerAlerta key={inv.id} $tipo="exito">
            <BannerTexto>
              <strong>Tienes una invitación a "{inv.nombre}"</strong>
              <span>
                {creadorPerfil?.nombre || "Tu pareja"} quiere enlazar su cuenta contigo para compartir gastos y conciliación mensual.
              </span>
            </BannerTexto>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <BtnPrimario type="button" $tono="verde" onClick={() => handleAceptarInvitacion(inv)}>
                <FaCheck /> Aceptar enlace
              </BtnPrimario>
              <BtnSecundario type="button" onClick={() => handleRechazarInvitacion(inv)}>
                <FaTimes /> Rechazar
              </BtnSecundario>
            </div>
          </BannerAlerta>
        );
      })}

      <GridDosColumnas>
        <TarjetaPanel as="form" onSubmit={handleCrearEspacio}>
          <PanelHeader>
            <div>
              <h3><FaUserPlus color="var(--colorMorado)" /> Crear espacio compartido</h3>
              <p>Crea la cuenta en pareja e invita a la otra cuenta o compártele el código.</p>
            </div>
          </PanelHeader>

          <CampoGrupo>
            <span>Nombre del espacio</span>
            <InputCampo
              type="text"
              value={nombreEspacio}
              onChange={(e) => setNombreEspacio(e.target.value)}
              placeholder="Ej. Cuenta en pareja"
              required
            />
          </CampoGrupo>

          <GridDosColumnas>
            <CampoGrupo>
              <span>Tu salario mensual</span>
              <InputCampo
                type="number"
                step="0.01"
                min="0"
                placeholder="Ej. 20000"
                value={miSalario}
                onChange={(e) => setMiSalario(e.target.value)}
              />
            </CampoGrupo>

            <CampoGrupo>
              <span>% de tu salario que aportas</span>
              <InputCampo
                type="number"
                step="1"
                min="0"
                max="100"
                value={miPorcentaje}
                onChange={(e) => setMiPorcentaje(e.target.value)}
              />
            </CampoGrupo>
          </GridDosColumnas>

          {aporteCalculadoCrear > 0 && (
            <CajaResumenModal>
              Tu meta de aporte mensual al fondo común será de{" "}
              <strong>{formatoMoneda(aporteCalculadoCrear)}</strong> ({miPorcentaje || 0}% de tu salario).
            </CajaResumenModal>
          )}

          <CampoGrupo>
            <span>Reparto por defecto de gastos</span>
            <SelectCampo value={reglaReparto} onChange={(e) => setReglaReparto(e.target.value)}>
              <option value={REGLAS_REPARTO.EQUITATIVO}>50% / 50% (Partes iguales, ej. $400 → $200 y $200)</option>
              <option value={REGLAS_REPARTO.PROPORCIONAL}>Proporcional al aporte (según el 50% del salario de cada uno)</option>
            </SelectCampo>
          </CampoGrupo>

          <CampoGrupo as="div">
            <span>Invitar cuenta de tu pareja (opcional)</span>
            <SearchableCollaboratorSelect
              usuarios={usuariosDisponibles}
              value={invitadoUid}
              onChange={setInvitadoUid}
              placeholder="Buscar pareja por nombre o correo..."
              emptyLabel="No se encontraron usuarios"
            />
          </CampoGrupo>

          <BtnPrimario type="submit" disabled={creando}>
            <FaLink /> {creando ? "Creando espacio..." : "Crear y generar enlace"}
          </BtnPrimario>
        </TarjetaPanel>

        <TarjetaPanel as="form" onSubmit={handleUnirsePorCodigo}>
          <PanelHeader>
            <div>
              <h3><FaKey color="var(--colorMorado)" /> Unirme con código de invitación</h3>
              <p>Si tu pareja ya creó el espacio, ingresa aquí su código de 6 letras.</p>
            </div>
          </PanelHeader>

          <CampoGrupo>
            <span>Código de invitación</span>
            <InputCampo
              type="text"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.toUpperCase())}
              placeholder="Ej. A7K9M2"
              maxLength={8}
              style={{ letterSpacing: "0.14em", fontWeight: 800, textTransform: "uppercase" }}
              required
            />
          </CampoGrupo>

          <GridDosColumnas>
            <CampoGrupo>
              <span>Tu salario mensual</span>
              <InputCampo
                type="number"
                step="0.01"
                min="0"
                placeholder="Ej. 14000"
                value={salarioUnirse}
                onChange={(e) => setSalarioUnirse(e.target.value)}
              />
            </CampoGrupo>

            <CampoGrupo>
              <span>% de tu salario que aportas</span>
              <InputCampo
                type="number"
                step="1"
                min="0"
                max="100"
                value={porcentajeUnirse}
                onChange={(e) => setPorcentajeUnirse(e.target.value)}
              />
            </CampoGrupo>
          </GridDosColumnas>

          {aporteCalculadoUnirse > 0 && (
            <CajaResumenModal>
              Tu meta de aporte mensual al fondo común será de{" "}
              <strong>{formatoMoneda(aporteCalculadoUnirse)}</strong> ({porcentajeUnirse || 0}% de tu salario).
            </CajaResumenModal>
          )}

          <div style={{ marginTop: "auto" }}>
            <BtnPrimario type="submit" $tono="verde" disabled={uniendose} style={{ width: "100%" }}>
              <FaLink /> {uniendose ? "Enlazando..." : "Enlazar mi cuenta"}
            </BtnPrimario>
          </div>
        </TarjetaPanel>
      </GridDosColumnas>
    </>
  );
};
