export function Cargando({ texto = "Cargando…" }) {
  return (
    <p role="status" className="py-8 text-center text-slate-600">
      {texto}
    </p>
  );
}
