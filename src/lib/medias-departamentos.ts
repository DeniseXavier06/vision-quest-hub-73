import { chavesColaborador } from './matriz-resultados';
import { mediaQuestoes, type LinhaResultado } from './medidas';

/** Uses respondent departments, never the evaluated area/axis, with the matrix's canonical names. */
export function mediasDepartamentos(rows: LinhaResultado[]) {
  const { coluna } = chavesColaborador(rows);
  const grupos = new Map<string, LinhaResultado[]>();
  rows.forEach(r => {
    const departamento = coluna(r);
    if (!departamento || r.media <= 0) return;
    const grupo = grupos.get(departamento) ?? [];
    grupo.push(r);
    grupos.set(departamento, grupo);
  });
  return [...grupos].map(([fullName, grupo]) => ({
    fullName,
    name: fullName.length > 25 ? fullName.substring(0, 25) + '…' : fullName,
    media: mediaQuestoes(grupo),
  })).sort((a, b) => b.media - a.media || a.fullName.localeCompare(b.fullName));
}