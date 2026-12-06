import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { mensajeDeError } from "../../api/cliente";
import {
  aceptarPostulacion,
  desasociarColaboradora,
  listarPostulacionesDePerfil,
  rechazarPostulacion,
} from "../../api/postulaciones";
import { obtenerProyecto } from "../../api/proyectos";
import { Boton } from "../../components/Boton";
import { ConfirmacionEnLinea } from "../../components/ConfirmacionEnLinea";
import { DatosDeContacto } from "./DatosDeContacto";
import { ErrorConReintento } from "../../components/ErrorConReintento";
import { Esqueleto } from "../../components/Esqueleto";
import { InsigniaEstado } from "../../components/InsigniaEstado";
import { MensajeError } from "../../components/MensajeError";
import { MensajeExito } from "../../components/MensajeExito";

const formatearFecha = (fecha) => (fecha ? new Date(fecha).toLocaleDateString("es-AR", { timeZone: "UTC" }) : "");

const ORIGEN_BAJA = {
  "Persona colaboradora": "La colaboradora se dio de baja",
  Colectivo: "Desasociada por el colectivo",
};

function nombreColaborador(postulacion) {
  if (postulacion.esAnonima) {
    return "Contribución anónima";
  }
  const colab = postulacion.colaborador;
  if (!colab) return "Colaboradora";
  const completo = `${colab.nombre ?? ""} ${colab.apellido ?? ""}`.trim();
  return colab.nombreFantasia || completo || "Colaboradora";
}

function TarjetaPostulacion({
  postulacion,
  confirmando,
  ocupado,
  errorAccion,
  onAceptar,
  onRechazar,
  onPedirDesasociar,
  onConfirmarDesasociar,
  onCancelarDesasociar,
}) {
  const nombre = nombreColaborador(postulacion);
  const { estado, colaborador } = postulacion;

  return (
    <li className="tarjeta tarjeta-elevable p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold text-slate-900">{nombre}</h3>
          {colaborador?.pronombres && colaborador.pronombres.length > 0 && (
            <p className="text-xs text-slate-600">({colaborador.pronombres.join(", ")})</p>
          )}
        </div>
        <InsigniaEstado estado={estado} />
      </div>

      {postulacion.esAnonima && (
        <p className="text-xs text-slate-600 italic">
          La colaboradora eligió postularse de forma anónima.
        </p>
      )}

      {colaborador?.presentacion && (
        <p className="text-sm text-slate-700">{colaborador.presentacion}</p>
      )}

      {colaborador?.habilidades && colaborador.habilidades.length > 0 && (
        <div>
          <h4 className="text-xs font-medium text-slate-600 mb-1">Habilidades:</h4>
          <div className="flex flex-wrap gap-1">
            {colaborador.habilidades.map((h) => (
              <span
                key={h.codigo}
                className="rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-900"
              >
                {h.titulo ?? h.codigo}
              </span>
            ))}
          </div>
        </div>
      )}

      <ul className="text-xs text-slate-600 space-y-0.5">
        <li>Postulada el {formatearFecha(postulacion.fechaPostulacion)}</li>
        {postulacion.fechaRevision && <li>Revisada el {formatearFecha(postulacion.fechaRevision)}</li>}
        {estado === "Baja" && (
          <li>
            {ORIGEN_BAJA[postulacion.origenBaja] ?? "Baja"} el {formatearFecha(postulacion.fechaBaja)}
          </li>
        )}
      </ul>

      {errorAccion && <MensajeError mensaje={errorAccion} />}

      {confirmando ? (
        <div className="pt-2">
          <ConfirmacionEnLinea
            titulo={`¿Desasociar a ${nombre} de este proyecto?`}
            textoConfirmar="Sí, desasociar"
            onConfirmar={onConfirmarDesasociar}
            onCancelar={onCancelarDesasociar}
            ocupado={ocupado}
          >
            <p>
              <strong>Esta acción es permanente:</strong> la colaboradora dejará de formar parte del
              proyecto y no podrá volver a postularse a ningún perfil del mismo. Su lugar quedará
              libre para otra persona.
            </p>
          </ConfirmacionEnLinea>
        </div>
      ) : (
        <div className="pt-1 flex flex-wrap gap-2">
          {estado === "Pendiente" && (
            <>
              <Boton
                onClick={onAceptar}
                disabled={ocupado}
                aria-label={`Aceptar postulación de ${nombre}`}
              >
                Aceptar
              </Boton>
              <Boton
                variante="secundario"
                onClick={onRechazar}
                disabled={ocupado}
                aria-label={`Rechazar postulación de ${nombre}`}
              >
                Rechazar
              </Boton>
            </>
          )}

          {estado === "Aceptada" && (
            <Boton
              variante="secundario"
              onClick={onPedirDesasociar}
              disabled={ocupado}
              aria-label={`Desasociar a ${nombre}`}
            >
              Desasociar colaboradora
            </Boton>
          )}
        </div>
      )}

      {/* Los datos de contacto se comparten recién al aceptar (anónima o no: lo anónimo es lo que se muestra en público) */}
      {estado === "Aceptada" && !confirmando && (
        <DatosDeContacto personaColaboradoraId={postulacion.personaColaboradoraId} nombre={nombre} />
      )}
    </li>
  );
}

