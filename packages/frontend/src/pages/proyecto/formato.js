// Las fechas del backend son medianoche UTC: sin timeZone "UTC" se mostraría el día anterior en Argentina
export const formatearFecha = (fecha) =>
  fecha ? new Date(fecha).toLocaleDateString("es-AR", { timeZone: "UTC" }) : "";

// ["Ana", "Beto", "Carla"] -> "Ana, Beto y Carla"
export const enumerar = (items) =>
  items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`;

export const etiquetaCompromiso =({ cantidadHoras, unidadCompromiso }) =>
  `${cantidadHoras} ${String(unidadCompromiso).toLowerCase()}`;

// Cupos de un perfil: límite menos colaboraciones aceptadas, o "sin límite".
// Las búsquedas ya traen cuposDisponibles calculado; el detalle del proyecto trae los ocupantes
export function cuposDe(perfil) {
  if (perfil.limiteColaboraciones === null || perfil.limiteColaboraciones === undefined) {
    return { texto: "Sin límite de cupos", completo: false };
  }
  const disponibles =
    typeof perfil.cuposDisponibles === "number"
      ? perfil.cuposDisponibles
      : Math.max(perfil.limiteColaboraciones - (perfil.ocupantes ?? []).length, 0);
  return {
    texto: `${disponibles} de ${perfil.limiteColaboraciones} cupos disponibles`,
    completo: disponibles === 0,
  };
}