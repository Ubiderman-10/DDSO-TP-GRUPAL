import { ErrorConReintento } from "../components/ErrorConReintento";
import { Esqueleto } from "../components/Esqueleto";
import { useCarga } from "../useCarga";
import { obtenerEstadisticas } from "../api/estadisticas";

const numero = (valor) => new Intl.NumberFormat("es-AR").format(valor);

const ESTADOS_POSTULACION = [
  ["Pendiente", "Pendientes"],
  ["Aceptada", "Aceptadas"],
  ["Rechazada", "Rechazadas"],
  ["Baja", "Dadas de baja"],
];

function TarjetaResumen({ titulo, valor, detalle }) {
  return (
    <article className="tarjeta border-t-4 border-orange-500 p-5">
      <h2 className="text-sm font-semibold text-slate-600">{titulo}</h2>
      <p className="mt-2 text-3xl font-bold tracking-tight text-blue-900">{numero(valor)}</p>
      {detalle && <p className="mt-1 text-sm text-slate-600">{detalle}</p>}
    </article>
  );
}

export function Estadisticas() {
  const { datos, error, reintentar } = useCarga(obtenerEstadisticas);

  if (error) {
    return (
      <section className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Estadísticas</h1>
        <ErrorConReintento mensaje={error} onReintentar={reintentar} />
      </section>
    );
  }

  if (!datos) {
    return <Esqueleto etiqueta="Cargando estadísticas" bloques={3} />;
  }

  const fecha = new Date(datos.generadoEl);

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-orange-700">La plataforma en números</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-blue-950">Estadísticas</h1>
        <p className="mt-2 text-slate-600">Un resumen actualizado de proyectos, comunidad y postulaciones.</p>
      </header>

      <section aria-label="Resumen de la plataforma" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <TarjetaResumen
          titulo="Proyectos"
          valor={datos.proyectos.total}
          detalle={`${numero(datos.proyectos.publicados)} publicados · ${numero(datos.proyectos.cerrados)} ${
            datos.proyectos.cerrados === 1 ? "cerrado" : "cerrados"
          } · ${numero(datos.proyectos.recibiendoPostulaciones)} reciben postulaciones`}
        />
        <TarjetaResumen titulo="Colectivos" valor={datos.colectivos} />
        <TarjetaResumen titulo="Personas colaboradoras" valor={datos.personasColaboradoras} />
        <TarjetaResumen titulo="Perfiles buscados" valor={datos.perfiles} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="postulaciones-titulo" className="tarjeta p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="postulaciones-titulo" className="text-xl font-bold text-blue-950">Postulaciones</h2>
            <p className="text-sm text-slate-600">{numero(datos.postulaciones.total)} en total</p>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            {numero(datos.postulaciones.colaboracionesActivas)} colaboraciones activas · {numero(datos.postulaciones.anonimas)} anónimas
          </p>
          <dl className="mt-5 divide-y divide-slate-100">
            {ESTADOS_POSTULACION.map(([estado, etiqueta]) => (
              <div key={estado} className="flex items-center justify-between gap-4 py-3">
                <dt className="text-sm text-slate-700">{etiqueta}</dt>
                <dd className="font-semibold tabular-nums text-blue-900">
                  {numero(datos.postulaciones.porEstado[estado])}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="habilidades-titulo" className="tarjeta p-6">
          <h2 id="habilidades-titulo" className="text-xl font-bold text-blue-950">Habilidades más pedidas</h2>
          {datos.habilidadesMasPedidas.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">Todavía no hay habilidades requeridas en los perfiles.</p>
          ) : (
            <ol className="mt-4 space-y-4">
              {datos.habilidadesMasPedidas.map((habilidad) => (
                <li key={habilidad.codigo}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-medium text-slate-800">{habilidad.titulo}</span>
                    <span className="shrink-0 text-sm tabular-nums text-slate-600">
                      {numero(habilidad.perfiles)} {habilidad.perfiles === 1 ? "perfil" : "perfiles"}
                    </span>
                  </div>
                  <div aria-hidden="true" className="mt-2 h-2 overflow-hidden rounded-full bg-blue-100">
                    <div
                      className="h-full rounded-full bg-orange-500"
                      style={{
                        width: `${Math.max(
                          8,
                          (habilidad.perfiles / datos.habilidadesMasPedidas[0].perfiles) * 100,
                        )}%`,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <p className="text-right text-xs text-slate-500">
        Datos calculados el{" "}
        <time dateTime={datos.generadoEl}>
          {fecha.toLocaleString("es-AR", { dateStyle: "medium", timeStyle: "short" })}
        </time>
      </p>
    </div>
  );
}
