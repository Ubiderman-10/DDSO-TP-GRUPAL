import { useState } from "react";
import { mensajeDeError } from "../../api/cliente";
import { obtenerDatosDeContacto } from "../../api/contacto";
import { Boton } from "../../components/Boton";
import { MensajeError } from "../../components/MensajeError";

// Botón "Ver datos de contacto" de una colaboradora aceptada. Los datos son privados: se piden recién al tocarlo,
// nunca al abrir la pantalla. El backend decide si el colectivo tiene acceso; si no, se muestra su mensaje.
export function DatosDeContacto({ personaColaboradoraId, nombre }) {
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  const ver = async () => {
    setCargando(true);
    setError("");
    try {
      setDatos(await obtenerDatosDeContacto(personaColaboradoraId));
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  };

  if (!datos) {
    return (
      <div className="space-y-2">
        <Boton variante="secundario" onClick={ver} disabled={cargando} aria-label={`Ver datos de contacto de ${nombre}`}>
          {cargando ? "Cargando…" : "Ver datos de contacto"}
        </Boton>
        <MensajeError mensaje={error} />
      </div>
    );
  }

  return (
    <section aria-label={`Datos de contacto de ${nombre}`} className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm">
      <p className="font-medium">Datos de contacto de {nombre}</p>
      {datos.mediosDeContacto.length === 0 ? (
        <p className="text-slate-600">No registró medios de contacto. Podés escribirle por la mensajería interna.</p>
      ) : (
        <ul className="mt-1 space-y-0.5">
          {datos.mediosDeContacto.map(({ tipo, valor }) => (
            <li key={`${tipo}-${valor}`}>
              {tipo}:{" "}
              {tipo === "Email" ? (
                <a href={`mailto:${valor}`} className="underline">
                  {valor}
                </a>
              ) : (
                valor
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
