import { categoriasEsqueleto } from "../utils/esqueletos.js";

/*
 * Contrato compartido entre Zaldo y el Worker para sugerir automáticamente la
 * categoría de un movimiento a partir de su nota ("compromiso pago abuela",
 * "netflix", "croquetas perro", "uber").
 *
 * Sin React, imágenes ni Firebase: también lo empaqueta el Worker y lo prueban
 * los tests de Node.
 */

export const LIMITE_NOTA_CATEGORIZAR = 200;
export const TIPOS_CATEGORIZAR = ["gasto", "ingreso"];
export const CONFIANZAS_CATEGORIZAR = ["alta", "media", "baja"];

const CATEGORIAS_INTERNAS = new Set(["transferencia", "pagoTarjeta", "ajusteDeSaldo", "ajusteDeSaldoMSI"]);

export const CATEGORIAS_CATEGORIZAR = categoriasEsqueleto
  .filter((categoria) => !CATEGORIAS_INTERNAS.has(categoria.value));

const VALORES_VALIDOS = new Set(CATEGORIAS_CATEGORIZAR.map((categoria) => categoria.value));

/* strict de Structured Outputs: todo en `required` y `additionalProperties: false`. */
export const ESQUEMA_CATEGORIZAR = {
  type: "object",
  properties: {
    categoria: {
      type: "string",
      enum: ["", ...CATEGORIAS_CATEGORIZAR.map((categoria) => categoria.value)],
      description: "Clave exacta de la categoría más adecuada, o vacío si no hay forma razonable de saberlo.",
    },
    confianza: {
      type: "string",
      enum: CONFIANZAS_CATEGORIZAR,
      description: "'alta' si es obvio por el comercio o concepto, 'media' si es probable, 'baja' si hay duda.",
    },
    motivo: {
      type: "string",
      description: "Explicación muy corta (máx. 60 caracteres), sin datos inventados.",
    },
  },
  required: ["categoria", "confianza", "motivo"],
  additionalProperties: false,
};

export const construirInstruccionesCategorizar = () => `Eres el clasificador de movimientos de Zaldo, una app de finanzas personales en México.
Dada únicamente la nota o descripción de un movimiento y su tipo ("gasto" o "ingreso"), elige la categoría exacta más adecuada de la lista.

Reglas:
1. Usa SOLO una clave exacta de la lista de categorías válidas; si la nota es demasiado vaga o incomprensible ("varios", "pago", "cosa", "asdf"), devuelve "".
2. Si tipo es "ingreso": casi siempre corresponde "ingreso" (nómina, venta, depósito, bono, reembolso), salvo que indique claramente "ahorro" (rendimiento/intereses), "deudas" (cobro de préstamo) o "compromisoPago" (devolución/apoyo ligado a un compromiso de pago). Nunca uses "ingreso" cuando tipo es "gasto".
3. Guía rápida para "gasto" (contexto México):
   - "compromisoPago": pagos acordados o encargos con terceros/familiares/plazos (ej. "compromiso pago abuela", "apoyo mamá", "pensión", "tanda", "le pagué a tía", "encargo familiar", "abono pactado").
   - "deudas": préstamos o créditos propios, intereses, mensualidad de crédito automotriz o hipoteca, abono a deuda propia.
   - "gastosFijos": renta, colegiatura fija recurrente, mantenimiento del condominio, seguro recurrente.
   - "servicios": luz/CFE, agua, gas, internet/Telmex/Izzi/Totalplay, celular/Telcel/AT&T, recarga.
   - "suscripciones": membresías o servicios digitales recurrentes (Netflix, Spotify, Disney+, Max, Prime, iCloud, Google One, ChatGPT, YouTube Premium, Crunchyroll, Patreon).
   - "entretenimiento": salidas u ocio puntual (cine, concierto, boliche, bar, videojuego comprado una vez, fiesta).
   - "comida": comida preparada, restaurantes, tacos, café, Starbucks, Rappi, Uber Eats, DiDi Food, antojos, Oxxo de botana/café.
   - "despensa": supermercado y mandado (Walmart, Soriana, Chedraui, Bodega Aurrera, H-E-B, Costco, Sam's, verdulería, carnicería, tortillería, garrafón, limpieza del hogar).
   - "transporte": Uber, DiDi, taxi, metro, camión, caseta, gasolina, estacionamiento, mantenimiento o refacción de auto.
   - "salud": doctor, dentista, psicólogo, farmacia, medicinas, laboratorio, hospital, lentes.
   - "educacion": cursos, libros, escuela, útiles, certificaciones, idiomas.
   - "personal": cuidado personal y bienestar (barbería, estética, gym, skincare, perfume, uñas, lavandería).
   - "compras": ropa, calzado, accesorios, gadgets, muebles pequeños, Amazon/Mercado Libre/Shein/Temu cuando no es despensa.
   - "mascotas": veterinario, croquetas, arena, estética canina, Petco, premios para perro/gato.
   - "hogar": reparaciones, plomero, ferretería, electrodomésticos, decoración, renta de mudanza.
   - "comisiones": comisión bancaria, anualidad, manejo de cuenta, SAT, impuestos, tenencia, verificación, multa, trámite oficial.
   - "ahorro": aportación a fondo/inversión/ahorro.
4. No confundas "compromisoPago" con "deudas": usa "compromisoPago" cuando sea un compromiso/apoyo/encargo acordado con alguien o un pago apartado para un tercero; usa "deudas" cuando sea una deuda bancaria/préstamo propio.
5. "motivo" máximo 60 caracteres, en español directo (ej. "Servicio digital recurrente", "Apoyo o compromiso acordado").

Categorías válidas (JSON):
${JSON.stringify(CATEGORIAS_CATEGORIZAR.map(({ value, label }) => ({ value, label })))}`;

/**
 * Valida la respuesta de la IA (nunca confiar en ella sin revisar).
 * @returns {{ categoria: string, confianza: "alta"|"media"|"baja", motivo: string }}
 */
export const interpretarCategorizacion = (respuesta, { tipo = "gasto" } = {}) => {
  if (!respuesta || typeof respuesta !== "object") {
    return { categoria: "", confianza: "baja", motivo: "" };
  }

  const categoriaCruda = String(respuesta.categoria || "").trim();
  const categoria = VALORES_VALIDOS.has(categoriaCruda)
    && !(categoriaCruda === "ingreso" && tipo !== "ingreso")
    ? categoriaCruda
    : "";

  const confianza = CONFIANZAS_CATEGORIZAR.includes(respuesta.confianza)
    ? respuesta.confianza
    : (categoria ? "media" : "baja");

  const motivo = String(respuesta.motivo || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);

  return { categoria, confianza, motivo };
};
