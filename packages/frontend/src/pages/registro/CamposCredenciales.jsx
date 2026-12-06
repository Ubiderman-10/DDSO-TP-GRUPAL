import { Campo } from "../../components/Campo";

export const CREDENCIALES_VACIAS = { email: "", password: "", repetir: "" };

export function CamposCredenciales({ valores, onChange }) {
  const cambiar = (campo) => (e) => onChange({ ...valores, [campo]: e.target.value });

  return (
    <>
      <Campo
        etiqueta="Email"
        name="email"
        type="email"
        autoComplete="email"
        spellCheck={false}
        required
        value={valores.email}
        onChange={cambiar("email")}
      />
      <Campo
        etiqueta="Contraseña"
        ayuda="Al menos 8 caracteres."
        name="password"
        type="password"
        autoComplete="new-password"
        required
        value={valores.password}
        onChange={cambiar("password")}
      />
      <Campo
        etiqueta="Repetir contraseña"
        name="repetir"
        type="password"
        autoComplete="new-password"
        required
        value={valores.repetir}
        onChange={cambiar("repetir")}
      />
    </>
  );
}
