import { useId } from "react";

export const CLASE_CONTROL =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base shadow-sm transition placeholder:text-slate-500 hover:border-slate-400 sm:text-sm [@media(pointer:coarse)]:min-h-11 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/30";

// `como` permite usar el mismo campo con un textarea o un select
export function Campo({ etiqueta, ayuda, como: Control = "input", ...props }) {
  const id = useId();
  const idAyuda = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-800">
        {etiqueta}
      </label>
      <Control id={id} aria-describedby={ayuda ? idAyuda : undefined} className={CLASE_CONTROL} {...props} />
      {ayuda && (
        <p id={idAyuda} className="mt-1 text-xs text-slate-600">
          {ayuda}
        </p>
      )}
    </div>
  );
}
