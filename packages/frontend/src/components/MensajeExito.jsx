export function MensajeExito({ mensaje }) {
  if (!mensaje) {
    return null;
  }
  return (
    <p
      role="status"
      className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 motion-safe:animate-entrada"
    >
      {mensaje}
    </p>
  );
}
