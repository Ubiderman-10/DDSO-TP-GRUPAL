import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { mensajeDeError } from "../../api/cliente";
import { actualizarHito, crearHito } from "../../api/hitos";
import { obtenerProyecto } from "../../api/proyectos";
import { Boton } from "../../components/Boton";
import { Campo } from "../../components/Campo";
import { ErrorConReintento } from "../../components/ErrorConReintento";
import { Esqueleto } from "../../components/Esqueleto";
import { MensajeError } from "../../components/MensajeError";
import { useCarga } from "../../useCarga";

const hoy = () => new Date().toISOString().slice(0, 10);

// Errores que se pueden detectar antes de molestar al backend (el backend igual valida)
function validar(d) {
  const errores = {};
  if (!d.descripcion.trim()) errores.descripcion = "Ingresá una descripción del logro.";
  if (!/^\d+$/.test(d.porcentajeConcrecion.trim()) || Number(d.porcentajeConcrecion) > 100) {
    errores.porcentajeConcrecion = "Ingresá un número entero entre 0 y 100.";
  }
  if (!d.fecha) errores.fecha = "Elegí la fecha del logro.";
  return errores;
}

// La fecha viaja como "AAAA-MM-DD" (medianoche UTC, igual que el resto de las fechas del backend)
const aCuerpo = (d) => ({
  descripcion: d.descripcion.trim(),
  porcentajeConcrecion: Number(d.porcentajeConcrecion),
  fecha: d.fecha,
});

function Formulario({ proyectoId, hitoId, inicial }) {
  const esEdicion = Boolean(hitoId);
  const navigate = useNavigate();
  const [datos, setDatos] = useState(inicial);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState("");
  const [guardando, setGuardando] = useState(false);

  const cambiar = (campo) => (e) => setDatos({ ...datos, [campo]: e.target.value });

  const enviar = async (e) => {
    e.preventDefault();
    const encontrados = validar(datos);
    setErrores(encontrados);
    setErrorGeneral("");
    if (Object.keys(encontrados).length > 0) return;

    setGuardando(true);
    try {
      const cuerpo = aCuerpo(datos);
      if (esEdicion) await actualizarHito(proyectoId, hitoId, cuerpo);
      else await crearHito(proyectoId, cuerpo);
      navigate(`/proyectos/${proyectoId}`);
    } catch (error) {
      // Reglas del backend (por ejemplo, un proyecto cerrado no admite cambios): se muestra su mensaje tal cual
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
        <Campo
          etiqueta="Descripción del logro"
          como="textarea"
          rows={3}
          value={datos.descripcion}
          onChange={cambiar("descripcion")}
          aria-invalid={Boolean(errores.descripcion)}
        />
        {errorDe("descripcion")}
      </div>
      <div>
        <Campo
          etiqueta="Porcentaje de concreción del proyecto"
          type="number"
          min="0"
          max="100"
          step="1"
          ayuda="Cuánto del proyecto está terminado con este logro. El avance que se muestra es el mayor de todos los logros."
          value={datos.porcentajeConcrecion}
          onChange={cambiar("porcentajeConcrecion")}
          aria-invalid={Boolean(errores.porcentajeConcrecion)}
        />
        {errorDe("porcentajeConcrecion")}
      </div>
      <div>
        <Campo etiqueta="Fecha" type="date" value={datos.fecha} onChange={cambiar("fecha")} aria-invalid={Boolean(errores.fecha)} />
        {errorDe("fecha")}
      </div>
      <MensajeError mensaje={errorGeneral} />
      <Boton type="submit" disabled={guardando}>
        {guardando ? "Guardando…" : esEdicion ? "Guardar cambios" : "Registrar logro"}
      </Boton>
    </form>
  );
}

// Pantalla del colectivo dueño: registrar o editar un hito (en pantalla, "logro") de su proyecto
export function FormularioHito() {
  const { proyectoId, hitoId } = useParams();
  const esEdicion = Boolean(hitoId);

  const { datos, error, reintentar } = useCarga(async () => {
    if (!esEdicion) return { hito: null, noEncontrado: false };
    const proyecto = await obtenerProyecto(proyectoId);
    const hito = proyecto.hitos.find((h) => String(h.id) === String(hitoId));
    return { hito, noEncontrado: !hito };
  }, `${proyectoId}/${hitoId ?? "nuevo"}`);

  let contenido;
  if (error) {
    contenido = <ErrorConReintento mensaje={error} onReintentar={reintentar} />;
  } else if (!datos) {
    contenido = <Esqueleto etiqueta="Cargando el formulario" bloques={2} />;
  } else if (datos.noEncontrado) {
    contenido = <MensajeError mensaje="No encontramos ese logro en el proyecto." />;
  } else {
    const { hito } = datos;
    contenido = (
      <Formulario
        proyectoId={proyectoId}
        hitoId={hitoId}
        inicial={
          hito
            ? {
                descripcion: hito.descripcion,
                porcentajeConcrecion: String(hito.porcentajeConcrecion),
                fecha: String(hito.fecha).slice(0, 10),
              }
            : { descripcion: "", porcentajeConcrecion: "", fecha: hoy() }
        }
      />
    );
  }

  return (
    <section className="space-y-4">
      <Link to={`/proyectos/${proyectoId}`} className="text-sm text-blue-700 underline underline-offset-2 hover:text-blue-900">
        Volver al proyecto
      </Link>
      <h1 className="text-3xl font-bold tracking-tight">{esEdicion ? "Editar logro" : "Registrar un logro"}</h1>
      {contenido}
    </section>
  );
}
