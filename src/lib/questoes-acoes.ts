import { conceito, mediaQuestoes, type LinhaResultado } from './medidas';
import { areasParaAcao, eixoDaArea } from './storytelling-discentes';

/** Abaixo de "Bom": Atende Parcialmente, Regular e Muito Ruim. */
const LIMITE_BOM = 4.1;
export type PublicoQuestoes = 'Discentes' | 'Docentes' | 'Colaborador';

export const COLUNAS_QUESTOES_ACOES = ['Ação', 'Eixo', 'Dimensão', 'Área', 'Setores', 'Meta', 'Responsável', 'Status', '% Progresso', 'Prazo',
  'Questão', 'Média', 'Conceito', 'Semestre', 'Público'] as const;
export const COLUNAS_PRIORIDADES_ACOES = ['Média da área', 'Conceito da área'] as const;
export type LinhaPlanilhaAcao = Record<(typeof COLUNAS_QUESTOES_ACOES)[number], string | number> &
  Partial<Record<(typeof COLUNAS_PRIORIDADES_ACOES)[number], string | number>>;

export interface AcaoImportada {
  nome: string; eixo: string; dimensao: string; area: string; setores: string; meta: string; responsavel: string;
  status: 'nao_iniciada' | 'em_andamento' | 'concluida'; percentual_progresso: number; prazo: string;
}

const dataBr = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
const fmt = (n: number) => n.toFixed(2).replace('.', ',');

/**
 * Questões do semestre mais recente dos dados filtrados cuja média ficou em Atende Parcialmente ou abaixo,
 * por curso/setor, já com todos os campos obrigatórios de uma ação preenchidos.
 */
export function questoesParaAcoes(rows: LinhaResultado[], publico: PublicoQuestoes, hoje = new Date()): LinhaPlanilhaAcao[] {
  // Colaborador segue a seção 4 do PDF: todas as evidências das áreas prioritárias,
  // no recorte completo dos filtros, não apenas questões baixas do último semestre.
  if (publico === 'Colaborador') {
    const semestre = [...new Set(rows.map(r => String(r.semestre)))].sort().join(', ');
    const prazo = new Date(hoje); prazo.setDate(prazo.getDate() + 90);
    return areasParaAcao(rows.map(r => ({ ...r, professor: '' }))).flatMap(p =>
      p.evidencias.map(e => ({
        'Ação': `Melhorar: ${e.questao}`,
        'Eixo': p.area || p.dimensao || 'Sem Eixo',
        'Dimensão': p.dimensao, 'Área': p.area, 'Setores': p.curso,
        'Meta': `Elevar a média da área de ${fmt(p.media)} (${p.conceito}) para Bom (4,10 ou mais) — ${publico} ${semestre}`,
        'Responsável': 'A definir', 'Status': 'Não iniciada', '% Progresso': 0, 'Prazo': dataBr(prazo),
        'Questão': e.questao, 'Média': e.media, 'Conceito': conceito(e.media),
        'Semestre': semestre, 'Público': publico,
        'Média da área': p.media, 'Conceito da área': p.conceito,
      })));
  }
  const semestre = rows.map(r => String(r.semestre)).sort().pop();
  if (!semestre) return [];
  const grupos = new Map<string, LinhaResultado[]>();
  rows.filter(r => String(r.semestre) === semestre).forEach(r => {
    const chave = [r.curso, r.dimensao, r.area, r.textoQuestao].join('\u0001');
    grupos.set(chave, [...(grupos.get(chave) || []), r]);
  });
  const prazo = new Date(hoje); prazo.setDate(prazo.getDate() + 90);
  return [...grupos.values()].map(g => ({ r: g[0], media: mediaQuestoes(g) }))
    .filter(({ media }) => media > 0 && media < LIMITE_BOM)
    .sort((a, b) => a.media - b.media || String(a.r.curso).localeCompare(String(b.r.curso)))
    .map(({ r, media }) => ({
      'Ação': `Melhorar: ${r.textoQuestao}`,
      'Eixo': eixoDaArea(r.area) || r.area || r.dimensao || 'Sem Eixo',
      'Dimensão': r.dimensao || '',
      'Área': r.area || '',
      'Setores': r.curso || '',
      'Meta': `Elevar a média de ${fmt(media)} (${conceito(media)}) para Bom (4,10 ou mais) — ${publico} ${semestre}`,
      'Responsável': 'A definir',
      'Status': 'Não iniciada',
      '% Progresso': 0,
      'Prazo': dataBr(prazo),
      'Questão': r.textoQuestao,
      'Média': media,
      'Conceito': conceito(media),
      'Semestre': semestre,
      'Público': publico,
    }));
}

const texto = (v: unknown) => String(v ?? '').trim();

/** A planilha exportada de Resultados é reconhecida pelas colunas próprias. */
export const ehPlanilhaQuestoes = (linhas: Record<string, unknown>[]) =>
  linhas.length > 0 && ['Ação', 'Questão', 'Conceito', 'Setores'].every(c => c in linhas[0]);

function prazoIso(v: unknown): string {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'number') return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);
  const s = texto(v);
  const br = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (br) return `${br[3]}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}`;
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : '';
}

export const chaveAcao = (a: { nome: string; setores: string; dimensao?: string | null; area: string }) =>
  [a.nome, a.setores, a.dimensao || '', a.area].map(v => texto(v).toLowerCase()).join('\u0001');

/** Converte a planilha em ações, sem repetir as que já existem (mesma ação, setor, dimensão e área). */
export function acoesDaPlanilha(linhas: Record<string, unknown>[], existentes: string[] = [], hoje = new Date()) {
  const vistos = new Set(existentes);
  const novas: AcaoImportada[] = [];
  let repetidas = 0;
  linhas.forEach(l => {
    const nome = texto(l['Ação']);
    if (!nome) return;
    const st = texto(l['Status']).toLowerCase();
    const prog = Number(String(l['% Progresso'] ?? 0).replace('%', '').replace(',', '.'));
    const acao: AcaoImportada = {
      nome, eixo: texto(l['Eixo']) || texto(l['Área']) || 'Sem Eixo', dimensao: texto(l['Dimensão']), area: texto(l['Área']),
      setores: texto(l['Setores']), meta: texto(l['Meta']), responsavel: texto(l['Responsável']) || 'A definir',
      status: st.includes('andamento') ? 'em_andamento' : st.includes('conclu') ? 'concluida' : 'nao_iniciada',
      percentual_progresso: isNaN(prog) ? 0 : Math.min(100, Math.max(0, Math.round(prog))),
      prazo: prazoIso(l['Prazo']) || hoje.toISOString().slice(0, 10),
    };
    const chave = chaveAcao(acao);
    if (vistos.has(chave)) { repetidas++; return; }
    vistos.add(chave); novas.push(acao);
  });
  return { novas, repetidas };
}
