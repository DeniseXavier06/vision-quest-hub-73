import { classificarSentimento, type Sentimento } from './sentimento';
import type { LinhaSugestao } from './importar-sugestoes';

export type SugestaoExportavel = LinhaSugestao & { id: string; semestre: string };

export interface FiltrosSugestoes {
  semestre?: string | null;
  curso?: string | null;
  dimensao?: string | null;
  area?: string | null;
  sentimento?: Sentimento | null;
}

/** Recorte único usado pela tela e pelo PDF; nunca aplica o limite de paginação visual. */
export function filtrarSugestoes(rows: SugestaoExportavel[], filtros: FiltrosSugestoes) {
  return rows.filter(r =>
    (!filtros.semestre || r.semestre === filtros.semestre) &&
    (!filtros.curso || r.nome_curso === filtros.curso) &&
    (!filtros.dimensao || r.dimensao === filtros.dimensao) &&
    (!filtros.area || r.area === filtros.area) &&
    (!filtros.sentimento || classificarSentimento(r.sugestao) === filtros.sentimento));
}

export function filtrosSugestoesDescritos(filtros: FiltrosSugestoes, semestresCompartilhados: string[] = []) {
  return [
    `Semestre: ${filtros.semestre ?? (semestresCompartilhados.length ? semestresCompartilhados.join(', ') : 'Todos')}`,
    `Curso: ${filtros.curso ?? 'Todos'}`,
    `Dimensão: ${filtros.dimensao ?? 'Todas'}`,
    `Área: ${filtros.area ?? 'Todas'}`,
    `Sentimento: ${filtros.sentimento ?? 'Todos'}`,
  ];
}
