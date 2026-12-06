import { Link } from "react-router-dom";

const OPCIONES = [
  {
    a: "/registro/persona",
    titulo: "Quiero colaborar",
    texto: "Creá tu perfil como persona colaboradora y postulate a proyectos.",
  },
  {
    a: "/registro/colectivo",
    titulo: "Represento a un colectivo",
    texto: "Registrá tu organización y publicá proyectos que necesiten ayuda.",
  },
];

export function EleccionRegistro() {
  return (
    <section className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-bold tracking-tight">Crear cuenta</h1>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {OPCIONES.map(({ a, titulo, texto }) => (
          <Link key={a} to={a} className="tarjeta tarjeta-elevable p-5">
            <h2 className="font-medium">{titulo}</h2>
            <p className="mt-1 text-sm text-slate-600">{texto}</p>
          </Link>
        ))}
      </div>
      <p className="mt-6 text-center text-sm text-slate-700">
        ¿Ya tenés cuenta?{" "}
        <Link to="/login" className="text-blue-700 underline underline-offset-2 hover:text-blue-900">
          Iniciá sesión
        </Link>
      </p>
    </section>
  );
}
