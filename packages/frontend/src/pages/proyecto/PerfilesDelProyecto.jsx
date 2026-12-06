import { useState } from "react";
import { Link } from "react-router-dom";
import { mensajeDeError } from "../../api/cliente";
import { eliminarPerfil } from "../../api/perfiles";
import { Boton } from "../../components/Boton";
import { ConfirmacionEnLinea } from "../../components/ConfirmacionEnLinea";
import { MensajeError } from "../../components/MensajeError";
import { BotonPostularme } from "../postulaciones/BotonPostularme";
import { Seccion } from "../perfil/Seccion";
import { cuposDe, etiquetaCompromiso } from "./formato";

const titulos = (habilidades) => habilidades.map((h) => h.titulo ?? h.codigo).join(", ");

const CLASE_ENLACE = "inline-block rounded-lg border border-blue-200 bg-white px-4 py-2 text-sm font-medium text-blue-900 transition hover:border-blue-300 hover:bg-blue-50";

function Ocupantes({ ocupantes }) {
  if (ocupantes.length === 0) {
    return <p className="text-sm text-slate-600">Nadie ocupa este rol todavía.</p>;
  }
  return (
    <ul className="text-sm">
      {ocupantes.map((ocupante, i) => (
        <li key={ocupante.personaColaboradoraId ?? `anonima-${i}`}>
          {ocupante.anonima ? "Contribución anónima" : ocupante.nombre}
        </li>
      ))}
    </ul>
  );
}

function Perfil({ perfil, proyectoId, proyectoAbierto, enlaces, onEliminado }) {
  const cupos = cuposDe(perfil);
  const buscando = proyectoAbierto && !cupos.completo;
  const [confirmando, setConfirmando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  // El backend decide si se puede (por ejemplo, un proyecto cerrado no admite cambios): se muestra su mensaje.
  // Si sale bien, la página recarga el proyecto y este perfil desaparece, por eso no se toca el estado después.
  const eliminar = async () => {
    setOcupado(true);
    setError("");
    try {
      await eliminarPerfil(proyectoId, perfil.id);
      onEliminado();
    } catch (e) {
      setError(mensajeDeError(e));
      setOcupado(false);
      setConfirmando(false);
    }
  };

  return (
    <li className="rounded-md border border-slate-200 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-medium">{perfil.nombre}</h3>
        <span
          className={`rounded-full px-2 py-0.5 text-xs ${buscando ? "bg-green-100 text-green-800" : "bg-slate-200 text-slate-700"}`}
        >
          {buscando ? "Búsqueda abierta" : "Búsqueda cerrada"}
        </span>
      </div>
      <p className="mt-1 text-sm text-slate-700">{perfil.descripcion}</p>
      <dl className="mt-3 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto,1fr]">
        <dt className="text-slate-600">Compromiso</dt>
        <dd>{etiquetaCompromiso(perfil)}</dd>
        <dt className="text-slate-600">Modalidades</dt>
        <dd>{perfil.modalidadesColaboracion.join(" / ")}</dd>
        <dt className="text-slate-600">Habilidades requeridas</dt>
        <dd>{titulos(perfil.habilidadesRequeridas)}</dd>
        {perfil.habilidadesOpcionales.length > 0 && (
          <>
            <dt className="text-slate-600">Habilidades opcionales</dt>
            <dd>{titulos(perfil.habilidadesOpcionales)}</dd>
          </>
        )}
        <dt className="text-slate-600">Cupos</dt>
        <dd>{cupos.texto}</dd>
      </dl>
      <div className="mt-3">
        <h4 className="text-sm font-medium text-slate-800">Quién ocupa el rol</h4>
        <Ocupantes ocupantes={perfil.ocupantes ?? []} />
      </div>
      {buscando && (
        <div className="mt-3">
          <BotonPostularme proyectoId={proyectoId} perfil={perfil} />
        </div>
      )}
      {enlaces && (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-2">
            <Link to={enlaces.colaboradoras} aria-label={`Buscar colaboradoras para ${perfil.nombre}`} className={CLASE_ENLACE}>
              Buscar colaboradoras
            </Link>
            <Link to={enlaces.postulaciones} aria-label={`Ver postulaciones para ${perfil.nombre}`} className={CLASE_ENLACE}>
              Ver postulaciones
            </Link>
            <Link to={enlaces.editar} aria-label={`Editar el perfil ${perfil.nombre}`} className={CLASE_ENLACE}>
              Editar
            </Link>
            <Boton
              variante="secundario"
              disabled={confirmando}
              aria-label={`Eliminar el perfil ${perfil.nombre}`}
              onClick={() => setConfirmando(true)}
            >
              Eliminar
            </Boton>
          </div>
          {confirmando && (
            <ConfirmacionEnLinea
              titulo={`¿Eliminar el perfil ${perfil.nombre}?`}
              textoConfirmar="Sí, eliminar"
              onConfirmar={eliminar}
              onCancelar={() => setConfirmando(false)}
              ocupado={ocupado}
            >
              <p>
                El perfil deja de mostrarse en el proyecto y no se puede recuperar desde la aplicación. Las
                postulaciones pendientes se rechazan automáticamente; las aceptadas se conservan como historial.
              </p>
            </ConfirmacionEnLinea>
          )}
          <MensajeError mensaje={error} />
        </div>
      )}
    </li>
  );
}

// Con `esDueño` (solo el colectivo del proyecto) aparecen: agregar perfil, y en cada perfil la búsqueda de
// colaboradoras, el listado de postulaciones, editar y eliminar. `onCambio` avisa que hay que recargar el proyecto
export function PerfilesDelProyecto({ proyecto, esDueño = false, onCambio = () => {} }) {
  return (
    <Seccion titulo="Perfiles que necesita">
      {esDueño && (
        <div>
          <Link
            to={`/proyectos/${proyecto.id}/perfiles/nuevo`}
            className="inline-block rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-800 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Agregar perfil
          </Link>
        </div>
      )}
      {proyecto.perfiles.length === 0 ? (
        <p className="text-sm text-slate-600">El proyecto todavía no definió perfiles.</p>
      ) : (
        <ul className="escalonado space-y-3">
          {proyecto.perfiles.map((perfil) => (
            <Perfil
              key={perfil.id}
              perfil={perfil}
              proyectoId={proyecto.id}
              proyectoAbierto={proyecto.aceptaPostulaciones}
              onEliminado={onCambio}
              enlaces={
                esDueño
                  ? {
                      colaboradoras: `/proyectos/${proyecto.id}/perfiles/${perfil.id}/colaboradoras`,
                      postulaciones: `/proyectos/${proyecto.id}/perfiles/${perfil.id}/postulaciones`,
                      editar: `/proyectos/${proyecto.id}/perfiles/${perfil.id}/editar`,
                    }
                  : null
              }
            />
          ))}
        </ul>
      )}
    </Seccion>
  );
}
