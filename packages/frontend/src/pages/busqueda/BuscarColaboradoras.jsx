import { useId, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { buscarColaboradoras } from "../../api/busquedas";
import { mensajeDeError } from "../../api/cliente";
import { contactarColaboradoras } from "../../api/mensajes";
import { obtenerProyecto } from "../../api/proyectos";
import { Boton } from "../../components/Boton";
import { Campo } from "../../components/Campo";
import { Coincidencia } from "../../components/Coincidencia";
import { ErrorConReintento } from "../../components/ErrorConReintento";
import { Esqueleto } from "../../components/Esqueleto";
import { MensajeError } from "../../components/MensajeError";
import { MensajeExito } from "../../components/MensajeExito";
import { useCarga } from "../../useCarga";
import { enumerar } from "../proyecto/formato";

const MAXIMO_MENSAJE = 2000;

const nombreVisible = (persona) =>
  persona.nombreFantasia || `${persona.nombre ?? ""} ${persona.apellido ?? ""}`.trim() || "Persona sin nombre";

function Candidata({ persona, seleccionada, onCambiar }) {
  const idAviso = useId();
  const puedeContactar = persona.aceptaMensajeriaInterna !== false;
  const nombre = nombreVisible(persona);
  return (
    <li className="tarjeta tarjeta-elevable p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2 className="font-medium">{nombre}</h2>
          <Coincidencia coincidencia={persona.coincidencia} habilidadesFaltantes={persona.habilidadesFaltantes} quien="Le" />
        </div>
        <label className={`flex items-center gap-2 text-sm ${puedeContactar ? "" : "text-slate-500"}`}>
          <input
            type="checkbox"
            className="h-4 w-4"
            checked={seleccionada}
            disabled={!puedeContactar}
            aria-describedby={puedeContactar ? undefined : idAviso}
            onChange={onCambiar}
          />
          Seleccionar a {nombre}
        </label>
      </div>
      {persona.presentacion && <p className="mt-2 text-sm text-slate-700">{persona.presentacion}</p>}
      {persona.habilidades?.length > 0 && (
        <p className="mt-2 text-sm text-slate-600">Habilidades: {persona.habilidades.map((h) => h.titulo ?? h.codigo).join(", ")}</p>
      )}
      {!puedeContactar && (
        <p id={idAviso} className="mt-2 text-sm text-slate-700">
          No acepta mensajería interna, así que no se la puede contactar desde la plataforma.
        </p>
      )}
    </li>
  );
}

// Resultado del envío: a quiénes les llegó y a quiénes no (con el motivo)
function ResultadoDelEnvio({ resultado, nombres }) {
  const enviados = resultado.resultados.filter((r) => r.enviado).map((r) => nombres[r.personaColaboradoraId]);
  const fallidos = resultado.resultados.filter((r) => !r.enviado);
  return (
    <div className="space-y-2">
      {enviados.length > 0 && (
        <MensajeExito
          mensaje={`Enviamos el mensaje a ${enumerar(enviados)}. También se replicó por los medios de contacto que tenga cada persona.`}
        />
      )}
      {fallidos.map((r) => (
        <MensajeError key={r.personaColaboradoraId} mensaje={`No se pudo enviar a ${nombres[r.personaColaboradoraId]}: ${r.motivo}`} />
      ))}
    </div>
  );
}

// Para el colectivo dueño: personas que pueden aportar a un perfil, y contacto interno a una o varias
export function BuscarColaboradoras() {
  const { proyectoId, perfilId } = useParams();
  const { datos, error, reintentar } = useCarga(
    () => Promise.all([obtenerProyecto(proyectoId), buscarColaboradoras(proyectoId, perfilId)]),
    `${proyectoId}/${perfilId}`,
  );
  const [seleccion, setSeleccion] = useState([]);
  const [paso, setPaso] = useState("lista"); // lista | redactar | confirmar
  const [contenido, setContenido] = useState("");
  const [envio, setEnvio] = useState({ enviando: false, error: "", resultado: null });

  if (error) {
    return <ErrorConReintento mensaje={error} onReintentar={reintentar} />;
  }
  if (!datos) {
    return <Esqueleto etiqueta="Buscando colaboradoras" bloques={3} />;
  }

  const [proyecto, candidatas] = datos;
  const perfil = proyecto.perfiles.find((p) => p.id === perfilId);
  const nombres = Object.fromEntries(candidatas.map((c) => [c.id, nombreVisible(c)]));
  const seleccionadas = seleccion.map((id) => nombres[id]);

  const alternar = (id) => {
    setEnvio({ enviando: false, error: "", resultado: null });
    setSeleccion((actual) => (actual.includes(id) ? actual.filter((x) => x !== id) : [...actual, id]));
  };

  const enviar = async () => {
    setEnvio({ enviando: true, error: "", resultado: null });
    try {
      const resultado = await contactarColaboradoras({ personaColaboradoraIds: seleccion, perfilId, contenido: contenido.trim() });
      setEnvio({ enviando: false, error: "", resultado });
      setSeleccion([]);
      setContenido("");
      setPaso("lista");
    } catch (e) {
      // 422: no salió ningún mensaje, pero el backend igual informa el resultado de cada destinataria
      const resultado = e.response?.data?.resultados ? e.response.data : null;
      setEnvio({ enviando: false, error: resultado ? "" : mensajeDeError(e), resultado });
      if (resultado) setPaso("lista");
    }
  };

  return (
    <section className="space-y-4">
      <Link to={`/proyectos/${proyectoId}`} className="text-sm text-blue-700 underline underline-offset-2 hover:text-blue-900">
        Volver al proyecto
      </Link>
      <header className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Buscar colaboradoras</h1>
        <p className="text-slate-700">
          Perfil <strong>{perfil?.nombre ?? perfilId}</strong> de {proyecto.titulo}. Aparecen las personas que tienen alguna de las
          habilidades requeridas: primero las que las tienen todas.
        </p>
      </header>

      {envio.resultado && <ResultadoDelEnvio resultado={envio.resultado} nombres={nombres} />}

      {candidatas.length === 0 ? (
        <p className="text-slate-600">Por ahora no hay personas con las habilidades que pide este perfil.</p>
      ) : (
        <ul className="escalonado space-y-3">
          {candidatas.map((persona) => (
            <Candidata key={persona.id} persona={persona} seleccionada={seleccion.includes(persona.id)} onCambiar={() => alternar(persona.id)} />
          ))}
        </ul>
      )}

      {paso === "lista" && candidatas.length > 0 && (
        <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-slate-200 bg-slate-50 py-3">
          <Boton disabled={seleccion.length === 0} onClick={() => setPaso("redactar")}>
            Contactar ({seleccion.length})
          </Boton>
          <span className="text-sm text-slate-600">
            {seleccion.length === 0 ? "Elegí a quiénes querés escribirles." : `Seleccionaste a ${enumerar(seleccionadas)}.`}
          </span>
        </div>
      )}

      {paso === "redactar" && (
        <form
          aria-label="Escribir mensaje"
          className="space-y-3 tarjeta p-5"
          onSubmit={(e) => {
            e.preventDefault();
            setPaso("confirmar");
          }}
        >
          <p className="text-sm text-slate-700">Para: {enumerar(seleccionadas)}</p>
          <Campo
            etiqueta="Mensaje"
            como="textarea"
            rows={5}
            required
            maxLength={MAXIMO_MENSAJE}
            ayuda={`Contales por qué les escribís. Hasta ${MAXIMO_MENSAJE} caracteres.`}
            value={contenido}
            onChange={(e) => setContenido(e.target.value)}
          />
          <div className="flex gap-2">
            <Boton type="submit" disabled={!contenido.trim()}>
              Revisar y enviar
            </Boton>
            <Boton variante="secundario" onClick={() => setPaso("lista")}>
              Cancelar
            </Boton>
          </div>
        </form>
      )}

      {paso === "confirmar" && (
        <div role="alertdialog" aria-label="Confirmar envío" className="space-y-3 rounded-lg border border-orange-200 bg-orange-50 p-5">
          <p className="text-sm text-orange-900">
            Vas a enviar este mensaje a {enumerar(seleccionadas)}. Además de la mensajería interna, se replica por los medios de contacto
            que tenga cada persona (email, WhatsApp o SMS).
          </p>
          <blockquote className="whitespace-pre-wrap rounded-md border border-orange-200 bg-white p-3 text-sm text-slate-800">{contenido.trim()}</blockquote>
          <MensajeError mensaje={envio.error} />
          <div className="flex gap-2">
            <Boton onClick={enviar} disabled={envio.enviando}>
              {envio.enviando ? "Enviando…" : "Sí, enviar"}
            </Boton>
            <Boton variante="secundario" onClick={() => setPaso("redactar")} disabled={envio.enviando}>
              Volver a editar
            </Boton>
          </div>
        </div>
      )}
    </section>
  );
}
