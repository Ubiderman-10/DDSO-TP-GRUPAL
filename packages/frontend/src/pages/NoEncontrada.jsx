import { Link } from "react-router-dom";

export function NoEncontrada() {
  return (
    <section>
      <h1 className="text-3xl font-bold tracking-tight">No encontramos esa página</h1>
      <Link to="/" className="mt-2 inline-block text-blue-700 underline underline-offset-2 hover:text-blue-900">
        Volver al inicio
      </Link>
    </section>
  );
}
