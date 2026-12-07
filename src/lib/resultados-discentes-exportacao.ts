import { conceito, mediaHierarquica, mediaQuestoes, percFavoravel, totalRespostas, type LinhaResultado } from './medidas';
import { areasParaAcao } from './storytelling-discentes';

export interface FiltrosResultados {
  semestres: string[];
  campos: Partial<Record<'nivel' | 'curso' | 'dimensao' | 'area' | 'professor' | 'disciplina', string>>;
}

/** O painel e o PDF recebem exatamente o mesmo recorte. */
export function filtrarResultados<T extends LinhaResultado>(rows: T[], filtros: FiltrosResultados): T[] {
  return rows.filter(r => (!filtros.semestres.length || filtros.semestres.includes(r.semestre)) &&
    Object.entries(filtros.campos).every(([campo, valor]) => !valor || String(r[campo as keyof T]) === valor));
}

export type CampoGrupoPdf = 'curso' | 'dimensao' | 'area' | 'professor' | 'disciplina';
export type LinhaPdf = LinhaResultado & { professor?: string | null; disciplina?: string | null };

/** Agrupa pelo campo pedido com as mesmas medidas CPA do painel; linhas sem valor ficam em "(sem valor)". */
function agruparPdf(rows: LinhaPdf[], campo: CampoGrupoPdf) {
  const grupos = new Map<string, LinhaPdf[]>();
  rows.forEach(r => {
    const nome = String(r[campo] ?? '').trim() || '(sem valor)';
    grupos.set(nome, [...(grupos.get(nome) || []), r]);
  });
  return [...grupos.entries()].map(([nome, g]) => {
    const media = mediaHierarquica(g);
    return { nome, media, conceito: conceito(media), favoravel: percFavoravel(g), respostas: totalRespostas(g) };
  });
}

export function dadosPdfDiscentes(rows: LinhaPdf[], campos: CampoGrupoPdf[] = ['curso', 'dimensao', 'area']) {
  const resumo = (grupo: LinhaPdf[]) => {
    const media = mediaHierarquica(grupo);
    return { media, conceito: conceito(media), favoravel: percFavoravel(grupo), respostas: totalRespostas(grupo) };
  };
  const questoes = new Map<string, LinhaPdf[]>();
  rows.forEach(r => {
    const chave = r.textoQuestao;
    const grupo = questoes.get(chave) || [];
    grupo.push(r);
    questoes.set(chave, grupo);
  });
  const semestres = [...new Set(rows.map(r => r.semestre))].sort();
  return {
    geral: resumo(rows),
    semestres: semestres.map(semestre => ({ semestre, ...resumo(rows.filter(r => r.semestre === semestre)) })),
    grupos: campos.map(campo => ({ campo, dados: agruparPdf(rows, campo).sort((a, b) => b.media - a.media) })),
    questoes: [...questoes.values()].map(grupo => ({
      questao: grupo[0].textoQuestao, dimensao: grupo[0].dimensao, area: grupo[0].area,
      media: mediaQuestoes(grupo), conceito: conceito(mediaQuestoes(grupo)),
      porSemestre: semestres.map(s => { const rs = grupo.filter(r => r.semestre === s); return rs.length ? mediaQuestoes(rs) : null; }),
    })).sort((a, b) => a.questao.localeCompare(b.questao)),
    prioridades: areasParaAcao(rows.map(r => ({ ...r, professor: r.professor ?? '' }))),
  };
}
