import { conceito, mediaHierarquica, mediaQuestoes, type LinhaResultado } from './medidas';
import { normalizarNome } from './professores-emails';

export type LinhaProfessor = LinhaResultado & { professor?: string | null; disciplina?: string | null };

/** Uma folha do modelo: um professor em uma disciplina de um curso e semestre. */
export interface FolhaProfessor {
  semestre: string;
  curso: string;
  disciplina: string;
  questoes: { questao: string; media: number }[];
  media: number;
  conceito: string;
  sigla: string;
}

export interface ResultadoProfessor {
  professor: string;
  /** E-mail do cadastro de professores; vazio quando o nome não tem e-mail cadastrado. */
  email: string;
  folhas: FolhaProfessor[];
  media: number;
  sigla: string;
}

const SIGLAS: Record<string, string> = {
  Excelente: 'E', Bom: 'B', 'Atende Parcialmente': 'AP', Regular: 'RE', 'Muito Ruim': 'MR',
};
export const siglaConceito = (media: number) => SIGLAS[conceito(media)] ?? 'N/A';

/** Um arquivo por professor, disciplina e curso, mantendo todos os semestres filtrados. */
export function arquivosPorProfessor(rows: LinhaProfessor[], cadastro: { nome: string; email: string | null }[]): ResultadoProfessor[] {
  const grupos = new Map<string, LinhaProfessor[]>();
  rows.forEach(r => {
    const chave = JSON.stringify([r.professor, r.disciplina, r.curso]);
    const grupo = grupos.get(chave) ?? [];
    grupo.push(r);
    grupos.set(chave, grupo);
  });
  return [...grupos.values()].flatMap(grupo => resultadosPorProfessor(grupo, cadastro))
    .sort((a, b) => a.professor.localeCompare(b.professor, 'pt-BR') || a.folhas[0].curso.localeCompare(b.folhas[0].curso, 'pt-BR') || a.folhas[0].disciplina.localeCompare(b.folhas[0].disciplina, 'pt-BR'));
}

/** Remove o que não pode aparecer em nome de arquivo ou pasta. */
export const nomeSeguro = (valor: string) => valor.trim().replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').replace(/\s+/g, ' ').replace(/[. ]+$/g, '');

export function nomeArquivoProfessor(resultado: ResultadoProfessor): string {
  const folha = resultado.folhas[0];
  return [resultado.email || `sem-email-${resultado.professor}`, folha?.disciplina || 'disciplina-nao-informada', folha?.curso || 'curso-nao-informado']
    .map(nomeSeguro).join('_') + '.pdf';
}

export interface ArquivoCurso { pasta: string; nome: string; resultado: ResultadoProfessor }

/** Uma pasta por curso, sem que dois arquivos da mesma pasta tenham o mesmo nome; serve a qualquer tipo de PDF baixado em massa. */
export function pastasPorCurso<T>(itens: T[], curso: (item: T) => string, arquivo: (item: T) => string): { pasta: string; nome: string; item: T }[] {
  const usados = new Set<string>();
  return itens.map(item => {
    const pasta = nomeSeguro(curso(item) ?? '') || 'Curso não informado';
    const base = arquivo(item).replace(/\.pdf$/, '');
    let nome = `${base}.pdf`;
    for (let n = 2; usados.has(`${pasta}/${nome}`.toLowerCase()); n++) nome = `${base} (${n}).pdf`;
    usados.add(`${pasta}/${nome}`.toLowerCase());
    return { pasta, nome, item };
  });
}

/** Download em massa por professor: uma pasta por curso, com nomes únicos. */
export function arquivosPorCurso(resultados: ResultadoProfessor[]): ArquivoCurso[] {
  return pastasPorCurso(resultados, r => r.folhas[0]?.curso ?? '', nomeArquivoProfessor)
    .map(({ pasta, nome, item }) => ({ pasta, nome, resultado: item }));
}

/**
 * Monta, a partir do recorte já filtrado no painel, o resultado de cada professor com as mesmas medidas CPA.
 * Linhas sem professor não geram folha; o e-mail vem do cadastro pelo nome normalizado.
 */
export function resultadosPorProfessor(
  rows: LinhaProfessor[], cadastro: { nome: string; email: string | null }[],
): ResultadoProfessor[] {
  const emails = new Map(cadastro.map(p => [normalizarNome(p.nome), (p.email ?? '').trim()]));
  const professores = new Map<string, Map<string, LinhaProfessor[]>>();
  rows.forEach(r => {
    const professor = String(r.professor ?? '').trim();
    if (!professor) return;
    const folhas = professores.get(professor) ?? new Map<string, LinhaProfessor[]>();
    const chave = [r.semestre, r.curso, String(r.disciplina ?? '').trim()].join('\u0000');
    folhas.set(chave, [...(folhas.get(chave) ?? []), r]);
    professores.set(professor, folhas);
  });
  return [...professores.entries()].map(([professor, folhas]) => {
    const todas = [...folhas.values()].flat();
    const media = mediaHierarquica(todas);
    return {
      professor,
      email: emails.get(normalizarNome(professor)) ?? '',
      media,
      sigla: siglaConceito(media),
      folhas: [...folhas.values()].map(grupo => {
        const questoes = new Map<string, LinhaProfessor[]>();
        grupo.forEach(r => questoes.set(r.textoQuestao, [...(questoes.get(r.textoQuestao) ?? []), r]));
        const m = mediaHierarquica(grupo);
        return {
          semestre: grupo[0].semestre, curso: grupo[0].curso, disciplina: String(grupo[0].disciplina ?? '').trim(),
          questoes: [...questoes.entries()].map(([questao, rs]) => ({ questao, media: mediaQuestoes(rs) }))
            .sort((a, b) => a.questao.localeCompare(b.questao, 'pt-BR')),
          media: m, conceito: conceito(m), sigla: siglaConceito(m),
        };
      }).sort((a, b) => b.semestre.localeCompare(a.semestre) || a.curso.localeCompare(b.curso, 'pt-BR') || a.disciplina.localeCompare(b.disciplina, 'pt-BR')),
    };
  }).sort((a, b) => a.professor.localeCompare(b.professor, 'pt-BR'));
}
