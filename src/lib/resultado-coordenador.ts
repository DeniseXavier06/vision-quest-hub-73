import { conceito, mediaHierarquica, mediaQuestoes, type LinhaResultado } from './medidas';
import { nomeSeguro, pastasPorCurso, siglaConceito } from './resultado-professor';

/** Resultado enviado ao coordenador: um curso, na área de atendimento do coordenador, em um semestre e nível. */
export interface ResultadoCoordenador {
  curso: string;
  area: string;
  semestre: string;
  nivel: string;
  questoes: { questao: string; media: number }[];
  media: number;
  conceito: string;
  sigla: string;
}

const semAcento = (valor: string) => valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** A geração para coordenadores só vale para a área "Atendimento do coordenador aos alunos". */
export const ehAreaCoordenador = (area: string | null | undefined) => semAcento(area ?? '').includes('atendimento do coordenador aos alunos');

/** Um arquivo por curso, área, semestre e nível, com as medidas CPA do painel; linhas de outras áreas são ignoradas. */
export function resultadosPorCoordenador(rows: LinhaResultado[]): ResultadoCoordenador[] {
  const grupos = new Map<string, LinhaResultado[]>();
  rows.filter(r => ehAreaCoordenador(r.area)).forEach(r => {
    const chave = JSON.stringify([r.curso, r.area, r.semestre, r.nivel]);
    grupos.set(chave, [...(grupos.get(chave) ?? []), r]);
  });
  return [...grupos.values()].map(grupo => {
    const questoes = new Map<string, LinhaResultado[]>();
    grupo.forEach(r => questoes.set(r.textoQuestao, [...(questoes.get(r.textoQuestao) ?? []), r]));
    const media = mediaHierarquica(grupo);
    const { curso, area, semestre, nivel } = grupo[0];
    return {
      curso, area, semestre, nivel, media, conceito: conceito(media), sigla: siglaConceito(media),
      questoes: [...questoes.entries()].map(([questao, rs]) => ({ questao, media: mediaQuestoes(rs) }))
        .sort((a, b) => a.questao.localeCompare(b.questao, 'pt-BR')),
    };
  }).sort((a, b) => a.curso.localeCompare(b.curso, 'pt-BR') || b.semestre.localeCompare(a.semestre) || a.nivel.localeCompare(b.nivel, 'pt-BR'));
}

/** Nome do arquivo e título do PDF: Curso_Área_Semestre_Nível. */
export function nomeArquivoCoordenador(r: ResultadoCoordenador): string {
  return [r.curso || 'curso-nao-informado', r.area, r.semestre, r.nivel].map(nomeSeguro).join('_') + '.pdf';
}

/** Download em massa para coordenadores: uma pasta por curso. */
export const arquivosCoordenadorPorCurso = (resultados: ResultadoCoordenador[]) =>
  pastasPorCurso(resultados, r => r.curso, nomeArquivoCoordenador);
