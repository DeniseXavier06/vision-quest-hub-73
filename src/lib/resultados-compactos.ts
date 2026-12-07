import type { LinhaResultado } from './medidas';

export interface LinhaPerfil extends LinhaResultado {
  professor: string;
  disciplina: string;
}

/** Resposta compacta do banco: `d` guarda cada texto uma única vez e `r` referencia os textos por posição. */
export interface ResultadosCompactos {
  d: string[];
  r: number[][];
}

/** Reconstrói as linhas agregadas; `peso` preserva a média simples das linhas originais. */
export function expandirResultados(dados: ResultadosCompactos | null | undefined): LinhaPerfil[] {
  const d = dados?.d || [];
  const texto = (i: number) => String(d[i] ?? '');
  return (dados?.r || []).map(([semestre, nivel, curso, dimensao, area, textoQuestao, professor, disciplina,
    excelente, bom, atendeParcialmente, regular, muitoRuim, naoSeAplica, total, somaMedia, n]) => ({
    semestre: texto(semestre), nivel: texto(nivel), curso: texto(curso), dimensao: texto(dimensao), area: texto(area),
    textoQuestao: texto(textoQuestao), professor: texto(professor), disciplina: texto(disciplina),
    excelente: Number(excelente), bom: Number(bom), atendeParcialmente: Number(atendeParcialmente), regular: Number(regular),
    muitoRuim: Number(muitoRuim), naoSeAplica: Number(naoSeAplica), total: Number(total),
    media: Number(somaMedia) / Number(n), peso: Number(n),
  })) as LinhaPerfil[];
}
