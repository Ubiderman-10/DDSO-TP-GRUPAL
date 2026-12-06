import { listarMensajesEnviados, listarMensajesRecibidos } from "../../api/mensajes";
import { useAuth } from "../../auth/AuthContext";
import { Roles } from "../../auth/roles";
import { ErrorConReintento } from "../../components/ErrorConReintento";
import { Esqueleto } from "../../components/Esqueleto";
import { useCarga } from "../../useCarga";
import { enumerar } from "../proyecto/formato";

// La fecha de un mensaje es un momento exacto (no una medianoche UTC): se muestra en la hora local
const fechaYHora = (fecha) => new Date(fecha).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" });

// Evidencia del envío: por qué medios externos salió la réplica
function Replica({ medios, esColectivo }) {
  const tipos = medios.map((m) => m.tipo);
  if (tipos.length === 0) {
    return <p className="text-xs text-slate-600">Solo por mensajería interna (sin medios de contacto cargados).</p>;
  }
  return (
    <p className="text-xs text-slate-600">
      {esColectivo ? "Replicado" : "También te lo enviamos"} por {enumerar(tipos)}.
    </p>
  );
}

function Mensaje({ mensaje, esColectivo }) {
  return (
    <li>
      <article className="tarjeta tarjeta-elevable space-y-2 p-5">
        <header className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-medium">
            {esColectivo ? `Para ${mensaje.personaColaboradoraNombre ?? "una persona colaboradora"}` : `De ${mensaje.colectivoNombre ?? "un colectivo"}`}
          </h2>
          <time dateTime={mensaje.fecha} className="text-sm text-slate-600">
            {fechaYHora(mensaje.fecha)}
          </time>
        </header>
        {mensaje.perfilNombre && (
          <p className="text-sm text-slate-700">
            Por el perfil {mensaje.perfilNombre}
            {/* Los mensajes guardados antes de registrar el proyecto no lo traen */}
            {mensaje.proyectoTitulo && ` del proyecto ${mensaje.proyectoTitulo}`}
          </p>
        )}
        <p className="whitespace-pre-wrap text-slate-800">{mensaje.contenido}</p>
        <Replica medios={mensaje.mediosExternosUtilizados ?? []} esColectivo={esColectivo} />
      </article>
    </li>
  );
}

// Persona colaboradora: mensajes recibidos. Colectivo: mensajes enviados
export function Mensajes() {
  const { usuario } = useAuth();
  const esColectivo = usuario.rol === Roles.COLECTIVO;
  const { datos: mensajes, error, reintentar } = useCarga(esColectivo ? listarMensajesEnviados : listarMensajesRecibidos, usuario.rol);

  let contenido;
  if (error) {
    contenido = <ErrorConReintento mensaje={error} onReintentar={reintentar} />;
  } else if (!mensajes) {
    contenido = <Esqueleto etiqueta="Cargando mensajes" bloques={2} />;
  } else if (mensajes.length === 0) {
    contenido = (
      <p className="text-slate-600">
        {esColectivo ? "Todavía no le escribiste a nadie. Podés contactar personas desde la búsqueda de colaboradoras de cada perfil." : "Todavía no recibiste mensajes."}
      </p>
    );
  } else {
    contenido = (
      <ul className="escalonado space-y-3">
        {mensajes.map((mensaje) => (
          <Mensaje key={mensaje.id} mensaje={mensaje} esColectivo={esColectivo} />
        ))}
      </ul>
    );
  }

  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-bold tracking-tight">{esColectivo ? "Mensajes enviados" : "Mensajes recibidos"}</h1>
      {contenido}
    </section>
  );
}
