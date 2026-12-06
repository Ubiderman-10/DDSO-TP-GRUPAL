import { useState } from "react";
import { Link } from "react-router-dom";
import { mensajeDeError } from "../../api/cliente";
import { darmeDeBaja, listarMisPostulaciones } from "../../api/postulaciones";
import { Boton } from "../../components/Boton";
import { ConfirmacionEnLinea } from "../../components/ConfirmacionEnLinea";
import { ErrorConReintento } from "../../components/ErrorConReintento";
import { Esqueleto } from "../../components/Esqueleto";
import { InsigniaEstado } from "../../components/InsigniaEstado";
import { MensajeError } from "../../components/MensajeError";
import { MensajeExito } from "../../components/MensajeExito";
import { useCarga } from "../../useCarga";

// Igual que formatearFecha de pages/proyecto/formato.js (las fechas llegan en UTC)
const formatearFecha = (fecha) => (fecha ? new Date(fecha).toLocaleDateString("es-AR", { timeZone: "UTC" }) : "");

// Solo se puede dar de baja lo que sigue en juego: una postulación pendiente o una colaboración aceptada
const sePuedeDarDeBaja = (estado) => estado === "Pendiente" || estado === "Aceptada";

const ORIGEN_BAJA = {
  "Persona colaboradora": "Te diste de baja",
  Colectivo: "El colectivo te desasoció",
};

function Postulacion({ postulacion, confirmando, ocupado, error, onPedirBaja, onConfirmarBaja, onCancelarBaja }) {
  const { estado, proyectoTitulo, colectivoNombre, perfilNombre } = postulacion;
  return (
    <li className="tarjeta tarjeta-elevable p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-medium">{proyectoTitulo ?? "Proyecto"}</h2>
          <p className="text-sm text-slate-700">
            Perfil: {perfilNombre ?? "—"}
            {colectivoNombre && ` · ${colectivoNombre}`}
          </p>
        </div>
        <InsigniaEstado estado={estado} />
      </div>

      <ul className="mt-2 space-y-0.5 text-sm text-slate-600">
        <li>Te postulaste el {formatearFecha(postulacion.fechaPostulacion)}</li>
        {postulacion.fechaRevision && <li>Revisada el {formatearFecha(postulacion.fechaRevision)}</li>}
        {estado === "Baja" && (
          <li>
            {ORIGEN_BAJA[postulacion.origenBaja] ?? "Baja"} el {formatearFecha(postulacion.fechaBaja)}
          </li>
        )}
        {postulacion.esAnonima && <li>Contribución anónima: en el proyecto no figura tu nombre</li>}
      </ul>

      <MensajeError mensaje={error} />

      {confirmando ? (
        <div className="mt-3">
          <ConfirmacionEnLinea
            titulo={`¿Darte de baja de ${proyectoTitulo ?? "este proyecto"}?`}
            textoConfirmar="Sí, darme de baja"
            onConfirmar={onConfirmarBaja}
            onCancelar={onCancelarBaja}
            ocupado={ocupado}
          >
            <p>
              <strong>Es permanente:</strong> no se puede deshacer y no vas a poder volver a postularte a ningún
              perfil de este proyecto.
              {estado === "Aceptada" && " Dejás de colaborar y tu lugar queda libre para otra persona."}
            </p>
          </ConfirmacionEnLinea>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            to={`/proyectos/${postulacion.proyectoId}`}
            className="rounded-lg border border-blue-200 bg-white px-4 py-2 text-sm font-medium text-blue-900 transition hover:border-blue-300 hover:bg-blue-50"
          >
            Ver proyecto
          </Link>
          {sePuedeDarDeBaja(estado) && (
            <Boton variante="secundario" onClick={onPedirBaja} aria-label={`Darme de baja de ${proyectoTitulo ?? "este proyecto"}`}>
              Darme de baja
            </Boton>
          )}
        </div>
      )}
    </li>
  );
}

export function MisPostulaciones() {
  const { datos, error, reintentar } = useCarga(listarMisPostulaciones);
  // Postulaciones que cambiaron en esta pantalla (por una baja), por id: pisan a las que se cargaron al entrar
  const [actualizadas, setActualizadas] = useState({});
  const [confirmando, setConfirmando] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [errorBaja, setErrorBaja] = useState({ id: null, mensaje: "" });
  const [exito, setExito] = useState("");

  const pedirBaja = (id) => {
    setExito("");
    setErrorBaja({ id: null, mensaje: "" });
    setConfirmando(id);
  };

  const confirmarBaja = async (postulacion) => {
    setOcupado(true);
    try {
      const actualizada = await darmeDeBaja(postulacion.id);
      // La respuesta trae el estado nuevo pero no los nombres de proyecto, perfil y colectivo: se conservan los que había
      setActualizadas((previas) => ({ ...previas, [postulacion.id]: { ...postulacion, ...actualizada } }));
      setExito(`Te diste de baja de ${postulacion.proyectoTitulo ?? "el proyecto"}.`);
      setConfirmando(null);
    } catch (e) {
      setErrorBaja({ id: postulacion.id, mensaje: mensajeDeError(e) });
    } finally {
      setOcupado(false);
    }
  };

  let contenido;
  if (error) {
    contenido = <ErrorConReintento mensaje={error} onReintentar={reintentar} />;
  } else if (!datos) {
    contenido = <Esqueleto etiqueta="Cargando tus postulaciones…" />;
  } else if (datos.length === 0) {
    contenido = (
      <p className="text-slate-700">
        Todavía no te postulaste a ningún perfil.{" "}
        <Link to="/proyectos" className="text-blue-700 underline underline-offset-2 hover:text-blue-900">
          Explorá los proyectos
        </Link>{" "}
        para encontrar uno que encaje con tus habilidades.
      </p>
    );
  } else {
    contenido = (
      <ul className="escalonado space-y-3">
        {datos.map((original) => {
          const postulacion = actualizadas[original.id] ?? original;
          return (
            <Postulacion
              key={postulacion.id}
              postulacion={postulacion}
              confirmando={confirmando === postulacion.id}
              ocupado={ocupado}
              error={errorBaja.id === postulacion.id ? errorBaja.mensaje : ""}
              onPedirBaja={() => pedirBaja(postulacion.id)}
              onConfirmarBaja={() => confirmarBaja(postulacion)}
              onCancelarBaja={() => setConfirmando(null)}
            />
          );
        })}
      </ul>
    );
  }

  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Mis postulaciones</h1>
        <p className="mt-1 text-sm text-slate-700">
          Acá ves el estado de cada postulación. Cuando un colectivo acepta la tuya, puede ver tus datos de contacto.
        </p>
      </div>
      <MensajeExito mensaje={exito} />
      {contenido}
    </section>
  );
}
