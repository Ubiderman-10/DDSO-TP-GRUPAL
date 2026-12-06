// Búsqueda por texto libre sin distinguir mayúsculas. Se escapan los caracteres especiales de las expresiones
// regulares: lo que escribe la persona se busca tal cual y no se interpreta como un patrón (".*", "(", etc.)
export function regexDeTexto(texto) {
  return new RegExp(texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
}

// Condición sobre el título o la descripción. Va dentro de un $and para no pisar otro $or de la misma consulta
export function tituloODescripcionContiene(texto) {
  const regex = regexDeTexto(texto);
  return { $or: [{ titulo: regex }, { descripcion: regex }] };
}
