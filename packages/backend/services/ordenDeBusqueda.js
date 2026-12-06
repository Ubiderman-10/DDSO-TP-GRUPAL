import { Coincidencia } from "../domain/Perfil.js";

const puntaje = (perfil, personaColaboradora) => [
  perfil.coincidenciaCon(personaColaboradora) === Coincidencia.TOTAL ? 1 : 0,
  perfil.afinidadCon(personaColaboradora),
];

// Primero la coincidencia TOTAL y, a igual coincidencia, más habilidades opcionales en común.
// Sirve en las dos búsquedas: perfiles para una persona y personas para un perfil. parDe(elemento) devuelve [perfil, persona]
export function ordenarPorCoincidencia(elementos, parDe) {
  return elementos
    .map((elemento) => ({ elemento, puntaje: puntaje(...parDe(elemento)) }))
    .sort((a, b) => b.puntaje[0] - a.puntaje[0] || b.puntaje[1] - a.puntaje[1])
    .map(({ elemento }) => elemento);
}
