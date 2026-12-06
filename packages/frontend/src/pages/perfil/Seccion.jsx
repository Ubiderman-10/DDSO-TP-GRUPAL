export function Seccion({ titulo, children }) {
  return (
    <section className="tarjeta p-5">
      <h2 className="text-lg font-semibold">{titulo}</h2>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}
