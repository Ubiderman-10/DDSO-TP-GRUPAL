import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { mensajeDeError } from "../../api/cliente";
import { listarHabilidades } from "../../api/miPerfil";
import { actualizarPerfil, crearPerfil } from "../../api/perfiles";
import { obtenerProyecto } from "../../api/proyectos";
import { MODALIDADES, UNIDADES_COMPROMISO } from "../../catalogos";
import { Boton } from "../../components/Boton";
import { Campo } from "../../components/Campo";
import { Esqueleto } from "../../components/Esqueleto";
import { ErrorConReintento } from "../../components/ErrorConReintento";
import { MensajeError } from "../../components/MensajeError";
import { useCarga } from "../../useCarga";
import { SelectorHabilidades } from "./SelectorHabilidades";

const VACIO = {
  nombre: "",
  descripcion: "",
  unidadCompromiso: "",
  cantidadHoras: "",
  modalidades: [],
  requeridas: [],
  opcionales: [],
  limite: "",
};

const esEnteroPositivo = (texto) => /^\d+$/.test(texto.trim()) && Number(texto) > 0;

// El backend manda las habilidades como objetos; se toman del catálogo para tener siempre el título
function desdePerfil(perfil, catalogo) {
  const deCatalogo = (h) => catalogo.find((c) => c.codigo === h.codigo) ?? h;
  return {
    nombre: perfil.nombre,
    descripcion: perfil.descripcion,
    unidadCompromiso: perfil.unidadCompromiso,
    cantidadHoras: String(perfil.cantidadHoras),
    modalidades: perfil.modalidadesColaboracion,
    requeridas: perfil.habilidadesRequeridas.map(deCatalogo),
    opcionales: perfil.habilidadesOpcionales.map(deCatalogo),
    limite: perfil.limiteColaboraciones == null ? "" : String(perfil.limiteColaboraciones),
  };
}

// Errores que se pueden detectar antes de molestar al backend (el backend igual valida)
function validar(d) {
  const errores = {};
  if (!d.nombre.trim()) errores.nombre = "Ingresá un nombre para el perfil.";
  if (!d.descripcion.trim()) errores.descripcion = "Ingresá una descripción.";
  if (!d.unidadCompromiso) errores.unidadCompromiso = "Elegí la unidad de compromiso.";
  if (!esEnteroPositivo(d.cantidadHoras)) errores.cantidadHoras = "Ingresá un número entero mayor a 0.";
  if (d.modalidades.length === 0) errores.modalidades = "Elegí al menos una modalidad.";
  if (d.requeridas.length === 0) errores.requeridas = "Elegí al menos una habilidad requerida.";
  if (d.limite.trim() && !esEnteroPositivo(d.limite)) {
    errores.limite = "Dejalo vacío para no poner límite, o ingresá un número entero mayor a 0.";
  }
  return errores;
}

// unidadCompromiso y modalidades viajan con su texto ("Horas totales"), que es lo que valida el dominio.
// Las habilidades viajan como lista de códigos. Límite vacío = sin límite (null)
const aCuerpo = (d) => ({
  nombre: d.nombre.trim(),
  descripcion: d.descripcion.trim(),
  unidadCompromiso: d.unidadCompromiso,
  cantidadHoras: Number(d.cantidadHoras),
  modalidadesColaboracion: d.modalidades,
  habilidadesRequeridas: d.requeridas.map((h) => h.codigo),
  habilidadesOpcionales: d.opcionales.map((h) => h.codigo),
  limiteColaboraciones: d.limite.trim() ? Number(d.limite) : null,
});

