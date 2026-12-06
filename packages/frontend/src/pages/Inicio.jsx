import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { claseBoton } from "../components/Boton";
import { MensajeExito } from "../components/MensajeExito";

// Íconos simples en línea: son decorativos, el texto de cada tarjeta ya dice todo
const ICONOS = {
  colectivo: <path d="M8 12a3 3 0 100-6 3 3 0 000 6zm8 0a3 3 0 100-6 3 3 0 000 6zM2 20c0-3 3-5 6-5s6 2 6 5m0 0c0-3 3-5 6-5s6 2 6 5" />,
  codigo: <path d="M8 6l-5 6 5 6M16 6l5 6-5 6" />,
  avance: <path d="M4 20V10m6 10V4m6 16v-7m6 7H2" />,
};

const BENEFICIOS = [
  {
    icono: "colectivo",
    titulo: "Para colectivos",
    texto: "Publicá tus proyectos, definí los perfiles que necesitás y encontrá colaboradoras con las habilidades justas.",
    borde: "border-t-orange-500",
    fondoIcono: "bg-orange-100 text-orange-800",
  },
  {
    icono: "codigo",
    titulo: "Para personas colaboradoras",
    texto: "Cargá tus habilidades, descubrí los proyectos que encajan con vos y postulate, incluso de forma anónima.",
    borde: "border-t-blue-600",
    fondoIcono: "bg-blue-100 text-blue-800",
  },
  {
    icono: "avance",
    titulo: "Todo a la vista",
    texto: "Seguí el avance de cada proyecto: porcentaje de concreción, logros y enlaces al sistema y a su código.",
    borde: "border-t-orange-500",
    fondoIcono: "bg-orange-100 text-orange-800",
  },
];

const retraso = (ms) => ({ animationDelay: `${ms}ms` });

export function Inicio() {
  const location = useLocation();
  const { usuario } = useAuth();
  return (
    <div className="space-y-10">
      <MensajeExito mensaje={location.state?.aviso} />

      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-900 via-blue-800 to-blue-700 px-6 py-12 text-white shadow-lg sm:px-12 sm:py-16">
        {/* Manchas de color decorativas */}
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-orange-500/30 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-10 h-64 w-64 rounded-full bg-blue-400/30 blur-3xl" />

        <div className="relative max-w-2xl">
          <p
            className="inline-block rounded-full bg-orange-500/20 px-3 py-1 text-sm font-medium text-orange-100 ring-1 ring-orange-300/40 motion-safe:animate-entrada"
            style={retraso(0)}
          >
            Plataforma de código libre
          </p>
          <h1
            className="mt-4 text-4xl font-extrabold tracking-tight text-white after:hidden motion-safe:animate-entrada sm:text-5xl"
            style={retraso(80)}
          >
            Código a Voluntad
          </h1>
          <p className="mt-4 text-lg text-blue-100 motion-safe:animate-entrada" style={retraso(160)}>
            Conectamos colectivos con personas que quieren colaborar en sus proyectos.
          </p>
          <div className="mt-8 flex flex-wrap gap-3 motion-safe:animate-entrada" style={retraso(240)}>
            <Link to="/proyectos" className={claseBoton("acento", "px-5 py-3 text-base")}>
              Explorar proyectos
            </Link>
            {!usuario && (
              <Link to="/registro" className={claseBoton("sobreOscuro", "px-5 py-3 text-base")}>
                Crear mi cuenta
              </Link>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="como-funciona">
        <h2 id="como-funciona" className="text-2xl font-bold tracking-tight">
          Cómo funciona
        </h2>
        <ul className="escalonado mt-6 grid gap-4 sm:grid-cols-3">
          {BENEFICIOS.map(({ icono, titulo, texto, borde, fondoIcono }) => (
            <li key={titulo} className={`tarjeta border-t-4 p-5 ${borde}`}>
              <span aria-hidden="true" className={`grid h-11 w-11 place-items-center rounded-xl ${fondoIcono}`}>
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  {ICONOS[icono]}
                </svg>
              </span>
              <h3 className="mt-4 text-lg font-semibold">{titulo}</h3>
              <p className="mt-2 text-sm text-slate-700">{texto}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
