import { cliente } from "./cliente";

// Postulaciones desde el lado de la persona colaboradora y del colectivo.
// El token lo agrega cliente.js automáticamente.
const cuerpo = ({ data }) => data;
const id = (valor) => encodeURIComponent(valor);

// esAnonima: la contribución figura en el proyecto, pero sin decir quién la hace
export const postularme = ({ proyectoId, perfilId, esAnonima }) =>
  cliente.post(`/proyectos/${id(proyectoId)}/perfiles/${id(perfilId)}/postulaciones`, { esAnonima }).then(cuerpo);

// Todas las postulaciones de la persona colaboradora de la sesión
export const listarMisPostulaciones = () => cliente.get("/postulaciones/mias").then(cuerpo);

// La baja es permanente: después no se puede volver a postular a ese proyecto
export const darmeDeBaja = (postulacionId) => cliente.patch(`/postulaciones/${id(postulacionId)}/baja`).then(cuerpo);

// Listado de postulaciones de un perfil para el colectivo dueño del proyecto
export const listarPostulacionesDePerfil = (proyectoId, perfilId) =>
  cliente.get(`/proyectos/${id(proyectoId)}/perfiles/${id(perfilId)}/postulaciones`).then(cuerpo);

// Aceptar postulación por parte del colectivo
export const aceptarPostulacion = (postulacionId) =>
  cliente.patch(`/postulaciones/${id(postulacionId)}/aceptar`).then(cuerpo);

// Rechazar postulación por parte del colectivo
export const rechazarPostulacion = (postulacionId) =>
  cliente.patch(`/postulaciones/${id(postulacionId)}/rechazar`).then(cuerpo);

// Desasociar colaboradora aceptada por parte del colectivo (baja permanente)
export const desasociarColaboradora = (postulacionId) =>
  cliente.patch(`/postulaciones/${id(postulacionId)}/desasociar`).then(cuerpo);
