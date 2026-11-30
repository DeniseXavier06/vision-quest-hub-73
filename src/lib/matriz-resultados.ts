import { mediaQuestoes, type LinhaResultado } from './medidas';

/** Matriz por dimensão/área e curso ou seção, sem classificar áreas ausentes. */
export function matrizResultados(rows: LinhaResultado[]) {
  const colunas = [...new Set(rows.map(r => r.curso.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const media = (linhas: LinhaResultado[]) => linhas.some(r => r.media > 0) ? mediaQuestoes(linhas) : null;
  const grupos = new Map<string, Map<string, LinhaResultado[]>>();
  rows.forEach(r => {
    const dimensao = r.dimensao.trim() || 'Dimensão não informada';
    const area = r.area.trim() || 'Área não informada';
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
      area, media: media(linhas), porColuna: colunas.map(c => media(linhas.filter(r => r.curso.trim() === c))),
    })),
  }));
  return { colunas, dimensoes, mediasColunas: colunas.map(c => media(rows.filter(r => r.curso.trim() === c))), mediaGeral: media(rows) };
}