import { conceito, mediaHierarquica, mediaQuestoes, percFavoravel, type LinhaResultado } from './medidas';
import { chavesColaborador } from './matriz-resultados';
import { LIMITE_PLANO_ACAO, modalidadeRelatorio } from './divulgacao-resultados';

export type PublicoFeedback = 'colaborador' | 'discentes' | 'docentes';
export interface MediaFeedback { nome: string; media: number; anterior: number | null }
export interface DimensaoFeedback {
  dimensao: string; media: number; conceito: string; anterior: number | null; variacao: number | null;
  departamentos: MediaFeedback[];
  todasQuestoes: { questao: string; media: number }[];
  /** Questões da dimensão abaixo de 4,10, da menor para a maior. */
  questoes: { questao: string; media: number }[];
}
export interface EixoFeedback {
  eixo: string; media: number; conceito: string; anterior: number | null; variacao: number | null;
  dimensoes: DimensaoFeedback[]; departamentos: MediaFeedback[];
}

const round2 = (n: number) => Math.round(n * 100) / 100;
export const fmtMedia = (n: number | null) => n == null ? '–' : n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const variacaoDe = (atual: number, anterior: number | null) => anterior == null ? null : round2(atual - anterior);
export const SEM_EIXO = 'Eixo não informado';
export const nomeEixo = (eixo: string) => eixo.replace(/^eixo\s*(\d+\s*)?[-–:]\s*/i, '').trim() || eixo;

/** Dados do Relatório de Autoavaliação – Feedback (Colaborador): o semestre mais recente do recorte, comparado ao
 * semestre anterior de `comparacao` (os mesmos filtros sem o de semestre). O eixo vem do próprio dado, pela regra do quadro. */
