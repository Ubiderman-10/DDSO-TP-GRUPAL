import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { mensajeDeError } from "../../api/cliente";
import { actualizarProyecto, crearProyecto, obtenerProyecto } from "../../api/proyectos";
import { Boton } from "../../components/Boton";
import { Campo } from "../../components/Campo";
import { Esqueleto } from "../../components/Esqueleto";
import { MensajeError } from "../../components/MensajeError";

const VACIO = {
  titulo: "",
  descripcion: "",
  enlaceSistemaEnFuncionamiento: "",
  enlaceCodigoFuente: "",
  busquedaAbierta: false,
  busquedaAbiertaHasta: "",
  fechaCierreProgramada: "",
  cerrado: false,
};

const hoy = () => new Date().toISOString().slice(0, 10);

function desdeProyecto(p) {
  return {
    titulo: p.titulo,
    descripcion: p.descripcion,
    enlaceSistemaEnFuncionamiento: p.enlaceSistemaEnFuncionamiento ?? "",
    enlaceCodigoFuente: p.enlaceCodigoFuente ?? "",
    busquedaAbierta: Boolean(p.busquedaAbierta),
    busquedaAbiertaHasta: p.busquedaAbiertaHasta ? p.busquedaAbiertaHasta.slice(0, 10) : "",
    fechaCierreProgramada: p.fechaCierreProgramada ? p.fechaCierreProgramada.slice(0, 10) : "",
    // Un proyecto cerrado no admite programar el cierre: el campo no se muestra
    cerrado: p.estado === "Cerrado",
  };
}

// Errores que se pueden detectar antes de molestar al backend (el backend igual valida)
function validar(datos, original) {
  const errores = {};
  if (!datos.titulo.trim()) errores.titulo = "Ingresá un título.";
  if (!datos.descripcion.trim()) errores.descripcion = "Ingresá una descripción.";
  for (const campo of ["enlaceSistemaEnFuncionamiento", "enlaceCodigoFuente"]) {
    const valor = datos[campo].trim();
    if (valor && !/^https?:\/\/\S+$/i.test(valor)) errores[campo] = "Tiene que ser una URL que empiece con http:// o https://.";
  }
  // Sólo se valida si la fecha se tocó: un proyecto con la búsqueda vencida se puede seguir editando
  const fechaCambio = datos.busquedaAbiertaHasta !== original.busquedaAbiertaHasta;
  if (datos.busquedaAbierta && fechaCambio && datos.busquedaAbiertaHasta && datos.busquedaAbiertaHasta < hoy()) {
    errores.busquedaAbiertaHasta = "La fecha límite no puede ser anterior a hoy.";
  }
  const cierreCambio = datos.fechaCierreProgramada !== original.fechaCierreProgramada;
  if (cierreCambio && datos.fechaCierreProgramada && datos.fechaCierreProgramada < hoy()) {
    errores.fechaCierreProgramada = "La fecha de cierre no puede ser anterior a hoy.";
  }
  return errores;
}

// Sólo viaja lo que cambió respecto de `original`. Un enlace que se vació viaja como null (borra el enlace);
// la fecha límite sólo se manda si se tocó y null significa "sin fecha límite"
function aCuerpo(datos, original) {
  const cuerpo = {
    titulo: datos.titulo.trim(),
    descripcion: datos.descripcion.trim(),
    busquedaAbierta: datos.busquedaAbierta,
  };
  for (const campo of ["enlaceSistemaEnFuncionamiento", "enlaceCodigoFuente"]) {
    const valor = datos[campo].trim();
    if (valor && valor !== original[campo]) cuerpo[campo] = valor;
    else if (!valor && original[campo]) cuerpo[campo] = null;
  }
  if (datos.busquedaAbierta && datos.busquedaAbiertaHasta !== original.busquedaAbiertaHasta) {
    cuerpo.busquedaAbiertaHasta = datos.busquedaAbiertaHasta ? `${datos.busquedaAbiertaHasta}T23:59:59.000Z` : null;
  }
  // El cierre automático sólo viaja si se tocó; vaciarlo lo manda como null y borra el cierre programado.
  // Se cierra al final del día elegido (el día elegido todavía cuenta)
  if (datos.fechaCierreProgramada !== original.fechaCierreProgramada) {
    cuerpo.fechaCierreProgramada = datos.fechaCierreProgramada ? `${datos.fechaCierreProgramada}T23:59:59.000Z` : null;
  }
  return cuerpo;
}