export function RevisarPostulaciones() {
  const { proyectoId, perfilId } = useParams();
  const [postulaciones, setPostulaciones] = useState(null);
  const [proyecto, setProyecto] = useState(null);
  const [errorCarga, setErrorCarga] = useState("");
  const [cargando, setCargando] = useState(true);
  const [intento, setIntento] = useState(0);

  const [confirmandoId, setConfirmandoId] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [errorAccion, setErrorAccion] = useState({ id: null, mensaje: "" });
  const [mensajeExito, setMensajeExito] = useState("");

  useEffect(() => {
    let cancelado = false;
    setCargando(true);
    setErrorCarga("");

    Promise.all([
      listarPostulacionesDePerfil(proyectoId, perfilId),
      obtenerProyecto(proyectoId).catch(() => null),
    ])
      .then(([datosPostulaciones, datosProyecto]) => {
        if (cancelado) return;
        setPostulaciones(datosPostulaciones);
        setProyecto(datosProyecto);
        setCargando(false);
      })
      .catch((err) => {
        if (cancelado) return;
        setErrorCarga(mensajeDeError(err));
        setCargando(false);
      });

    return () => {
      cancelado = true;
    };
  }, [proyectoId, perfilId, intento]);

  const actualizarItem = (actualizado) => {
    setPostulaciones((prev) =>
      prev.map((item) => (item.id === actualizado.id ? { ...item, ...actualizado } : item)),
    );
  };

  const ejecutarAccion = async (id, accion, mensajeConfirmacion) => {
    setErrorAccion({ id: null, mensaje: "" });
    setMensajeExito("");
    setOcupado(true);

    try {
      const resultado = await accion(id);
      actualizarItem(resultado);
      setMensajeExito(mensajeConfirmacion);
      setConfirmandoId(null);
    } catch (err) {
      setErrorAccion({ id, mensaje: mensajeDeError(err) });
    } finally {
      setOcupado(false);
    }
  };

  const perfil = proyecto?.perfiles?.find((p) => String(p.id) === String(perfilId));

  if (cargando) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Postulaciones del perfil</h1>
        <Esqueleto etiqueta="Cargando postulaciones" />
      </div>
    );
  }

  if (errorCarga) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Postulaciones del perfil</h1>
        <ErrorConReintento mensaje={errorCarga} onReintentar={() => setIntento((n) => n + 1)} />
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-1">
        <nav aria-label="Miga de pan" className="text-xs text-slate-600 mb-2">
          <Link to={`/proyectos/${proyectoId}`} className="hover:underline text-slate-600">
            ← Volver a {proyecto?.titulo ?? "el proyecto"}
          </Link>
        </nav>
        <h1 className="text-3xl font-bold tracking-tight">
          Postulaciones para {perfil?.nombre ?? "el perfil"}
        </h1>
        {proyecto && (
          <p className="text-sm text-slate-600">
            Proyecto: <span className="font-medium text-slate-800">{proyecto.titulo}</span>
          </p>
        )}
      </header>

      {mensajeExito && <MensajeExito mensaje={mensajeExito} />}

      {postulaciones.length === 0 ? (
        <div className="rounded-xl border border-dashed border-blue-200 bg-white/60 p-8 text-center text-slate-600">
          <p>No hay postulaciones registradas para este perfil todavía.</p>
        </div>
      ) : (
        <ul className="escalonado space-y-4">
          {postulaciones.map((postulacion) => (
            <TarjetaPostulacion
              key={postulacion.id}
              postulacion={postulacion}
              confirmando={confirmandoId === postulacion.id}
              ocupado={ocupado}
              errorAccion={errorAccion.id === postulacion.id ? errorAccion.mensaje : ""}
              onAceptar={() =>
                ejecutarAccion(
                  postulacion.id,
                  aceptarPostulacion,
                  "Postulación aceptada exitosamente. La colaboradora ahora forma parte del proyecto.",
                )
              }
              onRechazar={() =>
                ejecutarAccion(
                  postulacion.id,
                  rechazarPostulacion,
                  "Postulación rechazada.",
                )
              }
              onPedirDesasociar={() => {
                setErrorAccion({ id: null, mensaje: "" });
                setMensajeExito("");
                setConfirmandoId(postulacion.id);
              }}
              onConfirmarDesasociar={() =>
                ejecutarAccion(
                  postulacion.id,
                  desasociarColaboradora,
                  "Colaboradora desasociada del proyecto exitosamente.",
                )
              }
              onCancelarDesasociar={() => setConfirmandoId(null)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
