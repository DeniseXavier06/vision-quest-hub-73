import type { LinhaResultado } from './medidas';

const normalizar = (valor: string) => valor.normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');

/** Recorte exclusivo de alunos avaliando o professor em estratégias de ensino. */
export function selecionarAvaliacoesProfessor<T extends LinhaResultado>(rows: T[]): T[] {
  return rows.filter(row => {
    const nivel = normalizar(row.nivel);
    const dimensao = normalizar(row.dimensao);
    const area = normalizar(row.area);
    return /^(alunos?|discentes?)( ead| presencial| presenciais)?$/.test(nivel)
      && ['avaliando o professor', 'alunos avaliando professor', 'alunos avaliando o professor'].includes(dimensao)
      && ['estrategias de ensino', 'estrategia de ensino'].includes(area);
  });
}