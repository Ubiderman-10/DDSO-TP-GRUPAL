import { useState } from "react";
import { registrarPersonaColaboradora } from "../../api/autenticacion";
import { Boton } from "../../components/Boton";
import { Campo } from "../../components/Campo";
import { filasCompletas, ListaTipoValor } from "../../components/ListaTipoValor";
import { TIPOS_CUENTA, TIPOS_MEDIO } from "../../catalogos";
import { MensajeError } from "../../components/MensajeError";
import { CamposCredenciales, CREDENCIALES_VACIAS } from "./CamposCredenciales";
import { textoOpcional, useRegistro } from "./useRegistro";

export function RegistroPersona() {
  const [credenciales, setCredenciales] = useState(CREDENCIALES_VACIAS);
  const [datos, setDatos] = useState({ nombreFantasia: "", nombre: "", apellido: "", pronombres: "", presentacion: "" });
  const [cuentas, setCuentas] = useState([]);
  const [medios, setMedios] = useState([]);
  const [aceptaMensajeria, setAceptaMensajeria] = useState(false);
  // El registro no carga habilidades: se terminan de completar en Mi perfil
  const { error, enviando, enviar } = useRegistro(registrarPersonaColaboradora, {
    destino: "/mi-perfil",
    aviso: "¡Listo! Ya tenés tu cuenta. Sumá tus habilidades para poder postularte.",
  });

  const cambiar = (campo) => (e) => setDatos({ ...datos, [campo]: e.target.value });

  const alEnviar = (evento) => {
    evento.preventDefault();
    const nombreFantasia = textoOpcional(datos.nombreFantasia);
    const nombre = textoOpcional(datos.nombre);
    const apellido = textoOpcional(datos.apellido);
    const cuentasCompletas = filasCompletas(cuentas);

    enviar({
      credenciales,
      problema:
        nombreFantasia || cuentasCompletas.length > 0 || (nombre && apellido)
          ? null
          : "Completá un nombre de fantasía, una cuenta, o tu nombre y apellido.",
      datos: {
        nombreFantasia,
        nombre,
        apellido,
        pronombres: datos.pronombres
          .split(",")
          .map((pronombre) => pronombre.trim())
          .filter(Boolean),
        presentacion: textoOpcional(datos.presentacion),
        cuentas: cuentasCompletas.map(({ tipo, valor }) => ({ tipo, nombreUsuario: valor.trim() })),
        mediosDeContacto: filasCompletas(medios).map(({ tipo, valor }) => ({ tipo, valor: valor.trim() })),
        aceptaMensajeriaInterna: aceptaMensajeria,
      },
    });
  };

  return (
    <section className="mx-auto max-w-lg">
      <h1 className="text-3xl font-bold tracking-tight">Registrarme para colaborar</h1>
      <form onSubmit={alEnviar} className="mt-6 space-y-4">
        <CamposCredenciales valores={credenciales} onChange={setCredenciales} />
        <fieldset className="space-y-4">
          <legend className="text-sm font-medium text-slate-800">¿Cómo querés que te conozcan?</legend>
          <p className="text-xs text-slate-600">
            Completá un nombre de fantasía, una cuenta, o tu nombre y apellido.
          </p>
          <Campo etiqueta="Nombre de fantasía" value={datos.nombreFantasia} onChange={cambiar("nombreFantasia")} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Nombre" autoComplete="given-name" value={datos.nombre} onChange={cambiar("nombre")} />
            <Campo etiqueta="Apellido" autoComplete="family-name" value={datos.apellido} onChange={cambiar("apellido")} />
          </div>
        </fieldset>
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
        <ListaTipoValor
          titulo="Cuentas (opcional)"
          nombreFila="cuenta"
          etiquetaValor="Usuario de la cuenta"
          tipos={TIPOS_CUENTA}
          filas={cuentas}
          onChange={setCuentas}
        />
        <ListaTipoValor
          titulo="Medios de contacto (opcional)"
          descripcion="Sólo los ve un colectivo que haya aceptado tu postulación."
          nombreFila="medio de contacto"
          etiquetaValor="Dato de contacto"
          tipos={TIPOS_MEDIO}
          filas={medios}
          onChange={setMedios}
        />
        <label className="flex items-start gap-2 text-sm text-slate-800">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={aceptaMensajeria}
            onChange={(e) => setAceptaMensajeria(e.target.checked)}
          />
          Acepto recibir mensajes de colectivos por la mensajería interna
        </label>
        <MensajeError mensaje={error} />
        <Boton type="submit" disabled={enviando} className="w-full">
          {enviando ? "Creando cuenta…" : "Crear cuenta"}
        </Boton>
      </form>
    </section>
  );
}
