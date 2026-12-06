import { useEffect, useId, useRef } from "react";
import { Boton } from "./Boton";

// Pregunta de confirmación para acciones que no se pueden deshacer (por ejemplo, darse de baja de un proyecto).
// Aparece en el mismo lugar de la pantalla, no tapa nada. El texto de `children` explica las consecuencias.
export function ConfirmacionEnLinea({ titulo, children, textoConfirmar, onConfirmar, onCancelar, ocupado = false }) {
  const idTitulo = useId();
  const idDetalle = useId();
  const botonCancelar = useRef(null);

  // El foco arranca en "Cancelar": es la opción segura, así un Enter apurado no confirma una acción permanente
  useEffect(() => {
    botonCancelar.current?.focus();
  }, []);

  // Escape cancela, salvo que ya se esté procesando la acción
  const alTeclear = (evento) => {
    if (evento.key === "Escape" && !ocupado) {
      onCancelar();
    }
  };

  return (
    <div
      role="alertdialog"
      aria-labelledby={idTitulo}
      aria-describedby={idDetalle}
      onKeyDown={alTeclear}
      className="space-y-3 rounded-xl border border-orange-300 bg-orange-50 p-4 motion-safe:animate-entrada"
    >
      <p id={idTitulo} className="font-medium text-orange-950">
        {titulo}
      </p>
      <div id={idDetalle} className="text-sm text-orange-900">
        {children}
      </div>
      <div className="flex flex-wrap gap-2">
        <Boton onClick={onConfirmar} disabled={ocupado}>
          {ocupado ? "Procesando…" : textoConfirmar}
        </Boton>
        <Boton ref={botonCancelar} variante="secundario" onClick={onCancelar} disabled={ocupado}>
          Cancelar
        </Boton>
      </div>
    </div>
  );
}
