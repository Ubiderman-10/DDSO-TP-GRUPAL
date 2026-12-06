import { Link, useParams } from "react-router-dom";
import { obtenerLineaDeTiempo } from "../../api/colectivo";
import { ErrorConReintento } from "../../components/ErrorConReintento";
import { Esqueleto } from "../../components/Esqueleto";
import { useCarga } from "../../useCarga";
import { formatearFecha } from "../proyecto/formato";

// Los mismos valores que TipoEvento en el backend (services/Timeline.service.js)
const ETIQUETAS = {
  PROYECTO_CREADO: "Proyecto creado",
  LOGRO: "Logro",
  COLABORACION_ACEPTADA: "Colaboración aceptada",
  COLABORACION_CERRADA: "Colaboración cerrada",
};

// Los mismos valores que OrigenBaja en el backend (domain/Postulacion.js)
const QUIEN_CERRO = {
  Colectivo: "el colectivo",
  "Persona colaboradora": "la persona colaboradora",
};

function Detalle({ evento }) {
  const proyecto = (
    <Link to={`/proyectos/${evento.proyectoId}`} className="underline">
      {evento.proyectoTitulo}
    </Link>
  );
  if (evento.tipo === "PROYECTO_CREADO") {
    return <p>El colectivo creó el proyecto {proyecto}.</p>;
  }
  if (evento.tipo === "LOGRO") {
    return (
      <p>
        Nuevo logro en {proyecto}: {evento.descripcion} ({evento.porcentajeConcrecion}% de concreción).
      </p>
    );
  }
  if (evento.tipo === "COLABORACION_ACEPTADA") {
    return (
      <p>
        Una persona se sumó al perfil {evento.perfilNombre} de {proyecto}.
      </p>
    );
  }
  if (evento.tipo === "COLABORACION_CERRADA") {
    const quien = QUIEN_CERRO[evento.origenBaja];
    return (
      <p>
        Se cerró una colaboración en el perfil {evento.perfilNombre} de {proyecto}
        {quien ? `, por decisión de ${quien}` : ""}.
      </p>
    );
  }
  return null;
}

// Pantalla pública: se puede ver sin iniciar sesión. Nunca dice quién era la persona colaboradora
export function LineaDeTiempo() {
  const { colectivoId } = useParams();
  const { datos, error, reintentar } = useCarga(() => obtenerLineaDeTiempo(colectivoId), colectivoId);

  let contenido;
  if (error) {
    contenido = <ErrorConReintento mensaje={error} onReintentar={reintentar} />;
  } else if (!datos) {
    contenido = <Esqueleto etiqueta="Cargando la línea de tiempo" />;
  } else if (datos.eventos.length === 0) {
    contenido = <p className="text-slate-700">Este colectivo todavía no tiene actividad para mostrar.</p>;
  } else {
    contenido = (
      <ol className="space-y-3">
        {datos.eventos.map((evento, i) => (
          <li
            key={`${evento.tipo}-${evento.proyectoId}-${evento.fecha}-${i}`}
            className="space-y-1 rounded-lg border border-slate-200 bg-white p-4"
          >
            <div className="flex items-center gap-2 text-sm">
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-800">
                {ETIQUETAS[evento.tipo] ?? evento.tipo}
              </span>
              <time dateTime={evento.fecha} className="text-slate-600">
                {formatearFecha(evento.fecha)}
              </time>
            </div>
            <Detalle evento={evento} />
          </li>
        ))}
      </ol>
    );
  }

  return (
    <section className="space-y-4">
      <Link to="/proyectos" className="text-sm text-slate-700 underline">
        Volver a los proyectos
      </Link>
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Línea de tiempo</h1>
        {datos && <p className="text-sm text-slate-600">Colectivo: {datos.colectivoNombre}</p>}
      </header>
      {contenido}
    </section>
  );
}