function Formulario({ proyectoId, perfilId, inicial, catalogo }) {
  const esEdicion = Boolean(perfilId);
  const navigate = useNavigate();
  const [datos, setDatos] = useState(inicial);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState("");
  const [guardando, setGuardando] = useState(false);

  const cambiar = (campo) => (e) => setDatos({ ...datos, [campo]: e.target.value });

  const alternarModalidad = (etiqueta) =>
    setDatos({
      ...datos,
      modalidades: datos.modalidades.includes(etiqueta)
        ? datos.modalidades.filter((m) => m !== etiqueta)
        : [...datos.modalidades, etiqueta],
    });

  const enviar = async (e) => {
    e.preventDefault();
    const encontrados = validar(datos);
    setErrores(encontrados);
    setErrorGeneral("");
    if (Object.keys(encontrados).length > 0) return;

    setGuardando(true);
    try {
      const cuerpo = aCuerpo(datos);
      if (esEdicion) await actualizarPerfil(proyectoId, perfilId, cuerpo);
      else await crearPerfil(proyectoId, cuerpo);
      navigate(`/proyectos/${proyectoId}`);
    } catch (error) {
      // Reglas del backend (proyecto cerrado, límite menor a las aceptadas, etc.): se muestra su mensaje tal cual
      setErrorGeneral(mensajeDeError(error));
      setGuardando(false);
    }
  };

  const errorDe = (campo) =>
    errores[campo] && (
      <p role="alert" className="mt-1 text-xs text-red-700">
        {errores[campo]}
      </p>
    );

  return (
    <form onSubmit={enviar} noValidate className="max-w-xl space-y-4">
      <div>
        <Campo etiqueta="Nombre del perfil" value={datos.nombre} onChange={cambiar("nombre")} aria-invalid={Boolean(errores.nombre)} />
        {errorDe("nombre")}
      </div>
      <div>
        <Campo
          etiqueta="Descripción"
          como="textarea"
          rows={4}
          value={datos.descripcion}
          onChange={cambiar("descripcion")}
          aria-invalid={Boolean(errores.descripcion)}
        />
        {errorDe("descripcion")}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Campo
            etiqueta="Unidad de compromiso"
            como="select"
            value={datos.unidadCompromiso}
            onChange={cambiar("unidadCompromiso")}
            aria-invalid={Boolean(errores.unidadCompromiso)}
          >
            <option value="">Elegí una unidad</option>
            {UNIDADES_COMPROMISO.map(({ valor, etiqueta }) => (
              <option key={valor} value={etiqueta}>
                {etiqueta}
              </option>
            ))}
          </Campo>
          {errorDe("unidadCompromiso")}
        </div>
        <div>
          <Campo
            etiqueta="Cantidad de horas"
            type="number"
            min="1"
            step="1"
            value={datos.cantidadHoras}
            onChange={cambiar("cantidadHoras")}
            aria-invalid={Boolean(errores.cantidadHoras)}
          />
          {errorDe("cantidadHoras")}
        </div>
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-medium text-slate-800">Modalidades de colaboración</legend>
        <div className="space-y-1">
          {MODALIDADES.map(({ valor, etiqueta }) => (
            <label key={valor} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={datos.modalidades.includes(etiqueta)}
                onChange={() => alternarModalidad(etiqueta)}
              />
              {etiqueta}
            </label>
          ))}
        </div>
        {errorDe("modalidades")}
      </fieldset>
      <div>
        <SelectorHabilidades
          titulo="Habilidades requeridas"
          ayuda="Hace falta al menos una. Quien postule tiene que tener alguna de estas."
          seleccionadas={datos.requeridas}
          catalogo={catalogo}
          excluidas={datos.opcionales}
          onChange={(requeridas) => setDatos({ ...datos, requeridas })}
        />
        {errorDe("requeridas")}
      </div>
      <SelectorHabilidades
        titulo="Habilidades opcionales"
        ayuda="Suman afinidad al ordenar los resultados, pero no se exigen."
        seleccionadas={datos.opcionales}
        catalogo={catalogo}
        excluidas={datos.requeridas}
        onChange={(opcionales) => setDatos({ ...datos, opcionales })}
      />
      <div>
        <Campo
          etiqueta="Límite de colaboraciones (opcional)"
          type="number"
          min="1"
          step="1"
          ayuda="Si lo dejás vacío, el perfil no tiene límite de cupos."
          value={datos.limite}
          onChange={cambiar("limite")}
          aria-invalid={Boolean(errores.limite)}
        />
        {errorDe("limite")}
      </div>
      <MensajeError mensaje={errorGeneral} />
      <Boton type="submit" disabled={guardando}>
        {guardando ? "Guardando…" : esEdicion ? "Guardar cambios" : "Crear perfil"}
      </Boton>
    </form>
  );
}

// Pantalla del colectivo dueño: crear o editar un perfil de su proyecto. El backend valida la titularidad
export function FormularioPerfil() {
  const { proyectoId, perfilId } = useParams();
  const esEdicion = Boolean(perfilId);

  const { datos, error, reintentar } = useCarga(async () => {
    const [catalogo, proyecto] = await Promise.all([listarHabilidades(), esEdicion ? obtenerProyecto(proyectoId) : null]);
    const perfil = esEdicion ? proyecto.perfiles.find((p) => String(p.id) === String(perfilId)) : null;
    return { catalogo, perfil, noEncontrado: esEdicion && !perfil };
  }, `${proyectoId}/${perfilId ?? "nuevo"}`);

  let contenido;
  if (error) {
    contenido = <ErrorConReintento mensaje={error} onReintentar={reintentar} />;
  } else if (!datos) {
    contenido = <Esqueleto etiqueta="Cargando el formulario" bloques={3} />;
  } else if (datos.noEncontrado) {
    contenido = <MensajeError mensaje="No encontramos ese perfil en el proyecto." />;
  } else {
    contenido = (
      <Formulario
        proyectoId={proyectoId}
        perfilId={perfilId}
        catalogo={datos.catalogo}
        inicial={datos.perfil ? desdePerfil(datos.perfil, datos.catalogo) : VACIO}
      />
    );
  }

  return (
    <section className="space-y-4">
      <Link to={`/proyectos/${proyectoId}`} className="text-sm text-blue-700 underline underline-offset-2 hover:text-blue-900">
        Volver al proyecto
      </Link>
      <h1 className="text-3xl font-bold tracking-tight">{esEdicion ? "Editar perfil" : "Nuevo perfil"}</h1>
      {contenido}
    </section>
  );
}
