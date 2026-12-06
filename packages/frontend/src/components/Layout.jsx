import { startTransition, useEffect } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { Roles } from "../auth/roles";
import { Boton } from "./Boton";
import { limpiarFiltrosGuardados } from "../pages/busqueda/ExplorarProyectos";

// El encabezado es azul oscuro: el anillo de foco tiene que ser claro para que se vea
const FOCO = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 focus-visible:ring-offset-2 focus-visible:ring-offset-blue-900";
const TACTIL = "[@media(pointer:coarse)]:inline-flex [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:items-center";

const claseEnlace = ({ isActive }) =>
  `whitespace-nowrap rounded-lg px-2 py-2 text-sm transition-colors duration-150 ${TACTIL} ${FOCO} ${
    isActive
      ? "bg-white/15 font-semibold text-white shadow-[inset_0_-2px_0_theme(colors.orange.400)]"
      : "text-blue-100 hover:bg-white/10 hover:text-white"
  }`;

// "Crear cuenta" es la acción principal para quien todavía no tiene sesión, así que va en naranja
const claseCrearCuenta = `rounded-lg bg-orange-500 px-3 py-2 text-sm font-semibold text-blue-950 shadow-sm transition duration-150 hover:bg-orange-400 ${TACTIL} ${FOCO}`;

// Título de la pestaña según la sección: así quien usa un lector de pantalla sabe en qué pantalla está
const TITULOS = {
  "": "Inicio",
  login: "Iniciar sesión",
  registro: "Crear cuenta",
  proyectos: "Proyectos",
  estadisticas: "Estadísticas",
  "mis-proyectos": "Mis proyectos",
  "mi-organizacion": "Mi organización",
  "mi-perfil": "Mi perfil",
  "mis-postulaciones": "Mis postulaciones",
  mensajes: "Mensajes",
};

function enlacesPara(usuario) {
  const enlaces = [
    { a: "/proyectos", texto: "Proyectos" },
    { a: "/estadisticas", texto: "Estadísticas" },
  ];
  if (usuario?.rol === Roles.PERSONA_COLABORADORA) {
    enlaces.push({ a: "/mis-postulaciones", texto: "Mis postulaciones" }, { a: "/mi-perfil", texto: "Mi perfil" });
  }
  if (usuario?.rol === Roles.COLECTIVO) {
    enlaces.push(
      { a: "/mis-proyectos", texto: "Mis proyectos" },
      { a: "/mi-organizacion", texto: "Mi organización" },
    );
  }
  if (usuario) {
    enlaces.push({ a: "/mensajes", texto: "Mensajes" });
  }
  return enlaces;
}

export function Layout() {
  const { usuario, cerrarSesion } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    const titulo = TITULOS[pathname.split("/")[1] ?? ""];
    document.title = titulo ? `${titulo} · Código a Voluntad` : "Código a Voluntad";
    if (!pathname.startsWith("/proyectos")) {
      limpiarFiltrosGuardados();
    }
  }, [pathname]);

  const salir = () => {
    limpiarFiltrosGuardados();
    // Juntos en un mismo render: si no, RutaPrivada ve la sesión cerrada y manda al login antes de navegar
    startTransition(() => {
      navigate("/");
      cerrarSesion();
    });
  };

  const rssUrl = `${process.env.REACT_APP_API_URL || "http://localhost:8000"}/rss`;

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-blue-50 via-slate-50 to-orange-50/60 text-slate-900">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-10 focus:rounded-lg focus:bg-orange-500 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-blue-950 focus:shadow-lg"
      >
        Saltar al contenido
      </a>
      <header className="border-b-4 border-orange-500 bg-gradient-to-r from-blue-900 via-blue-800 to-blue-900 text-white shadow-md">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-2 px-4 py-3">
          <NavLink to="/" className={`mr-2 flex shrink-0 items-center gap-2 rounded-lg font-bold text-white ${FOCO}`}>
            <span
              aria-hidden="true"
              className="grid h-8 w-8 place-items-center rounded-lg bg-orange-500 font-mono text-sm font-bold text-blue-950 shadow-sm"
            >
              {"</>"}
            </span>
            Código a Voluntad
          </NavLink>
          <nav aria-label="Principal" className="order-last flex w-full flex-wrap gap-1 lg:order-none lg:w-auto lg:flex-1">
            {enlacesPara(usuario).map(({ a, texto }) => (
              <NavLink key={a} to={a} className={claseEnlace}>
                {texto}
              </NavLink>
            ))}
          </nav>
          {usuario ? (
            <div className="ml-auto flex min-w-0 items-center gap-2">
              <span
                className="min-w-0 max-w-[9rem] truncate text-sm text-blue-100 sm:max-w-[11rem] lg:max-w-[12rem]"
                title={usuario.nombreVisible || usuario.email}
              >
                {usuario.nombreVisible || usuario.email}
              </span>
              <Boton variante="sobreOscuro" onClick={salir}>
                Cerrar sesión
              </Boton>
            </div>
          ) : (
            <div className="ml-auto flex gap-1">
              <NavLink to="/login" className={claseEnlace}>
                Iniciar sesión
              </NavLink>
              <NavLink to="/registro" className={claseCrearCuenta}>
                Crear cuenta
              </NavLink>
            </div>
          )}
        </div>
      </header>
      {/* break-words: un texto largo sin espacios (una URL, por ejemplo) no tiene que desbordar la pantalla */}
      <main id="contenido" tabIndex={-1} className="mx-auto w-full max-w-5xl flex-1 break-words px-4 py-8 focus:outline-none">
        {/* La clave hace que cada pantalla entre con una animación suave al navegar */}
        <div key={pathname} className="motion-safe:animate-entrada">
          <Outlet />
        </div>
      </main>
      <footer className="border-t border-blue-100 bg-white/70 py-5 text-center text-sm text-slate-600">
        <p>
          Código a Voluntad · plataforma de código libre que conecta colectivos con personas colaboradoras
        </p>
        {/* Feed RSS (requerimiento adicional 5): novedades de colectivos y proyectos */}
        <a
          href={rssUrl}
          target="_blank"
          rel="noreferrer"
          className={`mt-2 inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium text-blue-800 hover:text-orange-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${TACTIL}`}
          aria-label="Suscribirse al canal RSS de nuevos colectivos y proyectos"
        >
          <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="6.18" cy="17.82" r="2.18" />
            <path d="M4 4.44v2.83c7.03 0 12.73 5.7 12.73 12.73h2.83c0-8.59-6.97-15.56-15.56-15.56zm0 5.66v2.83c3.9 0 7.07 3.17 7.07 7.07h2.83c0-5.47-4.43-9.9-9.9-9.9z" />
          </svg>
          Feed RSS de Novedades
        </a>
      </footer>
    </div>
  );
}
