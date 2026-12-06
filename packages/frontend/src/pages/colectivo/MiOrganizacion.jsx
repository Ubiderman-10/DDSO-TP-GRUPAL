import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { mensajeDeError } from "../../api/cliente";
import { actualizarMiColectivo, obtenerMiColectivo } from "../../api/colectivo";
import { PROVINCIAS, TIPOS_COLECTIVO } from "../../catalogos";
import { Boton } from "../../components/Boton";
import { Campo } from "../../components/Campo";
import { ErrorConReintento } from "../../components/ErrorConReintento";
import { Esqueleto } from "../../components/Esqueleto";
import { MensajeError } from "../../components/MensajeError";
import { MensajeExito } from "../../components/MensajeExito";

// El backend puede enviar objetos como TipoDeColectivo { nombre: "..." }, Pais { nombre: "..." }, etc.
const extraerTexto = (valor) => {
  if (!valor) return "";
  if (typeof valor === "string") return valor;
  if (typeof valor === "object" && valor.nombre) return valor.nombre;
  return "";
};

export function MiOrganizacion() {
  const [datos, setDatos] = useState(null);
  const [datosOriginales, setDatosOriginales] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState("");
  const [errorGuardar, setErrorGuardar] = useState("");
  const [exito, setExito] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let cancelado = false;
    setCargando(true);
    setErrorCarga("");
    obtenerMiColectivo()
      .then((colectivo) => {
        if (cancelado) return;
        const valores = {
          nombre: extraerTexto(colectivo.nombre),
          descripcion: extraerTexto(colectivo.descripcion),
          tipo: extraerTexto(colectivo.tipo),
          pais: extraerTexto(colectivo.pais),
          provincia: extraerTexto(colectivo.provincia),
          ciudad: extraerTexto(colectivo.ciudad),
        };
        setDatos(valores);
        setDatosOriginales(valores);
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
  }, [intento]);

  const cambiar = (campo) => (e) => {
    setDatos((prev) => ({ ...prev, [campo]: e.target.value }));
  };

  const restablecer = () => {
    if (datosOriginales) {
      setDatos({ ...datosOriginales });
      setErrorGuardar("");
      setExito("");
    }
  };

  const alEnviar = async (evento) => {
    evento.preventDefault();
    setErrorGuardar("");
    setExito("");
    setGuardando(true);

    try {
      const actualizado = await actualizarMiColectivo({
        nombre: datos.nombre.trim(),
        descripcion: datos.descripcion.trim(),
        tipo: datos.tipo,
        pais: datos.pais.trim() || undefined,
        provincia: datos.provincia.trim() || undefined,
        ciudad: datos.ciudad.trim() || undefined,
      });

      const nuevosValores = {
        nombre: extraerTexto(actualizado.nombre),
        descripcion: extraerTexto(actualizado.descripcion),
        tipo: extraerTexto(actualizado.tipo),
        pais: extraerTexto(actualizado.pais),
        provincia: extraerTexto(actualizado.provincia),
        ciudad: extraerTexto(actualizado.ciudad),
      };
      setDatos(nuevosValores);
      setDatosOriginales(nuevosValores);
      setExito("Datos de la organización actualizados correctamente.");
    } catch (err) {
      setErrorGuardar(mensajeDeError(err));
    } finally {
      setGuardando(false);
    }
  };

  if (cargando) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">Mi organización</h1>
        <Esqueleto etiqueta="Cargando datos de la organización" />
      </div>
    );
  }

  if (errorCarga) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">Mi organización</h1>
        <ErrorConReintento mensaje={errorCarga} onReintentar={() => setIntento((n) => n + 1)} />
      </div>
    );
  }

  const inicial = datos.nombre ? datos.nombre.charAt(0).toUpperCase() : "O";
  const hayCambios =
    datosOriginales &&
    (datos.nombre !== datosOriginales.nombre ||
      datos.descripcion !== datosOriginales.descripcion ||
      datos.tipo !== datosOriginales.tipo ||
      datos.pais !== datosOriginales.pais ||
      datos.provincia !== datosOriginales.provincia ||
      datos.ciudad !== datosOriginales.ciudad);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Cabecera institucional */}
      <header className="tarjeta p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-blue-700 to-blue-900 font-bold text-white text-xl shadow-inner">
              {inicial}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-3xl font-bold tracking-tight">
                  {datosOriginales?.nombre || "Mi organización"}
                </h1>
                {datos.tipo && (
                  <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-900">
                    {datos.tipo}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-sm text-slate-600">
                Perfil institucional del colectivo u organización
              </p>
            </div>
          </div>
          <Link
            to="/mis-proyectos"
            className="rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-sm font-medium text-blue-900 transition hover:border-blue-300 hover:bg-blue-50"
          >
            Ver mis proyectos →
          </Link>
        </div>
      </header>

      {exito && <MensajeExito mensaje={exito} />}
      {errorGuardar && <MensajeError mensaje={errorGuardar} />}

      <form onSubmit={alEnviar} className="space-y-6">
        {/* Sección 1: Datos principales */}
        <section className="tarjeta p-6 shadow-sm space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-lg font-semibold">Identidad institucional</h2>
            <p className="text-xs text-slate-600">
              Esta información se muestra públicamente en tus proyectos y búsquedas de colaboradoras.
            </p>
          </div>

          <div className="space-y-4">
            <Campo
              etiqueta="Nombre del colectivo"
              required
              value={datos.nombre}
              onChange={cambiar("nombre")}
              disabled={guardando}
              placeholder="Ej: Red Solidaria Sur"
            />

            <Campo
              etiqueta="Tipo de colectivo"
              como="select"
              required
              value={datos.tipo}
              onChange={cambiar("tipo")}
              disabled={guardando}
              ayuda="Define la figura u organización que convoca a las colaboradoras."
            >
              <option value="" disabled>
                Elegí una opción
              </option>
              {TIPOS_COLECTIVO.map((tipo) => (
                <option key={tipo} value={tipo}>
                  {tipo}
                </option>
              ))}
            </Campo>

            <Campo
              etiqueta="Descripción"
              como="textarea"
              rows={4}
              required
              value={datos.descripcion}
              onChange={cambiar("descripcion")}
              disabled={guardando}
              ayuda="Contá brevemente la misión y los objetivos comunitarios del colectivo."
              placeholder="Describí los propósitos y actividades del colectivo…"
            />
          </div>
        </section>

        {/* Sección 2: Ubicación */}
        <section className="tarjeta p-6 shadow-sm space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-lg font-semibold">Ubicación territorial</h2>
            <p className="text-xs text-slate-600">
              Permite que las personas colaboradoras de tu zona conozcan dónde opera el colectivo.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Campo
              etiqueta="País (opcional)"
              como="select"
              value={datos.pais}
              onChange={cambiar("pais")}
              disabled={guardando}
            >
              <option value="">Sin indicar</option>
              <option value="Argentina">Argentina</option>
            </Campo>

            <Campo
              etiqueta="Provincia (opcional)"
              como="select"
              value={datos.provincia}
              onChange={cambiar("provincia")}
              disabled={guardando}
            >
              <option value="">Sin indicar</option>
              {PROVINCIAS.map((provincia) => (
                <option key={provincia} value={provincia}>
                  {provincia}
                </option>
              ))}
            </Campo>

            <Campo
              etiqueta="Ciudad o barrio (opcional)"
              value={datos.ciudad}
              onChange={cambiar("ciudad")}
              disabled={guardando}
              placeholder="Ej: Caballito"
            />
          </div>
        </section>

        {/* Barra de acciones */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          {hayCambios && (
            <Boton
              type="button"
              variante="secundario"
              onClick={restablecer}
              disabled={guardando}
            >
              Descartar cambios
            </Boton>
          )}
          <Boton type="submit" disabled={guardando}>
            {guardando ? "Guardando cambios…" : "Guardar cambios"}
          </Boton>
        </div>
      </form>
    </div>
  );
}
