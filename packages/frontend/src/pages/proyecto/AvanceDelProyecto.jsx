import { useState } from "react";
import { Link } from "react-router-dom";
import { mensajeDeError } from "../../api/cliente";
import { eliminarHito } from "../../api/hitos";
import { Boton } from "../../components/Boton";
import { ConfirmacionEnLinea } from "../../components/ConfirmacionEnLinea";
import { MensajeError } from "../../components/MensajeError";
import { Seccion } from "../perfil/Seccion";
import { formatearFecha } from "./formato";

const CLASE_ENLACE = "inline-block rounded-lg border border-blue-200 bg-white px-3 py-1 text-sm font-medium text-blue-900 transition hover:border-blue-300 hover:bg-blue-50";

function Enlace({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline underline-offset-2 hover:text-blue-900">
      {children}
    </a>
  );
}

// Un logro (hito). Con `enlaceEditar` (solo el colectivo dueño) se puede editar y eliminar
function Logro({ hito, proyectoId, enlaceEditar, onEliminado }) {
  const [confirmando, setConfirmando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  // Si sale bien, la página recarga el proyecto y este logro desaparece, por eso no se toca el estado después
  const eliminar = async () => {
    setOcupado(true);
    setError("");
    try {
      await eliminarHito(proyectoId, hito.id);
      onEliminado();
    } catch (e) {
      setError(mensajeDeError(e));
      setOcupado(false);
      setConfirmando(false);
    }
  };

  return (
    <li className="space-y-2 text-sm">
      <div>
        <span className="font-medium">{hito.porcentajeConcrecion}%</span> · {hito.descripcion}
        <span className="text-slate-600"> ({formatearFecha(hito.fecha)})</span>
      </div>
      {enlaceEditar && (
        <div className="flex flex-wrap gap-2">
          <Link to={enlaceEditar} aria-label={`Editar el logro ${hito.descripcion}`} className={CLASE_ENLACE}>
            Editar
          </Link>
          <Boton
            variante="secundario"
            className="!px-3 !py-1"
            disabled={confirmando}
            aria-label={`Eliminar el logro ${hito.descripcion}`}
            onClick={() => setConfirmando(true)}
          >
            Eliminar
          </Boton>
        </div>
      )}
      {confirmando && (
        <ConfirmacionEnLinea
          titulo="¿Eliminar este logro?"
          textoConfirmar="Sí, eliminar"
          onConfirmar={eliminar}
          onCancelar={() => setConfirmando(false)}
          ocupado={ocupado}
        >
          <p>
            El logro deja de mostrarse y no se puede recuperar desde la aplicación. El avance del proyecto se vuelve a
            calcular con los logros que queden.
          </p>
        </ConfirmacionEnLinea>
      )}
      <MensajeError mensaje={error} />
    </li>
  );
}

// Con `esDueño` (solo el colectivo del proyecto) se pueden registrar, editar y eliminar logros.
// `onCambio` avisa que hay que recargar el proyecto
export function AvanceDelProyecto({ proyecto, esDueño = false, onCambio = () => {} }) {
  const { porcentajeFinalizado, hitos, enlaceSistemaEnFuncionamiento, enlaceCodigoFuente } = proyecto;
  const hitosPorFecha = [...hitos].sort((a, b) => new Date(a.fecha) - new Date(b.fecha));

  return (
    <Seccion titulo="Estado de avance">
      <div>
        <div className="flex justify-between text-sm">
          <span id="etiqueta-avance">Concreción del proyecto</span>
          <span>{porcentajeFinalizado}%</span>
        </div>
        <div
          role="progressbar"
          aria-labelledby="etiqueta-avance"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={porcentajeFinalizado}
          className="mt-1 h-3 overflow-hidden rounded-full bg-blue-100"
        >
          <div className="h-full origin-left bg-gradient-to-r from-blue-600 to-orange-500 motion-safe:animate-crecer" style={{ width: `${porcentajeFinalizado}%` }} />
        </div>
      </div>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-medium text-slate-800">Logros</h3>
          {esDueño && (
            <Link to={`/proyectos/${proyecto.id}/hitos/nuevo`} className={CLASE_ENLACE}>
              Registrar un logro
            </Link>
          )}
        </div>
        {hitosPorFecha.length === 0 ? (
          <p className="mt-1 text-sm text-slate-600">Todavía no se registraron logros.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {hitosPorFecha.map((hito) => (
              <Logro
                key={hito.id}
                hito={hito}
                proyectoId={proyecto.id}
                enlaceEditar={esDueño ? `/proyectos/${proyecto.id}/hitos/${hito.id}/editar` : null}
                onEliminado={onCambio}
              />
            ))}
          </ul>
        )}
      </div>

      <ul className="space-y-1 text-sm">
        <li>
          Sistema en funcionamiento:{" "}
          {enlaceSistemaEnFuncionamiento ? (
            <Enlace href={enlaceSistemaEnFuncionamiento}>{enlaceSistemaEnFuncionamiento}</Enlace>
          ) : (
            <span className="text-slate-600">todavía no hay</span>
          )}
        </li>
        <li>
          Repositorio público:{" "}
          {enlaceCodigoFuente ? (
            <Enlace href={enlaceCodigoFuente}>{enlaceCodigoFuente}</Enlace>
          ) : (
            <span className="text-slate-600">todavía no hay</span>
          )}
        </li>
      </ul>
    </Seccion>
  );
}