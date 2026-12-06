import { Boton } from "./Boton";
import { CLASE_CONTROL } from "./Campo";

// Una fila sin valor es una fila que se agregó y no se completó
export const filasCompletas = (filas) => filas.filter((fila) => fila.valor.trim());

// Filas de { tipo, valor } que se agregan y se quitan: cuentas, medios de contacto
export function ListaTipoValor({ titulo, descripcion, nombreFila, etiquetaValor, tipos, filas, onChange }) {
  const cambiar = (indice, campo, valor) =>
    onChange(filas.map((fila, i) => (i === indice ? { ...fila, [campo]: valor } : fila)));
  const quitar = (indice) => onChange(filas.filter((_, i) => i !== indice));
  const agregar = () => onChange([...filas, { tipo: tipos[0], valor: "" }]);

  return (
    <fieldset>
      <legend className="text-sm font-medium text-slate-800">{titulo}</legend>
      {descripcion && <p className="mt-1 text-xs text-slate-600">{descripcion}</p>}
      <ul className="mt-2 space-y-2">
        {filas.map((fila, indice) => (
          <li key={indice} className="flex flex-wrap gap-2 sm:flex-nowrap">
            <select
              aria-label={`Tipo de ${nombreFila} ${indice + 1}`}
              className={`${CLASE_CONTROL} sm:w-36`}
              value={fila.tipo}
              onChange={(e) => cambiar(indice, "tipo", e.target.value)}
            >
              {tipos.map((tipo) => (
                <option key={tipo}>{tipo}</option>
              ))}
            </select>
            <input
              aria-label={`${etiquetaValor} ${indice + 1}`}
              className={CLASE_CONTROL}
              value={fila.valor}
              onChange={(e) => cambiar(indice, "valor", e.target.value)}
            />
            <Boton variante="secundario" onClick={() => quitar(indice)} aria-label={`Quitar ${nombreFila} ${indice + 1}`}>
              Quitar
            </Boton>
          </li>
        ))}
      </ul>
      <Boton variante="secundario" onClick={agregar} className="mt-2">
        Agregar {nombreFila}
      </Boton>
    </fieldset>
  );
}
