import { classificarSentimento, type Sentimento } from './sentimento';
import type { LinhaSugestao } from './importar-sugestoes';

export type SugestaoExportavel = LinhaSugestao & { id: string; semestre: string };
export const CURSO_NAO_INFORMADO = '__curso_nao_informado__';

export interface FiltrosSugestoes {
  semestre?: string | null;
  nivel?: string | null;
  curso?: string | null;
  /** Indica que a sugestão institucional vale para qualquer curso selecionado. */
  cursoCompartilhado?: boolean;
  dimensao?: string | null;
  area?: string | null;
  professor?: string | null;
  disciplina?: string | null;
  sentimento?: Sentimento | null;
}

/** Recorte único usado pela tela e pelo PDF; nunca aplica o limite de paginação visual. */
export function filtrarSugestoes(rows: SugestaoExportavel[], filtros: FiltrosSugestoes) {
  return rows.filter(r =>
    (!filtros.semestre || r.semestre === filtros.semestre) &&
    (!filtros.nivel || r.nivel === filtros.nivel) &&
    (!filtros.curso || filtros.cursoCompartilhado || (r.nome_curso || CURSO_NAO_INFORMADO) === filtros.curso) &&
    (!filtros.dimensao || r.dimensao === filtros.dimensao) &&
    (!filtros.area || r.area === filtros.area) &&
    (!filtros.professor || r.professor_avaliado === filtros.professor) &&
    (!filtros.disciplina || r.disciplina_avaliada === filtros.disciplina) &&
    (!filtros.sentimento || classificarSentimento(r.sugestao) === filtros.sentimento));
}

export function filtrosSugestoesDescritos(filtros: FiltrosSugestoes, semestresCompartilhados: string[] = []) {
  return [
    `Semestre: ${filtros.semestre ?? (semestresCompartilhados.length ? semestresCompartilhados.join(', ') : 'Todos')}`,
    `Nível: ${filtros.nivel ?? 'Todos'}`,
    `Curso: ${filtros.curso === CURSO_NAO_INFORMADO ? 'Não informado' : (filtros.curso ?? 'Todos')}`,
    `Dimensão: ${filtros.dimensao ?? 'Todas'}`,
    `Área: ${filtros.area ?? 'Todas'}`,
    `Professor: ${filtros.professor ?? 'Todos'}`,
    `Disciplina: ${filtros.disciplina ?? 'Todas'}`,
    `Sentimento: ${filtros.sentimento ?? 'Todos'}`,
  ];
}
