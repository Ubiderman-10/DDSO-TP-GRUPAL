const ESTILOS = {
  TOTAL: { clase: "bg-blue-100 text-blue-900", texto: "Coincidencia total" },
  PARCIAL: { clase: "bg-orange-100 text-orange-900", texto: "Coincidencia parcial" },
};

const titulos = (habilidades) => habilidades.map((h) => h.titulo ?? h.codigo).join(", ");

// Qué tanto encaja una persona con un perfil: TOTAL (tiene todas las requeridas) o PARCIAL (le faltan algunas).
// `quien` arma el texto de lo que falta ("Te falta" para la persona, "Le falta" para el colectivo)
export function Coincidencia({ coincidencia, habilidadesFaltantes = [], quien = "Te" }) {
  const estilo = ESTILOS[coincidencia];
  if (!estilo) {
    return null;
  }
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${estilo.clase}`}>{estilo.texto}</span>
      {habilidadesFaltantes.length > 0 && (
        <span className="text-slate-700">
          {quien} {habilidadesFaltantes.length === 1 ? "falta" : "faltan"}: {titulos(habilidadesFaltantes)}
        </span>
      )}
    </div>
  );
}
