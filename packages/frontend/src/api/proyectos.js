import { cliente } from "./cliente";

const cuerpo = ({ data }) => data;

// Público: no necesita sesión. Trae perfiles (con sus ocupantes) e hitos
export const obtenerProyecto = (proyectoId) =>
  cliente.get(`/proyectos/${encodeURIComponent(proyectoId)}`).then(cuerpo);

// Los proyectos de un colectivo salen de GET /colectivos/:id (no hay filtro por colectivo en GET /proyectos).
// Ese endpoint devuelve el documento de Mongoose: puede traer `_id` en lugar de `id` y proyectos dados de baja.
export const listarProyectosDeColectivo = async (colectivoId) => {
  const colectivo = await cliente.get(`/colectivos/${encodeURIComponent(colectivoId)}`).then(cuerpo);
  return (colectivo.proyectos ?? [])
    .filter((p) => p && typeof p === "object" && !p.eliminado)
    .map((p) => ({
      id: p.id ?? p._id,
      titulo: p.titulo,
      estado: p.estado,
      busquedaAbierta: Boolean(p.busquedaAbierta),
      busquedaAbiertaHasta: p.busquedaAbiertaHasta ?? null,
      fechaAlta: p.fechaAlta,
    }))
    .sort((a, b) => new Date(b.fechaAlta) - new Date(a.fechaAlta));
};

export const crearProyecto = (datos) => cliente.post("/proyectos", datos).then(cuerpo);
export const actualizarProyecto = (proyectoId, cambios) =>
  cliente.patch(`/proyectos/${encodeURIComponent(proyectoId)}`, cambios).then(cuerpo);
export const cerrarProyecto = (proyectoId) =>
  cliente.patch(`/proyectos/${encodeURIComponent(proyectoId)}/cerrarProyecto`).then(cuerpo);
export const eliminarProyecto = (proyectoId) =>
  cliente.delete(`/proyectos/${encodeURIComponent(proyectoId)}`).then(cuerpo);