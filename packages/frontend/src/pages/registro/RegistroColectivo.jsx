import { useState } from "react";
import { registrarColectivo } from "../../api/autenticacion";
import { PROVINCIAS, TIPOS_COLECTIVO } from "../../catalogos";
import { Boton } from "../../components/Boton";
import { Campo } from "../../components/Campo";
import { MensajeError } from "../../components/MensajeError";
import { CamposCredenciales, CREDENCIALES_VACIAS } from "./CamposCredenciales";
import { textoOpcional, useRegistro } from "./useRegistro";

export function RegistroColectivo() {
  const [credenciales, setCredenciales] = useState(CREDENCIALES_VACIAS);
  const [datos, setDatos] = useState({ nombre: "", descripcion: "", tipo: "", pais: "", provincia: "", ciudad: "" });
  const { error, enviando, enviar } = useRegistro(registrarColectivo, {
    destino: "/",
    aviso: "¡Listo! Tu colectivo ya está registrado.",
  });

  const cambiar = (campo) => (e) => setDatos({ ...datos, [campo]: e.target.value });

  const alEnviar = (evento) => {
    evento.preventDefault();
    enviar({
      credenciales,
      datos: {
        nombre: datos.nombre.trim(),
        descripcion: datos.descripcion.trim(),
        tipo: datos.tipo,
        pais: textoOpcional(datos.pais),
        provincia: textoOpcional(datos.provincia),
        ciudad: textoOpcional(datos.ciudad),
      },
    });
  };

  return (
    <section className="mx-auto max-w-lg">
      <h1 className="text-3xl font-bold tracking-tight">Registrar un colectivo</h1>
      <form onSubmit={alEnviar} className="mt-6 space-y-4">
        <CamposCredenciales valores={credenciales} onChange={setCredenciales} />
        <Campo etiqueta="Nombre del colectivo" required value={datos.nombre} onChange={cambiar("nombre")} />
        <Campo
          etiqueta="Descripción"
          como="textarea"
          rows={4}
          required
          value={datos.descripcion}
          onChange={cambiar("descripcion")}
        />
        <Campo etiqueta="Tipo de colectivo" como="select" required value={datos.tipo} onChange={cambiar("tipo")}>
          <option value="" disabled>
            Elegí una opción
          </option>
          {TIPOS_COLECTIVO.map((tipo) => (
            <option key={tipo}>{tipo}</option>
          ))}
        </Campo>
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo etiqueta="País (opcional)" como="select" value={datos.pais} onChange={cambiar("pais")}>
            <option value="">Sin indicar</option>
            <option>Argentina</option>
          </Campo>
          <Campo etiqueta="Provincia (opcional)" como="select" value={datos.provincia} onChange={cambiar("provincia")}>
            <option value="">Sin indicar</option>
            {PROVINCIAS.map((provincia) => (
              <option key={provincia}>{provincia}</option>
            ))}
          </Campo>
          <Campo etiqueta="Ciudad o barrio (opcional)" value={datos.ciudad} onChange={cambiar("ciudad")} />
        </div>
        <MensajeError mensaje={error} />
        <Boton type="submit" disabled={enviando} className="w-full">
          {enviando ? "Creando cuenta…" : "Crear cuenta"}
        </Boton>
      </form>
    </section>
  );
}
