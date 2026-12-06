import { useState } from "react";
import { Link } from "react-router-dom";
import { mensajeDeError } from "../api/cliente";
import { useAuth } from "../auth/AuthContext";
import { Boton } from "../components/Boton";
import { Campo } from "../components/Campo";
import { MensajeError } from "../components/MensajeError";

export function Login() {
  const { iniciarSesion } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  const enviar = async (evento) => {
    evento.preventDefault();
    setError("");
    setEnviando(true);
    try {
      await iniciarSesion({ email, password });
    } catch (e) {
      setError(mensajeDeError(e));
      setEnviando(false);
    }
  };

  return (
    <section className="mx-auto max-w-sm">
      <h1 className="text-3xl font-bold tracking-tight">Iniciar sesión</h1>
      <form onSubmit={enviar} className="mt-6 space-y-4">
        <Campo
          etiqueta="Email"
          type="email"
          name="email"
          autoComplete="email"
          spellCheck={false}
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Campo
          etiqueta="Contraseña"
          type="password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <MensajeError mensaje={error} />
        <Boton type="submit" disabled={enviando} className="w-full">
          {enviando ? "Ingresando…" : "Ingresar"}
        </Boton>
      </form>
      <p className="mt-4 text-center text-sm text-slate-700">
        ¿Todavía no tenés cuenta?{" "}
        <Link to="/registro" className="text-blue-700 underline underline-offset-2 hover:text-blue-900">
          Registrate
        </Link>
      </p>
    </section>
  );
}
