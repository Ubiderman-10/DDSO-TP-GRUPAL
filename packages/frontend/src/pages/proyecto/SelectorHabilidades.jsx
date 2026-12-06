import { useState } from "react";
import { Boton } from "../../components/Boton";
import { Campo } from "../../components/Campo";

// Lista de habilidades que se agregan de a una desde el catálogo y se quitan con "Quitar",
// igual que en Mi perfil. `excluidas` son las que ya están en la otra lista (una habilidad no puede ser
// requerida y opcional a la vez). No usa <form>: va adentro del formulario del perfil.
export function SelectorHabilidades({ titulo, ayuda, seleccionadas, catalogo, excluidas = [], onChange }) {
  const [elegida, setElegida] = useState("");

  const disponibles = catalogo.filter(
    (h) => !seleccionadas.some((s) => s.codigo === h.codigo) && !excluidas.some((e) => e.codigo === h.codigo),
  );

  const agregar = () => {
    const habilidad = catalogo.find((h) => h.codigo === elegida);
    if (!habilidad) return;
    onChange([...seleccionadas, habilidad]);
    setElegida("");
  };

  const quitar = (codigo) => onChange(seleccionadas.filter((s) => s.codigo !== codigo));

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-slate-800">{titulo}</legend>
      {ayuda && <p className="text-xs text-slate-600">{ayuda}</p>}
      {seleccionadas.length === 0 ? (
        <p className="text-sm text-slate-600">Todavía no elegiste ninguna.</p>
      ) : (
        <ul className="divide-y divide-slate-200">
          {seleccionadas.map(({ codigo, titulo: nombre }) => (
            <li key={codigo} className="flex items-center justify-between gap-3 py-2">
              <span className="text-sm font-medium">{nombre}</span>
              <Boton variante="secundario" aria-label={`Quitar ${nombre}`} onClick={() => quitar(codigo)}>
                Quitar
              </Boton>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-56">
          <Campo
            etiqueta={`Agregar una habilidad (${titulo.toLowerCase()})`}
            como="select"
            value={elegida}
            onChange={(e) => setElegida(e.target.value)}
          >
            <option value="">Elegí una habilidad</option>
            {disponibles.map(({ codigo, titulo: nombre }) => (
              <option key={codigo} value={codigo}>
                {nombre}
              </option>
            ))}
          </Campo>
        </div>
        <Boton disabled={!elegida} onClick={agregar}>
          Agregar
        </Boton>
      </div>
    </fieldset>
  );
}
