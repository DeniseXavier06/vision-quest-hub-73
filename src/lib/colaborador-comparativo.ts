import type { LinhaResultado } from './medidas';
import { mediaQuestoes } from './medidas';

export type LinhaMediaComparativa = {
  fullName: string;
  name: string;
  media: number;
  [semestre: string]: string | number | null;
};

/** Mantém uma média geral e uma média independente para cada semestre do recorte. */
export function mediasPorSemestre(
  rows: LinhaResultado[],
  semestres: string[],
  chave: (row: LinhaResultado) => string,
): LinhaMediaComparativa[] {
  const grupos = new Map<string, LinhaResultado[]>();
  rows.forEach((row) => {
    const nome = chave(row).trim();
    if (!nome || row.media <= 0) return;
    grupos.set(nome, [...(grupos.get(nome) ?? []), row]);
  });

  return [...grupos.entries()].map(([fullName, linhas]) => {
    const item: LinhaMediaComparativa = {
      fullName,
      name: fullName.length > 25 ? `${fullName.substring(0, 25)}…` : fullName,
      media: mediaQuestoes(linhas),
    };
    semestres.forEach((semestre) => {
      const doSemestre = linhas.filter((row) => row.semestre === semestre);
      item[semestre] = doSemestre.length ? mediaQuestoes(doSemestre) : null;
    });
    return item;
  }).sort((a, b) => b.media - a.media || a.fullName.localeCompare(b.fullName, 'pt-BR'));
}

const RESPOSTAS = [
  ['Excelente', 'excelente'],
  ['Bom', 'bom'],
  ['Regular', 'regular'],
  ['Atende Parc.', 'atendeParcialmente'],
  ['Muito Ruim', 'muitoRuim'],
] as const;

/** Uma coluna de respostas por semestre, sem somar períodos diferentes na mesma série. */
export function respostasPorSemestre(rows: LinhaResultado[], semestres: string[]) {
  return RESPOSTAS.map(([name, campo]) => {
    const item: Record<string, string | number> = { name };
    semestres.forEach((semestre) => {
      item[semestre] = rows.reduce((total, row) => total + (row.semestre === semestre ? row[campo] || 0 : 0), 0);
    });
    return item;
  }).filter((item) => semestres.some((semestre) => Number(item[semestre]) > 0));
}

/** Compara a quantidade de registros de cada conceito sem misturar os semestres. */
export function conceitosPorSemestre<T extends LinhaResultado & { conceito?: string }>(rows: T[], semestres: string[]) {
  const ordem = ['E', 'B', 'AP', 'RE', 'MR'];
  const presentes = new Set(rows.map((row) => row.conceito).filter((valor): valor is string => Boolean(valor)));
  const conceitos = [...ordem.filter((item) => presentes.has(item)), ...[...presentes].filter((item) => !ordem.includes(item)).sort()];
  return conceitos.map((name) => {
    const item: Record<string, string | number> = { name };
    semestres.forEach((semestre) => {
      item[semestre] = rows.filter((row) => row.semestre === semestre && row.conceito === name).length;
    });
    return item;
  });
}
