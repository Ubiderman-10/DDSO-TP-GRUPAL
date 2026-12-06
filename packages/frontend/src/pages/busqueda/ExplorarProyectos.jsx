import { useState } from "react";
import { Link } from "react-router-dom";
import { mensajeDeError } from "../../api/cliente";
import { buscarProyectosParaMi, listarProyectos } from "../../api/busquedas";
import { listarHabilidades, obtenerMiPerfil } from "../../api/miPerfil";
import { useAuth } from "../../auth/AuthContext";
import { Roles } from "../../auth/roles";
import { MODALIDADES, UNIDADES_COMPROMISO } from "../../catalogos";
import { Boton } from "../../components/Boton";
import { Campo } from "../../components/Campo";
import { MensajeError } from "../../components/MensajeError";
import { Coincidencia } from "../../components/Coincidencia";
import { ErrorConReintento } from "../../components/ErrorConReintento";
import { Esqueleto } from "../../components/Esqueleto";
import { useCarga } from "../../useCarga";
import { cuposDe, etiquetaCompromiso, formatearFecha } from "../proyecto/formato";

const SIN_FILTROS = { texto: "", habilidades: [], unidadCompromiso: "", modalidad: "", orden: "recientes" };
const ORDENES = [
  { valor: "recientes", etiqueta: "Fecha de alta del proyecto: más recientes primero" },
  { valor: "antiguos", etiqueta: "Fecha de alta del proyecto: más antiguos primero" },
];
const CLASE_ENLACE = "inline-block rounded-lg border border-blue-200 bg-white px-4 py-2 text-sm font-medium text-blue-900 transition hover:border-blue-300 hover:bg-blue-50";

const plazo = (busquedaAbiertaHasta) =>
  busquedaAbiertaHasta
    ? `Recibe postulaciones hasta el ${formatearFecha(busquedaAbiertaHasta)}`
    : "Recibe postulaciones sin fecha límite";

function PerfilEncontrado({ perfil }) {
  const cupos = cuposDe(perfil);
  return (
    <li className="rounded-md border border-slate-200 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-medium">{perfil.nombre}</h3>
        <span className={`text-sm ${cupos.completo ? "text-red-700" : "text-slate-700"}`}>
          {cupos.completo ? "Sin cupos disponibles" : cupos.texto}
        </span>
      </div>
      <div className="mt-2">
        <Coincidencia coincidencia={perfil.coincidencia} habilidadesFaltantes={perfil.habilidadesFaltantes} />
      </div>
      <p className="mt-2 text-sm text-slate-700">
        {etiquetaCompromiso(perfil)} · {perfil.modalidadesColaboracion.join(" / ")}
      </p>
    </li>
  );
}

function ProyectoEncontrado({ proyecto }) {
  return (
    <li>
      <article className="tarjeta tarjeta-elevable p-5">
        <h2 className="text-lg font-semibold">{proyecto.titulo}</h2>
        <p className="text-sm text-slate-600">
          {proyecto.colectivoNombre} · {plazo(proyecto.busquedaAbiertaHasta)}
        </p>
        <p className="mt-2 text-slate-800">{proyecto.descripcion}</p>
        <h3 className="mt-4 text-sm font-medium text-slate-800">Perfiles en los que podés colaborar</h3>
        <ul className="mt-2 space-y-2">
          {proyecto.perfilesCompatibles.map((perfil) => (
            <PerfilEncontrado key={perfil.id} perfil={perfil} />
          ))}
        </ul>
        <div className="mt-4">
          <Link to={`/proyectos/${proyecto.id}`} aria-label={`Ver proyecto ${proyecto.titulo}`} className={CLASE_ENLACE}>
            Ver proyecto
          </Link>
        </div>
      </article>
    </li>
  );
}

