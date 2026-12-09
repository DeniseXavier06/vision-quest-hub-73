import { describe, expect, it } from 'vitest';
import { filtrarResultados } from './resultados-discentes-exportacao';
import { arquivosPorCurso, arquivosPorProfessor, nomeArquivoProfessor, resultadosPorProfessor, siglaConceito, type LinhaProfessor } from './resultado-professor';

const base: LinhaProfessor = {
  semestre: '2025.2', nivel: 'Alunos', curso: 'Sistemas de Informação', dimensao: 'Avaliando o Professor', area: 'Estratégias de Ensino',
  textoQuestao: 'O professor é claro ao ministrar os conteúdos.', professor: 'Joranaide Alves Ramos', disciplina: 'Trabalho de Graduação II',
  media: 4.9, peso: 1, excelente: 9, bom: 1, atendeParcialmente: 0, regular: 0, muitoRuim: 0, naoSeAplica: 0, total: 10,
};
const cadastro = [{ nome: 'JORANAIDE ALVES RAMOS', email: 'joranaide.ramos@unirios.edu.br' }, { nome: 'Outro Professor', email: null }];

describe('resultado por professor', () => {
  it('nomeia o PDF com email_disciplina_curso', () => {
    const [r] = arquivosPorProfessor([base], cadastro);
    expect(nomeArquivoProfessor(r)).toBe('joranaide.ramos@unirios.edu.br_Trabalho de Graduação II_Sistemas de Informação.pdf');
  });
  it('separa arquivos por disciplina e curso sem perder os semestres selecionados', () => {
    const arquivos = arquivosPorProfessor([base, { ...base, semestre: '2026.2' }, { ...base, disciplina: 'Banco de Dados' }, { ...base, curso: 'Direito' }], cadastro);
    expect(arquivos).toHaveLength(3);
    const trabalho = arquivos.find(r => r.folhas[0].curso === base.curso && r.folhas[0].disciplina === base.disciplina)!;
    expect(trabalho.folhas.map(f => f.semestre)).toEqual(['2026.2', '2025.2']);
    expect(trabalho.media).toBe(4.9);
    expect(new Set(arquivos.map(nomeArquivoProfessor)).size).toBe(3);
  });
  it('no download em massa, cada curso vira uma pasta com os PDFs dos seus professores', () => {
    const arquivos = arquivosPorCurso(arquivosPorProfessor([base, { ...base, disciplina: 'Banco de Dados' }, { ...base, curso: 'Direito' }], cadastro));
    expect(arquivos.map(a => a.pasta).sort()).toEqual(['Direito', 'Sistemas de Informação', 'Sistemas de Informação']);
    expect(arquivos.find(a => a.pasta === 'Direito')!.nome).toBe('joranaide.ramos@unirios.edu.br_Trabalho de Graduação II_Direito.pdf');
  });
  it('no download em massa, arquivos de mesmo nome na mesma pasta não se sobrescrevem', () => {
    const [r] = arquivosPorProfessor([base], cadastro);
    const arquivos = arquivosPorCurso([r, r]);
    expect(arquivos[1].nome).toBe('joranaide.ramos@unirios.edu.br_Trabalho de Graduação II_Sistemas de Informação (2).pdf');
  });
  it('permite baixar sem email e remove caracteres inválidos do nome', () => {
    const [r] = arquivosPorProfessor([{ ...base, professor: 'Outro Professor', disciplina: 'Direito/Ética: II' }], cadastro);
    expect(nomeArquivoProfessor(r)).toBe('sem-email-Outro Professor_Direito-Ética- II_Sistemas de Informação.pdf');
  });
  it('gera uma folha por curso, disciplina e semestre com média e conceito do modelo', () => {
    const rows = [base, { ...base, textoQuestao: 'O professor utiliza exemplos atualizados nas aulas.', media: 4.8 }];
    const [r] = resultadosPorProfessor(rows, cadastro);
    expect(r.email).toBe('joranaide.ramos@unirios.edu.br');
    expect(r.folhas).toHaveLength(1);
    expect(r.folhas[0]).toMatchObject({ semestre: '2025.2', curso: 'Sistemas de Informação', disciplina: 'Trabalho de Graduação II', media: 4.85, sigla: 'E' });
    expect(r.folhas[0].questoes.map(q => q.media)).toEqual([4.9, 4.8]);
  });
  it('separa disciplinas e semestres do mesmo professor em folhas distintas', () => {
    const [r] = resultadosPorProfessor([base, { ...base, disciplina: 'Banco de Dados' }, { ...base, semestre: '2026.2' }], cadastro);
    expect(r.folhas.map(f => [f.semestre, f.disciplina])).toEqual([
      ['2026.2', 'Trabalho de Graduação II'], ['2025.2', 'Banco de Dados'], ['2025.2', 'Trabalho de Graduação II'],
    ]);
  });
  it('considera somente o recorte dos filtros do painel', () => {
    const rows = filtrarResultados([base, { ...base, curso: 'Direito', professor: 'Outro Professor' }, { ...base, semestre: '2024.2' }],
      { semestres: ['2025.2'], campos: { curso: 'Sistemas de Informação' } });
    const r = resultadosPorProfessor(rows, cadastro);
    expect(r.map(p => p.professor)).toEqual(['Joranaide Alves Ramos']);
    expect(r[0].folhas).toHaveLength(1);
  });
  it('mantém o professor sem e-mail cadastrado, com e-mail vazio, e ignora linhas sem professor', () => {
    const r = resultadosPorProfessor([{ ...base, professor: 'Outro Professor' }, { ...base, professor: 'Sem Cadastro' }, { ...base, professor: '' }], cadastro);
    expect(r.map(p => [p.professor, p.email])).toEqual([['Outro Professor', ''], ['Sem Cadastro', '']]);
  });
  it('usa as siglas da tabela de conceitos', () => {
    expect([4.84, 4.3, 3.5, 2.5, 1.5, 0].map(siglaConceito)).toEqual(['E', 'B', 'AP', 'RE', 'MR', 'N/A']);
  });
});
