import { conceito, percFavoravel, mediaQuestoes, type LinhaResultado } from './medidas';

export type PublicoDivulgacao = 'discentes' | 'docentes' | 'colaboradores';
export const ROTULO_PUBLICO: Record<PublicoDivulgacao, string> = { discentes: 'Alunos', docentes: 'Professores', colaboradores: 'Colaboradores' };
/** Abaixo de 4,10 o conceito deixa de ser "Bom": a área entra em plano de ação. */
export const LIMITE_PLANO_ACAO = 4.1;

/** Modalidade dos níveis efetivamente incluídos no PDF, sem inferir pelo nome do curso. */
export function modalidadeRelatorio(rows: Pick<LinhaResultado, 'nivel'>[]): string {
  const niveis = rows.map(r => r.nivel.trim().toLowerCase()).filter(Boolean);
  const ead = niveis.some(n => /\bead\b/.test(n));
  const presencial = niveis.some(n => /^(alunos?|professor(?:es)?|presencial)$/.test(n));
  if (ead && presencial) return 'Cursos Presenciais e EAD';
  if (ead) return 'Cursos EAD';
  if (presencial) return 'Cursos Presenciais';
  return 'Nível não informado';
}


export interface ItemDivulgacao { dimensao: string; nome: string; /** Nome sem ambiguidade para gráfico e análise. */ rotulo: string; media: number | null; porColuna: (number | null)[] }

const round2 = (n: number) => Math.round(n * 100) / 100;
const mediaDe = (valores: (number | null)[]) => {
  const v = valores.filter((x): x is number => x != null);
  return v.length ? round2(v.reduce((a, b) => a + b, 0) / v.length) : null;
};
const fmt = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Quadro de divulgação: dimensão → área × curso/departamento, com média das áreas em cada total (média hierárquica da CPA).
 * `linha`/`coluna` trocam os agrupamentos (colaboradores); linha vazia faz a própria dimensão ser o item avaliado. */
export function dadosDivulgacao(rows: LinhaResultado[], chaves: { linha?: (r: LinhaResultado) => string; coluna?: (r: LinhaResultado) => string; /** Média geral do painel da aba, para o PDF repetir o cartão da tela. */ geral?: (rows: LinhaResultado[]) => number } = {}) {
  const col = (r: LinhaResultado) => (chaves.coluna ? chaves.coluna(r) : r.curso).trim();
  const lin = (r: LinhaResultado) => (chaves.linha ? chaves.linha(r) : r.area).trim();
  const colunas = [...new Set(rows.map(col).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const media = (linhas: LinhaResultado[]) => linhas.some(r => r.media > 0) ? mediaQuestoes(linhas) : null;
  const grupos = new Map<string, Map<string, LinhaResultado[]>>();
  rows.forEach(r => {
    const dimensao = r.dimensao.trim() || 'Dimensão não informada';
    const itens = grupos.get(dimensao) ?? new Map<string, LinhaResultado[]>();
    itens.set(lin(r), [...(itens.get(lin(r)) ?? []), r]);
    grupos.set(dimensao, itens);
  });
  const dimensoes = [...grupos].sort(([a], [b]) => a.localeCompare(b)).map(([dimensao, itens]) => {
    const lista: ItemDivulgacao[] = [...itens].sort(([a], [b]) => a.localeCompare(b)).map(([nome, linhas]) => ({
      dimensao, nome: nome || dimensao, rotulo: nome || dimensao, media: media(linhas), porColuna: colunas.map(c => media(linhas.filter(r => col(r) === c))),
    }));
    return { dimensao, media: mediaDe(lista.map(i => i.media)), itens: lista };
  });
  const itens = dimensoes.flatMap(d => d.itens);
  // A mesma área em dimensões diferentes (colaboradores) é identificada pela dimensão.
  dimensoes.forEach(d => d.itens.forEach(i => {
    if (itens.filter(o => o.nome === i.nome).length > 1) i.rotulo = d.itens.length === 1 ? d.dimensao : `${d.dimensao} – ${i.nome}`;
  }));
  const avaliados = itens.filter((i): i is ItemDivulgacao & { media: number } => i.media != null).sort((a, b) => b.media - a.media || a.rotulo.localeCompare(b.rotulo));
  const melhores = avaliados.slice(0, 3);
  const mediaGeral = chaves.geral ? (rows.some(r => r.media > 0) ? chaves.geral(rows) : null) : mediaDe(itens.map(i => i.media));
  return {
    semestres: [...new Set(rows.map(r => r.semestre))].sort(),
    colunas, dimensoes, itens,
    /** Sem área informada em nenhuma linha, o quadro tem só a coluna da dimensão. */
    semArea: dimensoes.every(d => d.itens.length === 1 && d.itens[0].nome === d.dimensao),
    mediasColunas: colunas.map((_, j) => mediaDe(itens.map(i => i.porColuna[j]))),
    mediaGeral, conceitoGeral: mediaGeral == null ? '--' : conceito(mediaGeral), favoravel: percFavoravel(rows),
    melhores,
    /** Os três menores, do pior para o melhor, sem repetir quem já está entre os melhores. */
    piores: avaliados.slice(3).slice(-3).reverse(),
    planoAcao: avaliados.filter(i => i.media < LIMITE_PLANO_ACAO).reverse(),
  };
}

export type DadosDivulgacao = ReturnType<typeof dadosDivulgacao>;

/** Texto da seção "Análise", escrito só a partir dos números do quadro. */
export function analiseDivulgacao(d: DadosDivulgacao, publico: PublicoDivulgacao): string[] {
  if (d.mediaGeral == null) return ['Não há avaliações no recorte selecionado.'];
  const quem = ROTULO_PUBLICO[publico].toLowerCase();
  const item = d.semArea ? 'dimensão' : 'área';
  const itensPlural = d.semArea ? 'dimensões' : 'áreas';
  const lista = (itens: ItemDivulgacao[]) => itens.map(i => `${i.rotulo} (${fmt(i.media!)})`).join(', ');
  const positivo = d.mediaGeral >= LIMITE_PLANO_ACAO;
  const textos = [
    `A avaliação dos ${quem} apresentou resultado geral ${positivo ? 'positivo' : 'que requer atenção'}, com média ${fmt(d.mediaGeral)} e ${d.favoravel.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% de respostas favoráveis (Excelente ou Bom).`,
    `Melhores resultados: ${lista(d.melhores)}.`,
  ];
  if (d.piores.length) textos.push(`Menores resultados: ${lista(d.piores)}.`);
  textos.push(d.planoAcao.length
    ? `Plano de ação: ${d.planoAcao.length === 1 ? `a ${item} que ficou` : `as ${itensPlural} que ficaram`} abaixo de ${fmt(LIMITE_PLANO_ACAO)} (conceito inferior a Bom) e ${d.planoAcao.length === 1 ? 'precisa' : 'precisam'} de plano de ação: ${lista(d.planoAcao)}.`
    : `Plano de ação: nenhuma ${item} ficou abaixo de ${fmt(LIMITE_PLANO_ACAO)}; não há ${item} com plano de ação obrigatório${d.piores.length ? ', recomendando-se acompanhar os menores resultados' : ''}.`);
  textos.push(`A média geral dos '${ROTULO_PUBLICO[publico]} avaliando a Instituição' foi de ${fmt(d.mediaGeral)}, o que corresponde ao conceito '${d.conceitoGeral.toUpperCase()}'.`);
  return textos;
}
