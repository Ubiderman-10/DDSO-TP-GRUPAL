import { cliente } from "./cliente";

const cuerpo = ({ data }) => data;

export const obtenerMiColectivo = () =>
  cliente.get("/colectivos/mi-colectivo").then(cuerpo);

export const actualizarMiColectivo = (datos) =>
  cliente.patch("/colectivos/mi-colectivo", datos).then(cuerpo);

// Público: no necesita sesión. Eventos del colectivo (proyectos creados, logros y colaboraciones cerradas),
// del más reciente al más antiguo
export const obtenerLineaDeTiempo = (colectivoId) =>
  cliente.get(`/colectivos/${encodeURIComponent(colectivoId)}/linea-de-tiempo`).then(cuerpo);
