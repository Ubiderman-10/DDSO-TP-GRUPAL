// Los mismos valores que EstadoPostulacion en el backend
const ESTILOS = {
  Pendiente: "bg-orange-100 text-orange-900",
  Aceptada: "bg-green-100 text-green-800",
  Rechazada: "bg-red-100 text-red-800",
  Baja: "bg-slate-200 text-slate-700",
};

// Etiqueta con el estado de una postulación. El estado se dice con el texto y no solo con el color,
// para que se entienda sin distinguir colores (daltonismo) y lo lea bien un lector de pantalla.
export function InsigniaEstado({ estado }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ESTILOS[estado] ?? ESTILOS.Baja}`}>
      {estado}
    </span>
  );
}
