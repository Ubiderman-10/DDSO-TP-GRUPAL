import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { mensajeDeError } from "../../api/cliente";
import { listarHabilidades, obtenerMiPerfil, reemplazarMisCuentas, reemplazarMisMedios } from "../../api/miPerfil";
import { TIPOS_CUENTA, TIPOS_MEDIO } from "../../catalogos";
import { Boton } from "../../components/Boton";
import { Esqueleto } from "../../components/Esqueleto";
import { MensajeError } from "../../components/MensajeError";
import { MensajeExito } from "../../components/MensajeExito";
import { SeccionDatos } from "./SeccionDatos";
import { SeccionHabilidades } from "./SeccionHabilidades";
import { SeccionLista } from "./SeccionLista";

export function MiPerfil() {
  const location = useLocation();
  const [perfil, setPerfil] = useState(null);
  const [catalogo, setCatalogo] = useState([]);
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let cancelado = false;
    setError("");
    setPerfil(null);
    Promise.all([obtenerMiPerfil(), listarHabilidades()])
      .then(([miPerfil, habilidades]) => {
        if (cancelado) return;
        setCatalogo(habilidades);
        setPerfil(miPerfil);
      })
      .catch((e) => {
        if (!cancelado) setError(mensajeDeError(e));
      });
    return () => {
      cancelado = true;
    };
  }, [intento]);

  let contenido;
  if (error) {
    contenido = (
      <div className="space-y-3">
        <MensajeError mensaje={error} />
        <Boton variante="secundario" onClick={() => setIntento(intento + 1)}>
          Reintentar
        </Boton>
      </div>
    );
  } else if (!perfil) {
    contenido = <Esqueleto etiqueta="Cargando tu perfil" />;
  } else {
    contenido = (
      <div className="space-y-6">
        <SeccionHabilidades habilidades={perfil.habilidades} catalogo={catalogo} onActualizado={setPerfil} />
        <SeccionDatos perfil={perfil} onActualizado={setPerfil} />
        <SeccionLista
          titulo="Cuentas"
          textoBoton="Guardar cuentas"
          mensajeExito="Guardamos tus cuentas."
          nombreFila="cuenta"
          etiquetaValor="Usuario de la cuenta"
          tipos={TIPOS_CUENTA}
          filasIniciales={perfil.cuentas.map(({ tipo, nombreUsuario }) => ({ tipo, valor: nombreUsuario }))}
          reemplazar={(filas) => reemplazarMisCuentas(filas.map(({ tipo, valor }) => ({ tipo, nombreUsuario: valor })))}
          onActualizado={setPerfil}
        />
        <SeccionLista
          titulo="Medios de contacto"
          textoBoton="Guardar medios de contacto"
          mensajeExito="Guardamos tus medios de contacto."
          descripcion="Sólo los ve un colectivo que haya aceptado tu postulación."
          nombreFila="medio de contacto"
          etiquetaValor="Dato de contacto"
          tipos={TIPOS_MEDIO}
          filasIniciales={perfil.mediosDeContacto}
          reemplazar={reemplazarMisMedios}
          onActualizado={setPerfil}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Mi perfil</h1>
      <MensajeExito mensaje={location.state?.aviso} />
      {contenido}
    </div>
  );
}
