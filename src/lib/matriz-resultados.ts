import { mediaQuestoes, type LinhaResultado } from './medidas';
import { departamentoSemSigla } from './departamentos';

/** Seção sem a sigla final ("GERÊNCIA ACADÊMICA - GAC" e "GERÊNCIA ACADÊMICA" são a mesma seção). */
const chaveSecao = (v: string) => v.trim().replace(/\s+-\s+[A-Z]{2,6}$/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').toUpperCase();
/** Área realmente avaliada: quando a planilha repete a seção de quem respondeu no campo área, não há área. */
export const areaAvaliada = (r: LinhaResultado) => chaveSecao(r.area) === chaveSecao(r.curso) ? '' : r.area.trim();

/** Agrupamentos do quadro de colaboradores: uma coluna por seção (com ou sem sigla) e, por dimensão,
 * a única área que os próprios dados informam; sem área informada em nenhum semestre, fica vazio. */
export function chavesColaborador(rows: LinhaResultado[]) {
  const rotulos = new Map<string, string>(), areas = new Map<string, Set<string>>();
  rows.forEach(r => {
    const k = chaveSecao(r.curso);
    if (!rotulos.has(k)) rotulos.set(k, departamentoSemSigla(r.curso));
    const a = areaAvaliada(r);
    if (a) areas.set(r.dimensao.trim(), (areas.get(r.dimensao.trim()) ?? new Set<string>()).add(a));
  });
  return {
    coluna: (r: LinhaResultado) => rotulos.get(chaveSecao(r.curso)) ?? departamentoSemSigla(r.curso),
    linha: (r: LinhaResultado) => {
      const a = areaAvaliada(r), doGrupo = areas.get(r.dimensao.trim());
      return a || (doGrupo?.size === 1 ? [...doGrupo][0] : '');
    },
  };
}

/** Matriz por dimensão/área e curso ou seção, sem classificar áreas ausentes; `linha` troca o agrupamento da segunda coluna. */
export function matrizResultados(rows: LinhaResultado[], linha?: (r: LinhaResultado) => string, coluna?: (r: LinhaResultado) => string) {
  const col = (r: LinhaResultado) => (coluna ? coluna(r) : r.curso).trim();
  const colunas = [...new Set(rows.map(col).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const media = (linhas: LinhaResultado[]) => linhas.some(r => r.media > 0) ? mediaQuestoes(linhas) : null;
  const grupos = new Map<string, Map<string, LinhaResultado[]>>();
  rows.forEach(r => {
    const dimensao = r.dimensao.trim() || 'Dimensão não informada';
    const area = linha ? linha(r).trim() : r.area.trim() || 'Área não informada';
    const areas = grupos.get(dimensao) ?? new Map<string, LinhaResultado[]>();
    const linhas = areas.get(area) ?? [];
    linhas.push(r);
    areas.set(area, linhas);
    grupos.set(dimensao, areas);
  });
  const dimensoes = [...grupos].sort(([a], [b]) => a.localeCompare(b)).map(([dimensao, areas]) => ({
    dimensao,
    media: media([...areas.values()].flat()),
    areas: [...areas].sort(([a], [b]) => a.localeCompare(b)).map(([area, linhas]) => ({
      area, media: media(linhas), porColuna: colunas.map(c => media(linhas.filter(r => col(r) === c))),
    })),
  }));
  return { colunas, dimensoes, mediasColunas: colunas.map(c => media(rows.filter(r => col(r) === c))), mediaGeral: media(rows) };
}