import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { responderCon } from "../../utilsDeTest";
import { DatosDeContacto } from "./DatosDeContacto";

const URL = "/personas-colaboradoras/persona-1/contacto";
const NUBE = {
  id: "persona-1",
  nombreFantasia: "Nube",
  nombre: null,
  apellido: null,
  mediosDeContacto: [
    { tipo: "Email", valor: "nube@demo.org" },
    { tipo: "WhatsApp", valor: "+5491155550101" },
  ],
};

const backend = (respuesta) => responderCon((config) => (config.url === URL ? respuesta : { status: 404, data: { message: "Ruta no simulada" } }));
const mostrar = () => render(<DatosDeContacto personaColaboradoraId="persona-1" nombre="Nube" />);
const verDatos = () => userEvent.click(screen.getByRole("button", { name: "Ver datos de contacto de Nube" }));

test("los datos privados no se piden hasta tocar el botón", async () => {
  const pedidos = backend({ status: 200, data: NUBE });
  mostrar();
  // Se le da tiempo a cualquier pedido que se hubiera disparado solo al mostrar el componente
  await new Promise((listo) => setTimeout(listo, 50));

  expect(screen.getByRole("button", { name: "Ver datos de contacto de Nube" })).toBeInTheDocument();
  expect(pedidos).toHaveLength(0);
});

test("al tocarlo muestra los medios de contacto, con el email como link para escribirle", async () => {
  const pedidos = backend({ status: 200, data: NUBE });
  mostrar();

  verDatos();

  const datos = await screen.findByRole("region", { name: "Datos de contacto de Nube" });
  expect(within(datos).getByRole("link", { name: "nube@demo.org" })).toHaveAttribute("href", "mailto:nube@demo.org");
  expect(within(datos).getByText(/WhatsApp: \+5491155550101/)).toBeInTheDocument();
  expect(pedidos.map((p) => p.url)).toEqual([URL]);
});

test("si no registró medios, lo dice y sugiere la mensajería interna", async () => {
  backend({ status: 200, data: { ...NUBE, mediosDeContacto: [] } });
  mostrar();

  verDatos();

  expect(await screen.findByText(/No registró medios de contacto/)).toBeInTheDocument();
});

test("si el backend niega el acceso (por ejemplo, ya se dio de baja), muestra su mensaje y no muestra datos", async () => {
  backend({ status: 403, data: { message: "No tenés acceso a los datos de contacto de esta persona" } });
  mostrar();

  verDatos();

  expect(await screen.findByText("No tenés acceso a los datos de contacto de esta persona")).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: /Datos de contacto/ })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Ver datos de contacto de Nube" })).toBeEnabled();
});
