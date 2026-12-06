// Lugar reservado para las pantallas que todavía no están hechas
export function EnConstruccion({ titulo }) {
  return (
    <section>
      <h1 className="text-3xl font-bold tracking-tight">{titulo}</h1>
      <p className="mt-2 text-slate-600">Esta pantalla todavía está en construcción.</p>
    </section>
  );
}
