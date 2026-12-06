import { useState } from "react";
import { agregarMiHabilidad, quitarMiHabilidad } from "../../api/miPerfil";
import { Boton } from "../../components/Boton";
import { Campo } from "../../components/Campo";
import { MensajeError } from "../../components/MensajeError";
import { MensajeExito } from "../../components/MensajeExito";
import { Seccion } from "./Seccion";
import { useGuardado } from "./useGuardado";

export function SeccionHabilidades({ habilidades, catalogo, onActualizado }) {
  const [seleccionada, setSeleccionada] = useState("");
  const { guardando, error, exito, guardar } = useGuardado();

  const disponibles = catalogo.filter((h) => !habilidades.some((propia) => propia.codigo === h.codigo));

  const aplicar = async (accion, mensaje) => {
    const actualizado = await guardar(accion, mensaje);
    if (actualizado) {
      onActualizado(actualizado);
    }
    return actualizado;
  };

  const agregar = async (evento) => {
    evento.preventDefault();
    const { titulo } = catalogo.find((h) => h.codigo === seleccionada);
    if (await aplicar(() => agregarMiHabilidad(seleccionada), `Agregaste ${titulo}.`)) {
      setSeleccionada("");
    }
  };

  return (
    <Seccion titulo="Habilidades">
      {habilidades.length === 0 ? (
        <p className="text-sm text-slate-600">
          Todavía no cargaste habilidades. Sumá las que tengas para encontrar proyectos y poder postularte.
        </p>
      ) : (
        <ul className="divide-y divide-slate-200">
          {habilidades.map(({ codigo, titulo, descripcion }) => (
            <li key={codigo} className="flex items-center justify-between gap-3 py-2">
              <div>
                <p className="text-sm font-medium">{titulo}</p>
                {descripcion && <p className="text-xs text-slate-600">{descripcion}</p>}
              </div>
              <Boton
                variante="secundario"
                disabled={guardando}
                aria-label={`Quitar ${titulo}`}
                onClick={() => aplicar(() => quitarMiHabilidad(codigo), `Quitaste ${titulo}.`)}
              >
                Quitar
              </Boton>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={agregar} className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-56">
          <Campo
            etiqueta="Agregar una habilidad"
            como="select"
            value={seleccionada}
            onChange={(e) => setSeleccionada(e.target.value)}
          >
            <option value="">Elegí una habilidad</option>
            {disponibles.map(({ codigo, titulo }) => (
              <option key={codigo} value={codigo}>
                {titulo}
              </option>
            ))}
          </Campo>
        </div>
        <Boton type="submit" disabled={guardando || !seleccionada}>
          Agregar
        </Boton>
      </form>
      <MensajeError mensaje={error} />
      <MensajeExito mensaje={exito} />
    </Seccion>
  );
}
