// Bloques que ocupan el lugar del contenido mientras llega del backend
export function Esqueleto({ etiqueta = "Cargando…", bloques = 3 }) {
  return (
    <div role="status" aria-label={etiqueta} className="motion-safe:animate-pulse space-y-4">
      {Array.from({ length: bloques }, (_, i) => (
        <div key={i} className="h-36 rounded-xl bg-blue-100/70" />
      ))}
    </div>
  );
}
