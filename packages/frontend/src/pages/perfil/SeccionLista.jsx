import { useState } from "react";
import { Boton } from "../../components/Boton";
import { filasCompletas, ListaTipoValor } from "../../components/ListaTipoValor";
import { MensajeError } from "../../components/MensajeError";
import { MensajeExito } from "../../components/MensajeExito";
import { Seccion } from "./Seccion";
import { useGuardado } from "./useGuardado";

// Cuentas y medios de contacto: el backend reemplaza la lista completa
export function SeccionLista({ titulo, textoBoton, mensajeExito, filasIniciales, reemplazar, onActualizado, ...lista }) {
  const [filas, setFilas] = useState(filasIniciales);
  const { guardando, error, exito, guardar } = useGuardado();

  const alEnviar = async (evento) => {
    evento.preventDefault();
    const completas = filasCompletas(filas).map(({ tipo, valor }) => ({ tipo, valor: valor.trim() }));
    const actualizado = await guardar(() => reemplazar(completas), mensajeExito);
    if (actualizado) {
      setFilas(completas);
      onActualizado(actualizado);
    }
  };

  return (
    <Seccion titulo={titulo}>
      <form onSubmit={alEnviar} className="space-y-4">
        <ListaTipoValor titulo={`Tus ${titulo.toLowerCase()}`} filas={filas} onChange={setFilas} {...lista} />
        <MensajeError mensaje={error} />
        <MensajeExito mensaje={exito} />
        <Boton type="submit" disabled={guardando}>
          {guardando ? "Guardando…" : textoBoton}
        </Boton>
      </form>
    </Seccion>
  );
}