// Varias habilidades a la vez: el proyecto aparece si algún perfil pide al menos una. "Usar mis habilidades" marca las del perfil de la persona
function FiltroHabilidades({ habilidades, elegidas, onCambio }) {
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  const alternar = (codigo) =>
    onCambio(elegidas.includes(codigo) ? elegidas.filter((c) => c !== codigo) : [...elegidas, codigo]);

  const usarLasMias = async () => {
    setError("");
    setCargando(true);
    try {
      const perfil = await obtenerMiPerfil();
      onCambio((perfil.habilidades ?? []).map((h) => h.codigo));
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  };

  return (
    <fieldset className="sm:col-span-2">
      <legend className="mb-1 block text-sm font-medium text-slate-800">Habilidades</legend>
      <p className="mb-2 text-xs text-slate-600">
        Se muestran los perfiles que piden al menos una de las habilidades marcadas. Sin ninguna marcada, se muestran todos.
      </p>
      <div className="max-h-48 overflow-y-auto rounded-md border border-slate-300 bg-white p-2">
        {(habilidades ?? []).length === 0 && <p className="text-sm text-slate-600">Cargando habilidades…</p>}
        {(habilidades ?? []).map((h) => (
          <label key={h.codigo} className="flex items-center gap-2 py-1 text-sm">
            <input type="checkbox" className="h-5 w-5" checked={elegidas.includes(h.codigo)} onChange={() => alternar(h.codigo)} />
            {h.titulo}
          </label>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Boton variante="secundario" onClick={usarLasMias} disabled={cargando}>
          {cargando ? "Cargando…" : "Usar mis habilidades"}
        </Boton>
        {elegidas.length > 0 && (
          <Boton variante="secundario" onClick={() => onCambio([])}>
            Quitar habilidades
          </Boton>
        )}
      </div>
      <MensajeError mensaje={error} />
    </fieldset>
  );
}

function Filtros({ filtros, setFiltros, habilidades, onBuscar, onLimpiar }) {
  const cambiar = (campo) => (e) => setFiltros({ ...filtros, [campo]: e.target.value });
  return (
    <form
      role="search"
      aria-label="Filtrar proyectos"
      className="grid gap-3 tarjeta p-5 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        onBuscar();
      }}
    >
      <Campo etiqueta="Texto" ayuda="Busca en el título y la descripción." value={filtros.texto} onChange={cambiar("texto")} maxLength={100} />
      <FiltroHabilidades
        habilidades={habilidades}
        elegidas={filtros.habilidades}
        onCambio={(elegidas) => setFiltros({ ...filtros, habilidades: elegidas })}
      />
      <Campo etiqueta="Unidad de compromiso" como="select" value={filtros.unidadCompromiso} onChange={cambiar("unidadCompromiso")}>
        <option value="">Todas</option>
        {UNIDADES_COMPROMISO.map(({ valor, etiqueta }) => (
          <option key={valor} value={valor}>
            {etiqueta}
          </option>
        ))}
      </Campo>
      <Campo etiqueta="Modalidad" como="select" value={filtros.modalidad} onChange={cambiar("modalidad")}>
        <option value="">Todas</option>
        {MODALIDADES.map(({ valor, etiqueta }) => (
          <option key={valor} value={valor}>
            {etiqueta}
          </option>
        ))}
      </Campo>
      <Campo etiqueta="Ordenar por" como="select" value={filtros.orden} onChange={cambiar("orden")}>
        {ORDENES.map(({ valor, etiqueta }) => (
          <option key={valor} value={valor}>
            {etiqueta}
          </option>
        ))}
      </Campo>
      <div className="flex gap-2 sm:col-span-2">
        <Boton type="submit">Buscar</Boton>
        <Boton variante="secundario" onClick={onLimpiar}>
          Limpiar filtros
        </Boton>
      </div>
    </form>
  );
}

let filtrosColaboradorGuardados = null;
let aplicadosColaboradorGuardados = null;
let busquedaTodosGuardada = null;
let textoTodosGuardado = null;

export function limpiarFiltrosGuardados() {
  filtrosColaboradorGuardados = null;
  aplicadosColaboradorGuardados = null;
  busquedaTodosGuardada = null;
  textoTodosGuardado = null;
}

// Para la persona colaboradora: solo proyectos con perfiles de los que tiene alguna habilidad requerida
function ProyectosParaMi() {
  const [filtros, setFiltrosState] = useState(() => filtrosColaboradorGuardados || SIN_FILTROS);
  const [aplicados, setAplicadosState] = useState(() => aplicadosColaboradorGuardados || SIN_FILTROS);
  const habilidades = useCarga(listarHabilidades);
  const { datos: proyectos, error, reintentar } = useCarga(() => buscarProyectosParaMi(aplicados), JSON.stringify(aplicados));

  const setFiltros = (nuevos) => {
    filtrosColaboradorGuardados = nuevos;
    setFiltrosState(nuevos);
  };

  const aplicarFiltros = (nuevos) => {
    filtrosColaboradorGuardados = nuevos;
    aplicadosColaboradorGuardados = nuevos;
    setAplicadosState(nuevos);
  };

  const limpiarFiltros = () => {
    filtrosColaboradorGuardados = null;
    aplicadosColaboradorGuardados = null;
    setFiltrosState(SIN_FILTROS);
    setAplicadosState(SIN_FILTROS);
  };

  let resultados;
  if (error) {
    resultados = <ErrorConReintento mensaje={error} onReintentar={reintentar} />;
  } else if (!proyectos) {
    resultados = <Esqueleto etiqueta="Buscando proyectos" bloques={2} />;
  } else if (proyectos.length === 0) {
    resultados = (
      <p className="text-slate-600">
        No encontramos proyectos que encajen con tus habilidades y los filtros elegidos. Probá quitando filtros o sumando
        habilidades en <Link to="/mi-perfil" className="text-blue-700 underline underline-offset-2 hover:text-blue-900">tu perfil</Link>.
      </p>
    );
  } else {
    resultados = (
      <ul className="escalonado space-y-4">
        {proyectos.map((proyecto) => (
          <ProyectoEncontrado key={proyecto.id} proyecto={proyecto} />
        ))}
      </ul>
    );
  }

  return (
    <>
      <p className="text-slate-700">
        Proyectos que buscan colaboraciones y piden alguna de tus habilidades. Por defecto, los más recientes primero.
      </p>
      <Filtros
        filtros={filtros}
        setFiltros={setFiltros}
        habilidades={habilidades.datos}
        onBuscar={() => aplicarFiltros({ ...filtros })}
        onLimpiar={limpiarFiltros}
      />
      <p aria-live="polite" className="text-sm text-slate-600">
        {proyectos && !error ? `${proyectos.length} ${proyectos.length === 1 ? "proyecto encontrado" : "proyectos encontrados"}` : ""}
      </p>
      {resultados}
    </>
  );
}

// Para quien no es persona colaboradora (visitantes y colectivos): todos los proyectos, con búsqueda por texto
function TodosLosProyectos({ conSesion }) {
  const [texto, setTextoState] = useState(() => (textoTodosGuardado !== null ? textoTodosGuardado : ""));
  const [busqueda, setBusquedaState] = useState(() => busquedaTodosGuardada || { texto: "", page: 1 });
  const { datos: pagina, error, reintentar } = useCarga(() => listarProyectos(busqueda), JSON.stringify(busqueda));

  const setTexto = (valor) => {
    textoTodosGuardado = valor;
    setTextoState(valor);
  };

  const setBusqueda = (nueva) => {
    busquedaTodosGuardada = nueva;
    textoTodosGuardado = nueva.texto;
    setBusquedaState(nueva);
  };

  let resultados;
  if (error) {
    resultados = <ErrorConReintento mensaje={error} onReintentar={reintentar} />;
  } else if (!pagina) {
    resultados = <Esqueleto etiqueta="Cargando proyectos" bloques={2} />;
  } else if (pagina.items.length === 0) {
    resultados = <p className="text-slate-600">No hay proyectos que coincidan con la búsqueda.</p>;
  } else {
    resultados = (
      <>
        <ul className="escalonado space-y-3">
          {pagina.items.map((proyecto) => (
            <li key={proyecto.id}>
              <article className="tarjeta tarjeta-elevable p-5">
                <h2 className="text-lg font-semibold">{proyecto.titulo}</h2>
                <p className="text-sm text-slate-600">
                  {proyecto.colectivoNombre} · {proyecto.estado} ·{" "}
                  {proyecto.aceptaPostulaciones ? plazo(proyecto.busquedaAbiertaHasta) : "No recibe postulaciones"}
                </p>
                <p className="mt-2 text-slate-800">{proyecto.descripcion}</p>
                <div className="mt-3">
                  <Link to={`/proyectos/${proyecto.id}`} aria-label={`Ver proyecto ${proyecto.titulo}`} className={CLASE_ENLACE}>
                    Ver proyecto
                  </Link>
                </div>
              </article>
            </li>
          ))}
        </ul>
        {pagina.totalPages > 1 && (
          <nav aria-label="Páginas" className="flex items-center gap-3">
            <Boton variante="secundario" disabled={busqueda.page <= 1} onClick={() => setBusqueda({ ...busqueda, page: busqueda.page - 1 })}>
              Anterior
            </Boton>
            <span className="text-sm text-slate-700">
              Página {pagina.page} de {pagina.totalPages}
            </span>
            <Boton
              variante="secundario"
              disabled={busqueda.page >= pagina.totalPages}
              onClick={() => setBusqueda({ ...busqueda, page: busqueda.page + 1 })}
            >
              Siguiente
            </Boton>
          </nav>
        )}
      </>
    );
  }

  return (
    <>
      {!conSesion && (
        <p className="rounded-xl border border-blue-100 bg-white px-4 py-3 text-sm text-slate-700">
          <Link to="/login" className="text-blue-700 underline underline-offset-2 hover:text-blue-900">Iniciá sesión</Link> como persona colaboradora para ver los proyectos que
          encajan con tus habilidades.
        </p>
      )}
      <form
        role="search"
        aria-label="Buscar proyectos"
        className="flex items-start gap-2 tarjeta p-5"
        onSubmit={(e) => {
          e.preventDefault();
          setBusqueda({ texto: texto.trim(), page: 1 });
        }}
      >
        <div className="min-w-0 flex-1">
          <Campo etiqueta="Texto" ayuda="Busca en el título y la descripción." value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={100} />
        </div>
        {/* mt-6 = la altura de la etiqueta (1.25rem + 0.25rem de margen): el botón queda a la altura del campo y no del texto de ayuda */}
        <Boton type="submit" className="mt-6">
          Buscar
        </Boton>
      </form>
      {resultados}
    </>
  );
}

export function ExplorarProyectos() {
  const { usuario, cargando } = useAuth();
  let contenido;
  // Hasta saber quién es no se elige qué búsqueda mostrar: si no, se pediría el listado general de más
  if (cargando) {
    contenido = <Esqueleto etiqueta="Cargando proyectos" bloques={2} />;
  } else if (usuario?.rol === Roles.PERSONA_COLABORADORA) {
    contenido = <ProyectosParaMi />;
  } else {
    contenido = <TodosLosProyectos conSesion={Boolean(usuario)} />;
  }
  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-bold tracking-tight">Explorar proyectos</h1>
      {contenido}
    </section>
  );
}