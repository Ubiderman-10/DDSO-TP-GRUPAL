import { cliente } from "./cliente";

// Perfiles de un proyecto. Solo el colectivo dueño puede crear, editar o borrar.
// El token lo agrega cliente.js automáticamente.
const cuerpo = ({ data }) => data;
const id = (valor) => encodeURIComponent(valor);
const base = (proyectoId) => `/proyectos/${id(proyectoId)}/perfiles`;

// `datos` lleva habilidadesRequeridas/Opcionales como listas de códigos
// y unidadCompromiso/modalidadesColaboracion con la etiqueta (ej: "Horas totales")
export const crearPerfil = (proyectoId, datos) => cliente.post(base(proyectoId), datos).then(cuerpo);

export const actualizarPerfil = (proyectoId, perfilId, cambios) =>
  cliente.patch(`${base(proyectoId)}/${id(perfilId)}`, cambios).then(cuerpo);

export const eliminarPerfil = (proyectoId, perfilId) =>
  cliente.delete(`${base(proyectoId)}/${id(perfilId)}`).then(cuerpo);
