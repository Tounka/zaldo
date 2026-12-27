export const tipoDeCuentaInput = [
    {label:"Débito", value:"debito"},
    {label:"Crédito", value:"credito"},
    {label:"Inversión", value:"inversion"},
    {label:"Efectivo", value:"efectivo"},
]

export const categoriasEsqueleto = [
  { label: "Gastos Fijos", value: "gastosFijos" },
  { label: "Hogar", value: "hogar" },
  { label: "Comida", value: "comida" },
  { label: "Despensa", value: "despensa" },
  { label: "Transporte", value: "transporte" },
  { label: "Entretenimiento", value: "entretenimiento" },
  { label: "Suscripciones", value: "suscripciones" },
  { label: "Salud", value: "salud" },
  { label: "Personal", value: "personal" },
  { label: "Compras y ropa", value: "compras" },
  { label: "Educación", value: "educacion" },
  { label: "Servicios", value: "servicios" },
  { label: "Mascotas", value: "mascotas" },
  { label: "Ahorro", value: "ahorro" },
  { label: "Compromiso de pago", value: "compromisoPago" },
  { label: "Deudas", value: "deudas" },
  { label: "Comisiones e impuestos", value: "comisiones" },
  { label: "Pago de tarjeta", value: "pagoTarjeta" },
  { label: "Transferencia", value: "transferencia" },
  { label: "Ingreso", value: "ingreso" },
];

export const tipoDeCuentaEsqueletos = {
    debito:{
        campos: ["saldoALaFecha", "fechaDeModificacion", "activo"]
    },
    credito:{
        campos: ["saldoALaFecha", "fechaDeModificacion", "activo", "fechaLimiteDePago"]
    },
    inversion:{
        campos: ["saldoALaFecha", "fechaDeModificacion", "activo", "saldoFinalInversion", "tipoInversion"] //de momento puras inversiones fijas
    }
}
