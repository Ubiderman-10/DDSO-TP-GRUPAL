const VARIANTES = {
  primario:
    "bg-blue-700 font-medium text-white shadow-sm hover:bg-blue-800 hover:shadow-md focus-visible:ring-blue-600",
  secundario:
    "border border-blue-200 bg-white font-medium text-blue-900 hover:border-blue-300 hover:bg-blue-50 focus-visible:ring-blue-600",
  // El naranja lleva texto azul oscuro: con texto blanco no alcanza el contraste mínimo
  acento:
    "bg-orange-500 font-semibold text-blue-950 shadow-sm hover:bg-orange-400 hover:shadow-md focus-visible:ring-orange-600",
  // Para usar sobre fondos azules oscuros (el encabezado y la portada)
  sobreOscuro:
    "border border-white/40 font-medium text-white hover:bg-white/10 focus-visible:ring-orange-300 focus-visible:ring-offset-blue-900",
};

const BASE =
  "rounded-lg px-4 py-2 text-sm transition duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 motion-safe:enabled:active:scale-[0.97] [@media(pointer:coarse)]:min-h-11 disabled:cursor-not-allowed disabled:opacity-50";

// Las clases de un botón, para darle el mismo aspecto a un enlace (<Link>) que se ve como botón
export const claseBoton = (variante = "primario", extra = "") => `${BASE} ${VARIANTES[variante]} ${extra}`;

export function Boton({ variante = "primario", type = "button", className = "", ...props }) {
  return <button type={type} className={claseBoton(variante, className)} {...props} />;
}
