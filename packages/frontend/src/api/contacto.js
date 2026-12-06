import { cliente } from "./cliente";

// Datos de contacto de una persona colaboradora. Solo los puede ver el colectivo que aceptó una de sus postulaciones:
// si no, el backend responde 403 y la pantalla muestra su mensaje
export const obtenerDatosDeContacto = (personaColaboradoraId) =>
  cliente.get(`/personas-colaboradoras/${encodeURIComponent(personaColaboradoraId)}/contacto`).then(({ data }) => data);
