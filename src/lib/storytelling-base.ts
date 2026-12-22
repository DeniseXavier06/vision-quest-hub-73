import { mediaHierarquica, mediaQuestoes, percFavoravel, totalRespostas, type LinhaResultado } from './medidas';

export const ANOS_STORYTELLING = ['2024', '2025', '2026'];
export const NIVEIS_PERSONAS: Record<string, string> = {
  'discente-presencial': 'Alunos', 'discente-ead': 'Alunos EAD',
  'docente-presencial': 'Professores', 'docente-ead': 'Professores EAD',
  'coordenador-presencial': 'Coordenadores', 'coordenador-ead': 'Coordenadores EAD', colaborador: 'Colaboradores',
};
export function recorteStorytelling<T extends LinhaResultado>(rows: T[], nivel = '', semestre = '') {
  return rows.filter(r => ANOS_STORYTELLING.includes(r.semestre.trim().slice(0, 4)) && (!nivel || r.nivel.trim() === nivel) && (!semestre || r.semestre === semestre));
}
export function resumoStorytelling(rows: LinhaResultado[]) {
  return { media: rows.some(r => /colabora|coordena/i.test(r.nivel)) ? mediaQuestoes(rows) : mediaHierarquica(rows), respostas: totalRespostas(rows), favoravel: percFavoravel(rows) };
}
export function resumoSemestresStorytelling(rows: LinhaResultado[]) {
  return [...new Set(rows.map(r => r.semestre))].sort().map(semestre => ({ semestre, ...resumoStorytelling(rows.filter(r => r.semestre === semestre)) }));
}
