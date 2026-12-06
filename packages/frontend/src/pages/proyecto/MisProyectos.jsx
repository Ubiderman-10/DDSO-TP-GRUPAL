import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { mensajeDeError } from "../../api/cliente";
import { cerrarProyecto, eliminarProyecto, listarProyectosDeColectivo } from "../../api/proyectos";
import { Boton } from "../../components/Boton";
import { Esqueleto } from "../../components/Esqueleto";
import { MensajeError } from "../../components/MensajeError";
import { MensajeExito } from "../../components/MensajeExito";
import { formatearFecha } from "./formato";

const ACCIONES = {
  cerrar: {
    pregunta: "Al cerrar el proyecto se cierra la búsqueda y se rechazan las postulaciones pendientes. No se puede volver a abrir.",
    confirmar: "Sí, cerrar proyecto",
    exito: "Cerraste el proyecto.",
    ejecutar: cerrarProyecto,
  },
  eliminar: {
    pregunta: "Al eliminar el proyecto dejará de verse y se rechazan las postulaciones pendientes.",
    confirmar: "Sí, eliminar proyecto",
    exito: "Eliminaste el proyecto.",
    ejecutar: eliminarProyecto,
  },
};

function Fila({ proyecto, pendiente, ocupado, onPedir, onConfirmar, onCancelar }) {
  const cerrado = proyecto.estado === "Cerrado";
  const accion = pendiente ? ACCIONES[pendiente] : null;
  return (
    <li className="tarjeta tarjeta-elevable p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-medium">{proyecto.titulo}</h2>
        <span className="text-xs text-slate-600">
          {proyecto.estado}
          {proyecto.busquedaAbierta
            ? ` · Búsqueda abierta${proyecto.busquedaAbiertaHasta ? ` hasta el ${formatearFecha(proyecto.busquedaAbiertaHasta)}` : ""}`
            : " · Búsqueda cerrada"}
        </span>
      </div>
      {accion ? (
        <div role="alertdialog" aria-label={`Confirmar acción sobre ${proyecto.titulo}`} className="mt-3 space-y-2">
          <p className="text-sm text-orange-900">{accion.pregunta}</p>
          <div className="flex gap-2">
            <Boton onClick={onConfirmar} disabled={ocupado}>
              {accion.confirmar}
            </Boton>
            <Boton variante="secundario" onClick={onCancelar} disabled={ocupado}>
              Cancelar
            </Boton>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <Link to={`/proyectos/${proyecto.id}`} className="rounded-lg border border-blue-200 bg-white px-4 py-2 text-sm font-medium text-blue-900 transition hover:border-blue-300 hover:bg-blue-50">
            Ver proyecto
          </Link>
          <Link
            to={`/proyectos/${proyecto.id}/editar`}
            aria-label={`Editar ${proyecto.titulo}`}
            className="rounded-lg border border-blue-200 bg-white px-4 py-2 text-sm font-medium text-blue-900 transition hover:border-blue-300 hover:bg-blue-50"
          >
            Editar
          </Link>
          {!cerrado && (
            <Boton variante="secundario" aria-label={`Cerrar ${proyecto.titulo}`} onClick={() => onPedir("cerrar")}>
              Cerrar
            </Boton>
          )}
          <Boton variante="secundario" aria-label={`Eliminar ${proyecto.titulo}`} onClick={() => onPedir("eliminar")}>
            Eliminar
          </Boton>
        </div>
      )}
    </li>
  );
}

export function MisProyectos() {
  const { usuario } = useAuth();
  const [proyectos, setProyectos] = useState(null);
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);
  const [pendiente, setPendiente] = useState(null); // { id, accion }
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState({ exito: "", error: "" });

  useEffect(() => {
    let cancelado = false;
    setError("");
    setProyectos(null);
    listarProyectosDeColectivo(usuario.colectivoId)
      .then((lista) => {
        if (!cancelado) setProyectos(lista);
      })
      .catch((e) => {
        if (!cancelado) setError(mensajeDeError(e));
      });
    return () => {
      cancelado = true;
    };
  }, [usuario.colectivoId, intento]);

  const confirmar = async () => {
    const { id, accion } = pendiente;
    setOcupado(true);
    setAviso({ exito: "", error: "" });
    try {
      await ACCIONES[accion].ejecutar(id);
      setPendiente(null);
      setAviso({ exito: ACCIONES[accion].exito, error: "" });
      setIntento((n) => n + 1);
    } catch (e) {
      setAviso({ exito: "", error: mensajeDeError(e) });
    } finally {
      setOcupado(false);
    }
  };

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
  } else if (!proyectos) {
    contenido = <Esqueleto etiqueta="Cargando tus proyectos" bloques={2} />;
  } else if (proyectos.length === 0) {
    contenido = <p className="text-slate-600">Todavía no creaste ningún proyecto.</p>;
  } else {
    contenido = (
      <ul className="escalonado space-y-3">
        {proyectos.map((proyecto) => (
          <Fila
            key={proyecto.id}
            proyecto={proyecto}
            pendiente={pendiente?.id === proyecto.id ? pendiente.accion : null}
            ocupado={ocupado}
            onPedir={(accion) => {
              setAviso({ exito: "", error: "" });
              setPendiente({ id: proyecto.id, accion });
            }}
            onConfirmar={confirmar}
            onCancelar={() => setPendiente(null)}
          />
        ))}
      </ul>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Mis proyectos</h1>
        <Link to="/proyectos/nuevo" className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-800 hover:shadow-md">
          Nuevo proyecto
        </Link>
      </div>
      <MensajeExito mensaje={aviso.exito} />
      <MensajeError mensaje={aviso.error} />
      {contenido}
    </section>
  );
}