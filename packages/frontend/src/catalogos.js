// Los mismos valores que validan TipoCuenta, TipoMedioContacto y TipoDeColectivo en el backend
export const TIPOS_CUENTA = ["GitHub", "GitLab"];
export const TIPOS_MEDIO = ["Email", "WhatsApp", "SMS"];
export const TIPOS_COLECTIVO = ["Fundación", "Asociación barrial", "ONG", "Asamblea"];

// UnidadCompromiso y ModalidadColaboracion del backend: se filtra por la clave y se muestra la etiqueta
export const UNIDADES_COMPROMISO = [
  { valor: "HORAS_TOTALES", etiqueta: "Horas totales" },
  { valor: "HORAS_SEMANALES", etiqueta: "Horas semanales" },
  { valor: "HORAS_MENSUALES", etiqueta: "Horas mensuales" },
];
export const MODALIDADES = [
  { valor: "GRATUITA", etiqueta: "Gratuita" },
  { valor: "CON_INCENTIVO_ECONOMICO", etiqueta: "Con incentivo económico" },
  { valor: "CON_POSIBILIDAD_CONTRATACION", etiqueta: "Con posibilidad de contratación" },
];

export const PROVINCIAS = [
  "Buenos Aires",
  "CABA",
  "Catamarca",
  "Chaco",
  "Chubut",
  "Córdoba",
  "Corrientes",
  "Entre Ríos",
  "Formosa",
  "Jujuy",
  "La Pampa",
  "La Rioja",
  "Mendoza",
  "Misiones",
  "Neuquén",
  "Río Negro",
  "Salta",
  "San Juan",
  "San Luis",
  "Santa Cruz",
  "Santa Fe",
  "Santiago del Estero",
  "Tierra del Fuego",
  "Tucumán",
];
