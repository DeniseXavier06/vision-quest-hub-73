import { chavesColaborador } from './matriz-resultados';
import type { LinhaResultado } from './medidas';
import { mediasPorSemestre } from './colaborador-comparativo';

/** Uses respondent departments, never the evaluated area/axis, with the matrix's canonical names. */
export function mediasDepartamentos(rows: LinhaResultado[], semestres: string[] = []) {
  const { coluna } = chavesColaborador(rows);
  return mediasPorSemestre(rows, semestres, coluna);
}