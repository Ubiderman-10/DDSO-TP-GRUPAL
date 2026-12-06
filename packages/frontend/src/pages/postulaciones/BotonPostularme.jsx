import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { mensajeDeError } from "../../api/cliente";
import { postularme } from "../../api/postulaciones";
import { useAuth } from "../../auth/AuthContext";
import { Roles } from "../../auth/roles";
import { Boton } from "../../components/Boton";
import { MensajeError } from "../../components/MensajeError";
import { MensajeExito } from "../../components/MensajeExito";

// Botón "Postularme" de un perfil. Va en la página del proyecto (o en un resultado de búsqueda), una vez por perfil.
// Solo se muestra si el proyecto está recibiendo postulaciones: si no, quien lo usa no lo renderiza.
// Las reglas (búsqueda abierta, habilidades, no repetir, baja permanente) las valida el backend:
// acá se muestra su mensaje tal cual, así una pantalla desactualizada no engaña a nadie.
export function BotonPostularme({ proyectoId, perfil }) {
  const { usuario, cargando } = useAuth();
  const location = useLocation();
  const [abierto, setAbierto] = useState(false);
  const [esAnonima, setEsAnonima] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [enviada, setEnviada] = useState(false);
  const idTitulo = useId();
  const casillero = useRef(null);

  // Al abrir el formulario, el foco va a la primera decisión (anónima o no)
  useEffect(() => {
    if (abierto) casillero.current?.focus();
  }, [abierto]);

  // Con un token guardado, al entrar todavía no se sabe quién es: no se muestra nada hasta confirmarlo
  // (si no, por un instante aparecería "Iniciá sesión" a alguien que ya la inició)
  if (cargando) {
    return null;
  }
  // Sin sesión: se invita a iniciarla y, al terminar, se vuelve a esta misma página
  if (!usuario) {
    return (
      <Link to="/login" state={{ desde: location.pathname }} className="text-sm text-blue-700 underline underline-offset-2 hover:text-blue-900">
        Iniciá sesión como colaboradora para postularte
      </Link>
    );
  }
  // Un colectivo no se postula
  if (usuario.rol !== Roles.PERSONA_COLABORADORA) {
    return null;
  }

  if (enviada) {
    return (
      <div className="space-y-2">
        <MensajeExito mensaje="Tu postulación fue enviada. El colectivo la revisará a la brevedad." />
        <Link to="/mis-postulaciones" className="text-sm text-blue-700 underline underline-offset-2 hover:text-blue-900">
          Ver mis postulaciones
        </Link>
      </div>
    );
  }

  if (!abierto) {
    return (
      <Boton onClick={() => setAbierto(true)} aria-label={`Postularme a ${perfil.nombre}`}>
        Postularme
      </Boton>
    );
  }

  const cancelar = () => {
    setAbierto(false);
    setEsAnonima(false);
    setError("");
  };

  const enviar = async (evento) => {
    evento.preventDefault();
    setEnviando(true);
    setError("");
    try {
      await postularme({ proyectoId, perfilId: perfil.id, esAnonima });
      setEnviada(true);
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form
      onSubmit={enviar}
      onKeyDown={(e) => e.key === "Escape" && !enviando && cancelar()}
      aria-labelledby={idTitulo}
      className="space-y-3 rounded-xl border border-blue-200 bg-blue-50 p-4 motion-safe:animate-entrada"
    >
      <p id={idTitulo} className="font-medium">
        Postularme a {perfil.nombre}
      </p>
      <label className="flex items-start gap-2 text-sm text-slate-800">
        <input
          ref={casillero}
          type="checkbox"
          className="mt-0.5"
          checked={esAnonima}
          onChange={(e) => setEsAnonima(e.target.checked)}
          disabled={enviando}
        />
        <span>
          Quiero que mi contribución sea anónima
          <span className="block text-xs text-slate-600">
            En la página del proyecto figurará el rol ocupado, pero no tu nombre. El colectivo sí verá tus datos si
            acepta tu postulación.
          </span>
        </span>
      </label>
      <MensajeError mensaje={error} />
      <div className="flex flex-wrap gap-2">
        <Boton type="submit" disabled={enviando}>
          {enviando ? "Enviando…" : "Enviar postulación"}
        </Boton>
        <Boton variante="secundario" onClick={cancelar} disabled={enviando}>
          Cancelar
        </Boton>
      </div>
    </form>
  );
}