export function FormularioProyecto() {
  const { proyectoId } = useParams();
  const esEdicion = Boolean(proyectoId);
  const navigate = useNavigate();
  const [datos, setDatos] = useState(esEdicion ? null : VACIO);
  const [original, setOriginal] = useState(VACIO);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!esEdicion) return undefined;
    let cancelado = false;
    obtenerProyecto(proyectoId)
      .then((p) => {
        if (cancelado) return;
        setOriginal(desdeProyecto(p));
        setDatos(desdeProyecto(p));
      })
      .catch((e) => {
        if (!cancelado) setErrorGeneral(mensajeDeError(e));
      });
    return () => {
      cancelado = true;
    };
  }, [proyectoId, esEdicion]);

  const cambiar = (campo) => (e) =>
    setDatos({ ...datos, [campo]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  const enviar = async (e) => {
    e.preventDefault();
    const encontrados = validar(datos, original);
    setErrores(encontrados);
    setErrorGeneral("");
    if (Object.keys(encontrados).length > 0) return;

    setGuardando(true);
    try {
      const cuerpo = aCuerpo(datos, original);
      const guardado = esEdicion ? await actualizarProyecto(proyectoId, cuerpo) : await crearProyecto(cuerpo);
      navigate(`/proyectos/${guardado.id}`);
    } catch (error) {
      setErrorGeneral(mensajeDeError(error));
      setGuardando(false);
    }
  };

  if (!datos) {
    return errorGeneral ? <MensajeError mensaje={errorGeneral} /> : <Esqueleto etiqueta="Cargando el proyecto" bloques={2} />;
  }

  const errorDe = (campo) =>
    errores[campo] && (
      <p role="alert" className="mt-1 text-xs text-red-700">
        {errores[campo]}
      </p>
    );

  return (
    <section className="space-y-4">
      <Link to="/mis-proyectos" className="text-sm text-blue-700 underline underline-offset-2 hover:text-blue-900">
        Volver a mis proyectos
      </Link>
      <h1 className="text-3xl font-bold tracking-tight">{esEdicion ? "Editar proyecto" : "Nuevo proyecto"}</h1>
      <form onSubmit={enviar} noValidate className="max-w-xl space-y-4">
        <div>
          <Campo etiqueta="Título" value={datos.titulo} onChange={cambiar("titulo")} aria-invalid={Boolean(errores.titulo)} />
          {errorDe("titulo")}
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
        <div>
          <Campo
            etiqueta="Enlace al sistema en funcionamiento (opcional)"
            type="url"
            value={datos.enlaceSistemaEnFuncionamiento}
            onChange={cambiar("enlaceSistemaEnFuncionamiento")}
            aria-invalid={Boolean(errores.enlaceSistemaEnFuncionamiento)}
          />
          {errorDe("enlaceSistemaEnFuncionamiento")}
        </div>
        <div>
          <Campo
            etiqueta="Enlace al repositorio público (opcional)"
            type="url"
            value={datos.enlaceCodigoFuente}
            onChange={cambiar("enlaceCodigoFuente")}
            aria-invalid={Boolean(errores.enlaceCodigoFuente)}
          />
          {errorDe("enlaceCodigoFuente")}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-5 w-5" checked={datos.busquedaAbierta} onChange={cambiar("busquedaAbierta")} />
          Buscar colaboraciones (abre la búsqueda del proyecto)
        </label>
        {datos.busquedaAbierta && (
          <div>
            <Campo
              etiqueta="Fecha límite de la búsqueda (opcional)"
              type="date"
              min={hoy()}
              ayuda="Sin fecha, la búsqueda queda abierta hasta que cierres el proyecto."
              value={datos.busquedaAbiertaHasta}
              onChange={cambiar("busquedaAbiertaHasta")}
              aria-invalid={Boolean(errores.busquedaAbiertaHasta)}
            />
            {errorDe("busquedaAbiertaHasta")}
          </div>
        )}
        {!original.cerrado && (
          <div>
            <Campo
              etiqueta="Fecha de cierre automático (opcional)"
              type="date"
              min={hoy()}
              ayuda="Al terminar ese día el proyecto se cierra solo: se rechazan las postulaciones pendientes y ya no se aceptan nuevas. Es lo mismo que cerrarlo a mano."
              value={datos.fechaCierreProgramada}
              onChange={cambiar("fechaCierreProgramada")}
              aria-invalid={Boolean(errores.fechaCierreProgramada)}
            />
            {errorDe("fechaCierreProgramada")}
          </div>
        )}
        <MensajeError mensaje={errorGeneral} />
        <Boton type="submit" disabled={guardando}>
          {guardando ? "Guardando…" : esEdicion ? "Guardar cambios" : "Crear proyecto"}
        </Boton>
      </form>
    </section>
  );
}