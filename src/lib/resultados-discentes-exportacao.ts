import { agruparPor, conceito, mediaHierarquica, mediaQuestoes, percFavoravel, totalRespostas, type LinhaResultado } from './medidas';
import { areasParaAcao, type ResultadoDiscente } from './storytelling-discentes';

export interface FiltrosResultados {
  semestres: string[];
  campos: Partial<Record<'nivel' | 'curso' | 'dimensao' | 'area' | 'professor' | 'disciplina', string>>;
}

/** O painel e o PDF recebem exatamente o mesmo recorte. */
export function filtrarResultados<T extends LinhaResultado>(rows: T[], filtros: FiltrosResultados): T[] {
  return rows.filter(r => (!filtros.semestres.length || filtros.semestres.includes(r.semestre)) &&
    Object.entries(filtros.campos).every(([campo, valor]) => !valor || String(r[campo as keyof T]) === valor));
}

export function dadosPdfDiscentes(rows: ResultadoDiscente[]) {
  const resumo = (grupo: ResultadoDiscente[]) => {
    const media = mediaHierarquica(grupo);
    return { media, conceito: conceito(media), favoravel: percFavoravel(grupo), respostas: totalRespostas(grupo) };
  };
  const questoes = new Map<string, ResultadoDiscente[]>();
  rows.forEach(r => {
    const chave = JSON.stringify([r.dimensao, r.area, r.textoQuestao]);
    const grupo = questoes.get(chave) || [];
    grupo.push(r);
    questoes.set(chave, grupo);
  });
  const semestres = [...new Set(rows.map(r => r.semestre))].sort();
  return {
    geral: resumo(rows),
    semestres: semestres.map(semestre => ({ semestre, ...resumo(rows.filter(r => r.semestre === semestre)) })),
    grupos: (['curso', 'dimensao', 'area'] as const).map(campo => ({ campo, dados: agruparPor(rows, campo).sort((a, b) => b.media - a.media) })),
    questoes: [...questoes.values()].map(grupo => ({
      questao: grupo[0].textoQuestao, dimensao: grupo[0].dimensao, area: grupo[0].area,
      media: mediaQuestoes(grupo), conceito: conceito(mediaQuestoes(grupo)),
      porSemestre: semestres.map(s => { const rs = grupo.filter(r => r.semestre === s); return rs.length ? mediaQuestoes(rs) : null; }),
    })).sort((a, b) => a.questao.localeCompare(b.questao)),
    prioridades: areasParaAcao(rows),
  };
}