export function relatorioFeedback(rows: LinhaResultado[], comparacao: LinhaResultado[] = rows, publico: PublicoFeedback = 'colaborador') {
  const validas = rows.filter(r => r.media > 0);
  const base = comparacao.filter(r => r.media > 0);
  const semestre = [...new Set(validas.map(r => r.semestre))].sort().pop() ?? '';
  const anterior = [...new Set(base.map(r => r.semestre))].filter(s => s < semestre).sort().pop() ?? null;
  const colaborador = publico === 'colaborador';
  const chaves = chavesColaborador([...base, ...validas.filter(r => !base.includes(r))]);
  const coluna = colaborador ? chaves.coluna : (r: LinhaResultado) => r.curso.trim() || 'Curso não informado';
  const eixoDe = (r: LinhaResultado) => (colaborador ? chaves.linha(r) : r.dimensao).trim() || SEM_EIXO;
  const dimensaoDe = (r: LinhaResultado) => (colaborador ? r.dimensao : r.area).trim() || (colaborador ? 'Dimensão não informada' : 'Área não informada');
  const calcular = colaborador ? mediaQuestoes : mediaHierarquica;
  const atual = validas.filter(r => r.semestre === semestre);
  const antes = anterior ? base.filter(r => r.semestre === anterior) : [];
  const departamentos = [...new Set(atual.map(coluna))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const media = (l: LinhaResultado[]) => l.length ? calcular(l) : null;
  const porDepartamento = (a: LinhaResultado[], b: LinhaResultado[]): MediaFeedback[] => departamentos
    .map(nome => ({ nome, media: media(a.filter(r => coluna(r) === nome)), anterior: media(b.filter(r => coluna(r) === nome)) }))
    .filter((d): d is MediaFeedback => d.media != null);

  const eixos: EixoFeedback[] = [...new Set(atual.map(eixoDe))].sort((a, b) => a.localeCompare(b, 'pt-BR')).map(eixo => {
    const doEixo = atual.filter(r => eixoDe(r) === eixo), eixoAntes = antes.filter(r => eixoDe(r) === eixo);
    const dimensoes: DimensaoFeedback[] = [...new Set(doEixo.map(dimensaoDe))].sort((a, b) => a.localeCompare(b, 'pt-BR')).map(dimensao => {
      const a = doEixo.filter(r => dimensaoDe(r) === dimensao), b = eixoAntes.filter(r => dimensaoDe(r) === dimensao);
      const m = calcular(a), ant = media(b);
      const todasQuestoes = [...new Set(a.map(r => r.textoQuestao))]
        .map(questao => ({ questao, media: mediaQuestoes(a.filter(r => r.textoQuestao === questao)) }))
        .sort((x, y) => x.media - y.media || x.questao.localeCompare(y.questao));
      const questoes = todasQuestoes.filter(q => q.media < LIMITE_PLANO_ACAO);
      return { todasQuestoes, dimensao, media: m, conceito: conceito(m), anterior: ant, variacao: variacaoDe(m, ant), departamentos: porDepartamento(a, b), questoes };
    });
    const m = calcular(doEixo), ant = media(eixoAntes);
    return { eixo, media: m, conceito: conceito(m), anterior: ant, variacao: variacaoDe(m, ant), dimensoes, departamentos: porDepartamento(doEixo, eixoAntes) };
  });
  const mediaGeral = media(atual), mediaAnterior = media(antes);
  return {
    modalidade: colaborador ? '' : modalidadeRelatorio(atual),
    publico, semestre, anterior, departamentos, eixos,
    mediaGeral, conceitoGeral: mediaGeral == null ? '--' : conceito(mediaGeral),
    mediaAnterior, variacao: mediaGeral == null ? null : variacaoDe(mediaGeral, mediaAnterior),
    favoravel: percFavoravel(atual),
    mediasDepartamentos: porDepartamento(atual, antes),
  };
}
export type RelatorioFeedback = ReturnType<typeof relatorioFeedback>;

export interface TextoFeedback { paragrafos: string[]; recomendacoes: string[]; planoAcao?: string }

const lista = (itens: string[]) => itens.length <= 1 ? itens.join('') : `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`;
const comMedia = (i: { nome: string; media: number }) => `${i.nome} (${fmtMedia(i.media)})`;
const ordenar = <T extends { media: number; nome: string }>(itens: T[]) => [...itens].sort((a, b) => b.media - a.media || a.nome.localeCompare(b.nome, 'pt-BR'));
/** "Queda de 0,10", "Aumento de 0,02" ou "Estável", como no cartão Resultado Semestral do modelo. */
export const resultadoSemestral = (v: number | null) => v == null ? 'Sem semestre anterior' : v === 0 ? 'Estável' : `${v < 0 ? 'Queda' : 'Aumento'} de ${fmtMedia(Math.abs(v))}`;
const tendencia = (v: number | null, anterior: string | null, media: number | null) => v == null || !anterior ? ''
  : v === 0 ? ` O resultado manteve-se estável em relação a ${anterior} (${fmtMedia(media)}).`
  : ` Em relação a ${anterior} (${fmtMedia(media)}), houve ${v < 0 ? 'queda' : 'aumento'} de ${fmtMedia(Math.abs(v))}.`;
const percepcao = (m: number) => m >= 4.7 ? 'excelente' : m >= LIMITE_PLANO_ACAO ? 'positiva' : m >= 3.1 ? 'parcialmente satisfatória' : 'crítica';

/** Análise de uma dimensão, escrita só a partir dos números do recorte. */
export function analiseDimensao(d: DimensaoFeedback, r: RelatorioFeedback): TextoFeedback {
  const deps = ordenar(d.departamentos), melhor = deps[0], pior = deps[deps.length - 1];
  const abaixo = deps.filter(x => x.media < LIMITE_PLANO_ACAO).reverse();
  const paragrafos = [`A percepção dos colaboradores na dimensão ${d.dimensao} é ${percepcao(d.media)} em ${r.semestre}, com média ${fmtMedia(d.media)} e conceito ${d.conceito}.${tendencia(d.variacao, r.anterior, d.anterior)}`];
  if (deps.length > 1) {
    paragrafos.push(`Os melhores resultados foram de ${lista(deps.slice(0, Math.min(2, deps.length - 1)).map(comMedia))}.`);
    paragrafos.push(`O menor desempenho da dimensão foi de ${comMedia(pior)}${pior.media < LIMITE_PLANO_ACAO ? ', abaixo do conceito Bom' : ', ainda dentro de um conceito satisfatório'}; a diferença entre a maior e a menor média é de ${fmtMedia(round2(melhor.media - pior.media))}.`);
  }
  const quedas = d.departamentos.filter(x => x.anterior != null && x.media - x.anterior <= -0.2).sort((a, b) => (a.media - a.anterior!) - (b.media - b.anterior!));
  if (quedas.length) paragrafos.push(`As maiores quedas frente a ${r.anterior} ocorreram em ${lista(quedas.slice(0, 3).map(x => `${x.nome} (de ${fmtMedia(x.anterior)} para ${fmtMedia(x.media)})`))}.`);
  if (d.questoes.length) paragrafos.push(`${d.questoes.length === 1 ? 'A questão' : 'As questões'} com média abaixo de ${fmtMedia(LIMITE_PLANO_ACAO)}: ${d.questoes.slice(0, 3).map(q => `“${q.questao}” (${fmtMedia(q.media)})`).join('; ')}.`);

  const recomendacoes: string[] = [];
  if (abaixo.length) recomendacoes.push(`Elaborar plano de ação com ${lista(abaixo.map(x => x.nome))}, definindo responsáveis, prazos e metas para alcançar média mínima de ${fmtMedia(LIMITE_PLANO_ACAO)}.`);
  if (d.questoes.length) recomendacoes.push(`Tratar com prioridade os pontos de menor avaliação da dimensão, começando por “${d.questoes[0].questao}”.`);
  if (d.variacao != null && d.variacao < 0) recomendacoes.push(`Investigar as causas da queda de ${fmtMedia(Math.abs(d.variacao))} em relação a ${r.anterior} e acompanhar a evolução no próximo ciclo.`);
  if (deps.length > 1 && melhor.media - pior.media >= 0.5) recomendacoes.push('Promover encontros entre os departamentos para reduzir a diferença entre a maior e a menor média.');
  if (deps.length > 1 && melhor.media >= LIMITE_PLANO_ACAO) recomendacoes.push(`Compartilhar as boas práticas de ${melhor.nome}, utilizando-a como referência para os demais departamentos.`);
  recomendacoes.push('Divulgar os resultados às equipes e manter o acompanhamento semestral da dimensão.');
  return {
    paragrafos: paragrafos.map(t => linguagemFeedback(t, r)), recomendacoes: recomendacoes.map(t => linguagemFeedback(t, r)),
    planoAcao: d.media < LIMITE_PLANO_ACAO ? `a dimensão ficou abaixo de ${fmtMedia(LIMITE_PLANO_ACAO)} e exige plano de ação institucional${abaixo.length ? `, com atenção a ${lista(abaixo.map(comMedia))}` : ''}.`
      : abaixo.length ? `${lista(abaixo.map(comMedia))} — ${abaixo.length === 1 ? 'demanda' : 'demandam'} atenção por ${abaixo.length === 1 ? 'ficar' : 'ficarem'} abaixo de ${fmtMedia(LIMITE_PLANO_ACAO)}.` : undefined,
  };
}

/** Análise de um eixo: comportamento das dimensões e dos departamentos. */
export function analiseEixo(e: EixoFeedback, r: RelatorioFeedback): TextoFeedback {
  const dims = ordenar(e.dimensoes.map(d => ({ ...d, nome: d.dimensao }))), deps = ordenar(e.departamentos);
  const paragrafos = [`O eixo ${nomeEixo(e.eixo)} obteve média ${fmtMedia(e.media)} em ${r.semestre}, conceito ${e.conceito}.${tendencia(e.variacao, r.anterior, e.anterior)}`];
  if (dims.length > 1) paragrafos.push(`A dimensão mais bem avaliada foi ${comMedia(dims[0])} e a de menor média foi ${comMedia(dims[dims.length - 1])}.`);
  const comAnterior = e.dimensoes.filter(d => d.variacao != null);
  if (comAnterior.length) {
    const cairam = comAnterior.filter(d => d.variacao! < 0), subiram = comAnterior.filter(d => d.variacao! > 0);
    paragrafos.push(`No comparativo entre ${r.anterior} e ${r.semestre}, ${cairam.length ? `${cairam.length === 1 ? 'recuou' : 'recuaram'} ${lista(cairam.map(d => `${d.dimensao} (${fmtMedia(d.variacao)})`))}` : 'nenhuma dimensão recuou'}${subiram.length ? ` e ${subiram.length === 1 ? 'avançou' : 'avançaram'} ${lista(subiram.map(d => `${d.dimensao} (+${fmtMedia(d.variacao)})`))}` : ''}.`);
  }
  if (deps.length > 1) paragrafos.push(`Entre os departamentos, ${comMedia(deps[0])} apresentou a maior média do eixo e ${comMedia(deps[deps.length - 1])}, a menor.`);
  const fracas = dims.filter(d => d.media < LIMITE_PLANO_ACAO).reverse(), depsAbaixo = deps.filter(d => d.media < LIMITE_PLANO_ACAO).reverse();
  const recomendacoes: string[] = [];
  if (fracas.length) recomendacoes.push(`Priorizar plano de ação para ${lista(fracas.map(comMedia))}, com média abaixo de ${fmtMedia(LIMITE_PLANO_ACAO)}.`);
  if (depsAbaixo.length) recomendacoes.push(`Apoiar ${lista(depsAbaixo.map(x => x.nome))} na definição de ações de melhoria para o eixo.`);
  if (e.variacao != null && e.variacao < 0) recomendacoes.push('Acompanhar as dimensões que recuaram para reverter a tendência de queda no próximo ciclo.');
  if (deps.length > 1) recomendacoes.push(`Valorizar e replicar as práticas de ${deps[0].nome}, departamento com melhor desempenho no eixo.`);
  recomendacoes.push('Reforçar a comunicação dos resultados e o alinhamento entre os departamentos.');
  return { paragrafos: paragrafos.map(t => linguagemFeedback(t, r)), recomendacoes: recomendacoes.map(t => linguagemFeedback(t, r)) };
}

/** Análise geral: fechamento do relatório com maior e menor dimensão e o que exige plano de ação. */
export function analiseGeral(r: RelatorioFeedback): string[] {
  if (r.mediaGeral == null) return ['Não há avaliações no recorte selecionado.'];
  const dims = ordenar(r.eixos.flatMap(e => e.dimensoes.map(d => ({ ...d, nome: d.dimensao }))));
  const eixos = ordenar(r.eixos.map(e => ({ nome: nomeEixo(e.eixo), media: e.media, conceito: e.conceito })));
  const conceitos = [...new Set(eixos.map(e => e.conceito))];
  const textos = [conceitos.length === 1
    ? `Com relação às médias gerais dos eixos, todos os resultados ficaram no conceito “${conceitos[0].toUpperCase()}”: ${lista(eixos.map(comMedia))}.`
    : `Com relação às médias gerais dos eixos, os resultados foram: ${lista(eixos.map(e => `${comMedia(e)}, conceito “${e.conceito.toUpperCase()}”`))}.`];
  if (dims.length > 1) textos.push(`A dimensão ${dims[0].nome} apresentou a maior média (${fmtMedia(dims[0].media)}) e a dimensão ${dims[dims.length - 1].nome}, a menor (${fmtMedia(dims[dims.length - 1].media)}).`);
  const fracas = dims.filter(d => d.media < LIMITE_PLANO_ACAO).reverse();
  const deps = ordenar(r.mediasDepartamentos).filter(d => d.media < LIMITE_PLANO_ACAO).reverse();
  textos.push(fracas.length || deps.length
    ? `Diante desse cenário, a comissão solicitará plano de ação específico para ${lista([...fracas.map(d => `a dimensão ${comMedia(d)}`), ...deps.map(d => `o departamento ${comMedia(d)}`)])}, com média abaixo de ${fmtMedia(LIMITE_PLANO_ACAO)}.`
    : `Nenhuma dimensão ou departamento ficou com média geral abaixo de ${fmtMedia(LIMITE_PLANO_ACAO)}; recomenda-se acompanhar os menores resultados para manter a evolução.`);
  if (r.variacao != null && r.anterior) textos.push(r.variacao === 0
    ? `A média geral manteve-se estável em relação a ${r.anterior} (${fmtMedia(r.mediaAnterior)}).`
    : `Em relação a ${r.anterior} (${fmtMedia(r.mediaAnterior)}), a média geral teve ${r.variacao < 0 ? 'queda' : 'aumento'} de ${fmtMedia(Math.abs(r.variacao))}.`);
  textos.push(`A média geral dos “Colaboradores avaliando a Instituição” em ${r.semestre} foi de ${fmtMedia(r.mediaGeral)}, o que corresponde ao conceito “${r.conceitoGeral.toUpperCase()}”, com ${r.favoravel.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% de respostas favoráveis.`);
  return textos.map(t => linguagemFeedback(t, r));
}

/** Vocabulário de cada público, mantendo a análise numérica compartilhada. */
export function linguagemFeedback(texto: string, r: RelatorioFeedback): string {
  if (r.publico === 'colaborador') return texto;
  return texto.replace(/Colaboradores/g, r.publico === 'discentes' ? 'Discentes' : 'Docentes')
    .replace(/colaboradores/g, r.publico === 'discentes' ? 'discentes' : 'docentes')
    .replace(/departamentos/g, 'cursos').replace(/departamento/g, 'curso')
    .replace(/dimensões/g, 'áreas').replace(/dimensão/g, 'área')
    .replace(/às equipes/g, 'à comunidade acadêmica')
    .replace(/a comissão solicitará plano de ação específico/g, 'recomenda-se a elaboração de plano de ação específico');
}
