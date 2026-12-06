import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { mensajeDeError } from "../../api/cliente";
import { obtenerProyecto } from "../../api/proyectos";
import { useAuth } from "../../auth/AuthContext";
import { Roles } from "../../auth/roles";
import { Boton } from "../../components/Boton";
import { Esqueleto } from "../../components/Esqueleto";
import { MensajeError } from "../../components/MensajeError";
import { AvanceDelProyecto } from "./AvanceDelProyecto";
import { formatearFecha } from "./formato";
import { PerfilesDelProyecto } from "./PerfilesDelProyecto";

function Cabecera({ proyecto }) {
  return (
    <header className="space-y-1">
      <h1 className="text-3xl font-bold tracking-tight">{proyecto.titulo}</h1>
      <p className="text-sm text-slate-600">
        Colectivo: {proyecto.colectivoNombre} · Estado: {proyecto.estado} · Publicado el{" "}
        {formatearFecha(proyecto.fechaAlta)}
      </p>
      {proyecto.aceptaPostulaciones && proyecto.busquedaAbiertaHasta && (
        <p className="text-sm text-slate-600">
          Recibe postulaciones hasta el {formatearFecha(proyecto.busquedaAbiertaHasta)}.
        </p>
      )}
      {proyecto.estado === "Publicado" && proyecto.fechaCierreProgramada && (
        <p className="text-sm text-slate-600">
          Se cierra automáticamente el {formatearFecha(proyecto.fechaCierreProgramada)}.
        </p>
      )}
      {proyecto.colectivoId && (
        <p className="text-sm">
          <Link to={`/colectivos/${proyecto.colectivoId}/linea-de-tiempo`} className="underline">
            Ver la línea de tiempo del colectivo
          </Link>
        </p>
      )}
      <p className="pt-2 text-slate-800">{proyecto.descripcion}</p>
    </header>
  );
}

// Pantalla pública: se puede ver sin iniciar sesión
export function ProyectoPagina() {
  const { proyectoId } = useParams();
  const { usuario } = useAuth();
  const [proyecto, setProyecto] = useState(null);
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let cancelado = false;
    setError("");
    setProyecto(null);
    obtenerProyecto(proyectoId)
      .then((datos) => {
        if (!cancelado) setProyecto(datos);
      })
      .catch((e) => {
        if (!cancelado) setError(mensajeDeError(e));
      });
    return () => {
      cancelado = true;
    };
  }, [proyectoId, intento]);

  let contenido;
  if (error) {
    contenido = (
      <div className="space-y-3">
        <MensajeError mensaje={error} />
        <Boton variante="secundario" onClick={() => setIntento(intento + 1)}>
          Reintentar
        </Boton>
      </div>
    );
  } else if (!proyecto) {
    contenido = <Esqueleto etiqueta="Cargando el proyecto" />;
  } else {
    contenido = (
      <div className="space-y-6">
        <Cabecera proyecto={proyecto} />
        <PerfilesDelProyecto
          proyecto={proyecto}
          esDueño={usuario?.rol === Roles.COLECTIVO && String(usuario.colectivoId) === String(proyecto.colectivoId)}
          onCambio={() => setIntento(intento + 1)}
        />
        <AvanceDelProyecto
          proyecto={proyecto}
          esDueño={usuario?.rol === Roles.COLECTIVO && String(usuario.colectivoId) === String(proyecto.colectivoId)}
          onCambio={() => setIntento(intento + 1)}
        />
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <Link to="/proyectos" className="text-sm text-blue-700 underline underline-offset-2 hover:text-blue-900">
        Volver a los proyectos
      </Link>
      {contenido}
    </section>
  );
}