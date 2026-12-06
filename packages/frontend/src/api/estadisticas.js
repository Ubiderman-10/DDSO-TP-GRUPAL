import { cliente } from "./cliente";

export const obtenerEstadisticas = () =>
  cliente.get("/estadisticas").then(({ data }) => data);
