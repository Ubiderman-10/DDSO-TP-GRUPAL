import { cliente } from "./cliente";

// Hitos de un proyecto. Solo el colectivo dueño puede crear, editar o borrar.
const cuerpo = ({ data }) => data;
const id = (valor) => encodeURIComponent(valor);
const base = (proyectoId) => `/proyectos/${id(proyectoId)}/hitos`;

// porcentajeConcrecion: entero de 0 a 100. fecha: texto "AAAA-MM-DD" (si falta, el backend usa hoy)
export const crearHito = (proyectoId, datos) => cliente.post(base(proyectoId), datos).then(cuerpo);

export const actualizarHito = (proyectoId, hitoId, cambios) =>
  cliente.patch(`${base(proyectoId)}/${id(hitoId)}`, cambios).then(cuerpo);

export const eliminarHito = (proyectoId, hitoId) =>
  cliente.delete(`${base(proyectoId)}/${id(hitoId)}`).then(cuerpo);
