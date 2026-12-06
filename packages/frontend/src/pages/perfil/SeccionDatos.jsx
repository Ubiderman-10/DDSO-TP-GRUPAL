import { useState } from "react";
import { actualizarMisDatos } from "../../api/miPerfil";
import { Boton } from "../../components/Boton";
import { Campo } from "../../components/Campo";
import { MensajeError } from "../../components/MensajeError";
import { MensajeExito } from "../../components/MensajeExito";
import { Seccion } from "./Seccion";
import { useGuardado } from "./useGuardado";

export function SeccionDatos({ perfil, onActualizado }) {
  const [datos, setDatos] = useState({
    nombreFantasia: perfil.nombreFantasia ?? "",
    nombre: perfil.nombre ?? "",
    apellido: perfil.apellido ?? "",
    pronombres: (perfil.pronombres ?? []).join(", "),
    presentacion: perfil.presentacion ?? "",
    aceptaMensajeriaInterna: Boolean(perfil.aceptaMensajeriaInterna),
  });
  const { guardando, error, exito, guardar } = useGuardado();

  const cambiar = (campo) => (e) => setDatos({ ...datos, [campo]: e.target.value });

  const alEnviar = async (evento) => {
    evento.preventDefault();
    // Se manda "" y no undefined: para el backend, un campo ausente es un campo que no cambia
    const actualizado = await guardar(
      () =>
        actualizarMisDatos({
          nombreFantasia: datos.nombreFantasia.trim(),
          nombre: datos.nombre.trim(),
          apellido: datos.apellido.trim(),
          pronombres: datos.pronombres
            .split(",")
            .map((pronombre) => pronombre.trim())
            .filter(Boolean),
          presentacion: datos.presentacion.trim(),
          aceptaMensajeriaInterna: datos.aceptaMensajeriaInterna,
        }),
      "Guardamos tus datos.",
    );
    if (actualizado) {
      onActualizado(actualizado);
    }
  };

  return (
    <Seccion titulo="Tus datos">
      <form onSubmit={alEnviar} className="space-y-4">
        <p className="text-xs text-slate-600">
          Necesitás al menos un nombre de fantasía, una cuenta, o tu nombre y apellido.
        </p>
        <Campo etiqueta="Nombre de fantasía" value={datos.nombreFantasia} onChange={cambiar("nombreFantasia")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre" autoComplete="given-name" value={datos.nombre} onChange={cambiar("nombre")} />
          <Campo etiqueta="Apellido" autoComplete="family-name" value={datos.apellido} onChange={cambiar("apellido")} />
        </div>
        <Campo
          etiqueta="Pronombres (opcional)"
          ayuda="Separalos con comas. Por ejemplo: ella, elle."
          value={datos.pronombres}
          onChange={cambiar("pronombres")}
        />
        <Campo
          etiqueta="Presentación (opcional)"
          como="textarea"
          rows={4}
          value={datos.presentacion}
          onChange={cambiar("presentacion")}
        />
        <label className="flex items-start gap-2 text-sm text-slate-800">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={datos.aceptaMensajeriaInterna}
            onChange={(e) => setDatos({ ...datos, aceptaMensajeriaInterna: e.target.checked })}
          />
          Acepto recibir mensajes de colectivos por la mensajería interna
        </label>
        <MensajeError mensaje={error} />
        <MensajeExito mensaje={exito} />
        <Boton type="submit" disabled={guardando}>
          {guardando ? "Guardando…" : "Guardar datos"}
        </Boton>
      </form>
    </Seccion>
  );
}
