import * as XLSX from 'xlsx';
import { z } from 'zod';
import { departamentoSemSigla } from './departamentos';

export const COLUNAS_SUGESTOES = ['NOME_CURSO', 'NIVEL', 'DIMENSAO', 'AREA', 'CODIGO_TURMA', 'CODIGO_PROVA', 'NOME_PROVA', 'CODIGO_QUESTAO', 'TEXTO_QUESTAO', 'DISCIPLINA_AVALIADA', 'PROFESSOR_AVALIADO', 'COORDENADOR_AVALIADO', 'SUGESTAO'] as const;
export type LinhaSugestao = Record<Lowercase<typeof COLUNAS_SUGESTOES[number]>, string>;
const textoSugestao = z.string().trim().min(1, 'Sugestão vazia');
const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();

/** Impede que comentários sejam enviados ao fluxo quantitativo e virem médias zeradas. */
export function ehPlanilhaSugestoes(nomeArquivo: string, colunas: string[]) {
  return normalizar(nomeArquivo).includes('SUGEST') || colunas.some(c => normalizar(c) === 'SUGESTAO');
}

/** Mesma sugestão só é repetida quando todo o contexto de avaliação coincide. */
export function sugestoesUnicas<T extends Partial<LinhaSugestao> & { semestre?: string }>(rows: T[]): T[] {
  const vistos = new Set<string>();
  return rows.filter(row => {
    const chave = JSON.stringify([row.semestre?.trim() ?? '', ...COLUNAS_SUGESTOES.map(c => String(row[c.toLowerCase() as keyof LinhaSugestao] ?? '').trim())]);
    if (vistos.has(chave)) return false;
    vistos.add(chave);
    return true;
  });
}

export function converterSugestoes(rows: Record<string, unknown>[], mapping: Record<string, string>, perfil?: string): LinhaSugestao[] {
  return sugestoesUnicas(rows.map(row => {
    const result = Object.fromEntries(COLUNAS_SUGESTOES.map(c => [c.toLowerCase(), String(row[mapping[c] || c] ?? '').trim()])) as LinhaSugestao;
    if (perfil === 'colaborador') {
      result.nome_curso = departamentoSemSigla(result.nome_curso);
      result.area = departamentoSemSigla(result.area);
    }
    return result;
  }).filter(row => textoSugestao.safeParse(row.sugestao).success));
}

export async function lerArquivoSugestoes(file: File) {
  const csv = /\.(csv|txt)$/i.test(file.name);
  const workbook = XLSX.read(csv ? await file.text() : await file.arrayBuffer(), { type: csv ? 'string' : 'array' });
  const name = workbook.SheetNames[0];
  const sheet = name ? workbook.Sheets[name] : undefined;
  if (!sheet) throw new Error('Arquivo sem planilha');
  const grid = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '', raw: false });
  const columns = (grid[0] || []).map(c => String(c).trim());
  const rows = grid.slice(1).filter(r => r.some(v => String(v).trim())).map(r => Object.fromEntries(columns.map((c, i) => [c, r[i] ?? ''])));
  const mapping = Object.fromEntries(COLUNAS_SUGESTOES.map(c => [c, columns.find(h => normalizar(h) === normalizar(c)) || '']));
  return { columns, rows, mapping };
}