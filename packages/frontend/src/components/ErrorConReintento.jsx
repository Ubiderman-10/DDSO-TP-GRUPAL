import { Boton } from "./Boton";
import { MensajeError } from "./MensajeError";

export function ErrorConReintento({ mensaje, onReintentar }) {
  return (
    <div className="space-y-3">
      <MensajeError mensaje={mensaje} />
      <Boton variante="secundario" onClick={onReintentar}>
        Reintentar
      </Boton>
    </div>
  );
}
